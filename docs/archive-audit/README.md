# Phase A · Historical archive audit

**29 December 2026 · Reference tests T01–T03 passed. Release review remains open.**

The seven frozen inputs reproduce the expected history and all 93 saved races. This work adds a read-only diagnostic tool and evidence. It changes no site data, displayed timing, calendar, deployment workflow or provider credentials.

[Source register](sources.md) · [FIA checks](fia-review.md) · [Field decisions](../../data/archive_audit/fields.csv) · [Snapshot and notices](../../data/archive_audit/snapshot.json) · [Measured totals](summary.json) · [Audit code](../../scripts/archive_audit) · [Tests](../../tests/test_archive_audit.py)

| Plan item | Evidence | Result |
|---|---|---|
| A1 · Freeze inputs | Seven repository commits and trees, source dates, notices, pack and site hashes | 328 of 328 originals matched their pinned GitHub blobs. All 1,536 pack files verified. |
| A2 · Classify fields | 542 field decisions in 61 logical schemas | Only eight provenance fields are eligible for new public output. No new race data is cleared. |
| A3 · Test IDs and counts | T01, two read-only databases and 1,172 compressed event files | 27,744 results, 815 timed events, 890,370 retained laps. All 544 disputed rows preserved separately. |
| A4 · Compare saved sessions | T02 and T03, 19 timing shards and a separate opening supplement | 93 distinct event matches. Every unequal, absent or null comparison has its own private review row. |

The baseline is [92988e36d7](https://github.com/Vivekp088/f1-race-intelligence/commit/92988e36d77283857a37f83528afd0078f19dce6). The last successful Pages deployment verified for this snapshot was [run 52473760315](https://github.com/Vivekp088/f1-race-intelligence/actions/runs/52473760315) on 29 December. It predates this audit. No release is implied by a successful reference test.

## A1 and A2 · Provenance and permission

At intake, the original paths and Git object IDs were checked against the seven repository trees. The offline runner verifies the ZIP digest before extraction, the pinned manifest plus its 1,535 members, the original inventory, Git blob IDs, notices and 25 site file digests. The ZIP and the unpacked copy produced byte-identical reports. This proves consistency with the snapshot. It cannot establish the accuracy of every upstream claim.

Of 49 entries in the [register](sources.md), only seven supply frozen data. Three other services returned sample JSON, 37 were assessed through documentation or reference pages, and two Kaggle pages exposed titles only. For one of those 37, we also checked 196 selected durations against six official FIA reports. These 42 resources remain outside the importer. They need purpose-specific tests and a rights check before use. Related mirrors can share data lineage.

| Decision | Fields | Rule for this work |
|---|---:|---|
| Public | 8 | Source ID, repository, commit, tree, license, notice, snapshot and SHA-256 for attribution and reproducibility. |
| Local | 395 | Retain for offline comparison. Keep RaceData and TUM timing separate, with their respective noncommercial share-alike notices. Keep raw site rows and crosswalks local. |
| Hold | 139 | Await source, attribution, mapping or schedule review. Never treat a positive structural test as publication approval. |

The register groups equivalent CSV, SQLite and compressed JSON columns under their logical source. Transport metadata, site arrays and derived joins have their own entries. Missing decisions, unknown fields and attempts to mark a race field public stop the audit. This policy governs additions. See the [existing site attribution](../season-browser.md) for the original catalogue, OpenF1 snapshots and saved supplements.

Technical review completed on 29 December. Project owner Vivek Patel retains the publication decision. No provider terms were changed.

## A3 · Rebuild history

The checker compares every cell of 17 RaceData and seven TUM CSV tables with their SQLite counterparts, normalizing numeric spelling and defined null markers. Both databases pass SQLite integrity checks. All eight exported tables in each event bundle match the corresponding historical records. For 357 events no lap data exists in this file set. Keep their results available and show timing as unavailable.

For each race, group laps by driver ID and lap number. Keep one copy when position, clock text and milliseconds all agree. If any of those values conflict, retain every variant in the review file and exclude the entire key from analysis.

| Raw laps | Identical extras | Rows held | Disputed keys | Retained |
|---:|---:|---:|---:|---:|
| 892,621 | 1,707 | 544 | 272 | 890,370 |

All disputed keys occur in the 1988 and 1989 Brazilian races. Preserve 85 historical driver–race groups with multiple result entries. Use the result identifier when distinguishing these rows. Two Miami 2026 sprint status IDs are blank and stay unknown. The pack's separate `lap-review.csv` flags 219 driver–race records across 81 events. A result lap count can differ from recorded timing, as with the disqualification in Bahrain 2025. Do not trim recorded laps to make result counts agree.

## A4 · Raw timing across 93 races

Match unique session and race IDs, verify season, round and dates, then join on car number within the race and lap number. The 2024 Las Vegas records show 23 November in the archive and 24 November in the site catalogue. Both dates are retained. Reject duplicate car assignments. Without a result for that race, keep the driver ID unresolved. Never infer identity from an adjacent race.

The raw site has 104,280 lap rows, including 358 missing durations, and 5,422 stints. The matching archive subset has 104,434 lap rows. Compare integer milliseconds before applying any opening patches or display rules.

| Year | Races | Shared | Shared null | Equal | Lap 1 differs | Later differs | Site only | Pack only |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 2023 | 22 | 24,379 | 18 | 23,942 | 412 | 7 | 100 | 7 |
| 2024 | 24 | 26,574 | 31 | 26,107 | 435 | 1 | 55 | 0 |
| 2025 | 24 | 26,211 | 0 | 25,746 | 465 | 0 | 54 | 446 |
| 2026 | 23 | 26,627 | 2 | 26,127 | 489 | 9 | 280 | 190 |
| **Total** | **93** | **103,791** | **51** | **101,922** | **1,801** | **17** | **489** | **643** |

Of 103,740 numeric pairs, **98.25% agree exactly**. The 3,001 private inspection rows comprise 1,818 unequal durations, 51 shared nulls and 1,132 keys present on only one side. Each record preserves the available provider values. Missing data is never converted to zero.

### Exceptions that need decisions

| Finding | Disposition |
|---|---|
| 1,801 first-lap differences | Keep the raw timing. Investigate differences in start and timing definitions before comparing pace. |
| 17 later-lap differences | All 17 archive durations match the [FIA reports](fia-review.md). This supports individual review of the saved values. Displayed timing remains unchanged. |
| 643 pack-only keys | 446 are covered by the Miami 2025 supplement. Driver ID 850 has 182 laps without a corresponding race result in Brazil (69), Qatar (56) and Abu Dhabi (57) in 2026. The [car 51 comparison](fia-review.md) leaves those 182 identities open. Review the other 15 keys individually. |
| 489 site-only keys | Preserve site values separately. No automatic backfill, deletion or driver reassignment. |
| 527 existing supplement rows | Suzuka and Monaco 2024 plus Miami 2025. All match archive milliseconds. They would add 446 keys, fill 16 nulls, revise 38 values and leave 27 equal. This checks the supplement in isolation. Replay and display filtering require separate tests. |

## Secondary datasets

| Source | Observed | How to use the result |
|---|---|---|
| TUM timing | 121 races and 45 driver mappings. All 2,479 starters link to results and have a lap-zero record. 131,527 timed laps remain. | Exclude lap zero from pace. One foreign key names `race` instead of `races`. All 136 flagged `fcyphases.race_id` values resolve to `races.id`. Keep the database read-only and the warning visible. |
| F1DB | Re-expanding 77 YAML files reproduces 1,925 equipment groups and 3,887 driver associations, including 193 test entries. | Treat season options as candidates. Verify individual race assignments separately. |
| Circuit layouts | 160 outlines. The link table supplies a year-compatible diagram for 1,169 races. | Hold Shanghai 2024 and 2025 and Sepang 2026. Verify variants before use, especially the two 2020 Bahrain configurations. |
| Geographic lines | 40 closed lines with valid coordinate ranges. The pack flags metadata offsets of 12,696 m at Jeddah and 7,025 m at Las Vegas. | Inspect map framing against each line's bounding box. Its midpoint is unsuitable as a start line. |
| TUM tracks | 25 paired centreline and modelled-line files with finite values and positive combined widths. 21 candidate venue matches. | Confirm the layout, year and attribution separately. A calculated line cannot establish a driver's path. |
| Sports Times | 220 weekends and 1,098 UTC starts. A unique date candidate within one day disagrees on round number 33 times, including two in 2018, 19 in 2023 and 12 in 2024. | Australia and China share round 3 in the 2024 source. Keep date matches diagnostic only. Of the 2027 times, 58 agree with the saved calendar and 62 additional starts await independent verification. |

## Reproduce the review

From the repository root, use Python 3.11 or later and Node 22 or later. Keep the research pack and the new output directory outside the checkout. The basic run needs only the Python standard library. For the additional YAML comparison used here, install PyYAML in the project's virtual environment.

```sh
PACK="$HOME/Downloads/F1-Free-Data-Pack.zip"
OUT="$HOME/F1-reviews/2026-12-29"
python -m scripts.archive_audit "$PACK" --out "$OUT" --check-yaml
F1_AUDIT_PACK="$PACK" python -m unittest discover -s tests -p test_archive_audit.py -v
node --test tests/season_archive.js
```

A directory containing `SHA256SUMS.txt` also works as `PACK`. Choose a fresh output directory on every run. Omit `--check-yaml` for the standard-library path. In that mode the summary omits `yaml_expansion`. The full snapshot test skips when `F1_AUDIT_PACK` is unset. No online lookup or live feed is needed to rerun the baseline.

| Private evidence file | Contents |
|---|---|
| `originals.csv` | 328 immutable source links, object IDs, sizes and SHA-256 digests |
| `sessions.csv` | 93 event crosswalks, both dates and per-race timing counts |
| `timing-review.csv` | 3,001 exceptions, including both available durations and an identity flag |
| `opening-review.csv` | 527 comparisons of the raw, supplement and reference times |
| `schedule-review.csv` | 33 supplied round numbers and date candidates |
| `summary.json` | Aggregate output. Only [the reviewed summary](summary.json) is checked in. |

**Local verification.** All 15 Python audit tests, including the external ZIP integration test, and all 10 existing Node archive tests passed on Linux with Python 3.12 and Node 24. This covers the audit and the saved archive. Browser, other platforms, full application CI and release checks remain separate.

**When a source changes.** Keep this baseline at its Git revision. On a separate review branch, record the source commit, tree, notice and retrieval date. Compare each original path and Git blob against that exact tree. Recompute digests, inspect field and licence changes and review added, removed and changed keys. Explain each difference in the report before updating any test target. Re-run the private audit and site tests. Keep all exception files and databases outside Git. Never promote a new field or revise a displayed time on the strength of row counts alone.
