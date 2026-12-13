"""F1 Race Intelligence: browser replay, FastF1 analysis, OpenF1 and desktop bridge."""

from __future__ import annotations

from pathlib import Path
import re

import fastf1
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import requests
import streamlit as st

from bridge import ReplayBridge

ROOT = Path(__file__).resolve().parent
CACHE_DIR = ROOT / ".fastf1-cache"
CACHE_DIR.mkdir(exist_ok=True)
fastf1.Cache.enable_cache(str(CACHE_DIR))

st.set_page_config(
    page_title="F1 Race Intelligence",
    page_icon="🏎️",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_data(show_spinner=False, ttl=24 * 3600)
def get_schedule(year: int) -> list[tuple[int, str]]:
    schedule = fastf1.get_event_schedule(year, include_testing=False)
    schedule = schedule[schedule["RoundNumber"] > 0]
    return [
        (int(r.RoundNumber), str(r.EventName))
        for r in schedule.itertuples(index=False)
    ]


@st.cache_resource(show_spinner="Downloading and processing FastF1 session…")
def load_fastf1(year: int, round_number: int, session_code: str):
    session = fastf1.get_session(year, round_number, session_code)
    session.load(telemetry=True, weather=True, messages=False)
    return session


def abbrs(session) -> list[str]:
    if session.results is not None and not session.results.empty:
        return sorted(session.results["Abbreviation"].dropna().astype(str).unique().tolist())
    return sorted(session.laps["Driver"].dropna().astype(str).unique().tolist())


@st.cache_data(show_spinner="Sampling track position telemetry…")
def get_replay_frames(year: int, round_number: int, code: str):
    """Create a lightweight approximate replay from time-aligned FastF1 positions."""
    session = load_fastf1(year, round_number, code)
    results = session.results
    if results is None or results.empty or not session.pos_data:
        raise ValueError("Position telemetry is unavailable for this session.")

    names = {
        str(row["DriverNumber"]): str(row["Abbreviation"])
        for _, row in results.iterrows()
    }
    colors = {}
    for _, row in results.iterrows():
        color = str(row.get("TeamColor", "")).strip().lstrip("#")
        colors[str(row["Abbreviation"])] = (
            f"#{color}" if re.fullmatch(r"[0-9a-fA-F]{6}", color) else "#F8F8F8"
        )

    series = []
    # 15-second frames are enough for a lightweight browser proof-of-concept.
    for number, raw in session.pos_data.items():
        name = names.get(str(number))
        if not name or raw is None or raw.empty:
            continue
        pos = raw.loc[:, ["Time", "X", "Y"]].copy()
        pos["seconds"] = pd.to_timedelta(pos["Time"]).dt.total_seconds()
        pos = pos.loc[
            (pos["seconds"] >= 0)
            & pos["X"].notna()
            & pos["Y"].notna()
        ].copy()
        if pos.empty:
            continue
        pos["frame"] = np.floor(pos["seconds"] / 15).astype(int)
        pos = pos.drop_duplicates("frame", keep="last")
        pos["Driver"] = name
        pos["Color"] = colors[name]
        series.append(pos[["frame", "X", "Y", "Driver", "Color"]])

    if not series:
        raise ValueError("No usable driver coordinates were found.")
    coords = pd.concat(series, ignore_index=True)

    # Trace the circuit using a fastest lap; coordinates are approximate.
    track = None
    for driver in abbrs(session):
        try:
            lap = session.laps.pick_drivers(driver).pick_fastest()
            if lap is not None and pd.notna(lap["LapTime"]):
                track = lap.get_pos_data()[["X", "Y"]].dropna().copy()
                if len(track) > 20:
                    break
        except (ValueError, KeyError, IndexError):
            continue
    if track is None or track.empty:
        track = coords.loc[coords.Driver == coords.Driver.iloc[0], ["X", "Y"]].copy()
    return coords, track


@st.cache_data(show_spinner="Loading lap telemetry…")
def fastest_lap_data(year: int, round_number: int, code: str, driver: str):
    session = load_fastf1(year, round_number, code)
    lap = session.laps.pick_drivers(driver).pick_fastest()
    if lap is None or pd.isna(lap["LapTime"]):
        raise ValueError(f"No fastest lap available for {driver}.")
    data = lap.get_car_data().add_distance()
    if data.empty:
        raise ValueError(f"Car telemetry is unavailable for {driver}.")
    seconds = pd.Timedelta(lap["LapTime"]).total_seconds()
    return data[["Distance", "Speed", "Throttle", "Brake"]].dropna(), seconds


@st.cache_data(ttl=1800, show_spinner=False)
def openf1_get(endpoint: str, params: tuple[tuple[str, str | int], ...]) -> list[dict]:
    url = f"https://api.openf1.org/v1/{endpoint}"
    response = requests.get(url, params=dict(params), timeout=30)
    response.raise_for_status()
    payload = response.json()
    if not isinstance(payload, list):
        raise ValueError("Unexpected OpenF1 response format")
    return payload


@st.cache_resource
def get_bridge() -> ReplayBridge:
    return ReplayBridge()


def race_map(frame: pd.DataFrame, track: pd.DataFrame, title: str) -> go.Figure:
    fig = go.Figure()
    fig.add_trace(go.Scatter(
        x=track["X"], y=track["Y"], mode="lines",
        line={"color": "#626F82", "width": 7}, name="Circuit", hoverinfo="skip"
    ))
    if not frame.empty:
        fig.add_trace(go.Scatter(
            x=frame["X"], y=frame["Y"], mode="markers+text",
            text=frame["Driver"], textposition="top center",
            textfont={"size": 10, "color": "#FFFFFF"},
            marker={"color": frame["Color"], "size": 13, "line": {"color": "#111111", "width": 1}},
            hovertemplate="%{text}<extra></extra>", name="Drivers",
        ))
    fig.update_layout(
        title=title, height=590, showlegend=False,
        margin={"t": 55, "b": 10, "l": 10, "r": 10},
        paper_bgcolor="#090C12", plot_bgcolor="#090C12",
        font={"color": "#FFFFFF"},
        xaxis={"visible": False},
        yaxis={"visible": False, "scaleanchor": "x", "scaleratio": 1},
    )
    return fig


st.title("🏎️ F1 Race Intelligence")
st.caption("Race replay · FastF1 telemetry · OpenF1 race control · Original desktop replay bridge")

with st.sidebar:
    st.subheader("FastF1 session")
    year = st.selectbox("Season", [2025, 2026, 2024, 2023], index=0)
    try:
        events = get_schedule(year)
    except Exception as exc:
        events = []
        st.warning(f"Couldn't load schedule: {exc}")
    if events:
        chosen = st.selectbox(
            "Grand Prix", events,
            format_func=lambda x: f"Round {x[0]} · {x[1]}"
        )
        chosen_code = st.selectbox("Session", ["R", "Q"],
                                   format_func=lambda x: "Race" if x == "R" else "Qualifying")
        if st.button("Load FastF1 session", type="primary", width="stretch"):
            st.session_state["loaded_selection"] = (year, chosen[0], chosen_code)
    st.divider()
    st.caption("Historical data is downloaded once and cached locally. Try a completed 2025 race first.")

selection = st.session_state.get("loaded_selection")
session = None
if selection:
    try:
        session = load_fastf1(*selection)
        st.success(f"Loaded: {session.event['EventName']} · {session.name} · {selection[0]}")
    except Exception as exc:
        st.error(f"FastF1 couldn't load this session: {exc}")

tab_replay, tab_telemetry, tab_openf1, tab_bridge = st.tabs(
    ["🏁 Browser race replay", "📊 FastF1 telemetry", "🚩 OpenF1 race control", "🔌 Desktop replay bridge"]
)

with tab_replay:
    st.subheader("Race replay in your browser")
    st.caption("Lightweight approximation from sampled FastF1 coordinates. The original desktop renderer stays separate.")
    if session is None:
        st.info("Choose a season and Grand Prix in the sidebar and click Load FastF1 session.")
    else:
        replay_key = f"{selection[0]}_{selection[1]}_{selection[2]}"
        if st.button("Prepare browser replay", key=f"prep_{replay_key}"):
            st.session_state["replay_prepared"] = replay_key
        if st.session_state.get("replay_prepared") == replay_key:
            try:
                coords, track = get_replay_frames(*selection)
                frames = sorted(coords.frame.unique().tolist())
                frame_key = f"frame_{replay_key}"
                play_key = f"playing_{replay_key}"
                if frame_key not in st.session_state or st.session_state[frame_key] >= len(frames):
                    st.session_state[frame_key] = 0
                if play_key not in st.session_state:
                    st.session_state[play_key] = False

                @st.fragment(run_every="1s")
                def replay_controls():
                    # Each tick advances one sampled (~15s) frame when playing.
                    if st.session_state[play_key]:
                        new_index = min(st.session_state[frame_key] + 1, len(frames) - 1)
                        st.session_state[frame_key] = new_index
                        if new_index == len(frames) - 1:
                            st.session_state[play_key] = False
                    c1, c2, c3 = st.columns([1, 1, 5])
                    with c1:
                        if st.button("⏸ Pause" if st.session_state[play_key] else "▶ Play",
                                     key=f"play_button_{replay_key}"):
                            st.session_state[play_key] = not st.session_state[play_key]
                    with c2:
                        if st.button("↺ Reset", key=f"reset_{replay_key}"):
                            st.session_state[play_key] = False
                            st.session_state[frame_key] = 0
                    st.slider("Session playback position (15-second samples)", 0,
                              len(frames) - 1, key=frame_key)
                    current = frames[st.session_state[frame_key]]
                    points = coords.loc[coords.frame == current]
                    seconds = int(current * 15)
                    st.plotly_chart(
                        race_map(points, track, f"Approximate session position · {seconds // 60}m {seconds % 60:02d}s"),
                        width="stretch",
                    )
                    st.caption("Playback time is measured from the FastF1 session clock, not necessarily the race start. Position coordinates are approximate; marker order is not an official leaderboard.")

                replay_controls()
            except Exception as exc:
                st.error(f"Couldn't prepare this replay: {exc}")

with tab_telemetry:
    st.subheader("Compare fastest-lap telemetry")
    if session is None:
        st.info("Load a FastF1 session in the sidebar to compare two drivers.")
    else:
        drivers = abbrs(session)
        if len(drivers) < 2:
            st.info("Need at least two drivers with available data.")
        else:
            a, b = st.columns(2)
            with a:
                d1 = st.selectbox("Driver A", drivers,
                                  index=drivers.index("VER") if "VER" in drivers else 0)
            with b:
                second = "NOR" if "NOR" in drivers and "NOR" != d1 else next(d for d in drivers if d != d1)
                d2 = st.selectbox("Driver B", [d for d in drivers if d != d1],
                                  index=[d for d in drivers if d != d1].index(second))
            if st.button("Compare fastest laps", key=f"telemetry_{selection}"):
                st.session_state["comp_selection"] = (*selection, d1, d2)
            if st.session_state.get("comp_selection") == (*selection, d1, d2):
                try:
                    t1, secs1 = fastest_lap_data(*selection, d1)
                    t2, secs2 = fastest_lap_data(*selection, d2)
                    m1, m2, m3 = st.columns(3)
                    m1.metric(f"{d1} fastest lap", f"{secs1:.3f}s")
                    m2.metric(f"{d2} fastest lap", f"{secs2:.3f}s")
                    m3.metric(f"{d1} vs {d2}", f"{secs1 - secs2:+.3f}s")
                    fig = make_subplots(rows=3, cols=1, shared_xaxes=True, vertical_spacing=.05,
                                        subplot_titles=("Speed (km/h)", "Throttle (%)", "Brake (0/1 or %)"))
                    for df, label, color in [(t1, d1, "#E10600"), (t2, d2, "#49C6EA")]:
                        for row, metric in enumerate(["Speed", "Throttle", "Brake"], start=1):
                            fig.add_trace(go.Scatter(
                                x=df["Distance"], y=df[metric], mode="lines", name=label,
                                legendgroup=label, showlegend=(row == 1),
                                line={"color": color, "width": 2},
                            ), row=row, col=1)
                    fig.update_layout(height=760, template="plotly_dark", legend={"orientation": "h"},
                                      title="Fastest laps — distance-aligned comparison")
                    fig.update_xaxes(title_text="Distance (m)", row=3, col=1)
                    st.plotly_chart(fig, width="stretch")
                    st.caption("Each driver's fastest lap is compared by lap distance; conditions and tyre choices may differ.")
                except Exception as exc:
                    st.error(f"Telemetry comparison failed: {exc}")

with tab_openf1:
    st.subheader("Historical race-control feed")
    st.caption("OpenF1 hosted API. Historical data from 2023 onward is free; live data needs a subscription.")
    open_year = st.selectbox("OpenF1 season", [2025, 2026, 2024, 2023])
    try:
        races = openf1_get("sessions", (("year", open_year), ("session_name", "Race")))
        races = sorted(races, key=lambda r: r.get("date_start", ""), reverse=True)
        if races:
            selected_race = st.selectbox(
                "Race session", races,
                format_func=lambda r: f"{r.get('meeting_name', r.get('location', 'Race'))} — {r.get('date_start', '')[:10]}"
            )
            if st.button("Load race-control messages"):
                st.session_state["race_control_key"] = selected_race["session_key"]
            if st.session_state.get("race_control_key") == selected_race["session_key"]:
                messages = openf1_get("race_control", (("session_key", selected_race["session_key"]),))
                if messages:
                    table = pd.DataFrame(messages)
                    columns = [c for c in ["date", "category", "flag", "driver_number", "message"] if c in table]
                    st.metric("Race-control messages", len(table))
                    st.dataframe(table[columns].sort_values("date", ascending=False),
                                 width="stretch", hide_index=True)
                else:
                    st.info("No race-control messages available for this session.")
        else:
            st.info("No completed race sessions were returned for this season.")
    except (requests.RequestException, ValueError, KeyError) as exc:
        st.error(f"OpenF1 request failed: {exc}. If you see HTTP 429, retry later.")

with tab_bridge:
    st.subheader("Connect the original F1 Race Replay desktop application")
    st.markdown("""
    In a **second VS Code Terminal** (once you have installed the desktop replay dependencies):

    ```bash
    source .venv/bin/activate
    cd upstream/f1-race-replay
    python main.py --telemetry
    ```

    Start a replay in the desktop window. The Streamlit bridge listens on `127.0.0.1:9999`.
    """)
    bridge = get_bridge()
    if st.button("Connect to local replay"):
        bridge.start()

    @st.fragment(run_every="1s")
    def bridge_view():
        connected, status, message = bridge.snapshot()
        if connected:
            st.success(status)
        else:
            st.info(status)
        if not message:
            st.caption("Waiting for replay frames. Start the original desktop application with --telemetry.")
            return
        session_data = message.get("session_data") or {}
        frame = message.get("frame") or {}
        p1, p2, p3 = st.columns(3)
        p1.metric("Replay lap", session_data.get("lap", frame.get("lap", "—")))
        p2.metric("Leader", session_data.get("leader", "—"))
        p3.metric("Playback", f"{message.get('playback_speed', 1)}×")
        rows = []
        for driver, values in (frame.get("drivers") or {}).items():
            if isinstance(values, dict):
                rows.append({"Driver": driver, **values})
        if rows:
            df = pd.DataFrame(rows)
            cols = [c for c in ["Driver", "position", "lap", "speed", "throttle", "brake", "gear", "drs", "tyre"] if c in df]
            st.dataframe(df[cols].sort_values("position") if "position" in df else df[cols],
                         width="stretch", hide_index=True)
            if {"x", "y", "Driver"}.issubset(df.columns):
                points = df.rename(columns={"x": "X", "y": "Y"}).copy()
                points["Color"] = "#E10600"
                st.plotly_chart(race_map(points, points[["X", "Y"]].iloc[:0],
                                         "Original replay telemetry · live local stream"),
                                width="stretch")
        else:
            st.caption("Connected but no driver telemetry is present in the latest frame.")

    bridge_view()

st.divider()
st.caption("Independent educational project · Not affiliated with Formula 1 · Sources: FastF1, OpenF1 and Tom Shaw's F1 Race Replay")
