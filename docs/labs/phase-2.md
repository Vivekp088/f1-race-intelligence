# Phase 2 · vehicle engineering

Staging only. Build on the reviewed six-tool baseline c3f82d0 in draft PR 63. The additional brief groups the product into six areas. Keep all eight domains in the requirements register, including thermal, structures and instrumentation. Group related tools together in the directory so the menu needs just one new link.

## Review A · discovery, anatomy and aerodynamics

Keep /labs/?lab=… deep links. Open /labs/ on an accessible directory with a small experiment. Reuse the local Three.js renderer, licensed McLaren and Aston Martin illustrations, authored 2026 geometry and eleven systems. Keep asset credits in the Garage. Add a close inspection view with working assemblies and teaching labels. Make AERO-01 and AERO-02 share a force model, tunnel station and controls. Compare two wing states, drag and downforce from assumed coefficients. The wake is a prescribed scalar field. No real pressure field, lap benefit or validated CFD is available. Require a working 2D equivalent without WebGL, a zero-speed check, square-law and sign tests, an independent wake sanity check and browser interaction tests.

## Review B · dynamics, power, heat, structures and signals

Keep deterministic, bounded numerical functions separate from the display and expose every assumption. Use test cases DYN-01, DYN-03, DYN-04, PWR-01, PWR-03, THM-01, STR-01 and OBS-01 in the [register](tracker.md). Require analytical checks, conservation, invalid-input tests and interaction tests. Derive replay ordering and signal quality from the same saved public lap files used in Phase 1. Keep camera and sensor positions illustrative. Preserve SI data and export only permitted calculated results. New drawings are original. No new service, solver dependency or rights to redistribute upstream data are assumed.

## Source and release gates

Use the [research register](sources.md) and [FIA Section C, Issue 19, June 25 2026](https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_19_-_2026-06-25.pdf). Pin the educational rule examples to this issue, especially C3.10.10, C3.11.6 and C5.2.7–10. Event-specific limits and actual hardware require additional evidence.

Test each batch at the eight specified widths in both themes, run local regressions and check the three browser engines on the PR. Refresh the owner-only staging snapshot for each verified build. A rollback restores the preceding reviewed snapshot and reverts the affected commits on the branch. Never dispatch the production job from staging. No merge until owner sign-off.

### Run the first experiments

Open **Labs** and double inlet speed from 20 to 40 m/s. Drag should scale by four. Carry the speed into the Garage. The airspeed and area are inputs for an illustrative object. No scale conversion to road speed is implied. Pin a reference, switch from corner to straight, then switch back. Compare the sign of drag and downforce changes before changing either trim. Magnitudes are positive. Balance is undefined at zero load.

[Wake survey](review/wake.webp) · In Wake map, set lateral position to 0.75 m and height to 0.40 m. Move from 0.25 to 1.30 m aft with zero yaw. A paired wheel deficit spreads downstream. The field model in `site/labs/aero.mjs` sums four elliptical Gaussians with amplitudes divided by 1 + 0.62x, x in illustrative meters aft. Width grows as 0.31 + 0.15x. The transverse offset is the station coordinate times tan(yaw). The colors saturate at 50% deficit. Local dynamic pressure assumes air density is constant. The wake is independent of the balance calculation. It does not conserve mass or recover drag by integration. The browser exports a JSON pair with model version, SI inputs, units and the selected probe.

[Moving V6](review/v6.webp) · Pick Inside the V6. Follow the highlighted piston for 720°. For a crank radius r, rod length L and relative angle θ, pin travel along the bore is r cos θ + √(L² − r² sin² θ). The angle of the rod is −asin(r sin θ / L). The geometry uses arbitrary units r = 0.29 and L = 1.04. The cam rotates once for two crank turns. Timing, cams, colors and idealized valve lifts are illustrative. These are original independent drawings. Existing exterior attribution remains in the Garage.

Run `node --test tests/vehicle_models.cjs`, build the site as in [the lab guide](README.md), then run `node tests/vehicle_browser.cjs`. The Pages job also tests the mechanism and wake controls with WebGL in `tests/atlas_browser.cjs`. No offline CFD, wind tunnel measurements or correlated aerodynamic coefficients are included.
