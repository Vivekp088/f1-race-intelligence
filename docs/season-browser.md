# Race archive and replay

See the [historical archive audit](archive-audit/README.md) for the pinned data sources, comparison tests and unresolved joins. The offline audit leaves live and saved timing unchanged.

The calendar previews the 2027 season. Race pace, At the finish and Replay use completed races from 2023–2026. The selectors share the same 93 sessions. Each one uses an OpenF1 session and meeting key so races in Miami, Austin and Las Vegas stay separate.

## Sources

- [F1DB](https://github.com/f1db/f1db) v2026.23.0, © F1DB contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The catalogue and results CSV adapt the driver, race and race result tables. Each race was matched to a unique OpenF1 race within one day of its event date. A gap in seconds is available only for timed results. A lap deficit or retirement stays separate.
- [OpenF1](https://openf1.org/docs/) sessions, laps, stints, car data and location. Timing snapshots include 104,280 lap records and 5,422 stint records. These counts include rows with missing fields. The home pace chart requires eight timed laps after excluding pit exits, times outside 50–250 seconds and laps above 115% of the driver's initial median. The workspace provides additional filters.
- [F1 Circuits](https://f1-circuits.com/f1-track-stats) supplies circuit statistics for all 24 rounds. Miles use 1.609344 km per mile. The [circuit and grid passports](circuit-passports.md) use local timing traces, numbered corners, season results and portraits.
- Inter and Barlow Condensed are embedded in the font stylesheet. See [font licenses](../site/assets/font-licenses.txt).

## Reproducible checks

Run the site build and then the archive tests with Node 22 or newer.

```sh
python scripts/build_site.py
node --test tests/season_archive.js
```

To repack saved OpenF1 data, provide a directory of raw JSON responses named laps<ID> and stints<ID>, with the session key in place of <ID>. Use the laps and stints endpoints filtered by session_key. Run `python scripts/pack_timing.py DIRECTORY`. Review the generated manifest and remove unreferenced chunks before committing. The packer stores durations as milliseconds and preserves empty fields. Browsers without gzip stream support use the OpenF1 API.

## Replay

### Single lap

Yas Marina 2026, lap 24, includes saved OpenF1 samples for VER, PIA, ANT, RUS and NOR. Other laps and drivers require OpenF1 coverage. Each driver's lap starts at zero. The worker returns speed, gear, RPM, throttle, brake and available DRS readings. Brake is binary. Boost is unavailable. Silences over one second blank the readings.

The marker integrates the car's speed over time using the trapezoid rule, with distance rescaled at each available sector boundary. The speed chart and driver readings come from telemetry. A car's marker is a reconstruction on a reference lap.

### Ghost race

Choose two to five drivers and a first and last lap. The browser uses archived timestamps on one race clock. A late arrival at the first selected lap waits for its crossing. If a driver retires, the marker ends at the last completed lap. A race with fewer than two timed selections prompts a change of driver or lap range. The time in the shared link is seconds from the beginning of this selection.

- Lap starts, durations, sector splits, pit-out flags and tyre stints come from OpenF1. The archive supplements incomplete or misordered opening records at [Suzuka and Monaco 2024](https://github.com/TracingInsights/2024) and [Miami 2025](https://github.com/TracingInsights/2025) with [opening laps](../site/assets/openings.js) from TracingInsights. The stored fields are driver number, lap number, UTC start in milliseconds, duration, three sector times in seconds and a pit-out flag. Suzuka's second lap uses the first lap's end to include the race interruption.
- The renderer samples reference progress at 41 points per sector. If sector splits are missing it uses reference sector proportions. Pit-out flags identify the preceding in-lap. Movement through the pit lane uses reference geometry. Nearby dots are separated slightly for legibility. Positions and pit transit times between checkpoints are illustrative. Laps longer than 400 seconds have a skip option and no moving marker.
- Order reflects the selected cars. Gaps are taken at the last common lap crossing before post-race penalties. Closest battle ranks pairs by absolute crossing gap and starts eight seconds before the first car crosses. This can include a close finish without an overtake. The lap-time graph limits the vertical range to keep slow laps from flattening the field. Squares mark clipped values.
- [Reference geometry](../site/assets/reference.js) supplements the [circuit passports](circuit-passports.md) with Imola, Barcelona and Zandvoort from 2025 and Sepang from 2026. The Sepang feed wraps on the back straight. The timed path is aligned to the main straight and the pit path and bends are manually registered against the [circuit diagram](https://www.sepangcircuit.com/media/wysiwyg/pdf/Daily_Safety_Briefing.pdf#page=3). Historical track configurations may differ from the reference year.

Use Space to play or pause away from form controls. The left and right arrows step one second in Single Lap or ten seconds in Ghost Race. Choose a tyre stint or click a chart to seek. Follow a driver with the camera selector.

## Power BI

In the workspace, open **Power BI** to download results and the currently loaded lap table. Import the CSV as Results or use Results.pq in a blank query after the site is deployed. Add each expression from Measures.dax separately. Use Season and Venue slicers, Driver as a category and Places gained as a value. To compare against a lap export, join on a combination of Session and Driver. Keep GapSeconds nullable to exclude missing time gaps from averages.

### Reading the driver instruments

[Compare Verstappen and Norris at Suzuka](https://vivekp088.github.io/f1-race-intelligence/replay.html?session=10006&lap=24&drivers=VER,NOR) on lap 24 of the 2025 Japanese Grand Prix. Scrub from the start through the first ten seconds. Compare when the rear wing opens on each car. Use the DRS trace to see where the reported flap state changes. The horizontal axis measures elapsed time from each driver's lap start. The drivers can be at different points on the circuit.

The speed arc runs from 0 to 450 km/h. The segmented strip uses 0 to 15,000 rpm as a fixed visual scale across drivers. Its color bands do not predict a shift point. Sector numbers show the recorded split times in seconds for the entire lap. The highlighted sector follows the replay clock. A dash marks missing data. Brake is binary. An asterisk flags full throttle with braking in the same source sample. That combination is present in the saved data and cannot establish actual brake pressure or pedal technique.

[OpenF1 car data](https://openf1.org/docs/#car-data) supplies the two saved Suzuka traces. The file assets/suzuka-10006-24.json stores the date, speed, rpm, brake, gear, throttle and DRS codes for session 10006. Driver 1 has 336 samples from the window 05:40:01.349–05:41:33.640 UTC on 6 April 2025. Driver 4 has 338 from 05:40:03.474–05:41:36.191 UTC. The time windows come from the recorded lap starts and durations.

For pre-2026 sessions, codes 10, 12 and 14 indicate open DRS, 0 and 1 indicate closed, and 8 means eligible. Eligibility alone does not count as open on the trace. Unrecognized codes remain blank. The 2026 dashboard omits DRS and indicates that energy deployment is unavailable. Throttle, gear and acceleration cannot establish deployment. The 3D reference laps omit RPM and DRS samples. Load a recorded session through the lap picker for additional channels where available. Full-race ghost playback uses sector timing and keeps the timing display.
