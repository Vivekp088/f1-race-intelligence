"""A source-labelled 2027 season guide: weekends, Sprints and public FIA links."""
from __future__ import annotations

from datetime import date
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from services.season_calendar import calendar_ics, calendar_rows, next_race, season_calendar


FIA_REGULATIONS = "https://www.fia.com/regulations/category/110"
FIA_CALENDAR_NEWS = "https://api.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced"
RULES = [
    ("A — General", "Core provisions, terms and general requirements."),
    ("B — Sporting", "Race weekend procedures and championship rules."),
    ("C — Technical", "Car design, components and technical requirements."),
    ("D — Financial: Teams", "Financial rules affecting F1 teams."),
    ("E — Financial: Power Units", "Financial rules affecting power-unit manufacturers."),
    ("F — Operational", "Operational and procedural requirements."),
]


def render() -> None:
    data = season_calendar()
    st.subheader("2027 Season Guide")
    st.caption("Official Grand Prix weekend dates, Sprint hosts, and links to FIA documents.")
    st.caption(f"Calendar checked: {data['verified_on']} · Dates can change; always confirm with Formula 1 or the FIA.")
    races = data["races"]
    st.caption("Pre-season testing: Bahrain · 24–27 February 2027.")
    st.markdown("[**Explore all 24 track layouts and race times in ET, IST and Sydney**]"
                "(https://vivekp088.github.io/f1-race-intelligence/#season)")
    first, second, third = st.columns(3)
    first.metric("Grands Prix", len(races))
    second.metric("Sprint weekends", sum(bool(race["sprint"]) for race in races))
    third.metric("Season finale", "12 Dec 2027")
    next_event = next_race(date.today())
    if next_event:
        st.info(f"Next scheduled race weekend: Round {next_event['round']} · {next_event['name']} · "
                f"{next_event['start_date']} to {next_event['end_date']}")
    else:
        st.info("The scheduled 2027 season has concluded, or no further weekends remain.")

    calendar, sprints, rules, downloads = st.tabs(
        ["Full calendar", "Sprint weekends", "FIA regulations", "Download"]
    )
    with calendar:
        records = calendar_rows()
        filter_col, sprint_col = st.columns([3, 2])
        month = filter_col.selectbox(
            "Month", ["All"] + [date(2027, m, 1).strftime("%B") for m in range(3, 13)],
            key="calendar_month_2027"
        )
        only_sprints = sprint_col.checkbox("Sprint weekends only", key="calendar_sprints_only")
        filtered = [
            row for row in records if
            (month == "All" or date.fromisoformat(row["From"]).strftime("%B") == month)
            and (not only_sprints or row["Sprint"] == "Yes")
        ]
        st.dataframe(
            pd.DataFrame(filtered)[["Round", "Grand Prix", "Weekend", "Sprint"]] if filtered
            else pd.DataFrame(columns=["Round", "Grand Prix", "Weekend", "Sprint"]),
            width="stretch", hide_index=True
        )

        st.markdown("#### The season timeline")
        visible_races = [race for race in races if
                         (month == "All" or date.fromisoformat(race["start_date"]).strftime("%B") == month)
                         and (not only_sprints or race["sprint"])]
        if visible_races:
            fig = go.Figure()
            for sprint, color, label in [(False, "#8F9BAA", "Grand Prix"), (True, "#E10600", "Sprint weekend")]:
                group = [r for r in visible_races if bool(r["sprint"]) == sprint]
                if not group:
                    continue
                fig.add_trace(go.Scatter(
                    x=[r["start_date"] for r in group],
                    y=[r["round"] for r in group],
                    mode="markers+text",
                    marker={"size": 13 if sprint else 9, "color": color},
                    text=[f'R{r["round"]}' for r in group],
                    textposition="middle right",
                    name=label,
                    customdata=[r["name"] for r in group],
                    hovertemplate="%{customdata} · Round %{y}<br>Weekend begins %{x}<extra></extra>",
                ))
            fig.update_layout(
                template="plotly_dark", height=510,
                xaxis_title="2027 weekend start date", yaxis_title="Round",
                yaxis={"autorange": "reversed", "dtick": 2},
                legend={"orientation": "h", "y": 1.12},
                margin={"l": 30, "r": 15, "t": 30, "b": 30},
            )
            st.plotly_chart(fig, width="stretch")
        st.markdown("#### Circuit information")
        st.caption("Published event and venue information; technical corner counts and lap lengths are not supplied by this calendar.")
        selected_round = st.selectbox("Select a Grand Prix", [r["round"] for r in races],
                                      format_func=lambda n: next(f"Round {n} · {r['name']}" for r in races if r["round"] == n),
                                      key="v03_circuit_round")
        selected_race = next(r for r in races if r["round"] == selected_round)
        info = st.columns(3)
        info[0].metric("Venue", selected_race.get("venue", "Not published"))
        info[1].metric("Sprint weekend", "Yes" if selected_race["sprint"] else "No")
        info[2].metric("Race start · venue local", selected_race.get("race_start_local", "Unconfirmed")[-5:])
        st.caption(f"Local time zone: {selected_race.get('venue_timezone', 'Not published')} · "
                   f"Weekend: {selected_race['start_date']} to {selected_race['end_date']}")
        st.markdown("[View circuit outline and international start times](https://vivekp088.github.io/f1-race-intelligence/#season)")
        st.markdown(f"[Official Grand Prix calendar and event details]({data['source']})")

        st.markdown(f"[Official Formula 1 calendar]({data['source']}) · "
                    f"[FIA calendar announcement]({data['fia_confirmation']})")
        st.caption("Chart markers indicate weekend starts, not Grand Prix start times. "
                   "Session schedules may be revised.")

    with sprints:
        st.markdown("#### Ten confirmed Sprint hosts")
        st.caption("Sprint weekends have additional competitive sessions. "
                   "The exact session times are not inferred from calendar weekends.")
        sprint_rows = [row for row in calendar_rows() if row["Sprint"] == "Yes"]
        st.dataframe(pd.DataFrame(sprint_rows)[["Round", "Grand Prix", "Weekend"]],
                     width="stretch", hide_index=True)
        st.markdown(f"[FIA confirmation of 10 Sprint events]({FIA_CALENDAR_NEWS})")

    with rules:
        st.markdown("#### FIA 2027 Formula 1 rules")
        st.caption("The FIA can revise its regulations. The official FIA library is the source of truth; "
                   "this project links to documents rather than redistributing or reproducing them.")
        for section, description in RULES:
            with st.expander(section):
                st.write(description)
                st.markdown(f"[Browse the latest {section.split(' — ')[0]} documents at the FIA]({FIA_REGULATIONS})")
        st.link_button("Open official FIA regulations library", FIA_REGULATIONS)
        st.caption("2027 Sections A–F were listed by the FIA on 10 December 2026. "
                   "Always use the current issue in the official library.")

    with downloads:
        st.markdown("#### Add all Grand Prix weekends to your calendar")
        st.download_button(
            "Download 2027 F1 weekends (.ics)",
            data=calendar_ics(),
            file_name="f1-2027-weekends.ics",
            mime="text/calendar",
            key="download_f1_2027_ics",
        )
        st.caption("Calendar events are all-day weekend blocks, not exact race start times. "
                   "Import the .ics file in Apple Calendar, Outlook or Google Calendar.")
        st.markdown(f"[Check dates with Formula 1]({data['source']}) before travel or ticket bookings.")
