"""Broadcast-inspired BI workspace with honest historical and live states."""
from urllib.parse import urlparse
from services.openf1_auth import get_access_token
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from services.command_center_service import load_bundle, map_window, circuit_geometry
from utils.command_center import timing_board, visible_laps, as_of, latest, team_color, format_seconds
from views.openf1_pages import session_picker
from components.timing_tower import tower_html
from components.radio_clip import render_clip
from components.pitwall import theme, session_banner, tyre_grid, sector_cards
from services.openf1_service import historical



def render(year):
    theme()
    st.subheader('Race Command Center')
    st.caption('A single-screen race workspace · select a driver to connect the timing, tyre, sector and radio panels')
    try:
        with st.expander('Select race session',expanded=not bool(st.session_state.get('open_sessions'))):
            record=session_picker(year)
        if not record:
            st.markdown('### Your race, on one screen')
            st.write('Follow the field on the circuit, compare all three sectors, inspect tyre stints, and listen to available team-radio clips. Select a session above to begin.')
            if year==2025 and st.button('Explore 2025 Australian Grand Prix',type='primary'):
                with st.spinner('Finding the historical race…'):
                    records=historical('sessions',(('year',2025),('country_name','Australia'),('session_name','Race')))
                    if records:
                        st.session_state['open_sessions']=(2025,records)
                        st.rerun()
                    else:
                        st.info('The provider returned no matching race. Use the session selector above.')
            return
        mode=st.radio('Data mode',['Historical race explorer','Live OpenF1'],horizontal=True)
        live=mode=='Live OpenF1'
        start=pd.to_datetime(record.get('date_start'),utc=True,errors='coerce')
        end=pd.to_datetime(record.get('date_end'),utc=True,errors='coerce')
        now=pd.Timestamp.now(tz='UTC')
        if pd.isna(start) or pd.isna(end) or end<=start:
            st.warning('This session does not have a usable time range yet.')
            return
        if live:
            if not get_access_token():
                st.info('Switch on Connect to live OpenF1 data in the sidebar and sign in with your OpenF1 API credentials, or paste an access token.')
                return
            if not start<=now<=end:
                st.info('Select a currently scheduled session for live mode. Use the historical explorer for completed races. Provider session dates are used to determine availability.')
                return
        elif end>now:
            st.info('This session has not finished. Select Live OpenF1 or choose a completed session.')
            return
        session_key=record['session_key']
        saved_key=f'command_bundle_{session_key}_{live}'
        a,b,c=st.columns([2,2,3])
        with a:
            auto=st.checkbox('Auto-refresh',value=False,disabled=not live)
        with b:
            interval=st.selectbox('Refresh every',[30,60,120],index=1,format_func=lambda x:f'{x} seconds')
        with c:
            show_map=st.checkbox('Fetch position map',value=True,help='Requests a bounded 12-second position window. Coordinates are approximate; all drivers may not have a recent sample.')
        if not live:
            seconds=max(1,int((end-start).total_seconds()))
            offset=st.slider('Historical session clock',0,seconds,value=seconds//2,step=1,format='%d seconds',key=f'command_seek_{session_key}')
            cutoff=start+pd.Timedelta(seconds=offset)
        else:
            cutoff=None
        with st.expander('Circuit outline & every numbered turn',expanded=False):
            st.caption('Load the same event in the FastF1 sidebar, then attach its circuit reference here. This adds numbered corners; the API does not publish a separate official timing split for every turn.')
            allow_older=st.checkbox('Allow an older circuit reference (layout may differ)',value=False,help='Useful during a live session when FastF1 telemetry for the current weekend is not yet available. Select an earlier race at the same location in the sidebar.')
            if st.button('Attach circuit & turn reference'):
                selection=st.session_state.get('selection')
                if selection is None:
                    st.info('Load the matching FastF1 event in the sidebar first.')
                else:
                    try:
                        with st.spinner('Loading circuit reference…'):
                            st.session_state[f'command_geometry_{session_key}']=circuit_geometry(selection,record.get('location'),record['date_start'],allow_older)
                            st.session_state[f'command_geometry_source_{session_key}']=f'{selection[0]} / round {selection[1]} / {selection[2]}'
                    except Exception:
                        st.warning('Circuit reference could not be attached. Choose a matching completed FastF1 event.')
            geometry=st.session_state.get(f'command_geometry_{session_key}')
            if geometry is not None:
                st.success(f'Circuit reference attached · {len(geometry[1])} numbered turns')
                st.caption(f"Reference source: {st.session_state.get(f'command_geometry_source_{session_key}', 'FastF1')} · Check layout compatibility when using an older event.")
                corners=geometry[1]
                if not corners.empty:
                    fields=[c for c in ['Number','Letter','Distance'] if c in corners]
                    st.dataframe(corners[fields],hide_index=True,width='stretch')
                    st.caption('Distances are approximate along the reference lap, in metres; turn markers are manually curated metadata.')
        drivers=st.session_state.get(saved_key,{}).get('drivers',[])
        options=[r['driver_number'] for r in drivers]
        names={r['driver_number']:r.get('name_acronym',str(r['driver_number'])) for r in drivers}
        focus=st.selectbox('Driver focus',options,format_func=lambda n:names.get(n,str(n)),index=options.index(1) if 1 in options else 0) if options else None

        @st.fragment(run_every=interval if live and auto else None)
        def cockpit():
            refresh=st.button('Refresh command center',type='primary')
            if live and not get_access_token():
                st.rerun()
            if live and pd.Timestamp.now(tz='UTC')>end:
                st.warning('The scheduled session has ended. Automatic requests have stopped; switch to historical mode.')
                return
            previous=st.session_state.get(saved_key,{})
            if not previous or refresh or (live and auto):
                with st.spinner('Fetching timing, tyres, weather, race control and radio…'):
                    previous=load_bundle(session_key,live,previous)
                    st.session_state[saved_key]=previous
                # Driver selector lives outside the fragment; refresh once after first load.
                if not options and previous.get('drivers'):
                    st.rerun()
            point=pd.Timestamp.now(tz='UTC') if live else cutoff
            if live and point>end:
                st.warning('The scheduled session has ended. Automatic requests have stopped; switch to historical mode.')
                return
            draw(previous,point,live,record,focus,show_map)
        cockpit()
    except Exception:
        st.error('The race center could not load this session. Select another session and retry.')


def draw(bundle,cutoff,live,record,focus,show_map):
    errors=bundle.get('errors',{})
    if errors:
        with st.expander(f'{len(errors)} feeds unavailable / stale',expanded=True):
            for name,message in errors.items():
                st.warning(f'{name}: {message}')
    session_banner(record,cutoff,live)
    board=timing_board(bundle,cutoff)
    laps=visible_laps(bundle.get('laps',[]),cutoff)
    weather=as_of(bundle.get('weather',[]),cutoff)
    controls=as_of(bundle.get('race_control',[]),cutoff)
    metrics=st.columns(5)
    metrics[0].metric('Latest started lap',int(board.lap_number.max()) if 'lap_number' in board and board.lap_number.notna().any() else '—')
    leader=board.loc[board.position.eq(1)] if 'position' in board else pd.DataFrame()
    metrics[1].metric('Recorded leader',leader.iloc[0].get('name_acronym',leader.iloc[0].driver_number) if not leader.empty else '—')
    last_weather=weather.iloc[-1] if not weather.empty else {}
    metrics[2].metric('Track °C',last_weather.get('track_temperature','—'))
    metrics[3].metric('Air °C',last_weather.get('air_temperature','—'))
    rain=last_weather.get('rainfall')
    metrics[4].metric('Rain sensor','Wet' if rain==1 else 'Dry' if rain==0 else '—')
    dated=[pd.to_datetime(r.get('date'),utc=True,errors='coerce') for ep in ['position','intervals','weather'] for r in bundle.get(ep,[])]
    dates=[d for d in dated if pd.notna(d) and d<=cutoff]
    if dates:
        age=(cutoff-max(dates)).total_seconds()
        st.caption(f'Newest timed observation: {max(dates).isoformat()} · age {age:.0f}s at displayed clock. Different panels can have older observations.')
        if live and age>120:
            st.warning('Feed appears stale: no timed observations within the last two minutes.')
    st.caption(f"Last fetch attempt: {bundle.get('fetched_at','—')} · Partial failures retain older observations. Radio and timing can lag the broadcast.")
    left,right=st.columns([1.15,1.35],gap='medium')
    with left, st.container(border=True):
        st.markdown('#### TIMING TOWER / S1 · S2 · S3')
        if board.empty:
            st.info('No driver metadata or timing observations available.')
        else:
            st.html(tower_html(board,laps,focus))
            st.caption('Purple = best observed sector; green = personal best; amber = other recorded time. Sectors belong to the latest started lap; missing sectors stay blank. Tyre laps are estimates, not wear percentages.')
            with st.expander('Per-driver observation timestamps'):
                fields=[c for c in ['name_acronym','driver_number','position_at','intervals_at','date_start'] if c in board]
                st.dataframe(board[fields],hide_index=True,width='stretch')
            st.download_button('Export timing snapshot CSV',board.to_csv(index=False).encode(),file_name=f'timing_{record["session_key"]}.csv',mime='text/csv')
    with right, st.container(border=True):
        st.markdown('#### CIRCUIT / DRIVER POSITIONS')
        geometry=st.session_state.get(f'command_geometry_{record["session_key"]}')
        locations=[]
        if show_map:
            try:
                locations=map_window(record['session_key'],cutoff,live)
            except Exception:
                st.warning('Driver positions could not be loaded. Try a different replay time or refresh the snapshot.')
        draw_map(locations,cutoff,bundle.get('drivers',[]),geometry,focus)
        st.caption('Approximate coordinates, not precise GPS. Markers older than 5 seconds are omitted. Historical corners are a circuit reference; no official per-turn timing feed is available.')
    if not board.empty:
        with st.expander('TYRE WALL / All drivers',expanded=True):
            tyre_grid(board,focus)
            st.caption('*Estimated completed laps on this tyre set. Tyre age does not indicate remaining grip.')
    detail,radio=st.columns([1.35,1])
    with detail, st.container(border=True):
        st.markdown('#### DRIVER FOCUS / TYRES & PACE')
        focus_rows=board.loc[board.driver_number.eq(focus)] if not board.empty else pd.DataFrame()
        if not focus_rows.empty:
            row=focus_rows.iloc[0]
            st.markdown(f"**{row.get('full_name', row.get('name_acronym', focus))}** · {row.get('team_name', '')}")
            sector_cards(row)
            a,b,c=st.columns(3)
            a.metric(str(row.get('name_acronym',focus)),row.get('compound') or 'Unknown')
            tyre=row.get('estimated_tyre_laps')
            b.metric('Est. laps on set',int(tyre) if pd.notna(tyre) else '—')
            c.metric('Last completed lap',format_seconds(row.get('lap_duration',float('nan'))))
            if not laps.empty:
                selected=laps.loc[laps.driver_number.eq(focus) & laps.lap_duration.notna()]
                if not selected.empty:
                    st.plotly_chart(px.line(selected,x='lap_number',y='lap_duration',markers=True,template='plotly_dark',labels={'lap_number':'Lap','lap_duration':'Seconds'},title='Recorded lap pace · pit/weather effects included').update_layout(height=260,margin=dict(t=40,b=20)),width='stretch',key='command_pace')
            intervals=as_of(bundle.get('intervals',[]),cutoff)
            if not intervals.empty and 'gap_to_leader' in intervals:
                battle=intervals.loc[intervals.driver_number.eq(focus)].copy()
                battle['gap_seconds']=pd.to_numeric(battle.gap_to_leader,errors='coerce')
                battle=battle.loc[battle.date>=cutoff-pd.Timedelta(minutes=15)].dropna(subset=['gap_seconds'])
                if len(battle)>1:
                    st.plotly_chart(px.line(battle,x='date',y='gap_seconds',template='plotly_dark',labels={'date':'UTC','gap_seconds':'Seconds to leader'},title='Battle lens · last 15 minutes of recorded gaps').update_layout(height=240,margin=dict(t=40,b=20)),width='stretch',key='command_battle')
            st.caption('Tyre age = provider starting age + estimated completed laps on the current stint. It does not measure grip or remaining tyre life.')
        else:
            st.info('Select a driver after loading timing data.')
    with radio, st.container(border=True):
        st.markdown('#### TEAM RADIO / TEXT & SUBTITLES')
        clips=as_of(bundle.get('team_radio',[]),cutoff)
        if not clips.empty and focus is not None:
            clips=clips.loc[clips.driver_number.eq(focus)]
        if clips.empty:
            st.info('No released radio clips for this driver at the displayed time. Many 2026 sessions have no radio coverage.')
        else:
            records=clips.tail(5).iloc[::-1].to_dict('records')
            for clip in records:
                render_clip(clip,'command_radio')
        st.caption('Selected published exchanges only; not continuous team communication. Audio never autoplays on refresh. Historical clips follow the selected session clock.')
    st.markdown('#### RACE CONTROL / FLAGS / SAFETY CAR')
    if controls.empty:
        st.info('No race-control messages before the displayed time.')
    else:
        fields=[c for c in ['date','flag','category','lap_number','driver_number','message'] if c in controls]
        st.dataframe(controls[fields].tail(8).iloc[::-1],hide_index=True,width='stretch')
    with st.expander('Data coverage & mode notes'):
        st.write('Live mode polls at 30–120 second intervals and is not a broadcast-synchronized stream. Historical mode reconstructs panels from provider timestamps; corrections/publication delays cannot be recreated. Stint choices use the driver’s lap progression. Radio availability varies; no private communications are accessed.')
        st.json(bundle.get('feed_fetch_at',{}))


def draw_map(records,cutoff,drivers,geometry,focus):
    fig=go.Figure()
    if geometry is not None:
        track,corners=geometry
        fig.add_trace(go.Scatter(x=track.X,y=track.Y,mode='lines',line=dict(color='#596b88',width=10),hoverinfo='skip',name='Circuit reference'))
        if not corners.empty:
            choices=['All turns']+[f'T{int(r.Number)}{str(r.get("Letter", "") or "")}' for _,r in corners.iterrows()]
            selected_turn=st.selectbox('Turn focus',choices,key='command_turn_focus')
            labels=['T'+str(int(r.Number))+str(r.get('Letter','') or '') for _,r in corners.iterrows()]
            fig.add_trace(go.Scatter(x=corners.X,y=corners.Y,mode='markers+text',text=labels,textposition='top center',marker=dict(size=5,color='#a6b0c4'),textfont=dict(size=10,color='#bdc8da'),name='Numbered turns'))
            if selected_turn!='All turns':
                marker=corners.iloc[choices.index(selected_turn)-1]
                fig.add_trace(go.Scatter(x=[marker.X],y=[marker.Y],mode='markers',marker=dict(size=27,color='rgba(240,68,82,.3)',line=dict(color='#ff6573',width=2)),name=selected_turn,hovertemplate=selected_turn+'<extra></extra>'))
                distance=marker.get('Distance')
                if pd.notna(distance):
                    st.caption(f'{selected_turn} · approximately {float(distance):,.0f} m along the circuit reference lap')

    positions=latest(records,cutoff)
    if not positions.empty:
        positions=positions.loc[(cutoff-positions.date).dt.total_seconds()<=5]
        metadata={r['driver_number']:r for r in drivers}
        for row in positions.to_dict('records'):
            driver=metadata.get(row['driver_number'],{})
            fig.add_trace(go.Scatter(x=[row.get('x')],y=[row.get('y')],mode='markers+text',text=[driver.get('name_acronym',str(row['driver_number']))],textposition='top center',marker=dict(size=17 if row['driver_number']==focus else 10,color=team_color(driver.get('team_colour')),line=dict(color='white',width=2 if row['driver_number']==focus else .5)),customdata=[[str(row['date'])]],hovertemplate='%{text}<br>%{customdata[0]}<extra></extra>',name=str(row['driver_number'])))
    if geometry is None and not positions.empty:
        st.warning('Driver positions are available, but the circuit outline is not loaded. Attach a circuit reference to place the markers on a complete track map.')
    if geometry is None and positions.empty:
        st.info('Enable the position map for recent markers, or attach the matching FastF1 circuit to see its outline and numbered turns.')
        return
    fig.update_layout(template='plotly_dark',height=555,showlegend=False,paper_bgcolor='#101725',plot_bgcolor='#101725',margin=dict(t=10,b=10,l=10,r=10),xaxis=dict(visible=False),yaxis=dict(visible=False,scaleanchor='x',scaleratio=1),uirevision='command_map')
    st.plotly_chart(fig,width='stretch',key='command_map')
    if positions.empty and records:
        st.caption('No position sample within five seconds of the displayed time.')
