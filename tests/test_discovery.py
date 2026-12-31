"""Keep public search metadata and private staging boundaries predictable."""
from pathlib import Path

from scripts.build_site import PageHead, add_discovery_metadata


def test_metadata_is_idempotent_and_respects_noindex(tmp_path: Path):
    host = "https://vivekp088.github.io/f1-race-intelligence/"
    (tmp_path / "sitemap.xml").write_text(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        f'<url><loc>{host}replay.html</loc></url></urlset>', encoding="utf-8")
    page = tmp_path / "replay.html"
    page.write_text('<html><head><title>Race &amp; replay</title></head><body></body></html>', encoding="utf-8")
    add_discovery_metadata(tmp_path, private=False)
    first = page.read_text(encoding="utf-8")
    add_discovery_metadata(tmp_path, private=False)
    assert page.read_text(encoding="utf-8") == first
    head = PageHead()
    head.feed(first)
    assert head.canonical == host + "replay.html"
    assert head.has_schema
    assert head.meta["og:site_name"] == "F1 Race Intelligence"
    assert head.meta["og:title"] == "Race & replay"
    assert head.meta["og:description"] == head.meta["description"]
    assert head.meta["og:url"] == head.canonical
    assert head.meta["referrer"] == "strict-origin-when-cross-origin"
    assert head.meta["twitter:card"] == "summary"
    page.write_text('<html><head><meta name="robots" content="noindex,nofollow"><title>Private</title></head></html>', encoding="utf-8")
    add_discovery_metadata(tmp_path, private=True)
    assert "noindex,nofollow" in page.read_text(encoding="utf-8")
    assert "application/ld+json" not in page.read_text(encoding="utf-8")
    assert "og:url" not in page.read_text(encoding="utf-8")
    add_discovery_metadata(tmp_path, private=False)
    assert "application/ld+json" not in page.read_text(encoding="utf-8")
    assert "og:url" not in page.read_text(encoding="utf-8")


def test_security_defaults():
    import tomllib
    root = Path(__file__).resolve().parents[1]
    config = tomllib.loads((root / ".streamlit/config.toml").read_text(encoding="utf-8"))
    assert config["server"]["address"] == "127.0.0.1"
    assert config["server"]["enableCORS"] is True
    assert config["server"]["enableXsrfProtection"] is True
    assert config["browser"]["gatherUsageStats"] is False


def test_missing_sitemap_route_is_rejected(tmp_path: Path):
    import pytest
    (tmp_path / "sitemap.xml").write_text(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        '<url><loc>https://vivekp088.github.io/f1-race-intelligence/missing.html</loc></url>'
        '</urlset>', encoding="utf-8")
    with pytest.raises(ValueError, match="Missing sitemap page"):
        add_discovery_metadata(tmp_path, private=False)
