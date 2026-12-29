# F1 Race Intelligence

Explore the 2027 race calendar, official FIA references, system diagrams, installation guides, and open-source development notes.

> Independent open-source project. Not affiliated with, sponsored by, or endorsed by Formula 1, Formula One Management, F1 TV or the FIA. Data and trademarks remain with their owners.

**[Project website](https://vivekp088.github.io/f1-race-intelligence/)** · [Source code](https://github.com/Vivekp088/f1-race-intelligence) · [Report an issue](https://github.com/Vivekp088/f1-race-intelligence/issues)

## Explore

| Start here | What you'll find |
| --- | --- |
| [[Race Studio]] | Direct the field, fly over Austin, test a pit call and replay the title race |
| [[Engineering Labs]] | Review the six telemetry and braking experiments |
| [[2027 Calendar]] | All 24 Grand Prix weekends, 10 Sprint locations and pre-season testing |
| [[FIA Rulebook]] | Find the current sporting, technical, operational and financial regulations |
| [[How It Works]] | A visual map of the data sources, applications, and race-weekend timeline |
| [[Data Sources]] | FastF1, OpenF1, optional timing feeds, accuracy and access |
| [[Install and Run]] | Windows, macOS, Linux and virtual machines |
| [[Contribute]] | Forks, issues, pull requests, tests and security |
| [[Project Status]] | What is working, still experimental and not independently verified |

## Race-weekend universe

```mermaid
flowchart LR
    A["The 2027 Season"] --> B["Pick a Grand Prix"]
    B --> C["Live or historical data"]
    C --> D["Replay · Timing · Tyres · Radio"]
    D --> E["Compare · Understand · Explore"]
    E --> B
```

## Source-of-truth policy

**Published race dates:** [Official Formula 1 calendar](https://www.formula1.com/en/racing/2027) and [FIA announcement](https://api.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced).

**Regulations:** [FIA Formula One regulations library](https://www.fia.com/regulations/category/110), which may publish newer issues after a Wiki page was last reviewed.

**Calendar last manually checked:** 12 December 2026. Dates, race times, and documents can change. Verify current details with the official publisher before relying on them.

## Open source

The source code is published at [Vivekp088/f1-race-intelligence](https://github.com/Vivekp088/f1-race-intelligence). See the repository's [README](https://github.com/Vivekp088/f1-race-intelligence#readme) and [Contributing Guide](https://github.com/Vivekp088/f1-race-intelligence/blob/main/.github/CONTRIBUTING.md).

## F1 Explained

[Read F1 Explained](https://vivekp088.github.io/f1-race-intelligence/learn/) to see how a start, a tyre change or a slower sector affects the result. Each article links to its sources. [Follow the pit stops](https://vivekp088.github.io/f1-race-intelligence/learn/watch-along/) or [try an investigation](https://vivekp088.github.io/f1-race-intelligence/learn/practice/) in your browser.
