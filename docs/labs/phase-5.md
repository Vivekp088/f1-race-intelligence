# Phase 5 · Site and Labs review

Reviewed on December 28, 2026. The release candidate lives on `staging/engineering-labs`. [Draft PR 63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) carries the exact review commits, the hosted check results and the approval gate. No public promotion is included in this review.

## What to try

- On a phone, open **Race Studio** and try Replay with multiple drivers. Check the controls, timing tower and archive at 320 px. Switch the theme and follow a link into the standings. The wide tables have a keyboard focus target and can scroll inside the page.
- Open **Race walkthrough**. Pick Piastri and sector 3. The time and highlighted stretch should agree with the selection. Open the telemetry link to carry the driver across.
- In **Labs**, filter for Lap delta. Use **Change experiment** to switch to Weather and tires. Go back twice. The filter is kept in the history entry, away from the shared URL. Use **All labs** to reach the chooser directly. The 36 entries include 34 requirements and two Garage shortcuts.
- In **Suspension and ride height**, adjust a spring. Tap the mobile summary to return focus to the plot. Try a different sample on the time slider. In **Weather and tires**, switch the channel to rain on an all-dry weekend. The same yes/no axis should remain available. Expand the data table and compare it with the JSON export.
- Open **Wind tunnel** without WebGL 2. Change the wing configuration, then set air speed to zero. The side diagram uses the same axle loads as the 3D experiment and clears its split at zero load. The wake probe and export remain usable. The diagram is an illustration of the model.
- Open **Circuit 3D**. Compare a paused camera with a moving one. The paused renderer waits for changes. A device without a graphics context gets the numbered map. After a loss, reselect a 3D camera when graphics are available again.

![Phone layouts for lap delta, weather and tires, suspension and wind tunnel](review/phase-5-mobile.webp)

![Wide layouts for Race Studio, race walkthrough, composite panels and weather](review/phase-5-wide.webp)

## What changed

Batch A addressed shared theme contrast, viewport spacing, keyboard access, mobile input sizes, replay controls, history artwork and Circuit 3D. [Review batch A](https://github.com/Vivekp088/f1-race-intelligence/commit/b0caec1cc426453794efe3e094cde7b04910f897).

Batch B restored the walkthrough stylesheet and the driver and sector controls. The in-workspace picker now reaches the full directory from the six original lap tools as well as the other 26 standalone experiments. The two wing and tunnel routes share the Garage instrument. Loading failures offer a retry. Filtering reuses the cards, the eight investigation tables render only while open and the eleven anatomy studies fetch their detailed artwork on expansion. Airflow controls requiring a 3D view stay hidden on unsupported devices. No new commercial service, analytics event, data provider or runtime dependency was added.

## Local verification

| Review | Observed result |
| --- | --- |
| Chromium layout | 1,552 passed across 54 published HTML documents including 404, nine Studio panel links and 34 lab links. Two embedded resources under assets are outside the route count. |
| Automated accessibility | 194 axe scans, one phone light and one desktop dark per route. No violations reported for the configured WCAG A and AA rules. |
| Navigation | 954 checks across 53 navigable pages, both themes and nine widths including both sides of the menu breakpoint. Activated all 38 Labs menu links at 320, 390, 1161 and 1440 px. |
| Static links | 11,772 same-site references across 54 documents. Zero missing targets, unmatched static fragments or duplicate IDs. |
| Local regression | Ruff passed. 159 Python tests and 71 subtests passed with one dependency deprecation warning. All 148 Node tests passed. |
| Security | The Intel Mac lock scan of 60 entries still flags Pillow 13.0.0, [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). No patched version was listed at review. Keep the existing ImageMath guard and recheck before release. Static browser labs run without Pillow. |
| Pending owner checks | Physical iPhone, Android and VoiceOver review, publication approval and post-release comparison with the approved commit. |

These are automated checks of the initial states plus separate interaction journeys. They do not cover every possible combination of experimental inputs. See the [module register](tracker.md) for model validation and limitations. The PR reports hosted Chromium, Firefox and WebKit jobs separately. A release requires explicit approval of the reviewed changes.

## Loading cost

The same local Chromium harness measured the Phase 4 review tree (`0afb9e0`) and this candidate with WebGL disabled. Values sum gzip-compressed local text and unchanged binary response sizes over a fresh visit and the full resize sequence. Resizing can pull in additional lazy images. Numbers exclude request headers, time to paint, device cost and network conditions. GPU-enabled sessions separately load the interactive renderer.

| Route | Earlier KiB | Review KiB | Reduction |
| --- | ---: | ---: | ---: |
| Labs directory | 1,405 | 331 | 76% |
| Garage | 1,564 | 378 | 76% |
| Design eras | 2,552 | 872 | 66% |
| F1 facts | 966 | 329 | 66% |
| Wind tunnel fallback | 1,752 | 489 | 72% |
| Circuit 3D fallback | 769 | 304 | 61% |

The new card files are smaller WebP derivatives of the existing credited artwork. History cards use images up to 640 by 480 pixels. System cards use 480 by 270 pixels. Full versions, individual credits and source details remain available.

## Repeat the review

Use the existing site build and logo preparation documented in the Pages workflow. Wait until the build is complete. The Python suite can regenerate the output directory, so use a separate immutable copy when tests run concurrently. Use Node 22 or later with Playwright, Chromium and axe-core available in the test environment. The local run used Playwright 1.66.0 and axe-core 4.14.1.

```sh
node scripts/checks/responsive.cjs dist/layout-checks
node tests/wayfinding.cjs
node tests/learn_browser.cjs
LEARN_BROWSER=firefox node tests/learn_browser.cjs
LEARN_BROWSER=webkit node tests/learn_browser.cjs
```

The matrix runs 320, 390, 768, 1024, 1280, 1440, 1920 and 2560 CSS pixels with touch and reduced motion. It blocks outside requests and saves route JSON plus two screenshots per route. Review the screenshots alongside the automated overflow, clipping, target-size, console, missing-file and axe checks. Inspect any small-control warnings separately. Use `PAGES` for a different static build, `LOCAL_CHROME` for an installed Chromium executable, `AXE` for an explicit axe script path, `WHICH` for a route expression or `SHOTS=no` to omit screenshots. The hosted Atlas and Studio journeys exercise graphics separately. No change to a numerical model or its validation tolerance was needed.

## Navigation and maintenance follow-up

The follow-up keeps all existing destinations. On phones the Studio and Garage view selector replaces the always-expanded tool grid. On desktop the same links remain tabs. Learn groups its articles by subject and the site search accepts common spelling variants. Check the [navigation changes](https://github.com/Vivekp088/f1-race-intelligence/commit/26334dd092f9b0e500f494ea646b78a862df36c4) on the staging branch.

The Labs directory follows the menu order. The quick filters preserve their current history entry. Entering a requirement ID should return one match. Wind tunnel opens the probe and wake map, while Active wings opens wing trim. At 390 CSS pixels in Chromium, the unfiltered directory measured 5,798 px high after regrouping, down from 15,113 px. The experiment switcher went from 131 to 57 px on the podium prediction page. These measurements describe the reviewed viewport and font settings.

The follow-up build passed 1,552 layout cases across 54 documents, nine Studio deep links and 34 registered labs. The 194 configured accessibility scans, 954 header checks and 11,773 internal references returned no findings. The [weekly review](weekly.md) bound the 34 module reports to this build. Local regression tests passed for 169 Python cases, 71 subtests and 148 Node cases. One test-runner deprecation warning and the Pillow advisory above remain. Device and screen-reader checks still require hands-on review.
