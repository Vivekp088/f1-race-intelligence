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

Every 2027 Grand Prix calendar card includes a **stationary reference track outline** and the race's FIA-confirmed start time. A timezone selector switches between **US Eastern (ET), India (IST), Australia (Sydney), and the venue's local time**. Select **Compare world times** on any card to see the same event in all four zones and the associated date (which may change after midnight).

- **Official publication:** [F1 start times, 9 December 2026](https://www.formula1.com/en/latest/article/official-grand-prix-start-times-for-2027-f1-season-confirmed.1rQfmyNMmlfKoSXqRXuP6G)
- **Single calendar source:** `data/calendar_2027.json` stores official local starts, venue IANA time zones, and validated UTC timestamps.
- **Track visuals:** `site/assets/tracks/` contains 24 edited silhouettes derived from [ROY Jules / f1-circuits-svg](https://github.com/f1db/f1-circuits-svg), under CC BY 4.0. See [attribution](legal/THIRD_PARTY_NOTICES.md).
- **Tests:** `tests/test_2027_timezones.py` checks every UTC conversion and daylight-saving transitions; `tests/season_utils.test.cjs` checks browser rendering logic.

The track illustrations are reference configurations from the available source catalog, not claims of final 2027 homologation. The existing iCalendar export contains all-day weekend dates; it is **not** a race-start reminder calendar. Session times may be revised by organizers.

## Website source

| Path | Responsibility |
| --- | --- |
| `site/index.html` | Homepage content and navigation |
| `site/assets/site.css` | Responsive design and accessibility styling |
| `site/assets/site.js` | Calendar search, filters, navigation, and install-command tabs |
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
