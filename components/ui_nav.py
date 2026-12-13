"""Navigation metadata, maintained in one place for Streamlit and documentation."""

from __future__ import annotations

from collections import OrderedDict

PAGE_GROUPS = OrderedDict([
    ("Start here", (
        "Race Command Center", "2027 Season Calendar", "F1 Dashboard", "Guide & Data Flow",
    )),
    ("Watch & follow", (
        "Watch & Replay", "Live Timing", "Team Radio", "Race Control & Weather",
    )),
    ("Analyze a race", (
        "Interactive Race Replay", "Telemetry Analysis", "Race Strategy",
        "Driver and Team Analysis",
    )),
    ("Advanced tools", (
        "My F1 TV Pit Wall", "Desktop Bridge",
    )),
])

PAGE_DETAILS = {
    "Race Command Center": ("Race Center", "Timing, positions, tyres, and radio in one place."),
    "2027 Season Calendar": ("2027 Calendar & FIA Rules", "Official race dates, Sprint weekends, FIA links and calendar download."),
    "F1 Dashboard": ("Race Overview", "A quick summary of a selected race session."),
    "Guide & Data Flow": ("Resources & FAQ", "Find your way around and see where the data comes from."),
    "Watch & Replay": ("Watch & Replay", "Launch the official video player and browse past races."),
    "Live Timing": ("Live Timing", "See timing and gaps from available data sources."),
    "Team Radio": ("Team Radio", "Listen to released radio clips and create local transcripts."),
    "Race Control & Weather": ("Flags & Weather", "View flags, incidents, temperatures and rain information."),
    "Interactive Race Replay": ("Race Replay", "Follow an approximate lap-by-lap track animation."),
    "Telemetry Analysis": ("Telemetry", "Compare drivers' speed, throttle, brakes, and laps."),
    "Race Strategy": ("Tyre Strategy", "Explore tyre stints, pit stops, and lap pace."),
    "Driver and Team Analysis": ("Driver & Team Trends", "Compare performance over a selected session."),
    "My F1 TV Pit Wall": ("F1 Account Timing · Experimental", "Optional, experimental timing through an authorized F1 account."),
    "Desktop Bridge": ("Desktop Connection", "Connect an independently running race-replay app."),
}


def all_pages() -> tuple[str, ...]:
    return tuple(page for pages in PAGE_GROUPS.values() for page in pages)


def page_label(page: str) -> str:
    return PAGE_DETAILS[page][0]


def page_summary(page: str) -> str:
    return PAGE_DETAILS[page][1]
