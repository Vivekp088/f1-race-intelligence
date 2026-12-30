# Engineering Labs release plan

The public site starts with an empty release list. The 34 experiments open in 12 groups. The public preview shows the next group without a date or release cadence. Private staging retains the full directory.

## Release schedule

Start at 8 a.m. in `America/New_York` on Tuesday, January 5, 2027. Release one complete group every three local calendar days, including weekends. If delayed, allow at least three local calendar days from the actual previous release. Skip catch-up batches. These are the earliest dates.

| Group | Date | Name | IDs in release order | Experiments |
| ---: | --- | --- | --- | --- |
| 1 | 2027-01-05 | Aerodynamics | AERO-01, AERO-02, AERO-03 | Active wings, Wake survey, Aero upgrades |
| 2 | 2027-01-08 | Lap Analysis | TEL-01, TEL-02, TEL-03 | Lap delta, Braking zones, Lift and coast |
| 3 | 2027-01-11 | Vehicle Dynamics | DYN-01, DYN-03, DYN-04 | Suspension and ride, Tire grip, Weight transfer |
| 4 | 2027-01-14 | Brakes & Cooling | DYN-02, THM-01, THM-02 | Braking distance, Brake cooling, Cooling ducts |
| 5 | 2027-01-17 | Carbon Composites | STR-01, STR-02 | Carbon sandwich, Panel design |
| 6 | 2027-01-20 | Lap Simulation | SIM-01, SIM-02, SIM-04 | Racing lines, Lap time, Circuit profile |
| 7 | 2027-01-23 | Hybrid Energy | PWR-01, PWR-02 | Hybrid energy, Energy deployment |
| 8 | 2027-01-26 | Engines & Gearing | PWR-03, PWR-04, TEL-07 | Gears and acceleration, Engine eras, Engine sound |
| 9 | 2027-01-29 | Tires & Stint Pace | TEL-04, TEL-05, DS-04 | Tire trend, Fuel effect, Weather and tires |
| 10 | 2027-02-01 | Race Strategy | TEL-06, SIM-03 | Qualifying traffic, Pit strategy |
| 11 | 2027-02-04 | Sensors & Diagnostics | OBS-01, OBS-02, OBS-03 | Sensors to pit wall, Sensor alerts, Packet detective |
| 12 | 2027-02-07 | Race Data & Predictions | DS-01, DS-02, DS-03, DS-05 | Points calculator, Podium predictions, Teammate pace, Data playground |

The 3D car anatomy and V6 views are existing Garage shortcuts. The second experiment opens the wake survey in the wind tunnel. The approved source for the cards, studies and data is the [reviewed snapshot](https://github.com/Vivekp088/f1-race-intelligence/tree/8727746570da18ff0798b3cfe5970e06893c8bfa). Leave the staging PR separate.

## Release procedure

1. Verify the most recent successful Pages deployment and its actual date. Compare the live `lab-releases.json` with `data/lab-releases.json` on current main. Stop on any mismatch.
2. Start from current main. Run `python scripts/series.py --advance` in a Git checkout with the original remote. It proposes one append to the receipt with the next group's IDs in order, all dated today in New York. CI checks the complete group, base receipt, date and interval. Leave every other file unchanged.
3. Test the exact build privately on phone and desktop. Check each newly available experiment, its controls, data, numerical examples, export, keyboard access and provenance. Check existing links, the picker and all remaining previews. Verify the two extra Garage views are separate from the count. Keep notebook downloads closed through group 11.
4. Open a dedicated pull request. After all checks pass on the exact head and the base is still current, merge that single receipt change. Verify the Pages job, live receipt, newly opened experiments and closed previews. Stop and report any failure before the next release.

## Shared code and data

The build selects resources from a fixed Git tree and never executes build scripts from that tree. Aero upgrades uses the shared lap calculation in group 1. The interactive lap simulator stays closed until group 6. Engine studies use the instruments interface in group 8. Weather uses the race and conditions data in group 9. Championship and prediction tools stay closed until group 12. A visitor's clock cannot open an experiment.
