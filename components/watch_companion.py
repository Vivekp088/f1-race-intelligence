"""Launch licensed players and explain native PiP without copying protected streams."""
import streamlit as st

F1_PLAYER='https://f1tv.formula1.com/'
APPLE_F1='https://tv.apple.com/us/info/watch-f1'
OFFICIAL_TIMING='https://www.formula1.com/en/timing/f1-live'
PIP_HELP='https://support.apple.com/guide/safari/ibrw27291639/mac'


def render(key='watch'):
    with st.expander('Watch alongside the dashboard / Picture in Picture',expanded=False):
        a,b,c=st.columns(3)
        a.link_button('Open F1 TV player',F1_PLAYER,width='stretch')
        b.link_button('Open Apple TV F1',APPLE_F1,width='stretch')
        c.link_button('Open official F1 tracker',OFFICIAL_TIMING,width='stretch')
        st.markdown('**Use the official player in a floating window**')
        st.write('1. Open your subscribed player above and start the live session or race replay.\n2. Enable Picture in Picture using the player or browser controls, where available. In Safari, use the video/Page Menu PiP control.\n3. Return to this dashboard and position the floating video next to the timing tower or map.')
        st.caption('PiP availability depends on your browser, player and subscription. This dashboard cannot switch another website into PiP, embed its protected video, or synchronize its playback automatically. If PiP is unavailable, place the player and dashboard side by side.')
        st.markdown(f'[Safari PiP instructions]({PIP_HELP})')
