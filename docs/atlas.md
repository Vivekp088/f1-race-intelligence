# Exploring the car and season

The [car guide](https://vivekp088.github.io/f1-race-intelligence/car/) is static HTML. The default landing page waits for a tap. A year link opens that model directly. Rotate with a pointer or the arrow keys, use plus and minus to zoom, or choose a preset. Try isolating the suspension before moving the assembly slider. Reset restores the initial view. The system descriptions remain available if the renderer cannot start.

## What the model represents

The viewer uses an independent **2025 McLaren MCL39** reconstruction by shunqi, adapted by LibreCorsa with a steering wheel by DeX. See [credits, changes and CC BY 4.0 terms](../site/assets/evolution/LICENSES.txt). The source metadata and [asset register](https://github.com/librecorsa/librecorsa/blob/main/CREDITS.md) identify the model. No game code, audio or original team paint is included. The atlas groups surfaces by material and movable part. Its power unit, cooling and brake details and the distances parts travel are teaching illustrations. Do not measure dimensions from this mesh.

Download [LC25](https://librecorsa.org/cars/lc25-r2/model/lc25.glb) as `lc25.glb`. The converter verifies SHA-256 `fb4111f4d4e6dff2999654740a600af29b003d86ce6e79626cb42a091c6160a0`. With meshoptimizer 0.24.0 available to Node, run `node scripts/prepare_formula.mjs lc25.glb site/assets/evolution/formula.glb`. Render the poster with `blender -b -t 4 --python scripts/atlas_still.py`. No third-party runtime requests are required.

## Studying different seasons

Choose [2016](../site/assets/evolution/2016.jpg), 2020, 2023 or 2026 to load a procedural illustration in `heritage.js`. The illustrations compare wing, cockpit, floor and wheel layouts. They use independent geometry and simplified colors. For instance, the open cockpit predates the halo. Use the 2025 option to inspect the licensed mesh. The internal parts in every view are schematic.

Choose **Isolate** to start at the power unit or open a component guide and select **Isolate in 3D** after starting the viewer. Each of the eleven diagrams also works without WebGL. **Reset** restores the original camera and visibility.

[Wind tunnel](https://vivekp088.github.io/f1-race-intelligence/car/?car=2025&view=tunnel#assembly) illustrates airflow paths over a rolling road. The animation runs briefly, respects reduced motion and has no numerical CFD interpretation. The [testing limits](https://vivekp088.github.io/f1-race-intelligence/learn/engineer/#tunnel) use the first three 2026 testing periods. The [one-lap undercut](https://vivekp088.github.io/f1-race-intelligence/learn/strategy/#simulation) assumes equal pit losses. A positive answer means the modeled gain exceeds the gap and the time lost to traffic and warm-up.

## Reading the globe

[World Tour](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) and Explore share the circuit points in `places.json`. These are venue references, not vehicle positions. The top and bottom ticks read latitude. The side ticks read longitude. Each value is sampled just inside the visible circular boundary using the inverse of the current projection. When you zoom, the scale describes the visible map, even if the horizon is outside the frame. The center is the camera target. The selected circuit stays marked at its own position. Use Home to recenter. The flag and label identify the destination. The route car represents the selected journey between venues. Neither map requests a ground elevation estimate. The 2027 passport is labeled separately because a past layout can differ.

## Reproducing the checks

Use the normal website build to generate `dist/pages`. Run `python -m http.server 8927 --bind 127.0.0.1 --directory dist/pages` and, in a second shell with Playwright and Chromium available, run `node tests/atlas_browser.cjs`. The suite intercepts external requests. It checks loading boundaries, part selection, camera controls, a failed module download, interrupted route selection, pole handling, time-independent historical season selection and layout at seven widths. The test browser allows software WebGL for this local content. Hardware and touch-device testing are separate.

## Using the viewer

Press Explore in 3D or tap the car. The static preview returns if the graphics context drops. The six views share one camera and one assembly. Reset restores the assembled view. The old Learn assembly bookmark still works. The tire selector uses [Pirelli’s 2026 opening nominations](https://press.pirelli.com/complete-f1-tyre-range-for-the-first-three-grands-prix-of-2026/).

## Reading Driver DNA

Use Race for lap times and Season for Grand Prix finishes through the selected event. The solid and dashed traces share an axis, with the lower time or position number at the top. The table keeps missing observations and non-finishes distinct. Only matching valid observations count toward the head-to-head. A tied observation counts toward the denominator and neither driver wins it. The chart compares results in context. It cannot separate the car from its driver.

## Following a lap

[Open the Abu Dhabi reference lap](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=map&venue=23). The default Stationary camera holds a wide view as the marker moves. Drag to adjust the angle or select Orbit to rotate automatically. Labels yield to one another on small screens. Select 2D guide for the annotated layout.

Circuit 3D and Telemetry Replay show the compound when a single recorded stint matches the driver's number and lap for that event. Stint lap 1 means the first lap of that stint. A previously used set can already have mileage on it.

Longitudinal G estimates acceleration from the change in speed between the samples on either side of the current reading. We convert km/h to m/s, divide by elapsed seconds and then by 9.80665. Negative values indicate slowing. Speed alone cannot tell us the cornering load or how much the driver pressed the brake. The estimate can be noisy. It stays blank at endpoints, for invalid samples, for adjacent gaps over a second and for windows shorter than 150 ms.

Public labels use US spelling. Existing links such as `learn/tyres/`, archive keys and upstream field names remain compatible.
