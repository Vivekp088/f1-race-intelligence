from pathlib import Path
import fastf1
import streamlit as st

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".fastf1-cache"
CACHE_DIR.mkdir(exist_ok=True)
if hasattr(fastf1.Cache, "configure"):
    fastf1.Cache.configure(cache_dir=str(CACHE_DIR))
else:
    fastf1.Cache.enable_cache(str(CACHE_DIR))

@st.cache_data(show_spinner=False, ttl=24 * 3600)
def get_schedule(year: int) -> list[tuple[int, str]]:
    schedule = fastf1.get_event_schedule(year, include_testing=False)
    schedule = schedule[schedule["RoundNumber"] > 0]
    return [
        (int(r.RoundNumber), str(r.EventName))
        for r in schedule.itertuples(index=False)
    ]


@st.cache_resource(show_spinner=False, max_entries=2)
def load_fastf1(year: int, round_number: int, session_code: str, telemetry: bool = False):
    session = fastf1.get_session(year, round_number, session_code)
    session.load(telemetry=telemetry, weather=True, messages=True)
    return session


def abbrs(session) -> list[str]:
    results = session.results
    if results is not None and "Abbreviation" in results:
        drivers = results["Abbreviation"].dropna()
        if not drivers.empty:
            return sorted(drivers.astype(str).unique())
    laps = session.laps
    if laps is None or "Driver" not in laps:
        return []
    return sorted(laps["Driver"].dropna().astype(str).unique())


