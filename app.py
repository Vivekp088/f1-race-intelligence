"""F1 Race Intelligence — local Streamlit pit wall."""
from datetime import datetime
from ui_nav import PAGE_GROUPS, page_label, page_summary
import streamlit as st
from components.f1tv_connection import render as f1tv_connection
from components.live_connection import render as live_connection
from services.fastf1_service import get_schedule, load_fastf1
from views import dashboard, race_replay, telemetry, strategy, openf1_pages, driver_analysis, desktop_bridge, command_center, f1tv_pitwall, watch_replay, project_guide, season_calendar

st.set_page_config(page_title='F1 Race Intelligence', page_icon='🏎️', layout='wide')
st.markdown('''<style>
.block-container{padding-top:2rem} h1{letter-spacing:-1.3px} [data-testid="stMetric"]{background:#161c27;border-top:2px solid #e10600;padding:14px;border-radius:8px} [data-testid="stSidebar"]{border-right:1px solid #303744}
</style>''', unsafe_allow_html=True)
st.title('F1 Race Intelligence')
st.caption('Understand the race. Explore the data. · Independent Formula 1 analysis platform')
full_width=st.toggle('Focus mode',key='pitwall_full_width',help='Hide the sidebar for a wider racing dashboard.')
if full_width:
    st.html('<style>section[data-testid="stSidebar"]{display:none!important}.block-container{max-width:100%!important}</style>')
with st.sidebar:
    st.markdown("### Explore F1")
    area = st.selectbox("Section", list(PAGE_GROUPS), key="nav_section")
    if st.session_state.get("nav_page") not in PAGE_GROUPS[area]:
        st.session_state["nav_page"] = PAGE_GROUPS[area][0]
    page = st.radio("Pages", PAGE_GROUPS[area], format_func=page_label, key="nav_page")
    st.caption(page_summary(page))
    st.divider()
    if page=='My F1 TV Pit Wall':
        f1tv_connection()
    else:
        live_connection()
    year = st.selectbox('Season', list(range(datetime.now().year, 2017, -1)), index=1)
    # Explicit schedule loading keeps first startup offline and inexpensive.
    if st.button('Find Grand Prix sessions'):
        try:
            with st.spinner('Loading season schedule…'):
                st.session_state['schedule'] = (year, get_schedule(year))
        except Exception as exc:
            st.error(f'Schedule unavailable: {exc}')
    events = st.session_state.get('schedule', (None, []))
    if events[0] == year and events[1]:
        event = st.selectbox('Grand Prix', events[1], format_func=lambda r: f'{r[0]} · {r[1]}')
        code = st.selectbox('Session', ['R', 'Q', 'FP1', 'FP2', 'FP3', 'S', 'SQ'])
        if st.button('Load FastF1 session', type='primary'):
            st.session_state['selection'] = (year, event[0], code)
    if st.button('Reload selected session from local cache'):
        load_fastf1.clear()
    st.caption('Practice, sprint and qualifying availability varies by event. Historical telemetry is generally available from 2018.')

selection = st.session_state.get('selection')
session = None
fast_pages = {'F1 Dashboard', 'Interactive Race Replay', 'Telemetry Analysis', 'Race Strategy', 'Driver and Team Analysis'}
if selection and page in fast_pages:
    try:
        with st.spinner("Loading session timing and weather…"):
            session = load_fastf1(*selection)
        st.caption(f"SELECTED · {selection[0]} / {session.event['EventName']} / {session.name} · Historical FastF1")
    except Exception as exc:
        st.error(f'Session unavailable: {exc}. Try another completed session.')
if page == '2027 Season Calendar':
    season_calendar.render()
elif page == 'Guide & Data Flow':
    project_guide.render()
elif page == 'Watch & Replay':
    watch_replay.render()
elif page == 'My F1 TV Pit Wall':
    f1tv_pitwall.render()
elif page == 'Race Command Center':
    command_center.render(year)
elif page == 'Desktop Bridge':
    desktop_bridge.render()
elif page in {'Live Timing', 'Team Radio', 'Race Control & Weather'}:
    openf1_pages.render(page, year)
elif session is None:
    st.info('Choose a season, find Grand Prix sessions, then load a completed session in the sidebar. OpenF1 pages have their own session selector.')
else:
    try:
        {'F1 Dashboard': dashboard.render, 'Interactive Race Replay': race_replay.render,
         'Telemetry Analysis': telemetry.render, 'Race Strategy': strategy.render,
         'Driver and Team Analysis': driver_analysis.render}[page](session, selection)
    except Exception as exc:
        st.error(f'This analysis could not be completed: {exc}. Data availability varies by session.')
st.divider()
st.caption('Independent community project · Not affiliated with Formula 1 or FIA · Data: FastF1, OpenF1 and optional F1 timing · Protected video stays in the official player')
