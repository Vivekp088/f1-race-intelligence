# Changelog

Project updates are recorded here. Release tags will use [semantic versioning](https://semver.org/) where appropriate.

## Unreleased

- Start a Circuit 3D lap with a stationary camera. Select Orbit for the rotating view. Refined map contrast, framing and label placement.
- Read estimated longitudinal G and the recorded tire stint in Replay and Circuit 3D where coverage permits.
- Moved globe controls below the map. Aligned page widths, workspace spacing, phone tabs, footers and theme accents. Switched public tire labels to US English with existing links preserved.

- Compare five seasons in the car viewer. Added four independent 3D studies, a wind tunnel, eleven illustrated system guides and a working shortcut to isolate the selected system.
- Added engineering articles on testing allowances, regulatory changes, sensor data and pit decisions. Try the one-lap undercut calculator.
- Fixed the clipped Studio menu on phones. Added destination labels and route transitions to the season maps and removed the terrain estimate.


- Follow Verstappen and Norris through all 53 laps of the 2025 Japanese Grand Prix. Open any lap in Replay with both drivers selected.
- Read dry and wet sidewall colours, compare recorded stints and explore the dimensions of 2026 slick tyres.
- Inspect a licensed reconstruction of the 2025 McLaren MCL39 in the car atlas. The internal systems remain illustrative.
- Improve spacing across the learning pages and light-theme contrast in the race tools.

- Reserve space for privacy choices before the dashboard header appears. Replay links stay below the opening view as timing files load.

- Telemetry Replay and Circuit 3D now share speed, gear, throttle, brake and sector instruments. Suzuka 2025 lap 24 adds two offline traces, including DRS and RPM. [Reading the instruments](season-browser.md#reading-the-driver-instruments)

- The car atlas has its own page with one active display and a 2026 tyre compound guide. Older assembly links redirect with their query and component.
- Driver DNA compares two drivers over either a race or a season, with a shared chart, exact values and links back to each race.
- Updated navigation, calendar contrast, wide reading layouts and the homepage circuit preview. The preview identifies the source lap separately from the upcoming weekend.

### Navigation and resources

- Put season information, race analysis, exploration, engineering, learning and documentation in a shared directory. Preserve old tutorial bookmarks and reserve consent space before first paint. See [review evidence](experience/README.md).

### Added
- Grouped city-based time-zone dropdown with 30 major world cities, including US, Indian and Australian cities.
- Official 2027 qualifying and Sprint start times, a next-race countdown, and individual timed `.ics` calendar reminders.
- Public GitHub Pages homepage with interactive 2027 calendar and responsive layout.
- Published, automatically synchronized GitHub Wiki.
- Official 2027 race-weekend and Sprint reference data, FIA reference links, and calendar export.
- Setup workflows for Windows, Intel macOS, Linux, and Docker-based VMs.
- Cross-platform CI, website tests, calendar checks, and official-source review automation.
- Dashboard navigation groups, architecture diagrams, and contributor documentation.

### Improved
- Grouped cross-platform setup scripts under `scripts/setup/` and moved community policies to `.github/`.
- Moved changelog and third-party notices under `docs/`, with updated links and setup instructions.
- Clearer dashboard navigation, installation guides, and source labels.
- Separation of application, static website, Wiki, and verified reference data.
- Source packaging excludes local environments, caches, secrets, and unlicensed development assets.

## 0.1.0 — Initial codebase

- Streamlit views for timing, replay, telemetry, tyre strategy, weather, radio, and driver analysis.
- FastF1 and OpenF1 historical data integrations.
- Optional experimental F1 account timing, local replay bridge, and offline transcription.

Availability of live and third-party features depends on their respective data providers and authorized access.
