import re

import pandas as pd
import streamlit as st
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from services.fastf1_service import abbrs, load_fastf1
from services.telemetry_service import CHANNELS, fastest_lap_data
from utils.analysis import delta_trace


def render(session, selection):
    st.subheader('Fastest-lap telemetry')
    drivers = abbrs(session)
    if len(drivers) < 2:
        st.info('This session has fewer than two drivers with recorded data. Choose another session.')
        return
    chosen = st.multiselect('Compare drivers', drivers, default=[d for d in ['VER', 'NOR'] if d in drivers] if {'VER', 'NOR'} <= set(drivers) else drivers[:2])
    st.caption('Distance-aligned fastest laps. Fuel, traffic, weather and tyre conditions may differ. DRS is the raw status code.')
    if len(chosen) < 2:
        st.info('Choose at least two drivers.')
        return
    if st.button('Load telemetry comparison'):
        st.session_state['telemetry_choice'] = (selection, chosen)
    if st.session_state.get('telemetry_choice') != (selection, chosen):
        st.info('Load the comparison to see the selected drivers’ fastest laps.')
        return
    channels = list(CHANNELS)
    fig = make_subplots(rows=7, cols=1, shared_xaxes=True, vertical_spacing=.025, subplot_titles=channels + [f'Elapsed delta vs {chosen[0]} (s)'])
    reference = None
    results = pd.DataFrame(session.results)
    colors = dict(zip(results['Abbreviation'], results['TeamColor'])) if {'Abbreviation', 'TeamColor'} <= set(results) else {}
    for driver in chosen:
        try:
            with st.spinner(f"Loading {driver} telemetry…"):
                data, seconds = fastest_lap_data(*selection, driver)
        except Exception:
            st.warning(f'{driver} has no usable fastest-lap telemetry. Try a different driver.')
            continue
        raw_color = str(colors.get(driver, '')).lstrip('#')
        color = f'#{raw_color}' if re.fullmatch(r'[0-9a-fA-F]{6}', raw_color) else None
        minutes = int(seconds // 60)
        st.caption(f'{driver} · fastest recorded lap {minutes}:{seconds % 60:06.3f}')
        for row, channel in enumerate(channels, 1):
            if channel not in data or data[channel].dropna().empty:
                continue
            fig.add_trace(go.Scatter(x=data.Distance, y=data[channel], name=driver, legendgroup=driver, showlegend=row == 1, line={'color': color, 'dash': 'solid' if driver == chosen[0] else 'dash'}), row=row, col=1)
        if driver == chosen[0]:
            reference = data
        elif reference is not None:
            try:
                delta = delta_trace(reference, data)
            except ValueError:
                st.info(f'{driver} and {chosen[0]} have too little overlapping distance for a delta. Their individual traces are shown.')
                continue
            fig.add_trace(go.Scatter(x=delta.Distance, y=delta.Delta, name=driver, showlegend=False, line={'color': color}), row=7, col=1)
    if not fig.data:
        st.info('No usable telemetry was returned for this comparison. Choose another completed session.')
        return
    if reference is None:
        st.info(f'{chosen[0]} has no reference trace, so elapsed deltas are unavailable. Choose a different first driver to compare deltas.')
    st.caption('Each panel plots a telemetry channel or elapsed time difference against lap distance in meters.')
    fig.update_layout(height=1100, template='plotly_dark', hovermode='x unified',
                      legend_title_text='Driver · solid reference / dashed comparison')
    fig.update_xaxes(title_text='Distance (m)', row=7, col=1)
    st.plotly_chart(fig, width='stretch')
    st.download_button('Download interactive telemetry chart (HTML)',
                       data=fig.to_html(full_html=True, include_plotlyjs=True),
                       file_name='f1-telemetry-comparison.html', mime='text/html')
    st.caption('Interactive chart export works offline and includes the Plotly viewer. It contains only the selected loaded telemetry.')
    if st.checkbox('Show circuit corner reference'):
        try:
            full = load_fastf1(*selection, telemetry=True)
            corners = full.get_circuit_info().corners
            st.dataframe(corners, hide_index=True)
            st.caption('Use corner distances to inspect braking and speed traces. Circuit metadata may be unavailable.')
        except Exception:
            st.info('Corner reference unavailable for this circuit.')
    sectors = session.laps.pick_drivers(chosen).pick_quicklaps()
    st.subheader('Quick-lap sector comparison')
    columns = ['Driver', 'LapNumber', 'LapTime', 'Sector1Time', 'Sector2Time', 'Sector3Time']
    sector_data = pd.DataFrame(sectors).reindex(columns=columns)
    if sector_data[['Sector1Time', 'Sector2Time', 'Sector3Time']].dropna(how='all').empty:
        st.info('No quick-lap sector times were published for these drivers. Try another session.')
        return
    st.dataframe(sector_data, hide_index=True, width='stretch')
    st.download_button('Download quick-lap sectors CSV', sector_data.to_csv(index=False),
                       file_name='f1-sector-comparison.csv', mime='text/csv')
