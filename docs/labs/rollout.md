# Engineering Labs release plan

**Paused.** The full set is available on private staging. The owner must approve the revision and rollout before any public release. The complete staging pull request would expose every experiment if merged unchanged. Do not use it to publish the series.

## Cadence

- Pin the approved revision and first eligible Friday morning at 8 a.m. New York time. Publish one module on that date. Continue every three local calendar days, including weekends. For example, a Friday launch would be followed by Monday and Thursday. The final module is due 99 days after the first if there are no delays.
- Before enabling a schedule, build and verify a production subset. This document and the [verification tool](weekly.md) do not perform this filtering. Test the approved list against the artifact, menus, site search, picker, shared controls, direct URLs, downloads and linked lessons. Retain the existing public Garage tools. Keep all later lab experiments out of the public build.
- At each step verify the last public deployment, its recorded release history and the candidate module with its dependencies. Recheck permissions, numerical examples, input boundaries, data labels, links, exports, keyboard use, both themes and phone layouts. Run CI on the exact reviewed change. A failed check or an unapproved revision blocks publication.
- Confirm the deployed result before recording the release. Keep the last verified public version on failure. If delayed, resume with a single experiment and count three days from its actual release. Never batch missed releases or republish a working module.

## Proposed order

Each row represents a distinct requirement. Shared workspaces and shortcuts do not change the count. The module names and prerequisites come from the [register](tracker.md).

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
