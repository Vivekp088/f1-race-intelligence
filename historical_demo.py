"""Standalone, read-only historical race explorer for Streamlit Community Cloud.

Deploy main file historical_demo.py. No F1 account or secrets are required.
"""
from __future__ import annotations

import pandas as pd
import plotly.express as px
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


st.title("Historical Race Explorer")
st.caption("F1 Race Intelligence v0.2 · Real, published historical data · Read-only demo")
st.info(
    "This demo loads completed races from the public OpenF1 historical API. "
    "No F1 TV login, OpenF1 subscription, or personal credentials are needed. "
    "Historical records may be incomplete."
)
col_race, col_action = st.columns([3, 1], vertical_alignment="bottom")
preset = col_race.selectbox("Choose a completed Grand Prix", RACE_PRESETS,
                           format_func=lambda item: f"{item[0]} · {item[1]} Grand Prix",
                           index=1, key="historical_race_preset")
with col_action:
    load = st.button("Load historical race", type="primary", use_container_width=True)

if load:
    try:
        with st.spinner("Loading session, lap timing, drivers and available race events…"):
            st.session_state["historical_snapshot"] = cached_historical_race(*preset)
            st.session_state["historical_preset"] = preset
    except HistoricalDataError as exc:
        st.session_state.pop("historical_snapshot", None)
        st.error(str(exc))
    except Exception:
        st.session_state.pop("historical_snapshot", None)
        st.error("The race could not be loaded. Please retry or select another completed Grand Prix.")

snapshot = st.session_state.get("historical_snapshot")
if snapshot is None or st.session_state.get("historical_preset") != preset:
    st.markdown("### Explore a real race")
    st.write("Select a race and **Load historical race** to see driver lap pace, comparisons, tyre stints, and race-control events.")
    st.caption("The first request fetches provider data; repeat selections use the server-side one-hour cache.")
else:
    st.success(f"{snapshot.year} {snapshot.grand_prix} Grand Prix · Race session · Source: OpenF1 (historical)")
    st.caption(f"Session key {snapshot.session_key} · Session started {snapshot.date_start} · "
               f"Last retrieved {snapshot.fetched_at}. Data is not live.")
    metrics = st.columns(3)
    metrics[0].metric("Drivers", len(snapshot.drivers))
    metrics[1].metric("Recorded valid laps", len(snapshot.laps))
    metrics[2].metric("Fastest recorded lap", format_seconds(snapshot.laps.lap_seconds.min()))
    for warning in snapshot.warnings:
        st.warning(warning)
    overview, comparison, stints, control = st.tabs(
        ["Race overview", "Compare drivers", "Tyre stints", "Race control"]
    )
    with overview:
        render_overview(snapshot)
    with comparison:
        render_comparison(snapshot)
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
