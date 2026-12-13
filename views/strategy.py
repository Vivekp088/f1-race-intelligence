import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from utils.analysis import clean_pace, stint_summary, lap_table

COLORS = {'SOFT': '#ff3333', 'MEDIUM': '#ffd632', 'HARD': '#eeeeee', 'INTERMEDIATE': '#43b85c', 'WET': '#348bfa', 'UNKNOWN': '#777777'}


def render(session, selection):
    st.subheader('Tyre stints & race pace')
    chosen = st.multiselect('Strategy drivers', sorted(session.laps.Driver.unique()), default=[d for d in ['VER', 'NOR'] if d in session.laps.Driver.unique()])
    if not chosen:
        st.info('Select drivers to analyse.')
        return
    laps = session.laps.loc[session.laps.Driver.isin(chosen)]
    summary = stint_summary(laps)
    fig = go.Figure()
    for row in summary.itertuples():
        fig.add_trace(go.Bar(y=[row.Driver], x=[row.End-row.Start+1], base=[row.Start-.5], orientation='h', name=str(row.Compound), marker_color=COLORS.get(str(row.Compound), '#777777'), hovertemplate=f'{row.Driver} / {row.Compound}<br>Laps {row.Start}–{row.End}<extra></extra>'))
    fig.update_layout(template='plotly_dark', barmode='overlay', xaxis_title='Lap', height=350)
    st.plotly_chart(fig, width='stretch')
    st.dataframe(summary, hide_index=True, width='stretch')
    st.download_button('Download tyre stint summary CSV', summary.to_csv(index=False),
                       file_name='f1-stint-summary.csv', mime='text/csv')
    st.subheader('Pit entry and exit records')
    st.dataframe(pd.DataFrame(laps.loc[laps.PitInTime.notna() | laps.PitOutTime.notna(), ['Driver', 'LapNumber', 'PitInTime', 'PitOutTime', 'Compound']]), hide_index=True)
    pace = clean_pace(laps)
    if pace.empty:
        st.info('No clean green-flag laps available for pace estimation.')
        return
    st.plotly_chart(px.line(pace, x='LapNumber', y='LapTimeSeconds', color='Driver', markers=True, template='plotly_dark', title='Clean lap pace'), width='stretch')
    st.download_button('Download clean-lap pace CSV', pace.to_csv(index=False),
                       file_name='f1-clean-lap-pace.csv', mime='text/csv')
    estimates = []
    for (driver, stint), group in pace.groupby(['Driver', 'Stint']):
        group = group.dropna(subset=['TyreLife', 'LapTimeSeconds'])
        if len(group) >= 5 and group.TyreLife.nunique() >= 3:
            slope = np.polyfit(group.TyreLife, group.LapTimeSeconds, 1)[0]
            estimates.append({'Driver': driver, 'Stint': stint, 'Sample laps': len(group), 'Estimated seconds / tyre lap': round(float(slope), 3)})
    st.subheader('Estimated stint trend')
    st.caption('Linear fit on accurate green-flag laps excluding pit laps and large pace outliers. Fuel burn, traffic and weather confound this estimate; it is not a tyre-only degradation measurement or pit-stop recommendation.')
    st.dataframe(pd.DataFrame(estimates), hide_index=True) if estimates else st.info('At least five eligible laps per stint are required.')
