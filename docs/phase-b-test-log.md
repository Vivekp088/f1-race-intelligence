# Phase B test log

Run date: 2026-12-29 (New York time)  
Branch: `audit/phase-a-data-sources`  
Commit: `2ac8c3da7252df5c6492c018baf9b376dc430844`

## Executed

| Check | Result | Notes |
| --- | --- | --- |
| Python compile check | PASS | Adapter, Streamlit pilot, validation script, and test module compile under the workspace Python. |
| Dependency-free adapter smoke test | PASS | Temporary SQLite fixture; 77-season shape, gap-preserving pair alignment, DQ/pace separation, and write rejection. |
| Real Phase A archive validation | PASS | `/work/build/01-RaceData/Race-History.sqlite`; 77 seasons; Britain 1950; Imola 2024 5,299 ms segment; Bahrain 2025 1,128 timed / 1,071 result laps. |
| Network use | PASS | Validation uses only the supplied local file; no OpenF1/FastF1 request path exists in the new adapter. |
| `pytest -q tests/test_local_archive.py` | NOT RUN | `pytest` is not installed in this workspace. The test module is committed for the repository CI environment. |
| GitHub check runs | NOT PRESENT | The isolated branch commit has zero check runs/statuses; no PR was opened and no merge was attempted. |

## Acceptance evidence

- Britain 1950 returns classification rows and zero timed laps; no fabricated lap values are introduced.
- Imola 2024 Norris/Verstappen laps 49–63 sum to a 5.299-second gain for Norris; the +0.725-second final classification margin stays in the classification object.
- Bahrain 2025 retains 1,128 timed lap rows and 1,071 official result laps while keeping Nico Hülkenberg's `Disqualified` status.
- A missing archive path produces a clear `F1_ARCHIVE_SQLITE` error, not a network fallback.

The absent `pytest` dependency and absent branch check runs are explicit
limitations, not passing claims. They should be rerun in the repository's
normal Python/CI environment before this branch is considered merge-ready.
