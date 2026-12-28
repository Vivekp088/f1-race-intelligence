# Garage and Race Studio review

The comparison uses the published source at `816d78d` and the proposed build. Chromium ran in light mode at 1808 × 900 and dark mode at 390 × 900. The telemetry images show just the instrument panel.

| Task | Before | After |
| --- | --- | --- |
| Reach Workspace, Replay and Telemetry | [Studio](before34-studio1808.jpg) | [Shared tools](after34-studio1808.jpg) |
| Expand a five-driver lap | [Split chart](before34-telemetry1808.jpg) | [Chart and controls together](after34-telemetry1808.jpg) |
| Find a historical race on a phone | [Workspace](before34-workspace390.jpg) | [Race picker](after34-workspace390.jpg) |
| Inspect the car | [Car atlas](before34-garage1808.jpg) | [Garage](after34-garage1808.jpg) · [Mobile](after34-garage390.jpg) |

See the [roll hoop view](after34-onboard1808.jpg) and the [FIA inspection guide](after34-inspection1808.jpg). The onboard perspective is an illustration. No onboard footage is used.

## Reproduce the checks

1. Build the Pages site. Run the browser tests in the Pages workflow. The 52 public HTML routes plus eight alternate Studio views and three additional replay and car states were resized in both themes. At 320, 390, 844, 915, 1025, 1051, 1170, 1430, 1808, 2048 and 2560 CSS pixels, no page exceeded the viewport width. At 1808 the main tools occupied 1700 pixels between two 54 pixel gutters.
2. Select session 11436, lap 24 and VER, PIA, ANT, RUS and NOR. Open Telemetry and pause. Switch to US units. All five cards show mph. Choose Longitudinal G and expand. The trace stays under its channel selector. Estimated G uses recorded speed changes. Missing samples stay blank.
3. Open the wind tunnel with reduced motion enabled. Start airflow, change the speed to 40 m/s, then pause. The reference pressure reads 960 Pa. Switch to Driver view and Roll hoop camera.
4. Open the workspace archive. Select another race and check the Studio destination. Open Resources to find the walkthroughs.

Browser emulation and software WebGL do not establish frame rate, thermal behavior or touch performance on a physical phone. Those checks remain open in [issue 43](https://github.com/Vivekp088/f1-race-intelligence/issues/43).
