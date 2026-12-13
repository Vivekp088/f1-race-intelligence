# Roadmap

This roadmap describes directions, **not promises or delivery dates**. Open an issue before a large feature to discuss scope and provider limitations.

## Foundation

- [x] Modular Python services and Streamlit views
- [x] FastF1 historical session analysis
- [x] OpenF1 historical timing, flags, weather and released radio access
- [x] Browser replay controls and optional desktop bridge
- [x] Optional offline radio transcripts
- [x] Navigation map, architecture diagrams and contribution guide
- [ ] Consistent accessibility audit for screen readers, colors and keyboard use
- [ ] Full end-to-end tests against versioned public historical fixtures

## Better racing analysis

- [ ] More stable track interpolation across missing samples
- [ ] Corner-by-corner speed analysis with lap-distance synchronization
- [ ] Fuel/traffic-aware race pace estimates with uncertainty ranges
- [ ] Tyre-stint comparisons with pit loss and track-position impacts
- [ ] Public session history examples with reproducible input datasets

## Better product experience

- [ ] Compare two Grand Prix weekends side by side
- [ ] Save shareable chart configurations without personal accounts
- [ ] Mobile timing tower and replay ergonomics
- [ ] Accessible keyboard replay controls
- [ ] Streamlit performance measurements and documentation

## Optional connected features

- [ ] Improved live provider reconnection and stale-data indicators
- [ ] Release notes for provider API changes
- [ ] Improve local desktop bridge compatibility across upstream releases
- [ ] Confirm additional live feed capabilities only through permitted, authorized access

## Suggested first contributions

- Make loading/error text shorter and more helpful.
- Add tests for missing session data and unusual tyre compounds.
- Improve alternative text for charts and diagrams.
- Document a completed race with public, non-sensitive sample data.

## 2027 references and community Wiki

- [x] Official 2027 weekend calendar with 24 Grands Prix and 10 Sprint hosts
- [x] Calendar download, visual timeline and FIA regulation links in the dashboard
- [x] Version-controlled Wiki pages and safe Git publishing helper
- [x] Weekly advisory check for changes to public Formula 1/FIA source pages
- [ ] Activate the GitHub Wiki's first Home page and publish prepared Wiki content
- [ ] Add verified start times as a separate data layer only when sourced and maintained
