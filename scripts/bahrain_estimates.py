"""Reproduce the Bahrain 2025 car 63 estimates from three local OpenF1 JSON files.

Download https://api.openf1.org/v1/{endpoint}?session_key=10014&driver_number=63
for endpoints laps, location and car_data, then pass their paths in that order.
Run with Python and NumPy. Output is the JSON object embedded in research/lab.js.
"""
import json
import sys
from datetime import datetime
from pathlib import Path

import numpy as np

TRAIN = [*range(2, 13), *range(15, 32)]  # Exclude starts, pits and Safety Car.


def read(path):
    records = json.loads(Path(path).read_text(encoding="utf-8"))
    if not all(r["session_key"] == 10014 and r["driver_number"] == 63 for r in records):
        raise ValueError("Expected Bahrain 2025 race, car 63")
    return records


def time(value):
    return datetime.fromisoformat(value).timestamp()


def allocate(seconds, parts):
    """Round cumulative boundaries, preserving the recorded lap to the ms."""
    boundaries = np.rint(np.cumsum(parts) * seconds * 1000 / sum(parts))
    return np.diff(np.r_[0, boundaries]).astype(int).tolist()


def build(laps, positions, telemetry):
    laps = {r["lap_number"]: r for r in laps}
    pt, x, y = np.array(sorted((time(r["date"]), r["x"], r["y"]) for r in positions)).T
    st, speed = np.array(sorted((time(r["date"]), r["speed"]) for r in telemetry)).T

    def xy(u):
        return np.array([np.interp(u, pt, x), np.interp(u, pt, y)])

    def duration(n):
        return laps[n]["lap_duration"]

    def sectors(n):
        return np.array([laps[n][f"duration_sector_{i}"] for i in (1, 2, 3)])

    # Learn a center and travel direction at the line and both sector boundaries.
    crossings = [time(laps[n]["date_start"]) + np.r_[0, sectors(n).cumsum()[:2]]
                 for n in TRAIN]
    gates = []
    for samples in np.array(crossings).T:
        center = np.median([xy(u) for u in samples], axis=0)
        direction = np.median([xy(u + .45) - xy(u - .45) for u in samples], axis=0)
        gates.append((center, direction / np.linalg.norm(direction)))
    shares = np.median([sectors(n) / duration(n) for n in TRAIN], axis=0)

    def crossing(gate, near):
        center, direction = gate
        start, end = np.searchsorted(pt, [near - 4, near + 4])
        z = (xy(pt[start:end]).T - center) @ direction
        for k in np.flatnonzero((z[:-1] <= 0) & (z[1:] > 0)):
            a, b = pt[start + k:start + k + 2]
            if not 0 < b - a <= .8:
                continue
            # Match the fraction of distance using linearly varying car speed.
            fraction = -z[k] / (z[k + 1] - z[k])
            v0, v1 = np.interp([a, b], st, speed)
            if min(v0, v1) <= 0:
                continue
            f = fraction * (v0 + v1) / (v0 + np.sqrt(v0**2 + fraction * (v1**2 - v0**2)))
            u = a + (b - a) * f
            if np.linalg.norm(xy(u) - center) < 180:
                return u
        return np.nan

    def estimate(n):
        # Reported lap 38 start is offset. Anchor to lap 36 and sum official laps.
        u = time(laps[36]["date_start"]) + sum(duration(i) for i in range(36, n))
        d = duration(n)
        samples = speed[(st >= u) & (st < u + d)]
        fallback = allocate(d, shares)
        if len(np.unique(samples)) < 20:
            return {"model": fallback}
        a, b, c, finish = [crossing(gates[i], u + offset)
                           for i, offset in [(0, 0), (1, 31), (2, 73), (0, d)]]
        if not 28 < b - a < 34:
            return {"model": fallback}
        first = round(1000 * (b - a))
        partial = [first] + allocate(d - first / 1000, shares[1:])
        if not (abs(finish - a - d) < .5 and 38 < c - b < 46 and 20 < finish - c < 27):
            return {"model": fallback, "partial": partial}
        return {"model": fallback, "partial": partial,
                "trace": allocate(d, np.diff([a, b, c, finish]))}

    # Predictions are made before reading either held-out sector result.
    estimates = {n: estimate(n) for n in range(36, 58)}
    validation = {}
    for method in ("trace", "partial", "model"):
        errors = np.array([estimates[n][method] - np.rint(1000 * sectors(n))
                           for n in (36, 37)]).astype(int)
        validation[method] = {"errors": errors.tolist(),
                              "mae": round(float(abs(errors).mean()), 1),
                              "max": int(abs(errors).max())}
    rows = {}
    for n in range(38, 58):
        method = next(m for m in ("trace", "partial", "model") if m in estimates[n])
        rows[n] = [method, *estimates[n][method]]
    return {"validation": validation, "rows": rows}


if __name__ == "__main__":
    print(json.dumps(build(*(read(path) for path in sys.argv[1:]))))
