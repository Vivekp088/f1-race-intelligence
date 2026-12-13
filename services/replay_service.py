import re
import numpy as np
import pandas as pd
import streamlit as st
from services.fastf1_service import load_fastf1, abbrs

@st.cache_data(show_spinner=False, max_entries=4)
def get_replay_frames(year: int, round_number: int, code: str):
    """Create a lightweight approximate replay from time-aligned FastF1 positions."""
    session = load_fastf1(year, round_number, code, telemetry=True)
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
    # 2-second frames are enough for a lightweight browser proof-of-concept.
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
        pos["frame"] = np.floor(pos["seconds"] / 2).astype(int)
        pos = pos.drop_duplicates("frame", keep="last").copy()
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


