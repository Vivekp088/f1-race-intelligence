"""Run locally with python -m streamlit run historical_archive_demo.py."""

from __future__ import annotations

import json
from dataclasses import asdict

import altair as alt
import streamlit as st

from services.local_archive import ArchiveError, LocalArchive, RaceView, SNAPSHOT_SHA256, paired_laps, summarize

EXAMPLES = (("Britain 1950", 1950, 833), ("Imola 2024", 2024, 1127), ("Bahrain 2025", 2025, 1148))


def choose(year, race_id):
    st.session_state.season = year
    st.session_state[f"race_{year}"] = race_id
    for key in list(st.session_state):
        if key.startswith(("focus_", "other_", "window_")):
            del st.session_state[key]


def select_race(archive):
    seasons = archive.list_seasons()
    if not seasons:
        raise ArchiveError("No seasons available in this archive.")
    for column, (label, year, rid) in zip(st.columns(3), EXAMPLES):
        column.button(label, on_click=choose, args=(year, rid), width="stretch")
    left, right = st.columns([1, 3])
    year = left.selectbox("Season", seasons, key="season")
    races = {r.race_id: f"R{r.round:02d}  ·  {r.name}" for r in archive.list_races(year)}
    if not races:
        raise ArchiveError("This season has no indexed races.")
    race_id = right.selectbox("Race", list(races), format_func=races.get, key=f"race_{year}")
    return archive.race_view(race_id)


def show_results(view):
    rows = []
    for entry in view.entries:
        result = entry.classification
        row = {
            "Result": result.position_text,
            "Car": result.car,
            "Driver": result.driver_name,
            "Status": result.status,
            "Time / gap": result.time,
            "Result laps": result.laps,
        }
        if view.race.clean_laps:
            row["Timed laps"] = None if entry.ambiguous else len(entry.timed_laps)
        row["Entry ID"] = result.result_id
        rows.append(row)
    st.subheader("Race classification")
    st.dataframe(rows, hide_index=True, width="stretch", height=430)
    st.caption("Each row is a separate result. A shared drive can have more than one row.")


def comparison(focus, rival):
    pairs = paired_laps(focus, rival)
    a, b = focus.classification, rival.classification
    imola = focus.race.race_id == 1127 and {a.driver_id, b.driver_id} == {846, 830}
    limits = (49, 63) if imola else (1, len(pairs))
    if len(pairs) > 1:
        limits = st.slider(
            "Laps to compare", 1, len(pairs), limits, key=f"window_{focus.race.race_id}_{a.result_id}_{b.result_id}"
        )
    start, end = limits
    stats = summarize(focus, rival, start, end)
    shown = pairs[start - 1 : end]
    cols = st.columns(3)
    gain = stats.gain_ms
    label = "Unavailable" if gain is None else f"{gain / 1000:+.3f} s"
    cols[0].metric(f"Gain · laps {start}–{end}", label)
    cols[1].metric("Comparable laps", f"{stats.comparable_laps} / {len(shown)}")
    finish = a.time or a.status or "Unknown"
    if a.disqualified or a.position_text == "E":
        finish = "Disqualified" if a.disqualified else "Excluded"
    elif a.time and a.time.startswith("+") and ":" not in a.time:
        finish = f"{a.time} s"
    cols[2].metric("Final time / gap to winner", finish)
    if gain is None:
        st.warning(f"Gain withheld. {stats.missing_laps} requested lap(s) lack a valid pair. See the lap table.")
    else:
        verb = "gained" if gain >= 0 else "lost"
        story = f"{a.driver_name} {verb} {abs(gain) / 1000:.3f} s against {b.driver_name} over laps {start}–{end}."
        if b.position_text == "1" and finish.startswith("+") and a.position_text and a.position_text.isdigit():
            story += f" {a.driver_name} finished {finish.lstrip('+')} behind the winner."
        st.write(story)
    if start == 1:
        st.caption("Lap 1 includes the start. Its timing convention can differ across sources.")
    st.caption("Positive bars favor the selected driver. The comparison includes recorded stops and interruptions.")
    table = [
        {
            "Lap": p.lap,
            "Driver ms": p.left.milliseconds if p.left else None,
            "Rival ms": p.right.milliseconds if p.right else None,
            "Gain ms": p.delta_ms,
            "Driver issue": p.left_issue,
            "Rival issue": p.right_issue,
        }
        for p in shown
    ]
    if stats.comparable_laps:
        chart = (
            alt.Chart(alt.Data(values=table))
            .mark_bar()
            .encode(
                x=alt.X("Lap:O", axis=alt.Axis(labelAngle=0, labelOverlap=True)),
                y=alt.Y("Gain ms:Q", title="Time gained (ms)"),
                color=alt.condition(alt.datum["Gain ms"] >= 0, alt.value("#17b897"), alt.value("#f2775c")),
                tooltip=["Lap:O", "Driver ms:Q", "Rival ms:Q", "Gain ms:Q"],
            )
            .properties(height=165)
        )
        st.altair_chart(chart)
    with st.expander("Paired lap table"):
        st.dataframe(table, width="stretch", hide_index=True)
    return {"rival": asdict(b), "summary": asdict(stats), "pairs": table}


def show_pace(view: RaceView, snapshot: dict):
    race = view.race
    entries = {e.classification.result_id: e for e in view.entries}
    labels = {
        key: f"#{e.classification.car or '–'} · {e.classification.driver_name}"
        + (f" · entry {key}" if e.ambiguous else "")
        for key, e in entries.items()
    }
    preferred = {1127: 846, 1148: 807}.get(race.race_id)
    default = next((i for i, e in enumerate(view.entries) if e.classification.driver_id == preferred), 0)
    first, second = st.columns(2)
    selected = first.selectbox(
        "Driver", list(entries), index=default, format_func=labels.get, key=f"focus_{race.race_id}"
    )
    entry = entries[selected]
    result = entry.classification
    snapshot.update(
        driver={"driver_id": result.driver_id, "name": result.driver_name},
        classification=asdict(result),
        timed_laps=[asdict(lap) for lap in entry.timed_laps],
        conflict_laps=entry.conflicts,
    )
    if entry.ambiguous or not entry.timed_laps:
        st.info("No timing can be assigned to this entry. Its classification remains available.")
        return
    rivals = [key for key, other in entries.items() if key != selected and other.timed_laps and not other.ambiguous]
    if rivals:
        rival = second.selectbox("Compare with", rivals, format_func=labels.get, key=f"other_{race.race_id}_{selected}")
    status = result.status or "Unknown status"
    if result.disqualified and status != "Disqualified":
        status = "Disqualified · " + status
    detail = (
        f"{result.driver_name} · {status} · {len(entry.timed_laps)} timed laps · "
        f"{result.laps if result.laps is not None else 'unknown'} result laps"
    )
    if result.disqualified:
        st.warning(detail)
    else:
        st.write(detail)
    if rivals:
        snapshot["comparison"] = comparison(entry, entries[rival])
    else:
        st.info("No second entry with timing is available.")
    with st.expander("Selected driver's recorded laps"):
        st.dataframe(
            [{"Lap": lap.lap, "Time": lap.time, "Milliseconds": lap.milliseconds} for lap in entry.timed_laps],
            hide_index=True,
            width="stretch",
        )


def render(view: RaceView):
    race = view.race
    st.header(f"{race.year} {race.name}")
    st.caption(f"{race.circuit} · {race.date}  |  {race.source_label}")
    cols = st.columns(3)
    cols[0].metric("Result entries", race.result_rows)
    cols[1].metric("Timed laps with an entry", f"{view.recorded:,}" if race.clean_laps else "Unavailable")
    cols[2].metric("Result laps", f"{view.result_laps:,}" if view.result_laps is not None else "Unknown")
    if view.unassigned_laps:
        st.warning(f"{view.unassigned_laps} timed laps lack a unique race entry. They are excluded from comparisons.")
    if race.conflicted_keys:
        st.warning(f"{race.conflicted_keys} disputed lap keys are excluded. Identical repeats count once.")
    snapshot = {
        "race": asdict(race),
        "source": race.source_label,
        "archive_sha256": SNAPSHOT_SHA256,
        "usage": "Local research",
        "results": [asdict(e.classification) for e in view.entries],
        "unassigned_laps": view.unassigned_laps,
        "result_laps": view.result_laps,
        "recorded": view.recorded,
    }
    if not race.clean_laps:
        st.info("Results only. This archive has no lap times for this race. Lap comparison and replay are unavailable.")
        show_results(view)
    else:
        pace, results = st.tabs(["Compare laps", "Classification"])
        with results:
            show_results(view)
        with pace:
            show_pace(view, snapshot)
    st.download_button(
        "Save local snapshot",
        json.dumps(snapshot, indent=2, ensure_ascii=False),
        file_name=f"f1-{race.year}-{race.race_id}-archive.json",
        mime="application/json",
        key=f"download_{race.race_id}",
        on_click="ignore",
    )
    st.caption(
        "Local research · TracingInsights/RaceData · CC BY-NC-SA 4.0 · Derived lap comparisons. "
        "The file contains race data. Keep it outside the public repository."
    )


def main():
    st.set_page_config(page_title="Race archive | F1 Race Intelligence", layout="centered")
    st.caption("F1 RACE INTELLIGENCE   /   OFFLINE ARCHIVE")
    try:
        with LocalArchive(verify_snapshot=True) as archive:
            view = select_race(archive)
    except ArchiveError as exc:
        st.error(str(exc))
        st.info(
            "Extract the data pack to a local folder, set the archive path and restart the pilot. "
            "There is no online fallback."
        )
        return
    render(view)


if __name__ == "__main__":
    main()
