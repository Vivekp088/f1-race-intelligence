"""Standalone, read-only historical race explorer for Streamlit Community Cloud.

Deploy main file historical_demo.py. No F1 account or secrets are required.
"""
from __future__ import annotations

import pandas as pd
import plotly.express as px
from urllib.parse import urlencode
from services.race_insights import clean_lap_table, pace_summary, sector_summary, stint_lap_table, stint_summary, race_story
import streamlit as st

from services.historical_demo import (
    RACE_PRESETS, HistoricalDataError, RaceSnapshot,
    driver_summary, lap_comparison, load_historical_race,
)

st.set_page_config(
    page_title="Historical Race Explorer · F1 Race Intelligence",
    page_icon="🏎️", layout="wide", initial_sidebar_state="collapsed",
)

st.markdown(
    """
    <style>
    .block-container {max-width: 1300px; padding-top: 2rem;}
    [data-testid="stMetric"] {background: #171f2b; border-top: 2px solid #ee6b5f;
      border-radius: 9px; padding: 14px;}
    </style>
    """, unsafe_allow_html=True,
)


@st.cache_data(show_spinner=False, ttl=3600, max_entries=6)
def cached_historical_race(year: int, country: str) -> RaceSnapshot:
    return load_historical_race(year, country)


def format_seconds(value: float) -> str:
    if pd.isna(value):
        return "—"
    minutes = int(value // 60)
    return f"{minutes}:{value % 60:06.3f}"


def render_overview(snapshot: RaceSnapshot) -> None:
    st.markdown("### Race overview")
    summary = driver_summary(snapshot)
    if summary.empty:
        st.info("No valid lap times were published for this session.")
        return
    st.dataframe(summary, hide_index=True, width="stretch")
    selection = st.multiselect(
        "Drivers on the lap-pace chart", snapshot.driver_codes,
        default=summary.Driver.head(4).tolist(),
        max_selections=8,
    )
    if selection:
        laps = snapshot.laps.loc[snapshot.laps.driver.isin(selection) & ~snapshot.laps.pit_out].copy()
        st.plotly_chart(
            px.line(laps, x="lap", y="lap_seconds", color="driver", markers=True,
                    labels={"lap": "Race lap", "lap_seconds": "Lap duration (seconds)", "driver": "Driver"},
                    title="Recorded race-lap pace").update_layout(template="plotly_dark", hovermode="x unified"),
            width="stretch",
        )
    st.caption("Long laps can include pits, traffic or interruptions. This is a historical timing view, not a corrected race-pace model.")


def render_comparison(snapshot: RaceSnapshot) -> None:
    st.markdown("### Head-to-head lap comparison")
    codes = snapshot.driver_codes
    if len(codes) < 2:
        st.info("This race needs at least two drivers with lap data.")
        return
    a, b = st.columns(2)
    first = a.selectbox("Reference driver", codes, index=0, key="demo_driver_first")
    second = b.selectbox("Comparison driver", [x for x in codes if x != first], index=0,
                         key="demo_driver_second")
    try:
        matched = lap_comparison(snapshot, first, second)
    except HistoricalDataError as exc:
        st.info(str(exc))
        return
    if matched.empty:
        st.info("No comparable lap numbers are available for these drivers.")
        return
    info = driver_summary(snapshot, [first, second]).set_index("Driver")
    x, y, z = st.columns(3)
    x.metric("Comparable laps", len(matched))
    y.metric(f"{first} fastest", format_seconds(info.loc[first, "Fastest (s)"]) if first in info.index else "—")
    z.metric(f"{second} fastest", format_seconds(info.loc[second, "Fastest (s)"]) if second in info.index else "—")
    st.caption(f"Signed difference: **positive = {second} slower than {first}** on that numbered lap."
               " These lap-time differences are NOT the gap between cars on track.")
    joined = matched.rename(columns={"first_s": first, "second_s": second})
    long = joined.melt(id_vars="lap", value_vars=[first, second],
                       var_name="Driver", value_name="Lap duration (s)")
    st.plotly_chart(
        px.line(long, x="lap", y="Lap duration (s)", color="Driver", markers=True,
                labels={"lap": "Race lap"}, title="Driver lap-time traces")
        .update_layout(template="plotly_dark", hovermode="x unified"),
        width="stretch",
    )
    st.plotly_chart(
        px.bar(matched, x="lap", y="delta_s", title=f"Per-lap pace difference: {second} minus {first}",
               labels={"lap": "Race lap", "delta_s": "Difference (seconds)"})
        .update_layout(template="plotly_dark"),
        width="stretch",
    )
    st.markdown("#### Clean-lap sectors (median seconds)")
    st.dataframe(sector_summary(snapshot, [first, second]), hide_index=True, width="stretch")
    st.caption("Sector durations are measured from published laps; speed traces require FastF1 telemetry in the full dashboard.")
    st.download_button("Download lap comparison CSV", matched.to_csv(index=False), file_name="f1-driver-comparison.csv", mime="text/csv")
    with st.expander("Inspect comparison records"):
        st.dataframe(matched, hide_index=True, width="stretch")


def render_stints(snapshot: RaceSnapshot) -> None:
    st.markdown("### Published tyre stints")
    if snapshot.stints.empty:
        st.info("Tyre stint data is unavailable for this race.")
        return
    chosen = st.multiselect("Drivers", snapshot.driver_codes,
                            default=snapshot.driver_codes[:4], max_selections=10, key="demo_stints")
    subset = snapshot.stints.loc[snapshot.stints.driver.isin(chosen)].copy()
    if subset.empty:
        st.info("Choose a driver with published stints.")
        return
    st.dataframe(subset.rename(columns={"driver": "Driver", "start": "Start lap",
              "end": "End lap", "compound": "Tyre"}), hide_index=True, width="stretch")
    st.caption("Stints are provider-published. Missing end laps or unknown compounds are not estimated.")


def render_race_control(snapshot: RaceSnapshot) -> None:
    st.markdown("### Race-control event timeline")
    if snapshot.events.empty:
        st.info("Race-control messages are unavailable for this session.")
        return
    limit = st.slider("Recent messages", min_value=5, max_value=60, value=20, step=5)
    shown = snapshot.events.tail(limit).iloc[::-1].copy()
    shown["time_utc"] = shown["time_utc"].dt.strftime("%Y-%m-%d %H:%M:%S UTC")
    st.dataframe(shown.rename(columns={"time_utc": "Time", "category": "Category",
        "message": "Message", "lap": "Lap"}), hide_index=True, width="stretch")


def render_race_pace(snapshot: RaceSnapshot) -> None:
    st.markdown("### Race pace analyzer")
    st.caption("Descriptive clean-lap analysis; not fuel, tyre, traffic or weather adjusted. "
               "Excludes recorded pit-out laps, laps above 115% of each driver's median, "
               "and laps explicitly associated with flagged race-control messages.")
    chosen = st.multiselect("Drivers for pace analysis", snapshot.driver_codes,
                            default=snapshot.driver_codes[:4], max_selections=8,
                            key="v03_pace_drivers")
    if not chosen:
        st.info("Choose at least one driver.")
        return
    summary = pace_summary(snapshot, chosen)
    if summary.empty:
        st.info("No usable clean laps are available for these drivers.")
        return
    st.dataframe(summary, hide_index=True, width="stretch")
    clean = clean_lap_table(snapshot, chosen)
    clean = clean.loc[clean.analysis_clean]
    if not clean.empty:
        st.plotly_chart(px.box(clean, x="driver", y="lap_seconds", color="driver",
            points="all", labels={"driver": "Driver", "lap_seconds": "Clean lap (s)"},
            title="Distribution of selected clean laps")
            .update_layout(template="plotly_dark", showlegend=False),
            width="stretch")
    with st.expander("Exclusion audit and downloaded data"):
        details = clean_lap_table(snapshot, chosen)
        st.dataframe(details, hide_index=True, width="stretch")
        st.download_button("Download lap audit CSV", details.to_csv(index=False),
                           file_name="f1-lap-audit.csv", mime="text/csv")
    st.caption("Standard deviation measures observed lap variability. Small samples "
               "and incomplete flag records can distort comparisons.")


def render_tyre_explorer(snapshot: RaceSnapshot) -> None:
    st.markdown("### Tyre and stint explorer")
    if snapshot.stints.empty:
        st.info("OpenF1 has not published tyre stints for this race.")
        return
    chosen = st.multiselect("Drivers for tyre analysis", snapshot.driver_codes,
                            default=snapshot.driver_codes[:4], max_selections=8,
                            key="v03_tyre_drivers")
    summary = stint_summary(snapshot, chosen)
    if summary.empty:
        st.info("No selected drivers have stint data.")
        return
    st.dataframe(summary, hide_index=True, width="stretch")
    laps = stint_lap_table(snapshot, chosen)
    valid = laps.loc[laps.analysis_clean & laps.stint_lap.notna()].copy()
    if not valid.empty:
        st.plotly_chart(px.scatter(valid, x="stint_lap", y="lap_seconds",
            color="driver", symbol="compound", hover_data=["lap"],
            labels={"stint_lap": "Lap within recorded stint (not absolute tyre age)",
                    "lap_seconds": "Recorded lap duration (s)", "driver": "Driver"},
            title="Recorded pace by stint lap")
            .update_layout(template="plotly_dark"), width="stretch")
        st.download_button("Download stint laps CSV", valid.to_csv(index=False),
                           file_name="f1-stint-laps.csv", mime="text/csv")
    st.caption("Stint lap is counted from the published stint start. It is not the tyre's "
               "absolute age. Trends include fuel burn and traffic, so they do not "
               "establish tyre degradation causally.")


def render_story(snapshot: RaceSnapshot) -> None:
    st.markdown("### Race story timeline")
    events = race_story(snapshot)
    if events.empty:
        st.info("No published race-control messages or stint transitions for this race.")
        return
    types = sorted(events["Type"].dropna().unique().tolist())
    selected = st.multiselect("Event types", types, default=types,
                              key="v03_event_types")
    shown = events.loc[events["Type"].isin(selected)].copy()
    lap_numbers = sorted(shown["Lap"].dropna().astype(int).unique().tolist())
    if lap_numbers:
        lap = st.select_slider("Focus on race lap", options=lap_numbers,
                               value=lap_numbers[0], key="v03_event_lap")
        shown = shown.loc[shown["Lap"].isna() | (shown["Lap"] == lap)]
        st.caption("Showing the selected lap and unnumbered events. "
                   "An unnumbered event cannot be assigned to a lap reliably.")
    shown["Time (UTC)"] = pd.to_datetime(shown["Time (UTC)"], utc=True).dt.strftime(
        "%Y-%m-%d %H:%M:%S UTC").fillna("Not provided")
    st.dataframe(shown, hide_index=True, width="stretch")
    st.download_button("Download event timeline CSV", events.to_csv(index=False),
                       file_name="f1-race-story.csv", mime="text/csv")
    st.caption("Stint transitions are inferred from published start laps, not timestamped "
               "pit stops. The timeline does not infer missing overtakes or penalties.")



st.title("Historical Race Explorer")
st.caption("F1 Race Intelligence v0.3 preview · Published historical data · Read-only demo")
st.info(
    "This demo loads completed races from the public OpenF1 historical API. "
    "No F1 TV login, OpenF1 subscription, or personal credentials are needed. "
    "Historical records may be incomplete."
)
col_race, col_action = st.columns([3, 1], vertical_alignment="bottom")
query_year = st.query_params.get("year")
query_country = st.query_params.get("country")
try:
    shared_preset = (int(query_year), query_country)
except (ValueError, TypeError):
    shared_preset = None
preset_default = RACE_PRESETS.index(shared_preset) if shared_preset in RACE_PRESETS else 1
preset = col_race.selectbox("Choose a completed Grand Prix", RACE_PRESETS,
                           format_func=lambda item: f"{item[0]} · {item[1]} Grand Prix",
                           index=preset_default, key="historical_race_preset")
with col_action:
    load = st.button("Load historical race", type="primary", use_container_width=True)

if load:
    try:
        with st.spinner("Loading session, lap timing, drivers and available race events…"):
            st.session_state["historical_snapshot"] = cached_historical_race(*preset)
            st.session_state["historical_preset"] = preset
            recent = st.session_state.get("v03_recent_races", [])
            st.session_state["v03_recent_races"] = [preset] + [r for r in recent if r != preset][:4]
    except HistoricalDataError as exc:
        st.session_state.pop("historical_snapshot", None)
        st.error(str(exc))
    except Exception:
        st.session_state.pop("historical_snapshot", None)
        st.error("The race could not be loaded. Please retry or select another completed Grand Prix.")

if st.button("Add selected race to bookmarkable URL"):
    st.query_params["year"] = str(preset[0])
    st.query_params["country"] = preset[1]
st.caption("This Streamlit app supports the race query parameters ?" +
           urlencode({"year": preset[0], "country": preset[1]}) +
           ". Use the button above to update the browser address bar, then bookmark or share that URL.")
with st.expander("Recent races in this browser session"):
    recent = st.session_state.get("v03_recent_races", [])
    if recent:
        st.write(", ".join(f"{year} {country}" for year, country in recent))
    else:
        st.caption("No races loaded yet. Recent selections last only for this active Streamlit session.")
snapshot = st.session_state.get("historical_snapshot")
if snapshot is None or st.session_state.get("historical_preset") != preset:
    st.markdown("### Explore a real race")
    st.write("Select a race and **Load historical race** to see driver lap pace, comparisons, tyre stints, and race-control events.")
    st.caption("The first request fetches provider data; repeat selections use the server-side one-hour cache.")
else:
    st.success(f"{snapshot.year} {snapshot.grand_prix} Grand Prix · Race session · Source: OpenF1 (historical)")
    st.caption(f"Session key {snapshot.session_key} · Session started {snapshot.date_start} · "
               f"Last retrieved {snapshot.fetched_at}. Data is not live.")
    favorite_options = snapshot.driver_codes
    favorite_query = [x for x in str(st.query_params.get("favorite_drivers", "")).split(",") if x in favorite_options]
    favorites = st.multiselect("Favorite drivers for this bookmarked view", favorite_options,
                               default=favorite_query[:4], max_selections=4, key="v03_favorite_drivers")
    if st.button("Save favorite drivers to URL"):
        st.query_params["year"] = str(snapshot.year)
        st.query_params["country"] = snapshot.grand_prix
        st.query_params["favorite_drivers"] = ",".join(favorites)
    st.caption("Favorites are saved in your bookmarkable URL, not in an account or browser storage.")
    metrics = st.columns(3)
    metrics[0].metric("Drivers", len(snapshot.drivers))
    metrics[1].metric("Recorded valid laps", len(snapshot.laps))
    metrics[2].metric("Fastest recorded lap", format_seconds(snapshot.laps.lap_seconds.min()))
    for warning in snapshot.warnings:
        st.warning(warning)
    st.caption("DATA QUALITY · Recorded valid laps: " + str(len(snapshot.laps)) +
               " · Stints: " + str(len(snapshot.stints)) + " · Race-control messages: " +
               str(len(snapshot.events)) + " · Retrieved: " + snapshot.fetched_at)
    overview, comparison, pace, tyres, story, stints, control = st.tabs(
        ["Race overview", "Compare drivers", "Race pace", "Tyre analysis", "Race story", "Tyre stints", "Race control"]
    )
    with overview:
        render_overview(snapshot)
    with comparison:
        render_comparison(snapshot)
    with pace:
        render_race_pace(snapshot)
    with tyres:
        render_tyre_explorer(snapshot)
    with story:
        render_story(snapshot)
    with stints:
        render_stints(snapshot)
    with control:
        render_race_control(snapshot)

st.divider()
st.caption(
    "Independent open-source analysis. Not affiliated with Formula 1, F1 TV or the FIA. "
    "Provider: openf1.org. No protected broadcast video or radio is redistributed."
)
st.markdown(
    "[OpenF1 documentation](https://openf1.org/docs/) · "
    "[Project website](https://vivekp088.github.io/f1-race-intelligence/) · "
    "[Source code](https://github.com/Vivekp088/f1-race-intelligence)"
)
