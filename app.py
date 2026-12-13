"""F1 Race Intelligence — local Streamlit pit wall."""
from datetime import datetime
from components.ui_nav import PAGE_GROUPS, page_label, page_summary
import streamlit as st
from components.f1tv_connection import render as f1tv_connection
from components.live_connection import render as live_connection
from services.fastf1_service import get_schedule, load_fastf1
from views import dashboard, race_replay, telemetry, strategy, openf1_pages, driver_analysis, desktop_bridge, command_center, f1tv_pitwall, watch_replay, project_guide, season_calendar

st.set_page_config(page_title='F1 Race Intelligence', page_icon='🏎️', layout='wide')
st.markdown('''<style>
.block-container{padding-top:2rem} h1{letter-spacing:-1.3px} [data-testid="stMetric"]{background:#161c27;border-top:2px solid #e10600;padding:14px;border-radius:8px} [data-testid="stSidebar"]{border-right:1px solid #303744}
[data-testid="stApp"] :is(button,a,[role="combobox"],[role="slider"]):focus-visible{
    outline:3px solid #78cff5;outline-offset:3px
}
</style>''', unsafe_allow_html=True)
# Bookmarked selections use explicit, validated URL parameters; no user account needed.
if 'selection' not in st.session_state:
    try:
        bookmarked = (int(st.query_params.get('race_year', '0')),
                      int(st.query_params.get('race_round', '0')),
                      str(st.query_params.get('race_session', 'R')))
        if 2018 <= bookmarked[0] <= datetime.now().year and 1 <= bookmarked[1] <= 30 and bookmarked[2] in {'R', 'Q', 'FP1', 'FP2', 'FP3', 'S', 'SQ'}:
            st.session_state['selection'] = bookmarked
    except (ValueError, TypeError):
        pass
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
        except Exception:
            st.error('Schedule temporarily unavailable. Check your network and retry.')
    events = st.session_state.get('schedule', (None, []))
    if events[0] == year and not events[1]:
        st.info('No Grand Prix sessions found. Choose a different season.')
    if events[0] == year and events[1]:
        event = st.selectbox('Grand Prix', events[1], format_func=lambda r: f'{r[0]} · {r[1]}')
        code = st.selectbox('Session', ['R', 'Q', 'FP1', 'FP2', 'FP3', 'S', 'SQ'])
        if st.button('Load FastF1 session', type='primary'):
            chosen = (year, event[0], code)
            st.session_state['selection'] = chosen
            recent = st.session_state.get('recent_races', [])
            st.session_state['recent_races'] = [chosen] + [item for item in recent if item != chosen][:4]
    selected = st.session_state.get('selection')
    if selected:
        st.caption(f'Shared historical session · {selected[0]} / Round {selected[1]} / {selected[2]}')
        if st.button('Create bookmarkable selection URL', help='Adds the selected race to the browser address bar so you can bookmark or share the link.'):
            st.query_params['race_year'] = str(selected[0])
            st.query_params['race_round'] = str(selected[1])
            st.query_params['race_session'] = selected[2]
        with st.expander('Recent races (this visit)'):
            for item in st.session_state.get('recent_races', []):
                if st.button(f'{item[0]} · Round {item[1]} · {item[2]}', key=f'recent_{item}'):
                    st.session_state['selection'] = item
                    st.rerun()
        st.caption('Selections are shared across FastF1 pages. Recent history lasts only for this browser session; a bookmarked URL persists.')

    st.caption('Practice, sprint and qualifying availability varies by event. Historical telemetry is generally available from 2018.')

selection = st.session_state.get('selection')
session = None
fast_pages = {'F1 Dashboard', 'Interactive Race Replay', 'Telemetry Analysis', 'Race Strategy', 'Driver and Team Analysis'}
if selection and page in fast_pages:
    if st.sidebar.button('Reload selected session'):
        load_fastf1.clear(*selection)
    try:
        with st.spinner("Loading session timing and weather…"):
            session = load_fastf1(*selection)
        st.caption(f"SELECTED · {selection[0]} / {session.event['EventName']} / {session.name} · Historical FastF1")
    except Exception:
        st.error('Session data is unavailable. Try another completed session or refresh your cache.')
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
elif not selection:
    st.info('Choose a season, find Grand Prix sessions, then load a completed session in the sidebar. OpenF1 pages have their own session selector.')
elif session is not None:
    try:
        {'F1 Dashboard': dashboard.render, 'Interactive Race Replay': race_replay.render,
         'Telemetry Analysis': telemetry.render, 'Race Strategy': strategy.render,
         'Driver and Team Analysis': driver_analysis.render}[page](session, selection)
    except Exception:
        st.error('This analysis could not be completed with the available session data. Try another race or reload the session.')
st.divider()
st.caption('Independent community project · Not affiliated with Formula 1 or FIA · Data: FastF1, OpenF1 and optional F1 timing · Protected video stays in the official player')
