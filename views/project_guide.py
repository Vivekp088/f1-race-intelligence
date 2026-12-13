"""Short, readable help and an in-app map of how the application works."""

import streamlit as st

from components.ui_nav import PAGE_GROUPS, page_label, page_summary


def render():
    st.subheader("How F1 Race Intelligence works")
    st.write(
        "Explore live or historical timing, replay a past session, or compare drivers. "
        "Each tool explains where its information comes from and what may be missing."
    )

    st.markdown("#### Choose what you want to do")
    for title, pages in PAGE_GROUPS.items():
        with st.expander(title, expanded=title == "Start here"):
            for page in pages:
                if page != "Guide & Data Flow":
                    st.markdown(f"**{page_label(page)}** — {page_summary(page)}")

    st.markdown("#### The data journey")
    st.code(
        "FastF1 (historical sessions) ──┐\n"
        "                               ├─► Data services ─► Dashboard ─► Charts and replay\n"
        "OpenF1 (timing and radio) ─────┘\n"
        "Authorized F1 timing ───────────► Experimental pit wall\n"
        "Desktop replay (local app) ────► Optional desktop connection",
        language="text",
    )
    a, b, c = st.columns(3)
    a.info("**Historical**\n\nCompleted races and qualifying sessions. Most useful for replay and driver analysis.")
    b.info("**Live**\n\nAvailability depends on the data provider and the subscription you have.")
    c.info("**Experimental**\n\nSome optional features require a separate app or an authorized F1 account.")

    st.markdown("#### Follow a race weekend")
    st.markdown("**Practice** → **Qualifying** → **Sprint (when scheduled)** → **Grand Prix** → **Replay and analysis**")
    st.caption(
        "The event schedule varies by weekend. Some sessions and feeds do not have every data field."
    )
    st.markdown("#### Important notes")
    st.write(
        "The browser replay is reconstructed from sampled telemetry; it is not official GPS. "
        "Team radio includes only released clips. Live timing may be delayed or unavailable. "
        "The optional F1 account connection is experimental and does not include protected video."
    )
    st.caption("Independent community project, not affiliated with Formula 1 or the FIA.")
