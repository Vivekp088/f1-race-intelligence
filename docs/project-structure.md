# Repository map

F1 Race Intelligence separates the **Streamlit application**, **public website**, **race data**, and **documentation** so each can be updated independently.

```text
f1-race-intelligence/
├── app.py                     Streamlit entry point
├── ui_nav.py                  Page names and navigation groups
├── views/                     Dashboard pages (replay, strategy, timing, radio)
├── components/                Reusable charts and interface controls
├── services/                  FastF1, OpenF1, replay, and optional data clients
├── utils/                     Data analysis and formatting
├── bridge.py                  Optional desktop replay connection
│
├── data/                       Reviewed calendar and FIA reference data
├── site/                       Public GitHub Pages source (HTML, CSS, JavaScript)
├── wiki/                       Version-controlled GitHub Wiki pages
├── docs/                       Setup, architecture, diagrams, and development guides
│   └── assets/                 Architecture and session-timeline SVGs
│
├── scripts/                    Site build, source review, Wiki publishing, smoke checks
├── tests/                      Offline unit and application checks
├── .github/                    Issue templates, PR template, CI and publishing workflows
├── .streamlit/                 Streamlit theme (no secrets)
│
├── setup_mac.sh                macOS development environment
├── setup_windows.ps1           Windows development environment
├── setup_linux.sh              Linux development environment
├── setup_radio_local.sh        Optional local transcription tools
├── Dockerfile                  Headless Linux container
├── compose.yaml                Docker Compose setup
├── requirements.txt            Runtime Python dependencies
├── requirements-dev.txt        Development/test dependencies
├── README.md                   Project overview
├── CONTRIBUTING.md             Community development process
├── SECURITY.md                 Credentials and responsible reporting
└── LICENSE                     MIT source-code license
```

## Where to make changes

| Task | Location |
| --- | --- |
| Add a dashboard page | `views/`, `ui_nav.py`, and `app.py` |
| Change a chart or reusable UI element | `components/` |
| Add a data provider or endpoint | `services/` |
| Add calculations and data transformations | `utils/` |
| Update the 2027 calendar | `data/`, then update the Wiki reference |
| Edit the public project website | `site/` and `docs/website.md` |
| Edit the GitHub Wiki | `wiki/` (automatically synchronized on `main`) |
| Add regression tests | `tests/` |
| Change build or deployment automation | `.github/workflows/` |

## Build outputs and local files

Runtime environments, downloaded sessions, radio caches, access tokens, and generated `dist/` files are **not** version-controlled. The website build copies its public assets and approved calendar data into `dist/pages/` for GitHub Pages.

See [System architecture](architecture.md), [Developer guide](development.md), and [Project website](website.md).
