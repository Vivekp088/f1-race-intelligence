# Race archive and replay

The calendar previews the 2027 season. Race pace, At the finish and Replay use completed races from 2023–2026. The selectors share the same 93 sessions. Each one uses an OpenF1 session and meeting key so races in Miami, Austin and Las Vegas stay separate.

## Sources

- [F1DB](https://github.com/f1db/f1db) v2026.23.0, © F1DB contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The catalogue and results CSV adapt the driver, race and race result tables. Each race was matched to a unique OpenF1 race within one day of its event date. A gap in seconds is available only for timed results. A lap deficit or retirement stays separate.
- [OpenF1](https://openf1.org/docs/) sessions, laps, stints, car data and location. Timing snapshots include 104,280 lap records and 5,422 stint records. These counts include rows with missing fields. The home pace chart requires eight timed laps after excluding pit exits, times outside 50–250 seconds and laps above 115% of the driver's initial median. The workspace provides additional filters.
- [F1 Circuits](https://f1-circuits.com/f1-track-stats) supplies circuit statistics for all 24 rounds. Miles use 1.609344 km per mile. The viewer loads the publisher's numbered diagrams on request. The two historical Formula 1 diagrams for [Portimão](https://www.formula1.com/en/racing/2021/portugal) and [Istanbul](https://www.formula1.com/en/racing/2021/turkey) show their 2021 layouts. None of the diagrams certify a future race configuration. If an image fails, the viewer identifies the local outline and keeps the source link.
- Inter and Barlow Condensed are embedded in the font stylesheet. See [font licenses](../site/assets/font-licenses.txt).

## Reproducible checks

Run the site build and then the archive tests with Node 22 or newer.

```sh
python scripts/build_site.py
node --test tests/season_archive.js
```

To repack saved OpenF1 data, provide a directory of raw JSON responses named laps<ID> and stints<ID>, with the session key in place of <ID>. Use the laps and stints endpoints filtered by session_key. Run `python scripts/pack_timing.py DIRECTORY`. Review the generated manifest and remove unreferenced chunks before committing. The packer stores durations as milliseconds and preserves empty fields. Browsers without gzip stream support use the OpenF1 API.

## Replay

Yas Marina 2026, lap 24, includes saved samples for VER, PIA, ANT, RUS and NOR. Other laps and drivers need provider coverage. The clock aligns each driver's recorded lap start. Missing samples over a second leave a blank reading. Brake is binary. OpenF1 does not report boost. The map uses location samples and does not interpolate vehicle positions.

## Power BI

In the workspace, open **Power BI** to download results and the currently loaded lap table. Import the CSV as Results or use Results.pq in a blank query after the site is deployed. Add each expression from Measures.dax separately. Use Season and Venue slicers, Driver as a category and Places gained as a value. To compare against a lap export, join on a combination of Session and Driver. Keep GapSeconds nullable to exclude missing time gaps from averages.
