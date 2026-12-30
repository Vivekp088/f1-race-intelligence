"""Publish the version-controlled wiki/ pages to an initialized GitHub Wiki.

GitHub Wikis have their own Git repository. The first Home page must be
created in GitHub's Wiki UI before cloning/publishing is possible.

Uses the local git credential helper, SSH key, or GitHub CLI authentication.
Does not read or store access tokens or delete independently maintained pages.
"""
from __future__ import annotations

import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "wiki"
REMOTE = "https://github.com/Vivekp088/f1-race-intelligence.wiki.git"


def git(*args: str, cwd: Path | None = None) -> str:
    completed = subprocess.run(
        ["git", *args],
        cwd=str(cwd or ROOT),
        check=True,
        text=True,
        capture_output=True,
    )
    return completed.stdout.strip()


def main() -> int:
    parser = argparse.ArgumentParser(description="Publish wiki pages to GitHub")
    parser.add_argument("--dry-run", action="store_true", help="List pages without connecting to GitHub")
    args = parser.parse_args()

    pages = sorted(page for page in SOURCE.glob("*.md") if page.name != "README.md")
    if not (SOURCE / "Home.md").is_file() or not pages:
        raise SystemExit("Wiki source files are missing from wiki/.")
    if args.dry_run:
        print("Wiki pages ready to publish:")
        for page in pages:
            print("  " + page.name)
        return 0

    with tempfile.TemporaryDirectory(prefix="f1-wiki-") as temp:
        destination = Path(temp) / "remote-wiki"
        print("Opening the GitHub Wiki repository...")
        try:
            git("clone", "--depth=1", REMOTE, str(destination))
        except subprocess.CalledProcessError:
            print(
                "Unable to clone the Wiki. First open the repository's Wiki tab, "
                "click 'Create the first page', save a page named 'Home', "
                "and verify Git authentication."
            )
            return 1

        # Preserve independent pages: only update these known, versioned files.
        for source in pages:
            shutil.copy2(source, destination / source.name)
        git("add", "--", *(page.name for page in pages), cwd=destination)
        changes = git("status", "--porcelain", cwd=destination)
        if not changes:
            print("Wiki is already up to date.")
            return 0
        git("commit", "-m", "docs: sync F1 Race Intelligence wiki", cwd=destination)
        try:
            git("push", "origin", "HEAD", cwd=destination)
        except subprocess.CalledProcessError:
            print("Wiki push failed. Check your GitHub account permissions and git credentials.")
            return 1
        print("Wiki published successfully.")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
