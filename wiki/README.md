# GitHub Wiki maintenance

**Published Wiki:** https://github.com/Vivekp088/f1-race-intelligence/wiki

The Markdown files in `wiki/` are the maintained source for the public GitHub Wiki. Keep changes in the repository so they can be reviewed and tested alongside the application.

## Automatic publishing

The [Publish GitHub Wiki workflow](../.github/workflows/publish-wiki.yml) synchronizes the maintained Wiki pages after relevant changes are merged into `main`. It uses a short-lived GitHub Actions token; no personal access token belongs in the repository.

The workflow updates the Markdown pages in `wiki/` and leaves unrelated, independently maintained Wiki pages intact. This `README.md` is for maintainers and is not published as a Wiki page.

## Manual synchronization

If a Wiki edit needs to be republished, use **Run workflow** in [Publish GitHub Wiki](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/publish-wiki.yml). For local Git authentication, the alternative is:

```bash
python scripts/publish_wiki.py --dry-run
python scripts/publish_wiki.py
```

On Windows, use `.\.venv\Scripts\python.exe` instead of `python` if needed.

## Page map

| Page | Topic |
| --- | --- |
| `Home.md`, `_Sidebar.md` | Landing page and navigation |
| `Start-Here.md`, `Security-and-Privacy.md` | First visit, security boundaries and privacy |
| `2027-Calendar.md`, `FIA-Rulebook.md` | Season dates and regulations |
| `How-It-Works.md`, `Data-Sources.md` | Architecture and data provenance |
| `Install-and-Run.md`, `Project-Status.md` | Setup and capabilities |
| `Contribute.md` | Open-source participation |

## Keeping references current

Update `data/calendar_2027.json` and `wiki/2027-Calendar.md` together, and regenerate the calendar download with `python scripts/build_calendar.py`. For FIA revisions, review `data/fia_2027_reference.json` and `wiki/FIA-Rulebook.md` together.

The [official-source review workflow](../.github/workflows/source-review.yml) flags possible changes for verification; it does not alter verified dates or regulations automatically.
