"""Private acceptance checks. The public templates must remain unchanged until approval."""

from html.parser import HTMLParser
from urllib.parse import urljoin

from scripts import knowledge, wayfinding


class Anchors(HTMLParser):
    def __init__(self, text, route):
        super().__init__()
        self.links = set()
        self.route = "/" + route
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        if tag == "a" and "href" in dict(attrs):
            self.links.add(urljoin(self.route, dict(attrs)["href"]))


def test_guide_header():
    for route in ("index.html", "studio.html", "car/blueprint/index.html", "learn/engineering/das/index.html"):
        prefix = "../" * route.count("/")
        private = wayfinding.header(route, "Example", prefix, guide_preview=True)
        assert "ri-guide-main" not in private and "ri-guide-short" not in private
        assert private.count('class="ri-in-guide"') == 4
        for section in ("Learn", "Garage"):
            assert list(wayfinding.destinations(section).values())[0][1] == ("Tech Files", "learn/engineering/")
        assert "/learn/engineering/" in Anchors(private, route).links
        assert "/studio.html" in Anchors(private, route).links


def test_lesson_destinations_and_citations():
    index, sources = knowledge.registry()
    for slug, item in index.items():
        route = f"learn/engineering/{slug}/"
        public = knowledge.reading(item, sources, ())
        private = knowledge.reading(item, sources, (), guide_preview=True)
        assert "<aside>" not in private and "Explore further" not in private
        assert '<details class="k-jump"><summary>Related</summary>' in private
        assert 'class="k-deep"' in private and 'id="evidence"' in private
        assert 'id="rules"' in private and "?lab=" not in private
        old = Anchors(public, route).links
        new = Anchors(private, route).links
        # The shared header owns these two shortcuts now. Preserve every
        # subject-specific link, case switch, citation, licence and lap.
        assert old - new <= {"/studio.html", "/learn/engineering/"}, slug
        assert "/car/cinematic/" not in new and "/labs/" in new


def test_compact_styles_preserves_descendant_selectors_and_content():
    source = '.x :first-child { content: "a, b"; margin: calc(100% - 2px); }'
    assert knowledge.compact_styles(source) == '.x :first-child{content:"a, b";margin:calc(100% - 2px);}'


def test_drawing_and_landmarks():
    import json
    from hashlib import sha256
    from scripts.blueprint import FIGURES, LANDMARKS, PLATES, drawing

    coords = json.loads((PLATES / "anchors.json").read_bytes())
    assert len(FIGURES) == len(LANDMARKS) == 12
    assert list(LANDMARKS) == [row[0] for row in FIGURES]
    assert all(len(row) == 8 for row in FIGURES)
    subjects, _ = knowledge.registry()
    assert all(row[3] in subjects for row in FIGURES)
    for key in ("cutaway", "profile", "plan"):
        assert len(coords[key]) == 12
        assert all(0 < x < 100 and 0 < y < 100 for x, y in coords[key])
    sheet = drawing()
    links = Anchors(sheet, "car/blueprint/").links
    assert ".glb" not in sheet and "<canvas" not in sheet
    assert len({k for k in links if k.startswith("/car/?piece=")}) == 34
    for group, labels in LANDMARKS.items():
        for value, _ in labels:
            x, y = coords[group][value]
            assert 0 <= x < 760 and 0 <= y < 420
            assert f"/car/?piece={value}#assembly" in links
    assert len(list(PLATES.glob("*.webp"))) == 18
    assert sum(p.stat().st_size for p in PLATES.iterdir()) <= 750_000
    assert "CC BY 4.0" in sheet
    assert sha256((PLATES.parent / "formula.glb").read_bytes()).hexdigest() == (
        "6511eb5f1d9883d369135a90db9c11194d9d3a2df3f6a70a3dba12cf019766e2"
    )


def test_component_index_covers_the_assembled_car():
    import json
    from scripts.blueprint import PLATES, component_index
    from scripts.component_notes import SYSTEMS
    from pathlib import Path

    catalogue = json.loads((Path(__file__).resolve().parents[1] / "scripts/component-positions.json").read_bytes())
    page = component_index()
    assert len(SYSTEMS) == 11
    assert len({row["name"] for row in catalogue}) == len(catalogue) == 137
    assert {row["system"] for row in catalogue} == set(SYSTEMS)
    art = PLATES.parent / "components"
    assert {f.stem for f in art.glob("*.webp")} == {row["id"] for row in catalogue}
    assert sum(f.stat().st_size for f in art.glob("*.webp")) < 850_000
    for row in catalogue:
        key = row["id"]
        assert page.count(f'id="part-{key}"') == 1
        assert f'href="#part-{key}"' in page and f'?piece={key}#assembly' in page
        assert f'components/{key}.webp?v=' in page
        if row["name"].startswith("Left "):
            assert row["y"] > 50, key
        if row["name"].startswith("Right "):
            assert row["y"] < 50, key
        if key.endswith(("-lf", "-rf")):
            assert row["x"] < 38, key
        if key.endswith(("-lr", "-rr")):
            assert row["x"] > 64, key
    assert ".glb" not in page and "<canvas" not in page
