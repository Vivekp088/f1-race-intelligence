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

## Public website: from source to browser

This is the other half of the project. The public site is a static publication, not an externally exposed Streamlit server or a live F1 team feed.

```mermaid
flowchart TB
  subgraph upstream["Upstream sources"]
    OF["OpenF1: session IDs, laps, stints, samples"]
    DB["F1DB: results and constructor records"]
    RULES["FIA / F1 / Pirelli: reviewed references"]
    ART["Licensed circuit and car assets"]
  end
  subgraph inputs["Versioned inputs"]
    CSV["site/assets/results.csv"]
    SNAP["catalogue.js + snapshots.js + compressed lap shards"]
    K["knowledge_data/ + articles.json"]
    CAL["data/ calendar and reference files"]
  end
  OF --> SNAP
  DB --> CSV
  DB --> K
  RULES --> K
  RULES --> CAL
  ART --> BUILD
  CSV --> BUILD
  SNAP --> VERIFY["history_inputs.py: checksums, keys, schemas"]
  VERIFY --> BUILD["build_site.py + reference.py"]
  K --> BUILD
  CAL --> BUILD
  BUILD --> CHECK["Private loopback build: route, browser, performance tests"]
  CHECK -->|Approved main release| PAGES["GitHub Pages: static HTML, CSS, JS, assets"]
  PAGES --> UI["Browser: race replay / learning / Garage"]
  OF -. "Selected historical API requests; provider availability varies" .-> UI
  UI --> STATS["Resources: counts from bundled records; no visitor metrics"]
  PAGES -. "No provider credentials or unreleased lab content" .-> BOUNDARY["Public boundary"]
```

| Input | Actual consumer | Important limitation |
|---|---|---|
| `site/assets/results.csv` | Results downloads, Resources counts | Bundled rows, not every F1 race since 1950 |
| `site/assets/catalogue.js`, `snapshots.js`, compressed lap shards | Historical race selection and replay; validated by `scripts/history_inputs.py` | Replay can interpolate between samples; it is not exact GPS |
| `scripts/knowledge_data/constructors.json` | Constructor history and team-season record counts | Records reflect the archived constructor identity, not a modern team's entire lineage |
| `site/learn/articles.json`, `scripts/knowledge_data/*.psv` | F1 Explained, Tech Files and their glossary | Public evidence and illustrative engineering assumptions are differentiated |
| `data/calendar_2027.json` | Calendar and timezone validation | Schedule may change; organizer is authoritative |

The Resources numbers are derived on each build from those inputs. They are not traffic, engagement, or visitor counts. No extra API request or analytics event is needed to open the section.

For maintainers: the Sources and Credits page records provider attribution and asset licenses. The [third-party notice](legal/THIRD_PARTY_NOTICES.md) and source-specific lesson references are the detailed record. If a provider is unavailable, keep the missing-data state visible rather than inventing a reading. A graph with a gap is still a graph; guessing the missing numbers is not data engineering.
