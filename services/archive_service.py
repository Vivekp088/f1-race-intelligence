"""Past race catalogue and safe video/data synchronization helpers."""
from datetime import datetime,timezone
from services.fastf1_service import fastf1  # initializes the project-local cache
import pandas as pd
import streamlit as st


def past_races(schedule,now=None):
    data=pd.DataFrame(schedule).copy()
    today=pd.Timestamp(now if now is not None else datetime.now(timezone.utc))
    today=(today.tz_localize('UTC') if today.tzinfo is None else today.tz_convert('UTC')).normalize()
    data=data.loc[data.RoundNumber>0].copy()
    dates=pd.to_datetime(data.EventDate,utc=True,errors='coerce')
    # Exclude today: a scheduled date is not proof that the race has finished.
    data=data.loc[dates.notna() & (dates.dt.normalize()<today)]
    return [{'round':int(row.RoundNumber),'name':str(row.EventName),'date':str(pd.Timestamp(row.EventDate).date())} for row in data.sort_values('EventDate',ascending=False).itertuples()]


@st.cache_data(ttl=3600,show_spinner=False,max_entries=12)
def race_catalogue(year):
    return past_races(fastf1.get_event_schedule(year,include_testing=False))


def session_clock(video_seconds,video_race_start,session_race_start):
    """Manual anchor only; no access to the official player's playback clock."""
    return float(session_race_start)+float(video_seconds)-float(video_race_start)
