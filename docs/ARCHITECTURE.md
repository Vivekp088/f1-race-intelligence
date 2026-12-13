# Architecture

## Data flow

```mermaid
flowchart TD
    A["FastF1 Python package"] -->|Results, telemetry, session positions, tyre laps| D["Data transformations"]
    B["OpenF1 REST API"] -->|Sessions, intervals, radio URLs, weather, race control| E["OpenF1 client"]
    C["F1 Race Replay Desktop"] -->|localhost TCP / newline-delimited JSON| F["Optional ReplayBridge"]
    E --> D
    D --> G["Streamlit application"]
    F --> G
    G --> H["Plotly charts, browser race replay, tables and audio player"]
    I["Server-side environment variables / Streamlit secrets"] -->|OpenF1 credentials only| E
```

## Runtime components

- **`app.py`** orchestrates session selectors and ten dashboard tabs. Streamlit fragments redraw the browser replay and authenticated timing at limited intervals.
- **`f1core/openf1.py`** validates supported endpoints, retries transient REST errors and handles short-lived OAuth2 tokens for **separately subscribed** OpenF1 users. Credentials are never passed to Plotly or the browser.
- **`f1core/analytics.py`** builds latest-driver snapshots and calculates lap-pace and tyre-stint summaries. Missing provider values remain missing.
- **`f1core/security.py`** validates published radio audio URLs against HTTPS host allowlists.
- **`bridge.py`** consumes localhost `9999` TCP telemetry from an independently running F1 Race Replay desktop process.

## Replay precision

The browser visualization samples FastF1 car position records to approximately 15-second bins. It is a historical visualization and **not an official GPS race feed**. Track geometry is approximated using a recorded fast-lap position trace. Data may be incomplete around session starts, pit stops, and incidents.

The optional original desktop bridge supplies a distinct source of replay telemetry. It does not embed the Arcade or PySide6 desktop window inside Streamlit.

## API and credentials

OpenF1 historical requests do not require authorization. Current-session requests send a server-side OAuth2 Bearer token obtained from OpenF1 using `OPENF1_USERNAME` and `OPENF1_PASSWORD`. Tokens expire; the client refreshes them and retries unauthorized requests once.

Streamlit's auto-refreshing live fragment is deliberately conservative. True low-latency streams should use OpenF1's authenticated MQTT broker in a dedicated server-side service. There is no F1 TV login integration.

## Test strategy

- Unit tests use synthetic data to verify timing snapshots, tyre-stint calculations and URL validation.
- The OpenF1 client is tested with mocked HTTP responses and no paid credentials.
- GitHub Actions compiles the Python source and runs pytest.
- End-to-end UI loading with actual race data must be checked in a local runtime with network access.

## Non-goals

- Race-video redistribution, piracy or F1 TV stream capture
- Claims of real GPS accuracy or predictive race outcomes unsupported by data
- Rehosting proprietary team radio files
