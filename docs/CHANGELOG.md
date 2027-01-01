# Changelog

## December 30, 2026

- Test your reaction off the grid in **Lights out** or brake on the pit mark in **Box, box**. Open **Learn → Mini games** to play with a keyboard or touch screen.
- Switch between the circuit, McLaren cutaway, V6 and showroom on the homepage. Pause the slideshow at any time. Reduced motion starts it paused.
- Switch between Calendar, Standings, Drivers and Teams from the Season bar. Driver and team profiles keep the selected year.
- Find resources by icon in the footer and on the Learn page. Engineering Labs keeps its existing release schedule.

## Website refresh

- Explore the McLaren in one workspace with Anatomy, Blueprint and Wind tunnel views. The cockpit guide uses a published wheel from a different season and identifies it explicitly.
- Compare the fastest recorded race sectors per venue and open the contributing lap where available. The three sectors can belong to different drivers.
- Follow FIA inspections and cost-cap penalties separately from design history and engineering responses.
- Engineering Labs opens with a preview. Only individually approved experiments enter the [release calendar](labs/rollout.md).


Project updates are recorded here. Release tags will use [semantic versioning](https://semver.org/) where appropriate.

## Unreleased

- Explore eleven illustrated assemblies, revised wheel and cockpit details on both licensed cars, and 21 camera and sensor locations in the Garage. The compound selector now lives in Tires.
- Run an airflow demonstration with yaw, a moving belt, selectable flow regions, a pressure rake and reference pressure comparison. Follow real FIA decisions alongside the 2026 inspection procedure.
- Follow a synchronized elevation profile in Circuit 3D. Align an optional local accelerometer recording in single-lap telemetry.

- Open Workspace, Telemetry and Replay from the same tool row. Change display units while paused and compare estimated longitudinal G across five drivers.
- Use the Garage to inspect the cockpit, control airflow, compare design eras and follow an FIA inspection.
- Follow illustrated practice and pit wall guides from test runs through race strategy. Find the historical demos in Resources.
- Align the site across viewport sizes and repair the expanded traces panel, light controls and workspace links.

- Learn uses the available screen width. On large screens the diagram and race evidence sit beside the explanation. Narrow screens read in one column.
- Compare tire age and compound across 20 drivers in the [Bahrain tire lab](learning.md#checking-the-bahrain-tire-study). Explore eight tire milestones, 26 regulation changes and eight illustrated stories.
- Inspect eleven systems in the annotated car tour. Expand the viewer, follow the callouts, isolate the power unit and inspect the new cooling, recovery and transmission details.

- Compare two of 77 seasons by win rate and browse the photographs, drivers and results behind each selection. [Method and image credits](atlas.md#cars-through-the-years).
- Inspect the 2023 Aston Martin AMR23 in 18 exterior groups and explore the eleven systems. The 2025 McLaren retains more of the source mesh. Both use simplified paint and illustrative internals.
- Added an Asphalt view in Circuit 3D. The track surface, edge markings and data bands follow the same reference line. A new car marker, pit lane surface and building shadows help show direction and depth.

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

- Put season information, race analysis, exploration, engineering, learning and documentation in a shared directory. Preserve old tutorial bookmarks and reserve consent space before first paint. See [review evidence](review/archive/experience/README.md).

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
