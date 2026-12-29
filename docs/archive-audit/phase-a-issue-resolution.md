# Phase A follow-up | 29 December 2026

[Original audit](README.md) · [FIA review](fia-review.md) · [Offline pilot](../phase-b-local-pilot.md) · [Reproduce the checks](../../scripts/archive_audit/review.py)

The pilot reads the frozen RaceData archive. All comparisons below use the original site snapshot and preserve its values. The new checks add evidence to the [baseline](summary.json). They do not change any source, driver identity, calendar time or publication decision.

## What the pilot now prevents

| Finding | Handling in the pilot |
| --- | --- |
| 1,707 identical extras and 544 rows for 272 disputed keys | Use the SQLite `clean_laps` view. Count exact duplicates once. Show a conflict on a disputed lap and withhold incomplete segment totals. Brazil 1988 retains 819 laps, Brazil 1989 retains 889. |
| 85 driver and race combinations have multiple results | Keep each `resultId`. A timing row requires exactly one matching driver result within its race. Neither a car number nor the first row is a substitute. |
| 182 unlinked laps | Hold 69 in Brazil, 56 in Qatar and 57 in Abu Dhabi in 2026. Show the car 51 result with no attributed pace. The audit can still inspect the original rows for ID 850. |
| Results differ from laps driven | Keep both counts. Eleven disqualified results have a recorded time. The final outcome says disqualified even where there is a raw time. |
| Unknown or altered input | Require the reviewed SQLite digest for the interactive pilot and acceptance runs. A missing file, schema mismatch or changed digest stops loading. |

The selector found **890,188 uniquely attributable rows** plus 182 unassigned rows in 890,370 retained laps. The 182 are a subset of the retained rows, separate from the 544 disputed raw rows.

## What the timing comparison explains

**Opening lap.** For each of the 1,801 differences, check whether a complete series from lap 1 through the result lap exists and has a comparable finish time. Among 1,161 finishers with such a time, 1,087 archive sums match to the millisecond. Replacing only the first lap with the site value produces zero exact matches. For the other 74, the recorded finish exceeds the sum by 5 seconds (39), 10 (27), 15 (3), 20 (3) or 30 (2). These offsets alone cannot establish a penalty or timing cause. Another 637 have no finish duration and three timed results are disqualifications. This is a consistency test within one archive. The first-lap convention remains open.

**Later laps.** The [six-report review](fia-review.md) supports the archive for the 17 individual differences. In 15 of those cases the site value equals the archive's **next** lap for the same entry. Seven are Monza 2023 (50 to 51), eight are Qatar 2026 (21 to 22). Each following key is absent on the site. This accounts for the 15 previously unexplained archive-only keys. At Zandvoort 2026 the site value on lap 3 equals the sum of archive laps 3 and 4, with a blank site lap 4. Suzuka 2024 also has a blank following the discrepancy, without the same sum relationship. These patterns do not prove where the clocks diverged.

| Audit group | Breakdown | Action |
| --- | --- | --- |
| 643 archive-only | 446 covered by the existing Miami 2025 supplement, 182 unlinked, 15 adjacent matches | Keep all originating keys. No shift or backfill. |
| 489 site-only | 307 blank rows immediately after the last recorded archive lap, 182 numeric rows for car 51 | Preserve the blanks. Keep the numeric rows separately from driver 850. |
| 51 shared blanks | 49 opening laps and the two later laps above | Leave timing unknown. |

The later timing evidence for 179 of the 182 car 51 rows still cannot establish a driver identity. A corrected source or an independently reviewed event-specific mapping is needed to change the link.

## Secondary inputs

- The 33 round discrepancies each have a single candidate by event name and date within one day. Twenty-nine names match after stripping the Grand Prix suffix. Four use Mexican / Mexico City or Brazilian / São Paulo. Thirty-two dates match exactly. Las Vegas 2024 retains the November 23 and November 24 dates. The selector uses archive race IDs. The candidate list is diagnostic.
- Jeddah and Las Vegas pass a fresh calculation of the bounding box midpoint from each line, within six decimal places of the saved framing values. The SVG metadata offsets of 12,696 m and 7,025 m remain flagged. A framing point gives no start-line location.
- Keep Shanghai 2024 and 2025 and Sepang 2026 withheld. Their layout index covers Shanghai 2004–2019 and 2026, and Sepang 1999–2017.
- The TUM audit still resolves all 136 references through `races.id`. Its erroneous singular foreign-key declaration remains upstream. TUM stays independent of the RaceData comparison.
- The 62 additional 2027 starts remain pending. The field policy remains 8 provenance fields eligible for public use, 395 local and 139 held. Keep race rows and downloads outside Git.

## Repeat the follow-up

From the repository root with the extracted pack or the original ZIP, run `python -m scripts.archive_audit.review "$F1_AUDIT_PACK"`. The script verifies the inputs and prints aggregates. It raises an error if a reference count or key relationship changes. The [test log](../phase-b-test-log.md) records the run and limitations.
