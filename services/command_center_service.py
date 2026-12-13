"""Session snapshot loader; bounded high-frequency windows and incremental live feeds."""
from datetime import datetime, timezone, timedelta
import pandas as pd
import streamlit as st
from services.openf1_service import historical, polling
from services.fastf1_service import load_fastf1
from services.http import ProviderRequestError

FEEDS = ['drivers', 'position', 'intervals', 'laps', 'stints', 'pit', 'weather', 'race_control', 'team_radio']
DATE_FIELDS = {name:'date' for name in FEEDS if name not in ['drivers','stints','laps']}
DATE_FIELDS['laps']='date_start'


def api_time(value):
    stamp=pd.Timestamp(value)
    stamp=stamp.tz_localize('UTC') if stamp.tzinfo is None else stamp.tz_convert('UTC')
    return stamp.strftime('%Y-%m-%dT%H:%M:%S.%f')


def load_bundle(session_key, live=False, previous=None):
    previous = previous or {}
    bundle = {**previous, 'feed_fetch_at': dict(previous.get('feed_fetch_at', {}))}
    errors = {}
    now = datetime.now(timezone.utc)
    params=(('session_key',session_key),)
    stop = False
    for endpoint in FEEDS:
        if stop:
            errors[endpoint]='Skipped after rate limit / access denial; previous observations retained.'
            continue
        query=params
        if live and endpoint in ['position', 'intervals'] and not previous.get(endpoint):
            query += (('date>', api_time(now-timedelta(minutes=2))),)
        if live and endpoint in DATE_FIELDS and previous.get(endpoint):
            # Overlap includes an in-progress lap whose sector data can change in place.
            field=DATE_FIELDS[endpoint]
            prior=pd.to_datetime(pd.DataFrame(previous[endpoint])[field],utc=True,errors='coerce').max()
            if pd.notna(prior):
                query += ((field+'>', api_time(prior-timedelta(minutes=5))),)
        try:
            if live and endpoint != 'drivers':
                rows, _ = polling(endpoint,query)
                if endpoint in DATE_FIELDS and previous.get(endpoint):
                    data=pd.concat([pd.DataFrame(previous[endpoint]),pd.DataFrame(rows)],ignore_index=True)
                    keys=['driver_number','lap_number'] if endpoint=='laps' else ['date','driver_number','message','recording_url','category','flag','sector']
                    data=data.drop_duplicates(subset=[c for c in keys if c in data],keep='last')
                    rows=data.to_dict('records')
                bundle[endpoint]=rows
            else:
                bundle[endpoint]=historical(endpoint,query)
            bundle.setdefault('feed_fetch_at',{})[endpoint]=datetime.now(timezone.utc).isoformat()
        except ProviderRequestError as exc:
            errors[endpoint] = str(exc)
            stop = exc.status in (401, 403, 429)
        except Exception:
            errors[endpoint] = 'This feed is unavailable. Refresh the session to retry.'
    bundle['errors']=errors
    bundle['fetched_at']=now.isoformat()
    return bundle


def map_window(session_key, cutoff, live=False):
    cutoff=pd.Timestamp(cutoff)
    params=(('session_key',session_key),('date>',api_time(cutoff-pd.Timedelta(seconds=12))),('date<',api_time(cutoff)))
    return polling('location',params)[0] if live else historical('location',params)


@st.cache_data(show_spinner=False,max_entries=3)
def circuit_geometry(selection, location, date_start, allow_older=False):
    session=load_fastf1(*selection,telemetry=True)
    if str(session.event['Location']).casefold() != str(location).casefold():
        raise ValueError('Select the same circuit in the FastF1 sidebar before loading its turn reference.')
    event_date=pd.Timestamp(session.event['EventDate']).date()
    target_date=pd.Timestamp(date_start).date()
    if abs((event_date-target_date).days)>7 and not (allow_older and event_date<target_date):
        raise ValueError('Select the same race weekend, or explicitly allow an older circuit reference. Layout changes may make older geometry unsuitable.')
    lap=session.laps.pick_fastest()
    if lap is None:
        raise ValueError('No reference lap available.')
    track=lap.get_pos_data()[['X','Y']].dropna()
    try:
        corners=session.get_circuit_info().corners
    except Exception:
        corners=pd.DataFrame()
    return track,corners


@st.cache_data(show_spinner=False,max_entries=8)
def detected_circuit_geometry(info, use_previous_year=False):
    """Resolve the meeting automatically; historical layouts require explicit opt-in."""
    from services.fastf1_service import fastf1
    meeting=info.get('Meeting',{})
    date=pd.Timestamp(info['StartDate'])
    year=date.year-int(use_previous_year)
    schedule=fastf1.get_event_schedule(year,include_testing=False)
    location=str(meeting.get('Location','')).casefold()
    matched=schedule.loc[schedule.Location.astype(str).str.casefold().eq(location)]
    if matched.empty:raise ValueError('No matching circuit in the schedule. Use the manual circuit selector below.')
    event=matched.iloc[0]
    # FP1 is normally the first available source of this weekend's track coordinates.
    selection=(year,int(event.RoundNumber),'R' if use_previous_year else 'FP1')
    return circuit_geometry(selection,meeting['Location'],info['StartDate'],use_previous_year)
