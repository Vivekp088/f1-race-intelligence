<div align="center">

<img src="site/assets/mark.svg" width="82" alt="F1 Race Intelligence project mark">

# F1 Race Intelligence

**The Race, Decoded.**

[**F1 Race Intelligence**](https://vivekp088.github.io/f1-race-intelligence/) is a free, open-source Formula 1 analytics platform. Compare driver telemetry, replay a Grand Prix and test a pit stop strategy in your browser.

[Race replays](https://vivekp088.github.io/f1-race-intelligence/studio.html) · [Research Lab](https://vivekp088.github.io/f1-race-intelligence/research/) · [3D Garage](https://vivekp088.github.io/f1-race-intelligence/car/) · [F1 Explained](https://vivekp088.github.io/f1-race-intelligence/learn/) · [Python dashboard](#run-locally)

[![Website checks](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/pages.yml/badge.svg)](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/pages.yml)
[![Python checks](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/tests.yml/badge.svg)](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/tests.yml)
[![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![MIT source license](https://img.shields.io/badge/Source-MIT-2EA44F)](LICENSE)

[Documentation](docs/README.md) · [Wiki](https://github.com/Vivekp088/f1-race-intelligence/wiki) · [Architecture](#how-it-works) · [Install locally](#run-locally) · [Contribute](.github/CONTRIBUTING.md) · [Discussions](https://github.com/Vivekp088/f1-race-intelligence/discussions)

</div>

[![Race Studio replay at Yas Marina with the circuit map, driver positions and timing tower](docs/review/archive/experience/director-after-1440.jpg)](https://vivekp088.github.io/f1-race-intelligence/studio.html)

## F1 intelligence in practice

**How did Oscar Piastri pull away from George Russell at the 2025 Bahrain Grand Prix?** Piastri gained 3.898 seconds over laps 36–46 and another 11.125 seconds over laps 47–57. Almost three quarters of the gain came in the second half of that run.

Compare [lap 42](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain&bahrainLap=42) with [lap 56](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain&bahrainLap=56). Piastri’s lap time changed by just 0.006 seconds. Russell’s changed by 1.564 seconds.

[See the Bahrain lap times and Python calculation](docs/research/bahrain-2025.md) · [Explore the interactive study](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain) · [Check data coverage](https://vivekp088.github.io/f1-race-intelligence/credits.html)

## Formula 1 strategy and telemetry studies

| Question | Read the analysis | Try it yourself |
| --- | --- | --- |
| Could Ferrari have won with an earlier stop? | [Abu Dhabi 2024](https://vivekp088.github.io/f1-race-intelligence/research/notes/ferrari/) | [Move Sainz’s stop](https://vivekp088.github.io/f1-race-intelligence/research/?study=ferrari) |
| Did following another car cost Norris time? | [Japan 2025](https://vivekp088.github.io/f1-race-intelligence/research/notes/following/) | [Change the gap](https://vivekp088.github.io/f1-race-intelligence/research/?study=following) |
| Could lap times warn of a loss of grip? | [Imola 2024](https://vivekp088.github.io/f1-race-intelligence/research/notes/tyres/) | [Set a warning threshold](https://vivekp088.github.io/f1-race-intelligence/research/?study=tyres) |
| How often can we predict the first pit stop? | [2025 season](https://vivekp088.github.io/f1-race-intelligence/research/notes/pits/) | [Compare prediction methods](https://vivekp088.github.io/f1-race-intelligence/research/?study=pits) |

[Research Notes](https://vivekp088.github.io/f1-race-intelligence/research/notes/) · [Race Charts and downloads](https://vivekp088.github.io/f1-race-intelligence/research/media/) · [RSS feed](https://vivekp088.github.io/f1-race-intelligence/research/notes/feed.xml)

## Start exploring

The public website runs without an account or installation. For local analysis, the Python dashboard uses Streamlit, FastF1 and OpenF1.

| For you | Start here | What you can do |
| :--- | :--- | :--- |
| **F1 fan** | [Season & calendar](https://vivekp088.github.io/f1-race-intelligence/calendar.html) · [Standings](https://vivekp088.github.io/f1-race-intelligence/standings/) | Follow racing weekends, results, teams and drivers. |
| **Race analyst** | [Race Studio](https://vivekp088.github.io/f1-race-intelligence/studio.html) · [Historical demo](https://vivekp088.github.io/f1-race-intelligence/demo/) | Compare laps, sectors, telemetry, tire stints and race strategy. |
| **Engineering enthusiast** | [3D Garage](https://vivekp088.github.io/f1-race-intelligence/car/) · [Tech Files](https://vivekp088.github.io/f1-race-intelligence/learn/engineering/) | Inspect systems, airflow, technical innovations and regulations. |
| **New to F1** | [F1 Explained](https://vivekp088.github.io/f1-race-intelligence/learn/) · [Glossary](https://vivekp088.github.io/f1-race-intelligence/learn/glossary/) | Learn the basics and explore the details at your own pace. |
| **Developer** | [Repository map](docs/project-structure.md) · [Developer guide](docs/development.md) | Understand the code, run tests and make a contribution. |

<table>
<tr>
<td width="50%"><a href="https://vivekp088.github.io/f1-race-intelligence/car/"><img src="docs/review/garage/after34-garage1808.jpg" alt="Development capture of the 3D Garage"></a><br><strong>Garage</strong> — interactive car studies and component guides.</td>
<td width="50%"><a href="https://vivekp088.github.io/f1-race-intelligence/learn/"><img src="docs/review/archive/experience/learn-after-1440.jpg" alt="Development capture of the F1 learning pages"></a><br><strong>F1 Explained</strong> — learn how the sport and its engineering work.</td>
</tr>
</table>

[Full feature guide](docs/features.md) · [Circuit passports](docs/circuit-passports.md) · [Garage model notes](docs/atlas.md) · [Learning and data notes](docs/learning.md)

## How it works

Two independent experiences share reviewed reference data. There is no requirement to run a Python server to use the public website.

```mermaid
flowchart TB
    subgraph SOURCES["Data and reference sources"]
        F["FastF1 • historical sessions"]
        O["OpenF1 • timing and race control"]
        D["Reviewed race archives / reference data"]
        R["FIA rules and licensed assets"]
    end
    subgraph LOCAL["Local Python dashboard"]
        S["services/ • provider clients and caches"]
        U["utils/ • analysis and transformations"]
        P["app.py • views/ • components/"]
        S --> U --> P
    end
    subgraph WEB["Public browser experience"]
        B["scripts/ • build and validation"]
        W["site/ • HTML, JavaScript, CSS, and 3D"]
        G["dist/pages/ • approved public build"]
        B --> G
        W --> G
        G --> H["GitHub Pages • race, garage and learn"]
    end
    F --> S
    O --> S
    D --> B
    R --> B
    O -. "Selected historical browser requests" .-> H
    T["tests/ • automated verification"] --> B
    T --> P
    C["GitHub Actions • private PR checks"] --> T
    C -->|"Approved main build"| H
```

The static site includes published race examples and reviewed snapshots. The dashboard fetches data through provider-specific services and caches. Optional authorized account timing and desktop replay run separately; provider availability and permissions vary.

[Architecture details](docs/architecture.md) · [Technical data lineage and diagrams](docs/data-flow.md) · [Data sources and licensing](docs/legal/THIRD_PARTY_NOTICES.md) · [Behind the pit wall: public data and project counts](https://vivekp088.github.io/f1-race-intelligence/resources.html#data-pitwall)

## Find your way around the repository

| Path | Responsibility |
| :--- | :--- |
| [site/](site/) | Browser experience: pages, race replay, telemetry, 3D, styles and assets |
| [scripts/](scripts/) | Python site generation, race-data processing, content, source checks and setup |
| [data/](data/) | Reviewed reference data and release metadata |
| [app.py](app.py), [historical_demo.py](historical_demo.py) | Local Streamlit application entry points |
| [services/](services/), [utils/](utils/) | Provider integrations, caching, transformations and calculations |
| [views/](views/), [components/](components/) | Streamlit pages and reusable interface elements |
| [tests/](tests/) | Python, browser, data, geometry and regression tests |
| [docs/](docs/README.md), [wiki/](wiki/) | Guides, knowledge sources, architecture, and review evidence |
| [.github/](.github/) | CI, contribution rules, issue templates and security reporting |

[Detailed code map](docs/project-structure.md) · [Review evidence archive](docs/review/README.md)

## Run locally

For the public experience, just [open the website](https://vivekp088.github.io/f1-race-intelligence/). To inspect the separate Python dashboard, install [Git](https://git-scm.com/) and [uv](https://docs.astral.sh/uv/getting-started/installation/), then clone:

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
```

| Platform | Install | Run |
| --- | --- | --- |
| macOS | `bash scripts/setup/setup_mac.sh` | `.venv/bin/python -m streamlit run app.py` |
| Linux | `bash scripts/setup/setup_linux.sh` | `.venv/bin/python -m streamlit run app.py` |
| Windows (PowerShell) | `powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1` | `.\.venv\Scripts\python.exe -m streamlit run app.py` |
| Docker | `docker compose up --build -d` | Open http://localhost:8501 |

The installers prepare Python 3.11. Start the dashboard at **http://localhost:8501**. Start with a completed race in Race Overview.

For a lightweight local website preview (from a Python 3.11 environment with project dependencies):

```bash
python scripts/build_site.py
python -m http.server 8000 --directory dist/pages --bind 127.0.0.1
```

Open http://localhost:8000. The local default build is smaller than the full verified release, which requires additional published archive inputs.

[Full installation guide](docs/getting-started.md) · [Supported platforms](docs/platforms.md) · [Website development](docs/website.md) · [Historical demo](docs/historical-demo.md)

## Build with us

**You can contribute even if you do not write code.** Report a confusing explanation, broken link, accessible design issue, data discrepancy, or an idea you would like to explore.

| I want to… | Where to go |
| --- | --- |
| Ask a question, share an analysis or suggest an idea | [Discussions](https://github.com/Vivekp088/f1-race-intelligence/discussions) |
| Report a reproducible bug or incorrect fact | [Open an issue](https://github.com/Vivekp088/f1-race-intelligence/issues/new/choose) |
| Find something to work on | [Open issues](https://github.com/Vivekp088/f1-race-intelligence/issues) · [Roadmap](docs/roadmap.md) |
| Submit a change | [Contributing guide](.github/CONTRIBUTING.md) |
| Report a security problem privately | [Security policy](.github/SECURITY.md) |

Before merging, we review the diff and relevant automated checks. Website changes are tested in private staging, across desktop and mobile viewports and browser engines. Contributions that change data or models must document sources, limitations and reproducible assumptions.

[Community conduct](.github/CODE_OF_CONDUCT.md) · [Project governance](docs/community.md) · [Changelog](docs/CHANGELOG.md)

## Sources and credits

| What you see | Where it comes from |
| --- | --- |
| Lap times, stints and telemetry | [OpenF1](https://openf1.org/docs/) supplies saved timing samples. The local dashboard also supports [FastF1](https://github.com/theOehrly/Fast-F1). |
| Results, starting grids and circuits | [F1DB contributors](https://github.com/f1db/f1db) and [Roy Jules’s circuit outlines](https://github.com/f1db/f1-circuits-svg), adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). |
| Bahrain tyre comparison | [TracingInsights’ 2025 archive](https://github.com/TracingInsights-Archive/2025) and OpenF1. See the [reproduction steps](docs/learning.md#checking-the-bahrain-tire-study). |
| 3D Garage | The MCL39 reconstruction by shunqi was adapted by LibreCorsa with a steering wheel by DeX. See [model changes](docs/atlas.md) and [asset licenses](site/assets/evolution/LICENSES.txt). |

The [source register](docs/legal/THIRD_PARTY_NOTICES.md) lists providers, software and attribution details. The [website credits](https://vivekp088.github.io/f1-race-intelligence/credits.html) explain coverage and link to the original materials.

## Project and data boundaries

- The [source code](LICENSE) is MIT-licensed; third-party race data, software, media and trademarks retain their respective licenses and permissions.
- [FastF1](https://github.com/theOehrly/Fast-F1), [OpenF1](https://github.com/br-g/openf1) and [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) are independent projects. Data coverage and access differ by provider and session.
- Historical race positions and car internals may be approximations or instructional models. We distinguish observations from estimates, missing data and simulated examples.
- This is an independent community project, not affiliated with or endorsed by Formula 1, F1 TV or the FIA. No protected broadcast video is redistributed.

[Source notices](docs/legal/THIRD_PARTY_NOTICES.md) · [Privacy and security](.github/SECURITY.md) · [Documentation hub](docs/README.md)

## Contact

For questions about the data, feedback or collaboration, reach The Race Decoded at [theracedecoded@gmail.com](mailto:theracedecoded@gmail.com).
