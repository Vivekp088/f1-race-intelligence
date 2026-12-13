# F1 Race Intelligence

An independent Formula 1 pit-wall dashboard built with **Python, Streamlit, FastF1, OpenF1 and Plotly**. Analyze completed races, compare drivers, explore tyre strategy, listen to available team radio, review race-control and weather data, and follow timing information with an eligible OpenF1 subscription.

## Capabilities

| Area | Features | Data source |
|---|---|---|
| Race replay | Sampled, time-aligned circuit coordinates, play/pause/seek | FastF1 |
| Driver telemetry | Speed, throttle, braking, fastest laps and distance charts | FastF1 |
| Timing | Latest reported position, gaps, intervals and lap information | OpenF1 |
| Team radio | Available timestamped audio clips, driver filtering | OpenF1 |
| Race strategy | Tyre stints, compound distribution, pit stops, lap-time trends | FastF1 / OpenF1 |
| Race control | Flags, Safety Car incidents and messages | OpenF1 |
| Weather | Air/track temperatures, rainfall and wind trends | OpenF1 |
| Driver analysis | Race pace, lap time distribution and results | FastF1 |
| Desktop bridge | Optional local TCP stream from the F1 Race Replay application | F1 Race Replay |

Not every F1 weekend has downloadable radio clips. Some data is delayed or missing. The interface shows available information instead of inventing values. Replay positions are **sampled approximations**, not official GPS.

## Requirements

- macOS (Intel and Apple Silicon), Linux, or Windows
- Python 3.11
- Git
- Internet access for historical data downloads
- [uv](https://docs.astral.sh/uv/getting-started/installation/) recommended

## Install on macOS

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
bash setup_mac.sh
source .venv/bin/activate
python -m streamlit run app.py
```

Open http://localhost:8501. In VS Code, select `.venv/bin/python` as the Python interpreter.

For a manual install, run `uv venv --python 3.11 --managed-python .venv` and `uv pip install --python .venv/bin/python -r requirements.txt`.

## Live data and API access

[OpenF1](https://openf1.org/docs/) offers free **historical** API access starting in 2023. Real-time data requires a **separate OpenF1 subscription**; an F1 TV subscription is not an OpenF1 subscription.

To enable authenticated API requests, configure OpenF1 credentials **only on the server**:

```bash
export OPENF1_USERNAME="your_openf1_username"
export OPENF1_PASSWORD="your_openf1_password"
python -m streamlit run app.py
```

Alternatively, put credentials in a local, git-ignored `.streamlit/secrets.toml` file. Do not commit or share that file. The application exchanges OpenF1 credentials for a short-lived Bearer token server-side; it never intentionally exposes account passwords or tokens in the UI. Do not attempt to bypass F1 TV authentication, paywalls, or DRM.

The live dashboard is a *recent-snapshot* viewer. Streamlit polls the OpenF1 REST API at a conservative interval. It is not a guaranteed millisecond-accurate, uninterrupted live feed. For low-latency, continuous streaming, use OpenF1's authenticated MQTT/WebSocket service in a dedicated backend.

## Integrations

- [FastF1](https://github.com/theOehrly/Fast-F1): session data, car telemetry, position traces, results and strategy.
- [OpenF1](https://github.com/br-g/openf1): REST API for sessions, positions, intervals, radio, weather, laps and race control.
- [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay): optional, separately running desktop application and TCP telemetry source.

The web race replay is built independently and **does not embed** the original Arcade/PySide6 desktop interface. The optional bridge reads newline-delimited JSON on localhost port 9999.

```bash
# After setup, in a separate terminal:
source .venv/bin/activate
uv pip install --python .venv/bin/python -r upstream/f1-race-replay/requirements.txt
cd upstream/f1-race-replay
../../.venv/bin/python main.py --telemetry
```

The setup script downloads the upstream replay project into `upstream/`, which is ignored by Git. Third-party source files and their Git history are not duplicated here.

## Development

```bash
uv pip install --python .venv/bin/python -r requirements-dev.txt
.venv/bin/python -m pytest -q
.venv/bin/python -m compileall -q app.py bridge.py f1core
```

Automated checks run through GitHub Actions on pushes and pull requests.

## Project structure

```text
app.py                     Streamlit dashboard and navigation
bridge.py                  Optional desktop telemetry consumer
f1core/openf1.py           REST client and OpenF1 authentication
f1core/analytics.py        Data transforms and chart input
f1core/security.py         Approved radio URL validation
tests/                     Offline unit tests
.github/workflows/ci.yml   CI checks
setup_mac.sh               Local uv/Python setup
.streamlit/config.toml     Theme
```

## Security and limitations

See [SECURITY.md](SECURITY.md) for secure configuration and reporting. Large datasets, telemetry caches, Python environments, credentials and cloned third-party repositories are excluded via `.gitignore`.

This is an **unofficial, independent** educational and analytical application, not associated with Formula 1 or the FIA. F1 and associated trademarks belong to their owners. Comply with data provider terms and applicable third-party licenses. No commercial redistribution rights are implied by this repository.
