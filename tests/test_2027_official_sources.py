"""Offline tests for weekly official-source review; no HTTP requests are made."""
from pathlib import Path
from urllib.parse import urlsplit


def is_official_calendar_url(value: str) -> bool:
    parsed = urlsplit(value)
    return (parsed.scheme == 'https' and parsed.hostname == 'www.formula1.com'
            and parsed.username is None and parsed.password is None)

from scripts.check_official_sources import find_missing_races, check_sources, expected_weekend, fia_issue_numbers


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

    races = season_calendar()["races"]
    names = " ".join(r["name"] for r in races)
    weekends = " ".join(expected_weekend(r) for r in races)

    def get(url, **kwargs):
        if is_official_calendar_url(url):
            return FakeResponse(f"<main>{names} {weekends}</main>")
        issues = " ".join(
            f"FIA 2027 F1 Regulations - Section {code} [Rules] - Iss {issue:02d}"
            for code, issue in [("A", 1), ("B", 2), ("C", 5), ("D", 1), ("E", 1), ("F", 2)]
        )
        return FakeResponse(f"<div>{issues}</div>")

    monkeypatch.setattr("scripts.check_official_sources.requests.get", get)
    result = check_sources()
    assert result["needs_review"] is False
    assert all(item["state"] == "OK" for item in result["results"])


def test_missing_one_race_suggests_review(monkeypatch):
    from services.season_calendar import season_calendar

    races = season_calendar()["races"]
    names = " ".join(r["name"] for r in races if r["name"] != "Portugal")
    weekends = " ".join(expected_weekend(r) for r in races)
    monkeypatch.setattr(
        "scripts.check_official_sources.requests.get",
        lambda *args, **kwargs: FakeResponse(f"<html>2027 {names} {weekends}</html>"),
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


def test_weekend_date_change_suggests_review(monkeypatch):
    from services.season_calendar import season_calendar
    races = season_calendar()["races"]
    names = " ".join(r["name"] for r in races)
    dates = " ".join(expected_weekend(r) for r in races if r["name"] != "Bahrain")
    monkeypatch.setattr(
        "scripts.check_official_sources.requests.get",
        lambda *args, **kwargs: FakeResponse(f"<html>2027 {names} {dates}</html>"),
    )
    result = check_sources()
    assert result["needs_review"] is True
    assert "Bahrain" in result["results"][0]["detail"]


def test_fia_parser_extracts_highest_issue_number():
    page = (
        "<p>FIA 2027 F1 Regulations - Section C [Technical] - Iss 04</p>"
        "<p>FIA 2027 F1 Regulations - Section C [Technical] - Iss 05</p>"
        "<p>FIA 2027 F1 Regulations - Section B [Sporting] - ISS 02</p>"
    )
    assert fia_issue_numbers(page) == {"C": 5, "B": 2}


def test_new_regulation_issue_flags_review(monkeypatch):
    from services.season_calendar import season_calendar
    races = season_calendar()["races"]
    official = " ".join(r["name"] + " " + expected_weekend(r) for r in races)
    changed = " ".join(
        f"FIA 2027 F1 Regulations - Section {code} [Rules] - Iss {version:02d}"
        for code, version in [("A", 1), ("B", 3), ("C", 5), ("D", 1), ("E", 1), ("F", 2)]
    )

    def fake_get(url, **kwargs):
        return FakeResponse(f"<main>{official if is_official_calendar_url(url) else changed}</main>")

    monkeypatch.setattr("scripts.check_official_sources.requests.get", fake_get)
    result = check_sources()
    assert result["needs_review"] is True
    assert result["results"][1]["state"] == "REVIEW"
    assert "Section B" in result["results"][1]["detail"]


def test_calendar_host_check_rejects_malicious_lookalikes():
    assert is_official_calendar_url("https://www.formula1.com/en/racing/2027")
    for attack in (
        "https://www.formula1.com.evil.example/en/racing/2027",
        "https://evil.example/path/www.formula1.com",
        "https://www.formula1.com@evil.example/en/racing/2027",
        "http://www.formula1.com/en/racing/2027",
    ):
        assert not is_official_calendar_url(attack)
