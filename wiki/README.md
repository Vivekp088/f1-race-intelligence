# Wiki publishing

These Markdown pages are the **canonical version-controlled source** for the GitHub Wiki. The GitHub Wiki is a separate Git repository and cannot be created through the normal GitHub repository contents API.

## One-time activation

1. Visit [the Wiki tab](https://github.com/Vivekp088/f1-race-intelligence/wiki).
2. Click **Create the first page**.
3. Save a page titled **Home**. GitHub now initializes its Wiki Git repository.
4. Sign in to GitHub Git authentication on your computer if needed.
5. From the project root, run:

```bash
python scripts/publish_wiki.py --dry-run
python scripts/publish_wiki.py
```

For Windows, use `.\.venv\Scripts\python.exe scripts\publish_wiki.py`.

The script updates only the Markdown files present in `wiki/`; it leaves independently maintained Wiki pages untouched and does not request or write GitHub passwords. It uses Git's existing authentication and requires permission to edit the Wiki.

## Navigation

- `Home.md`: friendly landing page
- `_Sidebar.md`: Wiki sidebar
- `2027-Calendar.md`: verified F1 race dates and Sprints
- `FIA-Rulebook.md`: reference links and regulation sections
- `How-It-Works.md`: architecture and race-weekend diagrams
- `Data-Sources.md`: provenance, provider access and data limits
- `Install-and-Run.md`: platform instructions
- `Project-Status.md`: features, tests and known limitations
- `Contribute.md`: open-source participation

## Update policy

When a calendar source changes, update **data/calendar_2027.json** and the corresponding `wiki/2027-Calendar.md` together, regenerate the .ics export, run tests, and review the official source. If the FIA releases a new regulation issue, review **data/fia_2027_reference.json** and **wiki/FIA-Rulebook.md** before editing. Re-run the Wiki publisher after merging the changes. Do not silently modify race dates based on unverified automated parsing.

The Wiki itself is not automatically published until the initial page has been created and the maintainer performs the publishing step.
