# Exploring the car and season

The [car guide](https://vivekp088.github.io/f1-race-intelligence/learn/car/#assembly) is static HTML. The 3D viewer loads only on request. Rotate with a pointer or the arrow keys, use plus and minus to zoom, or choose a preset. Try isolating the suspension before moving the assembly slider. Reset restores the initial view. The system descriptions remain available if the renderer cannot start.

## What the model represents

The geometry in `site/assets/evolution/car.js` is original. Parametric surfaces describe the body envelope. Component groups separate along mechanical axes. This approach keeps selectable groups independent of external assets and reuses the local [Three.js distribution and license](../site/assets/three-license.txt). No manufacturer geometry, dimensional claims, simulated airflow or impact predictions are included. The simplified mechanical connections illustrate the 2022–25 generation. Regulatory references use the [2025 technical regulations, issue 3](https://www.fia.com/sites/default/files/documents/fia_2025_formula_1_technical_regulations_-_issue_03_-_2025-04-07.pdf).

## Reading the globe

[World Tour](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) and Explore share the circuit points in `places.json`. These are venue references, not vehicle positions. The top and bottom ticks read latitude. The side ticks read longitude. Each value is sampled just inside the visible circular boundary using the inverse of the current projection. When you zoom, the scale describes the visible map, even if the horizon is outside the frame. The center is the camera target. The selected circuit stays marked at its own position. Use Home to recenter. Terrain data, where available, is an Open-Meteo estimate. The 2027 passport is labeled separately because a past layout can differ.

## Reproducing the checks

Use the normal website build to generate `dist/pages`. Run `python -m http.server 8927 --bind 127.0.0.1 --directory dist/pages` and, in a second shell with Playwright and Chromium available, run `node tests/atlas_browser.cjs`. The suite intercepts external requests. It checks loading boundaries, part selection, camera controls, a failed module download, interrupted route selection, pole handling, time-independent historical season selection and layout at seven widths. The test browser allows software WebGL for this local content. Hardware and touch-device testing are separate.
