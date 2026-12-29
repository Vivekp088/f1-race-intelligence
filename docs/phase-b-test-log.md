# Offline archive test log | 29 December 2026

Branch `audit/phase-a-data-sources` · [Guide and commands](phase-b-local-pilot.md) · [Phase A review](archive-audit/phase-a-issue-resolution.md)

This run exercises the pilot changes in the same revision as this log. It supersedes the initial smoke run at `2ac8c3d`. Local Linux, Python 3.12.16, Streamlit 1.69.0, pandas 2.3.3, Node 24.24.0 and headless Chromium 158.0.8127.0. The supplied SQLite SHA-256 was unchanged before and after the checks.

```text
bb450299631d9afe7053ed7930373568d48fe7d0e3b8ef14d848cc66d18b4ebf
```

## Results

| Check | Result | Scope |
| --- | --- | --- |
| B1 | Passed | Read-only query and write rejection on a fixture. Missing path, invalid database, absent view, changed digest and duplicate key tests. Missing-file browser state displayed the setup message. |
| B2 | Passed | All 77 seasons and 1,172 selectors read via the adapter. 27,744 results. 357 results-only events and 815 timed events. Britain 1950 displayed 23 entries without pace controls. |
| B3 | Passed | 15/15 Imola pairs for laps 49–63. 5,299 ms gained and +0.725 in the result. One-sided and two-sided gaps, conflicts, nulls, trailing gaps, inverted inputs and the delta sign covered. |
| B4 | Passed | Bahrain 2025 returned 1,128 attributed times, 1,071 result laps and 57 timed laps for car 27 with result D and zero credited laps. Driver, rival and race selections use the current event. Austin 2023's timed disqualification and Qatar 2026's unlinked selection exercised. |
| B5 / T04 | Passed | A fresh server, fresh Chromium process and isolated storage for each run. Britain, Imola, Bahrain, then Britain again. A repeat after restart and two emulated touch widths gave identical files for each race. |
| Python regression suite | 55 passed | 19 pilot, 18 archive audit, 12 existing historical demo and 6 race insights tests with external data attached. |
| Minimum Streamlit | 19 passed | Pilot tests repeated on Streamlit 1.49.0. The environment's AnyIO pytest plugin emitted one pytest 10 deprecation warning. |
| Without external files | 32 passed, 5 skipped | Pilot and archive-audit tests only. All five snapshot-dependent tests ran with the external inputs in the combined suite. |
| Node archive tests | 10 passed | 93 saved events, archive links, replay, timing, grid and track metadata. |
| Compile and Ruff | Passed | Local Python modules and the pilot. Validation also passed with optimized Python, where assert statements are disabled. |

The sweep counted 892,621 raw rows, 890,370 clean rows, 890,188 attributed rows and 182 withheld identities. It found 85 repeated driver-result groups. Both disputed races matched their expected counts. See the [Phase A findings](archive-audit/phase-a-issue-resolution.md).

## Browser and download evidence

The [browser runner](../scripts/checks/archive_pilot.py) restricts the app to local socket connections and intercepts external browser requests. No app cache or provider credentials are required. It verifies the chart, race selection, result text, horizontal overflow, errors and JSON contents. Raw downloads remain private.

| Viewport | Input | Races checked | Downloads |
| --- | --- | ---: | ---: |
| 1180 × 980 | Desktop | 3 | 3 |
| 1180 × 980 after restart | Desktop | 3 | 3 |
| 390 × 844 | Touch emulation | 3 | 3 |
| 320 × 844 | Touch emulation | 3 | 3 |

Each of the last two complete runs passed all 12 downloads, including one run concurrent with the Python and Node checks. No external page requests, browser exceptions or HTTP errors were reported by these runs.

| Local snapshot | SHA-256 of downloaded JSON |
| --- | --- |
| Britain | `c2d868e673ce50bbaf97aa9095ec164a831dd64f82dea7e3855b9b670754496f` |
| Imola | `864ea8c33564caa699ce01c80e9d064f7766ecd7af917e6be0d9d3876abea555` |
| Bahrain | `928afcecf77ecb93f1772c675eaead91e269a9276882dc469552286ad99b18cf` |

## Failures found and corrected

- The original query exposed 2,083 rows for Brazil 1989 instead of 889 clean laps. It now uses the verified view and the conflict ledger. A range with no timed laps formerly returned zero gain. The count now covers the entire interval.
- The old validator printed a constant finishing gap and failed when started directly from the repository root. It now reads the classification, checks the complete car 27 lap sequence and supports both launch commands.
- One preliminary narrow-screen download was canceled. The save control now avoids rerunning the app, and the runner waits for the current race's control. All subsequent full browser runs passed. The exact cause of the initial cancellation was not isolated.

These are local tests of the branch. The browser visits three selected races. It does not visit every season in the UI. The full repository matrix, Docker, physical phones, Safari and Pages deployment are outside this run. The GitHub Python workflow runs on pull requests and pushes to main. This work creates neither.
