# Contributing

F1 Race Intelligence welcomes bug fixes, documentation, tests, accessibility improvements, and new ways to explore published motorsport data.

## Before you begin

Read the [feature guide](../docs/features.md) and [repository map](../docs/project-structure.md). Check [open issues](https://github.com/Vivekp088/f1-race-intelligence/issues) before starting. For larger changes, discuss the scope in a feature request.

## Development workflow

1. **Fork** the repository and clone your fork.
2. Create a descriptive branch, such as `fix/missing-lap-data`.
3. Install the application and development dependencies using the [platform guide](../docs/platforms.md).
4. Make a focused change with unit tests and any necessary documentation updates.
5. Open a pull request against `main`, describing the change, relevant issue, and test results.

On macOS and Linux:

```bash
bash scripts/setup/setup_mac.sh --dev          # Use scripts/setup/setup_linux.sh on Linux
.venv/bin/python -m pytest -q
.venv/bin/python scripts/smoke_check.py
```

On Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1 -Dev
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts\smoke_check.py
```

For website changes, run `python scripts/build_site.py` and the [website checks](../docs/website.md). GitHub Actions runs the cross-platform test matrix automatically on pull requests.

## Pull request checklist

- Tests pass, or any failures are explained.
- New controls have clear labels and useful empty/error states.
- Changes to data providers include timeouts, source labels, and appropriate caching.
- Documentation matches the actual behavior.
- Screenshots and examples contain only public or synthetic data.
- No secrets, caches, credentials, proprietary recordings, or unlicensed artwork are committed.

Use concise commit messages such as `fix: handle missing lap data` or `docs: clarify race replay controls`. Contributions are reviewed before merging.

See the [Code of Conduct](CODE_OF_CONDUCT.md), [Security Policy](SECURITY.md), and [Third-party notices](../docs/legal/THIRD_PARTY_NOTICES.md).
