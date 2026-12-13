import streamlit as st
import pandas as pd
from utils.analysis import lap_table


def render(session, selection):
    st.subheader('Session overview')
    laps = lap_table(session.laps)
    a, b, c = st.columns(3)
    a.metric('Drivers', len(session.results))
    b.metric('Recorded laps', len(laps))
    fastest = laps.LapTimeSeconds.min() if not laps.empty else float('nan')
    c.metric('Fastest recorded lap', f'{fastest:.3f}s' if pd.notna(fastest) else 'Unavailable')
    st.subheader('Session classification')
    cols = [c for c in ['Position', 'Abbreviation', 'FullName', 'TeamName', 'GridPosition', 'Points', 'Status'] if c in session.results]
    st.dataframe(pd.DataFrame(session.results)[cols], hide_index=True, width='stretch')
    if not session.weather_data.empty:
        st.subheader('Latest recorded weather')
        st.dataframe(session.weather_data.tail(1), hide_index=True)
    try:
        st.subheader('Track status history')
        st.dataframe(session.track_status.tail(10), hide_index=True)
    except Exception:
        st.info('Track status history unavailable.')
    try:
        messages = session.race_control_messages
        if not messages.empty:
            st.subheader('Recent race control')
            st.dataframe(messages.tail(10), hide_index=True)
    except Exception:
        st.info('Race-control messages unavailable from FastF1; use the OpenF1 page.')
    st.caption('Championship standings are available through the OpenF1 session selector below; classification above is for this session only.')
    if st.checkbox('Load OpenF1 championship standings'):
        from views.openf1_pages import standings
        standings(selection[0])
