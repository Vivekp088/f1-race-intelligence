"""Build the public project website from approved, versioned repository sources.

The GitHub Pages website is *static*. It never runs Streamlit, logs into F1
accounts, proxies live data, or publishes credentials.

Usage:
    python scripts/build_site.py
    python -m http.server 8000 --directory dist/pages
"""
from __future__ import annotations

from pathlib import Path
import json
import shutil


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "site"
OUTPUT = ROOT / "dist" / "pages"
CALENDAR = ROOT / "data" / "calendar_2027.json"
ICS = ROOT / "data" / "f1-2027-weekends.ics"
DIAGRAMS = [
    ROOT / "docs" / "assets" / "data-universe.svg",
    ROOT / "docs" / "assets" / "session-timeline.svg",
]


def build() -> Path:
    data = json.loads(CALENDAR.read_text(encoding="utf-8"))
    races = data.get("races", [])
    if data.get("season") != 2027 or len(races) != 24:
        raise ValueError("The published 2027 calendar must contain 24 races.")
    if sum(bool(race.get("sprint")) for race in races) != 10:
        raise ValueError("The published calendar must contain 10 Sprint weekends.")

    # The target is fixed and intentionally limited to derived build output.
    if OUTPUT.exists():
        if not OUTPUT.is_dir() or OUTPUT.is_symlink():
            raise ValueError("Build output path is not an ordinary directory.")
        shutil.rmtree(OUTPUT)

    shutil.copytree(SOURCE, OUTPUT)
    destination = OUTPUT / "data"
    destination.mkdir(parents=True, exist_ok=True)
    shutil.copy2(CALENDAR, destination / CALENDAR.name)
    shutil.copy2(ICS, destination / ICS.name)
    for file in DIAGRAMS:
        if not file.is_file():
            raise FileNotFoundError(file)
        shutil.copy2(file, OUTPUT / "assets" / file.name)
    (OUTPUT / ".nojekyll").touch()

    required = [
        "index.html", "404.html", "assets/site.css", "assets/site.js",
        "assets/mark.svg", "assets/data-universe.svg",
        "assets/session-timeline.svg", "data/calendar_2027.json",
        "data/f1-2027-weekends.ics",
        "demo/index.html", "demo/demo.css", "demo/demo.js",
    ]
    for relative in required:
        if not (OUTPUT / relative).is_file():
            raise FileNotFoundError(f"Missing built site asset: {relative}")
    print(f"Built F1 Race Intelligence website at {OUTPUT}")
    print(f"Verified data: {len(races)} rounds, 10 Sprint weekends")
    return OUTPUT


if __name__ == "__main__":
    build()
