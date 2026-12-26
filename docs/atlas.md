# Exploring the car and season

The [car guide](https://vivekp088.github.io/f1-race-intelligence/car/) is static HTML. The 3D viewer loads only on request. Rotate with a pointer or the arrow keys, use plus and minus to zoom, or choose a preset. Try isolating the suspension before moving the assembly slider. Reset restores the initial view. The system descriptions remain available if the renderer cannot start.

## What the model represents

The exterior is adapted from [Tevy’s Open-Wheel Formula Car v1](https://tevy.dev/models/formula-car) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The atlas uses the model geometry with new paint materials. The driver, cockpit, halo and wings come from the generic source. The internal engine, brake, radiator, electronics, transmission and suspension illustrations show relationships. They do not document a team design. Blueprint labels project mesh vertices and assign separate rows at the edges. Quoted wheelbase limits come from the linked FIA articles. No dimensions are inferred from screen pixels.

The source SHA-256 is `2ab5f663afa09effe72e049c60f00f3e06d488f0007ba628f53d06c56ea98722`. With Three.js 0.180.0 installed for the build, run `node scripts/prepare_formula.mjs lod0.glb site/assets/evolution/formula.glb`. This decodes meshopt, retains quantized positions and normals, and strips external texture and decoder requirements. The runtime reader supports only this checked geometry. Run `blender -b -t 4 --python scripts/atlas_still.py` to regenerate the no-WebGL illustration. No external model request runs in a visitor’s browser.

## Reading the globe

[World Tour](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) and Explore share the circuit points in `places.json`. These are venue references, not vehicle positions. The top and bottom ticks read latitude. The side ticks read longitude. Each value is sampled just inside the visible circular boundary using the inverse of the current projection. When you zoom, the scale describes the visible map, even if the horizon is outside the frame. The center is the camera target. The selected circuit stays marked at its own position. Use Home to recenter. Terrain data, where available, is an Open-Meteo estimate. The 2027 passport is labeled separately because a past layout can differ.

## Reproducing the checks

Use the normal website build to generate `dist/pages`. Run `python -m http.server 8927 --bind 127.0.0.1 --directory dist/pages` and, in a second shell with Playwright and Chromium available, run `node tests/atlas_browser.cjs`. The suite intercepts external requests. It checks loading boundaries, part selection, camera controls, a failed module download, interrupted route selection, pole handling, time-independent historical season selection and layout at seven widths. The test browser allows software WebGL for this local content. Hardware and touch-device testing are separate.

## Using the viewer

Press Open interactive model or tap the car. The static preview returns if the graphics context drops. The five views share one camera and one assembly. Reset restores the assembled view. The old Learn assembly bookmark still works. The tyre selector uses [Pirelli’s 2026 opening nominations](https://press.pirelli.com/complete-f1-tyre-range-for-the-first-three-grands-prix-of-2026/).

## Reading Driver DNA

Use Race for lap times and Season for Grand Prix finishes through the selected event. The solid and dashed traces share an axis, with the lower time or position number at the top. The table keeps missing observations and non-finishes distinct. Only matching valid observations count toward the head-to-head. A tied observation counts toward the denominator and neither driver wins it. The chart compares results in context. It cannot separate the car from its driver.
