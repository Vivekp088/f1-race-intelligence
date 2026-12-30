# Contribute

This is an independent community project. Useful contributions include unit tests, replay performance improvements, accessibility, documentation, bug fixes and better analysis of published F1 data.

## A safe contribution path

1. Browse [open issues](https://github.com/Vivekp088/f1-race-intelligence/issues) and look for a focused task.
2. Fork the source repository and create a short-lived feature branch.
3. Make one related change. Add or update tests, and keep provider API calls bounded.
4. Run `python -m pytest -q`, `python -m ruff check .`, and the project startup smoke check.
5. Open a pull request using the repository's template, including clear testing notes.

```mermaid
flowchart LR
    A["Issue"] --> B["Fork"]
    B --> C["Feature branch"]
    C --> D["Code + Tests"]
    D --> E["Pull request"]
    E --> F["Review + CI"]
    F --> G["Merge"]
```

Read [CONTRIBUTING.md](https://github.com/Vivekp088/f1-race-intelligence/blob/main/.github/CONTRIBUTING.md) and [SECURITY.md](https://github.com/Vivekp088/f1-race-intelligence/blob/main/.github/SECURITY.md). Never submit passwords, session cookies, private caches, proprietary media, or copied official regulation PDFs.

## Make your changes easy to review

A good commit says what changed, not how much effort it took. For example:

- `fix(replay): preserve the selected driver on refresh`
- `test(telemetry): cover missing lap samples`
- `docs(wiki): explain the first-race workflow`

Keep the subject concise, use an imperative verb, and explain the reason in the body only when it is not obvious. Link the issue, list meaningful test results, and call out limitations. Do not rewrite published history to improve wording.

[Ask a question or propose an idea](https://github.com/Vivekp088/f1-race-intelligence/discussions) before starting a large change.
