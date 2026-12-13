import time
import bisect
import pandas as pd
import streamlit as st
from components.charts import race_map
from services.replay_service import get_replay_frames
from utils.analysis import replay_timing


def render(session, selection):
    st.subheader('Interactive historical replay')
    st.caption('Sampled FastF1 coordinates at 2-second intervals. Approximate positions, not exact GPS. Missing samples are omitted, never extrapolated.')
    laps = pd.DataFrame(session.laps)
    drivers = sorted(laps.Driver.dropna().unique()) if 'Driver' in laps else []
    if not drivers:
        st.info('No drivers have usable position data. Choose another completed session.')
        return
    selected = st.multiselect('Visible drivers', drivers, default=drivers)
    if st.button('Prepare replay'):
        st.session_state['prepared'] = selection
    if st.session_state.get('prepared') != selection:
        return
    try:
        with st.spinner('Loading and sampling position telemetry…'):
            coords, track = get_replay_frames(*selection)
    except Exception:
        st.info('Position telemetry could not be loaded. Choose another completed session.')
        return
    positions = coords.loc[coords.Driver.isin(selected)].groupby('frame', sort=False)
    frames = sorted(coords.frame.unique())
    if len(frames) < 2:
        st.info('Not enough position samples for replay.')
        return
    identity = '_'.join(map(str, selection))
    position_key, playing_key = f'replay_position_{identity}', f'replay_playing_{identity}'
    st.session_state[position_key] = min(st.session_state.get(position_key, 0), len(frames) - 1)
    st.session_state.setdefault(playing_key, False)
    target=st.session_state.pop('replay_target_'+identity,None)
    if target is not None:
        st.session_state[position_key]=min(max(0,bisect.bisect_right(frames,float(target)/2)-1),len(frames)-1)
        st.session_state[playing_key]=False
        st.session_state['clock_'+identity]=float(frames[st.session_state[position_key]]*2)
        st.session_state['tick_'+identity]=time.monotonic()
    speed = st.selectbox('Playback speed', [1, 2, 4, 8, 16, 32], index=3)

    @st.fragment(run_every=1 if st.session_state[playing_key] else None)
    def playback():
        clock_key, tick_key = 'clock_'+identity, 'tick_'+identity
        now = time.monotonic()
        if st.session_state[playing_key]:
            elapsed = now - st.session_state.get(tick_key, now)
            clock = st.session_state.get(clock_key, float(frames[st.session_state[position_key]] * 2)) + elapsed * speed
            st.session_state[clock_key] = clock
            st.session_state[position_key] = min(max(0, bisect.bisect_right(frames, clock / 2)-1), len(frames)-1)
            if st.session_state[position_key] == len(frames)-1:
                st.session_state[playing_key] = False
                st.rerun()
        st.session_state[tick_key] = now
        def toggle_play():
            if not st.session_state[playing_key] and st.session_state[position_key] == len(frames) - 1:
                st.session_state[position_key] = 0
            st.session_state[playing_key] = not st.session_state[playing_key]
            st.session_state[clock_key] = float(frames[st.session_state[position_key]] * 2)
            st.session_state[tick_key] = time.monotonic()
        def reset():
            st.session_state[position_key] = 0
            st.session_state[playing_key] = False
            st.session_state[clock_key] = float(frames[0] * 2)
            st.session_state[tick_key] = time.monotonic()
        a, b = st.columns(2)
        if a.button('Pause' if st.session_state[playing_key] else 'Play', key='play_'+identity, on_click=toggle_play):
            st.rerun()
        if b.button('Reset', key='reset_'+identity, on_click=reset):
            st.rerun()
        def seek():
            st.session_state[clock_key] = float(frames[st.session_state[position_key]] * 2)
            st.session_state[tick_key] = time.monotonic()
        st.slider('Seek (sample index)', 0, len(frames)-1, key=position_key, on_change=seek)
        frame = frames[st.session_state[position_key]]
        seconds = float(frame * 2)
        shown = positions.get_group(frame) if frame in positions.indices else coords.iloc[:0]
        st.caption('Circuit map showing the selected drivers at the current replay time.')
        st.plotly_chart(race_map(shown, track, f'Session clock · {seconds/60:.2f} min'), width='stretch')
        if shown.empty:
            st.info('No selected driver has a position at this time. Move the seek slider or change the driver selection.')
        timing = replay_timing(laps, seconds)
        if not timing.empty:
            st.metric('Last completed leader lap', int(timing.LapNumber.max()))
            columns = [c for c in ['Driver', 'LapNumber', 'Position', 'LapTime', 'Compound'] if c in timing]
            visible_timing = timing.loc[timing.Driver.isin(selected), columns]
            if 'Position' in visible_timing:
                visible_timing = visible_timing.sort_values('Position')
            if not visible_timing.empty:
                st.dataframe(visible_timing, hide_index=True)
            st.caption('Timing is from each driver’s latest completed lap. It is not a synchronous live leaderboard; gaps between samples are unavailable.')
        try:
            status = session.track_status
            status = status.loc[pd.to_timedelta(status.Time).dt.total_seconds() <= seconds]
            if not status.empty:
                st.info(f"Track status: {status.iloc[-1].get('Message', status.iloc[-1].get('Status'))}")
        except (AttributeError, KeyError):
            pass
        st.session_state['replay_clock'] = (selection, seconds)
    playback()
