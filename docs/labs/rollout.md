# Engineering Labs release plan

The public site starts with an empty release list. The 34 experiments open in 12 rounds. The public preview shows the next round without a date or release cadence. Private staging retains the full directory.

## Release schedule

All times are local to New York in 2027. Only the twelve numbered announcements are release events. The website targets a complete round 15 minutes before its announcement. Deployment and verification take time. Keep the public pages free of calendar text.

| Round | Date | Private checks | Merge target | Announcement | Name | IDs in release order | Experiments |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2027-01-06 | 15:30 | 15:45 | 16:00 | Aerodynamics | AERO-01, AERO-02, AERO-03 | Active wings, Wake survey, Aero upgrades |
| 2 | 2027-01-08 | 14:30 | 14:45 | 15:00 | Lap Analysis | TEL-01, TEL-02, TEL-03 | Lap delta, Braking zones, Lift and coast |
| 3 | 2027-01-11 | 08:30 | 08:45 | 09:00 | Vehicle Dynamics | DYN-01, DYN-03, DYN-04 | Suspension and ride, Tire grip, Weight transfer |
| 4 | 2027-01-14 | 15:30 | 15:45 | 16:00 | Brakes & Cooling | DYN-02, THM-01, THM-02 | Braking distance, Brake cooling, Cooling ducts |
| 5 | 2027-01-19 | 15:30 | 15:45 | 16:00 | Carbon Composites | STR-01, STR-02 | Carbon sandwich, Panel design |
| 6 | 2027-01-22 | 14:30 | 14:45 | 15:00 | Lap Simulation | SIM-01, SIM-02, SIM-04 | Racing lines, Lap time, Circuit profile |
| 7 | 2027-01-25 | 08:30 | 08:45 | 09:00 | Hybrid Energy | PWR-01, PWR-02 | Hybrid energy, Energy deployment |
| 8 | 2027-01-28 | 15:30 | 15:45 | 16:00 | Engines & Gearing | PWR-03, PWR-04, TEL-07 | Gears and acceleration, Engine eras, Engine sound |
| 9 | 2027-02-01 | 08:30 | 08:45 | 09:00 | Tires & Stint Pace | TEL-04, TEL-05, DS-04 | Tire trend, Fuel effect, Weather and tires |
| 10 | 2027-02-03 | 15:30 | 15:45 | 16:00 | Race Strategy | TEL-06, SIM-03 | Qualifying traffic, Pit strategy |
| 11 | 2027-02-05 | 14:30 | 14:45 | 15:00 | Sensors & Diagnostics | OBS-01, OBS-02, OBS-03 | Sensors to pit wall, Sensor alerts, Packet detective |
| 12 | 2027-02-09 | 15:30 | 15:45 | 16:00 | Race Data & Predictions | DS-01, DS-02, DS-03, DS-05 | Points calculator, Podium predictions, Teammate pace, Data playground |

The 3D car anatomy and V6 views are existing Garage shortcuts. The second experiment opens the wake survey in the wind tunnel. The approved source for the cards, studies and data is the [reviewed snapshot](https://github.com/Vivekp088/f1-race-intelligence/tree/8727746570da18ff0798b3cfe5970e06893c8bfa). Leave the staging PR separate.

## Release procedure

1. Verify the most recent successful Pages deployment and its actual date. Compare the live `lab-releases.json` with `data/lab-releases.json` on current main. Stop on any mismatch.
2. Start from current main. Run `python scripts/series.py --advance` in a Git checkout with the original remote. It can prepare today's complete round at the private check time. Before the merge target, only pull request builds and the local analytics-free preview command, `python scripts/build_site.py --private`, may build this candidate. Production builds always enforce the public window, including scheduled rebuilds. Leave every other file unchanged.
3. Test the exact build privately on phone and desktop. Check each newly available experiment, its controls, data, numerical examples, export, keyboard access and provenance. Check existing links, the picker and all remaining previews. Verify the two extra Garage views are separate from the count. Keep notebook downloads closed through round 11.
4. Open a dedicated pull request for this one receipt. Verify the home announcement, the correct directory card, mobile layout, reduced motion and dismissal. The release must wait for successful website and platform checks on the unchanged head and base.
5. Merge at the target time or as soon thereafter as the checks allow, before the announcement. Check the deployed receipt, new experiments, remaining previews and direct links. Aim to confirm the live site five minutes before the announcement. Report delays immediately. A missed round needs an explicit decision. Never catch up in a later slot or combine rounds.
6. A new round adds a home announcement and a directory badge for the first 48 hours of its window. Only the latest published round is eligible. Dismissal is local to the browser. Clearing site storage resets that preference. The animation cannot grant access. The five red lights illuminate one second apart, then go out together. The [FIA standing start procedure](https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_b_sporting_-_iss_06_-_2026-04-28.pdf#page=38) leaves the final pause to the starter. Both the reveal and the reaction game use a one-to-three-second random hold as a design choice. The reveal can be skipped. Reduced motion shows the finished card immediately.

## Waiting cards and Mini games

Before the first release, keep the existing Coming soon screen. The first release shows the 12 round cards, with Aerodynamics open and 11 rounds locked. Each release replaces exactly one lock with the real experiment links. A locked card shows an illustration and a team radio joke. Only its **Coming soon** badge links to Mini games. The link names the destination for screen readers. Its matching radio reply links back to that card. Direct experiment URLs and contextual links still get the named Coming soon preview. No calendar appears on these pages.

Check the active and locked counts, the two games and the return link. Search and the experiment picker use only released entries. Check that the newest badge survives clearing a filter, the home announcement disappears on Escape, and neither appears after 48 hours. The final release removes all waiting cards and radio replies.

## Shared code and data

The build selects resources from a fixed Git tree and never executes build scripts from that tree. Aero upgrades uses the shared lap calculation in round 1. The interactive lap simulator stays closed until round 6. Engine studies use the instruments interface in round 8. Weather uses the race and conditions data in round 9. Championship and prediction tools stay closed until round 12. A visitor's clock cannot open an experiment.
