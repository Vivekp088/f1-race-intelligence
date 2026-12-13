import streamlit as st
import pandas as pd
from utils.analysis import lap_table


def _lap_clock(value):
    if pd.isna(value):
        return 'Unavailable'
    return f'{int(value // 60)}:{value % 60:06.3f}'


def render(session, selection):
    st.subheader('Session overview')
    laps = lap_table(session.laps)
    a, b, c = st.columns(3)
    a.metric('Classified drivers', len(pd.DataFrame(session.results)))
    b.metric('Recorded laps', len(laps))
    fastest = laps['LapTimeSeconds'].min() if 'LapTimeSeconds' in laps else float('nan')
    c.metric('Fastest recorded lap', _lap_clock(fastest))
    st.subheader('Session classification')
    cols = [c for c in ['Position', 'Abbreviation', 'FullName', 'TeamName', 'GridPosition', 'Points', 'Status'] if c in pd.DataFrame(session.results)]
    classification = pd.DataFrame(session.results)[cols]
    if classification.empty:
        st.info('No classification was published. Choose another completed session to see results.')
    else:
        st.dataframe(classification, hide_index=True, width='stretch')
        st.download_button('Export session classification CSV', classification.to_csv(index=False),
                           file_name='f1-classification.csv', mime='text/csv')
    st.caption('Data quality: source FastF1 · Results and lap data are historical provider records, not live timing.')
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
