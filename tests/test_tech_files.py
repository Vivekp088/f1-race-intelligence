"""Keep the reading library discoverable without growing the global navigation."""

from pathlib import Path
from re import findall

from scripts import blueprint, knowledge, tech_files, wayfinding


def test_garage_tabs_and_shared_search_label():
    route = knowledge.ROUTE
    for slug, current in [
        ("car/index.html", "Car explorer"),
        ("car/history/index.html", "History"),
        ("learn/research/index.html", "R&amp;D"),
        (route + "index.html", "Tech Files"),
        (route + "f-duct/index.html", "Tech Files"),
    ]:
        html = wayfinding.header(slug, "Example", "../" * slug.count("/"), guide_preview=True)
        mast, tabs = html.split('id="garage-tools"')
        assert 'data-section="Garage"><a ' in mast
        assert 'aria-current="true">Garage</a>' in mast
        assert 'data-section="Tech Files"' not in mast
        assert 'data-section="Engineering guide"' not in mast
        assert mast.count('class="ri-in-guide"') == 4
        assert len(findall(r"<a ", tabs)) == 8
        assert tabs.endswith(
            '/learn/engineering/"'
            + (
                ' aria-current="page"'
                if slug == route + "index.html"
                else ' aria-current="location"'
                if slug.startswith(route)
                else ""
            )
            + ">Tech Files</a></nav>"
        )
        assert findall('aria-current="(?:location|page)">([^<]*)', tabs) == [current]
        assert tabs.index(">History<") < tabs.index(">Tech Files<")
    assert "garage-tools" not in wayfinding.header("learn/index.html", "Learn", "../", guide_preview=True)
    assert "ri-in-guide" not in (blueprint.PLATES.parent / "assembly.html").read_text(encoding="utf-8")
    assert "ri-in-guide" not in blueprint.drawing() + blueprint.component_index()


def test_drawing_targets_and_illustration_coverage():
    topics, sources = knowledge.registry()
    cards = knowledge.module_cards(guide_preview=True)
    assert cards.count("tf-cover") == len(knowledge.MODULES) == 8
    assert len(set(tech_files.COVERS.values())) == 7
    assert set(tech_files.POINTS) <= set(tech_files.NOTES)
    assert len(tech_files.NOTES) == 35 and len(tech_files.SECTIONS) == 2
    assert set(tech_files.NOTES).isdisjoint(tech_files.SECTIONS)
    assert set(tech_files.NOTES) | set(tech_files.SECTIONS) <= set(topics)
    assert {n for n, note in tech_files.NOTES.values()} == set(blueprint.LANDMARKS)
    index = blueprint.component_index()
    for slug, topic in topics.items():
        html = knowledge.reading(topic, sources, (), guide_preview=True)
        has_drawing = slug in tech_files.NOTES or slug in tech_files.SECTIONS
        assert html.count('class="tf-views"') == int(has_drawing), slug
        assert html.count('id="blueprint"') == int(has_drawing)
        if not has_drawing:
            continue
        assert 'aria-controls="tf-plate"' in html and 'aria-controls="tf-diagram"' in html
        assert 'id="tf-diagram"' in html and 'id="tf-plate"' in html
        assert ".glb" not in html and "<canvas" not in html
        if slug in tech_files.SECTIONS:
            assert "#part-floor" in html and 'id="part-floor"' in index
            assert ('class="tf-upper"' in html) == (slug == "double")
            continue
        assert "2025 MCL39 reference" in html and "CC BY 4.0" in html
        name, _ = tech_files.NOTES[slug]
        assert tech_files.asset(name) in html
        points = tech_files.POINTS.get(slug, blueprint.LANDMARKS[name])
        for part, label in points:
            assert f'id="part-{part}"' in index
            assert html.count(f'#part-{part}"') == 2
            assert label in html
            x, y = tech_files.anchors()[name][part]
            assert 0 < x < 760 and 0 < y < 420
            assert f'<circle cx="{x}" cy="{y}"' in html


def test_no_new_model_or_third_party_code():
    directory = Path(blueprint.PLATES)
    for name in tech_files.TITLES:
        assert (directory / (name + ".webp")).stat().st_size < 19 * 1024
    for slug in tech_files.NOTES:
        reference = tech_files.reference(slug)
        assert all(url.startswith("../../../") for url in findall(r'(?:href|src)="([^"]+)"', reference))
        assert "<script" not in reference and "onload=" not in reference
