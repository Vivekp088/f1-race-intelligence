# Engineering Labs · review plan

[Phase 2 guide and reproducible experiments](phase-2.md) · [Progress by requirement](tracker.md) · [Phase 5 site review and repeatable checks](phase-5.md) · [Lab verification](weekly.md) · [Release plan](rollout.md)

Revision 2.0.0, reviewed December 28, 2026. The two specifications agree on all 34 IDs, phases, prerequisites, deliverables and checks. The topic bullets include subtopics. Use the 34 module boundaries. This is a staging change. Only a separate owner decision can promote a reviewed SHA to main.

## Audit and gaps

The baseline is 7e0638a4f83817bbb58040333f4e4cdebde0ae3a. The repository inventory covers 712 tracked files, including 351 site files, 34 scripts, 55 tests, 16 services and 177 documentation files. Reviewed generated routes, source and data flows, local Python dependencies, work in progress and the four workflows. The site build is Python plus static HTML, JavaScript and CSS. Streamlit, FastF1, Plotly, NumPy and pandas remain optional for visitors. Deployment and Wiki publication stay on their existing workflows. Scheduled source review is independent.

|Existing capability|Reuse and gap|Next verification|
|---|---|---|
|Replay and Studio|Use the two saved lap 24 traces, session packs, switch decoding, sector paths and race control. Replay uses a time cursor. Add distance-aligned comparisons with missing intervals.|Check sums, direction, interpolation, pit and caution masks. Preserve #62's independent CSV cursor work.|
|Tires|Keep the verified Bahrain join, tire life, temperature and quality flags. Add robust pace fits and sensitivity without changing the lesson.|Compare a reference fit against an independent calculation.|
|Garage and FIA|Reuse eleven illustrated assemblies, two licensed models, 21 instrument locations, moving belt and pressure rake. No validated force map exists.|Add bounded wing forces before teaching wake slices. Feed the existing atlas with ordered signal events.|
|Circuit 3D, World Tour, Passport|Reuse route IDs and 28 reference profiles. Projected lap illustrations lack surveyed boundaries.|Require a rights-cleared width source for line optimization. Compare discretizations.|
|Calendar, results, DNA and Strategy|Keep one archive and point history. Existing one-stop and driver summaries need uncertainty and matched comparisons.|Seed simulations. Audit scoring, retirements, event clocks and chronological splits.|
|Learn, search and demos|Reuse shared navigation, typography, consent, responsive shell and links. Open issue #43 still needs hardware review.|One searchable destination and contextual links. No new site-wide tab group.|

### Baseline and budgets

On the baseline, 238 hosted files matched the local checksums. Live smoke exercised the car, tire redirect, tunnel and Miami elevation. Python passed 156 tests with a third-party warning. Node passed 104. The preceding release checked 126 views across 11 widths. The built tree was 36 MiB. Local gzip sizes were 6,446 bytes for Replay HTML, 23,484 for the layouts, 6,136 and 31,143 for saved trace files. Target less than 50 KiB gzip of additional lab code, no lab script requests on other pages, one selected trace at a time, no secrets or paid services. Measure rendering separately from field performance. Existing ImageMath guard remains in force. Check dependency advisories before release.

## Architecture and order

```mermaid
flowchart LR
 A[Existing offline session packs] --> B[Build validation and manifests]
 C[Tire lesson join] --> B
 B --> D[Lab input adapters]
 E[Saved Replay samples] --> D
 D --> F[Deterministic SI models]
 F --> G[Linked diagrams and tables]
 F --> H[Versioned local exports]
 I[Independent notebook] --> J[Reference tests]
 F --> J
```

1. Phase 0 inventories sources, risk and costs. Phase 1A aligns laps, then evaluates braking and coasting. Phase 1B fits single stints before fuel sensitivity. The independent braking benchmark anchors later recovery and thermal work. Verify the combined first batch in a draft review.
2. Phase 2 integrates the [vehicle workbenches](phase-2.md), Garage and recorded signal exercises. Compare numerical solutions against analytical benchmarks. Only the one-dimensional bending check uses finite elements.
3. Phase 3 gates lap time on a closed path, grip and aero. Compare upgrades and deployment only after lap convergence. Duct, sandwich, anomaly, race strategy, traffic and circuit profiling have separate gates in the tracker.
4. Phase 4 uses chronological evaluations, season rules, matched drivers, UTC weather, historical engines, bounded local audio, incident investigations and reproducible student projects. Phase 5 closes cross-browser, accessibility, security, performance, documentation and hosted checks.

### First review contract

Keep calculations local. Only reuse existing snapshots, produce no new upstream data dump. Distinguish published observations, deterministic transforms, inferred trends and hypothetical scenarios. Pin inputs by digest. A gap greater than one second interrupts the trace. A switch is not brake pressure. Tire age and laps run are collinear within a continuous stint. Vary assumed fuel relief instead of fitting hidden fuel mass. Test physical bounds, identical laps, finish sums, missing samples, event timing, synthetic slopes and braking benchmarks before review. Keep inputs bounded and charts available as tables. No CFD, FEA, machine learning or field usability claims.

Rollback before publication means closing the draft and retaining the last approved preview. After approval, revert the release commit, rebuild with scripts/build_site.py and verify menus, deep links, timing and consent. No schema migration, paid account or client storage changes are required.

## Reproduce the review

- [All 34 requirements and outstanding work](tracker.md)
- [Sources, rights and method selection](sources.md)
- [Python investigation and solutions](../../site/labs/project.ipynb)
- [Vehicle experiments and checks](../../site/labs/vehicle.ipynb)
- Run `node --test tests/vehicle_models.cjs` for the physics checks. Run `node tests/vehicle_browser.cjs` after building the site for both theme layouts, menu parity, wind tunnel fallback and all 18 shared workbenches. The wider browser suite runs both groups of experiments.
- [Lap simulation and the site guide](phase-3.md)
- [Simulation notebook](../../site/labs/circuit.ipynb) and [sensor notebook](../../site/labs/signals.ipynb)
- [Student investigations](phase-4.md) and [instruments notebook](../../site/labs/instruments.ipynb)
- [Race data projects](../../site/labs/science.ipynb) and [podium model](../../site/labs/podium.ipynb)
- [Verification log](verification.md)

Build on Python 3.11 or newer with `python scripts/build_site.py`. Serve the generated tree locally with `python -m http.server 8000 --bind 127.0.0.1 --directory dist/pages`. Open `http://127.0.0.1:8000/labs/`. For remote review use HTTPS for the browser digest API. Test the built inputs with `node --test tests/learn.test.cjs`, then `node tests/labs_browser.cjs` with Playwright on NODE_PATH. Run `python -m pytest tests/test_labs.py` to check the manifest and execute the plain Python notebook cells. Run the broader suite using the logo and standings preparation in the existing Pages job.

A run records its model version, controls, source hashes, units, quality limits and a SHA-256 digest of the serialized configuration. Enter the same values using that revision. Compare matching CSV columns in SI, independently of the display preference. Source retrieval times are unknown in the legacy archive and explicitly null. The app checks trace and stint data against the build hashes. New snapshots need a dated source review. The lab does not call a live provider or transmit exports.
