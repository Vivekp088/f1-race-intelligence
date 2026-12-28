# Phase 3 · from parts to a lap

Private staging only. The guide batch extends About with routes generated from the shared menu. Check that guide coverage follows the menu, that each path has usable links and that the old Resources fragment still works. Reuse existing host files. No personal data or new service.

The first simulation batch uses original closed teaching courses with stated widths. Optimize line shape before calculating a speed envelope. Test on a circle and with mesh refinement before comparing power allocation or a hypothetical aero change. Real circuit profiles use only existing licensed reference paths, with explicit coverage and resolution. Keep those estimates distinct from the original width models.

For strategy and engineering comparisons use the archived stint, deterministic scenarios and the Phase 2 heat and laminate models. Check bounds, seeds, identical cases, dimensional consistency and infeasibility. For signal analysis train only on eligible earlier samples, keep injected faults out of training and score a held-out interval. Do not use the historical labels as failure evidence. The module register records actual progress.

Build and test before refreshing the private preview. Keep the previous preview version available and revert the affected branch commit for rollback. Main and production remain gated on owner approval.

## Site guide review

About has four linked tours and an expandable directory. The shared navigation, all four tours and the search reset passed at eight widths from 320 to 1920 px. Eight automated accessibility scans covered the expanded and collapsed directory. The local link pass covered 9,836 references in 54 documents.

## Closed courses and reference profiles

[Trajectory optimization](https://github.com/TUMFTM/global_racetrajectory_optimization) and [lap simulation](https://github.com/TUMFTM/laptime-simulation) informed the approach. The solver and original teaching courses in `site/labs/lap.mjs` use no imported TUM code, data or measured widths. Points use meters. Sampling angle a advances uniformly around 2π. The three paths use (345 cos a + 45 sin 2a, 197 sin a + 55 sin 3a + 32 cos 2a), (345 cos a + 38 cos 3a, 166 sin a − 40 sin 2a) and a circle of radius 110 m.

The line sweep offsets discrete normals by at most half the width minus one meter. Recompute circumcircle curvature κ on each path. Rank the sampled candidates by distance, integrated squared curvature and time. The fastest candidate is conditional on this small family and sampled boundaries. No continuous optimum is implied.

On each segment, q = v², load = Lq and drag = Dq. Derive L and D at 1 m/s from the Phase 2 wing model. Capacity μ(g + Lq/m) shares a circle with lateral demand κq. Keep enough grip to balance drag at a steady turn. Use the remaining longitudinal grip and available power on the forward pass. The reverse pass uses the next station’s brake grip plus drag. Cap each speed using v₂² = v₁² + 2aΔs. Iterate until changes are under 10⁻⁷ m/s, with a 32-pass limit. Integrate 2Δs/(v₁ + v₂). This is a discrete level-track estimate. A high-speed cap, piecewise accelerations, missing shifts, tire heating and track gradients limit accuracy.

For the aero study run a nine-point grid around the selected package and compare against stock. Both lap time and drag are minimized. For deployment, test 89 requests including off and evenly distributed assistance, rejecting those that exceed the DC budget. The best feasible plan cannot be slower than the best tested even request. Quarter boundaries are station counts. The Phase 2 speed cap applies. No recovery or race legality is inferred.

The 24 Circuit Passport profiles instead use the existing [reference layers](../circuit-passports.md). Verify the geometry file hashes, convert drawing distance using the published length and smooth the resampled coordinates before differentiation. Shortcuts from World Tour and Circuit Passport preserve the selected round. The arrows represent a hypothetical car. A source gap or unverified asset prevents a profile. No raw path is included in the reference profile export. Resolution and smoothing can change the rankings.

### Reproduction

Run `node --test tests/lap_models.cjs`. The 110 m circle without aero at μ = 1.30 gives 18.45628 s analytically. The straight fixture checks Δv² = 2μgΔs. The first teaching course took 30.51870, 30.44137, 30.41251 and 30.39460 s at 120, 240, 480 and 960 points. Default shortest and quickest estimated times are 30.46246 and 30.09713 s respectively. The [Python notebook](../../site/labs/circuit.ipynb) independently reconstructed time and electrical draw from five browser exports. The browser check visited all 24 reference profiles. The circle test caught a metric counting power used to overcome drag as acceleration. The drive-distance metric now measures net acceleration above 0.5 m/s².
