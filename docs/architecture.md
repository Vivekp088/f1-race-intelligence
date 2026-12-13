# System architecture

A guide to how F1 Race Intelligence turns independent racing data sources into one dashboard.

## The data universe

![System map showing historical, live and desktop sources](assets/data-universe.svg)

```mermaid
flowchart TB
    subgraph SOURCES[Data sources]
      A[FastF1 historical sessions]
      B[OpenF1 API]
      C[Experimental authorized F1 timing]
      D[F1 Race Replay desktop]
    end
    subgraph SERVICES[Application services]
      E[fastf1_service]
      F[openf1_service + openf1_auth]
      G[f1tv_service + transport]
      H[ReplayBridge]
    end
    subgraph DATA[Transformation and state]
      I[Session caches]
      J[Timing and lap analytics]
      K[Telemetry and track positions]
    end
    subgraph UI[Streamlit]
      L[Race Center]
      M[Replay and charts]
      N[Live timing and radio]
    end
    A --> E --> I --> J
    B --> F --> I
    C --> G --> K
    D --> H --> K
    J --> L
    I --> N
    K --> M
    J --> M
    K --> L
```

## Architecture layers

| Layer | Key modules | Responsibility |
| --- | --- | --- |
| Entry and navigation | `app.py`, `components/ui_nav.py`, `views/project_guide.py` | Choose pages and sessions, show clear instructions |
| Historical data | `services/fastf1_service.py`, `services/replay_service.py`, `services/telemetry_service.py` | Fetch and cache historical results, position traces and lap telemetry |
| OpenF1 data | `services/openf1_service.py`, `services/openf1_auth.py`, `services/http.py` | Retrieve historical/live data with request limits and provider authorization |
| Experimental timing | `services/f1tv_service.py`, `services/f1tv_transport.py` | Optional authorized timing client with provider-dependent availability |
| Analysis | `utils/analysis.py`, `utils/command_center.py` | Normalize timings, sectors, lap pace and tyre stints |
| Presentation | `views/`, `components/` | Render charts, timing tower, radio, track maps and dashboards |
| Optional desktop | `services/bridge.py`, `views/desktop_bridge.py` | Consume data from locally running desktop replay |
| Tests | `tests/` | Verify data transformations, UI startup and connection behaviors |

## Design rules

1. **One source of truth per value.** A panel states its provider; missing data remains missing.
2. **Historical ≠ live.** Historic replay time and current UTC time are not interchangeable.
3. **No credentials in source.** Authentication belongs in temporary session state or ignored environment configuration.
4. **Bounded requests.** Cache sessions, rate-limit APIs and request small position windows instead of entire live streams.
5. **Independent modules.** Service code fetches/transforms data; view code presents it; components handle repeatable visuals.
6. **Provenance first.** Provider timestamps, precision limits and experimental behaviors must be visible.

## What the dashboard does not do

It does not embed, copy or redistribute protected F1 TV video. Browser replay is a visualization from sampled data, not official timing video or GPS. The experimental direct F1 timing connector uses authorized access and may stop working if the provider changes its service.
