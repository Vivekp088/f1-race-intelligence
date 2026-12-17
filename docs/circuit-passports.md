# Circuit, driver and team passports

## Circuit viewer

Open a circuit from the calendar, globe, circuit passport or the venue panel in Race Workspace. The default view combines turns and sectors. Each can be isolated, and the timing line and pit route can be switched off independently. Zoom with the buttons or focus the drawing and use +, − and 0. Drag or use the arrow keys to pan after zooming.

Each entry of [layouts.js](../site/assets/layouts.js) follows calendar order and records the reference year, driver, lap, stop lap, three sector traces, splits, turn labels and marker coordinates. [guide.js](../site/assets/guide.js) draws SVG from that local data. The first view of the calendar still uses the lightweight F1DB outlines.

- Track lengths, published corner counts and records come from [F1 Circuits](https://f1-circuits.com/f1-track-stats).
- Race samples and timing are from TracingInsights for [2021](https://github.com/TracingInsights/2021) in Portimão and Istanbul, [2026](https://github.com/TracingInsights/2026) in Madrid and [2025](https://github.com/TracingInsights/2025) elsewhere. The reference lap can differ from the race being explored and from the upcoming configuration.
- For each Grand Prix, the Race directory contains corner data and per-driver lap times and telemetry. Cut the racing line at S1 and S1 + S2 elapsed time, interpolating XY between samples. The chequered stripe joins the two ends of that timed lap. Split times describe that lap only.
- The pit trace joins recorded in-lap and out-lap locations between the pit timestamps. PIT IN and PIT OUT indicate timing points. They do not establish physical lane boundaries or speed-limit signs.
- FastF1/MultiViewer corner labels are attached to the closest point on the recorded line, with separate leader lines for legibility. Hungary includes 1A and 12A. Madrid has no corner file with numbered locations, so the 22 bends were matched manually to the [Madring diagram](https://f1-circuits.com/circuits/madring). These are timing visualizations, not surveyed coordinates.
- Sprint indicators on the calendar and globe use the published weekend flag. Historical indicators use the corresponding F1DB event and OpenF1 session ID.

## Grid archive

Each shareable profile uses year, view and id in the URL. For example, grid/?year=2024&view=teams&id=ferrari opens the 2024 Ferrari team. A driver who changed teams during the year appears in both lineups.

[seasons.json](../site/grid/seasons.json) adapts F1DB v2026.23.0 standings, race results, drivers and constructors, © F1DB contributors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Championship points include Sprint points. Wins, podiums, pole positions and fastest laps are Grand Prix results. Career totals run through 2026, even when viewing an earlier season. Constructor history follows F1DB identities.

Only the selected season's portrait file is loaded. Each entry contains a presentation class, original image URL, WebP thumbnail and a separate high-resolution portrait path. The full-size portrait loads on selection. Sources include [Formula 1](https://www.formula1.com/en/drivers), [Haas](https://www.haasf1team.com/season/team/ryo-hirakawa) and [TracingInsights](https://github.com/TracingInsights). Some drivers appear in another season's suit, including de Vries in 2022 and Colapinto in 2025. Standings and passports share the latest archived mark for each constructor identity. Earlier entries retain the final mark of their own era. For example, Kick Sauber uses the 2025 badge and Audi uses its 2026 badge. The raw year-specific standings manifest remains available. Image and trademark rights remain with their owners.
