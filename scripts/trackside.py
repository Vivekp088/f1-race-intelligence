"""Build readable first-race examples from the same files used in replay."""

import base64
import gzip
import json
import re


def weekend(out, session):
    assets = out / "assets"
    index = (assets / "snapshots.js").read_text(encoding="utf-8")
    filename = re.search(f'"{session}":"(laps-[a-f0-9]+.b64)"', index)[1]
    return json.loads(gzip.decompress(base64.b64decode((assets / filename).read_bytes())))[str(session)]


def lap_demo(out):
    laps, stints = weekend(out, 10006)[:2]
    rows = []
    for number in (1, 4):
        times = {lap[1]: lap[2] for lap in laps if lap[0] == number}
        runs = [s[2:5] for s in stints if s[0] == number]
        rows.append([[times[i], next(tyre for start, end, tyre in runs if start <= i <= end)]
                     for i in range(1, 54)])
    if rows[0][23][0] != 92291 or rows[1][23][0] != 92717:
        raise ValueError("Recheck Suzuka lap 24 before publishing the example")
    return f"""<section class="lap-demo" data-times='{json.dumps(rows, separators=(",", ":"))}'>
<h2>Follow two cars for a lap</h2>
<p>Japan, 2025. Each row shows how long the driver took to complete the same lap. A smaller time is faster.</p>
<div class="lap-knob" hidden><button type="button" aria-label="Previous lap">−</button>
<label>Lap <output for="tour-lap">24</output> of 53<input id="tour-lap" type="range" min="1" max="53" value="24"></label>
<button type="button" aria-label="Next lap">+</button></div>
<div class="pair-clock"><b>Verstappen</b><span>Hard</span><strong>1:32.291</strong></div>
<div class="pair-clock"><b>Norris</b><span>Hard</span><strong>1:32.717</strong></div>
<p class="lap-verdict" role="status">Verstappen was 0.426 s faster on lap 24.</p>
<p>That difference is for one lap. The race gap also includes everything that happened before it. Try laps 21–23 to see the time both drivers spent changing tyres.</p>
<a href="../../replay.html?session=10006&amp;lap=24&amp;drivers=VER,NOR">Watch lap 24 in Replay</a>
</section>"""


def tyre_guide(out, root):
    rows = []
    for key, number, venue, driver in [(10006, 4, "Japan", "Norris"), (10014, 81, "Bahrain", "Piastri"),
                                      (9693, 4, "Australia", "Norris")]:
        runs = [s[2:6] for s in weekend(out, key)[1] if s[0] == number]
        # Keep the recorded final rain stint only. Early Melbourne fragments
        # are not evidence of separate pit visits.
        if key == 9693:
            runs = runs[-1:]
        bars, captions = [], []
        for start, end, tyre, age in runs:
            length = end - start + 1
            bars.append(f'<i class="rubber-{tyre}" style="flex:{length}">{tyre[0]} {length}</i>')
            captions.append(f'<li>{tyre.title()} · laps {start}–{end} · <b>{length} laps</b></li>')
        rows.append(f"""<div class="run"><b>{venue} 2025 · {driver}{' · final stint' if key == 9693 else ''}</b>
<div class="stint-band" aria-hidden="true">{''.join(bars)}</div><ul>{''.join(captions)}</ul></div>""")
    return f"""<section class="tyre-guide">
<h2>What can you see on the tyre?</h2>
<p>In dry weather the smooth rubber is called a slick. Look for the coloured ring on the side. When you see yellow, the driver is on that weekend’s medium tyre.</p>
<div class="tread">{''.join(f'<div class="rubber-{kind}"><i aria-hidden="true"></i><b>{label}</b><small>{use}</small></div>' for kind, label, use in [
    ('SOFT','Soft','Red · dry'),('MEDIUM','Medium','Yellow · dry'),('HARD','Hard','White · dry'),
    ('INTERMEDIATE','Intermediate','Green · damp'),('WET','Full wet','Blue · standing water')])}</div>
<p>Grooves give water a way out. Intermediates work on a damp surface. Full wets clear more water, but spray can make it unsafe to race even when the tyres have grip.</p>
<h2>How long does one set last?</h2>
<p>A <strong>stint</strong> is the run on one set. Count both the first and last laps. From lap 22 through lap 53, Norris raced on the same hard tyres for 32 laps.</p>
{''.join(rows)}
<p>Each strip covers the laps shown. Piastri used two different sets of mediums. His second set ran seven laps longer. Fuel load, traffic, temperature and the finish line all influence when a stint ends. These are recorded runs, not maximum lifespans.</p>
<p><a href="{root}studio.html?session=10014&amp;view=strategy">Study the Bahrain stops</a> · <a href="https://openf1.org/#stints">OpenF1 stint records</a></p>
<details><summary>How big is a Formula 1 tyre?</summary>
<p>For a 2026 slick, read <b>280/705-18</b> as a nominal width of 280 mm, an outside diameter of 705 mm and an 18-inch wheel rim. The rim is the metal part in the middle.</p>
<div class="measure"><div><b>Front</b><i></i>280 × 705 mm</div><div><b>Rear</b><i></i>375 × 710 mm</div></div>
<p>The wider rear tyres put power onto the road. The widths above are drawn to the same scale. A circle 705 mm across measures about 2.21 m around, using π times diameter. A loaded, rolling tyre can travel a different distance per revolution.</p>
<p><a href="https://www.f1network.net/main/williams-f1/s107/st208175/atlassian-williams-f1-team-fw48-technical-specifications">FW48 tyre sizes</a> · <a href="https://press.pirelli.com/pirelli-reveals-2026-f1-tyres-a-fresh-logo-design-and-new-compounds/">Pirelli’s 2026 changes</a></p></details>
</section>"""
