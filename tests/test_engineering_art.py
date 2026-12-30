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


def test_rounds_export_only_released_art(tmp_path: Path):
    def fixture(path):
        assert not path.endswith(".webp")
        return b""

    series.materialize(tmp_path, (), fixture)
    assert not (tmp_path / "labs").exists()
    expected = set()
    ids = ()
    dedicated = {2: "pace", 5: "panel", 6: "corner", 9: "stints", 10: "traffic", 12: "duel"}
    for number, (_, keys) in enumerate(series.GROUPS, 1):
        ids += keys
        if number in dedicated:
            expected.add(dedicated[number])
        root = tmp_path / str(number)
        (root / "assets/evolution").mkdir(parents=True)
        with patch.object(series, "catalog", return_value=""):
            series.materialize(root, ids, fixture)
        directory = root / "labs"
        assert {p.stem for p in directory.glob("*.webp")} == {f"cover-{key}" for key in expected}
        for key in expected:
            art = series.ROOT / "data/lab-art" / f"{key}.webp"
            assert (directory / f"cover-{key}.webp").read_bytes() == art.read_bytes()
        assert len(list(directory.glob("*.ipynb"))) == (7 if number == 12 else 0)
    assert expected == LAB_ONLY
