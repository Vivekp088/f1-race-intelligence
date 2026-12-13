import pandas as pd
import streamlit as st
from services.fastf1_service import load_fastf1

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
    return data[["Distance", "Time", "Speed", "Throttle", "Brake", "RPM", "nGear", "DRS"]].dropna(), seconds


