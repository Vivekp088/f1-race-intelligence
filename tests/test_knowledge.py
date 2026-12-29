"""Content, scope and release checks independent of an internet connection."""

from xml.etree import ElementTree
from scripts import knowledge, plates


def test_knowledge_registry():
    index, refs = knowledge.registry()
    assert len(knowledge.rows("innovations")) == 26
    for row in index.values():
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
