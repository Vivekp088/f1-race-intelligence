"""Make the globe's small elevation charts from the same laps as Circuit 3D."""

from bisect import bisect_right
import json
from math import dist
from pathlib import Path


def _array(script, name):
    # Read a data literal without executing any JavaScript in the build.
    after = script.read_text(encoding="utf-8").split(name, 1)[1]
    return json.JSONDecoder().raw_decode(after.split("=", 1)[1].lstrip())[0]


def _sample(xs, ys, x):
    k = bisect_right(xs, x)
    if k == 0 or k == len(xs):
        return ys[0] if k == 0 else ys[-1]
    t = (x - xs[k - 1]) / (xs[k] - xs[k - 1])
    return ys[k - 1] + t * (ys[k] - ys[k - 1])


def _sector_distances(layout, length):
    distances = [0]
    for path in layout["s"]:
        points = [tuple(map(float, point.split(","))) for point in path.removeprefix("M").split()]
        distances.append(distances[-1] + sum(dist(a, b) for a, b in zip(points, points[1:])))
    return [length * d / distances[-1] for d in distances]


def _preview(assets, index, venue, layout):
    trace = json.loads((assets / f"ride-{index}.json").read_text(encoding="utf-8"))["trace"]
    positions = [row[5] for row in trace]
    heights = [row[6] for row in trace]  # decimeters
    low, high = min(heights), max(heights)
    if high <= low or positions[0] != 0 or positions[-1] != 30000 or positions != sorted(positions):
        raise ValueError(f"Invalid reference lap for {venue[10]}")

    # Studio divides the replay into three equal sectors, each with 10,000 ticks.
    # Match its survey adjustments at Spa, Madrid and the Suzuka crossing.
    sector_ticks = [0, 10000, 20000, 30000]
    relief = venue[4] or (high - low) / 10
    circuit = venue[10]
    if circuit in {"circuit-de-spa-francorchamps", "madring"}:
        distances = _sector_distances(layout, venue[2] * 1000)
    if circuit == "circuit-de-spa-francorchamps":
        metres, levels = zip(*_array(assets / "geometry/profile.js", "const levels"))
        relief = max(levels) - min(levels)
    if circuit == "madring":
        relief = 26
        anchors = [0, *(_sample(distances, sector_ticks, d) for d in (499, 1771)), 30000]
        recorded = [0, positions[heights.index(low)], positions[heights.index(high)], 30000]

    def elevation(tick):
        if circuit == "circuit-de-spa-francorchamps":
            station = (_sample(sector_ticks, distances, tick) - 155) % metres[-1]
            return _sample(metres, levels, station) - min(levels)
        if circuit == "suzuka-international-racing-course" and 21240 < tick < 22260:
            return 31.8 + .3 * (tick - 21240) / 1020
        if circuit == "madring":
            tick = _sample(anchors, recorded, tick)
        return relief * (_sample(positions, heights, tick) - low) / (high - low)

    # Match the compact replay's circular smoothing, then keep one in five
    # points for this 40 px chart. Preserve the crest and both ends of the lap.
    line = [elevation(t) for t in range(0, 30000, 50)]
    for _ in range(3):
        line = [(line[i - 1] + 2 * h + line[(i + 1) % len(line)]) / 4 for i, h in enumerate(line)]
    peak = line.index(max(line))
    samples = [round(100 * h / relief) for h in line[::5]]
    samples[round(peak / 5) % len(samples)] = round(100 * line[peak] / relief)
    return [relief, peak, layout["year"], samples]


def inject_atlas_profiles(pages: Path) -> None:
    assets = pages / "assets"
    venues = _array(assets / "circuits.js", "window.venues")
    layouts = _array(assets / "layouts.js", "window.lapLayouts")
    if len(venues) != len(layouts):
        raise ValueError("Venue and reference lap counts differ")
    data = [_preview(assets, i, venue, layouts[i]) for i, venue in enumerate(venues)]
    script = assets / "atlas-profile.js"
    source = script.read_text(encoding="utf-8")
    placeholder = "/*ATLAS_PROFILES*/[]"
    if source.count(placeholder) != 1:
        raise ValueError("Missing atlas profile placeholder")
    script.write_text(source.replace(placeholder, json.dumps(data, separators=(",", ":"))), encoding="utf-8")
