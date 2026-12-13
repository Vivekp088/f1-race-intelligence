# Project website (GitHub Pages)

**F1 Race Intelligence** has two separate web experiences:

| Location | Purpose | Runtime |
| --- | --- | --- |
| Project website | Introduce the project, browse the 2027 weekend calendar, view diagrams, find installation help, and open the Wiki | Static HTML/CSS/JavaScript, hosted by GitHub Pages |
| F1 dashboard | Analyze telemetry, replay historical sessions, view available radio and timing data | Python + Streamlit, running locally or on your own server |

The static project website **does not** run Streamlit, provide live racing feeds, or display authenticated F1 account data.

## Expected website URL

https://vivekp088.github.io/f1-race-intelligence/

The public URL becomes accessible **only after GitHub Pages is enabled and the deployment succeeds**.

## One-time GitHub setup

The repository administrator must configure the publishing source:

1. Open [Repository Settings → Pages](https://github.com/Vivekp088/f1-race-intelligence/settings/pages).
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Do **not** create a new Jekyll workflow. This repository already contains the [Publish project website](../.github/workflows/pages.yml) workflow.
4. Open [Actions → Publish project website](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/pages.yml) and use **Run workflow** on `main` if a deployment did not happen automatically.
5. Check the deployment log. After a successful run, open the URL shown in the Pages settings.

Only the administrator can enable GitHub Pages; the GitHub code connection cannot change this repository setting.

## Development workflow

The public website is stored in `site/`. The build is intentionally dependency-free, except for Python 3.11, and copies verified calendar data directly from the application project.

```bash
python3 scripts/build_site.py
python3 -m http.server 8000 --directory dist/pages
```

Open http://localhost:8000. Serve it over HTTP, not from a `file://` path, because the calendar is loaded from a local JSON file.

Run the focused tests:

```bash
python3 -m unittest discover -s tests -p 'test_project_site.py' -v
node --check site/assets/site.js
```

### Layout

- `site/index.html` — accessible static page with features, architecture, calendar, installation, open-source links
- `site/assets/site.css` — responsive layout, typography, dark theme and reduced-motion settings
- `site/assets/site.js` — calendar filters, mobile navigation, OS command tabs and copy action
- `site/assets/mark.svg` — original abstract visual mark
- `site/404.html` — custom not-found page
- `scripts/build_site.py` — copies source into `dist/pages/` (ignored by Git)
- `data/calendar_2027.json` — single reviewed calendar data source shared with Streamlit
- `data/f1-2027-weekends.ics` — portable all-day calendar for 2027 race weekends
- `docs/assets/*.svg` — existing project architecture and race-weekend diagrams
- `.github/workflows/pages.yml` — build tests and Pages publishing

## Deployment and security

The CI workflow builds and checks the website on pull requests, **without deploying PR code**. Changes merged into `main` generate a Pages artifact and attempt deployment. GitHub must be configured to use GitHub Actions as the source.

The only website data is public project information and reviewed race dates. Never put F1 TV credentials, OpenF1 tokens, personal details, runtime caches, or private API keys under `site/` or in the generated Pages artifact.

The site is independent and unofficial, and links to FIA/F1 primary sources rather than copying protected PDFs or video. The static calendar does not silently scrape or change published dates. Official schedules and regulations may be revised, so check the linked sources.

## Updating the website

Edit source files in a branch, run the build and tests, and submit a pull request. Updating `data/calendar_2027.json` will update the season cards on the next deploy. The existing weekly FIA/F1 source-review workflow can flag possible changes for manual verification.

See also: [Architecture](architecture.md), [Platform setup](platforms.md), [2027 Wiki calendar](../wiki/2027-Calendar.md).
