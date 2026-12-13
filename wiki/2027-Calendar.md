# 2027 Formula 1 Calendar

**24 Grands Prix • 10 Sprint weekends • 22 countries.** The FIA approved this schedule in September 2026. The published weekend dates were reviewed on **12 December 2026**.

**Pre-season testing:** Bahrain, **24–27 February 2027**.

| Round | Grand Prix | Weekend (2027) | Format |
| ---: | --- | --- | --- |
| 1 | Bahrain | 12–14 Mar | **Sprint** |
| 2 | Saudi Arabia | 19–21 Mar | — |
| 3 | Australia | 02–04 Apr | **Sprint** |
| 4 | Japan | 09–11 Apr | **Sprint** |
| 5 | China | 16–18 Apr | — |
| 6 | Miami | 30 Apr–02 May | — |
| 7 | Canada | 21–23 May | **Sprint** |
| 8 | Monaco | 04–06 Jun | **Sprint** |
| 9 | Portugal | 18–20 Jun | — |
| 10 | Great Britain | 02–04 Jul | **Sprint** |
| 11 | Austria | 09–11 Jul | — |
| 12 | Belgium | 23–25 Jul | — |
| 13 | Hungary | 30 Jul–01 Aug | — |
| 14 | Italy | 03–05 Sep | **Sprint** |
| 15 | Spain | 10–12 Sep | — |
| 16 | Azerbaijan | 24–26 Sep | — |
| 17 | Türkiye | 01–03 Oct | — |
| 18 | Singapore | 08–10 Oct | — |
| 19 | United States | 22–24 Oct | — |
| 20 | Mexico | 29–31 Oct | — |
| 21 | Brazil | 05–07 Nov | **Sprint** |
| 22 | Las Vegas | 18–20 Nov | — |
| 23 | Qatar | 03–05 Dec | **Sprint** |
| 24 | Abu Dhabi | 10–12 Dec | **Sprint** |

## Interactive calendar

The Streamlit application includes a **2027 Calendar & FIA Rules** page with a timeline, filters and a downloadable all-day `.ics` calendar.

- [Verified data file](https://github.com/Vivekp088/f1-race-intelligence/blob/main/data/calendar_2027.json)
- [Official Formula 1 2027 calendar](https://www.formula1.com/en/racing/2027)
- [FIA confirmation (16 September 2026)](https://api.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced)

## Season flow

```mermaid
flowchart LR
    A["Feb: Bahrain testing"] --> B["Mar–May: Opening races"]
    B --> C["Jun–Jul: European rounds"]
    C --> D["Sep–Oct: Autumn rounds"]
    D --> E["Nov–Dec: Championship finale"]
```

## Notes on date accuracy

The table above lists **race-weekend dates**. Grand Prix start times were subsequently published by Formula 1 on **9 December 2026**. Open the [public 2027 Circuit Explorer](https://vivekp088.github.io/f1-race-intelligence/#season) to choose from 30 major cities grouped by region, including US, Indian and Australian cities, or use circuit-local time. Grand Prix, qualifying and Sprint starts use local daylight-saving rules and show the correct date when a session falls after midnight.

- [Official 2027 Grand Prix start times](https://www.formula1.com/en/latest/article/official-grand-prix-start-times-for-2027-f1-season-confirmed.1rQfmyNMmlfKoSXqRXuP6G)
- Circuit references are static, recolored CC BY 4.0 silhouettes (© ROY Jules); final layouts may change.
- The full-season iCalendar file remains **all-day weekend events**. Individual Grand Prix, qualifying and Sprint events now provide timed `.ics` reminders with a 30-minute alert. Calendar event end times are only placeholder durations; verify dates before travel.

Next: [[FIA Rulebook]] · [[How It Works]] · [[Home]]
