"""Basic navigation contracts independent of any live F1 services."""

from components.ui_nav import PAGE_GROUPS, PAGE_DETAILS, all_pages, page_label, page_summary


def test_navigation_items_are_unique_and_documented():
    pages = all_pages()
    assert len(pages) == len(set(pages))
    assert set(pages) == set(PAGE_DETAILS)
    assert set(PAGE_GROUPS) == {"Start here", "Watch & follow", "Analyze a race", "Advanced tools"}
    for page in pages:
        assert page_label(page).strip()
        assert len(page_summary(page)) > 12


def test_guide_is_in_start_here():
    assert "Guide & Data Flow" in PAGE_GROUPS["Start here"]
