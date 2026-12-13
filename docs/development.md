# Developer guide

Develop on macOS, Windows, or Linux. See [Platform support](platforms.md) for native installers and VM/Docker instructions.

## Set up a development environment

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
bash setup_mac.sh
uv pip install --python .venv/bin/python -r requirements-dev.txt
```

Run the application:

```bash
.venv/bin/python -m streamlit run app.py
```

Run checks:

```bash
.venv/bin/python -m compileall -q app.py bridge.py ui_nav.py views services components utils tests
.venv/bin/python -m pytest -q
```

For Windows, run `powershell -ExecutionPolicy Bypass -File .\setup_windows.ps1 -Dev`, then `.\.venv\Scripts\python.exe -m pytest -q`.

For Linux or macOS, run `bash setup_mac.sh --dev` and `.venv/bin/python -m pytest -q`.

All three platforms should also run `python scripts/smoke_check.py` using the project's Python interpreter to verify the local Streamlit HTTP health endpoint.

## Architecture conventions

- Keep network requests in `services/` and attach clear timeouts.
- Prefer normalized data transformations in `utils/` to formatting directly in a page.
- Use plain language for labels and include units where needed.
- Label data as **Historical**, **Live**, or **Experimental** where confusion is possible.
- Add an empty/error state to every view that relies on external data.
- Cache with bounded TTLs; avoid downloading entire position feeds on page load.
- Never store access tokens or user passwords in source, logs, screenshots or tests.
- Do not embed proprietary F1 TV streams, copyrighted radio files or media in the repository.

## Tests

Tests should use mock provider responses or synthetic timing records. A pull request should not require a paid account, race broadcast, or continuously available third-party network service. For UI navigation, prefer Streamlit's `AppTest` and keep startup network-free.

## Pull request checklist

- [ ] Tests pass or failures are documented.
- [ ] New pages appear in the navigation and feature guide.
- [ ] No credentials, personally identifying paths or downloaded datasets are committed.
- [ ] New external requests have timeouts, rate-limit handling and clear source labels.
- [ ] The README or appropriate docs reflect behavior changes.
- [ ] Screenshots use non-sensitive public/mock data and include an alt description.

Read [CONTRIBUTING.md](../CONTRIBUTING.md) for issue and pull-request etiquette.
