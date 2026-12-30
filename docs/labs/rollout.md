# Engineering Labs release plan

The public website launches with an empty release list. The Labs link opens a starting-grid preview. Keep the full staging PR separate. The production build uses the reviewed tree at `8727746570da18ff0798b3cfe5970e06893c8bfa`.

## Cadence

The first module, Active wings (`AERO-01`), is scheduled for Tuesday, January 5, 2027 at 8 a.m. New York time. Run once every three local calendar days at 8 a.m. in `America/New_York`, including weekends. The 34th scheduled slot is Wednesday, April 14, 2027. If a release is delayed, count three days from its actual release. Never batch missed releases.

1. Check production `lab-releases.json` against the main branch and confirm the last Pages deployment was successful.
2. Branch from current main. Run `python scripts/series.py --advance` in a Git checkout with the original remote. It proposes just one entry in `data/lab-releases.json`. The GitHub build checks the approved order, today's date, the previous list and the minimum interval.
3. Build and verify the exact output, menu, picker, deep links, downloads and shared controls. Run the candidate on a phone and desktop, check numerical examples, input limits, exports, keyboard access and provenance. No deployment on a failed check.
4. Open a dedicated PR, verify checks on that revision and merge only that entry. Check the Pages job, deployed receipt and experiment. Report failures and stop further releases until the problem is resolved.

The website imports selected resources from a fixed Git tree only at build time. It never executes the staging build code. The public menu can preview upcoming names. Experiments do not unlock from a visitor's clock. Shared math files support multiple studies. The schedule governs access to the working website, not the visibility of development source on GitHub.

## Approved order


Each row represents a distinct requirement. Shared workspaces and shortcuts do not change the count. The dependency column describes shared teaching material.

| Step | Earliest day | Experiment | Requires |
| ---: | ---: | --- | --- |
| 1 | 0 | AERO-01 · Active aerodynamics simulator | Foundation |
| 2 | 3 | AERO-02 · Virtual wind tunnel and wake visualization | AERO-01 |
| 3 | 6 | TEL-01 · Delta-time and mini-sector analyzer | Foundation |
| 4 | 9 | TEL-02 · Braking zone and corner performance | Foundation |
| 5 | 12 | TEL-03 · Lift-and-coast detector | Foundation |
| 6 | 15 | DYN-02 · Braking physics simulator | Foundation |
| 7 | 18 | DYN-03 · Tire grip and friction ellipse | Foundation |
| 8 | 21 | DYN-04 · Weight transfer and vehicle balance | Foundation |
| 9 | 24 | DYN-01 · Ride-height and suspension dynamics | Foundation |
| 10 | 27 | TEL-04 · Tire degradation laboratory | Foundation |
| 11 | 30 | TEL-05 · Fuel-effect sensitivity estimator | TEL-04 |
| 12 | 33 | PWR-01 · Hybrid energy recovery and battery SoC | DYN-02 |
| 13 | 36 | PWR-03 · Gear ratio and acceleration simulator | Foundation |
| 14 | 39 | SIM-01 · Racing-line optimizer | Foundation |
| 15 | 42 | SIM-02 · Quasi-steady-state lap time simulator | SIM-01, DYN-03, AERO-01 |
| 16 | 45 | SIM-04 · Circuit performance profiling | SIM-01, TEL-02 |
| 17 | 48 | AERO-03 · Hypothetical aero upgrade development | AERO-01, SIM-02 |
| 18 | 51 | PWR-02 · Energy deployment optimizer | PWR-01, SIM-02 |
| 19 | 54 | SIM-03 · Race Strategy Simulator 2.0 | TEL-04 |
| 20 | 57 | TEL-06 · Qualifying traffic optimizer | Foundation |
| 21 | 60 | THM-01 · Brake thermal management and heat transfer | DYN-02 |
| 22 | 63 | THM-02 · Cooling duct and thermal design trade-offs | THM-01, AERO-02 |
| 23 | 66 | STR-01 · Composite sandwich structures and structural FEA | Foundation |
| 24 | 69 | STR-02 · Structural optimization and materials comparison | STR-01 |
| 25 | 72 | OBS-01 · Sensor atlas and telemetry pipeline | Foundation |
| 26 | 75 | OBS-02 · Real-time-style telemetry anomaly detection | OBS-01 |
| 27 | 78 | OBS-03 · Telemetry reliability and incident investigation | OBS-02 |
| 28 | 81 | TEL-07 · Engine frequency and RPM analyzer | Foundation |
| 29 | 84 | PWR-04 · Engine technology through the eras | Foundation |
| 30 | 87 | DS-01 · Championship recalculator | Foundation |
| 31 | 90 | DS-03 · Explainable driver performance | Foundation |
| 32 | 93 | DS-04 · Weather and circuit condition analysis | Foundation |
| 33 | 96 | DS-02 · Podium prediction and model evaluation | Foundation |
| 34 | 99 | DS-05 · Motorsport data playground and project notebooks | Foundation |
