from services.openf1_auth import get_access_token
from datetime import datetime, timezone, timedelta
from urllib.parse import urlparse
import pandas as pd
import plotly.express as px
import streamlit as st
from services.openf1_service import historical, polling
from utils.analysis import latest_by_driver
from components.radio_clip import render_clip


def session_picker(year):
    if year < 2023:
        st.info('OpenF1 historical coverage starts in 2023.')
        return None
    if st.button('Find OpenF1 sessions', key='open_sessions_button'):
        with st.spinner('Loading OpenF1 session catalogue…'):
            st.session_state['open_sessions'] = (year, historical('sessions', (('year', year),)))
    saved = st.session_state.get('open_sessions', (None, []))
    if saved[0] != year:
        st.info('Find OpenF1 sessions for this season to begin.')
        return None
    rows = sorted((row for row in saved[1] if row.get('session_key')),
                  key=lambda row: str(row.get('date_start') or ''), reverse=True)
    if not rows:
        st.info(f'No usable sessions found for {year}. Choose an earlier season or try Find OpenF1 sessions again later.')
        return None
    return st.selectbox('OpenF1 session', rows, format_func=lambda r: f"{r.get('location', '')} / {r.get('session_name', '')} / {str(r.get('date_start', ''))[:10]}")


def table(rows):
    if rows:
        st.dataframe(pd.DataFrame(rows), hide_index=True, width='stretch')
    else:
        st.info('No records published for this session. Try a different completed race.')


def standings(year):
    record = session_picker(year)
    if not record:
        return
    if record.get('session_name') != 'Race':
        st.info('Championship endpoints support race sessions only.')
        return
    params = (('session_key', record['session_key']),)
    for endpoint, title in [('championship_drivers', 'Driver championship'), ('championship_teams', 'Constructor championship')]:
        st.subheader(title)
        try:
            table(historical(endpoint, params))
        except Exception:
            st.info(f'{title} could not be loaded. Choose another completed race.')


def render(page, year):
    st.subheader(page)
    st.caption('OpenF1 hosted API · historical coverage from 2023 · UTC timestamps')
    try:
        record = session_picker(year)
        if not record:
            return
        key = record['session_key']
        params = (('session_key', key),)
        end = pd.to_datetime(record.get('date_end'), utc=True, errors='coerce')
        completed = pd.notna(end) and end < pd.Timestamp.now(tz='UTC')
        st.info('HISTORICAL MODE' if completed else 'CURRENT / UPCOMING SESSION · real-time access requires an OpenF1 subscription')
        if not completed and not get_access_token():
            st.warning('Connect through Live data connection in the sidebar to request current-session data. Use OpenF1 credentials, not your F1 TV login.')
            return
        if page == 'Team Radio':
            radio(record, params)
        elif page == 'Race Control & Weather':
            control_weather(params)
        else:
            timing(record, params, completed)
    except Exception:
        st.error('OpenF1 data could not be loaded. Try another session or refresh the session list.')


def radio(record, params):
    drivers = [row for row in historical('drivers', params) if row.get('driver_number') is not None]
    if not drivers:
        st.info('No driver details were published for this session. Choose another completed race.')
        return
    driver = st.selectbox('Radio driver', drivers, format_func=lambda r: f"{r.get('name_acronym', '')} · {r.get('full_name', r['driver_number'])}")
    identity=(record['session_key'], driver['driver_number'])
    if st.button('Find recordings'):
        st.session_state['radio_recordings']=(identity,historical('team_radio', params + (('driver_number', driver['driver_number']),)))
    saved=st.session_state.get('radio_recordings')
    if not saved or saved[0]!=identity:
        st.info('Select Find recordings to check for released clips for this driver.')
        return
    records=saved[1]
    records = sorted(records, key=lambda r: str(r.get('date') or ''))
    if not records:
        st.info('No recordings are available for this driver and session. No transcript has been generated.')
        return
    for clip in records:
        render_clip(clip,'radio_page')
    st.caption('Recordings are supplied by OpenF1; completeness varies. Automatic synchronization to a FastF1 replay is not implemented.')


def control_weather(params):
    if st.button('Refresh race control & weather'):
        historical.clear('race_control', params)
        historical.clear('weather', params)
    messages = historical('race_control', params)
    flags = st.multiselect('Filter category / flag', sorted({str(r.get('flag') or r.get('category') or 'Other') for r in messages}))
    filtered = [r for r in messages if not flags or str(r.get('flag') or r.get('category') or 'Other') in flags]
    table(sorted(filtered, key=lambda r: str(r.get('date') or ''), reverse=True))
    weather = pd.DataFrame(historical('weather', params))
    if 'date' in weather:
        weather['date'] = pd.to_datetime(weather['date'], utc=True, errors='coerce')
        weather = weather.dropna(subset=['date']).sort_values('date')
    if weather.empty or 'date' not in weather:
        st.info('No weather observations were published. Choose another session to compare conditions.')
        return
    channels = [c for c in ['air_temperature', 'track_temperature', 'wind_speed', 'wind_direction', 'rainfall', 'humidity'] if c in weather and weather[c].notna().any()]
    if not channels:
        st.info('The weather feed has timestamps but no measurements. Choose a different session.')
        return
    metric = st.selectbox('Weather measurement', channels)
    st.caption(f'{metric.replace("_", " ").capitalize()} over the selected session, in UTC. The table provides the measured values.')
    st.plotly_chart(px.line(weather, x='date', y=metric, template='plotly_dark'), width='stretch')
    st.dataframe(weather.tail(10), hide_index=True)


def timing(record, params, completed):
    interval = st.selectbox('Polling interval (seconds)', [30, 60, 120], index=1)
    auto = st.checkbox('Enable polling', disabled=completed, value=False)
    st.caption('Historical timing is a final recorded snapshot. Live polling fetches only recent timing updates; stale fields retain their own timestamps. DRS car telemetry is omitted to avoid large downloads.')
    # No full-session high-frequency car_data/location requests.
    @st.fragment(run_every=interval if auto and not completed else None)
    def panel():
        refresh = st.button('Refresh timing snapshot')
        if not completed and not get_access_token():
            st.rerun()
        cache_key = f'timing_{record["session_key"]}'
        previous = st.session_state.get(cache_key, {})
        if not previous or refresh or auto:
            bundle = {}
            fetched = datetime.now(timezone.utc).isoformat()
            for endpoint in ['position', 'laps', 'intervals', 'stints', 'pit']:
                query = params
                if not completed and endpoint in ['position', 'intervals']:
                    query += (('date>', (datetime.now(timezone.utc)-timedelta(seconds=120)).isoformat()),)
                try:
                    if completed:
                        if refresh:
                            historical.clear(endpoint, query)
                        rows = historical(endpoint, query)
                    else:
                        rows, fetched = polling(endpoint, query)
                    # Preserve latest event for each driver across incremental windows.
                    if not completed and endpoint in ['position', 'intervals']:
                        rows = latest_by_driver(previous.get(endpoint, []) + rows).to_dict('records')
                    bundle[endpoint] = rows
                except Exception:
                    fallback = 'Showing previous records.' if previous.get(endpoint) else 'Try refreshing the snapshot.'
                    st.warning(f'{endpoint} unavailable. {fallback}')
                    bundle[endpoint] = previous.get(endpoint, [])
            bundle['fetched_at'] = fetched
            st.session_state[cache_key] = bundle
        bundle = st.session_state[cache_key]
        board = latest_by_driver(bundle.get('position', []))
        for endpoint, time_field, columns in [
            ('laps', 'date_start', ['lap_number', 'lap_duration', 'duration_sector_1', 'duration_sector_2', 'duration_sector_3', 'date_start']),
            ('intervals', 'date', ['gap_to_leader', 'interval', 'date']),
            ('stints', 'stint_number', ['compound', 'tyre_age_at_start', 'lap_start', 'lap_end']),
            ('pit', 'date', ['pit_duration', 'lap_number', 'date'])]:
            rows = bundle.get(endpoint, [])
            if endpoint == 'stints':
                extra = pd.DataFrame(rows)
                if 'driver_number' not in extra:
                    continue
                if 'stint_number' in extra:
                    extra = extra.sort_values('stint_number', na_position='first')
                extra = extra.dropna(subset=['driver_number']).drop_duplicates('driver_number', keep='last')
            else:
                extra = latest_by_driver(rows, time_field)
            if not extra.empty:
                keep = ['driver_number'] + [c for c in columns if c in extra]
                extra = extra[keep].rename(columns={c: f'{endpoint}_{c}' for c in keep if c != 'driver_number'})
                board = board.merge(extra, on='driver_number', how='outer')
        try:
            metadata = pd.DataFrame(historical('drivers', params))
            if not metadata.empty and not board.empty:
                fields = [c for c in ['driver_number', 'name_acronym', 'full_name', 'team_name'] if c in metadata]
                board = board.merge(metadata[fields].drop_duplicates('driver_number'), on='driver_number', how='left')
        except Exception:
            st.caption('Driver metadata unavailable; showing driver numbers.')
        if board.empty:
            st.info('No timing records yet. Refresh the timing snapshot or choose a completed session.')
        else:
            if 'position' in board:
                board = board.sort_values('position', na_position='last')
            st.dataframe(board, hide_index=True, width='stretch')
        st.caption(f"Last fetch attempt (UTC): {bundle['fetched_at']} · Provider timestamps are shown per feed; fetch time does not guarantee fresh observations.")
    panel()
