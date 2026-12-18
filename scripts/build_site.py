"""Build the public project website from approved, versioned repository sources.

The GitHub Pages website is *static*. It never runs Streamlit, logs into F1
accounts, proxies live data, or publishes credentials.

Usage:
    python scripts/build_site.py
    python -m http.server 8000 --directory dist/pages
"""
from __future__ import annotations

from pathlib import Path
from html import escape
import hashlib
import json
import shutil


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "site"
OUTPUT = ROOT / "dist" / "pages"
CALENDAR = ROOT / "data" / "calendar_2027.json"
ICS = ROOT / "data" / "f1-2027-weekends.ics"
DIAGRAMS = [
    ROOT / "docs" / "assets" / "data-universe.svg",
    ROOT / "docs" / "assets" / "session-timeline.svg",
]


def build() -> Path:
    data = json.loads(CALENDAR.read_text(encoding="utf-8"))
    races = data.get("races", [])
    if data.get("season") != 2027 or len(races) != 24:
        raise ValueError("The published 2027 calendar must contain 24 races.")
    if sum(bool(race.get("sprint")) for race in races) != 10:
        raise ValueError("The published calendar must contain 10 Sprint weekends.")
    # Validate all published race starts using IANA timezone data before deployment.
    from datetime import datetime, timezone
    from zoneinfo import ZoneInfo
    for race in races:
        if not all(race.get(field) for field in ("track_id", "race_start_utc", "race_start_local", "venue_timezone")):
            raise ValueError(f'Missing circuit or start time in round {race.get("round")}')
        local = datetime.fromisoformat(race["race_start_local"]).replace(
            tzinfo=ZoneInfo(race["venue_timezone"])
        )
        actual = local.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        if actual != race["race_start_utc"]:
            raise ValueError(f'Invalid race-time conversion for {race["name"]}')
        if not (SOURCE / "assets" / "tracks" / (race["track_id"] + ".svg")).is_file():
            raise FileNotFoundError(f'Missing track outline for {race["name"]}')
        for field in ("qualifying", "sprint"):
            if field == "sprint" and not race["sprint"]:
                if race.get("sprint_start_utc"):
                    raise ValueError(f'Unexpected Sprint for {race["name"]}')
                continue
            if not race.get(f"{field}_start_local") or not race.get(f"{field}_start_utc"):
                raise ValueError(f'Missing published {field} start for {race["name"]}')
            local_session = datetime.fromisoformat(race[f"{field}_start_local"]).replace(
                tzinfo=ZoneInfo(race["venue_timezone"])
            )
            actual_session = local_session.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            if actual_session != race[f"{field}_start_utc"]:
                raise ValueError(f'Incorrect {field} UTC conversion for {race["name"]}')


    # The target is fixed and intentionally limited to derived build output.
    if OUTPUT.exists():
        if not OUTPUT.is_dir() or OUTPUT.is_symlink():
            raise ValueError("Build output path is not an ordinary directory.")
        shutil.rmtree(OUTPUT)

    shutil.copytree(SOURCE, OUTPUT)
    destination = OUTPUT / "data"
    destination.mkdir(parents=True, exist_ok=True)
    shutil.copy2(CALENDAR, destination / CALENDAR.name)
    shutil.copy2(ICS, destination / ICS.name)
    for file in DIAGRAMS:
        if not file.is_file():
            raise FileNotFoundError(file)
        shutil.copy2(file, OUTPUT / "assets" / file.name)
    (OUTPUT / ".nojekyll").touch()

    # Bundle the calendar into the deployed document. A user must never see a
    # broken season because the HTML, JS and JSON were cached from different
    # deployments. Keep the standalone JSON too, for scripts and direct links.
    page = OUTPUT / "index.html"
    html = page.read_text(encoding="utf-8")
    guide = json.loads((ROOT / "data" / "visitor_guide.json").read_text(encoding="utf-8"))
    html = html.replace("<!-- @VISITOR_FAQ@ -->", "\n".join(
        f"<details><summary>{escape(question)}</summary><p>{escape(answer)}</p></details>"
        for question, answer in guide.items()
    ))
    placeholder = "<!-- @CALENDAR_DATA_JSON@ -->"
    if html.count(placeholder) != 1:
        raise ValueError("Homepage is missing its unique calendar-data slot.")
    # Escape '<' to ensure calendar fields cannot terminate the script element.
    payload = json.dumps(data, separators=(",", ":"), ensure_ascii=True).replace("<", "\\u003c")
    html = html.replace(
        placeholder,
        '<script id="calendar-data" type="application/json">' + payload + "</script>",
    )
    # Content-addressed assets prevent browsers/CDNs from pairing new HTML
    # with old cached helpers, which previously hid the calendar and tracks.
    for asset, attribute in (
        ("assets/season-utils.js", "src"),
        ("assets/site.js", "src"),
        ("assets/hero-v041.js", "src"),
        ("assets/hero-v041.css", "href"),
        ("assets/v04.css", "href"),
        ("assets/finishes.js", "src"),
        ("assets/race-finishes.css", "href"),
        ("assets/polish.css", "href"),
        ("assets/track-zoom.js", "src"),
        ("assets/site.css", "href"),
        ("assets/theme.css", "href"),
        ("assets/theme.js", "src"),
    ):
        digest = hashlib.sha256((OUTPUT / asset).read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if html.count(literal) != 1:
            raise ValueError(f"Homepage does not reference {asset} exactly once.")
        html = html.replace(literal, f'{attribute}="{asset}?v={digest}"')
    page.write_text(html, encoding="utf-8")

    # Fingerprint the browser demo assets as a unit, avoiding mixed cached v0.2/v0.3 scripts.
    demo_page = OUTPUT / "demo" / "index.html"
    demo_html = demo_page.read_text(encoding="utf-8")
    for asset, attribute in (("demo.css", "href"), ("library.js", "src"), ("moments.js", "src"), ("v03.js", "src"), ("demo.js", "src")):
        digest = hashlib.sha256((OUTPUT / "demo" / asset).read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="./{asset}"'
        if demo_html.count(literal) != 1:
            raise ValueError(f"Demo must reference {asset} exactly once.")
        demo_html = demo_html.replace(literal, f'{attribute}="./{asset}?v={digest}"')
    for asset, attribute in (("../assets/theme.css","href"),("../assets/theme.js","src"),("../assets/polish.css","href")):
        digest = hashlib.sha256((demo_page.parent / asset).read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if demo_html.count(literal) != 1:
            raise ValueError(f"Demo must reference {asset} exactly once.")
        demo_html = demo_html.replace(literal,f'{attribute}="{asset}?v={digest}"')
    details_slot = "<!-- @WORKSPACE_DETAILS@ -->"
    # Both entry points should show saved timing before asking for optional network feeds.
    demo_html = demo_html.replace(
        details_slot,
        '<div class="data-panel">'
        '<button id="load-details" class="button button-outline" type="button">Load race events and stints</button>'
        '<p id="details-status" class="chart-note" role="status">'
        'Load optional data to see race control, pit stops and tyre stints.</p></div>',
    )
    demo_page.write_text(demo_html, encoding="utf-8")

    # Serve a second entry point using the same race UI and fingerprinted code.
    workspace = demo_html.replace(
        "Historical Race Demo · F1 Race Intelligence", "Race Workspace · F1 Race Intelligence"
    ).replace("HISTORICAL EXPLORER", "RACE WORKSPACE").replace(
        "Explore a <em>real race.</em>", "Race <em>Workspace.</em>"
    ).replace(" in a free open-source demo.", " in the browser.")
    for asset in ("demo.css", "library.js", "moments.js", "v03.js", "demo.js"):
        workspace = workspace.replace(f'"./{asset}?v=', f'"../demo/{asset}?v=')
    workspace_page = OUTPUT / "app" / "index.html"
    workspace_page.parent.mkdir(exist_ok=True)
    workspace_page.write_text(workspace, encoding="utf-8")

    # Circuit Passport reuses exactly the same reviewed 2027 calendar and fixed
    # asset mappings. Do not fetch or interpolate unreviewed circuit art URLs.
    passport_page = OUTPUT / "circuits" / "index.html"
    passport_html = passport_page.read_text(encoding="utf-8")
    if passport_html.count(placeholder) != 1:
        raise ValueError("Circuit Passport is missing its verified calendar-data slot.")
    passport_html = passport_html.replace(
        placeholder,
        '<script id="calendar-data" type="application/json">' + payload + "</script>",
    )
    for asset, attribute in (
        ("../assets/site.css", "href"),
        ("../assets/theme.css", "href"),
        ("../assets/theme.js", "src"),
        ("../assets/season-utils.js", "src"),
        ("./circuits.css", "href"),
        ("../assets/polish.css", "href"),
        ("../assets/track-zoom.js", "src"),
        ("./circuits.js", "src"),
    ):
        asset_path = (passport_page.parent / asset).resolve()
        if not asset_path.is_relative_to(OUTPUT.resolve()):
            raise ValueError("Circuit Passport references an asset outside the website.")
        digest = hashlib.sha256(asset_path.read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if passport_html.count(literal) != 1:
            raise ValueError(f"Circuit Passport must reference {asset} exactly once.")
        passport_html = passport_html.replace(literal,f'{attribute}="{asset}?v={digest}"')
    passport_page.write_text(passport_html, encoding="utf-8")

    # Version the standings UI assets. Its API-derived data is written later by
    # the workflow as a separate attributed, non-commercial snapshot.
    standings_page = OUTPUT / "standings" / "index.html"
    standings_html = standings_page.read_text(encoding="utf-8")
    for asset, attribute in (
        ("../assets/site.css", "href"),
        ("../assets/theme.css", "href"),
        ("../assets/theme.js", "src"),
        ("./team-logos.js","src"),
        ("./history.js","src"),
        ("./standings.css", "href"),
        ("../assets/polish.css", "href"),
        ("./standings.js", "src"),
    ):
        asset_path = (standings_page.parent / asset).resolve()
        if not asset_path.is_relative_to(OUTPUT.resolve()):
            raise ValueError("Standings page references an asset outside the site.")
        digest = hashlib.sha256(asset_path.read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if standings_html.count(literal) != 1:
            raise ValueError(f"Standings page must reference {asset} exactly once.")
        standings_html = standings_html.replace(
            literal, f'{attribute}="{asset}?v={digest}"'
        )
    standings_page.write_text(standings_html, encoding="utf-8")



    # Version the replay worker and its parent in dependency order.
    replay = OUTPUT / "replay.js"
    worker_version = hashlib.sha256((OUTPUT / "telemetry.js").read_bytes()).hexdigest()[:12]
    replay.write_text(replay.read_text(encoding="utf-8").replace(
        'new Worker("telemetry.js")', f'new Worker("telemetry.js?v={worker_version}")'
    ), encoding="utf-8")
    replay_version = hashlib.sha256(replay.read_bytes()).hexdigest()[:12]
    for document in OUTPUT.rglob("*.html"):
        content = document.read_text(encoding="utf-8")
        content = content.replace('src="replay.js"', f'src="replay.js?v={replay_version}"')
        if document == OUTPUT / "grid" / "index.html":
            for asset in ("passports.css", "passports.js"):
                version = hashlib.sha256((document.parent / asset).read_bytes()).hexdigest()[:12]
                content = content.replace(f'"{asset}"', f'"{asset}?v={version}"')
        for name in ("studio.js", "studio.css", "quick.css", "quick.js", "replay.css", "ghost.js", "openings.js", "reference.js", "layouts.js", "track-zoom.js", "grid.css", "fonts.css", "race.css", "archive.js", "catalogue.js", "snapshots.js", "circuits.js", "guide.js", "earth.js", "atlas.js"):
            digest = hashlib.sha256((OUTPUT / "assets" / name).read_bytes()).hexdigest()[:12]
            content = content.replace(f'assets/{name}"', f'assets/{name}?v={digest}"')
        document.write_text(content, encoding="utf-8")
    # Optional analytics on public pages only; retain restrictive CSP pages unchanged.
    analytics = "<script>\n(function () {\n  if (location.hostname !== \"vivekp088.github.io\" || !location.pathname.startsWith(\"/f1-race-intelligence/\")) return;\n  var key = \"vp-analytics-consent-f1-v3\";\n  function start() {\n    if (window.__vpAnalyticsStarted) return;\n    window.__vpAnalyticsStarted = true;\n    window.dataLayer = window.dataLayer || [];\n    window.gtag = function(){window.dataLayer.push(arguments);};\n    gtag(\"consent\", \"default\", {analytics_storage:\"granted\",ad_storage:\"denied\",ad_user_data:\"denied\",ad_personalization:\"denied\"});\n    gtag(\"set\", {allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname});\n    window.dataLayer.push({\"gtm.start\":new Date().getTime(),event:\"gtm.js\"});\n    var tag = document.createElement(\"script\");\n    tag.async = true; tag.src = \"https://www.googletagmanager.com/gtm.js?id=GTM-PKVLFG48\";\n    document.head.appendChild(tag);\n  }\n  document.addEventListener(\"DOMContentLoaded\", function(){\n    var saved; try {saved=localStorage.getItem(key);} catch(e){}\n    var panel=document.createElement(\"div\");\n    panel.setAttribute(\"aria-label\",\"Privacy preferences\");\n    panel.style.cssText=\"position:fixed;bottom:12px;right:12px;width:min(300px,calc(100vw - 24px));max-width:100%;z-index:9999;background:#151923;color:#fff;padding:10px;border:1px solid #697080;border-radius:10px;font:12px/1.4 system-ui;box-sizing:border-box;box-shadow:0 4px 18px #0004\";\n    function button(label,fn){var b=document.createElement(\"button\");b.type=\"button\";b.textContent=label;b.style.cssText=\"flex:0 1 auto;width:auto;min-width:0;min-height:36px;padding:6px 10px;margin:0;cursor:pointer;color:#fff;background:#242936;border:1px solid #858b99;border-radius:6px;font:600 12px system-ui\";b.onclick=fn;panel.appendChild(b);return b;}\n    function choose(value){try{localStorage.setItem(key,value);}catch(e){} if(value===\"yes\")start();else if(window.__vpAnalyticsStarted){window[\"ga-disable-G-QLDVV8LLSF\"]=true;if(window.clarity)window.clarity(\"consent\",false);location.reload();} compact();}\n    function compact(){panel.replaceChildren();panel.style.width=\"auto\";panel.style.padding=\"0\";panel.style.border=\"0\";panel.style.background=\"transparent\";panel.style.boxShadow=\"none\";var b=button(\"⚙\",show);b.setAttribute(\"aria-label\",\"Privacy settings\");b.title=\"Privacy settings\";b.style.cssText+=\";width:36px;height:36px;padding:0;border-radius:50%;font-size:18px;opacity:.85\";}\n    function show(){panel.replaceChildren();panel.style.width=\"min(300px,calc(100vw - 24px))\";panel.style.padding=\"12px\";panel.style.border=\"1px solid #697080\";panel.style.background=\"#151923\";panel.style.boxShadow=\"0 4px 18px #0004\";var title=document.createElement(\"strong\");title.textContent=\"A quick pit stop 🏁\";title.style.cssText=\"display:block;font-size:14px;margin-bottom:4px\";var copy=document.createElement(\"p\");copy.textContent=\"We love data, but you probably knew that already. Allow optional analytics to improve your race-day experience?\";copy.style.cssText=\"margin:0 0 8px;color:#d5d9e2\";panel.append(title,copy);button(\"Allow\",function(){choose(\"yes\");});button(\"No thanks\",function(){choose(\"no\");});var actions=document.createElement(\"div\");actions.style.cssText=\"display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;width:100%;\";var allow=panel.children[2],decline=panel.children[3];[allow,decline].forEach(function(b){b.style.cssText+=\";display:block!important;width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;position:static!important;float:none!important;white-space:nowrap;text-align:center;min-height:40px\";});actions.append(decline,allow);panel.appendChild(actions);var details=document.createElement(\"details\");details.style.cssText=\"margin-top:7px;font-size:11px;color:#d5d9e2\";var summary=document.createElement(\"summary\");summary.textContent=\"Privacy details\";summary.style.cursor=\"pointer\";var info=document.createElement(\"p\");info.textContent=\"Optional analytics measure visits, approximate location and engagement. Microsoft Clarity also uses heatmaps and session recordings. You can decline or change your choice in Privacy settings. All site features remain available.\";details.append(summary,info);panel.appendChild(details);}\n    document.body.appendChild(panel);\n    if(saved===\"yes\"){start();compact();}else if(saved===\"no\"){compact();}else show();\n  });\n})();\n</script>"
    for document in OUTPUT.rglob("*.html"):
        content = document.read_text(encoding="utf-8")
        if "content-security-policy" not in content.lower() and "</head>" in content and "vp-analytics-consent" not in content:
            document.write_text(content.replace("</head>", analytics + "\n</head>", 1), encoding="utf-8")
    required = [
        "index.html", "404.html", "assets/site.css", "assets/site.js",
        "assets/v04.css", "assets/theme.js", "assets/theme.css",
        "assets/hero-v041.js", "assets/hero-v041.css",
        "assets/polish.css", "assets/track-zoom.js",
        "assets/mark.svg", "assets/data-universe.svg",
        "assets/session-timeline.svg", "data/calendar_2027.json",
        "data/f1-2027-weekends.ics",
        "app/index.html", "demo/index.html", "demo/demo.css", "demo/demo.js", "demo/v03.js", "demo/moments.js", "demo/library.js",
        "circuits/index.html", "circuits/circuits.js", "circuits/circuits.css",
        "standings/index.html", "standings/standings.js", "standings/standings.css",
        "standings/history.js", "standings/team-logos.js",
        "assets/season-utils.js",
    ]
    for relative in required:
        if not (OUTPUT / relative).is_file():
            raise FileNotFoundError(f"Missing built site asset: {relative}")
    print(f"Built F1 Race Intelligence website at {OUTPUT}")
    print(f"Verified data: {len(races)} rounds, 10 Sprint weekends")
    return OUTPUT


if __name__ == "__main__":
    build()
