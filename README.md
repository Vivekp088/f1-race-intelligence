# 🏎️ F1 Race Intelligence

A **Streamlit** starter dashboard for Formula 1 historical analysis, built using [FastF1](https://github.com/theOehrly/Fast-F1), the [OpenF1](https://github.com/br-g/openf1) hosted API, and an optional TCP telemetry connection to [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay).

> **Project status:** Initial starter implementation. This repository contains the starter files from the ChatGPT conversation; any newer changes made locally in VS Code/Codex must be pushed separately. The app is not yet a complete live timing, team radio, or production-ready race replay system.

## Current capabilities

- **Browser race replay:** Approximate historical driver markers based on sampled FastF1 position telemetry, with a playback timeline.
- **FastF1 telemetry:** Compare two drivers' fastest laps using speed, throttle and brake traces.
- **OpenF1 race control:** Browse historical race-control messages for selected sessions.
- **Local desktop replay bridge:** Read JSON telemetry streamed by Tom Shaw's separate desktop F1 Race Replay application over \`127.0.0.1:9999\`.

Historical OpenF1 data is accessible through its hosted API. Real-time API access may require a **separate OpenF1 subscription**; an F1 TV subscription does not grant OpenF1 credentials.

## macOS + VS Code setup (Intel or Apple Silicon)

Prerequisites: Git, VS Code, an internet connection, and **uv** installed using the [official installer](https://docs.astral.sh/uv/getting-started/installation/). On Intel Macs, uv-managed Python avoids known Homebrew Python virtual-environment issues.

\`\`\`bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
bash setup_mac.sh
source .venv/bin/activate
python -m streamlit run app.py
\`\`\`

Open <http://localhost:8501>. In VS Code, select the interpreter at \`.venv/bin/python\`.

The first FastF1 request can take longer because it downloads and caches session data.

## Using the dashboard

1. In the sidebar, choose a year, Grand Prix and session, then select **Load FastF1 session**.
2. In **Browser race replay**, prepare the position frames and use the controls.
3. In **FastF1 telemetry**, choose two drivers and compare fastest laps.
4. In **OpenF1 race control**, select a historical race and load its messages.

## Optional: desktop replay telemetry

The setup script clones the third-party F1 Race Replay repository under the **ignored** \`upstream/\` directory. Install its dependencies and run the original desktop application in a second terminal:

\`\`\`bash
source .venv/bin/activate
python -m pip install -r upstream/f1-race-replay/requirements.txt
cd upstream/f1-race-replay
python main.py --telemetry
\`\`\`

If pip is unavailable in an uv-managed environment, use \`uv pip install --python .venv/bin/python -r upstream/f1-race-replay/requirements.txt\` from the project root instead.

Start a historical replay in the desktop window, then in Streamlit select **Desktop replay bridge → Connect to local replay**. This connection uses TCP at \`127.0.0.1:9999\` and only works when both processes run on the same machine.

The original Arcade/PySide6 desktop GUI is **not** embedded in Streamlit. The web replay is a separate, simplified visualization.

## Architecture

\`\`\`text
FastF1 session API ─────────────────┐
                                   ├── app.py (Streamlit + Plotly) ── Browser
OpenF1 hosted historical REST API ──┤
                                   │
F1 Race Replay desktop ── local TCP ┴── bridge.py
\`\`\`

## Repo contents

- \`app.py\`: Streamlit dashboard, FastF1 replay + analytics, OpenF1 client and bridge UI.
- \`bridge.py\`: Threaded local TCP telemetry consumer.
- \`setup_mac.sh\`: Intel-friendly installation via uv and Python 3.11.
- \`requirements.txt\`: Python dependencies.
- \`.streamlit/config.toml\`: dark F1-inspired theme.
- \`.gitignore\`: excludes secrets, local caches, environments and third-party cloned source.

## Next milestones

- Historical team radio player for **available** OpenF1 audio recordings.
- More detailed tyre strategies, pit stops and driver comparisons.
- Live timing with proper data permissions, polling and timestamps.
- Improved browser replay, testing and CI.

## Attribution and data limitations

This is an independent, unofficial educational project, **not affiliated with Formula 1**. FastF1, OpenF1 and F1 Race Replay are independent upstream open-source projects; this repo does not redistribute their source. Respect their licenses, service conditions and API rate limits. Replayed position estimates are not official GPS measurements.
