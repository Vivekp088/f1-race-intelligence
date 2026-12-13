import streamlit as st
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from services.fastf1_service import abbrs, load_fastf1
from services.telemetry_service import fastest_lap_data
from utils.analysis import delta_trace


def render(session, selection):
    st.subheader('Fastest-lap telemetry')
    drivers = abbrs(session)
    chosen = st.multiselect('Compare drivers', drivers, default=[d for d in ['VER', 'NOR'] if d in drivers] or drivers[:2])
    st.caption('Distance-aligned fastest laps. Fuel, traffic, weather and tyre conditions may differ. DRS is the raw status code.')
    if len(chosen) < 2:
        st.info('Choose at least two drivers.')
        return
    if st.button('Load telemetry comparison'):
        st.session_state['telemetry_choice'] = (selection, chosen)
    if st.session_state.get('telemetry_choice') != (selection, chosen):
        return
    channels = ['Speed', 'Throttle', 'Brake', 'RPM', 'nGear', 'DRS']
    fig = make_subplots(rows=7, cols=1, shared_xaxes=True, vertical_spacing=.025, subplot_titles=channels + [f'Elapsed delta vs {chosen[0]} (s)'])
    reference = None
    for driver in chosen:
        try:
            with st.spinner(f"Loading {driver} telemetry…"):
                data, seconds = fastest_lap_data(*selection, driver)
        except Exception as exc:
            st.warning(f'{driver}: {exc}')
            continue
        color_rows = session.results.loc[session.results.Abbreviation == driver, 'TeamColor']
        color = '#' + str(color_rows.iloc[0]) if len(color_rows) and len(str(color_rows.iloc[0])) == 6 else None
        minutes = int(seconds // 60)
        st.caption(f'{driver} · fastest recorded lap {minutes}:{seconds % 60:06.3f}')
        for row, channel in enumerate(channels, 1):
            fig.add_trace(go.Scatter(x=data.Distance, y=data[channel], name=driver, legendgroup=driver, showlegend=row == 1, line={'color': color, 'dash': 'solid' if driver == chosen[0] else 'dash'}), row=row, col=1)
        if driver == chosen[0]:
            reference = data
        elif reference is not None:
            delta = delta_trace(reference, data)
            fig.add_trace(go.Scatter(x=delta.Distance, y=delta.Delta, name=driver, showlegend=False, line={'color': color}), row=7, col=1)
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
    sector_data = sectors[['Driver', 'LapNumber', 'LapTime', 'Sector1Time', 'Sector2Time', 'Sector3Time']]
    st.dataframe(sector_data, hide_index=True, width='stretch')
    st.download_button('Download quick-lap sectors CSV', sector_data.to_csv(index=False),
                       file_name='f1-sector-comparison.csv', mime='text/csv')
