<div align="center">

# F1 Race Intelligence

**Explore race timing, telemetry, strategy, and replay in one open-source dashboard.**

The Race, Decoded.

[Start F1 Explained](https://vivekp088.github.io/f1-race-intelligence/learn/) · [Garage](https://vivekp088.github.io/f1-race-intelligence/car/) · [Tire lab](https://vivekp088.github.io/f1-race-intelligence/learn/tyres/#stint-lab) · [R&D](https://vivekp088.github.io/f1-race-intelligence/learn/research/) · [Watch along](https://vivekp088.github.io/f1-race-intelligence/learn/watch-along/) · [Learning data and reproduction](docs/learning.md)

[![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Streamlit](https://img.shields.io/badge/Streamlit-Dashboard-FF4B4B?logo=streamlit&logoColor=white)](https://streamlit.io/)
[![MIT License](https://img.shields.io/badge/License-MIT-2EA44F)](LICENSE)
[![Python checks](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/tests.yml/badge.svg)](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/tests.yml)

**[Open Race Workspace](https://vivekp088.github.io/f1-race-intelligence/app/)** ·
[Project Website](https://vivekp088.github.io/f1-race-intelligence/) ·
[Documentation](docs/README.md) ·
[Engineering Labs · staging review](docs/labs/phase-2.md) ·
[Wiki](https://github.com/Vivekp088/f1-race-intelligence/wiki) ·
[Install](#get-started) ·
[Contribute](.github/CONTRIBUTING.md)

</div>

![F1 Race Intelligence architecture: data providers connect through Python services to the dashboard](docs/assets/data-universe.svg)

The [public site](https://vivekp088.github.io/f1-race-intelligence/) runs in your browser. Check the [calendar](https://vivekp088.github.io/f1-race-intelligence/calendar.html), [explore the grid](https://vivekp088.github.io/f1-race-intelligence/explore.html) or [analyze a finish](https://vivekp088.github.io/f1-race-intelligence/analyze.html). Historical tools use published data and coverage varies by session. The optional Python dashboard runs separately.

The [Garage](https://vivekp088.github.io/f1-race-intelligence/car/) pairs eleven 3D component studies with a selectable [sensor and camera map](https://vivekp088.github.io/f1-race-intelligence/car/cockpit/#instruments). Set a pressure reference in the [wind tunnel](https://vivekp088.github.io/f1-race-intelligence/car/?view=tunnel#assembly), then examine [2026 inspection records](https://vivekp088.github.io/f1-race-intelligence/car/checks/). Try isolating a front wing on the [2023 Aston Martin](https://vivekp088.github.io/f1-race-intelligence/car/?car=amr23#assembly) or exploring the 2025 McLaren. [Cars through the years](https://vivekp088.github.io/f1-race-intelligence/car/history/?year=1988&compare=2023) compares the constructors with the most wins in each season from 1950 through 2026. [Model limits and local tests](docs/atlas.md) · [Sources and credits](https://vivekp088.github.io/f1-race-intelligence/credits.html)

## Try Engineering Labs on staging

Choose **Labs** in the review build. Double the air speed, take your setup into the virtual wind tunnel or open a saved lap. The [experiment guide](docs/labs/phase-2.md) explains how to compare two runs. The [module register](docs/labs/tracker.md) tracks all 34 requirements. Use About for four guided tours. The [simulation guide](docs/labs/phase-3.md) explains racing lines, pit windows, engineering trade-offs and the sensor experiments. Try a [Python investigation](site/labs/signals.ipynb) with an exported run. The [Phase 4 student guide](docs/labs/phase-4.md) covers the remaining eight experiments. Rewrite the championship rules, test a podium model against later races or investigate a signal dropout. Three new notebooks include reference answers. See the [Phase 5 review](docs/labs/phase-5.md) for mobile layouts, accessibility checks, loading measurements and instructions for repeat testing. Public release awaits owner approval.

See the [lab verification checklist](docs/labs/weekly.md) and [release plan](docs/labs/rollout.md) for per-module source checks and build verification.

## Follow a weekend

1. Run the [wind tunnel](https://vivekp088.github.io/f1-race-intelligence/car/?car=2025&view=tunnel#assembly) and double air speed. Check the change in dynamic pressure.
2. Follow the [practice program](https://vivekp088.github.io/f1-race-intelligence/learn/practice-runs/) from the first aero rake readings to qualifying. Inspect the [FIA checklist](https://vivekp088.github.io/f1-race-intelligence/car/checks/).
3. Open the [pit wall](https://vivekp088.github.io/f1-race-intelligence/learn/pit-wall/) and test the strategy call. Switch between Workspace, Telemetry and Replay in [Race Studio](https://vivekp088.github.io/f1-race-intelligence/studio.html).
4. See [worked examples](https://vivekp088.github.io/f1-race-intelligence/resources.html) or [review the layout changes](docs/review/garage/README.md).

## Take the director’s seat

[Race Studio](https://vivekp088.github.io/f1-race-intelligence/studio.html) opens on lap three. Pick a car in the tower, follow a pit battle and check the recorded timing. Try a different stop in the simulator or fly over the circuit in 3D. [Read the model notes](wiki/Race-Studio.md).

[World Tour](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) follows the calendar from 2023 to 2027. Choose a stop, fly into the circuit and follow throttle, braking and sector times on a recorded lap.

## Features

| Feature | Explore |
| --- | --- |
| **Race Center** | A combined view of positions, timing, tyres, and available radio |
| **Race Replay** | Approximate historical car positions on an interactive circuit |
| **Telemetry** | Lap-by-lap speed, throttle, brake, and driver comparisons |
| **Tyre Strategy** | Stints, compounds, and lap-time trends |
| **Live Timing** | Available timing data with refresh and source information |
| **Team Radio** | Published clips and optional local transcription |
| **Flags & Weather** | Race-control messages, incidents, and conditions |
| **2027 Season Guide** | Grand Prix weekends, Sprint events, FIA references, and calendar export |

See the [full feature guide](docs/features.md) for page names, data sources, and advanced tools.

## Historical race demo

**[Launch the browser demo](https://vivekp088.github.io/f1-race-intelligence/demo/)** to compare recorded race laps, inspect tyre stints, and read published race-control messages. It is free to try and does not request credentials. If OpenF1 is unavailable, the demo displays a source error rather than fabricated race data.

The independent **Streamlit version** is `historical_demo.py`, using the same session and driver schema:

```bash
python -m streamlit run historical_demo.py
```

See [Historical demo setup and cloud deployment](docs/historical-demo.md). A Streamlit Community Cloud URL will be listed after the separate hosting step is complete; the existing browser demo is already published through GitHub Pages.

## Get started

**Requirements:** [Git](https://git-scm.com/), [uv](https://docs.astral.sh/uv/getting-started/installation/), and Python 3.11 (installed automatically by the setup scripts).

Clone the repository:

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
```

Then use the commands for your operating system:

| Platform | Install | Launch |
| --- | --- | --- |
| macOS | `bash scripts/setup/setup_mac.sh` | `.venv/bin/python -m streamlit run app.py` |
| Windows (PowerShell) | `powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1` | `.\.venv\Scripts\python.exe -m streamlit run app.py` |
| Linux | `bash scripts/setup/setup_linux.sh` | `.venv/bin/python -m streamlit run app.py` |
| Docker / Linux VM | `docker compose up --build -d` | Open `http://localhost:8501` |

Open **http://localhost:8501** in your browser. Start with a completed race in **Race Overview**, then explore **Race Center**, **Telemetry**, and **Race Replay**.

Detailed steps: [Installation guide](docs/getting-started.md) · [Windows, macOS, Linux & VM support](docs/platforms.md)

## How it works

| Data provider | Used for |
| --- | --- |
| [FastF1](https://github.com/theOehrly/Fast-F1) | Historical sessions, lap telemetry, results, and replay data |
| [OpenF1](https://github.com/br-g/openf1) | Published timing, weather, race control, and selected team radio |
| [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) | Optional connection to a separately installed desktop replay |

Optional F1 account timing is experimental and depends on provider authorization. OpenF1 live API access has its own subscription requirements, separate from F1 TV.

**Explore the system:** [Architecture](docs/architecture.md) · [Data flow](docs/data-flow.md) · [Project structure](docs/project-structure.md)

## Repository map

The project has two main surfaces: a Python/Streamlit dashboard and a static GitHub Pages site. Provider integrations and analysis are separated from the UI.

| Location | Purpose |
| --- | --- |
| `app.py` | Main Streamlit dashboard entry point and page routing |
| `views/` · `components/` | Dashboard pages and reusable UI |
| `services/` · `utils/` | Data providers, caching, transformations, and analysis |
| `site/` · `data/` | Static website, browser demo, and reviewed season data |
| `scripts/` · `tests/` | Build and maintenance tools, automated tests, and fixtures |
| `docs/` · `wiki/` | Architecture, setup, feature, and reference documentation |

Other useful entry points are `historical_demo.py` for the standalone Streamlit demo, `site/index.html` for the public website source, and `scripts/build_site.py` for building its deployable files.

**Reading path:** `README.md` → `app.py` → `components/ui_nav.py` → `services/fastf1_service.py` and `services/openf1_service.py` → `views/dashboard.py` → `docs/architecture.md`.

For a printable guide, [download the F1 Race Intelligence repository overview PDF](https://raw.githubusercontent.com/Vivekp088/f1-race-intelligence/main/F1-Race-Intelligence-Repository-Overview.pdf).

## 2027 calendar and FIA resources

The [2027 Circuit Explorer](https://vivekp088.github.io/f1-race-intelligence/#season) displays **24 track outlines, official Grand Prix, qualifying and Sprint starts, and a next-race countdown**. Choose from 30 major cities (US, India, Australia and more) or use circuit-local time. Each session offers a downloadable timed calendar reminder. You can also [download all-day race-weekend dates](data/f1-2027-weekends.ics).

- [Official Formula 1 calendar](https://www.formula1.com/en/racing/2027)
- [FIA regulations library](https://www.fia.com/regulations/category/110)
- [Calendar and regulations Wiki](https://github.com/Vivekp088/f1-race-intelligence/wiki)

The calendar uses reviewed published weekend dates, not inferred race start times. Changes to official sources are checked for maintainer review.

## Documentation and development

| Resource | Purpose |
| --- | --- |
| [Documentation hub](docs/README.md) | Installation, features, architecture, and troubleshooting |
| [GitHub Wiki](https://github.com/Vivekp088/f1-race-intelligence/wiki) | Season references, diagrams, and project guides |
| [Developer guide](docs/development.md) | Environment setup and automated testing |
| [Roadmap](docs/roadmap.md) | Planned improvements and known limitations |
| [Contributing](.github/CONTRIBUTING.md) | Issues, forks, tests, and pull requests |
| [Changelog](docs/CHANGELOG.md) | Project history |

Source code is available under the [MIT License](LICENSE). Third-party software, racing data, media, and trademarks retain their own terms; see [Third-party notices](docs/legal/THIRD_PARTY_NOTICES.md) and [Security](.github/SECURITY.md).

<sub>Independent community project. Not affiliated with or endorsed by Formula 1, F1 TV, or the FIA. Historical replay coordinates are approximate, and published live data may be delayed or unavailable.</sub>
