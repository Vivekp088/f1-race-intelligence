import pandas as pd
import plotly.express as px
import streamlit as st
from services.fastf1_service import load_fastf1, get_schedule
from utils.analysis import clean_pace


def render(session, selection):
    st.subheader('Driver & constructor performance')
    results = pd.DataFrame(session.results)
    if 'Abbreviation' not in results or results['Abbreviation'].dropna().empty:
        st.info('No driver classification was published. Choose another completed session to compare drivers.')
        return
    focus = st.checkbox('Focus on Max Verstappen / Red Bull')
    if focus:
        included = results.Abbreviation.eq('VER')
        if 'TeamName' in results:
            included |= results.TeamName.str.contains('Red Bull', case=False, na=False)
        results = results.loc[included]
        if results.empty:
            st.info('No Verstappen or Red Bull results are available. Clear the focus filter to see other drivers.')
    if not results.empty:
        st.dataframe(results[[c for c in ['Abbreviation', 'TeamName', 'GridPosition', 'Position', 'Points', 'Status', 'Q1', 'Q2', 'Q3'] if c in results]], hide_index=True)
    pace = clean_pace(session.laps)
    if focus and not pace.empty:
        pace = pace.loc[pace.Driver.isin(results.Abbreviation)]
    if not pace.empty:
        st.caption('Median clean-lap time in seconds by driver. The table includes each driver’s eligible lap count.')
        medians = pace.groupby('Driver', as_index=False).agg(MedianSeconds=('LapTimeSeconds', 'median'), EligibleLaps=('LapTimeSeconds', 'size'))
        st.plotly_chart(px.bar(medians, x='Driver', y='MedianSeconds', template='plotly_dark', title='Median clean-lap pace'), width='stretch')
        st.dataframe(medians, hide_index=True)
    if {'TeamName', 'Points'} <= set(results) and not results.empty:
        st.subheader('Constructor points in this session')
        st.dataframe(results.groupby('TeamName', as_index=False).Points.sum(min_count=1), hide_index=True)
    st.caption('Median pace depends on tyre, fuel, weather and lap selection. Session points are not championship standings.')
    if st.checkbox('Compare qualifying and race classification for this event'):
        for code in ['Q', 'R']:
            try:
                comparison = pd.DataFrame(load_fastf1(selection[0], selection[1], code).results)
                st.write('Qualifying' if code == 'Q' else 'Race')
                st.dataframe(comparison[[c for c in ['Abbreviation', 'Position', 'Q1', 'Q2', 'Q3', 'Status'] if c in comparison]], hide_index=True)
            except Exception:
                st.info(f'Classification for {code} could not be loaded. Try another Grand Prix.')
    st.subheader('Historical trend')
    st.caption('Opt-in: each selected round loads timing data, without car telemetry. Limit selection to keep downloads small.')
    if st.button('Find trend rounds'):
        try:
            with st.spinner('Loading rounds for this season…'):
                st.session_state['trend_rounds'] = (selection[0], get_schedule(selection[0]))
        except Exception:
            st.info('The season schedule could not be loaded. Try Find trend rounds again.')
    saved = st.session_state.get('trend_rounds', (None, []))
    if saved[0] == selection[0]:
        if not saved[1]:
            st.info('No rounds were returned for this season. Choose another season.')
            return
        rounds = st.multiselect('Trend rounds (up to 4)', saved[1], max_selections=4, format_func=lambda x: x[1])
        drivers = sorted(session.results.Abbreviation.dropna().unique())
        driver = st.selectbox('Trend driver', drivers, index=drivers.index('VER') if 'VER' in drivers else 0)
        if st.button('Load historical trend', disabled=not rounds):
            rows = []
            for round_number, name in rounds:
                try:
                    race = load_fastf1(selection[0], round_number, 'R')
                    result = race.results.loc[race.results.Abbreviation.eq(driver)]
                    if not result.empty:
                        rows.append({'Event': name, 'Position': result.iloc[0].Position, 'Points': result.iloc[0].Points, 'Status': result.iloc[0].Status})
                except Exception:
                    st.warning(f'{name} results could not be loaded. Try selecting another round.')
            if not rows:
                st.info('No results for this driver in the selected rounds. Change the driver or rounds.')
            else:
                st.dataframe(pd.DataFrame(rows), hide_index=True)
                st.plotly_chart(px.line(pd.DataFrame(rows), x='Event', y='Position', markers=True, template='plotly_dark').update_yaxes(autorange='reversed'), width='stretch')
