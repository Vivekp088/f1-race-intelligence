from unittest.mock import patch

import pandas as pd
from streamlit.testing.v1 import AppTest


def test_nonoverlapping_telemetry_keeps_individual_traces():
    script = """
from types import SimpleNamespace
import fastf1
import pandas as pd
from views.telemetry import render

results = pd.DataFrame({'Abbreviation': ['AAA', 'BBB']})
laps = fastf1.core.Laps({
    'Driver': ['AAA', 'BBB'],
    'DriverNumber': ['1', '2'],
    'LapTime': pd.to_timedelta([90, 91], unit='s'),
    'LapNumber': [1, 1],
})
render(SimpleNamespace(results=results, laps=laps), (2025, 1, 'R'))
"""

    def driver_lap(year, round_number, code, driver):
        distance = [0, 20] if driver == "AAA" else [50, 70]
        return pd.DataFrame({
            "Distance": distance,
            "Time": pd.to_timedelta([0, 1], unit="s"),
            "Speed": [100, 130],
        }), 90

    with patch("views.telemetry.fastest_lap_data", side_effect=driver_lap):
        app = AppTest.from_string(script).run()
        app.button[0].click().run()
    assert not app.exception
    assert len(app.get("plotly_chart")) == 1
    assert any("overlapping distance" in message.value for message in app.info)
