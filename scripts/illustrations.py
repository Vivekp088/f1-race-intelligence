"""Build static chapter figures. The SVG and HTML caption share one source."""

from html import escape


def label(x, y, s, color="#f2f4f7", size=23, anchor="start"):
    return f'<text x="{x}" y="{y}" fill="{color}" font-family="system-ui,sans-serif" font-size="{size}" font-weight="600" text-anchor="{anchor}">{escape(s)}</text>'


def line(path, c="#48bfe3", w=5, animate=False):
    effect = ' class="flow"' if animate else ""
    return f'<path d="{path}" stroke="{c}" fill="none" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{effect}/>'


def bar(x, y, width, height, color):
    return f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="5" fill="{color}"/>'


def diagram(slug):
    cyan, amber, violet, steel, red = "#48bfe3", "#ffb547", "#b2a1ff", "#aebacb", "#ff625d"
    data = ""
    if slug in ("first-race", "timing"):
        note = "Suzuka 2025 · Finish gaps in seconds. The interval from Norris to Piastri was 2.129 − 1.423 = 0.706 s."
        for i, (code, gap) in enumerate([("VER", 0), ("NOR", 1.423), ("PIA", 2.129)]):
            y = 52 + i * 68
            data += label(24, y + 6, code) + line(f"M119 {y}H505", "#38414e", 7)
            data += bar(119, y - 6, 12 + gap * 170, 12, [cyan, amber, violet][i]) + label(
                611, y + 6, "Leader" if not gap else f"+{gap:.3f}", anchor="end"
            )
        data += line("M119 24V216", steel, 2)
    elif slug == "teams":
        note = "Japan 2025 · Two drivers earned 33 points together. Each kept only his own points in the drivers’ standings."
        data = label(28, 51, "Norris  18", cyan) + label(28, 192, "Piastri  15", amber)
        data += line("M174 44H235L312 116H400", cyan, 6, True) + line("M174 184H235L312 116H400", amber, 6, True)
        data += label(515, 105, "McLaren", steel, 23, "middle") + label(515, 159, "33", size=50, anchor="middle")
    elif slug == "strategy":
        note = (
            "Bahrain 2025 · Recorded medium-stint starts. Russell had one lap on the new set before Piastri switched."
        )
        for i, n in enumerate([13, 14, 15, 16]):
            data += label(172 + i * 116, 45, "L" + str(n), steel)
        for i, name in enumerate(["Russell", "Piastri"]):
            y = 75 + i * 72
            data += label(20, y + 30, name)
            for j in range(4):
                data += bar(147 + j * 116, y, 108, 46, amber if j > i else "#3a4456")
                data += label(
                    201 + j * 116,
                    y + 31,
                    "New" if j == i + 1 else "M" if j > i else "Prior",
                    "#15151e" if j > i else "#fff",
                    21,
                    "middle",
                )
    elif slug == "tyres":
        note = "Melbourne 2025 · The final intermediate stints started two laps apart. The bars mark tyre choice, not lap speed."
        for i, (name, n) in enumerate([("Norris", 44), ("Verstappen", 46)]):
            y = 57 + i * 97
            data += label(22, y + 15, name) + line(f"M188 {y}H610", "#434e60", 14)
            data += bar(220 + 104 * i, y - 9, 390 - i * 104, 18, "#34c98a") + label(
                220 + 104 * i, y + 44, "Lap " + str(n)
            )
    elif slug == "telemetry":
        note = "Yas Marina 2026 · Lap 24. Verstappen gained 0.595 s overall. Bars show the absolute sector difference."
        for i, (who, t) in enumerate([("PIA", 0.001), ("VER", 0.202), ("VER", 0.394)]):
            y = 52 + i * 68
            data += (
                label(22, y + 7, f"S{i + 1}")
                + line(f"M90 {y}H402", "#38414e", 8)
                + bar(90, y - 7, 780 * t, 14, amber if not i else cyan)
                + label(430, y + 7, f"{who}  {t:.3f} s")
            )
    elif slug == "track":
        note = "Illustration · Brake before turning in. A later apex can let the driver straighten the wheel earlier on exit."
        data = line("M65 181H254Q370 181 390 106Q407 49 566 49", "#414e5d", 76)
        data += line("M65 200C282 200 312 179 380 99Q423 47 566 33", cyan, 6, True)
        data += (
            label(38, 119, "Brake", red)
            + label(223, 97, "Turn in")
            + label(427, 148, "Apex", amber)
            + line("M422 135L389 98", amber, 2)
        )
    elif slug == "car":
        note = "Illustration · A lower pressure beneath the floor contributes to a net downward force. The rear passage expands."
        data = line("M38 201H594", steel, 4) + line("M54 122H380Q446 122 568 62", "#fff", 11)
        data += (
            line("M54 165H372Q474 165 587 117", cyan, 6, True) + label(54, 63, "Downforce") + label(429, 43, "Diffuser")
        )
        for x in (120, 201, 282):
            data += line(f"M{x} 77v30m-8 -8l8 8 8 -8", amber, 4)
    elif slug == "flags":
        note = "Illustration · Yellow signals danger, green ends a restricted section and red suspends the session. Check the race-control message."
        for i, (color, text) in enumerate([(amber, "Danger"), ("#34c98a", "Clear"), (red, "Suspended")]):
            x = 53 + i * 209
            data += (
                line(f"M{x} 43v106", steel, 5)
                + f'<path fill="{color}" d="M{x} 43q26 -17 62 0t68 0v68q-34 17 -68 0t-62 0z"/>'
            )
            data += label(x + 63, 197, text, color, 22, "middle")
    elif slug == "history":
        note = "Regulation limits · The maximum wheelbase fell by 200 mm. These bars compare the rules, not a particular team’s dimensions."
        for i, v in enumerate([3600, 3400]):
            y = 59 + 104 * i
            data += (
                label(21, y + 7, str(2025 + i))
                + bar(107, y - 8, v * 0.13, 16, cyan if i == 0 else violet)
                + label(107, y + 40, str(v) + " mm")
            )
    else:
        names, note = {
            "power": (
                ["Braking", "Recovery", "Battery"],
                "Illustration · During recovery, the rear axle drives the motor-generator. The electrical system can store energy for later acceleration.",
            ),
            "engineer": (
                ["Strategist", "Engineer", "Driver"],
                "Illustrative pit call · A strategist compares options. The race engineer relays the plan. The driver confirms and enters the pits.",
            ),
            "weekend": (
                ["Practice", "Qualifying", "Race"],
                "Standard weekend · Practice informs car setup. Qualifying sets a provisional order, which penalties can change before the race.",
            ),
        }[slug]
        for i, name in enumerate(names):
            x = 22 + i * 213
            data += bar(x, 65, 171, 106, "#293443") + label(x + 85, 127, name, [cyan, amber, violet][i], 23, "middle")
            if i < 2:
                data += line(f"M{x + 175} 118h31m-8 -8 8 8 -8 8", steel, 3)
    return f'''<figure class="lesson-plate"><svg viewBox="0 0 640 240" role="img" aria-label="{escape(note)}"><rect width="640" height="240" rx="16" fill="#101720"/>{data}</svg><figcaption>{escape(note)}</figcaption></figure>'''
