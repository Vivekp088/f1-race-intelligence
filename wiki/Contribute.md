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
