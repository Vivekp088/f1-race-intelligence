# Wiki publishing

These Markdown pages are the **canonical version-controlled source** for the GitHub Wiki. The GitHub Wiki is a separate Git repository and cannot be created through the normal GitHub repository contents API.

## Publishing and synchronization

The GitHub Wiki is a separate Git repository. The repository owner must initialize it once from [the Wiki tab](https://github.com/Vivekp088/f1-race-intelligence/wiki) by creating a **Home** page.

Once the Wiki is initialized, the [Publish GitHub Wiki](../.github/workflows/publish-wiki.yml) workflow synchronizes all maintained Markdown pages under `wiki/` when the default branch changes. It uses GitHub's short-lived Actions token and runs only on trusted pushes to `main`, not on pull requests. Contributor changes should be reviewed and merged first.

The `README.md` in this directory is documentation for maintainers and is not copied into the published Wiki. Pages edited directly on GitHub that are not among the maintained source filenames are preserved.

**Manual publish or fallback:** The owner can open the [Publish GitHub Wiki workflow](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/publish-wiki.yml) and select **Run workflow**. If GitHub refuses token-based Wiki publishing, use the local publisher below after authenticating Git with your GitHub account:

```bash
python scripts/publish_wiki.py --dry-run
python scripts/publish_wiki.py
```

Windows: `.\\.venv\\Scripts\\python.exe scripts\\publish_wiki.py`.

No credentials should be committed to `wiki/`, and no personal access token is required for the local publisher if Git is already authenticated.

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

When a calendar source changes, update **data/calendar_2027.json** and the corresponding `wiki/2027-Calendar.md` together, regenerate the .ics export, run tests, and review the official source. If the FIA releases a new regulation issue, review **data/fia_2027_reference.json** and **wiki/FIA-Rulebook.md** before editing. The Wiki workflow automatically republishes the maintained pages after a push to `main`; use the manual publisher only if automation is unavailable. Do not silently modify race dates based on unverified automated parsing.

Check the [Wiki publishing workflow results](https://github.com/Vivekp088/f1-race-intelligence/actions/workflows/publish-wiki.yml) to confirm each synchronization succeeded.
