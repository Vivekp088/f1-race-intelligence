"""Offline documentation checks: working local links and accurate publication status."""
from __future__ import annotations

from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
MARKDOWN_LINK = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)")
HTML_LINK = re.compile(r'\b(?:href|src)="([^"]+)"')
WIKI_LINK = re.compile(r"\[\[([^\]]+)\]\]")


def markdown_pages() -> list[Path]:
    return sorted([
        *ROOT.glob("*.md"),
        *ROOT.glob(".github/*.md"),
        *ROOT.glob("assets/*.md"),
        *ROOT.glob("docs/**/*.md"),
        *ROOT.glob("wiki/*.md"),
    ])


def test_local_document_links_exist():
    missing = []
    for page in markdown_pages():
        source = page.read_text(encoding="utf-8")
        for target in MARKDOWN_LINK.findall(source) + HTML_LINK.findall(source):
            # External URLs, email links, and same-page anchors are not local paths.
            if target.startswith("#"):
                continue
            parsed = urlsplit(target)
            if parsed.scheme or parsed.netloc:
                continue
            relative = unquote(parsed.path)
            if not relative:
                continue
            destination = (page.parent / relative).resolve()
            if not destination.is_relative_to(ROOT) or not destination.exists():
                missing.append(f"{page.relative_to(ROOT)} → {target}")
    assert not missing, "Broken or escaping Markdown links:\n" + "\n".join(missing)


def test_wiki_navigation_targets_exist():
    missing = []
    for page in (ROOT / "wiki").glob("*.md"):
        text = page.read_text(encoding="utf-8")
        for title in WIKI_LINK.findall(text):
            target = title.split("|", 1)[0].strip().replace(" ", "-") + ".md"
            if not (ROOT / "wiki" / target).is_file():
                missing.append(f"{page.name} → {title}")
    assert not missing, "Wiki pages missing:\n" + "\n".join(missing)


def test_published_website_and_wiki_are_referenced():
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    docs = (ROOT / "docs" / "README.md").read_text(encoding="utf-8")
    assert "https://vivekp088.github.io/f1-race-intelligence/" in readme
    assert "https://github.com/Vivekp088/f1-race-intelligence/wiki" in readme
    assert "[Project website](website.md)" in docs
    assert (ROOT / "site" / "index.html").is_file()
    assert (ROOT / "data" / "calendar_2027.json").is_file()


def test_no_obsolete_publication_instructions():
    sources = [
        ROOT / "README.md",
        ROOT / "docs" / "website.md",
        ROOT / "wiki" / "README.md",
        ROOT / "docs" / "roadmap.md",
    ]
    outdated = (
        "GitHub Pages must be enabled",
        "The public URL becomes accessible only after GitHub Pages",
        "Activate the GitHub Wiki's first Home page",
        "The repository owner must initialize it once",
    )
    for path in sources:
        content = path.read_text(encoding="utf-8")
        for phrase in outdated:
            assert phrase not in content, f"{path.name} contains obsolete instruction: {phrase}"


def test_setup_scripts_and_community_files_are_grouped():
    """Keep executable entry points at the root and installers in scripts/setup."""
    for name in ("setup_mac.sh", "setup_linux.sh", "setup_windows.ps1", "setup_radio_local.sh"):
        assert (ROOT / "scripts" / "setup" / name).is_file(), name
        assert not (ROOT / name).exists(), f"Unexpected root installer: {name}"
    for name in ("CONTRIBUTING.md", "CODE_OF_CONDUCT.md", "SECURITY.md"):
        assert (ROOT / ".github" / name).is_file(), name
        assert not (ROOT / name).exists(), f"Unexpected root community file: {name}"
    for name in ("README.md", "LICENSE", "app.py", "Dockerfile", "compose.yaml"):
        assert (ROOT / name).is_file(), name
