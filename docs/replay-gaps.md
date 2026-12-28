# Reading replay telemetry across gaps

[Illustrated replay walkthrough](https://github.com/Vivekp088/Vivekp088/blob/main/docs/race-study/README.md) · [Instrument tests](../tests/instruments.test.cjs) · [Implementation](../site/assets/instruments.js)

The CSV cursor follows the same breaks as the chart. A gap **over one second** separates segments. A missing reading cannot establish that the driver stopped accelerating or applied the brakes.

## Check the boundary

Use the synthetic timestamps from the cursor regression in [PR #62](https://github.com/Vivekp088/f1-race-intelligence/pull/62). The samples occur at 1, 2, 3.5 and 4 seconds.

| Cursor time in seconds | Expected sample |
| --- | --- |
| 0 | Unavailable |
| 1.75 | 1 |
| 2 | 2 |
| 2.01 to 3.49 | Unavailable |
| 3.5 | 3.5 |
| 4 | 4 |
| 4.001 | Unavailable |

Run `node --test tests/instruments.test.cjs` from the repository root. All eight instrument tests passed locally at `89a2bb4` with Node 24.24.0. The tests cover the instrument model. Visual alignment in the browser needs a separate replay check.
