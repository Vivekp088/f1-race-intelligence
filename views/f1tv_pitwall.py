"""Personal F1 TV timing workspace, independent of OpenF1 authentication."""
from components.session_bests import render as session_bests
from pathlib import Path
from components.pitwall_canvas import render as movable_dashboard
from utils.driver_comparison import enriched_board,compare_table
from urllib.parse import urljoin,urlparse
import json
import pandas as pd
import streamlit as st
from components.watch_companion import render as watch_companion
from components.pitwall import theme,session_banner,tyre_grid,sector_cards
from components.timing_tower import tower_html
from components.radio_clip import render_clip
from services.f1tv_service import F1TVStream,timing_board,positions,indexed,car_telemetry
from services.command_center_service import circuit_geometry,detected_circuit_geometry
from views.command_center import draw_map

PROFILE=Path(__file__).resolve().parents[1]/'.pitwall-preferences.json'


def preferences():
    try:
        result=json.loads(PROFILE.read_text())
        return result if isinstance(result,dict) else {}
    except (ValueError,OSError):return {}


def render():
    theme()
    st.subheader('My F1 TV Pit Wall')
    st.caption('Your account · your driver · direct F1 timing stream · experimental integration')
    watch_companion('f1tv')
    token=st.session_state.get('_f1tv_token')
    if not token:
        st.info('Open Connect your F1 TV account in the sidebar and sign in locally. This connection uses F1 timing directly; it does not use an OpenF1 account.')
        return
    if not token.is_valid():
        st.warning('Your F1 login expired. Sign in again in the sidebar.')
        return
    col1,col2=st.columns(2)
    if col1.button('Connect to current F1 session',type='primary'):
        old=st.session_state.get('_f1tv_stream')
        if old:old.stop()
        stream=F1TVStream(token)
        st.session_state['_f1tv_stream']=stream
        stream.start()
    if col2.button('Stop timing stream'):
        stream=st.session_state.pop('_f1tv_stream',None)
        if stream:stream.stop()
    stream=st.session_state.get('_f1tv_stream')
    if not stream:
        st.info('During a session, connect to receive the timing topics your account is allowed to access. No live data is simulated while waiting.')
        return
    preview=stream.snapshot()
    drivers=preview['topics'].get('DriverList',{})
    options=[int(n) for n,d in drivers.items() if str(n).isdigit() and isinstance(d,dict)]
    profile=preferences()
    focus=None
    if options:
        preferred=next((n for n in options if drivers[str(n)].get('Tla')==profile.get('driver','VER')),options[0])
        focus=st.selectbox('My driver',options,index=options.index(preferred),format_func=lambda n:drivers[str(n)].get('Tla',str(n)))
        if st.button('Remember my driver'):
            PROFILE.write_text(json.dumps({'driver':drivers[str(focus)].get('Tla',str(focus))}))
            st.success('Driver preference saved locally. Account credentials are not saved.')
    else:
        st.caption('The driver selector appears when the stream returns its driver list.')
    compared=st.multiselect('Compare drivers',options,default=([focus]+[n for n in options if n!=focus][:1]) if focus is not None else [],max_selections=4,format_func=lambda n:drivers[str(n)].get('Tla',str(n)))
    layout=st.radio('Dashboard layout',['Fixed panels','Move & resize widgets'],horizontal=True)
    with st.expander('Load circuit map',expanded=not bool(st.session_state.get('_f1tv_geometry'))):
        previous_year=st.checkbox('Use last year’s circuit layout (may have changed)',value=False)
        if st.button('Load matching circuit automatically',type='primary'):
            info=preview['topics'].get('SessionInfo',{})
            if not info.get('StartDate'):
                st.info('Waiting for the stream to identify this session.')
            else:
                try:
                    with st.spinner('Loading matching circuit coordinates…'):
                        st.session_state['_f1tv_geometry']=(info.get('Key'),detected_circuit_geometry(info,previous_year))
                    st.success('Circuit loaded.')
                except Exception:
                    st.warning('Circuit coordinates are not available from this weekend yet. Try the previous-year option, or use the manual selector below.')
        st.caption('The live timing feed supplies car positions separately from the circuit outline. Loading a matching reference places the cars on the track.')
    with st.expander('Manual circuit reference'):
        st.caption('Select a matching FastF1 circuit in the sidebar. An older reference is permitted only when explicitly selected; the layout may have changed.')
        older=st.checkbox('Use an older circuit reference',value=False)
        if st.button('Attach F1 TV circuit reference'):
            info=preview['topics'].get('SessionInfo',{})
            selection=st.session_state.get('selection')
            location=info.get('Meeting',{}).get('Location')
            date=info.get('StartDate')
            if not selection or not location or not date:
                st.info('Wait for session information and select a matching FastF1 event first.')
            else:
                try:
                    with st.spinner('Loading circuit reference…'):
                        st.session_state['_f1tv_geometry']=(info.get('Key'),circuit_geometry(selection,location,date,older))
                except Exception as exc:st.warning(str(exc))

    @st.fragment(run_every=2)
    def live_view():
        if not token.is_valid():
            stream.stop()
            st.warning('Your F1 login expired. Sign in again.')
            return
        snapshot=stream.snapshot()
        topics=snapshot['topics']
        current_options=[int(n) for n,d in topics.get('DriverList',{}).items() if str(n).isdigit() and isinstance(d,dict)]
        if current_options!=options or topics.get('SessionInfo',{}).get('Key')!=preview['topics'].get('SessionInfo',{}).get('Key'):
            st.rerun()
        info=topics.get('SessionInfo',{})
        received=snapshot['last_message']
        now=pd.Timestamp.now(tz='UTC')
        age=(now-pd.to_datetime(received,utc=True)).total_seconds() if received else None
        if snapshot['connected']:
            st.success(snapshot['status'])
        else:st.info(snapshot['status'])
        if snapshot.get('diagnostics'):
            with st.expander('Connection diagnostics',expanded=True):
                st.json(snapshot['diagnostics'])
                st.caption('Only the connection stage, error category, and HTTP status are shown. Tokens, URLs, headers, and provider response bodies are omitted.')
        st.caption(f"Messages: {snapshot['message_count']} · Last receipt: {received or 'Waiting'} · Source: F1 timing, not OpenF1")
        if age is not None and age>15:
            st.warning(f'No new messages for {age:.0f} seconds. Previously received values may be stale.')
        if not topics:
            if snapshot.get('diagnostics'):
                st.info('The connection stopped before data arrived. Use the diagnostics above, then reconnect after correcting the issue.')
                return
            st.info('Waiting for account-authorized timing data. Some accounts/topics may be unavailable; the official app remains the place to verify your subscription.')
            return
        session_banner({'location':info.get('Meeting',{}).get('Location','F1 session'),'session_name':info.get('Name','Timing stream')},now,True,source_label='F1 TV · STREAMING' if snapshot['connected'] and age is not None and age<=15 else 'F1 TV · WAITING / STALE')
        board=timing_board(topics)
        stats=st.columns(5)
        count=topics.get('LapCount',{})
        stats[0].metric('Race lap',str(count.get('CurrentLap','—'))+' / '+str(count.get('TotalLaps','—')))
        track=topics.get('TrackStatus',{})
        stats[1].metric('Track status',track.get('Message',track.get('Status','—')))
        weather=topics.get('WeatherData',{})
        stats[2].metric('Track °C',weather.get('TrackTemp','—'))
        stats[3].metric('Air °C',weather.get('AirTemp','—'))
        stats[4].metric('Session',topics.get('SessionStatus',{}).get('Status','—'))
        board=enriched_board(board,topics)
        geometry=st.session_state.get('_f1tv_geometry')
        geometry=geometry[1] if geometry and geometry[0]==info.get('Key') else None
        observed=geometry is None and bool(snapshot.get('observed_track'))
        if observed:
            geometry=(pd.DataFrame(snapshot['observed_track']),pd.DataFrame())
        if layout=='Move & resize widgets':
            if observed:
                st.caption('Map reference: observed movement trail, potentially partial. Attach a circuit reference for the full outline.')
            pts=pd.DataFrame(positions(topics))
            if not pts.empty:
                dates=pd.to_datetime(pts.date,utc=True,errors='coerce')
                pts=pts.loc[(dates<=now)&((now-dates).dt.total_seconds()<=5)].sort_values('date').drop_duplicates('driver_number',keep='last')
            movable_dashboard(board,pts,geometry,weather,indexed(topics.get('RaceControlMessages',{}).get('Messages',[])),compared,focus,received)
            session_bests(board)
            return
        with st.expander('Driver comparison',expanded=True):
            if len(compared)<2:
                st.info('Select at least two drivers above to compare their data.')
            else:
                st.dataframe(compare_table(board,compared),hide_index=True,width='stretch')
                columns=[c for c in ['name_acronym','completed_laps','car_provider_at'] if c in board]
                st.dataframe(board.loc[board.driver_number.isin(compared),columns],hide_index=True,width='stretch')
                st.caption('Latest reported values, not a matched-lap experiment. Tyres, lap numbers, conditions and per-topic timestamps may differ. Missing channels stay blank. For distance-aligned lap traces, use Telemetry Analysis.')
        left,right=st.columns([1.15,1.35])
        with left,st.container(border=True):
            st.markdown('#### TIMING / S1 · S2 · S3')
            if board.empty:st.info('Driver/timing data has not arrived.')
            else:
                st.html(tower_html(board,pd.DataFrame(),focus))
                fields=[c for c in ['name_acronym','completed_laps','in_pit','retired'] if c in board]
                with st.expander('Completed laps & pit status'):
                    st.dataframe(board[fields],hide_index=True,width='stretch')
                st.caption('Sector values are the latest reported by F1. Tyre lap counts are provider-reported, not wear percentages. Different topics may arrive at different times.')
        with right,st.container(border=True):
            st.markdown('#### F1 TIMING POSITION TRACKER')
            st.link_button('Open official tracker view','https://www.formula1.com/en/timing/f1-live')
            if observed:
                st.caption('Building track reference from observed on-track movement. This can be partial; it is not the official circuit outline.')
            elif geometry is None:
                st.info('Circuit outline not loaded. A movement trail will appear after several on-track samples. Attach a circuit reference above for a full outline and turns.')
            metadata=[{'driver_number':int(n),'name_acronym':d.get('Tla',str(n)),'team_colour':d.get('TeamColour')} for n,d in topics.get('DriverList',{}).items() if str(n).isdigit() and isinstance(d,dict)]
            draw_map(positions(topics),now,metadata,geometry,focus)
            st.caption('Reconstructed map from the F1 timing Position.z topic, not an embedded official tracker interface. Approximate reported positions. Missing/old markers are omitted. Coordinate access depends on the feed and account entitlement.')
        if not board.empty:
            st.markdown('#### TYRE WALL')
            tyre_grid(board,focus)
            focused=board.loc[board.driver_number.eq(focus)]
            if not focused.empty:
                st.markdown('#### MY DRIVER / CURRENT SECTORS')
                sector_cards(focused.iloc[0])
                car=car_telemetry(topics,focus)
                if car:
                    metrics=st.columns(4)
                    for cell,label,key in zip(metrics,['Speed km/h','Throttle %','Gear','DRS code'],['speed','throttle','gear','drs_code']):
                        cell.metric(label,car.get(key) if car.get(key) is not None else '—')
                    st.caption(f"Car telemetry timestamp: {car.get('provider_at') or 'Unavailable'} · DRS is the raw status code; this topic may have different freshness from timing.")
        a,b=st.columns(2)
        with a:
            st.markdown('#### RACE CONTROL')
            messages=indexed(topics.get('RaceControlMessages',{}).get('Messages',[]))
            if messages:st.dataframe(pd.DataFrame(messages[-10:][::-1]),hide_index=True,width='stretch')
            else:st.info('No race-control messages received.')
        with b:
            st.markdown('#### MY DRIVER / RADIO TEXT')
            clips=indexed(topics.get('TeamRadio',{}).get('Captures',[]))
            selected=[c for c in clips if str(c.get('RacingNumber'))==str(focus)]
            path=info.get('Path','')
            for clip in selected[-3:][::-1]:
                url=urljoin('https://livetiming.formula1.com/static/'+path,str(clip.get('Path','')))
                if path and urlparse(url).hostname=='livetiming.formula1.com':
                    render_clip({'date':clip.get('Utc','Timestamp unavailable'),'recording_url':url},'f1tv_radio')
            if not selected:st.info('No released radio clips for this driver have arrived.')
            st.caption('Transcripts require a downloadable released recording. Protected or unavailable audio is reported as unavailable.')
        session_bests(board)
        with st.expander('Received topics & freshness'):
            st.dataframe(pd.DataFrame([{'Topic':key,**value} for key,value in snapshot['received'].items()]),hide_index=True)
    live_view()
