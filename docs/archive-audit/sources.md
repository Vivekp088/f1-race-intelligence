# Source register · 29 December 2026

The pack directory contains 49 resources. IDs 01–07 are the seven audited inputs. IDs 08–49 are optional alternatives or cross-checks. This register records the depth of each check. Web observations reflect the content returned during review, which may be cached. They cannot certify ongoing uptime or authorize redistribution.

## Frozen inputs

For each repository we checked the archived paths and Git object IDs against the tree at the linked revision. Counts include notices and attribution files. The [lock file](../../data/archive_audit/snapshot.json) includes full revisions, dates, trees, notice paths, site file digests and the pack digest. The private output `originals.csv` carries one permanent GitHub URL, byte count, Git blob ID and SHA-256 per file.

| ID | Source and pinned tree | Files | Decision for new content |
|---|---|---:|---|
| 01 | [TracingInsights/RaceData · e3dc87c48](https://github.com/TracingInsights/RaceData/tree/e3dc87c4862e1cfeb2fbfec758233484defd3bc3) | 18 | Local. TracingInsights, jtrotman and Jolpica. CC BY-NC-SA 4.0 and [Jolpica terms](https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md). |
| 02 | [TUMFTM/f1-timing-database · 9eaad9c22](https://github.com/TUMFTM/f1-timing-database/tree/9eaad9c22780d7a2169fd4517938e9dc721d5729) | 3 | Local, separate. Technical University of Munich, Chair of Automotive Technology. CC BY-NC-SA 3.0. Retain upstream credits for Ergast and RaceFans. |
| 03 | [f1db/f1db · a30abd8c8](https://github.com/f1db/f1db/tree/a30abd8c89387ed544dcb7cd708b0ff3bd5c3005) | 78 | Hold. Credit F1DB contributors under CC BY 4.0. Local group keys stay private. Season choices cannot certify a specific car at one round. |
| 04 | [f1db/f1-circuits-svg · c1bcd6fcb](https://github.com/f1db/f1-circuits-svg/tree/c1bcd6fcb1b6fdb662136daa6bc19f3a2f870f65) | 162 | Hold. © 2024–2026 ROY Jules, [original project](https://github.com/julesr0y/f1-circuits-svg), CC BY 4.0. Confirm the layout and mark any edits. |
| 05 | [bacinger/f1-circuits · fda4a2f74](https://github.com/bacinger/f1-circuits/tree/fda4a2f74728fa033c81ba8d3b628966a4a095d2) | 4 | Hold. Preserve Tomislav Bacinger’s MIT-style notice. Recheck line variants, location and bounds. |
| 06 | [TUMFTM/racetrack-database · e59595d1f](https://github.com/TUMFTM/racetrack-database/tree/e59595d1f3573b30d1ded6a08984935b957688e0) | 52 | Hold. TUMFTM and Andressa de Paula Suiti. LGPL-3.0 repository with underlying [OpenStreetMap](https://www.openstreetmap.org/copyright) data. Review ODbL obligations. |
| 07 | [sportstimes/f1 · ac52af80a](https://github.com/sportstimes/f1/tree/ac52af80ad7233fca0eac8cf7ab0a1008ccbfb1e) | 11 | Hold dates pending confirmation. Retain the Sports Times project’s MIT notice. Affiliate data is local only. |

[Field register](../../data/archive_audit/fields.csv) · [Review method and exceptions](README.md) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) · [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)

## Optional sources

All 42 are excluded from the importer. Three returned example JSON payloads, 37 were reviewed through documentation or reference material, and two returned titles only. Entry 17 also received a [targeted timing check](fia-review.md) using six FIA reports. The five API documentation entries still need endpoint validation. No solver was installed and no Kaggle files were downloaded. Official websites are linked for verification. See [FIA website terms](https://www.fia.com/file/83930/download) and [Formula 1 guidelines](https://www.formula1.com/en/information/guidelines.4EOKE9RRqevL4niTK9kWyt).

| ID | Resource | Check | Finding and next step |
|---|---|---|---|
| 08 | [Jolpica F1](https://github.com/jolpica/jolpica-f1/blob/main/docs/README.md) | API docs | Results documentation and [terms](https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md). The sample request was unavailable. Recent RaceData records can share this lineage. |
| 09 | [F1API.dev / F1 Connect](https://f1api.dev/) | JSON sample | Retrieved a [season list](https://f1api.dev/api/seasons) with 30 championships. Check the [service terms](https://f1api.dev/terms) before using it. |
| 10 | [Kaggle · Formula 1 Race Data](https://www.kaggle.com/datasets/jtrotman/formula-1-race-data) | Title only | Dataset title resolved. Neither the file contents nor the current licence could be read independently. RaceData cites this upstream source. |
| 11 | [Kaggle · Formula 1 Race Events](https://www.kaggle.com/datasets/jtrotman/formula-1-race-events) | Title only | Dataset title resolved. File contents and current licence remain unverified. Treat as shared lineage for event records. |
| 12 | [Formula 1 results archive](https://www.formula1.com/en/results/1950/races) | Reference | Historical result page for 1950. Consult individually when a classification is disputed. |
| 13 | [STATS F1](https://www.statsf1.com/en/1978/monaco/classement.aspx) | Reference | 1978 Monaco results page. Useful as a secondary historical comparison. |
| 14 | [OldRacingCars](https://www.oldracingcars.com/f1/) | Reference | Historical car and entrant reference. Confirm the exact event before making a chassis claim. |
| 15 | [Formula 1 calendar](https://www.formula1.com/en/latest/article/official-grand-prix-start-times-for-2027-f1-season-confirmed.1rQfmyNMmlfKoSXqRXuP6G.1rQfmyNMmlfKoSXqRXuP6G) | Reference | 2027 start-time announcement. The 58-way time comparison uses two saved schedules, not an independent approval of the 62 extra starts. |
| 16 | [F1 Live Lite](https://www.formula1.com/en/timing/f1-live) | Reference | Official timing page only. No authenticated timing or redistribution test. |
| 17 | [FIA event timing](https://www.fia.com/events/fia-formula-one-world-championship/season-2025/miami-grand-prix/eventtiming-information) | Reference | Miami 2025 event timing index and [six event PDFs](fia-review.md). Checked all 17 later-lap differences and 179 candidate laps. No automated data import. |
| 18 | [FIA stewards and scrutineering](https://www.fia.com/documents/championships/championships/fia-formula-one-world-championship-14) | Reference | Decision index. Confirm the latest signed decision and document number per incident. |
| 19 | [FIA car presentations](https://www.fia.com/system/files/decision-document/2026_abu_dhabi_grand_prix_-_car_presentation_submissions.pdf#page=1) | Reference | 2026 Abu Dhabi car presentation PDF identified. A declaration does not measure pace. |
| 20 | [FIA power unit reports](https://www.fia.com/system/files/decision-document/2025_singapore_grand_prix_-_pu_elements_used_per_driver_up_to_now.pdf#page=2) | Reference | Singapore 2025 power unit document identified. Component use and penalties are different records. |
| 21 | [FIA regulations](https://www.fia.com/regulations/category/110) | Reference | Regulation index. Select the issue effective on the event date. |
| 22 | [Ask the Stewards](https://askthestewards.com/about) | Reference | Secondary decision search. Confirm against the signed FIA document. |
| 23 | [TracingInsights penalties](https://tracinginsights.com/f1/penalties-dashboard/) | Reference | Penalty dashboard. Use to discover cases, then check revisions. |
| 24 | [Pirelli motorsport reports](https://press.pirelli.com/piastris-clean-sweep-in-mclarens-second-home-race/) | Reference | Bahrain 2025 race report. Compound totals can check the event total, not individual tyre age. |
| 25 | [DHL Fastest Pit Stop Award](https://inmotion.dhl/en/formula-1/fastest-pit-stop-award) | Reference | Pit stop award page. Retain separate definitions for crew service, lane duration and strategic loss. |
| 26 | [f1pits](https://github.com/Jordan-Soria/f1pits) | Download page | R package description reviewed. Check upstream DHL rights and definitions separately. No code was run. |
| 27 | [RacingPass](https://racingpass.net/f1-gp-overtaking-season-averages-since-1984/) | Reference | Overtaking averages since 1984. Preserve the counting method before comparing totals. |
| 28 | [F1 Bytes](https://f1bytes.com/overtakes/) | Reference | Pass definitions reviewed. A change in lap order alone is insufficient. |
| 29 | [Pit Trace](https://pit-trace.com/about) | Reference | Technical declaration index. Follow the original FIA document before using a claim. |
| 30 | [PITWALL technical tracker](https://pitwalltech.com/en/about/) | Reference | Technical commentary. Keep interpretation distinct from measured performance. |
| 31 | [The Apex Guide](https://f1-circuits.com/f1-track-stats) | Reference | Track statistics reference. Check the historical course variant and lap record type. |
| 32 | [OpenStreetMap](https://www.openstreetmap.org/copyright) | Download page | Contributor attribution and database conditions reviewed. Check tile service terms separately. |
| 33 | [OpenFreeMap](https://openfreemap.org/) | API docs | Attribution and integration documentation reviewed. A style URL returned JSON metadata only. Tile requests were not tested. |
| 34 | [Open Topo Data](https://www.opentopodata.org/) | JSON sample | Public [elevation example](https://api.opentopodata.org/v1/ned10m?locations=39.747114,-104.996334) returned an OK result with a dataset, coordinates and numeric elevation. No track survey. |
| 35 | [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) | Download page | DEM product catalogue. Record surface model, resolution, acquisition and licence before use. |
| 36 | [USGS 3DEP](https://www.usgs.gov/faqs/what-types-elevation-datasets-are-available-what-formats-do-they-come-and-where-can-i-download) | Download page | US elevation product and download guidance. No local track elevations imported. |
| 37 | [Open-Meteo archive](https://open-meteo.com/en/docs/historical-weather-api) | JSON sample | An [archive example](https://archive-api.open-meteo.com/v1/archive?end_date=2026-12-26&hourly=temperature_2m&latitude=52.52&longitude=13.41&start_date=2026-12-12) had 360 matching UTC timestamp and temperature slots. [Terms](https://open-meteo.com/en/terms) apply. |
| 38 | [Meteostat](https://meteostat.net/docs/data/bulk) | Download page | Bulk schemas and [licensing](https://meteostat.net/docs/license) reviewed. Preserve flags for modeled substitutes. |
| 39 | [NOAA Global Hourly](https://www.ncei.noaa.gov/products/land-based-station/integrated-surface-database) | Download page | Hourly station catalogue. Validate station moves and quality flags before drawing conclusions. |
| 40 | [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/request/download.phtml) | Download page | Observation query form. Check station identity and overlap with other archives. |
| 41 | [NASA POWER](https://power.larc.nasa.gov/docs/services/api/temporal/hourly/) | API docs | Hourly service reference. No usable sample response. Check time standard before matching. |
| 42 | [Copernicus ERA5](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels?tab=overview) | Download page | Dataset page and grid description. May overlap with Open-Meteo model inputs. |
| 43 | [US National Weather Service](https://www.weather.gov/documentation/services-web-api) | API docs | API guide and point-to-grid examples. No usable forecast sample returned. |
| 44 | [Wikidata](https://www.wikidata.org/wiki/Help%3AData_access) | API docs | Entity-access documentation. The sample returned metadata only. Media licences are separate. |
| 45 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons%3AReusing_content_outside_Wikimedia/en) | Download page | File reuse guidance. Assess each item and original author independently. |
| 46 | [TUM race simulation](https://github.com/TUMFTM/race-simulation) | Model docs | Repository documentation only. Requires model inputs, reproducible seeds and a comparison baseline. |
| 47 | [TUM lap-time simulation](https://github.com/TUMFTM/laptime-simulation) | Model docs | Repository documentation only. Compare against physical limits and disclose assumptions. |
| 48 | [Fastest-lap](https://github.com/juanmanzanero/fastest-lap) | Model docs | Solver repository documentation only. Validate the model and review asset rights separately. |
| 49 | [PERRINN F1 study](https://luke.cfd/2017-perrinn-f1-car/) | Model docs | CFD study page only. Verify any individual mesh or CAD licence before reuse. |
