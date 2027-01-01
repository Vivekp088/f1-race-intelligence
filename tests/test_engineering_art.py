"""Check illustration references and both sides of the first release boundary."""

from html import escape
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit

from scripts import anatomy, series

LAB_ONLY = {"corner", "duel", "pace", "panel", "stints", "traffic"}


def test_artwork_has_local_webp_images_and_credits():
    root = series.ROOT
    assets = root / "site/assets/evolution"
    shared = set(anatomy.STUDIES)
    register = anatomy.engineering_art()
    assert set(register["artwork"]) == shared | LAB_ONLY | {"assembly"}
    used = set()
    credits = anatomy.engineering_credits()
    for key, art in register["artwork"].items():
        assert art["caption"] and escape(art["caption"]) in credits
        assert art["references"]
        used.update(art["references"])
        folders = ([assets / "studies", assets / "studies/cards"] if key in shared
                   else [root / "data/lab-art"] if key in LAB_ONLY else [assets])
        for folder in folders:
            data = (folder / f"{key}.webp").read_bytes()
            assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
            assert b"EXIF" not in data
    assert used == set(register["sources"])
    for ref in register["sources"].values():
        source = urlsplit(ref["file"])
        assert source.scheme == "https" and source.hostname and source.username is None
        if source.hostname == "commons.wikimedia.org":
            assert ref["license"].startswith("CC BY")
            license_url = urlsplit(ref["url"])
            assert license_url.scheme == "https" and license_url.hostname == "creativecommons.org"
            assert license_url.username is None and license_url.path.startswith("/licenses/")
        assert all(escape(value) in credits for value in ref.values())


def test_first_round_exports_only_approved_art(tmp_path: Path):
    def fixture(path):
        assert not path.endswith(".webp")
        return b""

    (tmp_path / "assets/evolution").mkdir(parents=True)
    directory = tmp_path / "labs"
    series.materialize(tmp_path, (), fixture)
    assert not directory.exists()
    with patch.object(series, "catalog", return_value=""):
        series.materialize(tmp_path, series.GROUPS[0][1], fixture)
    assert {p.stem for p in directory.glob("*.webp")} == {f"cover-{key}" for key in LAB_ONLY}
    for key in LAB_ONLY:
        art = series.ROOT / "data/lab-art" / f"{key}.webp"
        assert (directory / f"cover-{key}.webp").read_bytes() == art.read_bytes()
    assert not list(directory.glob("*.ipynb"))
