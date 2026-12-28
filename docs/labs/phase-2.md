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

## Review B · student projects

Choose **Labs** to browse or use the header arrow to go directly to a tool. The mobile menu exposes the same destinations with a local text filter. The 18 activities include 16 numerical or data modules and two Garage walkthroughs. Wake survey and Camera positions are additional shortcuts into the instruments.

Use **Set reference** to store the current settings in memory. Adjust one input. The dashed curve keeps the reference while the solid curve and the animated drawing update. Pause or drag to inspect a sample. Change the plot to check another variable. Open the numerical table for exact sample order. All inputs, units, assumptions and comparison statistics accompany the JSON. The simulation CSV contains the current series. Replay exports an aggregate report with source hash, window, pilot and station. The source samples stay local. **Reset** restores defaults.

|Question|Try it|What limits the answer?|
|---|---|---|
|How does a damper control bounce?|DYN-01 uses a single sprung mass. A fourth-order Runge–Kutta step of 2 ms advances displacement and velocity. Try free decay and change the damping. Compare with the analytical body displacement at 0.2 s.|Prescribed sinusoidal road motion and bounded aerodynamic load. A clearance warning marks a breakdown of the model.|
|Can a tire brake and corner at once?|DYN-03 scales the two requested forces radially to fit a load-sensitive friction ellipse. Remove the cornering demand, then increase braking.|One hypothetical contact patch. No tire temperature or slip history.|
|Which corner unloads first?|DYN-04 uses longitudinal and lateral moments about the contact plane. Compare front and rear at rest and during the combined acceleration sweep. Sum four loads and subtract downforce.|Prescribed roll split. The calculation stops on wheel lift.|
|What limits recovery?|PWR-01 cycles through six braking and acceleration events. Compare battery charge with no recovery. Sum recovered and deployed MJ and compare with the change in stored energy.|This is a synthetic 90 s trace with a simplified 2026 DC power profile. Speeds are inputs. It cannot predict a team’s lap.|
|Why change a gear ratio?|PWR-03 multiplies the torque curve by the current ratio, final drive and efficiency. Divide by tire radius for thrust. Integrate net thrust divided by mass every 10 ms. Compare distance after 15 s.|Traction, shift interruption and drag are assumed. No detailed clutch or rotating inertia.|
|How do cooling passages change a brake rotor?|THM-01 subtracts convection and radiation from brake heat input. The disc has outer and inner radii of 165 and 85 mm, through passages of radius 3 mm and uniform temperature. Set emissivity and heat input to zero. Compare with Newton cooling.|Density 1,800 kg/m³, specific heat 950 J/(kg K), conductivity 35 W/(m K) and ambient 25 °C are examples. Monitor the Biot warning. No real disc temperatures.|
|How does a sandwich beam resist bending?|STR-01 sums transformed ply stiffness over mirrored face sheets. Double the core thickness, compare sag and mass and inspect the numerical mesh.|Constrained transverse curvature. The added core-shear displacement is analytical. No strength, buckling or failure model.|
|What can be learned from a sample gap?|OBS-01 reads a verified Suzuka 2025 lap 24 snapshot. Switch between drivers, move the first sample and tighten the gap threshold. Trace the instrument back to the car.|Timestamps and public channels are recorded. The sequence, gap count and sample quality are derived. A gap cannot identify a radio failure. No onboard footage.|

### Bending benchmark

The browser assembles a 1D Euler–Bernoulli stiffness matrix for a simply supported beam with vertical end displacements fixed, free rotations and one center force. Each element has two translations and two slopes. Cubic Hermite interpolation supplies the consistent load vector and the displacement at the center of the middle element. The odd element counts keep the load between nodes. The JSON contains nodal positions and deflections in meters and slopes in radians. Compare bending alone with PL³/(48EI). Rotations at the two supports have opposite signs and magnitude PL²/(16EI). These checks cannot verify the illustrative material inputs.

For the 200 N, 500 mm span, 15 mm core reference, the browser method gives the following results. The analytical bend is about 1.55102 mm before adding core shear.

|Elements|Center bend in mm|Relative error|
|---:|---:|---:|
|3|1.536655|0.92593%|
|7|1.549886|0.07289%|
|15|1.550902|0.00741%|
|31|1.551004|0.00084%|

Run [the Python notebook](../../site/labs/vehicle.ipynb) in order with Python 3.10 or newer. Save a structural run beside it as STR-01.json. Repeat after changing the core. Submit two runs, a one-sentence prediction, a graph with units, one numerical check and one physical uncertainty.

### Review the models

[McLaren MCL39](review/mclaren.webp) · [Aston Martin AMR23](review/aston.webp) · [Mobile instrument guide](review/marker.webp). The original exterior meshes have different topology and separate credits in [the asset register](../../site/assets/evolution/LICENSES.txt). The viewer adds independent paint masks for the nose, sidepods and engine cover. Inspect the wheel assemblies, cockpit and camera housings. The AMR23 also has a selector for 18 mesh groups. The sensor guide maps 21 representative mounting zones to the existing 2026 instrument lessons. The marker projects from a 3D anchor when the car rotates. These simplified references cannot establish the as-raced specification of a particular car or exact equipment locations.
