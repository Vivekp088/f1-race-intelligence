# Offline race archive

[Run log](phase-b-test-log.md) · [Phase A follow-up](archive-audit/phase-a-issue-resolution.md) · [Source register](archive-audit/sources.md) · [Adapter](../services/local_archive.py)

The Streamlit pilot reads a local RaceData snapshot. It covers 77 seasons, 1,172 Grands Prix and 27,744 result entries. The separate [OpenF1 demo](historical-demo.md) continues to use its own provider. The pilot needs no credentials or live feed.

## Start the pilot

Use the project's Python environment from the repository root. Install the [development dependencies](../requirements/dev.txt) before disconnecting. Extract the reviewed data pack outside the checkout. Set the path to the folder that directly contains `SHA256SUMS.txt`.

```sh
export F1_AUDIT_PACK="/path/to/F1-Free-Data-Pack"
export F1_ARCHIVE_SQLITE="$F1_AUDIT_PACK/01-RaceData/Race-History.sqlite"
python -m streamlit run historical_archive_demo.py --server.address 127.0.0.1 --browser.gatherUsageStats false
```

PowerShell users can set the paths with the following commands, then run the same Streamlit command.

```powershell
$env:F1_AUDIT_PACK = 'D:\Data\F1-Free-Data-Pack'
$env:F1_ARCHIVE_SQLITE = Join-Path $env:F1_AUDIT_PACK '01-RaceData\Race-History.sqlite'
```

Open the loopback URL printed by Streamlit. The three buttons set the same season and race controls used for all other selections. Use **Classification** to inspect result rows. On timed events, select a driver and a rival, adjust the inclusive range, and open **Paired lap table** to inspect every delta. **Save local snapshot** downloads JSON for the current selection. It includes source information, classifications and any selected timing and comparison. Do not upload snapshots to Git or Pages.

## Three reference cases

| Example | What to look for |
| --- | --- |
| Britain 1950 | 23 result entries at Silverstone. No timing exists in this pack. The page explains why comparison and replay are unavailable. |
| Imola 2024 | Lando Norris against Max Verstappen. Laps 49 through 63 add up to 1,205,155 ms and 1,210,454 ms. Norris gains 5.299 seconds and finishes second, 0.725 seconds behind. The gap comes from the result field. |
| Bahrain 2025 | Car 27 has 57 recorded laps and zero result laps after disqualification. All drivers together have 1,128 recorded laps and 1,071 result laps. Select the winner to clear the disqualification message, then return to Britain. |

## How to interpret the numbers

- The app verifies the SHA-256 of the reviewed SQLite file before opening it read-only. A new pack needs its own review. Missing, changed or incompatible files produce a setup message. No remote fallback or database write is attempted.
- Every result has its own ID. Only a unique driver result in that race can receive a lap. Result laps are the sum across individual result rows, including shared drives. A recorded time can remain in a disqualified result. It cannot establish a classified finish.
- The `clean_laps` SQL view retains one copy of an exact repeat and excludes all versions of disputed keys. The pilot also separates unattributed rows. A lap can be missing on both sides. Missing, disputed and untimed laps remain visible, and the pilot withholds a total for an incomplete window.
- Gain equals rival milliseconds minus selected driver milliseconds, summed over the whole window. The comparison includes recorded stops, neutralizations and interruptions. Lap one includes the start. The chart gives a comparison of elapsed times only. There are no inferred GPS positions, replay, sector estimates or tyre corrections.
- Changing the race or either driver changes which controls and time window apply. The pilot constructs a new race view for every interaction. A download uses the rendered selection without another data query.

## Reproduce the checks

```sh
python -m scripts.phase_b_validate --all-races
python -m scripts.archive_audit.review "$F1_AUDIT_PACK"
python -m pytest -q tests/test_archive_audit.py tests/test_local_archive.py tests/test_historical_demo.py tests/test_race_insights.py
node --test tests/season_archive.js
```

The [optional browser check](../scripts/checks/archive_pilot.py) uses Python Playwright and Chromium. Install them before going offline. Run `python -m scripts.checks.archive_pilot` or add `--chromium /path/to/chromium` to use a local binary. It starts four fresh server and browser sessions, permits only loopback traffic for the app, checks each saved file in temporary browser storage and compares the hashes. It does not visit the public site.

Source of the local data is [TracingInsights/RaceData](https://github.com/TracingInsights/RaceData/tree/e3dc87c4862e1cfeb2fbfec758233484defd3bc3), CC BY-NC-SA 4.0. Keep the pack's original notice with the local data. See the [field register](../data/archive_audit/fields.csv) for publication decisions.
