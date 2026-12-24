# F1 Explained

Build with Python 3.11 using `python scripts/build_site.py`. Serve `dist/pages` with a static HTTP server. Learn uses the existing base path. Each slug produces its own index file and canonical URL. The home page leads to Chapters, Glossary, Watch along and Analyze. Visitors can start with any chapter. The browser stores only the versioned chapter IDs and reading preference. Reset clears those two keys. The recommendation is written to a local text download.

## Data and artwork

| Input | Application | Limits |
| --- | --- | --- |
| [F1DB](https://github.com/f1db/f1db) v2026.23.0, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Existing season catalogue, adapted results, starting grid | Use session IDs to match races |
| [F1 circuits SVG](https://github.com/f1db/f1-circuits-svg), Roy Jules, CC BY 4.0 | Existing Bahrain outline with CSS zoom | Schematic only |
| [OpenF1](https://openf1.org/docs/) | Existing saved laps and stints for 9693, 10006 and 10014. Saved session 11436 car samples on lap 24 | Sampling gaps, missing weather and messages. See provider terms before redistribution |
| [FIA](https://www.fia.com/regulation/category/110) and linked Formula 1 guides | Standard 2025 and 2026 full field and full points only | Excludes shortened races, local exceptions and later seasons |
| Project artwork | Owner supplied racing-line mark, monochrome vectors redrawn from the approved reference, original car schematic | No official affiliation or endorsement |
| Manrope, Space Grotesk and IBM Plex Mono | Local Latin WOFF2 from Fontsource | [SIL Open Font License notices](../site/assets/evolution/LICENSES.txt) |

The tyre crossover, pit window and practice tower are exercises with explicit assumptions. The replay uses the existing timing model. Read the on-screen timing limitations before interpreting a driver's location. A recorded result cannot establish a hypothetical outcome.

## Verification

Run `node --test tests/learn.test.cjs` and `node tests/learn_browser.cjs` with Playwright on NODE_PATH after the website build. Set LEARN_BROWSER to firefox or webkit to repeat with those installed engines. SHOTS can point to an existing directory for captures. To extend the course, update the local lesson registry, interaction and tests together. Check the rules before adding another season.
