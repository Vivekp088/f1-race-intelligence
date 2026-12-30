# Contributing to F1 Race Intelligence

All experience levels are welcome. You can help by improving explanations, finding confusing navigation, correcting sourced data, writing tests or building features.

## Choose a contribution

| Interest | Start here |
| --- | --- |
| Question or idea | [Discussions](https://github.com/Vivekp088/f1-race-intelligence/discussions) |
| Bug or data correction | [Issue templates](https://github.com/Vivekp088/f1-race-intelligence/issues/new/choose) |
| Documentation or beginner-friendly explanation | [Documentation](../docs/README.md) |
| Code or engineering model | [Repository map](../docs/project-structure.md) · [Developer guide](../docs/development.md) |
| Security vulnerability | [Report privately](SECURITY.md) |

Check existing issues and discussions before beginning. For a substantial change, discuss the interface, inputs, dependencies, licensing, costs, performance and tests first.

## First pull request

1. Fork, clone and create a descriptive branch (for example, fix/missing-lap-data).
2. Follow the [platform guide](../docs/platforms.md) to install development dependencies.
3. Make a focused change. Add tests, update related docs and cite the evidence when changing racing facts.
4. Run the relevant local checks, then push your branch to your fork.
5. Open a PR against main. Link the relevant issue, explain why the change matters and report actual test results.
6. Address review feedback. Maintainers merge only after applicable checks pass on the exact reviewed head.

### Local checks

macOS/Linux (use the installer for your platform):

```bash
bash scripts/setup/setup_mac.sh --dev # Linux: bash scripts/setup/setup_linux.sh --dev
.venv/bin/python -m pytest -q
.venv/bin/python scripts/smoke_check.py
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1 -Dev
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts\smoke_check.py
```

Website contributors should run the [website build and checks](../docs/website.md) and inspect the result at narrow and wide viewport widths, with keyboard navigation and reduced motion where applicable. The full-release CI uses additional verified datasets; it is not the smaller default local build.

## What good contributions look like

- Address one problem with small, readable changes; avoid unrelated moves or reformatting.
- Explain F1 terminology before using it. Provide an everyday example before technical depth if useful.
- Keep public examples and synthetic fixtures separate from real, private or restricted data. State units, time references, source coverage, and model uncertainty.
- Handle missing data and provider errors gracefully. Respect API rate limits, terms, and redistribution rights.
- Keep layouts accessible and responsive; lazy-load heavy 3D/media when appropriate.
- Protect secrets and consent choices. No tokens, caches, proprietary recordings, unlicensed assets or personal data in PRs, screenshots or logs.
- Do not change approved lab manifests or release timing as part of unrelated contributions.

Use clear commits such as "fix: handle missing lap data" or "docs: explain race strategy". The [project governance guide](../docs/community.md) explains the review process.

See the [Code of Conduct](CODE_OF_CONDUCT.md), [Security Policy](SECURITY.md), and [Third-party notices](../docs/legal/THIRD_PARTY_NOTICES.md).
