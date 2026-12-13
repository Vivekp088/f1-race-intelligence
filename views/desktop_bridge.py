import pandas as pd
import streamlit as st
from services.bridge import ReplayBridge
from components.charts import race_map

@st.cache_resource
def get_bridge():
    return ReplayBridge()

def render():
    st.subheader("Connect the original F1 Race Replay desktop application")
    st.markdown("""
    In a **second VS Code Terminal** (once you have installed the desktop replay dependencies):

    ```bash
    source .venv/bin/activate
    cd upstream/f1-race-replay
    python main.py --telemetry
    ```

    Start a replay in the desktop window. The Streamlit bridge connects on `127.0.0.1:9999`.
    """)
    bridge = get_bridge()
    if st.button("Connect to local replay"):
        bridge.start()
    if st.button("Disconnect local replay"):
        bridge.stop()

    @st.fragment(run_every="1s")
    def bridge_view():
        connected, status, message = bridge.snapshot()
        if connected:
            st.success(status)
        else:
            st.info(status)
        if not message:
            st.caption("Waiting for replay frames. Start the original desktop application with --telemetry.")
            return
        st.caption(f"Last local frame received: {message.get('received_at', 'unknown')} · Track status: {message.get('track_status', 'unknown')}")
        if not connected:
            st.warning("Showing the last received frame; the local stream is disconnected.")
        session_data = message.get("session_data") or {}
        frame = message.get("frame") or {}
        p1, p2, p3 = st.columns(3)
        p1.metric("Replay lap", session_data.get("lap", frame.get("lap", "—")))
        p2.metric("Leader", session_data.get("leader", "—"))
        p3.metric("Playback", f"{message.get('playback_speed', 1)}×")
        rows = []
        for driver, values in (frame.get("drivers") or {}).items():
            if isinstance(values, dict):
                rows.append({"Driver": driver, **values})
        if rows:
            df = pd.DataFrame(rows)
            cols = [c for c in ["Driver", "position", "lap", "speed", "throttle", "brake", "gear", "drs", "tyre"] if c in df]
            st.dataframe(df[cols].sort_values("position") if "position" in df else df[cols],
                         width="stretch", hide_index=True)
            if {"x", "y", "Driver"}.issubset(df.columns):
                points = df.rename(columns={"x": "X", "y": "Y"}).copy()
                points["Color"] = "#E10600"
                st.plotly_chart(race_map(points, points[["X", "Y"]].iloc[:0],
                                         "Original replay telemetry · live local stream"),
                                width="stretch")
        else:
            st.caption("Connected but no driver telemetry is present in the latest frame.")

    bridge_view()
