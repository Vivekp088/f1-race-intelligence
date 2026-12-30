# Repository map

F1 Race Intelligence separates the **Streamlit application**, **public website**, **race data**, and **documentation** so each can be updated independently.

```text
f1-race-intelligence/
├── app.py                     Streamlit entry point
├── historical_demo.py         Standalone historical explorer
├── views/                     Dashboard pages (replay, strategy, timing, radio)
├── components/                Reusable charts and interface controls
├── services/                  FastF1, OpenF1, replay, and optional data clients
├── utils/                     Data analysis and formatting
│
├── data/                       Reviewed calendar and FIA reference data
├── site/                       Public GitHub Pages source (HTML, CSS, JavaScript)
├── wiki/                       Version-controlled GitHub Wiki pages
├── docs/                       Guides, changelog, notices, and architecture
│   ├── assets/                 Architecture and session-timeline SVGs
│   ├── review/                 Desktop/mobile development evidence and archive
│   └── archive/                Older printable snapshots
│
├── scripts/                    Build, verification, and source-review tools
│   ├── checks/                 Online source and asset checks
│   └── setup/                  Windows, macOS, Linux, and radio installers
├── tests/                      Offline unit and application checks
│   └── fixtures/               Synthetic race inputs and format notes
├── .github/                    GitHub Actions, templates, community and security policies
├── .streamlit/                 Streamlit theme (no secrets)
│
├── Dockerfile                  Headless Linux container
├── compose.yaml                Docker Compose setup
├── requirements.txt            Runtime Python dependencies
├── requirements/dev.txt        Development/test dependencies
├── requirements/macos-intel-lock.txt  Python 3.11 environment snapshot
├── config/.env.example         Optional local environment template
├── README.md                   Project overview
└── LICENSE                     MIT source-code license
```

## Where to make changes

| Task | Location |
| --- | --- |
| Add a dashboard page | `views/`, `components/ui_nav.py`, and `app.py` |
| Change a chart or reusable UI element | `components/` |
| Add a data provider or endpoint | `services/` |
| Add calculations and data transformations | `utils/` |
| Update the 2027 calendar | `data/`, then update the Wiki reference |
| Edit the public project website | `site/` and `docs/website.md` |
| Edit the GitHub Wiki | `wiki/` (automatically synchronized on `main`) |
| Update learning articles or Tech Files | `site/learn/`, `scripts/reference.py`, `scripts/knowledge_data/` |
| Find approved release controls | `docs/labs/rollout.md`, `scripts/series.py`, `data/lab-releases.json` (maintainer-only procedure) |
| Add regression tests | `tests/` |
| Change build or deployment automation | `.github/workflows/` |

## Build outputs and local files

Runtime environments, downloaded sessions, radio caches, access tokens, and generated `dist/` files are **not** version-controlled. The website build copies its public assets and approved calendar data into `dist/pages/` for GitHub Pages.

See [System architecture](architecture.md), [Developer guide](development.md), and [Project website](website.md).
