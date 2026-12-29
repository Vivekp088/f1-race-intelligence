"""Content, scope and release checks independent of an internet connection."""

from xml.etree import ElementTree
from scripts import knowledge, plates


def test_knowledge_registry():
    index, refs = knowledge.registry()
    assert len(knowledge.rows("innovations")) == 26
    for row in index.values():
        if row["plate"] not in ("supply", "tree", "results", "cost", "records"):
            ElementTree.fromstring(plates.svg(row))
        html = knowledge.reading(row, refs, ())
        assert "labs/?" not in html and "Scheduled" in html
        assert "2026" in html and 'id="evidence"' in html
        assert "?lab=" + row["lab"] in knowledge.reading(row, refs, (row["lab"],))
        assert set(row["sources"].split()) <= refs.keys()


def test_investigations_are_attributed():
    _, refs = knowledge.registry()
    cases = knowledge.rows("decisions")
    assert len({c["category"] for c in cases}) == 9
    for case in cases:
        assert all(case.values())
        assert refs[case["source"]]["url"].startswith("https://www.fia.com/")
    assert len([c for c in cases if c["outcome"] == "No further action"]) == 2
    assert knowledge.registry()[0]["fuel"]["status"] == "Unresolved allegation"


def test_constructor_seasons():
    import json
    from scripts.constructor_records import COLUMNS

    data = json.loads((knowledge.DATA / "constructors.json").read_text(encoding="utf-8"))
    assert data["columns"] == COLUMNS
    records = data["records"]
    assert len({tuple(r[:2]) for r in records}) == len(records) == 1079
    assert len({r[1] for r in records}) == 185
    assert {r[0] for r in records} == set(range(1950, 2027))
    for r in records:
        assert len(r) == len(COLUMNS)
        assert 0 <= r[4] <= r[3] <= r[2]
        assert r[7] in (0, 1)
        assert r[8] or not r[2]
        if r[0] < 1958:
            assert not r[9] and not r[7]
    assert sum(r[7] for r in records) == 69
    assert [r[4:6] for r in records if r[:2] == [2026, "Red Bull"]] == [[5, 17]]
    assert [r[4:6] for r in records if r[:2] == [2026, "Racing Bulls"]] == [[0, 0]]
    assert [r[:3] for r in data["manufacturers"]] == [
        ["Mercedes", 16, 39],
        ["Red Bull Ford", 5, 17],
        ["Ferrari", 2, 13],
        ["Honda", 0, 0],
        ["Audi", 0, 0],
    ]
    assert sum(r[3] for r in data["manufacturers"]) == 506


def test_official_podium_snapshot():
    import json
    from collections import Counter

    rows = json.loads((knowledge.DATA / "gp-2026.json").read_text(encoding="utf-8"))
    assert len({r[0] for r in rows}) == len(rows) == 23
    assert all(len(pod) == 3 and link.endswith("/race-result") for link, pod in rows)
    assert Counter(n for _, pod in rows for n, t in pod if t == "red-bull") == {"3": 14, "6": 3}
    assert sum(pod[0][1] == "red-bull" for _, pod in rows) == 5


def test_guide_module_routes_and_steering():
    from scripts import wayfinding

    index, refs = knowledge.registry()
    assert len(knowledge.MODULES) == 8 and len(index) == 47
    assert set(knowledge.FAMILIES) == set(index)
    for name in ("Learn", "Garage"):
        assert dict(wayfinding.SECTIONS[name])["Engineering guide"] == knowledge.ROUTE
    cards = knowledge.module_cards()
    reading = knowledge.reading(index["das"], refs, ())
    assert "10.4.2" in reading and refs["das2021"]["url"] in reading
    assert all(f'data-set="{v}"' in reading for v in (0, 100))
    for key in knowledge.MODULES:
        assert cards.count(f'href="#module-{key}"') == 1
        assert f'id="module-{key}"' in knowledge.linkcards(index)
    for k in ("pit-stop", "wake", "cooling", "differential"):
        assert "data-plot" in knowledge.reading(index[k], refs, ())


def test_comparisons_preserve_every_topic_and_attribution():
    import re

    index, refs = knowledge.registry()
    catalogue = knowledge.linkcards(index)
    labels = re.findall(r'data-examples="([^"]+)"', catalogue)
    assert len(labels) == len(set(knowledge.LESSON.values())) == 40
    assert sorted(" ".join(labels).split()) == sorted(index)
    assert set(knowledge.keyed("worked")) == set(knowledge.LESSON.values())
    for code, lesson in knowledge.LESSON.items():
        html = knowledge.reading(index[code], refs, ())
        assert html.count('class="k-deep"') == 1
        assert f'data-lesson="{lesson}"' in html
        for other in knowledge.examples(lesson):
            if code != other:
                assert f'href="../{other}/#example"' in html
            for ref in index[other]["sources"].split():
                assert refs[ref]["url"].replace("&", "&amp;") in html
        if lesson in knowledge.keyed("photos"):
            assert 'rel="license"' in html and 'loading="lazy"' in html
            assert "commons.wikimedia.org/wiki/File:" in html
            assert "https://creativecommons.org/licenses/" in html
            assert '<img src="http' not in html
