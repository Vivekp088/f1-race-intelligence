import pandas as pd
import streamlit as st
from services.fastf1_service import load_fastf1

CHANNELS = ("Speed", "Throttle", "Brake", "RPM", "nGear", "DRS")

@st.cache_data(show_spinner=False, max_entries=4)
def fastest_lap_data(year: int, round_number: int, code: str, driver: str):
    session = load_fastf1(year, round_number, code, telemetry=True)
    lap = session.laps.pick_drivers(driver).pick_fastest()
    if lap is None or pd.isna(lap["LapTime"]):
        raise ValueError(f"No fastest lap available for {driver}.")
    data = lap.get_car_data().add_distance()
    if data.empty:
        raise ValueError(f"Car telemetry is unavailable for {driver}.")
    seconds = pd.Timedelta(lap["LapTime"]).total_seconds()
    data = data.reindex(columns=["Distance", "Time", *CHANNELS]).dropna(subset=["Distance", "Time"])
    if data.empty or not data[list(CHANNELS)].notna().any().any():
        raise ValueError(f"No usable car telemetry is available for {driver}.")
    return data, seconds


