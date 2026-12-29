# Phase B — Offline historical archive pilot

This branch adds a read-only SQLite adapter and a small Streamlit pilot. It is
deliberately separate from the existing OpenF1 historical demo: Phase B proves
that a complete local archive can drive the race selector and analysis views
without making a request to OpenF1, FastF1, or any other network service.

## Run it

The archive is not committed to GitHub. Set its path before launching:

```bash
export F1_ARCHIVE_SQLITE=/path/to/Race-History.sqlite
streamlit run historical_archive_demo.py
```

If the path is missing, the app stops with an actionable error rather than
falling back to a network source. The adapter uses SQLite `mode=ro` and
`immutable=1`, enables `PRAGMA query_only`, validates the required tables, and
never creates or updates tables.

## Phase B behavior

- **B1:** `services/local_archive.py` opens one local archive and exposes seasons,
  races, coverage, classifications, and timed laps.
- **B2:** the pilot exposes the complete local season list and a single
  season/race selector. Coverage counts and the source label are visible beside
  the selection. A race with no lap table (for example Britain 1950) still
  returns its classification rows and reports zero timed laps.
- **B3:** `compare_laps()` aligns on lap number and retains a missing row on
  either side. `segment_summary()` sums only a contiguous, fully comparable
  segment and reports missing laps instead of interpolating. In the supplied
  archive, Norris gains 5.299 seconds over Verstappen on Imola laps 49–63,
  while the official classification remains a 0.725-second deficit.
- **B4:** official classification and pace/timed-lap data are separate objects.
  A disqualified driver can retain timed laps while the final status remains
  `Disqualified`. Changing the selected race/driver constructs a fresh view.
- **B5:** the app is offline by construction. Restarting it reopens the same
  file; nothing is saved back to the archive.

## Validation and evidence

```bash
pytest -q tests/test_local_archive.py
F1_ARCHIVE_SQLITE=/path/to/Race-History.sqlite python scripts/phase_b_validate.py
```

The validation script prints JSON for the 77-season count, Britain 1950,
Imola 2024, and Bahrain 2025. On the Phase A archive, Bahrain 2025 retains
1,128 timed lap rows and 1,071 result laps while preserving the disqualification
in the classification table.

The Phase A archive does not contain a clean-laps table; its canonical timed
lap table is `lap_times`, with `coverage.clean_laps` retained as the audit
field. The adapter reflects that schema instead of inventing a second copy.

## Scope and limitations

This is the local-data pilot, not a release of the engineering labs. It does
not add raw data, enable any experiment, or change the production site. The
segment definition is explicit (inclusive laps 49–63, sum of timed
milliseconds) and can be reproduced by the validation script.
