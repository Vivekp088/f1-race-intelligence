"""Build the offline Bahrain comparison. Keep source differences visible."""

import json
from pathlib import Path

if __package__:
    from .trackside import weekend
else:
    from trackside import weekend

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/bahrain-tires.json"
REVISION = "f7a5324cae589ecdbfbf15a114b784dec180b1f6"
SOURCE = f"https://github.com/TracingInsights-Archive/2025/tree/{REVISION}/Bahrain%20Grand%20Prix/Race"
DRIVERS = "PIA RUS NOR VER ALB ALO ANT BEA BOR DOO GAS HAD HAM HUL LAW LEC OCO SAI STR TSU".split()


def extract(directory):
    """Separate import, run only on a local checkout of the pinned archive."""
    import hashlib
    base = directory / "Bahrain Grand Prix/Race"
    drivers = {}
    for code in DRIVERS:
        data = (base / code / "laptimes.json").read_bytes()
        a = json.loads(data)
        n = len(a["lap"])
        if a["lap"] != list(range(1, n + 1)) or a["drv"] != [code] * n:
            raise ValueError(f"Nonconsecutive laps or mismatched driver for {code}")
        # Retain the fields absent from the replay plus a digest of matching keys.
        # Times and compounds are read from the existing session during the build.
        keys, samples = [], []
        for i in range(n):
            ms = round(a["time"][i] * 1000)
            keys.append((i + 1, None if not i else ms, a["compound"][i], a["life"][i]))
            status = "".join(flag for key, flag in [("pin", "I"), ("pout", "O")] if a[key][i] != "None")
            if "4" in a["status"][i]:
                status += "S"
            if not a["iacc"][i] or a["del"][i]:
                status += "X"
            samples.append([a["pos"][i], a["wTT"][i], int(a["fresh"][i]), status])
        drivers[code] = {
            "driver": int(a["dNum"][0]), "source_sha256": hashlib.sha256(data).hexdigest(),
            "match": digest(keys), "start_ms": round(a["time"][0] * 1000), "samples": samples,
        }
    DATA.write_text(json.dumps({"revision": REVISION, "session": 10014, "drivers": drivers},
                               separators=(",", ":")) + "\n", encoding="utf-8")


def digest(rows):
    import hashlib
    return hashlib.sha256(json.dumps(rows, separators=(",", ":")).encode("ascii")).hexdigest()


def compare(out):
    extract_data = json.loads(DATA.read_text(encoding="utf-8"))
    if extract_data["revision"] != REVISION or extract_data["session"] != 10014:
        raise ValueError("Unexpected Bahrain source")
    laps, stints = weekend(out, 10014)[:2]
    result = {}
    for code in DRIVERS:
        r = extract_data["drivers"][code]
        number = r["driver"]
        times = {lap[1]: lap[2] for lap in laps if lap[0] == number and lap[2] is not None}
        tires = {i: (compound, age + i - start + 1)
                 for d, _, start, end, compound, age in stints if d == number
                 for i in range(start, end + 1)}
        keys, rows = [], []
        for i, (pos, temp, new, flag) in enumerate(r["samples"], 1):
            compound, life = tires[i]
            ms = times[i]
            keys.append((i, ms if i > 1 else None, compound, life))
            if compound not in {"SOFT", "MEDIUM", "HARD"} or not 1 <= pos <= 20 or not 0 < temp < 90:
                raise ValueError("Invalid race sample")
            rows.append([compound.title(), life, ms, pos, temp, new, flag])
        if len(times) != len(rows) or r["match"] != digest(keys):
            raise ValueError(f"Timing or tire mismatch for {code}. Check the two source versions.")
        result[code] = {"first": r["start_ms"], "laps": rows}
    return result


if __name__ == "__main__":
    import sys
    extract(Path(sys.argv[1]))
