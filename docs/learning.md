# F1 Explained

## From the tunnel to a pit stop

Follow [practice runs](https://vivekp088.github.io/f1-race-intelligence/learn/practice-runs/), [scrutineering](https://vivekp088.github.io/f1-race-intelligence/car/checks/) and [the pit wall](https://vivekp088.github.io/f1-race-intelligence/learn/pit-wall/). The diagrams separate pressure sampling, legality checks and the order of a stop. The 2025 China examples use that season’s FIA limits. The links on each page identify the source and season.

[Compare a saved lap](https://vivekp088.github.io/f1-race-intelligence/replay.html?session=11436&lap=24&drivers=VER,PIA,ANT,RUS,NOR). Select **Longitudinal G** to plot acceleration and braking. The calculation uses changes in recorded speed divided by elapsed time and standard gravity. Gaps in coverage stay blank. The public samples do not include a dedicated accelerometer channel. [TracingInsights](https://tracinginsights.com/analysis/peak-g-forces/) also describes derived G values. No lateral or vertical loads are inferred here.

Use the Units selector in Race Studio or Telemetry to change displayed speed, supported distance readouts and temperatures. The preference is stored locally when available. Original data, calculations, published rules, track specifications and source documents keep their original units.

Build with Python 3.11 using `python scripts/build_site.py`. Serve `dist/pages` with a static HTTP server. Learn uses the existing base path. Each slug produces its own index file and canonical URL. Search or read any of the twelve articles. The glossary and all explanations remain readable without scripts. Optional investigations under `learn/practice/` use JavaScript and keep progress on the device.

## Publishing and compatibility

The source `site/index.html` supplies shared sections. Serve **dist/pages**, where `scripts/reference.py` publishes the small home page and moves the original widgets into Calendar, Explore, Analyze and Resources. The generated fragment map forwards bookmarked sections with their query strings. Edit article text and references in `site/learn/articles.json`. Do not edit generated HTML.

After building, run `node tests/learn_browser.cjs` with Playwright Chromium installed. Repeat with LEARN_BROWSER set to firefox and webkit. The suite also reads the articles with JavaScript disabled.

## Data and artwork

| Input | Application | Limits |
| --- | --- | --- |
| [F1DB](https://github.com/f1db/f1db) v2026.23.0, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Existing season catalogue, adapted results, starting grid | Use session IDs to match races |
| [F1 circuits SVG](https://github.com/f1db/f1-circuits-svg), Roy Jules, CC BY 4.0 | Existing Bahrain outline with CSS zoom | Schematic only |
| [OpenF1](https://openf1.org/docs/) | Existing saved laps and stints for 9693, 10006 and 10014. Saved session 11436 car samples on lap 24 | Sampling gaps, missing weather and messages. See provider terms before redistribution |
| [FIA](https://www.fia.com/regulation/category/110) and linked Formula 1 guides | Standard 2025 and 2026 full field and full points only | Excludes shortened races, local exceptions and later seasons |
| Project artwork | Owner supplied racing-line mark, monochrome vectors redrawn from the approved reference, original car schematic | No official affiliation or endorsement |
| Barlow Condensed, Manrope, Space Grotesk and IBM Plex Mono | Local Latin WOFF2 from Fontsource | [SIL Open Font License notices](../site/assets/evolution/LICENSES.txt) |

The tyre crossover, pit window and practice tower are exercises with explicit assumptions. The replay uses the existing timing model. Read the on-screen timing limitations before interpreting a driver's location. A recorded result cannot establish a hypothetical outcome.

## Verification

Run `node --test tests/learn.test.cjs` and `node tests/learn_browser.cjs` with Playwright on NODE_PATH after the website build. Set LEARN_BROWSER to firefox or webkit to repeat with those installed engines. SHOTS can point to an existing directory for captures. To extend the course, update the local lesson registry, interaction and tests together. Check the rules before adding another season.

## Checking the Bahrain tire study

The [tire comparison](https://vivekp088.github.io/f1-race-intelligence/learn/tyres/#stint-lab) opens on lap 36. Both drivers changed sets for lap 33. Count laps on the set, including prior use, before interpreting the 0.378 s difference. Ambient conditions, traffic and fuel can also change pace.

1. Use a local checkout of [TracingInsights’ 2025 archive](https://github.com/TracingInsights-Archive/2025/tree/f7a5324cae589ecdbfbf15a114b784dec180b1f6) at the linked revision. Preserve source bytes, including line endings.
2. Run `python -m scripts.bahrain_tires /path/to/2025`. Review changes to `data/bahrain-tires.json` including its input hashes. The extract contains position, track temperature, new-set status, pit and reliability flags, first-lap time and a digest for each driver.
3. Run `python scripts/build_site.py` and `python -m unittest discover -s tests -p test_project_site.py`. Building needs no external feed. OpenF1 session 10014 supplies the race times, compounds and initial set ages. The build checks lap number, compound, age and time against the archive digest. All 1,108 lap times after the opening lap agree to one millisecond. All 20 opening laps differ, so the comparison shows both values and suppresses the delta.
4. In the browser choose SAI and a lap beyond 45. There is no complete row for that car. Pit laps, Safety Car laps and unreliable times also suppress the pace delta. Source samples can agree even if both providers draw from a common timing feed.

See [data credits](../site/assets/evolution/LICENSES.txt) and the [archive license](../site/assets/evolution/tracing-LICENSE.txt). GP Tempo, F1 Insight Hub and F1 Cosmos are linked for comparison only. The browser never downloads their data. R&D covers selected rule changes with historical references and a separate, illustrative lap-time calculation. The [facts collection](https://vivekp088.github.io/f1-race-intelligence/learn/facts/) reuses photos from the season archive and adds original schematic drawings.
