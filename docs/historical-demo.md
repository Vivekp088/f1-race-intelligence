# Historical Race Explorer (v0.2)

**Public browser demo:** https://vivekp088.github.io/f1-race-intelligence/demo/

**Streamlit entrypoint:** `historical_demo.py`

This is a separate, credential-free entrypoint for exploring real, completed Formula 1 races through OpenF1's public historical API. It does **not** use F1 TV cookies, passwords, paid live-feed access, or copyrighted race video.

## Explore a race

1. Open the [public browser demo](https://vivekp088.github.io/f1-race-intelligence/demo/), or start the Streamlit app.
2. Select a completed Grand Prix. Presets include Bahrain 2024 and Australia, Bahrain and Japan 2025.
3. Select **Load historical race**. Data is requested when you click; the app does not preload large races.
4. Compare two drivers using the same numbered laps. Review sector durations, tyre stints, and available race-control events.

The browser demo runs on GitHub Pages and retrieves historical data directly from OpenF1. It may be unavailable during provider outages, browser CORS restrictions, or rate limiting.

The Streamlit app uses a one-hour server-side cache to avoid unnecessary repeat requests. Its provider requests have bounded timeouts and retry handling for transient server errors.

## Launch Streamlit locally

From the repository root, install dependencies using [the platform guide](platforms.md), then:

```bash
.venv/bin/python -m streamlit run historical_demo.py
```

On Windows, use:

```powershell
.\.venv\Scripts\python.exe -m streamlit run historical_demo.py
```

This entrypoint is independent of the experimental F1-account timing system and requires no additional environment variables.

## Deploy Streamlit Community Cloud

The standalone Python app is ready for independent hosting, but it has **not** been deployed to Streamlit Community Cloud as part of this repository change. Only the repository owner can connect/authorize their Community Cloud account and choose a public app URL.

1. Sign in to [Streamlit Community Cloud](https://share.streamlit.io/) and connect the GitHub account that owns this repository.
2. Choose **Create app** or **Deploy**, selecting the existing GitHub repository.
3. Repository: `Vivekp088/f1-race-intelligence`.
4. Branch: `main`.
5. Main file path: `historical_demo.py`.
6. Choose a public app URL in the Streamlit deployment interface. Keep **secrets empty**; the historical explorer needs none.
7. Launch, load a completed historical race, and check the app logs and mobile layout.
8. Once the URL is verified, link it in the project website, README, and Wiki.

See [Streamlit's official deployment instructions](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy).

Do **not** point a public Launch button to a guessed `.streamlit.app` URL. Until this is deployed, the project website's Launch button opens the fully public GitHub Pages browser explorer.

## Consistent race data contract

The Python service `services/historical_demo.py` produces one `RaceSnapshot` for each session:

| Field | Description |
| --- | --- |
| `session_key` | Single OpenF1 session identifier used for every endpoint |
| `year`, `grand_prix`, `date_start` | Event identity and timestamp |
| `fetched_at` | Last successful provider fetch, in UTC |
| `drivers` | Driver number, code, name and team |
| `laps` | Valid driver/lap pairs with recorded duration and available sectors |
| `stints` | Published compound and lap boundaries, without guessed end laps |
| `events` | Published race-control messages in UTC order |
| `warnings` | Optional unavailable sources, without changing lap results |

The browser demo follows the same OpenF1 `session_key`, `driver_number`, `lap_number`, and `lap_duration` relationships. Both are read-only and avoid filling missing timing with invented numbers.

### Comparison meaning

For drivers A and B on a numbered lap:

```text
Pace delta (seconds) = B's lap duration - A's lap duration
```

A **positive** value means B's recorded lap took longer than A's. This is **not the on-track interval** between the cars. Different pit-stop, caution, weather, and traffic conditions can explain lap times. Pit-out laps, when identified by the provider, are excluded from the comparison.

## Run tests

```bash
python -m pytest -q tests/test_historical_demo.py tests/test_project_site.py
node --check site/demo/demo.js
node --test tests/demo_js.test.cjs
python scripts/build_site.py
```

The existing cross-platform CI also checks application startup, syntax, unit tests, and Docker health. Provider outages are intentionally simulated in unit tests rather than making every CI run depend on external racing APIs.

## Data rights, reliability and privacy

- Public records come from [OpenF1](https://openf1.org/docs/), which publishes free historical data from 2023 onward; its availability and terms remain the provider's responsibility.
- No account credentials or cookies are requested by either demo.
- Browsers contact `api.openf1.org` directly; this exposes ordinary requests and IP-level access to that provider, as any public API visit does.
- Race-control text comes from provider records and is displayed as text, not executed HTML.
- Missing data, outages, unsupported events, and rate limits produce clear errors or optional-section warnings.
- The tool does not reproduce protected video, paid race timing streams, or radio recordings.

**Not affiliated with, sponsored by, or endorsed by Formula 1, F1 TV, or the FIA.**
