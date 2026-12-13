# Data journey

Think of the platform as four paths that meet at one dashboard. Every path has a different purpose and different access requirements.

## Four paths through the system

```mermaid
flowchart LR
  subgraph HIST[Past sessions]
    F[FastF1] --> FC[Session cache] --> HA[Telemetry / strategy]
  end
  subgraph OPEN[OpenF1]
    O[OpenF1 REST] --> OC[Timed API cache] --> OA[Radio / weather / timing]
  end
  subgraph ACTIVE[Current authorized session]
    L[F1 timing client] --> S[Session state] --> LA[Experimental pit wall]
  end
  subgraph DESK[Local desktop]
    R[Race Replay] --> T[Local TCP bridge]
  end
  HA --> UI[Streamlit dashboard]
  OA --> UI
  LA --> UI
  T --> UI
```

### 1. Historical analysis — FastF1

Select season → Grand Prix → session. The app downloads results and telemetry, caches them locally, transforms samples, and renders replay or comparison charts. This is the recommended first-run workflow.

### 2. Published timing and radio — OpenF1

Select an OpenF1 event/session. Requests return lap timing, intervals, race-control notices, weather and available radio references. Historical data is usually accessible without signing in. Provider clips are not guaranteed for every event.

### 3. Current session — optional authorized feeds

OpenF1 real-time requests require separate OpenF1 API authorization. The experimental direct F1 account client is a different connection with different entitlements. Neither path grants permission to extract or rebroadcast video.

### 4. Local desktop connection

The desktop replay runs separately. Its optional local telemetry server streams data to `services/bridge.py`. The Streamlit web app remains independent of the desktop window.

## Data lifecycle

```mermaid
sequenceDiagram
    participant User
    participant UI as Streamlit
    participant Service as Data service
    participant Provider as F1 data provider
    participant Cache as Local cache
    User->>UI: Select race or driver
    UI->>Service: Request available data
    Service->>Cache: Check previous results
    alt Cache hit
      Cache-->>Service: Cached records
    else Cache miss
      Service->>Provider: Authorized, bounded request
      Provider-->>Service: Data or error
      Service->>Cache: Store allowed data
    end
    Service-->>UI: Normalized data + availability
    UI-->>User: Chart, replay or informative empty state
```

## Accuracy, availability and freshness

| Data | Timing | Typical limitation |
| --- | --- | --- |
| FastF1 telemetry | Recorded session samples | Coverage differs by season and session |
| OpenF1 published data | Provider-supplied timestamps | Some data missing or delayed |
| Live OpenF1 | Polled at a configured interval | API entitlement; not broadcast synchronization |
| Experimental F1 timing | Current session stream | Account verification and topic availability |
| Radio transcripts | Relative to a released clip | Local speech recognition can mishear words |
| Browser position map | Sampled reference points | Not calibrated GPS; pit lane and starts may differ |

See [Security](../.github/SECURITY.md) for credential handling and [FAQ](faq.md) for subscription questions.
