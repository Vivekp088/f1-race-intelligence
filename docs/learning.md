# F1 Explained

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
