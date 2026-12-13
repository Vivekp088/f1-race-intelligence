"""Offline tests for weekly official-source review; no HTTP requests are made."""
from pathlib import Path

from scripts.check_official_sources import find_missing_races, check_sources


class FakeResponse:
    status_code = 200

    def __init__(self, html):
        self.text = html

    def raise_for_status(self):
        return None


def test_html_parser_ignores_script_content():
    html = "<html><script>Bahrain Australia</script><h1>Bahrain</h1></html>"
    assert find_missing_races(html, ["Bahrain", "Australia"]) == ["Australia"]


def test_weekly_checker_does_not_report_ordinary_markup(monkeypatch):
    from services.season_calendar import season_calendar

    names = " ".join(r["name"] for r in season_calendar()["races"])

    def get(url, **kwargs):
        if "formula1.com" in url:
            return FakeResponse(f"<main>{names}</main>")
        return FakeResponse("<div>FIA 2027 regulations</div>")

    monkeypatch.setattr("scripts.check_official_sources.requests.get", get)
    result = check_sources()
    assert result["needs_review"] is False
    assert all(item["state"] == "OK" for item in result["results"])


def test_missing_one_race_suggests_review(monkeypatch):
    from services.season_calendar import season_calendar

    names = " ".join(r["name"] for r in season_calendar()["races"] if r["name"] != "Portugal")
    monkeypatch.setattr(
        "scripts.check_official_sources.requests.get",
        lambda *args, **kwargs: FakeResponse(f"<html>2027 {names}</html>"),
    )
    result = check_sources()
    assert result["needs_review"] is True
    assert result["results"][0]["state"] == "REVIEW"


def test_wiki_navigation_and_pages_present():
    source = Path(__file__).resolve().parents[1] / "wiki"
    for name in [
        "Home.md", "_Sidebar.md", "2027-Calendar.md", "FIA-Rulebook.md",
        "How-It-Works.md", "Install-and-Run.md", "Contribute.md",
    ]:
        assert (source / name).is_file()
    assert "[[2027 Calendar]]" in (source / "Home.md").read_text(encoding="utf-8")
    assert "24 Grands Prix" in (source / "2027-Calendar.md").read_text(encoding="utf-8")
