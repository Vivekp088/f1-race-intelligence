# Project website

**Live site:** https://vivekp088.github.io/f1-race-intelligence/

The GitHub Pages website introduces F1 Race Intelligence, displays the reviewed 2027 calendar, and links to the documentation and source code. The analysis dashboard is a separate Python/Streamlit application.

| Experience | Purpose | Location |
| --- | --- | --- |
| Project website | Features, calendar, diagrams, installation links | [GitHub Pages](https://vivekp088.github.io/f1-race-intelligence/) |
| Documentation | Setup, architecture, and contributor guides | [Documentation hub](README.md) |
| Community Wiki | Season references, FIA links, and data-flow diagrams | [GitHub Wiki](https://github.com/Vivekp088/f1-race-intelligence/wiki) |
| Analysis dashboard | Timing, replay, telemetry, and race analysis | Run locally using [installation instructions](getting-started.md) |

## 2027 Circuit Explorer

Every 2027 Grand Prix calendar card includes a **stationary reference track outline** and the race's FIA-confirmed start time. A grouped **city dropdown** offers 30 major cities across the United States, Canada, India, Australia, Europe, Asia, and the Pacific, plus local circuit time. The default is New York / New Jersey. Each card and the featured schedule display times for the selected city; a compact **Compare popular cities** expander is optional. The countdown shows the next published Grand Prix start.

- **Official publication:** [F1 Grand Prix, qualifying, and Sprint times, 9 December 2026](https://www.formula1.com/en/latest/article/official-grand-prix-start-times-for-2027-f1-season-confirmed.1rQfmyNMmlfKoSXqRXuP6G)
- **Single calendar source:** `data/calendar_2027.json` stores official local starts, venue IANA time zones, and validated UTC timestamps.
- **Track visuals:** `site/assets/tracks/` contains 24 edited silhouettes derived from [ROY Jules / f1-circuits-svg](https://github.com/f1db/f1-circuits-svg), under CC BY 4.0. See [attribution](legal/THIRD_PARTY_NOTICES.md).
- **Tests:** `tests/test_2027_timezones.py` checks every UTC conversion and daylight-saving transitions; `tests/season_utils.test.cjs` checks browser rendering logic.

**Per-session reminders:** In the selected race's schedule, **Add to calendar** downloads a time-zone-independent UTC `.ics` event with a 30-minute reminder. These contain the confirmed *start*; the calendar event duration is a placeholder, not an official finish time. The separate whole-season `.ics` export is still all-day weekends. We display published Sprint and qualifying starts and derive their event date from the standard Saturday-before-race slot (Friday night for Las Vegas); check the official schedule before travel. Session times may change.

The track illustrations are reference configurations from the available source catalog, not claims of final 2027 homologation.

## Website source

| Path | Responsibility |
| --- | --- |
| `site/index.html` | Homepage content and navigation |
| `site/assets/site.css` | Responsive design and accessibility styling |
| `site/assets/site.js` | City picker, countdown, session reminders, calendar filters, and installation tabs |
| `site/assets/season-utils.js` | Time-zone conversion, city list, event selection, and UTC calendar exports |
| `site/assets/mark.svg` | Project visual mark |
| `data/calendar_2027.json` | Reviewed season dates shared with the dashboard |
| `data/f1-2027-weekends.ics` | All-day calendar download |
| `docs/assets/` | Architecture and session-timeline illustrations |
| `scripts/build_site.py` | Static build into `dist/pages/` |
| `.github/workflows/pages.yml` | Test and deploy the site through GitHub Actions |

The generated `dist/` directory is not committed. Website assets are copied from their maintained sources at build time.

## Preview locally

Requires Python 3.11:

```bash
python3 scripts/build_site.py
python3 -m http.server 8000 --directory dist/pages
```

Open **http://localhost:8000**. Use a local HTTP server rather than opening `index.html` directly because the calendar loads JSON.

Run checks:

```bash
python3 -m unittest discover -s tests -p 'test_project_site.py' -v
node --check site/assets/site.js
```

## Publish changes

1. Edit the source files on a feature branch.
2. Build and test locally, then open a pull request.
3. GitHub Actions checks the site on the pull request without deploying it.
4. Once merged into `main`, the [website workflow](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/pages.yml) automatically builds and publishes the update.

See [deployment history](https://github.com/Vivekp088/f1-race-intelligence/deployments) and [GitHub Pages settings](https://github.com/Vivekp088/f1-race-intelligence/settings/pages) for operational details.

## Content and security

The public website contains reviewed project information and calendar dates, **not** live timing or authenticated F1 data. Never commit API secrets, session cookies, local caches, or licensed broadcast media. Check the [official Formula 1 calendar](https://www.formula1.com/en/racing/2027) and [FIA regulations](https://www.fia.com/regulations/category/110) before updating verified source material.

See [Architecture](architecture.md) and [Development](development.md).
