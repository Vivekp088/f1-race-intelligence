<div align="center">

# F1 Race Intelligence

**A race-weekend workspace for timing, telemetry, strategy, and replay.**

Understand the race. Explore the data.

[![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Streamlit](https://img.shields.io/badge/Streamlit-dashboard-FF4B4B?logo=streamlit&logoColor=white)](https://streamlit.io/)
[![MIT License](https://img.shields.io/badge/License-MIT-2EA44F)](LICENSE)
[![Tests](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/tests.yml/badge.svg)](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/tests.yml)

[Project website](https://vivekp088.github.io/f1-race-intelligence/) · [Quick start](#quick-start) · [2027 season calendar](wiki/2027-Calendar.md) · [FIA rulebook](wiki/FIA-Rulebook.md) · [How it works](docs/architecture.md) · [Documentation](docs/README.md) · [Contribute](CONTRIBUTING.md)

</div>

![System overview: historical, live, and desktop sources connect to one race intelligence workspace](docs/assets/data-universe.svg)

> **Independent open-source project.** Not affiliated with, endorsed by, or officially connected to Formula 1, F1 TV, or the FIA. Data and trademarks belong to their respective owners.

## Project homepage

The public project homepage presents the features, verified 2027 calendar, architecture diagrams, and a beginner-friendly installation path. It is a **static website**, separate from the Python/Streamlit dashboard.

**[Explore the project website](https://vivekp088.github.io/f1-race-intelligence/)** · [GitHub Pages setup and local preview](docs/website.md)

> GitHub Pages must be enabled under **Settings → Pages → GitHub Actions** before the website becomes accessible. The existing source code and Wiki remain available regardless of Pages status.

## At a glance

F1 Race Intelligence brings commonly used racing tools into one browser interface. Choose a completed weekend for historical analysis, compare drivers' telemetry, explore published radio clips, or view available timing information during a current session. Each screen labels its data source and limitations.

| You want to… | Open | What you'll see |
| --- | --- | --- |
| Understand a race quickly | **Race Center** | Positions, tyre choices, sector times, gaps and selected radio |
| See an event summary | **Race Overview** | Session results, timing and weather |
| Follow timing information | **Live Timing** | Available gaps and positions, with timestamps |
| Watch or revisit a race | **Watch & Replay** | Links to the official player and past sessions |
| Reconstruct on-track action | **Race Replay** | Approximate historical position animation |
| Compare drivers | **Telemetry** | Speed, throttle, brake and lap-time charts |
| Study pit stops | **Tyre Strategy** | Stints, compounds and lap trends |
| Hear the pit wall | **Team Radio** | Released radio recordings and optional local transcripts |
| Track incidents | **Flags & Weather** | Race control, flags and track conditions |
| Explore performance | **Driver & Team Trends** | Pace and comparative statistics |

More specialized pages include **F1 Account Timing (Experimental)**, **Desktop Connection**, and an in-app **How It Works** guide.

## Quick start

The dashboard runs on **macOS, Windows, Linux, and Linux-based virtual machines**. It uses Python 3.11, Streamlit and [uv](https://docs.astral.sh/uv/getting-started/installation/).

| macOS (Intel / Apple Silicon) | Windows 10/11 (PowerShell) | Linux / VM |
|---|---|---|
| `bash setup_mac.sh` | `powershell -ExecutionPolicy Bypass -File .\setup_windows.ps1` | `bash setup_linux.sh` |
| `.venv/bin/python -m streamlit run app.py` | `.\.venv\Scripts\python.exe -m streamlit run app.py` | `.venv/bin/python -m streamlit run app.py` |

Clone the project first:

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
```

For a headless Linux VM or Docker Desktop:

```bash
docker compose up --build -d
```

Open **http://localhost:8501** on the machine running the dashboard. Remote VMs should use an SSH tunnel instead of exposing a public port. For full instructions, see [Platform support](docs/platforms.md).

**Your first session:** Open **Race Overview**, choose **2025**, select **Find Grand Prix sessions**, pick a completed event, and select **Load FastF1 session**. For a one-screen experience, open **Race Center** and load a completed race from its own selector.

CI verifies Python tests and Streamlit HTTP startup on Windows, Intel macOS and Linux, plus a Docker container health check. These automated tests do not establish paid live-access availability or full real-browser compatibility.

See [Installation & setup](docs/getting-started.md) for detailed instructions and troubleshooting.

## Explore the platform

The application works with three independent sources. You can use historical functionality without signing in.

| Source | Used for | Access |
| --- | --- | --- |
| [FastF1](https://github.com/theOehrly/Fast-F1) | Sessions, car telemetry, results, replays and strategy | Historical availability varies |
| [OpenF1](https://openf1.org/) | Race timing, positions, weather, race control and released radio | Historical data free; live API access typically requires a separate OpenF1 subscription |
| [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) | Optional desktop replay telemetry | Separate local application |

An **experimental F1 account timing connector** is also available. It uses an independently authenticated timing client; it is not the OpenF1 API, is not guaranteed to work with every subscription, and never embeds or retransmits paid video.

![How session data travels through the platform](docs/assets/session-timeline.svg)

## How it's built

```mermaid
flowchart LR
    A[FastF1<br/>Historical sessions] --> D[Python services]
    B[OpenF1<br/>Timing and radio] --> D
    C[Optional F1 timing<br/>Authorized session] --> D
    E[Local desktop replay] --> F[Telemetry bridge]
    D --> G[Streamlit app]
    F --> G
    G --> H[Race Center · Replay · Analysis]
```

Read [System Architecture](docs/architecture.md), the [Data Journey](docs/data-flow.md), and the [Race Weekend Timeline](docs/session-timeline.md) for a detailed, illustrated guide.

## Data accuracy and account access

- **Historical data:** FastF1 provides historical timing and telemetry; availability varies by session and year.
- **Live data:** OpenF1 real-time access requires its own authorization. An F1 TV subscription does **not** grant OpenF1 access.
- **Team radio:** Only selected released recordings are available. Automatic transcripts are generated locally and may contain errors.
- **Race replay:** Browser position samples are approximations, **not official GPS**.
- **F1 account timing:** The optional integration is experimental and subject to provider authentication and service changes.
- **Video:** Playback remains in the official player. No DRM bypass, video extraction, or rebroadcasting is included.

## 2027 season and official FIA resources

Browse the **2027 Calendar & FIA Rules** page in the Streamlit app for all 24 race weekends, 10 confirmed Sprint hosts, a season timeline and an `.ics` calendar download. Official dates were verified on 12 December 2026.

- [Formula 1's official 2027 season calendar](https://www.formula1.com/en/racing/2027)
- [FIA 2027 regulations library](https://www.fia.com/regulations/category/110)
- [Version-controlled Wiki source](wiki/Home.md) — calendar, FIA rulebook, architecture diagrams and project guides
- [Read the published GitHub Wiki](https://github.com/Vivekp088/f1-race-intelligence/wiki) — season calendar, FIA references, platform setup and diagrams
- [Wiki synchronization](wiki/README.md) — reviewed pages automatically publish after changes reach `main`

The weekly source-review workflow checks the official calendar and FIA library, and flags possible calendar or regulation-revision changes for **manual verification**. It does not silently edit official race dates or reproduce copyrighted regulations.

## Open-source development

This project welcomes improvements to data accuracy, visualizations, usability, performance, accessibility, and documentation. Check the [Contribution Guide](CONTRIBUTING.md) and [Good First Issues](https://github.com/Vivekp088/f1-race-intelligence/labels/good%20first%20issue) before opening a pull request.

- [Documentation hub](docs/README.md) — all guides and diagrams
- [Feature map](docs/features.md) — what each page does
- [Developer guide](docs/development.md) — setup, tests and code structure
- [Roadmap](docs/roadmap.md) — current work and ideas
- [Security policy](SECURITY.md) — credentials and responsible reporting
- [Changelog](CHANGELOG.md) — project changes

The **source code** is provided under the [MIT License](LICENSE). Upstream code, data, recordings, team logos, and trademarks are **not** relicensed by this project. See [Third-party notices](THIRD_PARTY_NOTICES.md).
