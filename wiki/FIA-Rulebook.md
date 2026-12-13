# FIA 2027 Rulebook

The FIA publishes official Formula 1 regulations. This Wiki is a **navigation guide**, not an authorized copy of the rulebook.

The versioned reference behind this table is [data/fia_2027_reference.json](https://github.com/Vivekp088/f1-race-intelligence/blob/main/data/fia_2027_reference.json). A weekly source-review workflow flags possible newer issues for a human to check.

The following 2027 documents were listed in the [FIA regulations library](https://www.fia.com/regulations/category/110) on **12 December 2026**. Issue numbers and publication dates can change as new rules are approved.

| Section | Plain-language description | FIA issue listed on 10 Dec 2026 |
| --- | --- | --- |
| **A — General** | Definitions and general provisions | Issue 01 |
| **B — Sporting** | Competition format and sporting rules | Issue 02 |
| **C — Technical** | Car and technical requirements | Issue 05 |
| **D — Financial (Teams)** | Team financial rules | Issue 01 |
| **E — Financial (Power Units)** | Power-unit manufacturer finance rules | Issue 01 |
| **F — Operational** | Procedures and operational requirements | Issue 02 |

## Official documents

**[Browse the FIA Formula One regulations library](https://www.fia.com/regulations/category/110)**. This is the canonical place to check the current issue of Sections A–F.

**[Read the FIA's 2027 calendar confirmation](https://api.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced)** for the season's official race schedule and Sprint hosts.

**[Read 2027 race weekends on Formula1.com](https://www.formula1.com/en/racing/2027)** for the latest published dates and event-specific details.

## Understanding technical changes

```mermaid
flowchart TD
    A["FIA publishes a regulation issue"] --> B["Check issue date and section"]
    B --> C{"Relevant to analysis?"}
    C -->|Yes| D["Review code assumptions and labels"]
    C -->|No| E["Keep reference link current"]
    D --> F["Open issue with source and proposed change"]
    F --> G["Update code + tests + documentation"]
```

### Why the issue number matters

A regulation's **issue number** and **date** identify its revision. If you see an older issue linked in a race analysis or news article, check whether it has been superseded before using it.

The project does not copy or host FIA regulation PDFs. It links to the publisher's documents to preserve attribution, licensing and revision history.

Next: [[2027 Calendar]] · [[Project Status]] · [[Home]]
