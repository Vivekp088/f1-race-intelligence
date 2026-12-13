"""Read fresh synthetic racing data for offline integration tests."""

import json
from pathlib import Path


def synthetic_race():
    return json.loads(
        (Path(__file__).parent / "fixtures" / "synthetic_race.json").read_text(encoding="utf-8")
    )
