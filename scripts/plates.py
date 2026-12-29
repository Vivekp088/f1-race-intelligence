"""Original vector diagrams. Distances and angles are deliberately schematic."""

from html import escape


def path(d, c="ink", w=3, extra=""):
    return f'<path d="{d}" fill="none" stroke="var(--{c})" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def paint(d, fill="url(#alloy)", edge="#a8bfd3"):
    return f'<path d="{d}" fill="{fill}" stroke="{edge}" stroke-width="1.5"/>'


def box(x, y, w, h, fill="#23394c", edge="#7994ae", r=6, attr=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{edge}" stroke-width="2" {attr}/>'


def ring(x, y, r, c="ice", w=2, fill="none", attr=""):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="var(--{c})" stroke-width="{w}" {attr}/>'


def group(s, attr):
    return f"<g {attr}>{s}</g>"


def label(x, y, s, c="white", anchor="start"):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" fill="var(--{c})">{escape(s)}</text>'


def arrow(d, c="heat", w=3):
    return path(d, c, w, f'marker-end="url(#{c})"')


def tyre(x, y, attr="", w=126, h=64):
    return group(
        box(x - w / 2, y - h / 2, w, h, "url(#rubber)", "#869bad", 12)
        + "".join(path(f"M{x - w / 2 + 5} {y + i * h}h{w - 10}", "rim", 1) for i in [-0.36, 0.36])
        + path(f"M{x - w / 2 - 8} {y}h{w + 16}", "ice", 2),
        attr,
    )


def steering():
    s = path("M20 155H658", "rim", 1, 'stroke-dasharray="9 8"')
    s += paint("M0 78 L86 82 224 111 518 127 Q574 128 580 155 Q574 182 518 183 L224 199 86 228 0 232Z")
    s += paint("M0 98 Q135 96 161 155 Q135 214 0 212", "#101b27")
    s += paint("M557 36Q624 28 635 55L612 154 635 255Q624 282 557 274L566 156Z")
    for x in (580, 594, 609):
        s += path(f"M{x} 44l-13 111 13 111", "rim", 3)
    s += path("M546 35H646 M546 275H646", "ice", 5)
    for sign in (-1, 1):
        hub = 155 + sign * 77
        for x in (220, 320, 460):
            s += path(f"M{x} {155 + sign * 36}L372 {hub}", "carbon", 9)
            s += path(f"M{x} {155 + sign * 36}L372 {hub}", "rim", 2)
        s += box(347, hub - 6, 49, 12, "#73899b")
        y = 155 + sign * 100
        s += tyre(373, y, f'data-toe="{sign}"')
        s += path(f"M325 {155 + sign * 28}L330 {hub}", "heat", 6, f'data-link="{sign}"')
        s += ring(325, 155 + sign * 28, 6, "white", 2, "#ee643c")
        s += path(f"M290 {y}h174", "white", 1, 'stroke-dasharray="5 8"')
    s += box(313, 117, 24, 76, "#14293b")
    s += group(
        path("M100 155H322", "carbon", 19)
        + path("M100 155H322", "ice", 6)
        + box(76, 117, 28, 76, "#151f26", "#d1dfed", 10)
        + path("M84 133v44", "heat", 7),
        'data-column=""',
    )
    s += arrow("M207 137H135") + label(31, 58, "01  Pull", "heat") + path("M74 69L91 109", "heat", 2)
    s += label(183, 286, "02  Rack", "ice") + path("M279 267L320 198", "ice", 2)
    s += label(458, 61, "03  Toe", "ice") + path("M451 71l-25 15", "ice", 2)
    return s


def profile(halo=False):
    s = paint("M27 213L128 182L211 159L282 158L320 83L358 81L418 109L523 142L547 187L634 204L637 226L27 226Z")
    s += paint("M170 184L268 160L344 130L391 143L509 194L400 215L190 214Z", "#223d52")
    s += path("M155 213H497", "ice", 3) + (path("M216 157Q229 96 299 139L304 155", "ink", 8) if halo else "")
    s += ring(277, 137, 14, "heat", 4, "#152331")
    for x in (120, 540):
        s += ring(x, 192, 56, "rim", 2, "url(#rubber)") + ring(x, 192, 33, "ink", 3, "#111b27")
        s += "".join(path(f"M{x} 164v56", "rim", 3, f'transform="rotate({a} {x} 192)"') for a in range(0, 180, 30))
        s += ring(x, 192, 10, "ice", 2, "#152231")
    return s + path("M30 252H650", "rim", 2)


def side(row):
    k = row["plate"]
    s = profile("202" in row["car"])
    if k in ("wing", "flex", "duct", "exhaust", "fan"):
        s += path("M599 202V89", "rim", 8) + paint("M490 91 Q528 117 618 86L620 98Q549 140 490 91")
    if k in ("wing", "flex"):
        s += group(paint("M546 70Q585 80 639 41L644 56Q588 94 546 70", "#f98159"), 'data-flap=""')
        s += ring(592, 67, 5, "white", 2, "#09171d") + arrow("M532 80q-7-42 47-47", "ice")
        return s, "Fixed plane", "Flap rotation" if k == "wing" else "Test load"
    if k == "duct":
        s += path("M124 109L159 109L216 171H336L476 130L575 112", "ice", 7)
        s += path("M231 171V141", "heat", 6) + ring(231, 141, 8, "heat", 2, "#0c1824", 'data-vent=""')
        s += group(
            arrow("M334 166L483 126L608 100", "heat", 5) + path("M612 100q50 18 10 38t38 15", "heat", 3), 'data-jet=""'
        )
        return s, "Cockpit vent", "Wing slot"
    if k == "floor":
        s += arrow("M45 246H381Q473 244 626 202", "ice", 5)
        if row["slug"] == "double":
            s += arrow("M211 234H374Q458 217 483 197T619 166")
        else:
            s += arrow("M315 191V232") + arrow("M400 191V232")
        return s, "Narrow throat", "Upper channel" if row["slug"] == "double" else "Expansion"
    if k == "exhaust":
        s += path("M390 155L471 128H543", "rim", 10)
        early = row["slug"] in ("blown-floor", "renault", "rb6")
        s += arrow("M468 128Q534 191 625 208" if early else "M469 128Q564 129 650 107", "heat", 6)
        s += arrow("M257 243H401L632 194", "ice", 4)
        if not early:
            s += path("M573 122l37 -16", "white", 5)
        return s, "Exhaust jet", "Floor exit"
    if k == "fan":
        s += ring(597, 159, 48, "ice", 4, "#1f344a")
        s += "".join(
            path("M597 159q28-6 20-33", "ink", 10, f'transform="rotate({a} 597 159)"') for a in range(0, 360, 60)
        )
        return s + arrow("M200 241H385L555 194", "ice") + arrow("M596 159h62"), "Sealed floor", "Fan"
    if k in ("halo", "safety"):
        s += path("M202 156L214 108Q232 93 306 120L329 159", "heat", 8)
        if k == "halo":
            s += path("M207 95q54-26 112 16", "ice", 4)
        else:
            s += path("M158 181L202 153L225 203H434L452 156", "ice", 6)
        return s, "Halo", "Survival cell" if k == "safety" else "Airbox flow"
    if k == "suspension":
        s += arrow("M120 56v69") + arrow("M540 56v69") + path("M80 123H590", "ice", 4, 'stroke-dasharray="10 6"')
        s += path("M160 158l21 12 -3 9 12 -3 0 12 13 -5 0 13 23 9", "heat", 4)
        return s, "Wheel travel", "Body attitude"
    if k == "six":
        s += ring(120, 191, 57, "carbon", 3, "#0b1724")
        for x in (83, 176):
            s += ring(x, 209, 42, "rim", 2, "#141f27") + ring(x, 209, 22, "ice", 3)
        return s + arrow("M28 156H199"), "Two front axles", "Small tires"
    if row["slug"] == "brake-steer":
        s += ring(540, 192, 26, "heat", 6) + box(191, 167, 11, 23, "#eb8043") + arrow("M193 178H361L506 191", "ice")
        return s, "Extra pedal", "Inside rear disc"
    if k in ("brake", "tethers"):
        s += ring(120, 192, 27, "heat", 6)
        if k == "tethers":
            s += "".join(path(f"M120 192L230 {y}", "ice", 3) for y in (145, 176, 209))
        else:
            s += arrow("M37 94Q66 109 109 164", "ice") + arrow("M133 199L203 228")
        return s, "Hub", "Three tethers" if k == "tethers" else "Brake circuit"
    if k in ("control", "meter"):
        a, b = ("Sensors", "Torque request") if k == "control" else ("Fluid path", "Combustion")
        if row["slug"] == "hybrid":
            a, b = "Storage", "MGU-K"
        if row["slug"] == "controls":
            a, b = "Paddles", "Control unit"
        s += box(217, 170, 60, 26, "#11667e") + box(384, 159, 56, 36, "#c5522b")
        return s + arrow("M250 165Q285 107 399 155", "ice", 4) + arrow("M414 199L509 206"), a, b
    return s, "Front", "Rear"


def car(x, y, attr="", c="#e9603d", wheels=True):
    s = paint("M-65 -16H-42L-25 -22H7L22 -9L68 -4V4L22 9L7 22H-25L-42 16H-65Z", c)
    s += path("M-58 -24V24M57 -24V24M38 -22V22M-40 -21V21", "ink", 4) + ring(0, 0, 8, "carbon", 6, "#203044")
    for a in (-40, 38) if wheels else ():
        for b in (-24, 24):
            s += box(a - 12, b - 6, 24, 12, "#091017", "#cbd6e2", 3)
    return group(s, f'transform="translate({x} {y})" {attr}')


def plate(r):
    k = r["plate"]
    s = ""
    if k == "toe":
        return steering()
    if k == "density":
        return (
            profile()
            + group("".join(arrow(f"M37 {y}H230", "ice", 4) for y in (55, 79, 103)), 'style="opacity:var(--flow,1)"')
            + label(265, 60, "Air mass flow", "ice")
            + arrow("M340 134L428 169")
            + label(361, 290, "Heat rejection", "heat")
        )
    if k == "alignment":
        for i, x in enumerate((103, 241, 435, 573)):
            s += box(x - 30, 216, 60, 10, "#49dcd3", "#91fcff", 2, 'data-patch=""' if i < 2 else "")
            s += tyre(x, 145, f'data-angle="{i}"', 132, 60)
        return (
            s
            + label(172, 51, "Front · camber", "ice", "middle")
            + label(504, 51, "Plan · toe", "heat", "middle")
            + label(340, 274, "← Left     /     Right →", "ink", "middle")
        )
    if k == "diff":
        for x, tag in [(168, "Open"), (506, "Selected")]:
            s += (
                label(x, 42, tag, "ink", "middle")
                + path(f"M{x - 74} 149h148", "ink", 9)
                + box(x - 34, 118, 68, 62)
                + ring(x, 149, 19)
            )
            for i in (-1, 1):
                a = x + 82 * i
                s += box(a - 26, 86, 52, 126, "url(#rubber)")
                s += path(f"M{a - 18} 150h36", "ice" if i < 0 else "heat", 6, 'data-speed=""') + label(
                    a, 253, "Inner" if i < 0 else "Outer", "ink", "middle"
                )
        return s
    if k == "wake":
        s = path("M30 105H647 M30 205H647", "rim", 2, 'stroke-dasharray="26 11"')
        s += paint("M491 134Q287 94 30 52L30 258Q280 206 491 176Z", "#163d52", "#255c73")
        for y in range(-2, 3):
            s += path(f"M490 {155 + y * 10}Q277 {153 + 32 * y} 30 {155 + 44 * y}", "ice", 2, 'stroke-dasharray="5 12"')
        return (
            s
            + car(551, 155)
            + group(car(0, 155, c="#309ac2"), 'data-follow=""')
            + label(30, 42, "Wake", "ice")
            + label(490, 274, "Race direction →")
        )
    if k == "balance":
        s += path("M22 236H245Q378 236 402 146T655 57", "rim", 86)
        s += path("M22 236H245Q378 236 402 146T655 57", "carbon", 78)
        for i, d in enumerate(
            [
                "M22 236H245Q378 236 402 146T655 57",
                "M22 236H302Q434 252 477 164T655 86",
                "M22 236H211Q321 235 357 114T655 38",
            ]
        ):
            s += path(d, ["ink", "heat", "ice"][i], 3, f'data-line="{i}" stroke-dasharray="10 6"')
        return (
            s
            + label(32, 70, "Turn-in", "ink")
            + label(32, 106, "Understeer", "heat")
            + label(32, 142, "Oversteer", "ice")
            + group(car(0, 0), 'data-corner=""')
        )
    if k == "pit":
        s = path("M30 62H640M30 254H640", "rim", 2, 'stroke-dasharray="14 10"')
        s += group(car(0, 0, wheels=False), 'transform="translate(342 155) scale(2.5)"')
        for x in (242, 437):
            for sign in (-1, 1):
                y = 155 + sign * 63
                s += box(x - 32, y - 16, 64, 32, "#101824", "#6ee7ff", 6, 'data-wheel=""')
                for dx in (-48, 0, 48):
                    s += ring(x + dx, 155 + sign * 106, 13, "ice", 3, "#22516e")
        for x in (154, 530):
            s += box(x - 18, 122, 36, 66, "#de693e", "#ffc8a1", 8, 'data-jack=""')
        return (
            s
            + ring(605, 155, 22, "white", 3, "#e44e42", 'data-go=""')
            + label(28, 111, "Jack")
            + label(562, 101, "Release")
            + label(340, 302, "Gun + two handlers per corner", "ice", "middle")
        )
    if k == "loads":
        return (
            car(316, 153)
            + arrow("M402 153H620")
            + arrow("M315 104V24", "ice")
            + arrow("M276 185l-88 82", "ink")
            + label(427, 128, "Longitudinal", "heat")
            + label(345, 58, "Lateral", "ice")
            + label(29, 225, "Vertical*")
            + label(421, 264, "*out of plane", "ink")
        )
    if k == "signals":
        for i, words in enumerate(
            (
                ("Sensors", "Garage", "Analysis"),
                ("Radio", "Engineer", "TV select"),
                ("Camera", "Receiver", "TV feed"),
                ("Timing", "Graphics", "World feed"),
            )
        ):
            y = 56 + i * 66
            for x, t in zip((108, 338, 568), words):
                s += box(x - 87, y - 23, 174, 46) + label(x, y + 7, t, "white", "middle")
            for x in (204, 434):
                s += arrow(f"M{x} {y}h36", "ice")
            s += ring(207, y, 6, "heat", 2, "#fc784c", 'data-pulse=""')
        return s
    if k in ("flags", "series", "testing", "decisions", "route"):
        words = {
            "flags": ("Yellow", "Delta", "Queue"),
            "series": ("Design", "Build", "Race"),
            "testing": ("CAD", "Tunnel", "Track"),
            "decisions": ("Report", "Evidence", "Decision"),
            "route": ("Pack", "Transfer", "Build"),
        }[k]
        for i, (x, w) in enumerate(zip((106, 340, 574), words)):
            s += (
                ring(x, 130, 65, "rim", 2, "#102636")
                + label(x, 139, w, "white", "middle")
                + label(x, 249, "0" + str(i + 1), "ice", "middle")
            )
            if i < 2:
                s += arrow(f"M{x + 76} 130h81", "ice")
        return s
    s, a, b = side(r)
    return s + label(24, 39, a, "ice") + label(646, 291, b, "heat", "end")


def svg(r):
    arrows = "".join(
        f'<marker id="{name}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--{name})"/></marker>'
        for name in ("ice", "heat", "ink")
    )
    return f"""<svg viewBox="0 0 680 310" role="img" aria-label="{escape(r["title"])} · schematic. {escape(r["question"])}" xmlns="http://www.w3.org/2000/svg"><defs>{arrows}
<linearGradient id="alloy" x2="0" y2="1"><stop stop-color="#526477"/><stop offset=".22" stop-color="#ebf9ff"/><stop offset=".5" stop-color="#a5b7c3"/><stop offset=".73" stop-color="#556677"/><stop offset="1" stop-color="#c6d5de"/></linearGradient>
<linearGradient id="rubber" x2="0" y2="1"><stop stop-color="#303947"/><stop offset=".23" stop-color="#090e15"/><stop offset=".7" stop-color="#1f2b36"/><stop offset="1" stop-color="#030612"/></linearGradient>
</defs>{plate(r)}</svg>"""
