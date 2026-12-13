"""Prepare faithful, background-clean presentation PNGs from genuine F1 assets.

Run during the GitHub Pages build. Team/season source, SHA256 and original
artwork come from the SportsDataverse archived Formula1.com manifest already
embedded in site/standings/team-logos.js. No source binaries are committed.

Only a large, unambiguous, edge-connected solid color is removed. Full
original images and links remain available in the deployed attribution panel.
"""
from __future__ import annotations

import argparse
from collections import deque
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import io
import json
from pathlib import Path
import re
import time
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "site" / "standings" / "team-logos.js"
CDN = "https://sdv.nyc3.cdn.digitaloceanspaces.com/assets/public/sha256/"
IDENTIFIER = re.compile(r"^[a-z][a-z0-9_]*$")
SHA = re.compile(r"^[0-9a-f]{64}$")
EXTENSIONS = {"svg", "png", "jpg", "jpeg"}
MAX_BYTES = 800_000
MAX_SIDE = 650


def source_manifest(source: str) -> list[tuple[int, str, dict]]:
    match = re.search(r"\bconst DATA=(\{.*?\});\s*const ALIASES=", source, re.S)
    if not match:
        raise ValueError("Cannot locate the reviewed, complete official F1 team manifest.")
    data = json.loads(match.group(1))
    records = []
    for team, years in data.items():
        if not IDENTIFIER.fullmatch(team):
            raise ValueError(f"Unsafe constructor ID {team!r}")
        for year_s, entry in years.items():
            year = int(year_s)
            if year < 2016 or year > 2026:
                continue
            mark = entry.get("marks", {}).get("default")
            if not mark or not SHA.fullmatch(mark.get("sha", "")) or mark.get("ext") not in EXTENSIONS:
                raise ValueError(f"Missing authentic {team} {year} source hash.")
            records.append((year, team, mark))
    if len(records) < 110:
        raise ValueError(f"Expected all 2016–2026 historic constructors, got {len(records)}.")
    return sorted(records)


def clear_solid_backdrop(image: Image.Image) -> tuple[Image.Image, bool, float]:
    """Conservatively remove a connected solid tile, preserving interior art."""
    output = image.convert("RGBA")
    width, height = output.size
    if width < 12 or height < 12 or width * height > 1_100_000:
        return output, False, 0.0
    pixels = output.load()
    corners = [pixels[0, 0], pixels[width - 1, 0],
               pixels[0, height - 1], pixels[width - 1, height - 1]]
    if any(c[3] < 230 for c in corners):
        return output, False, 0.0
    background = corners[0][:3]
    if any(max(abs(c[i] - background[i]) for i in range(3)) > 10 for c in corners):
        return output, False, 0.0

    def close(x: int, y: int) -> bool:
        pixel = pixels[x, y]
        return pixel[3] > 0 and max(abs(pixel[i] - background[i]) for i in range(3)) <= 18

    visited = bytearray(width * height)
    queue = deque()

    def push(x: int, y: int) -> None:
        index = y * width + x
        if not visited[index] and close(x, y):
            visited[index] = 1
            queue.append((x, y))

    for x in range(width):
        push(x, 0)
        push(x, height - 1)
    for y in range(height):
        push(0, y)
        push(width - 1, y)
    background_points: list[tuple[int, int]] = []
    while queue:
        x, y = queue.popleft()
        background_points.append((x, y))
        if x > 0:
            push(x - 1, y)
        if y > 0:
            push(x, y - 1)
        if x + 1 < width:
            push(x + 1, y)
        if y + 1 < height:
            push(x, y + 1)
    fraction = len(background_points) / (width * height)
    # Do not delete a narrow outline or a partly colored team crest.
    # Never turn a near-solid original logo into an invisible image.
    if fraction < 0.40 or fraction > 0.985:
        return output, False, fraction
    for x, y in background_points:
        r, g, b, _ = pixels[x, y]
        pixels[x, y] = (r, g, b, 0)
    return output, True, fraction


def decode_image(raw: bytes, ext: str) -> Image.Image:
    if ext == "svg":
        # CairoSVG is a build-only dependency, not required by the app/test environment.
        import cairosvg
        # Render the actual official SVG at a crisp, fixed high resolution.
        # This is a presentation raster only; the source remains genuine SVG.
        raster = cairosvg.svg2png(bytestring=raw, output_width=MAX_SIDE)
        image = Image.open(io.BytesIO(raster))
    else:
        image = Image.open(io.BytesIO(raw))
    image.load()
    image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
    return image.convert("RGBA")


def verified_download(mark: dict) -> bytes:
    digest, ext = mark["sha"], mark["ext"]
    uri = CDN + digest[:2] + "/" + digest + "." + ext
    last_error: Exception | None = None
    for attempt in range(2):
        try:
            request = Request(uri, headers={"User-Agent": "F1RaceIntelligence-v0.4.1/Build"})
            with urlopen(request, timeout=18) as response:
                data = response.read(MAX_BYTES + 1)
            if not (100 < len(data) <= MAX_BYTES):
                raise ValueError(f"Unexpected asset size ({len(data)} bytes)")
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError("Official archive asset SHA256 mismatch")
            return data
        except (OSError, ValueError) as exc:
            last_error = exc
            if attempt == 0:
                time.sleep(0.35)
    raise RuntimeError(f"Authentic logo asset unavailable: {digest[:12]}") from last_error


def make_one(item: tuple[int, str, dict]) -> tuple[str, bytes, dict]:
    year, team, mark = item
    source = verified_download(mark)
    image = decode_image(source, mark["ext"])
    cleaned, changed, fraction = clear_solid_backdrop(image)
    stream = io.BytesIO()
    cleaned.save(stream, format="PNG", optimize=True)
    name = f"{year}/{team}.png"
    return name, stream.getvalue(), {
        "year": year, "team": team, "source_sha256": mark["sha"],
        "original_format": mark["ext"].upper(), "display_format": "PNG",
        "removed_flat_backdrop": changed, "background_fraction": round(fraction, 3),
        "original_url": mark["origin"],
        "attribution": "Original Formula1.com constructor artwork, archived by SportsDataverse",
    }


def produce(destination: Path, entries: list[tuple[int, str, dict]]) -> dict:
    destination.mkdir(parents=True, exist_ok=True)
    found = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        tasks = {pool.submit(make_one, item): item for item in entries}
        for completed in as_completed(tasks):
            name, image, info = completed.result()
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(image)
            found[name] = info
    if len(found) != len(entries):
        raise ValueError("Some authentic season logos were not normalized.")
    report = {"count": len(found), "files": {key: found[key] for key in sorted(found)}}
    (destination / "sources.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print("Prepared", len(found), "original-derived constructor logos;",
          sum(x["removed_flat_backdrop"] for x in found.values()), "flat backgrounds cleared")
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "dist/pages/assets/logos-normalized")
    args = parser.parse_args()
    entries = source_manifest(MANIFEST.read_text(encoding="utf-8"))
    produce(args.output, entries)


if __name__ == "__main__":
    main()
