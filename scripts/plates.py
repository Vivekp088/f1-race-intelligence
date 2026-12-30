"""Original vector diagrams. Distances and angles are deliberately schematic."""

from html import escape

if __package__:
    from .engineering_art import steering, side_profile as profile, COAT
else:
    from engineering_art import steering, side_profile as profile, COAT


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


def side(row):
    k = row["plate"]
    s = profile("202" in row["car"])
    if k in ("wing", "exhaust", "fan"):
        s += path("M599 202V89", "rim", 8) + paint("M490 91 Q528 117 618 86L620 98Q549 140 490 91")
    if k == "wing":
        s += group(paint("M546 70Q585 80 639 41L644 56Q588 94 546 70", "#f98159"), 'data-flap=""')
        rotation = "M579 33Q525 38 532 80" if row["slug"] == "rb22" else "M532 80q-7-42 47-47"
        s += ring(592, 67, 5, "white", 2, "#09171d") + arrow(rotation, "ice")
        return s, "Fixed plane", "Flap rotation"
    if k == "floor":
        s += arrow("M45 246H381Q473 244 626 202", "ice", 5)
        if row["slug"] == "double":
            s += arrow("M211 234H374Q458 217 483 197T619 166")
        else:
            s += arrow("M315 191V232") + arrow("M400 191V232")
        return s, "Narrow throat", "Upper channel" if row["slug"] == "double" else "Expansion"
    if k == "exhaust":
        if row["slug"] == "rb6":
            s += path("M324 155L416 216H477", "rim", 12)
            s += arrow("M454 216Q537 205 635 190", "heat", 5)
            s += arrow("M250 244H448L626 207", "ice", 4)
            return s, "Low exhaust exit", "Diffuser edge"
        if row["slug"] == "renault":
            s += path("M322 172L454 184L525 167", "rim", 11)
            s += arrow("M470 180Q538 164 639 155", "heat", 5)
            s += arrow("M250 243H386Q464 241 635 177", "ice", 4)
            return s, "Exhaust toward the exit", "Expansion region"
        s += path("M390 155L471 128H543", "rim", 10)
        early = row["slug"] in ("blown-floor", "renault", "rb6")
        s += arrow("M468 128Q534 191 625 208" if early else "M469 128Q564 129 650 107", "heat", 6)
        s += arrow("M257 243H401L632 194", "ice", 4)
        if not early:
            s += path("M573 122l37 -16", "white", 5)
        if row["slug"] == "monkey-seat":
            s += paint("M529 130Q551 148 585 120L587 128Q551 164 529 130", "#f98159")
        return s, "Exhaust jet", "Floor exit" if early else "Winglet" if row["slug"] == "monkey-seat" else "Vane"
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
    if row["slug"] == "launch":
        return (
            s + box(351, 160, 40, 35) + arrow("M224 154L353 175", "ice", 4) + arrow("M387 181L506 192"),
            "Clutch paddle",
            "Clutch engagement",
        )
    if row["slug"] == "traction":
        return (
            s + arrow("M535 189Q495 62 329 128", "ice", 4) + arrow("M328 154L510 191"),
            "Speed feedback",
            "Torque correction",
        )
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
    """Plan view for the pit crew, wake and cornering demonstrations."""
    s = path("M-48 -20L-29 -8V8L-48 20M23 -7L43 -20H34L20 -12M23 7L43 20H34L20 12", "rim", 2)
    s += path("M-58 -23V23 M-40 -24V24M38 -24V24", "carbon", 3)
    s += paint("M-46 -9L-20 -21L10 -21L16 -10L39 -6L61 -4V4L39 6L16 10L10 21L-20 21L-46 9Z", "#121b25", "#9cabbc")
    s += paint("M-49 -6C-32 -6 -15 -21 8 -17L18 -8L61 -4Q66 0 61 4L18 8L8 17C-15 21 -32 6 -49 6Z", c, c)
    s += paint("M-64 -20H-54V20H-64Z", c, "#d2e3ee")
    for i in (-1, 1):
        s += group(
            paint("M52 6L51 22L64 23L67 1L62 5Z", "#263b48", "#b1c8d4")
            + path("M56 7L55 21M61 6L60 22", "rim", 1.3)
            + path("M-23 11L6 15L10 10L-9 10Z", "carbon", 2.4)
            + path("M12 6L40 4", "ink", 1.2),
            f'transform="scale(1 {i})"',
        )
    s += path("M-55 0H-12", "carbon", 3) + path("M-58 -18V18", "carbon", 2)
    s += ring(2, 0, 8, "carbon", 2, "#182735") + ring(0, 0, 4, "ink", 1, "#d1dfea")
    s += path("M5 -7Q16 0 5 7M10 0H17", "ink", 1.6)
    for a in (-40, 38) if wheels else ():
        for b in (-24, 24):
            s += box(a - 12, b - 6, 24, 12, "url(#rubber-detail)", "#b2c4d5", 3)
    return group(s, f'transform="translate({x} {y})" {attr}')


def duct():
    """A conceptual section through the two air streams. Only the flow changes state."""
    # Outline the car in quieter ink to keep the independent supplies legible.
    chassis = """
    <g fill="#0c2c4c" stroke="#b7daf4" stroke-width="1.5" stroke-linejoin="round">
      <path d="M31 162Q41 150 105 143L213 129L263 131L289 141L323 131L347 67Q352 59 370 64L512 83L574 87L558 121L482 137L549 194L489 224H202L170 189L76 175L29 171Z"/>
      <path d="M197 224L448 222L517 207L604 198L617 203L530 219L455 232L184 231Z"/>
      <path d="M65 173L57 223H48L49 170Z M19 216L59 221L98 214L94 237L22 237Z"/>
      <path d="M224 211L258 191L338 154Q407 128 482 174L492 214H237Z" fill="#173e64"/>
      <path d="M345 75L367 73L443 99L536 108M361 89L480 132M335 102L351 93L410 123" fill="none"/>
      <path d="M367 122L462 136L531 201H466Z M345 141L368 162L466 198L503 199"/>
      <path d="M75 213L199 155L135 207L207 221M549 202L473 170L466 184L538 211" fill="none"/>
      <path d="M206 140L206 182L268 205L329 135L315 113L263 136L236 112L228 115L230 137Z"/>
      <path d="M274 131L277 107L287 96Q306 87 319 107L316 128L296 138Z" fill="#26547b"/>
      <path d="M278 109L301 107L292 116L275 118Z M250 126L241 116L236 123L250 137Z"/>
      <path d="M576 138L581 198H598L596 140M567 72L627 53L627 152H565Z" fill-opacity=".5"/>
      <path d="M550 81Q585 87 616 62L620 71Q586 101 550 81Z M551 105Q590 115 606 98L610 103Q586 126 551 105Z" fill="#cee6ff"/>
      <path d="M24 245H646 M37 221L65 230L88 223M320 217L388 175L451 219M217 208Q294 217 337 204" fill="none"/>
    </g>"""
    wheel = """<circle r="54" stroke-width="2" fill="#0b2644"/>
      <circle r="48" stroke-dasharray="16 5"/><circle r="34" fill="#16446b"/><circle r="29"/>
      <circle r="19" stroke-dasharray="2 3"/><circle r="10"/><circle r="4" fill="#bedbf1"/>
      <path d="M-56 0H56M0 -56V56" stroke-dasharray="7 4" opacity=".55"/>"""
    spokes = "".join(f'<path d="M-3 -10L-6 -29L-1 -29L2 -10Z" transform="rotate({i * 36})"/>' for i in range(10))
    for axle in (133, 542):
        chassis += group(wheel + spokes, f'transform="translate({axle} 191)" fill="none" stroke="#b7d7ed" stroke-width="1.4"')
    routing = "M41 157L200 147H241V179 M241 147H361 M351 75L359 99V134 M374 130L452 103L571 85 M374 151L431 186H461"
    base = (
        chassis
        + path(routing, "rim", 12)
        + path(routing, "carbon", 9)
        + box(343, 121, 42, 44, "#06213a", "#dcf4ff", 8)
        + arrow("M40 157L203 147H237", "ice", 4)
        + arrow("M351 74L359 99V129", "ink", 4)
        + path("M35 48H66L75 145 M335 43L348 61 M563 45L579 65 M204 262L241 190 M343 262L365 170 M457 262V195", "ink", 1.5)
        + label(24, 34, "Nose inlet", "ice")
        + label(332, 34, "Airbox", "white", "middle")
        + label(651, 34, "Fixed wing", "white", "end")
        + label(193, 291, "Vent", "ice", "middle")
        + label(334, 291, "Air switch", "white", "middle")
        + label(461, 291, "Bypass", "white", "middle")
    )
    bypass = (
        arrow("M241 147V181", "ice", 4)
        + arrow("M359 128Q359 147 383 156L434 186H462", "ink", 4)
        + path("M558 94Q600 103 647 61 M574 101Q610 100 653 72 M567 123Q620 133 653 99", "ice", 2.8)
    )
    jet = (
        arrow("M240 147H362V139", "ice", 4)
        + path("M225 182H257", "heat", 7)
        + arrow("M359 127Q359 136 381 128L451 103L579 84", "heat", 4)
        + arrow("M580 86L599 104", "heat", 3)
        + path("M589 95C640 131 672 79 639 87C619 90 626 111 655 100 M570 125Q625 134 655 121", "heat", 3)
    )
    return base + group(bypass, 'data-bypass=""') + group(jet, 'data-jet="" opacity="0"')



def plate(r):
    k = r["plate"]
    s = ""
    if k == "duct":
        return duct()
    if k == "toe":
        return steering()
    if k == "flex":
        # Two different tests. The dashed trace is the unloaded reference.
        rear = r["slug"] == "mini-drs"
        s = label(26, 39, "Rear wing" if rear else "Front wing", "white")
        s += label(650, 39, "Slot opening" if rear else "Symmetric load", "ice", "end")
        s += path("M57 150H623", "rim", 2, 'stroke-dasharray="9 8"')
        if rear:
            s += box(42, 67, 19, 163, "#445a6a") + box(619, 67, 19, 163, "#445a6a")
            s += box(63, 168, 554, 38, "url(#alloy)")
            s += arrow("M110 165V97", "heat", 4) + arrow("M570 165V97", "heat", 4)
        else:
            s += box(275, 65, 130, 72, "url(#alloy)")
            s += arrow("M89 64V127", "heat", 5) + arrow("M591 64V127", "heat", 5)
        s += path("M62 150Q204 150 340 150Q476 150 618 150", "ice", 14, 'data-bend=""')
        s += label(
            340,
            276,
            "Ends lift away from the lower plane" if rear else "Both tips deflect under load",
            "white",
            "middle",
        )
        return s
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
            s += tyre(x, 145, f'data-angle="{i}" transform="rotate({(100, 80, 90, 90)[i]} {x} 145)"', 132, 60)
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
            + group(car(0, 155, c="#309ac2"), 'data-follow="" transform="translate(301 0)"')
            + label(30, 42, "Wake", "ice")
            + label(653, 274, "Race direction →", "white", "end")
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
            + group(car(0, 0), 'data-corner="" transform="translate(309 227) rotate(-14) scale(.67)"')
        )
    if k == "pit":
        s = path("M30 62H640M30 254H640", "rim", 2, 'stroke-dasharray="14 10"')
        s += group(car(0, 0, wheels=False), 'transform="translate(342 155) scale(2.5)"')
        for x in (242, 437):
            for sign in (-1, 1):
                y = 155 + sign * 63
                s += box(x - 32, y - 16, 64, 32, "#101824", "#6ee7ff", 6, 'data-wheel=""')
                for dx in (-52, 0, 52):
                    s += ring(x + dx, 155 + sign * (108 if dx else 124), 11, "ice" if dx else "heat", 2.5, "#1f354b")
                    s += ring(x + dx, 155 + sign * (108 if dx else 124), 5, "rim", 1.5, "#8daaba")
        for x in (154, 530):
            s += box(x - 18, 122, 36, 66, "#de693e", "#ffc8a1", 8, 'data-jack=""')
        return (
            s
            + ring(605, 155, 22, "white", 3, "#e44e42", 'data-go=""')
            + label(63, 112, "Jack")
            + path("M117 116L137 130", "ink", 2)
            + label(562, 101, "Release")
            + label(340, 287, "Gun", "heat", "middle")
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
        # Diagram each step as an object, with its name outside the icon.
        icons = {
            "flag": "M-23 33V-34M-23 -28Q-7 -35 4 -26T32 -26V5Q18 12 4 4T-23 6",
            "clock": "M0 -25A27 27 0 1 0 .01 -25M0 -13V3L13 9M-9 -34H9M0 -34V-26M18 -17L24 -24",
            "queue": "M-34 -25H-15V-6H-34ZM-10 -9H9V10H-10ZM14 7H33V26H14ZM-36 -36L34 9M-34 -9L36 36",
            "design": "M-28 27L-20 7 16 -29 29 -16 -7 20ZM-20 7L-7 20M9 -22L22 -9M-27 30H29",
            "build": "M-30 24L-25 31 11 -4Q34 3 30 -24L18 -13 8 -22 19 -33Q-6 -36 -1 -10ZM-22 20L-18 16",
            "screen": "M-34 -28H34V17H-34ZM-2 17V30M-18 30H18M-23 5L-12 -6 3 -2 20 -18",
            "air": "M-36 -18H9Q37 -18 27 -32M-36 0H32M-36 18H7Q27 18 18 32",
            "track": "M-33 10Q-37 27 -16 31H17Q38 31 30 12L13 -26Q5 -38 -5 -22L-8 -10Q-12 7 -33 10Z",
            "report": "M-23 -32H9L24 -16V32H-23ZM9 -31V-15H23M-12 0H12M-12 11H12M-12 21H1",
            "search": "M-6 -31A23 23 0 1 0 -5.9 -31M11 9L31 29M-17 -10H4M-17 0H-5",
            "rule": "M-1 -33V28M-19 28H17M-28 -18H27M-25 -18L-36 7H-14L-25 -18M25 -18L14 7H36L25 -18",
            "box": "M-30 -14L0 -30 30 -14 0 2ZM0 2V33L-30 16V-14M30 -14V16L0 33M-15 -22L15 -6V6",
            "truck": "M-34 -23H7V15H-15M-31 15H-34V-23M7 -10H22L34 3V15H30M7 15H12M-22 9A8 8 0 1 0 -21.9 9M21 9A8 8 0 1 0 21.1 9",
        }
        sequence = {
            "flags": (("Yellow", "flag"), ("Delta", "clock"), ("Queue", "queue")),
            "series": (("Design", "design"), ("Build", "build"), ("Race", "flag")),
            "testing": (("CAD", "screen"), ("Tunnel", "air"), ("Track", "track")),
            "decisions": (("Report", "report"), ("Evidence", "search"), ("Decision", "rule")),
            "route": (("Pack", "box"), ("Transfer", "truck"), ("Build", "build")),
        }[k]
        for i, (x, (word, icon)) in enumerate(zip((106, 340, 574), sequence)):
            tone = "heat" if i == 2 else "ice"
            s += ring(x, 129, 63, "rim", 2, "#102636")
            s += group(path(icons[icon], tone, 4), f'transform="translate({x} 129)"')
            s += label(x, 241, word, "white", "middle")
            if i < 2:
                s += arrow(f"M{x + 79} 129h76", "ice")
        return s

    s, a, b = side(r)
    return s + label(24, 39, a, "ice") + label(646, 291, b, "heat", "end")


def svg(r):
    arrows = "".join(
        f'<marker id="{name}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--{name})"/></marker>'
        for name in ("ice", "heat", "ink")
    )
    view = "760 350" if r["plate"] == "toe" else "680 310"
    alt = (
        "The steering column moves left toward the driver. The steering links rotate the front tires in opposite directions to reduce toe-out."
        if r["plate"] == "toe"
        else r["question"]
    )
    if r["plate"] == "duct":
        alt = "An open vent sends airbox flow to a bypass. Covering it redirects flow to the fixed rear wing."
    return f"""<svg viewBox="0 0 {view}" role="img" aria-label="{escape(r["title"])} · schematic. {escape(alt)}" xmlns="http://www.w3.org/2000/svg"><defs>{arrows}{COAT}
<linearGradient id="alloy" x2="0" y2="1"><stop stop-color="#526477"/><stop offset=".22" stop-color="#ebf9ff"/><stop offset=".5" stop-color="#a5b7c3"/><stop offset=".73" stop-color="#556677"/><stop offset="1" stop-color="#c6d5de"/></linearGradient>
<linearGradient id="rubber" x2="0" y2="1"><stop stop-color="#303947"/><stop offset=".23" stop-color="#090e15"/><stop offset=".7" stop-color="#1f2b36"/><stop offset="1" stop-color="#030612"/></linearGradient>
</defs>{plate(r)}</svg>"""
