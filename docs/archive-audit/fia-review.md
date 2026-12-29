# Independent timing review · 29 December 2026

**All 17 later-lap differences agree with the archive when compared to the FIA Race Lap Analysis reports.** A separate check of 179 later laps supports a car-number hypothesis for three races. The raw audit retains all original values and all 182 missing identity links.

[Reference results](README.md) · [Source 17](sources.md) · [Reconciliation logic](../../scripts/archive_audit/timing.py)

## The 17 unequal durations after lap one

Use `reason=later` in the private `timing-review.csv`. Locate the car heading and lap in the linked FIA report. Convert the printed minutes, seconds and thousandths into integer milliseconds. Compare the result to both supplied durations. Check the report's event, version and driver heading before comparing laps. The official event file's round number can differ from the archive's round, as it does at Monza.

| Race and FIA report | Lap | Car numbers and PDF pages | Archive matches |
|---|---:|---|---:|
| [Monza 2023 · v01](https://www.fia.com/sites/default/files/2023_15_ita_f1_r0_timing_racelapanalysis_v01.pdf) | 50 | 2 (p. 1), 10 (p. 2), 18 (p. 3), 24 (p. 4), 40 (p. 5), 77 and 81 (p. 7) | 7 / 7 |
| [Suzuka 2024 · v02](https://www.fia.com/sites/default/files/2024_04_jpn_f1_r0_timing_racelapanalysis_v02.pdf#page=4) | 2 | 22 (p. 4) | 1 / 1 |
| [Zandvoort 2026 · v01](https://api.fia.com/sites/default/files/2026_12_ned_f1_r0_timing_racelapanalysis_v01.pdf#page=5) | 3 | 41 (p. 5) | 1 / 1 |
| [Lusail 2026 · v01](https://api.fia.com/sites/default/files/2026_22_qat_f1_r0_timing_racelapanalysis_v01.pdf) | 21 | 5 (p. 1), 6 (p. 2), 16 (p. 3), 27 (p. 4), 30 and 43 (p. 5), 44 (p. 6), 87 (p. 8) | 8 / 8 |

The results support the archive's interpretation of these specific laps. A display change would still require a decision about which timing convention to show, provenance, a reversible correction and replay regression tests. No such change is included.

## Why 182 rows still lack an identity

Across the following three races, the historical lap table uses driver ID 850 without a matching result. There is a different driver ID for car 51 in the results, and the site's car 51 has a matching set of lap numbers. Compare those sets in isolation. Do not join them in the importer.

| FIA report, car 51 on page 6 | Unlinked laps | Lap numbers compared | Archive, site and report agree |
|---|---:|---|---:|
| [São Paulo 2026 · v01](https://api.fia.com/sites/default/files/2026_20_bra_f1_r0_timing_racelapanalysis_v01.pdf#page=6) | 69 | 2–69 | 68 / 68 |
| [Lusail 2026 · v01](https://api.fia.com/sites/default/files/2026_22_qat_f1_r0_timing_racelapanalysis_v01.pdf#page=6) | 56 | 2–56 | 55 / 55 |
| [Abu Dhabi 2026 · v01](https://www.fia.com/sites/default/files/2026_23_uae_f1_r0_timing_racelapanalysis_v01.pdf#page=6) | 57 | 2–57 | 56 / 56 |

The three opening laps differ between the site and archive. The first-lap column in these FIA sheets gives a wall-clock time. It cannot directly settle an elapsed-duration discrepancy. The 179 later laps agree to the millisecond. Timing similarity cannot authorize assigning a driver's identity. Keep both groups of rows in the original site-only and pack-only totals until an upstream correction or a separately reviewed, event-specific crosswalk is available.

The [full integration test](../../tests/test_archive_audit.py) checks the local 182-key comparison and preserves the three opening differences. The six external PDF checks are a dated observation, separate from the offline test suite. This review includes no copies of the FIA documents or imported timing tables. Recheck any superseding report before acting.
