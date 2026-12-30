# Roadmap

F1 Race Intelligence is actively developed. This roadmap lists priorities, not promised release dates.

## Foundation

- [x] Modular Streamlit dashboard, services, and reusable components
- [x] FastF1 historical telemetry and race replay
- [x] OpenF1 timing, flags, weather, and released radio access
- [x] Optional local desktop replay and radio transcription
- [x] Cross-platform setup for Windows, macOS, Linux, and Docker/VMs
- [x] Open-source documentation, GitHub Wiki, and contribution workflow
- [x] Public GitHub Pages website and architecture diagrams
- [x] Reviewed 2027 calendar, Sprint dates, FIA references, and iCalendar export
- [x] Automated CI and weekly review of official calendar and regulation references

## v0.2 — Historical Race Explorer

- [x] Standalone read-only Streamlit app for completed OpenF1 races
- [x] Consistent session, driver, lap, stint, and race-control model
- [x] Head-to-head comparison with defined per-lap pace deltas
- [x] GitHub Pages historical demo using OpenF1's free historical API
- [x] Offline tests for normalization, error handling, and comparisons
- [ ] Deploy standalone Streamlit app to Community Cloud; publish its verified URL
- [ ] Add permitted race fixtures for full end-to-end provider regression testing

## v0.3 — Race insights (released)

- [x] Explainable historical clean-lap pace and median sector summaries
- [x] Published stint trends and source-labelled race-control timeline
- [x] FastF1 chart/CSV exports, selection bookmarks and circuit information cards
- [ ] Full session identity synchronization between FastF1 and OpenF1 pages
- [ ] Persistent browser-local favorites beyond URL bookmarks
- [ ] Full mobile and screen-reader manual audit
- [x] Reviewed, tested and released on main

See [v0.3 implementation and limitations](v0.3-race-insights.md).

## v0.4 — Connected race website (released)

- [x] Race Weekend Control Center using the existing reviewed 2027 calendar and 30-city time conversion
- [x] Circuit Passport with shareable links to all 24 existing circuit SVG layouts and published session starts
- [x] Searchable historical Grand Prix directory (2023 onward), with unique OpenF1 meeting-key selections
- [x] Offline build, race-selection and browser interaction tests
- [x] Automated multi-browser and mobile/desktop staging checks for the current site release
- [ ] Continue physical-device and screen-reader verification; review live OpenF1 availability
- [x] Connected website published on main

See [v0.4 website details and validation](v0.4-website.md).

## Next priorities

- [ ] Broader end-to-end UI tests against reproducible historical race fixtures
- [ ] Accessibility audit, including screen readers and keyboard controls
- [ ] More consistent replay interpolation and timestamp handling
- [ ] Improved stale-data indicators and connection recovery
- [ ] Continue incremental replay and mobile refinements based on feedback

## Deeper race analysis

- [ ] Corner-by-corner speed comparisons aligned by lap distance
- [ ] Tyre strategies with pit-loss estimates and uncertainty ranges
- [ ] Fuel- and traffic-aware race pace estimates
- [ ] Side-by-side comparisons of two race weekends
- [ ] Shareable chart settings without requiring user accounts

## Data and maintenance

- [ ] Add verified session start times only when reliable sources are available
- [ ] Expand documented provider API compatibility checks
- [ ] Improve reproducible examples using publicly distributable data
- [ ] Publish versioned releases with clear change notes

Contributions are welcome. See [open issues](https://github.com/Vivekp088/f1-race-intelligence/issues) and the [contribution guide](../.github/CONTRIBUTING.md).
