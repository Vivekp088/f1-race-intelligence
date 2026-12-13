import unittest
from pathlib import Path
from streamlit.testing.v1 import AppTest

from components.ui_nav import PAGE_GROUPS


class NavigationTests(unittest.TestCase):
    def test_all_pages_without_network_on_start(self):
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / 'app.py'), default_timeout=20).run()
        self.assertEqual(len(app.exception), 0)
        for group, pages in PAGE_GROUPS.items():
            app.sidebar.selectbox[0].set_value(group).run()
            self.assertEqual(len(app.exception), 0, group)
            for page in pages:
                app.sidebar.radio[0].set_value(page).run()
                self.assertEqual(len(app.exception), 0, page)


if __name__ == '__main__':
    unittest.main()


def test_guide_shortcuts_and_context_controls():
    app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / "app.py"), default_timeout=25).run()
    assert not app.sidebar.text_input
    app.sidebar.toggle(key="show_live_login").set_value(True).run()
    assert app.sidebar.text_input
    app.sidebar.button[0].click().run()
    assert not app.exception
    assert app.sidebar.radio[0].value == "Guide & Data Flow"
    assert not app.sidebar.text_input
    app.button(key="jump_Telemetry Analysis").click().run()
    assert not app.exception
    assert app.sidebar.radio[0].value == "Telemetry Analysis"
    assert not app.sidebar.text_input
    assert any(b.label == "Find Grand Prix sessions" for b in app.sidebar.button)
