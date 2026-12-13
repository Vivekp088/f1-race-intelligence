from datetime import datetime
import pandas as pd
import streamlit as st
from components.pitwall import theme
from components.watch_companion import render as watch_companion
from services.archive_service import race_catalogue,session_clock
from services.fastf1_service import load_fastf1
from views import race_replay,telemetry,strategy


def render():
    theme()
    st.subheader('Watch & Replay')
    st.caption('Live viewing companion · official tracker · previous-race analysis')
    watch_companion('archive')
    st.markdown('### Previous races')
    st.write('Watch the broadcast replay in your official player while exploring the same race’s timing, strategy and approximate position replay here.')
    year=st.selectbox('Archive season',list(range(datetime.now().year,2017,-1)),index=1,key='archive_year')
    if st.button('Find previous races'):
        try:
            with st.spinner('Loading past-race catalogue…'):
                st.session_state['archive_catalogue']=(year,race_catalogue(year))
        except Exception:
            st.error('The race catalogue could not be loaded. Try Find previous races again.')
    saved=st.session_state.get('archive_catalogue')
    if not saved or saved[0]!=year:
        st.info('Choose a season and find previous races. Today’s and upcoming races are excluded from this catalogue.')
        return
    if not saved[1]:
        st.info('No completed races were found. Choose an earlier season.')
        return
    race=st.selectbox('Previous Grand Prix',saved[1],format_func=lambda r:f"{r['date']} · {r['name']}")
    selected=(year,race['round'],'R')
    st.markdown(f"**{year} · {race['name']}**")
    st.link_button('Find this replay on F1 TV','https://f1tv.formula1.com/')
    st.caption('Opens the official catalogue: select the displayed season and Grand Prix there. This is not a direct event link. Replay availability and release delays depend on your subscription and region.')
    if st.button('Load this race’s data',type='primary'):
        st.session_state['archive_loaded']=selected
        st.session_state['selection']=selected
    if st.session_state.get('archive_loaded')!=selected:
        st.info('Load this race’s data to open the replay and analysis tools.')
        return
    try:
        with st.spinner('Loading cached historical race data…'):
            session=load_fastf1(*selected)
    except Exception:
        st.error('The race data could not be loaded. Choose another completed Grand Prix.')
        return
    view=st.radio('Explore race',['Track replay','Telemetry','Strategy','Classification'],horizontal=True)
    if view=='Track replay':
        with st.expander('Manually align with your video replay'):
            st.caption('You control the official video separately. Use a shared race-start anchor; the dashboard does not read or control the player.')
            start=session.session_start_time
            start_seconds=pd.Timedelta(start).total_seconds() if pd.notna(start) else None
            if start_seconds is None:
                st.info('A session race-start anchor is unavailable. Use the replay seek slider manually.')
            else:
                a,b=st.columns(2)
                video_start=a.number_input('Video timestamp at race start (seconds)',min_value=0.,value=0.,step=1.)
                video_now=b.number_input('Current video timestamp (seconds)',min_value=0.,value=0.,step=1.)
                clock=session_clock(video_now,video_start,start_seconds)
                st.metric('Target FastF1 session clock',f'{clock/60:.2f} minutes')
                if st.button('Align tracker to video timestamp'):
                    identity='_'.join(map(str,selected))
                    st.session_state['prepared']=selected
                    st.session_state['replay_target_'+identity]=max(0,clock)
                st.caption('Alignment uses your manually entered timestamps. Start/pause the official player separately; the dashboard does not control it.')
        race_replay.render(session,selected)
    elif view=='Telemetry':telemetry.render(session,selected)
    elif view=='Strategy':strategy.render(session,selected)
    else:
        st.dataframe(pd.DataFrame(session.results)[[c for c in ['Position','Abbreviation','TeamName','Points','Status'] if c in session.results]],hide_index=True,width='stretch')
