import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from utils.analysis import clean_pace, stint_summary

COLORS = {'SOFT': '#ff3333', 'MEDIUM': '#ffd632', 'HARD': '#eeeeee', 'INTERMEDIATE': '#43b85c', 'WET': '#348bfa', 'UNKNOWN': '#777777'}


def render(session, selection):
    st.subheader('Tyre stints & race pace')
    laps = pd.DataFrame(session.laps)
    drivers = sorted(laps.Driver.dropna().unique()) if 'Driver' in laps else []
    if not drivers:
        st.info('No driver laps were published. Choose a completed race to compare strategies.')
        return
    defaults = [driver for driver in ['VER', 'NOR'] if driver in drivers] or drivers[:2]
    chosen = st.multiselect('Strategy drivers', drivers, default=defaults)
    if not chosen:
        st.info('Select drivers to analyse.')
        return
    laps = laps.loc[laps.Driver.isin(chosen)]
    summary = stint_summary(laps)
    fig = go.Figure()
    for row in summary.itertuples():
        fig.add_trace(go.Bar(y=[row.Driver], x=[row.End-row.Start+1], base=[row.Start-.5], orientation='h', name=str(row.Compound), marker_color=COLORS.get(str(row.Compound), '#777777'), hovertemplate=f'{row.Driver} / {row.Compound}<br>Laps {row.Start}–{row.End}<extra></extra>'))
    fig.update_layout(template='plotly_dark', barmode='overlay', xaxis_title='Lap', height=350)
    if summary.empty:
        st.info('No tyre stint records were published for these drivers. Try a different session.')
    else:
        st.caption('Horizontal bars show the recorded lap range of each stint. The table lists the compound and lap range.')
        st.plotly_chart(fig, width='stretch')
        st.dataframe(summary, hide_index=True, width='stretch')
        st.download_button('Download tyre stint summary CSV', summary.to_csv(index=False),
                           file_name='f1-stint-summary.csv', mime='text/csv')
    st.subheader('Pit entry and exit records')
    pit_columns = ['Driver', 'LapNumber', 'PitInTime', 'PitOutTime', 'Compound']
    pits = laps.reindex(columns=pit_columns).dropna(subset=['PitInTime', 'PitOutTime'], how='all')
    if pits.empty:
        st.info('No pit stops were recorded for these drivers. Change the driver selection to check other entries.')
    else:
        st.dataframe(pits, hide_index=True)
    pace = clean_pace(laps)
    if pace.empty or 'LapNumber' not in pace:
        st.info('No clean green-flag laps are available. Try other drivers or a different session.')
        return
    st.plotly_chart(px.line(pace, x='LapNumber', y='LapTimeSeconds', color='Driver', markers=True, template='plotly_dark', title='Clean lap pace'), width='stretch')
    st.download_button('Download clean-lap pace CSV', pace.to_csv(index=False),
                       file_name='f1-clean-lap-pace.csv', mime='text/csv')
    if not {'Stint', 'TyreLife'} <= set(pace):
        st.info('Tyre age or stint data is unavailable. Choose another completed race to estimate tyre trends.')
        return
    estimates = []
    for (driver, stint), group in pace.groupby(['Driver', 'Stint']):
        group = group.dropna(subset=['TyreLife', 'LapTimeSeconds'])
        if len(group) >= 5 and group.TyreLife.nunique() >= 3:
            slope = np.polyfit(group.TyreLife, group.LapTimeSeconds, 1)[0]
            estimates.append({'Driver': driver, 'Stint': stint, 'Sample laps': len(group), 'Estimated seconds / tyre lap': round(float(slope), 3)})
    st.subheader('Estimated stint trend')
    st.caption('Linear fit on accurate green-flag laps excluding pit laps and large pace outliers. Fuel burn, traffic and weather confound this estimate; it is not a tyre-only degradation measurement or pit-stop recommendation.')
    st.dataframe(pd.DataFrame(estimates), hide_index=True) if estimates else st.info('At least five eligible laps per stint are required.')
