# Developer guide

F1 Race Intelligence uses Python 3.11, Streamlit, and modular services. See [Platform support](platforms.md) for Windows, macOS, Linux, Docker, and VM installation.

## Local development

Clone the repository and run the appropriate installer:

| Platform | Install with development tools |
| --- | --- |
| macOS | `bash scripts/setup/setup_mac.sh --dev` |
| Linux | `bash scripts/setup/setup_linux.sh --dev` |
| Windows | `powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1 -Dev` |

Use the interpreter from your project's `.venv`. To launch the app and run the primary tests on macOS/Linux:

```bash
.venv/bin/python -m streamlit run app.py
.venv/bin/python -m pytest -q
.venv/bin/python scripts/smoke_check.py
```

On Windows, replace `.venv/bin/python` with `.\.venv\Scripts\python.exe`.

## Structure and conventions

- `services/` handles provider requests, timeouts, caching, and authorized access.
- `utils/` contains calculations and data transformations that can be tested without Streamlit.
- `views/` contains dashboard pages; `components/` contains shared UI.
- `components/ui_nav.py` and `app.py` maintain navigation and page routing.
- `site/` is the static GitHub Pages homepage; `wiki/` holds synchronized Wiki pages.
- `data/` contains reviewed reference data shared by the dashboard and website.

Keep source labels and units clear. Distinguish **Historical**, **Live**, and **Experimental** modes, and handle empty provider responses without inventing data.

## Testing and publishing

Run offline tests with mock responses and synthetic sessions. UI tests use Streamlit's `AppTest` where practical, without requiring paid accounts or continuous provider availability.

For website changes:

```bash
python scripts/build_site.py
python -m unittest discover -s tests -p 'test_project_site.py' -v
node --check site/assets/site.js
```

PR checks run on Windows, Intel macOS, Linux, and Docker. Merged changes to `main` automatically publish the site and Wiki when their maintained sources change. Review deployment results under [GitHub Actions](https://github.com/Vivekp088/f1-race-intelligence/actions).

The repository also verifies relative documentation links and embedded images in the Python test suite. To check them without starting the app:

```bash
python -m unittest discover -s tests -p 'test_documentation_links.py' -v
```

## Security and review

Never commit tokens, environment files, local caches, paid recordings, or unlicensed imagery. Keep new external requests bounded and explain experimental behavior.

Before opening a pull request, review the [Contribution Guide](../.github/CONTRIBUTING.md) and [Security Policy](../.github/SECURITY.md).

For offline dashboard integration checks, use the
[synthetic race fixture](../tests/fixtures/README.md). The tests use it to
exercise timing gaps, weather, radio controls, and replay without contacting
a race data provider.

## Local account connections

Use the **F1 TV account** panel under **Advanced tools → My F1 TV Pit Wall** to
sign in for timing. Official registration, account management and viewing open
on Formula 1 websites separately. Local sign-out clears the timing session and
stops the stream. Sign out on the official F1 TV website to end its session.

The **Live data connection** panel accepts a separate OpenF1 username and
password or a pasted access token. Both panels mask typed identifiers and
secrets. They clear sign-in fields after each attempt. The dashboard keeps
provider tokens in the current Streamlit session only and clears them on
disconnect or expiry. It does not import a shared OpenF1 token from the process
environment. Use a password manager for anything you want to keep between
sessions.

Streamlit binds to loopback by default. The Compose configuration also publishes
the container port only on loopback. If you explicitly host the local dashboard
remotely, secure it with HTTPS and access controls before entering credentials.
