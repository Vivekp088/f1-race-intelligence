# Repository map

A readable map of where changes belong.

```text
f1-race-intelligence/
├── app.py                  Streamlit entry point and page navigation
├── ui_nav.py               Page names, categories and descriptions
├── views/                  One page per activity
│   ├── command_center.py    One-screen timing dashboard
│   ├── race_replay.py      Historical track replay
│   ├── telemetry.py        Driver telemetry plots
│   ├── strategy.py         Tyre and pit strategy views
│   ├── openf1_pages.py     Timing, radio, race control and weather
│   ├── f1tv_pitwall.py     Experimental account timing
│   └── project_guide.py    Help and the data map
├── services/               Data providers, caching and transport
│   ├── fastf1_service.py   Historical session access
│   ├── openf1_service.py   OpenF1 requests and caching
│   ├── f1tv_service.py     Optional F1 account timing
│   ├── replay_service.py   Browser replay data
│   └── radio_transcription.py  Optional offline transcripts
├── components/             Reusable UI, timing tower, charts and canvas
├── utils/                  Pure analysis and data formatting
├── tests/                  Offline and mocked tests
├── docs/                   Setup, architecture, diagrams and guides
├── .github/                Issue templates, PR templates and checks
├── .streamlit/             Theme (no credentials)
├── bridge.py               Local desktop replay TCP connection
├── setup_mac.sh            Install on macOS
├── setup_radio_local.sh    Optional transcription toolchain
├── requirements.txt        Runtime Python dependencies
├── CONTRIBUTING.md         How to contribute
├── SECURITY.md             Credential and vulnerability guidance
└── LICENSE                 Source-code license
```

## Files not included in source control

Local Python environments (`.venv`), telemetry and radio caches, user preferences, provider datasets, upstream cloned repositories, authentication secrets, and compiled binaries stay on your computer. None are needed to review the open-source application.

## How to add a feature

1. Implement provider data access in `services/`.
2. Put calculations in `utils/` if they can be tested without Streamlit.
3. Build a page in `views/` and reusable visuals in `components/`.
4. Update the page map in `ui_nav.py` and routing in `app.py`.
5. Add unit tests and update [Features](features.md) or [Architecture](architecture.md).
