"""Short, readable help and an in-app map of how the application works."""

import json
from pathlib import Path

import streamlit as st

from components.ui_nav import PAGE_GROUPS, page_label, page_summary


def go(page):
    st.session_state.nav_section = next(group for group, pages in PAGE_GROUPS.items() if page in pages)
    st.session_state.nav_page = page
    st.session_state.pitwall_full_width = False


def shortcuts():
    for col, (label, page) in zip(st.columns(3), [
        ("Plan a weekend", "2027 Season Calendar"),
        ("Explore timing", "Race Command Center"),
        ("Compare drivers", "Telemetry Analysis"),
    ]):
        col.button(label, key=f"jump_{page}", on_click=go, args=(page,))


def render():
    st.subheader("Resources & FAQ")
    st.write("Pick a starting point. All three work without an account.")
    shortcuts()
    st.info("**Your first replay**\n\nChoose Analyze a race → Race Replay. In the sidebar, choose a season, click Find Grand Prix sessions, pick a Grand Prix and select Race. Click Load session. Switch to Tyre Strategy to explore the same race.")
    st.markdown("#### Find a tool")
    st.caption("A section groups related tools. Select a page below to go there directly.")
    for group, pages in PAGE_GROUPS.items():
        with st.expander(group):
            for page in pages:
                if page != "Guide & Data Flow":
                    st.button(page_label(page), key=f"guide_{page}", on_click=go, args=(page,))
                    st.caption(page_summary(page))
    st.markdown("#### Accounts, data & common questions")
    guide = Path(__file__).resolve().parents[1] / "data" / "visitor_guide.json"
    for question, answer in json.loads(guide.read_text(encoding="utf-8")).items():
        with st.expander(question):
            st.write(answer)
    st.markdown("[Browser workspace](https://vivekp088.github.io/f1-race-intelligence/app/) · [OpenF1 access](https://openf1.org/#access) · [Official F1 TV](https://f1tv.formula1.com/)")
    st.markdown("#### How it works")
    st.write("Pick a session. FastF1 provides historical car data for analysis. OpenF1 supplies timing, flags and released radio. The app turns available records into charts and replay estimates. Desktop Connection needs a separate replay app running on your computer.")
