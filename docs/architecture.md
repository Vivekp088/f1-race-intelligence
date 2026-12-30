# System architecture

A guide to the public static website and separate local Python dashboard. The website does not need the dashboard to be running; the dashboard does not depend on GitHub Pages.

## Public website: build and release

```mermaid
flowchart LR
    A["site/ • HTML, CSS, JS, media"] --> C["scripts/build_site.py"]
    B["data/ and reviewed data sources"] --> C
    K["scripts/knowledge_data/ • engineering sources"] --> C
    C --> D["dist/pages/"]
    D --> E["Private PR browser checks"]
    E --> F["Maintainer review and merge"]
    F --> G["Pages build on main"]
    G --> H["Browser: race / garage / learn"]
    I["OpenF1 • selected historical API requests"] -.-> H
```

The site builder collects approved data and assets, generates learning and engineering pages, and writes a static deployment directory. It does not open unreleased modules based on the visitor's clock. The [private release checks](website.md) cover build integrity, route coverage, desktop/mobile browser tests, performance budgets, source data and consent behavior. Published archives and teaching models are separate from real-time provider access.

| Component | Source |
| --- | --- |
| Static navigation and browser interactions | [site/](../site/) |
| Site build and page generation | [scripts/build_site.py](../scripts/build_site.py), [scripts/reference.py](../scripts/reference.py) |
| Engineering readings and citations | [scripts/knowledge_data/](../scripts/knowledge_data/) |
| Historical archive export and race context | [scripts/history_export.py](../scripts/history_export.py), [scripts/race_context.py](../scripts/race_context.py) |
| Published reference data | [data/](../data/) |
| Verification | [tests/](../tests/), [Pages workflow](../.github/workflows/pages.yml) |

## Local dashboard: the data universe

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
