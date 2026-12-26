# Exploring the car and season

The [car guide](https://vivekp088.github.io/f1-race-intelligence/car/) is static HTML. The 3D viewer loads only on request. Rotate with a pointer or the arrow keys, use plus and minus to zoom, or choose a preset. Try isolating the suspension before moving the assembly slider. Reset restores the initial view. The system descriptions remain available if the renderer cannot start.

## What the model represents

The viewer uses an independent **2025 McLaren MCL39** reconstruction by shunqi, adapted by LibreCorsa with a steering wheel by DeX. See [credits, changes and CC BY 4.0 terms](../site/assets/evolution/LICENSES.txt). The source metadata and [asset register](https://github.com/librecorsa/librecorsa/blob/main/CREDITS.md) identify the model. No game code, audio or original team paint is included. The atlas groups surfaces by material and movable part. Its power unit, cooling and brake details and the distances parts travel are teaching illustrations. Do not measure dimensions from this mesh.

Download [LC25](https://librecorsa.org/cars/lc25-r2/model/lc25.glb) as `lc25.glb`. The converter verifies SHA-256 `fb4111f4d4e6dff2999654740a600af29b003d86ce6e79626cb42a091c6160a0`. With meshoptimizer 0.24.0 available to Node, run `node scripts/prepare_formula.mjs lc25.glb site/assets/evolution/formula.glb`. Render the poster with `blender -b -t 4 --python scripts/atlas_still.py`. No third-party runtime requests are required.

## Reading the globe

[World Tour](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) and Explore share the circuit points in `places.json`. These are venue references, not vehicle positions. The top and bottom ticks read latitude. The side ticks read longitude. Each value is sampled just inside the visible circular boundary using the inverse of the current projection. When you zoom, the scale describes the visible map, even if the horizon is outside the frame. The center is the camera target. The selected circuit stays marked at its own position. Use Home to recenter. Terrain data, where available, is an Open-Meteo estimate. The 2027 passport is labeled separately because a past layout can differ.

## Reproducing the checks

Use the normal website build to generate `dist/pages`. Run `python -m http.server 8927 --bind 127.0.0.1 --directory dist/pages` and, in a second shell with Playwright and Chromium available, run `node tests/atlas_browser.cjs`. The suite intercepts external requests. It checks loading boundaries, part selection, camera controls, a failed module download, interrupted route selection, pole handling, time-independent historical season selection and layout at seven widths. The test browser allows software WebGL for this local content. Hardware and touch-device testing are separate.

## Using the viewer

Press Explore in 3D or tap the car. The static preview returns if the graphics context drops. The five views share one camera and one assembly. Reset restores the assembled view. The old Learn assembly bookmark still works. The tyre selector uses [Pirelli’s 2026 opening nominations](https://press.pirelli.com/complete-f1-tyre-range-for-the-first-three-grands-prix-of-2026/).

## Reading Driver DNA

Use Race for lap times and Season for Grand Prix finishes through the selected event. The solid and dashed traces share an axis, with the lower time or position number at the top. The table keeps missing observations and non-finishes distinct. Only matching valid observations count toward the head-to-head. A tied observation counts toward the denominator and neither driver wins it. The chart compares results in context. It cannot separate the car from its driver.
