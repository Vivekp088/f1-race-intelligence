# Friday lab review

The recurring review starts Friday, January 1, 2027 at about 8 a.m. New York time. The owner's scheduled task runs separately from GitHub Actions. It can prepare changes on `staging/engineering-labs` and refresh the owner-only review site. It has no production release step. A clone can run the same checks locally.

## Start with all 34 IDs

Check the branch tip and active work before editing. Stop publication if the staging branch or the private preview is unavailable. Keep the last verified build available. Run from the repository root.

```sh
python scripts/checks/labs_weekly.py
mkdir -p dist
python scripts/checks/labs_weekly.py --json > dist/weekly-inventory.json
```

Use the generated order to check prerequisites first. The [register](tracker.md) lists each model, its inputs and its limits. The [research table](sources.md#research-by-requirement) identifies the reference to revisit. The inventory compares these with the Labs menu and directory. The two car views are shortcuts. Active wings and Wind tunnel are separate experiments in Garage. A complete inventory alone establishes no result about data freshness.

## Decide whether a change is warranted

For **every ID**, compare the reviewed source with the upstream revision. Record the version or URL, date checked, affected years, applicable terms and any correction in the private review report. Check downstream experiments as well. A rules change for a new season must leave old race examples reproducible. If an input cannot be verified, preserve the reviewed version and mark the check blocked.

| Experiments | What to inspect before editing |
| --- | --- |
| TEL-01–05 | Compare Suzuka and Yas Marina lap identities, clock alignment, gaps and units against the stored sources. Check the Bahrain stint exclusions against the tire lesson. A newer Grand Prix cannot replace an older example without changing its identity. |
| TEL-06–07 | Check qualifying session rules and traffic assumptions. Verify frequency bins and synthetic RPM examples. Keep user audio local. |
| AERO-01–03 | Compare the applicable FIA issue and wing states. Recheck force scaling, the zero-speed case, wake probe and upgrade trade-off. Keep the illustrative wake separate from measured flow. |
| DYN-01–04 | Compare damping, stopping distance, friction boundaries and axle totals to the reference tests. Keep model assumptions visible. |
| PWR-01–04 | Check the applicable energy limits, battery accounting, shift model and F1DB engine history. Retain uncertain matches. |
| SIM-01–04 | Check path closure, lap convergence, pit assumptions, repeatability with a fixed seed and circuit attribution. |
| DS-01–05 | Check corrected classifications, sprint points, teammate joins, UTC weather alignment, missing observations, exports and chronological model evaluation. Keep future race outcomes out of training features. |
| THM-01–02 and STR-01–02 | Review SI units, heat balance, duct losses, laminate references, beam convergence and feasibility boundaries. |
| OBS-01–03 | Check archived packet order, injected faults, reproducibility of the detector and held-out examples. Separate synthetic faults from the recorded channels. |

Retain the data license, credit, revision, coverage and fingerprint with every accepted change. Re-run the relevant importer and notebook in a scratch checkout, inspect the diff, then promote only the reviewed files. Use [the phase guides](README.md) for model-specific checks. Preserve the distinctions between recorded, derived, estimated and simulated outputs. Do not rewrite timestamps to simulate freshness.

## Verify the candidate

1. Run the Python, Node and tracked-file checks below. Scan the Intel Mac lock and check the [image processing advisory](../../.github/SECURITY.md#image-processing) separately. A regression guard does not clear a package advisory.
2. Prepare a complete `dist/pages` **after** Python tests, following the [site build and asset steps](../../.github/workflows/pages.yml). Use the established Playwright and axe-core environment. Use a fresh report directory outside the published files. Never test a build while another command is replacing it.
3. Run the [browser journeys](phase-5.md#repeat-the-review), then the layout and evidence checks. Use the full route matrix when shared code changes.

```sh
python -m pytest -q
ruff check .
python scripts/check_tracked_files.py
node --test tests/*.test.cjs
python -m pip_audit --no-deps --disable-pip -r requirements/macos-intel-lock.txt

# After preparing the complete site as described above
node scripts/checks/responsive.cjs dist/friday-layouts
python scripts/checks/labs_weekly.py --layouts dist/friday-layouts
python scripts/checks/labs_weekly.py --layouts dist/friday-layouts --json > dist/friday-evidence.json
```

The evidence check expects 16 unique width/theme pairs and two accessibility scans per ID. It checks browser failures, missing files, layout errors and the fingerprints of the files loaded by each route against the current build. Use `--build` to check an immutable snapshot. Compare the per-ID artifact lists with the previous run to locate changes. A new shared stylesheet may affect every route. File comparisons do not measure model accuracy or prove that remote sources are current.

## Hand off the result

- Report all 34 IDs exactly once as **changed**, **verified unchanged**, or **blocked**. For each change record the reason, evidence, numerical or software checks, remaining limits and staging revision. Include the page matrix, security findings, unresolved failures and private preview link in the owner's report.
- Keep raw diagnostic files outside the website and the commit. If nothing warrants a change, leave the branch and preview alone.
- For a verified batch, recheck the remote tip, preserve concurrent work and use a normal fast-forward update to the staging branch. Verify the draft pull request checks and the owner-only preview revision and access. A failed check blocks promotion. No merge or public deployment without explicit owner approval.
