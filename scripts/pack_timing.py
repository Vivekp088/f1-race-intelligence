"""Pack saved OpenF1 responses (laps<ID> and stints<ID>) into versioned browser chunks."""
import base64
import gzip
import hashlib
import json
import sys
from datetime import datetime
from pathlib import Path


def encode(value):
    return json.dumps(value, separators=(",", ":"))


def milliseconds(seconds):
    return None if seconds is None else round(seconds * 1000)


def pack(source, target):
    races = json.loads((target / "catalogue.js").read_text().split("window.raceCatalogue=")[1].split(";\n")[0])
    manifest = {}
    for offset in range(0, len(races), 5):
        group = {}
        for race in races[offset:offset + 5]:
            key = race["id"]

            def rows(kind):
                path = source / f"{kind}{key}"
                if not path.exists():
                    print("Missing", kind, key)
                    return []
                data = json.loads(path.read_bytes())
                if not data or any(x["session_key"] != key for x in data):
                    raise ValueError(path)
                return data

            laps = []
            for row in rows("laps"):
                start = row.get("date_start")
                laps.append([row["driver_number"], row["lap_number"],
                             *[milliseconds(row.get(k)) for k in ("lap_duration", "duration_sector_1", "duration_sector_2", "duration_sector_3")],
                             row.get("st_speed"), int(bool(row.get("is_pit_out_lap"))),
                             milliseconds(datetime.fromisoformat(start).timestamp()) if start else None])
            stints = [[x.get(k) for k in ("driver_number", "stint_number", "lap_start", "lap_end", "compound", "tyre_age_at_start")] for x in rows("stints")]
            group[key] = [laps, stints]
        data = base64.b64encode(gzip.compress(encode(group).encode(), mtime=0))
        name = "laps-" + hashlib.sha256(data).hexdigest()[:12] + ".b64"
        (target / name).write_bytes(data)
        manifest.update(dict.fromkeys(group, name))
    (target / "snapshots.js").write_text("window.lapFiles=" + encode(manifest) + ";\n")


if __name__ == "__main__":
    pack(Path(sys.argv[1]), Path(__file__).resolve().parents[1] / "site" / "assets")
