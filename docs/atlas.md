# Exploring the car and season

The [car guide](https://vivekp088.github.io/f1-race-intelligence/car/) is static HTML. The default landing page waits for a tap. A year link opens that model directly. Rotate with a pointer or the arrow keys, use plus and minus to zoom, or choose a preset. Try isolating the suspension before moving the assembly slider. Reset restores the initial view. The system descriptions remain available if the renderer cannot start.

## What the model represents

The viewer uses an independent **2025 McLaren MCL39** reconstruction by shunqi, adapted by LibreCorsa with a steering wheel by DeX. See [credits, changes and CC BY 4.0 terms](../site/assets/evolution/LICENSES.txt). The source metadata and [asset register](https://github.com/librecorsa/librecorsa/blob/main/CREDITS.md) identify the model. No game code, audio or original team paint is included. The atlas groups surfaces by material and movable part. Its power unit, cooling and brake details and the distances parts travel are teaching illustrations. Do not measure dimensions from this mesh.

Download [LC25](https://librecorsa.org/cars/lc25-r2/model/lc25.glb) as `lc25.glb`. The converter verifies SHA-256 `fb4111f4d4e6dff2999654740a600af29b003d86ce6e79626cb42a091c6160a0`. With meshoptimizer 0.24.0 available to Node, run `node scripts/prepare_formula.mjs lc25.glb site/assets/evolution/formula.glb`. Render the poster with `blender -b -t 4 --python scripts/atlas_still.py`. No third-party runtime requests are required.

## Studying different seasons

The [design eras](https://vivekp088.github.io/f1-race-intelligence/car/eras/) gallery pairs changes in the rulebook with winning cars and period photographs. Compare the open cockpit of the 2016 W07 with a later halo. The 3D selector offers two separately sourced exterior reconstructions. Older links to 2016, 2020, 2023 and 2026 illustrations still work. Those diagrams use simplified geometry. For complete season rankings use the [history table](https://vivekp088.github.io/f1-race-intelligence/car/history/).

Choose **Isolate** to start at the power unit or open a component guide and select **Isolate in 3D** after starting the viewer. Each of the eleven component studies pairs a Blender rendering with a schematic and a trace-reading example. Both work without WebGL. The renderings are independent educational illustrations of generic systems. Rebuild them with `blender -b -t 6 -P scripts/render_studies.py` in a clean output folder. Existing illustrations are skipped. In the interactive viewer, wheel hardware, lamps, paint, car numbers and steering controls are teaching additions to the exterior meshes. The dashboard shows a fixed neutral indicator and light test. **Reset** restores the original camera and visibility.

[Wind tunnel](https://vivekp088.github.io/f1-race-intelligence/car/?car=2025&view=tunnel#assembly) illustrates airflow paths over a rolling road. Switch between full section, centerline, floor and wake. Use Overhead to inspect yaw. The amber box above the car represents the balance. The movable rake behind it samples a grid in a real tunnel. Here the animated dots and lines illustrate the procedure. Set a pressure reference at 30 m/s and repeat at 50 m/s to see dynamic pressure rise from 540 to 1,500 Pa. The belt switch stops the road markings. Reduced motion starts paused. Air speed adjusts both the motion and the reference dynamic pressure (½ × 1.2 kg/m³ × speed²). This is a teaching aid. It does not solve the flow around the car or predict downforce. The [testing limits](https://vivekp088.github.io/f1-race-intelligence/learn/engineer/#tunnel) use the first three 2026 testing periods. The [one-lap undercut](https://vivekp088.github.io/f1-race-intelligence/learn/strategy/#simulation) assumes equal pit losses. A positive answer means the modeled gain exceeds the gap and the time lost to traffic and warm-up.

## 2023 Aston Martin AMR23

[Open the assembly](https://vivekp088.github.io/f1-race-intelligence/car/?car=amr23#assembly). Use **Inspect** for individual exterior pieces and **Component** for a whole system. Try the left front wheel, the brake ducts and the front wing. The front wing sets up the air that reaches the turning tire. The duct has to feed cool air to the brake in this disturbed flow. The viewer shows where they fit. It cannot tell you their drag or stopping distance.

[Redgrund’s model](https://commons.wikimedia.org/wiki/File:Aston_Martin_F1_AMR23_2023.stl) is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The AMR23 is a separate anatomy example. Red Bull leads the 2023 wins comparison.

To regenerate the model, download that STL, use a clean temporary directory and run the following commands with NumPy, SciPy and meshoptimizer 0.24.0 available. These are offline preparation tools.

```sh
python scripts/prepare_aston.py Aston_Martin_F1_AMR23_2023.stl amr23-parts
node scripts/prepare_aston.mjs amr23-parts site/assets/evolution/amr23.glb
```

The first step checks the source digest and sorts 127 connected islands into 18 groups. The second simplifies each group, rebuilds normals and packs the coordinates. Group names, colors, motion and internal parts are educational interpretations. The model does not establish where a team would split an assembly for service.

## Cars through the years

[Compare 1988 and 2023](https://vivekp088.github.io/f1-race-intelligence/car/history/?year=1988&compare=2023). The static list links to results for all 77 seasons, even when scripting is unavailable. A comparison loads the selected photo, then loads the second on request.

Use the CSV tarball from [F1DB v2026.23.0](https://github.com/f1db/f1db/releases/tag/v2026.23.0), CC BY 4.0. Run `python scripts/season_cars.py path/to/archive.tgz` to reproduce [the records](../data/season-cars.json). The importer pins the archive digest, checks the championship race count and stops on an unresolved tie. Grand Prix wins count once per winning car, including shared drives. Indianapolis is included during its championship years. Sprints are excluded. The tie break uses second places, then third places. Rates divide wins by all championship races that year.

The entry lists identify cars, but results aggregate by constructor. The displayed car is a representative design in mixed seasons. The [1956 Ferrari D50](https://www.ferrari.com/en-EN/formula1/d50) is an explicit historical selection. See the [photo inventory](../data/car-photos.json) for each author, source and license. The Ferrari 500 and Mercedes W196 photos each cover two years. Photos include museum displays and surviving examples.

## Reading the globe

[World Tour](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) and Explore share the circuit points in `places.json`. These are venue references, not vehicle positions. The top and bottom ticks read latitude. The side ticks read longitude. Each value is sampled just inside the visible circular boundary using the inverse of the current projection. When you zoom, the scale describes the visible map, even if the horizon is outside the frame. The center is the camera target. The selected circuit stays marked at its own position. Use Home to recenter. The flag and label identify the destination. The route car represents the selected journey between venues. Neither map requests a ground elevation estimate. The 2027 passport is labeled separately because a past layout can differ.

## Reproducing the checks

Use the normal website build to generate `dist/pages`. Run `python -m http.server 8927 --bind 127.0.0.1 --directory dist/pages` and, in a second shell with Playwright and Chromium available, run `node tests/atlas_browser.cjs`. The suite intercepts external requests. It checks loading boundaries, part selection, camera controls, a failed module download, interrupted route selection, pole handling, time-independent historical season selection and layout at seven widths. The test browser allows software WebGL for this local content. Hardware and touch-device testing are separate.

## Using the viewer

Press Explore in 3D or tap the car. The static preview returns if the graphics context drops. Driver view and the roll hoop camera use representative positions on the selected model. Use [Cockpit](https://vivekp088.github.io/f1-race-intelligence/car/cockpit/) to locate the wheel, controls and camera housings. Paint, cameras and internals are illustrative. The reference photograph shows the race livery. Reset restores the assembled view. The old Learn assembly bookmark still works. The [tire selector](https://vivekp088.github.io/f1-race-intelligence/learn/tyres/#compounds) uses [Pirelli’s 2026 opening nominations](https://press.pirelli.com/complete-f1-tyre-range-for-the-first-three-grands-prix-of-2026/).

## Reading Driver DNA

Use Race for lap times and Season for Grand Prix finishes through the selected event. The solid and dashed traces share an axis, with the lower time or position number at the top. The table keeps missing observations and non-finishes distinct. Only matching valid observations count toward the head-to-head. A tied observation counts toward the denominator and neither driver wins it. The chart compares results in context. It cannot separate the car from its driver.

## Following a lap

[Open the Abu Dhabi reference lap](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=map&venue=23). The default Stationary camera holds a wide view as the marker moves. Drag to adjust the angle or select Orbit to rotate automatically. Labels yield to one another on small screens. Select 2D guide for the annotated layout.

Circuit 3D and Telemetry Replay show the compound when a single recorded stint matches the driver's number and lap for that event. Stint lap 1 means the first lap of that stint. A previously used set can already have mileage on it.

Longitudinal G estimates acceleration from the change in speed between the samples on either side of the current reading. We convert km/h to m/s, divide by elapsed seconds and then by 9.80665. Negative values indicate slowing. Speed alone cannot tell us the cornering load or how much the driver pressed the brake. The estimate can be noisy. It stays blank at endpoints, for invalid samples, for adjacent gaps over a second and for windows shorter than 150 ms.

Public labels use US spelling. Existing links such as `learn/tyres/`, archive keys and upstream field names remain compatible.

## Guided anatomy

[Start at the front wing](https://vivekp088.github.io/f1-race-intelligence/car/?car=amr23&view=anatomy#benchCar). Select **Next system** to follow the load path through the tires and suspension. Select **Isolate** for a closer look. The view fits the selected meshes. **Expand** opens a dialog. Escape returns focus to the viewer control. Reset returns the complete car to the showroom.

Labels follow projected vertices on the visible model groups. Small screens show just the current system during the tour. Groups can contain several parts. The leader identifies the system, not a measurement point. Internals such as the exhaust collectors, turbine, gear pairs, differential, electrical connections and radiator fins were built for this guide. Routing is illustrative. Exterior provenance for each model remains in the viewer. The [Machine Skeletons cutaway](https://machineskeletons.com/cars/formula-1-car/) is a separate visual reference. No assets from that site are included.

## Actual measurements and illustrations

The [instrument map](https://vivekp088.github.io/f1-race-intelligence/car/cockpit/#instruments) follows the six camera provisions in article C8.16 of [2026 FIA Section C, issue 19](https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_19_-_2026-06-25.pdf). Helmet footage is separate. The fourteen instrument groups include common team measurements and temporary test equipment. Markers identify functional areas. Proprietary sensor coordinates and calibrations are unavailable.

The [inspection guide](https://vivekp088.github.io/f1-race-intelligence/car/checks/) uses the 2026 São Paulo race scrutineering report for actual sampling scope and links to the individual cases. The 2026 fuel sample and plank wear thresholds differ from those in the Vettel and Hamilton cases.

Circuit 3D reads the seventh field of the saved reference lap, scales the height profile to a positive published venue range or uses the lap’s measured range in decimeters and derives ground height from nearby centerline samples. At crossings the ground follows the lower road. The timing cursor tracks the same sector progress as the car. Changing the telemetry lap retains the reference geometry. The modeled terrain outside the track is unsuitable for surveying, absolute altitude or engineering calculations.

## Optional accelerometer data

In single-lap [Telemetry](https://vivekp088.github.io/f1-race-intelligence/replay.html?session=10006&lap=24&drivers=VER,NOR), open **Compare a local accelerometer recording** under the traces. Use a comma-separated UTF-8 file with the header `session,driver,lap,t_s,longitudinal_g,lateral_g`. For that link, use session 10006, a loaded driver code and lap 24. Time is seconds from the crossing, strictly increasing within the lap. Supply signed acceleration in g, positive longitudinal for acceleration. Keep a consistent lateral convention. The file must contain 2 to 60,000 rows within ±10 g and fit in 4 MB. Crash logs are outside this scale.

CSV traces use their own timestamps. Readouts hold the preceding sample for at most one second within the recorded span. Reloading, loading another lap or removing the recording discards it. The page never uploads it. An import validates format and lap identity, leaving provenance and calibration to the provider. The default dashboard continues to label speed-derived acceleration as an estimate.
