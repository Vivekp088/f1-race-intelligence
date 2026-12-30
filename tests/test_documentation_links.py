"""Keep navigation through the repository's Markdown docs and images working offline."""
from pathlib import Path
import re
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
LINK = re.compile(
    r"\]\(([^\s)]+)(?:\s+[^)]*)?\)|"
    r'\b(?:href|src)="([^"]+)"'
)
FENCE = re.compile(r"^\s*(?:```|~~~)", re.MULTILINE)


def local_targets(text: str):
    """Extract simple Markdown/HTML links outside fenced example code."""
    fenced = False
    for line in text.splitlines():
        if FENCE.match(line):
            fenced = not fenced
            continue
        if fenced:
            continue
        for match in LINK.finditer(line):
            raw = match.group(1) or match.group(2)
            url = urlsplit(raw)
            if not (url.scheme or url.netloc) and url.path and not url.path.startswith("/"):
                yield unquote(url.path)


class DocumentationLinksTests(unittest.TestCase):
    def test_relative_links_resolve(self):
        documents = [ROOT / "README.md"]
        for directory in ("docs", ".github", "wiki"):
            documents.extend((ROOT / directory).rglob("*.md"))
        missing = []
        checked = 0
        for document in documents:
            for target in local_targets(document.read_text(encoding="utf-8")):
                checked += 1
                if not (document.parent / target).exists():
                    missing.append(f"{document.relative_to(ROOT)}: {target}")
        self.assertGreater(checked, 50)
        self.assertFalse(missing, "\n".join(missing))


if __name__ == "__main__":
    unittest.main()
