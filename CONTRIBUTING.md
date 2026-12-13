# Contributing to F1 Race Intelligence

Thanks for helping make racing data easier to explore. Contributions are welcome in documentation, test coverage, data analysis, user experience and performance.

## Before you start

1. Read the [feature guide](docs/features.md) and [project structure](docs/project-structure.md).
2. Search [existing issues](https://github.com/Vivekp088/f1-race-intelligence/issues) to avoid duplicate work.
3. For a large change, open a feature request describing the user problem and proposed solution.
4. Respect the licensing and usage terms of upstream data services.

## Work on a change

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
git checkout -b feat/short-descriptive-name
bash setup_mac.sh
uv pip install --python .venv/bin/python -r requirements-dev.txt
.venv/bin/python -m pytest -q
```

Create a small, focused change and use descriptive commits, such as `docs: explain the replay timeline` or `fix: handle missing sector times`.

## Open a pull request

Tell reviewers **what changed**, **why it matters**, and **how you tested it**. Include screenshots or short recordings for visual changes using publicly shareable data. Link the issue if one exists. Expect review suggestions; do not merge your own changes without maintainer approval.

## Quality and security rules

- Keep authentication secrets out of issues, screenshots, source, tests and logs.
- Do not commit `.venv`, FastF1 caches, radio files, provider archives or local preferences.
- Never bypass account restrictions, service paywalls, rate limits, DRM or CAPTCHA.
- Do not commit team logos or other third-party content without rights to redistribute them.
- Keep metrics and units accurate, and label approximations and experimental integrations clearly.
- Preserve existing working features unless a change is agreed upon.
- Add tests for logic and documentation for new controls.

## Good first issues

New contributors can help with README examples, chart labels, accessibility, data empty states, synthetic tests and small UI improvements. Search issues with the `good first issue` or `documentation` label when labels exist.

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations and [SECURITY.md](SECURITY.md) for responsible vulnerability reporting.
