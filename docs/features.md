# Dashboard features

The Streamlit dashboard groups pages by task. Data and session availability vary by provider.

## Start here

| Page | What it does | Main source |
| --- | --- | --- |
| **Race Center** | Combines timing, tyres, and available radio for a selected session | OpenF1 |
| **2027 Calendar & FIA Rules** | Shows race weekends, Sprint events, and official reference links | Reviewed calendar data |
| **Race Overview** | Summarizes session results and conditions | FastF1 |
| **How It Works** | Explains pages, providers, and data limitations | Built-in guide |

## Watch & follow

| Page | What it does | Main source |
| --- | --- | --- |
| **Watch & Replay** | Opens the official video player and browses previous races | External viewing links |
| **Live Timing** | Displays available timing, positions, and gaps | OpenF1 |
| **Team Radio** | Plays selected released clips; supports optional local transcripts | OpenF1 |
| **Flags & Weather** | Displays race-control messages and conditions | OpenF1 |

## Analyze a race

| Page | What it does | Main source |
| --- | --- | --- |
| **Race Replay** | Visualizes sampled historical driver positions | FastF1 |
| **Telemetry** | Compares speed, throttle, braking, and lap data | FastF1 |
| **Tyre Strategy** | Reviews compounds, stints, and lap-time trends | FastF1 |
| **Driver & Team Trends** | Compares performance across a selected session | FastF1 |

## Advanced tools

| Page | What it does |
| --- | --- |
| **F1 Account Timing · Experimental** | Uses an optional, authorized F1 timing connection with provider-dependent access |
| **Desktop Connection** | Reads telemetry from a separately running local replay application |

## v0.3 preview (draft)

- Historical explorer: clean-lap pace, median sectors, published stint trends, and source-labelled event timeline.
- Main dashboard: bookmarked FastF1 race selection, in-session recents, lap-time formatting, and CSV/interactive chart export.
- Season Guide: selected circuit venue, official recorded start time, Sprint marker and link to the circuit artwork.

See [v0.3 analysis, data-quality rules and limitations](v0.3-race-insights.md).

## Reading the charts

- **Tyres:** Soft (red), medium (yellow), hard (white), intermediate (green), wet (blue).
- **Sectors:** Check each chart legend; colors may represent comparisons rather than the official fastest-sector status.
- **Driver and team colors:** Visual labels, not a performance ranking.
- **Historical / Live / Experimental:** Indicates when and how the data is available. Missing records remain unavailable rather than estimated without a label.

For installation, visit [Get started](getting-started.md). For details on source accuracy and authorization, visit [Data flow](data-flow.md) and [FAQ](faq.md).

Historical replay refreshes on its own during playback. While paused, you can
seek or change drivers with the controls. When a feed is incomplete, timing,
weather and strategy views continue displaying the records they can use. The
telemetry chart displays individual traces even when the drivers' distance
ranges do not support a comparison.

## v0.5 Race Workspace preview

The static site build provides a browser workspace at `/app/` with the same
OpenF1 historical catalogue and comparison tools as the original demo.
Visitors can browse seasons from 2023, load driver identities and lap timing,
and request optional race-control, pit and stint records from the workspace.
Event links jump to an available numbered lap, and shared links restore the
race, pair of drivers and lap. The original `/demo/` route still works.

The initial workspace uses OpenF1 as the browser data source. It does not
prepublish race datasets or guarantee media and detailed telemetry coverage.
The local Python dashboard remains available for FastF1 and local analysis.
