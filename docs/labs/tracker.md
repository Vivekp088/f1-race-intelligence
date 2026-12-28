# Module register

Revision 2.0.0 · 34 requirements in eight domains. Read with the [source register](sources.md) and [phase gates](README.md). “Tested” refers to local checks. See the linked PR for CI status and [verification record](verification.md) for screenshots. Public deployment requires owner review. No work in this register is live on main.

## Phase 1

|ID · module|Requires|Model|Source or input|Limit|Status · checks|Review · public deployment|Remaining|
|---|---|---|---|---|---|---|---|
|TEL-01 · Delta-time and mini-sector analyzer|Foundation|Distance quadrature and Δt(u)|Replay · Suzuka and Yas|Reference sector paths, clock gaps|Tested · Zero, additivity, timing holes passed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staged privately, public release held|Device review, approval, hosted parity|
|TEL-02 · Braking zone and corner performance|Foundation|Brake hysteresis, average Δv/Δt|Replay · Suzuka and Yas|No pressure, GPS or lateral g|Tested · Fixture bounds and channel loss passed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staged privately, public release held|Device review, approval, hosted parity|
|TEL-03 · Lift-and-coast detector|Foundation|Timed threshold to next brake|Replay · Suzuka and Yas|Ambiguous intent, coarse samples|Tested · Labeled coast, masks and cutoff sweep passed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staged privately, public release held|Device review, approval, hosted parity|
|TEL-04 · Tire degradation laboratory|Foundation|Median pair slope with leave-one-out range|Bahrain · TracingInsights and OpenF1|Pace includes traffic and fuel|Tested · Known slope and SciPy cross-check passed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staged privately, public release held|Device review, approval, hosted parity|
|TEL-05 · Fuel-effect sensitivity estimator|TEL-04|Assumed burn × mass penalty plus pace trend|Bahrain · same stint|Age and fuel confounded|Tested · Injected trend and nonidentifiability passed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staged privately, public release held|Device review, approval, hosted parity|
|DYN-02 · Braking physics simulator|Foundation|Midpoint drag quadrature plus closed form|Original SI scenario|Constant grip on a level road|Tested · Domain, units and logarithmic solution passed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staged privately, public release held|Device review, approval, hosted parity|

## Phase 2

|ID · module|Requires|Model|Source or input|Limit|Status · checks|Review · public deployment|Remaining|
|---|---|---|---|---|---|---|---|
|AERO-01 · Active aerodynamics simulator|Foundation|½ρv²A times coefficient|FIA and assumed coefficients|No team polars|Tested · force scaling, balance, version|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Review schematic trim response|
|AERO-02 · Virtual wind tunnel and wake visualization|AERO-01|Parametric cross sections|Garage · prescribed field|No CFD or measured wake|Tested · symmetry, decay and 2D fallback|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Review interaction on hardware|
|DYN-01 · Ride-height and suspension dynamics|Foundation|Damped mass ODE|Fixed step RK4 and sine road|Prescribed force, no contact model|Tested · Free decay, RK4 and bounds|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|DYN-03 · Tire grip and friction ellipse|Foundation|Combined friction ellipse|Illustrative loads|No measured tire curves|Tested · Origin and combined saturation|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|DYN-04 · Weight transfer and vehicle balance|Foundation|Quasi-static force moments|Vehicle geometry scenario|No compliance model|Tested · Static split, total force and lift|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|PWR-01 · Hybrid energy recovery and battery SoC|DYN-02|Efficiency and SoC balance|FIA limits and test speed trace|Actual deployment unknown|Tested · Charge bounds, recovery, DC energy|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|PWR-03 · Gear ratio and acceleration simulator|Foundation|Wheel torque and velocity steps|Illustrative torque map|Shift model uncalibrated|Tested · Torque, power, ratios and speed|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|THM-01 · Brake thermal management and heat transfer|DYN-02|Heat balance with radiation|Original annulus and heat pulses|No real disc inputs|Tested · Newton cooling, heat balance and time steps|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|STR-01 · Composite sandwich structures and structural FEA|Foundation|Laminate matrices and beam deflection|NASA RP-1351 and TU Delft|1D bending only, no failure check|Tested · Mirrored B matrix, beam and four meshes|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|OBS-01 · Sensor atlas and telemetry pipeline|Foundation|Ordered stream adapter|Garage and Replay|Generic zones and public channels|Tested · Disorder, gaps and sample windows|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|

## Phase 3

|ID · module|Requires|Model|Source or input|Limit|Status · checks|Review · public deployment|Remaining|
|---|---|---|---|---|---|---|---|
|TEL-06 · Qualifying traffic optimizer|Foundation|Bounded release search|FIA Japan 2025 Q3 durations and hypothetical releases|Missing positions|Tested · Conflict fixture, session cutoff and limited confidence|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|AERO-03 · Hypothetical aero upgrade development|AERO-01, SIM-02|Coefficient sweep and Pareto frontier|TUM lap simulation|Hypothetical gains|Proposed · not run|No PR · unscheduled|Implement and test · Baseline invariance and domains|
|PWR-02 · Energy deployment optimizer|PWR-01, SIM-02|Constrained energy allocation|TUM lap simulation|No team SoC|Tested · Budgets and even-plan comparisons|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|SIM-01 · Racing-line optimizer|Foundation|Closed curvature optimization|Original analytic courses · TUM method reference|Discrete family, assumed widths|Tested · Closure, circle, width and ranking|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|SIM-02 · Quasi-steady-state lap time simulator|SIM-01, DYN-03, AERO-01|Forward and reverse speed passes|TUM lap simulation|No validated calibration|Tested · Straight, circle and four mesh sizes|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|SIM-03 · Race Strategy Simulator 2.0|TEL-04|Paired seeded Monte Carlo|Bahrain 2025 Piastri stint archive and TUM method|Counterfactual traffic|Tested · Paired strategy identity, dry compounds, seeds and bounds|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|SIM-04 · Circuit performance profiling|SIM-01, TEL-02|Curvature and braking indices|Passport and TUM tracks|Resolution-dependent|Tested · 24 routes, missing geometry and unit check|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|THM-02 · Cooling duct and thermal design trade-offs|THM-01, AERO-02|Heat transfer and pressure loss|Dittus–Boelter and Darcy–Weisbach|Ideal tube, no CFD|Tested · Heat balance, pressure work and correlation range|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|STR-02 · Structural optimization and materials comparison|STR-01|Stiffness-to-mass Pareto sweep|NASA material references|Elastic deflection only|Tested · Identity, feasible set and Pareto order|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|OBS-02 · Real-time-style telemetry anomaly detection|OBS-01|Median rules vs Isolation Forest|Suzuka 2025 OpenF1 archive and scikit-learn|No failure diagnosis|Tested · Time split, deterministic rebuild, controls, injection labels and threshold ties|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|

## Phase 4

|ID · module|Requires|Model|Source or input|Limit|Status · checks|Review · public deployment|Remaining|
|---|---|---|---|---|---|---|---|
|TEL-07 · Engine frequency and RPM analyzer|Foundation|STFT and harmonic tracking|Local synthetic tones · SciPy|Ambiguous firing harmonics|Tested · Five cylinder counts, shifts, ambiguity and local WAV rejection|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|PWR-04 · Engine technology through the eras|Foundation|Era filters and rule lookup|FIA and Garage catalog|Variable source coverage|Tested · 77 catalog keys, two V layouts and 1956 missing engine|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
|DS-01 · Championship recalculator|Foundation|Season scoring with countback|F1DB and FIA|Exceptions and penalties|Proposed · not run|No PR · unscheduled|Implement and test · Official seasons and ties|
|DS-02 · Podium prediction and model evaluation|Foundation|Logistic baseline with time split|F1DB and scikit-learn|Pre-race availability|Proposed · not run|No PR · unscheduled|Implement and test · Chronological holdout and calibration|
|DS-03 · Explainable driver performance|Foundation|Matched pace statistics|Driver DNA and OpenF1|Teammate confounding|Proposed · not run|No PR · unscheduled|Implement and test · Sample overlap and small groups|
|DS-04 · Weather and circuit condition analysis|Foundation|UTC joins and coverage|FastF1 and Open-Meteo|Reanalysis resolution|Proposed · not run|No PR · unscheduled|Implement and test · Missingness and clock offsets|
|DS-05 · Motorsport data playground and project notebooks|Foundation|Bounded query over curated samples|F1DB and Jupyter|Dataset permissions|Proposed · not run|No PR · unscheduled|Implement and test · Execute notebook and verify fixtures|
|OBS-03 · Telemetry reliability and incident investigation|OBS-02|Deterministic jitter and recovery|Replay and injected events|Missing data ambiguous|Tested · Deterministic packet loss, holds, pair coverage and replay|[#63](https://github.com/Vivekp088/f1-race-intelligence/pull/63) · staging only|Device review, approval and hosted parity|
