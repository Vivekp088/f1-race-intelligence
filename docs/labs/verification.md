# First review · acceptance evidence

The starting inventory was main at 7e0638a. The staging branch subsequently incorporated the independent Replay correction at 89a2bb4. The draft pull request records the exact tested head and CI runs. Public publication is on hold.

|Check|Local evidence|
|---|---|
|TEL-01|Suzuka 2025 race, lap 24, NOR minus VER is +0.426 s. Sectors +0.394, −0.012 and +0.044 s. Combining the quicker sectors gives 92.279 s. At eight bins per sector, 22 of 24 splits have continuous coverage. Signed totals must agree within 1 ms on archived clocks and 1 ns in floating-point fixtures.|
|TEL-02 and TEL-03|Synthetic brake onset at 2.4 s, speed 45 to 25 m/s over 35 m. A reduction to 4 percent throttle in the fixture precedes braking by 0.6 s over 27 m. Masks and gaps suppress candidates. Exact grid events are checked within 1 ns. In a real trace event resolution is limited to the adjacent samples.|
|TEL-04 and TEL-05|Bahrain 2025, Piastri laps 15–32. Excluding 15, 23 and 32 leaves 15 laps. JS and SciPy theilslopes agree at −0.0121111111 s/lap to 1e−9. This tests implementation agreement. Leave-one-out limits are sensitivity, not confidence bounds. Synthetic 0.07 s/lap adjusted by 2 × 0.02 − (−0.02) yields 0.13 s/lap.|
|DYN-02|300 km/h to rest at 20 m/s² and zero drag gives 173.611111 m. With quadratic drag, compare the midpoint sum against ln((a+k v₀²)/(a+k v₁²))/(2k), k = ρCdA/(2m). Doubling 100 steps reduces error. Require less than 1 mm error on this test case. No claim of real vehicle accuracy.|
|Browser|Six modules, two themes, eight widths from 320 to 2560, keyboard cursor, both downloads, invalid parameter and insufficient coverage paths. Local Chromium with reduced motion and automated axe checks. Physical iPhone, Android and screen-reader checks remain open.|
|Security|No dependency changes. Tracked-file and public-build tests apply. pip-audit against 60 Intel lock entries returned one known issue, [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). No fixed version listed. Retain the ImageMath import guard and recheck before release. The static labs use no Pillow or server-side image processing.|
|Performance|Additional lab JS, ES modules and CSS total approximately 21 KiB gzip. The drawing library loads for trace experiments only. No field timing or hardware performance claim.|

## Review snapshot

The first private review build used the site code at [465abd8](https://github.com/Vivekp088/f1-race-intelligence/commit/465abd8b2e02608b9fa6ab55a77e1c9d8962cb17). [Draft PR 63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) carries the evidence. This is a point-in-time preview. Later branch changes require a new snapshot. The preview uses previously built standings and logo assets. The public build refreshes those separately.

|Check|Result for this revision|
|---|---|
|Local Python and Ruff|PASS · 158 tests and lint, one dependency warning|
|Local Node|PASS · 114 tests|
|Local internal links|PASS · 7,169 references on 53 pages|
|Responsive Chromium|PASS · 96 combinations of experiment, theme and width, 12 automated accessibility scans|
|Browser spot check on the preview build|PASS · Suzuka splits, scenario change and CSV download. Without drag the 300 to 100 km/h example at 28 m/s² takes 110 m instead of 99 m, rounded to whole meters. Both outputs are simulations.|
|GitHub Actions|See [current checks](https://github.com/Vivekp088/f1-race-intelligence/pull/63/checks) for platform-specific results. The Pages deployment job is intentionally skipped on pull requests.|
|Hardware and screen readers|NOT RUN · physical devices and VoiceOver still need review|
|Public release and production parity|NOT RUN · owner approval required|

### WebKit follow-up

The first run on 465abd8 [failed during WebKit resizing](https://github.com/Vivekp088/f1-race-intelligence/actions/runs/52362609033). Changing the SVG height during ResizeObserver delivery raised an undelivered notification. The follow-up defers redraw until the next animation frame and verifies that the keyboard cursor and readout survive the width change. Page exceptions still fail the test.

- Local repeat on bench.js SHA-256 `ade11de6864463781e050744b2971025230dad5330a1c3f0d6dbb6d161dd6a75` passed the Chromium matrix. The browser exports for all six experiments were read by the final notebook cell. The two independent export checks verified sector sums and the ideal stopping distance.
- To reproduce, create an empty output directory and pass its absolute path as LAB_RUNS when running tests/labs_browser.cjs. Copy each generated JSON in turn to run.json beside a local copy of the notebook and execute the cells from the beginning.
- Check the latest PR run for Firefox, WebKit and platform results before considering release.

## Browser captures

Open an image to inspect the full page. Both views use the initial controls and reduced motion.

|Experiment|1440 px, dark|390 px, light|
|---|---|---|
|TEL-01|[1440](review/TEL-01-1440.png)|[390](review/TEL-01-390.png)|
|TEL-02|[1440](review/TEL-02-1440.png)|[390](review/TEL-02-390.png)|
|TEL-03|[1440](review/TEL-03-1440.png)|[390](review/TEL-03-390.png)|
|TEL-04|[1440](review/TEL-04-1440.png)|[390](review/TEL-04-390.png)|
|TEL-05|[1440](review/TEL-05-1440.png)|[390](review/TEL-05-390.png)|
|DYN-02|[1440](review/DYN-02-1440.png)|[390](review/DYN-02-390.png)|

## Phase 2 staging review

The [project guide](phase-2.md) includes experiments, mesh values, image credits and limitations. The draft PR identifies the reviewed commit and CI runs. These results cover the local staging build.

- The Python suite reported 158 passed and 71 subtests. Ruff passed. The JavaScript suite reported 127 tests including 13 checks for vehicle and aerodynamic models.
- Chromium exercised the dropdown, compact search, changed-snapshot rejection, wake and force comparisons without WebGL, eight workbenches, their playback and JSON outputs. It checked 320, 390, 430, 768, 1024, 1280, 1440 and 1920 px in both themes. The six prior tools were checked from 320 through 2560 px. The compact and desktop menus exposed the same 20 destinations. A local hit-target check selected every entry at 320, 390, 1161 and 1440 px.
- Automated axe checks found no violations in the scanned states of the directory, tunnel fallback and 14 lab workbenches in both themes. Keyboard navigation, privacy controls and the learning regression suite passed. Device and assistive-technology review remains open.
- Local software WebGL exercised the four era illustrations, the 2026 wing comparison, wake survey, V6 stroke step, instrument selection and AMR23 parts at 390 px. Desktop screenshots cover the two licensed exteriors. The experience still needs hardware-specific interaction review.
- Static checks covered 53 HTML pages and 9,461 local references with no missing files, duplicate IDs or unresolved static fragments. The Labs directory scripts, modules and CSS together compress to under 50 KiB using gzip. The 3D viewer, archived data and artwork load separately.
- The standard-library notebook executed with an exported beam record. The analytical cooling target and four-mesh errors are reproducible. No CFD, production vehicle measurements or full chassis simulation are represented.

### Header and input boundary retest

- After a mobile search, Escape could clear the search field and leave groups hidden at desktop width. Closing the menu and crossing the breakpoint now reset every hidden group. The first desktop widths allow more space for the theme switch. The browser regression covers both resizing with a filter and reopening after Escape.
- In Chromium, the header on all 52 navigable routes was checked after filtering, closing the menu, then resizing through 320, 390, 768, 1024, 1160, 1161, 1440, 1920 and 2560 px. In both themes the document stayed within the viewport and the navigation controls stayed within the header bounds in 936 of 936 cases. The 404 page has no shared menu. The layout sweep used the WebGL fallback. The separate assembly test exercised WebGL.
- The seven new simulations were run at all combinations of slider endpoints. Of 832 combinations, 768 returned finite outputs and 64 triggered the expected four-wheel-contact limit. The thermal, charge, mesh and normal force checks are in `tests/vehicle_models.cjs`. Endpoint checks do not validate physical inputs against a race car.

## Site guide and Phase 3 staging review

- The shared header fit on 53 navigable pages at nine widths between 320 and 2560 px in both themes. All 954 viewport and theme cases passed in Chromium with the WebGL fallback. The standalone 404 page has no shared menu. A separate interaction run opened all 30 Labs shortcuts on 320, 390, 1161 and 1440 px viewports. The guide tours, filter and keyboard checks ran at eight widths. The final built tree had 54 HTML documents with 10,910 local references, no duplicate IDs and no missing local targets in the static scan.
- Ran the Python suite with 158 passed and 71 subtests, 137 JavaScript tests and the browser checks for learning, navigation, experiments and consent. The browser check verifies a changed detector artifact cannot enable exports. Automated accessibility checks for the five decision experiments at two themes reported zero violations. These probes do not cover every device or replace assistive technology review.
- The two Phase 3 notebooks executed against ten exported runs. The detector rebuild reproduced all eight score tables. The sensor timeline starts at elapsed zero, uses the source clock for both plots and preserves missing intervals. See the [simulation notes](phase-3.md) for numerical fixtures, source links and areas where assumptions matter. These cases do not validate the simulators against team data.

## Phase 4 staging review

- Batch A covered three new investigations. With 158 Python tests and 141 JavaScript tests passing, Chromium checks covered the synthetic and local WAV paths, missing data, replay and exports. The first hosted cross-browser installation ran out of time while retrieving Ubuntu dependencies. The subsequent batch gives installation its own time budget and preserves the browser tests.
- Batch B adds five data projects and checks all eight modules. Python passed 159 tests with 71 subtests. JavaScript passed 148 tests. The notebooks ran against the eight default JSON exports. The independent Python podium refit agrees with the browser coefficients within 1e-10. All 1,995 published cumulative driver scores match across 93 rounds. The [project guide](phase-4.md) includes assumptions and holdout results.
- Chromium covered 53 navigable pages at nine widths in both themes, 954 successful viewport checks. All 38 menu destinations were activated at 320, 390, 1161 and 1440 px. Each Phase 4 route fit eight widths in light and dark mode. Automated accessibility scans at 390 px light and 1440 px dark reported no violations on those eight initial workspaces. Local link inspection resolved 11,771 references over 54 HTML pages. This does not replace a screen reader or physical device review.
- The historical extracts use pinned input hashes. Local WAV files are limited by duration, byte count, format, channels and rate. No added service or runtime third-party dependency. A corrupted data download disables the experiment. CSV cells neutralize leading formula characters in strings. PR #63 tracks final hosted checks and the separate approval gate.

## Phase 5 staging review

The [Phase 5 report](phase-5.md) includes screenshots, the 97-route matrix, exclusions, link checks and loading measurements. Batch A passed both GitHub checks on b0caec1. Batch B adds automated regression cases for the experiment switcher, dry-session rain scale, deferred data tables, mobile chart focus, wind tunnel fallback and walkthrough controls.

The local Chromium journeys passed with a stable build. Two early attempts ran while the build was being replaced and reported a missing page or font. For repeat runs, build first and keep the directory unchanged. The extra interaction checks covered 611 configuration changes across seven experiments, 60 synthetic tone cases, file privacy, export downloads, a failed module import with retry, retained filters, focused mobile navigation and a single detailed image request for a single opened anatomy study. Consent tests passed at five widths. Refer to [draft PR 63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) for the final hosted statuses. No production test is attributed to these staging changes.
