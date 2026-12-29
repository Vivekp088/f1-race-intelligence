# Phase A issue resolution register

Phase B consumes the Phase A archive without silently rewriting it. Each item
below is either resolved by a guard/documentation change or explicitly held for
source-owner review.

| Phase A finding | Phase B treatment | State |
| --- | --- | --- |
| 1,801 opening-lap and 17 later timing differences | Preserve raw values and expose the archive source; no automatic replacement | Held, evidence retained |
| 182 unresolved 2026 driver links (car 51 / driver 850) | No remapping or inferred identity in the adapter; joins use archive IDs only | Held, identity review required |
| 33 schedule-round mismatches | Race selection uses local `raceId`; no schedule-round auto-join | Guarded |
| 3 withheld layouts (Shanghai 2024/2025, Sepang 2026) | Layout files are not queried or released by Phase B | Held |
| Jeddah / Las Vegas map-center offsets | No geometry correction in the archive adapter; source coordinates remain visible | Held |
| 136 TUM foreign-key warnings | Read-only adapter does not mutate TUM tables or repair keys | Held, source review required |
| 62 extra 2027 starts | Not included in the local selector unless present in the archive's season table | Held for official calendar |
| Source rights/hold fields | Raw evidence stays external to the repository; source label is shown in the UI | Guarded |

The tests assert the important safety properties: missing data is not fetched,
gaps are not dropped during lap alignment, and classification is not replaced
by pace data (including disqualified results).
