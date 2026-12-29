"""Small inline technical illustrations for the engineering guide."""

from math import cos, sin, radians

# Constant paths only. Keep the chassis, linkage and upper wheel axes separate
# so keyboard, touch and pointer inputs all drive the same drawing.
COAT = """
<linearGradient id="body-metal" x2="0" y2="1">
<stop stop-color="#546775"/><stop offset=".08" stop-color="#e8f4fb"/>
<stop offset=".17" stop-color="#95b0bb"/><stop offset=".35" stop-color="#405460"/>
<stop offset=".47" stop-color="#1b303d"/><stop offset=".56" stop-color="#344e5c"/>
<stop offset=".79" stop-color="#718b99"/><stop offset=".89" stop-color="#c2d6dd"/>
<stop offset="1" stop-color="#3b505f"/></linearGradient>
<linearGradient id="rubber-detail" x2="0" y2="1">
<stop stop-color="#788791"/><stop offset=".08" stop-color="#262f37"/>
<stop offset=".36" stop-color="#12171e"/><stop offset=".67" stop-color="#1b232b"/>
<stop offset=".94" stop-color="#0c1117"/><stop offset="1" stop-color="#526477"/></linearGradient>
<linearGradient id="wing-metal"><stop stop-color="#0c121b"/><stop offset=".4" stop-color="#293947"/>
<stop offset=".8" stop-color="#738792"/><stop offset="1" stop-color="#192735"/></linearGradient>
<pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse">
<path d="M0 0l3 3m0 0 3 3" stroke="#b4e7fa" opacity=".12" stroke-width="2"/></pattern>
"""


def steering():
    """A plan view looking down. The nose points right. Both wheels pivot at their hubs."""
    s = [
        """<path d="M0 175H760" fill="none" stroke="#b1c5d3" stroke-dasharray="9 7" opacity=".35"/>
    <path d="M0 79Q86 80 154 107L266 128Q335 137 507 145L665 152Q706 175 665 198L507 205Q335 213 266 222L154 243Q86 270 0 271" fill="url(#body-metal)" stroke="#c3d8e4"/>
    <path d="M0 96Q119 105 161 137L264 153L557 169L557 181L264 197L161 213Q119 245 0 254" fill="#111e2a"/>
    <path d="M0 111Q78 110 108 127L152 150L199 158V192L152 200L108 223Q78 240 0 239" fill="#050d14" stroke="#7092a8" stroke-width="3"/>
    <path d="M181 143L251 154L544 164L603 175L544 186L251 196L181 207Z" fill="url(#weave)"/>
    <path d="M0 92Q85 93 165 123L264 139L542 154M0 258Q85 257 165 227L264 211L542 196" fill="none" stroke="#51e4d0" stroke-width="3"/>
    <g fill="none" stroke-linejoin="round">"""
    ]
    for sign in (-1, 1):
        s.append(f'<g transform="translate(0 175) scale(1 {sign})">')
        s.append("""<path d="M581 0L565 94Q565 135 553 150L659 150Q684 83 681 36L704 0Z" fill="url(#wing-metal)" stroke="#91adb9" stroke-width="2"/>
        <path d="M564 147Q574 108 572 82L590 0L663 0Q659 76 648 147Z" fill="url(#weave)"/>
        <path d="M647 147Q655 88 660 20L682 2M623 148Q625 87 639 16L650 0M597 148Q600 85 616 10L622 0M576 148Q585 99 585 70L599 0" stroke="#0a121b" stroke-width="9"/>
        <path d="M647 147Q655 88 660 20L682 2M623 148Q625 87 639 16L650 0M597 148Q600 85 616 10L622 0M576 148Q585 99 585 70L599 0" stroke="#92adb8" stroke-width="2"/>
        <path d="M552 148H664L681 154H546Z" fill="#182a36" stroke="#5ee7d4" stroke-width="3"/>
        <path d="M573 112L663 112M577 82L667 82" stroke="#536a79" stroke-width="2"/>
        <path d="M283 35L414 102L503 26M370 31L414 102" stroke="#040a11" stroke-width="13"/>
        <path d="M283 35L414 102L503 26M370 31L414 102" stroke="#7e99ad" stroke-width="2"/>
        <path d="M289 26L416 82L489 24" stroke="#233846" stroke-width="7"/>
        <path d="M289 26L416 82L489 24" stroke="#acc6d6" stroke-width="1.5"/>
        <path d="M319 28L410 85" stroke="#d9ecf3" stroke-width="4"/>
        <rect x="395" y="63" width="36" height="32" rx="7" fill="url(#body-metal)" stroke="#9bafc4"/>
        <path d="M393 72H431" stroke="#ff815b" stroke-width="4"/>""")
        s.append("</g>")
        y = 175 + sign * 106
        a = radians(10)
        x2 = 414 - 58 * cos(a) + 34 * sin(a)
        y2 = y - sign * (58 * sin(a) + 34 * cos(a))
        s.append(f"""<path d="M322 {175 + sign * 34}L{x2:.2f} {y2:.2f}" stroke="#ff926b" stroke-width="5" data-link="{sign}"/>
        <g data-toe="{sign}" transform="rotate({10 * sign} 414 {y})">
        <g transform="translate(414 {y}) scale(1 {sign})">
        <rect x="-70" y="-34" width="140" height="68" rx="13" fill="url(#rubber-detail)" stroke="#7d939f" stroke-width="2"/>
        <rect x="-67" y="-32" width="134" height="64" rx="12" fill="url(#weave)" opacity=".26"/>
        <path d="M-59 -28H59M-59 28H59" stroke="#7e8d97" opacity=".65"/>
        <path d="M-60 -31H60M-60 31H60" stroke="#ddbb45" stroke-width="2"/>
        <circle cx="-58" cy="-34" r="5" fill="#e87342" stroke="#fff"/>
        <path d="M-102 0H99" stroke="#56e7d8" stroke-width="3" marker-end="url(#ice)"/>
        </g></g>
        <path d="M314 {y}H522" stroke="#fff" stroke-dasharray="7 7" stroke-width="1.7"/>
        <circle cx="414" cy="{y}" r="5" fill="#122534" stroke="#fff" stroke-width="2"/>""")
    s.append("""</g>
    <path d="M538 154L664 159Q696 175 664 191L538 196L588 175Z" fill="url(#body-metal)" stroke="#abc1cf"/>
    <path d="M587 175H663" stroke="#54e9d7" stroke-width="3"/>
    <rect x="306" y="135" width="32" height="80" rx="5" fill="#1f3a4d" stroke="#cfedfa" stroke-width="2"/>
    <path d="M309 145H334M309 205H334" stroke="#fc855f" stroke-width="5"/>
    <path d="M315 150V200M329 150V200" stroke="#718e9e" stroke-width="5" stroke-dasharray="3 3"/>
    <rect x="169" y="166" width="151" height="18" rx="4" fill="url(#body-metal)" stroke="#9cbbce"/>
    <g data-column=""><path d="M104 175H239" stroke="#07111b" stroke-width="14"/>
    <path d="M104 175H239" stroke="#ff966f" stroke-width="6"/>
    <path d="M91 129L110 125L123 153V197L110 225L91 221L103 195V155Z" fill="#1c2836" stroke="#dcebf7" stroke-width="3"/>
    <path d="M97 136L108 155M97 214L108 195" stroke="#ff835f" stroke-width="6"/>
    <rect x="105" y="149" width="21" height="52" rx="4" fill="#07121c" stroke="#7f9cb4"/>
    <path d="M115 157V193" stroke="#5edfcf" stroke-width="4" stroke-dasharray="5 3"/></g>
    <path d="M243 141H168" stroke="#ff865a" stroke-width="3.5" marker-end="url(#heat)"/>
    <g fill="none" stroke-width="1.6"><path d="M33 64H83L85 109" stroke="#ff966e"/>
    <path d="M173 293H260L316 221" stroke="#ff966e"/>
    <path d="M490 285L522 306" stroke="#6de4da"/></g>
    <text x="30" y="51" fill="#fff">Steering wheel</text>
    <text x="171" y="322" fill="#ffac84">Rack</text>
    <text x="503" y="333" fill="#7cf1e1">Toe</text>""")
    return "".join(s)


def side_profile(halo=False):
    """Generic component locator, with separate bodywork, floor and wheel surfaces."""
    s = [
        """<g stroke-linejoin="round">
    <path d="M22 256H655" stroke="#637787" stroke-width="2"/>
    <path d="M37 212L60 206L179 167Q226 149 269 160L312 143L337 88L369 95L410 131L501 155L614 192L628 213L552 224L225 226L181 209L61 224Z" fill="url(#body-metal)" stroke="#aec1ce" stroke-width="2"/>
    <path d="M164 214L216 168L349 141Q394 142 463 184L528 213H240Z" fill="#1a3141"/>
    <path d="M237 168Q338 141 385 162L450 199L348 186L281 207Z" fill="url(#body-metal)"/>
    <path d="M241 214Q354 158 455 201M54 211L194 183L246 183" stroke="#58dccc" fill="none" stroke-width="3"/>
    <path d="M188 215H469L533 203H625L591 219L467 230H183Z" fill="#081421" stroke="#b8d4e5" stroke-width="2"/>
    <path d="M29 206L34 229H104V217L58 211Z" fill="url(#wing-metal)" stroke="#8aa4b9"/>
    <path d="M39 216L96 224M43 222L89 227" stroke="#68e8d8" stroke-width="2"/>
    <path d="M330 107L339 96L355 98L360 110Z" fill="#0a131b"/>
    <path d="M251 158L260 138Q269 122 288 126L309 147L302 158Z" fill="#fc9669" stroke="#bbcdd8"/>
    <path d="M256 141H284L276 149H255Z" fill="#0c2532"/>
    <path d="M210 170H300M457 195H531" stroke="#141d2c" stroke-width="6"/>"""
    ]
    if halo:
        s.append('<path d="M216 158Q222 98 307 132L319 152" stroke="#99acbd" stroke-width="7" fill="none"/>')
    for x in (120, 540):
        s.append(
            f'<g transform="translate({x} 192)"><circle r="60" fill="url(#rubber-detail)" stroke="#748492" stroke-width="2"/><circle r="50" fill="#0e131d" stroke="#e9c456" stroke-width="2"/><circle r="35" fill="#132230" stroke="#8d9eae" stroke-width="3"/>'
        )
        s.extend(
            f'<path d="M-4 -32L2 -32L6 -6L-2 -4Z" transform="rotate({i * 36})" fill="#93aabd"/>' for i in range(10)
        )
        s.append('<circle r="10" fill="#122c3e" stroke="#ddf1ff" stroke-width="2"/><circle r="5" fill="#f47d5b"/></g>')
    return "".join(s) + "</g>"


def module_art(key):
    """Each topic family gets one illustrated, decorative signpost."""
    if key == "ideas":
        art = """
        <g transform="translate(160 66)">
        <path d="M-96 0H96M-67 -40L-92 0L-67 40M67 -40L92 0L67 40" fill="none" stroke="#7392ab" stroke-width="3"/>
        <path d="M-89 -7H89M-22 -40V37" fill="none" stroke="currentColor" stroke-width="4"/>
        <path d="M-28 -35H26L38 25H-38Z" fill="#0c1720" stroke="#c6d4e2" stroke-width="2"/>
        <path d="M-18 -28H18L26 14H-26Z" fill="currentColor" opacity=".45"/>
        <path d="M-36 38L-22 22H22L36 38" fill="none" stroke="#d9e6f6" stroke-width="3"/>
        <g transform="rotate(-11 -97 0)"><rect x="-118" y="-41" width="42" height="82" rx="7" fill="#1a2532" stroke="#b2c5d4" stroke-width="2"/>
        <path d="M-97 -53V53" stroke="currentColor" stroke-width="3"/></g>
        <g transform="rotate(11 97 0)"><rect x="76" y="-41" width="42" height="82" rx="7" fill="#1a2532" stroke="#b2c5d4" stroke-width="2"/>
        <path d="M97 -53V53" stroke="currentColor" stroke-width="3"/></g>
        <path d="M-97 -53V53M97 -53V53" stroke="#fafbfc" stroke-dasharray="4 5"/></g>"""
    elif key == "aero":
        art = """<path d="M49 72C29 37 122 55 216 88Q73 104 49 72Z" stroke="#e2f0ff" stroke-width="2" fill="#3a5163"/>
        <path d="M160 55C140 32 194 42 257 72Q183 74 160 55Z" stroke="#e2f0ff" stroke-width="2" fill="#24364a"/>"""
        for i, y in enumerate((20, 33, 46, 89, 100, 112)):
            d = (
                f"M0 {y}C123 {y - 4} 120 {y - 28} 214 {y - 7}S287 {y + 29} 320 {y + 32}"
                if i < 3
                else f"M0 {y - 10}Q32 {y - 10} 44 {y}C80 {y + 21} 246 {y - 4} 320 {y - 15}"
            )
            art += f'<path d="{d}" fill="none" stroke="currentColor" opacity="{[0.4, 0.75, 1, 1, 0.75, 0.4][i]}" stroke-width="2.3"/>'
    elif key == "dynamics":
        art = """<path d="M-5 97H85Q143 97 163 68T238 31H321" fill="none" stroke="#5b7185" stroke-width="54"/>
        <path d="M-5 97H85Q143 97 163 68T238 31H321" fill="none" stroke="#111b28" stroke-width="49"/>
        <path d="M110 123Q152 118 178 91M143 50Q170 12 213 8" stroke-dasharray="9 7" stroke="#ff7959" fill="none" stroke-width="5"/>
        <path d="M4 107C184 107 116 18 308 18" stroke="currentColor" stroke-width="4" fill="none"/>
        <path d="M4 90C280 90 160 41 308 41" stroke="#bdd1e1" stroke-width="2.5" stroke-dasharray="7 6" fill="none"/>
        <g transform="translate(157 61) rotate(-38)"><path d="M-26 -9L19 -3V3L-26 9M-22 -11V11M18 -10V10" stroke="#f9fdff" fill="currentColor" stroke-width="2.8"/>
        <circle r="5" fill="#122333"/></g>"""
    elif key == "race":
        art = "".join(
            f'<path d="M{x} 22V108" stroke="#58708b" opacity=".7" stroke-dasharray="4 5"/>'
            for x in (38, 99, 160, 221, 282)
        )
        for i, (x, w) in enumerate(((38, 82), (76, 86), (123, 96), (220, 62))):
            art += f'<rect x="{x}" y="{26 + i * 21}" width="{w}" height="13" rx="4" fill="{"currentColor" if i % 2 == 0 else "#adc7e1"}"/>'
        art += '<path d="M160 21V113" stroke="#fff" stroke-width="2"/><path d="M154 18H166L160 28Z" fill="#fff"/>'
    elif key == "power":
        art = ""
        for x, y, r, n in ((127, 66, 40, 16), (205, 62, 27, 12)):
            art += f'<g transform="translate({x} {y})">'
            art += "".join(
                f'<rect x="-5" y="{r - 5}" width="10" height="12" rx="2" fill="#b1c8de" transform="rotate({i * 360 / n})"/>'
                for i in range(n)
            )
            art += f'<circle r="{r}" fill="#293d55" stroke="#dde7f4" stroke-width="2"/><circle r="{r - 9}" fill="#101a25" stroke="currentColor" stroke-width="3"/><circle r="9" fill="#486380" stroke="#f7fbff" stroke-width="2"/></g>'
        art += '<path d="M25 33H81M37 44H73M241 93H297M247 82H283" stroke="currentColor" stroke-width="2.4"/>'
    elif key == "garage":
        art = """<path d="M40 110H280" stroke="#94b2c8" stroke-width="2"/>
        <path d="M160 15V115M76 15V110M244 15V110" stroke="#94b2c8" stroke-dasharray="4 4"/>
        <path d="M76 50L129 32H191L244 50L182 88H138Z" stroke="#c2d1e2" stroke-width="3" fill="none"/>
        <path d="M123 30L136 88H184L197 30Z" fill="#1c3247" stroke="#dfe9f2" stroke-width="2"/>
        <path d="M85 82L132 49M235 82L188 49" stroke="currentColor" stroke-width="4"/>
        <g transform="rotate(11 76 67)"><rect x="56" y="26" width="40" height="81" rx="8" fill="#142130" stroke="#b8cad8" stroke-width="2"/><path d="M76 14V110" stroke="currentColor" stroke-width="3"/></g>
        <g transform="rotate(-11 244 67)"><rect x="224" y="26" width="40" height="81" rx="8" fill="#142130" stroke="#b8cad8" stroke-width="2"/><path d="M244 14V110" stroke="currentColor" stroke-width="3"/></g>"""
    elif key == "rules":
        art = """<path d="M95 115L127 16" fill="none" stroke="#e2eff9" stroke-width="5"/>
        <path d="M125 22Q149 11 176 28T237 29L221 86Q188 99 159 82T108 78Z" fill="currentColor"/>
        <path d="M157 23Q138 16 125 22L117 50Q133 42 149 52ZM176 28Q197 42 210 37L201 67Q186 68 168 57ZM116 50Q135 43 149 51L140 74Q128 68 108 78ZM168 56Q184 67 201 66L192 93Q175 94 159 82Z" fill="#172334" opacity=".88"/>"""
    else:
        art = """<path d="M38 108H282M38 78H282M38 48H282M38 18H282" stroke="#547089" stroke-opacity=".6" stroke-dasharray="5 6"/>"""
        for i, y in enumerate([77, 62, 80, 41, 59, 30, 52, 22]):
            art += f'<rect x="{47 + i * 29}" y="{y}" width="16" height="{108 - y}" rx="3" fill="{"currentColor" if i in (3, 5, 7) else "#68839e"}"/>'
    return f'<svg class="k-glyph" width="320" height="132" viewBox="0 0 320 132" aria-hidden="true" focusable="false">{art}</svg>'
