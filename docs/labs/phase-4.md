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
