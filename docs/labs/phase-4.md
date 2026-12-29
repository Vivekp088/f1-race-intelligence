# Phase 4 · student investigations

This extends the existing Labs directory, menu, guide and downloads. No new hosting, live timing, external runtime, tracking or uploads. Keep the draft branch isolated from main. Build, test the numerical fixtures, verify touch and keyboard on the built site and refresh only the private preview after each batch. Preserve the previous preview for rollback.

## Scope

1. TEL-07, PWR-04 and OBS-03 connect a frequency experiment, the winning car catalog and a reliability investigation. Use synthetic test signals or a small authorized local PCM file, existing F1DB car data and the archived Suzuka lap. Check frequency units, ambiguity, bounds, gaps, reproducibility and isolation.
2. DS-01 through DS-05 extend championship and Driver DNA comparisons with points rules, pre-event podium estimates, matched observations, trackside weather and a guided playground. Test points against F1DB round totals, group splits by race date, retain missing values and check notebook answers against exports.

### Data design

Stream selected CSV files from the [F1DB v2026.23.0](https://github.com/f1db/f1db/releases/tag/v2026.23.0) package (F1DB contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The importer requires the existing catalog checksum. Summaries are derived and renamed for the exercises. It never extracts the archive to disk. The original car images keep their [individual credits](../../data/car-photos.json). The student view loads only the selected experiment’s data. Inspect the data key, try one action, change one input and interpret the live answer before opening the math or exporting.

Run `python -m scripts.lab_catalog /path/to/archive.tgz` with the reviewed CSV archive to reproduce the engine inputs. For tests and preview builds only the checked-in derivatives are needed.

## Batch A · engine and reliability investigations

- PWR-04 reuses the seasonal catalog, its cited rule changes and car photographs. Matching uses entrant, constructor, engine manufacturer, year and chassis. Keep all registered alternatives and show an unknown when a unique layout cannot be inferred. An entry cannot establish which exact engine ran in a race. Use an illustrative four-stroke frequency of RPM × cylinders / 120 Hz, independent of actual firing order. The animation steps through bores for counting.
- TEL-07 uses a [short-time Fourier transform](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ShortTimeFFT.html) with a Hann window near 165 ms, 32 ms hops and interpolated log power around the strongest 60–2,400 Hz peak. See the [acoustic measurement background](https://pmc.ncbi.nlm.nih.gov/articles/PMC7038416/). Estimate RPM = 120 × peak Hz / (cylinders × selected harmonic). A competing peak over 42% of peak power beyond three bins suppresses the estimate. A sudden drop over 15% in three hops with a sustained lower reading marks a possible shift. These are teaching thresholds. Engine order, reflections, Doppler and other sounds can defeat them. Peak quality is a heuristic. No protected recordings are bundled. A local worker accepts bounded PCM WAV data, returns display values and never transmits the file. Exports omit file names and samples.
- OBS-03 uses the OBS-02 Suzuka clock, labels and archived detector scores. The seeded delivery model independently removes packets, adds a uniform delay to 18 ms and applies a receiver deadline. Compare to an 80 ms receiver with no hold. Correlation uses paired, available speed and RPM only. Holding a prior display for at most one second cannot change an unknown into a received sample. Decimation and delay change which precomputed scores arrive. They do not refit the detector or model a real team's radio link.

Run `node --test tests/signal_models.cjs` and the [standard-library notebook](../../site/labs/instruments.ipynb). Reset before exporting each exercise. With seed 47, the default example has 56 failed deliveries, 59 total unknowns, nine true alerts and six false alerts. Verify 600 Hz maps to 12,000 rpm for a V6 and that choosing harmonic two halves it. The local 600 Hz PCM test recovered 599.9 Hz at 8 kHz, within the expected spectral resolution. A strong second tone and silence both withhold RPM.

## Batch B · from classifications to inference

### Reproducing the extracts

Run `python -m scripts.lab_catalog path/to/f1db.tgz path/to/TracingInsights-2025`. The second argument is a local checkout of [TracingInsights-Archive/2025 at f7a5324](https://github.com/TracingInsights-Archive/2025/tree/f7a5324cae589ecdbfbf15a114b784dec180b1f6), using Australian and Bahrain race laptimes for the eight selected drivers in each race. The processed, renamed subset has an original digest per driver. Retain the [Apache 2.0 license](../../site/assets/evolution/tracing-LICENSE.txt). Bahrain checksums are cross-checked with the existing tire archive. Event links use the existing Race Studio session IDs, matched by season, round and race date.

The build writes attribution, clock, limits and hashes into the session manifest. The browser checks each file it loads. All queries, model training and charts run on the user's device. No dynamic query language, service, upload or additional runtime dependency is required. Data input limits are 100 races, 24 entries per race and two fixed eight-driver weather panels. The 93 race weekends are about 137 kB and conditions about 76 kB before compression. Engine data, scoring, weather, training and signal processing use separate lazy imports.

|File|Columns in positional arrays|Meaning of gaps|
|---|---|---|
|weekends.json · results|code, team, finish, GP points, fastest flag, grid, qualifying position, Q1/Q2/Q3 ms|Non-numeric finishes carry a status. Grid and qualifying gaps remain null.|
|weekends.json · sprint|code, position or status, awarded points|An empty array means no scored sprint in this archive.|
|conditions.json · samples|lap, UTC start ms, duration ms, compound, age in laps, fresh, position, exclusions, weather offset ms, air and track °C, m/s, direction °, rain|An earlier sample remains visible in the input but is excluded by the application. A missing finish prevents alignment.|

### Student exercises

1. **DS-01 · Points calculator.** Start in 2025 and try the top-six system with sprint points. NOR's 423 and VER's 421 become 165 each. VER leads on eight race wins to seven. The model computes points per driver as the sum of classified GP points, sprint awards if enabled and eligible bonuses. A fastest lap is eligible only in the top ten under the 2023–24 setting. Classification changes and disqualifications remain in the source. Nonstandard sessions such as partial awards would be frozen and named. An unreconciled championship deduction stops the calculation. Compare successive race finish counts, then qualifying results from 2026. Equally ranked drivers after that remain tied. Alternative scales do not recreate every regulation of an older era. See [FIA Section A, issue 1, pp. 9–11](https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_a_general_regulatory_provisions_-_iss_01_-_2025-12-10_0.pdf#page=10) and [Formula 1's explanation of the 2025 change](https://www.formula1.com/en/latest/article/from-fastest-lap-to-increased-rookie-running-7-rule-changes-you-need-to-know.pgdSMDnDyv1aJUgtcKPp6).
2. **DS-02 · Podium predictions.** Fit binary logistic regression to 919 entries in 2023–24. For each entry use the previous five driver and ten team entries, counting a non-classification as outside the top ten. Add two pseudo-observations at 15% for podium rates and 50% for the driver's top-ten rate. All inputs are as of the preceding race date. Current participants and team identities are known retrospectively. The model never sees current grid, lap or finish information as a predictor. Standardize with population moments from training. For z = intercept + β·x, p = 1/(1+exp(−z)). Minimize mean binary log loss plus 0.005‖β‖², excluding the intercept. Use 450 full batch steps of 0.2. Fixed weights and rolling past form allow a chronological backtest. Keep hypothetical driver-rate edits out of evaluation.
3. **DS-03 · Teammate pace.** From Driver DNA, inspect the available 2025 comparison panels. Match by race, constructor and lap number. Remove lap one, missing data, pit laps, non-clear flags, inaccurate or deleted timings, unavailable weather, differing rain or track temperatures more than 1 °C apart, then mismatched compounds, tire freshness and tire age beyond the slider. Report median paired difference and each driver's median absolute deviation in seconds. The 2.5–97.5% resampling range uses 1,000 samples of n paired laps each with replacement, seeded at 1848. Hide it below six pairs. Correlated laps, traffic and setups limit interpretation. Compare the last common qualifying segment and places gained by the end of lap one separately.
4. **DS-04 · Weather and tires.** Add the station time minus the session-relative lap start to the UTC start. Keep observations in [start, finish) only. [FastF1's weather helper](https://github.com/theOehrly/Fast-F1/blob/v3.6.1/fastf1/core.py) can supply an earlier reading. The accepted sample count for Norris in Melbourne is 56 of 57, in Bahrain 47 of 57. Wind speed in mph = 2.236936292 × m/s. °F = 1.8 × °C + 32. The archives describe the circuit station, with no regional or corner interpolation. Rain, traffic, flags and pit stops coincide. No causal effect is estimated.
5. **DS-05 · Data playground.** Query the same race rows used above. Select a metric, year, venue, driver or constructor grouping, team filter and minimum entries. Explore the distinction between absolute wins and podiums per entry. Grid penalties can move a qualifying P1 away from the first starting slot. Show all matching groups in the results table and CSV, including zero values. Use the [race data notebook](../../site/labs/science.ipynb) to reproduce the points, UTC and matched pace exercises.

### Model evaluation

The [podium notebook](../../site/labs/podium.ipynb) independently refits the model using the Python standard library. The constant comparator always predicts the training prevalence of 138/919. Brier = mean((p − outcome)²). Binary log loss = −mean(log(probability assigned to the observed outcome)). Lower is better for each. The browser also reports [calibration](https://scikit-learn.org/stable/modules/calibration.html) in 20 percentage point bins with approximate 95% Wilson intervals for observed rates. Empty bins have no observation. Related entrants and repeated drivers violate independence. These intervals describe groups, not a single driver's odds. The independent estimates need not sum to three.

|Fixed split|Entries|Model Brier|Constant Brier|Model log loss|
|---|---:|---:|---:|---:|
|2025 validation|480|0.078436|0.127500|0.262752|
|2026 retrospective test|506|0.088288|0.117959|0.274632|

These are static archive comparisons. Repeated tuning against the test year invalidates its future use as an untouched holdout. No live prediction claim or comparison with an untrained alternative is implied.

### Running checks

Use `python -m pytest -q tests/test_labs.py`, `node --test tests/signal_models.cjs tests/science_models.cjs` and the existing Playwright workflow. To independently audit exports, reset each lab, save the JSON with the original name and run each notebook beside the downloads. Download the two small input files linked in Data playground and Weather and tires, or work in the repository as described inside the notebooks.
