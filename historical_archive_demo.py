"""Offline Phase B Streamlit pilot for the local historical archive.

Run with ``F1_ARCHIVE_SQLITE=/path/Race-History.sqlite streamlit run historical_archive_demo.py``.
The app has no OpenF1/FastF1 calls and renders only data available in the file.
"""

from __future__ import annotations

import os
import json

try:
    import streamlit as st
except ImportError as exc:  # pragma: no cover - only exercised without Streamlit
    raise SystemExit("Install the project's Streamlit dependencies before running this pilot") from exc

from services.local_archive import ArchiveError, LocalArchive


st.set_page_config(page_title="F1 Historical Archive — Offline Pilot", layout="wide")
st.title("Historical Race Archive")
st.caption("Phase B pilot · local SQLite only · network disabled by design")

archive_path = os.environ.get("F1_ARCHIVE_SQLITE") or os.environ.get("F1_RACE_ARCHIVE")
try:
    archive = LocalArchive(archive_path)
except ArchiveError as exc:
    st.error(str(exc))
    st.info("The archive is intentionally external to the repository. Configure F1_ARCHIVE_SQLITE and restart.")
    st.stop()

try:
    seasons = archive.list_seasons()
    season = st.sidebar.selectbox("Season", seasons, index=len(seasons) - 1)
    races = archive.list_races(season)
    if not races:
        st.warning("No races are indexed for this season.")
        st.stop()
    labels = {f"{race.round:02d} · {race.name}": race for race in races}
    selected = st.sidebar.selectbox("Race", list(labels))
    race = labels[selected]
    st.subheader(f"{race.year} {race.name}")
    st.write(f"Circuit: {race.circuit or 'not indexed'} · source: {race.source_label}")
    st.write({"results": race.result_rows, "timed laps": race.raw_laps, "clean laps": race.clean_laps})

    classifications = archive.classifications(race.race_id)
    st.subheader("Classification (official result)")
    st.dataframe(
        [
            {"driver": c.driver_name, "position": c.position_text, "laps": c.laps,
             "time": c.time, "status": c.status, "disqualified": c.disqualified}
            for c in classifications
        ], use_container_width=True, hide_index=True,
    )

    st.subheader("Pace / timed laps (separate from classification)")
    driver_labels = {f"{c.driver_name} ({c.driver_id})": c.driver_id for c in classifications}
    driver_label = st.selectbox("Driver", list(driver_labels), key="driver")
    view = archive.driver_race_view(race.race_id, driver_labels[driver_label])
    if view.classification:
        st.caption(f"Result: {view.classification.position_text or 'unclassified'} · {view.classification.status or 'unknown'} · {len(view.timed_laps)} timed laps")
    st.dataframe(
        [{"lap": lap.lap, "time": lap.time, "milliseconds": lap.milliseconds} for lap in view.timed_laps],
        use_container_width=True, hide_index=True,
    )
    snapshot = {
        "race": {"race_id": race.race_id, "year": race.year, "name": race.name},
        "driver": {"driver_id": view.classification.driver_id if view.classification else driver_labels[driver_label],
                   "name": view.classification.driver_name if view.classification else driver_label},
        "classification": view.classification.__dict__ if view.classification else None,
        "timed_laps": [lap.__dict__ for lap in view.timed_laps],
        "source": view.source_label,
    }
    st.download_button("Save result snapshot (JSON)", json.dumps(snapshot, indent=2),
                       file_name=f"f1-{race.year}-{race.race_id}-archive.json", mime="application/json")

    st.subheader("Paired-lap comparison")
    compare_cols = st.columns(2)
    left_label = compare_cols[0].selectbox("Left driver", list(driver_labels), key="left_driver")
    right_label = compare_cols[1].selectbox("Right driver", list(driver_labels), index=min(1, len(driver_labels) - 1), key="right_driver")
    lap_cols = st.columns(2)
    start_lap = lap_cols[0].number_input("Start lap", min_value=1, value=1, step=1)
    end_lap = lap_cols[1].number_input("End lap", min_value=int(start_lap), value=int(start_lap), step=1)
    pairs = archive.compare_laps(race.race_id, driver_labels[left_label], driver_labels[right_label])
    visible = [pair for pair in pairs if start_lap <= pair.lap <= end_lap]
    st.dataframe(
        [{"lap": p.lap, "left_ms": p.left.milliseconds if p.left else None,
          "right_ms": p.right.milliseconds if p.right else None, "right_minus_left_ms": p.delta_ms}
         for p in visible], use_container_width=True, hide_index=True,
    )
finally:
    archive.close()
