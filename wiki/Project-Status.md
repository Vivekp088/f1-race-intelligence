# Project Status

This page explains what the code can do and which parts still require validation. GitHub Actions results are authoritative for the checks that actually ran; passing tests do not prove a race feed is currently available.

## Implemented

- [[Race Studio]] covers 93 archived races with a timing tower, a lap heatmap and a local passport. It includes 24 Three.js circuit views and a points replay from 2016–26.

- Historical race exploration and approximate circuit replay
- FastF1 telemetry and strategy analysis
- Available OpenF1 lap, timing, race-control and weather endpoints
- Released radio clips when supplied by a provider
- Public 2027 calendar, Sprint hosts, FIA rulebook links and all-day .ics export
- [GitHub Pages project website](https://vivekp088.github.io/f1-race-intelligence/) and synchronized Wiki documentation
- macOS, Windows, Linux and headless Docker/VM setup

## Requires credentials or additional setup

- Real-time OpenF1 timing requires separate OpenF1 subscription access.
- Experimental F1 account timing may not be compatible with all providers or subscriptions.
- Original desktop replay requires its own GUI/runtime and is not embedded in a headless container.
- Optional local speech transcription requires external binaries, not bundled models.

## Verification

See [Actions](https://github.com/Vivekp088/f1-race-intelligence/actions) for current syntax, unit, UI smoke, Docker, and cross-platform checks.

**Limitations:** No run on GitHub Actions validates an active F1 TV entitlement, live race availability, or proprietary media licensing. Those require separate authorized end-to-end testing.

Read [[How It Works]] · [[Data Sources]] · [[Contribute]].
