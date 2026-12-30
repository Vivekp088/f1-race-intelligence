# How It Works

## Follow a lap through the website

```mermaid
flowchart LR
  A[OpenF1 timing] --> B[Saved lap times]
  B --> C[Check session and driver IDs]
  C --> D[Build the public pages]
  D --> E[Replay in your browser]
  F[F1DB results] --> D
  G[Reviewed articles] --> D
```

For [[Bahrain Pit Call]], the build reads six lap durations and checks the two totals. The browser can display that comparison without contacting a timing provider. Selecting additional telemetry may require a separate request.

[See the code and data paths](https://github.com/Vivekp088/f1-race-intelligence/blob/main/docs/data-flow.md)

## Local Python dashboard

The system combines independent timing sources and presents them as browser-friendly analysis tools. Not every data source offers the same level of accuracy, recency, or access.

## The data universe

```mermaid
flowchart TD
    subgraph DATA["Data sources"]
      A["FastF1 · downloaded history"]
      B["OpenF1 · historical REST"]
      C["OpenF1 · authenticated live"]
      D["Optional F1 account timing · experimental"]
      E["Desktop race replay · localhost TCP"]
    end
    subgraph ENGINE["Python services"]
      S["Session loader + caching"]
      T["Normalize timestamps, drivers, laps and tyres"]
      U["Feature-specific access controls"]
    end
    subgraph UI["Streamlit web application"]
      V["Race Overview + Calendar"]
      W["Timing + Replay"]
      X["Telemetry + Tyre Strategy"]
      Y["Radio + Flags + Weather"]
    end
    A --> S
    B --> S
    C --> U
    D --> U
    E --> T
    S --> T
    U --> T
    T --> V
    T --> W
    T --> X
    T --> Y
```

## Race weekend timeline

```mermaid
flowchart LR
    A["Practice"] --> B["Qualifying"]
    B --> C{"Sprint format?"}
    C -->|Yes| D["Sprint sessions"]
    C -->|No| E["Grand Prix"]
    D --> E
    E --> F["Official results"]
    F --> G["Historical timing and telemetry"]
    G --> H["Replay and analysis"]
```

This diagram is conceptual. An actual Sprint weekend has a specific session order, and published rules and session schedules are authoritative. Track coordinates and session replays are approximate visualizations, not an official GPS or video stream.

## Data trust levels

| Label | Meaning |
| --- | --- |
| Historical | Completed session data downloaded from a third-party source |
| Live | Recent information subject to provider delay, availability and authorization |
| Experimental | May be incomplete or interrupted; should not be used as an official timing source |
| Estimated | Derived values or interpolated positions; not directly published as official results |

## Security boundary

No official F1 video streams, DRM circumvention, account passwords or team radio audio assets are redistributed by this project. Authentication and secrets belong on the local backend only.

Next: [[Data Sources]] · [[2027 Calendar]] · [[Install and Run]]
