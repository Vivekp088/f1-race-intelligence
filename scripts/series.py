"""Create the public build from an append-only release list. Nothing unlocks in a browser."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from html import escape, unescape
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

ROOT = Path(__file__).resolve().parents[1]
LOG = ROOT / "data/lab-releases.json"
PIN = "8727746570da18ff0798b3cfe5970e06893c8bfa"
TREE = "56ef80c5ddd5feb7f7f7a07d0685d33ef9eba93b"
# One release per directory card. Garage shortcuts are not release IDs.
GROUPS = (
    ("Aerodynamics", ("AERO-01", "AERO-02", "AERO-03")),
    ("Lap Analysis", ("TEL-01", "TEL-02", "TEL-03")),
    ("Vehicle Dynamics", ("DYN-01", "DYN-03", "DYN-04")),
    ("Brakes & Cooling", ("DYN-02", "THM-01", "THM-02")),
    ("Carbon Composites", ("STR-01", "STR-02")),
    ("Lap Simulation", ("SIM-01", "SIM-02", "SIM-04")),
    ("Hybrid Energy", ("PWR-01", "PWR-02")),
    ("Engines & Gearing", ("PWR-03", "PWR-04", "TEL-07")),
    ("Tires & Stint Pace", ("TEL-04", "TEL-05", "DS-04")),
    ("Race Strategy", ("TEL-06", "SIM-03")),
    ("Sensors & Diagnostics", ("OBS-01", "OBS-02", "OBS-03")),
    ("Race Data & Predictions", ("DS-01", "DS-02", "DS-03", "DS-05")),
)
ORDER = tuple(key for _, keys in GROUPS for key in keys)
# Wall times on the New York campaign calendar. Tests can start in a PR
# before the release window. A main build always requires the public time.
POSTS = tuple(datetime.fromisoformat(stamp) for stamp in (
    "2027-01-06T16:00",
    "2027-01-08T15:00",
    "2027-01-11T09:00",
    "2027-01-14T16:00",
    "2027-01-19T16:00",
    "2027-01-22T15:00",
    "2027-01-25T09:00",
    "2027-01-28T16:00",
    "2027-02-01T09:00",
    "2027-02-03T16:00",
    "2027-02-05T15:00",
    "2027-02-09T16:00",
))
if len(POSTS) != len(GROUPS) or any(a.date() >= b.date() for a, b in zip(POSTS, POSTS[1:])):
    raise ValueError("Each round needs a distinct, ordered launch date")
TARGETS = tuple(post - timedelta(minutes=15) for post in POSTS)
PR_LEAD = timedelta(minutes=15)


def next_group(ids):
    return next(((name, keys) for name, keys in GROUPS if keys[0] not in ids), None)


def eastern_zone():
    try:
        zone = ZoneInfo("America/New_York")
    except ZoneInfoNotFoundError:
        # Windows without tzdata. The conservative winter offset never opens early.
        zone = timezone(timedelta(hours=-5))
    return zone


def eastern():
    return datetime.now(eastern_zone())


def wall_time(now):
    return now.astimezone(eastern_zone()).replace(tzinfo=None) if now.tzinfo else now


def validate(rows, now, previous=None, *, preflight=False):
    if type(rows) is not list or len(rows) > len(ORDER):
        raise ValueError("Invalid release list")
    now = wall_time(now)
    offset = 0
    for (_, keys), target in zip(GROUPS, TARGETS, strict=True):
        if offset == len(rows):
            break
        batch = rows[offset:offset + len(keys)]
        if len(batch) != len(keys) or not isinstance(batch[0], dict):
            raise ValueError("Each release must contain a complete round")
        stamp = batch[0].get("date")
        if not isinstance(stamp, str) or batch != [{"id": key, "date": stamp} for key in keys]:
            raise ValueError("Keep the approved order and use one date per round")
        due = target - PR_LEAD if preflight else target
        if stamp != target.date().isoformat() or now < due:
            raise ValueError("Release outside the approved window")
        offset += len(keys)
    if previous is not None and rows != previous:
        released = validate(previous, now)
        group = next_group(released)
        if not group or rows != previous + _entries(group[1], now):
            raise ValueError("Append only the next complete round on its release date")
    return ORDER[:offset]


def _entries(keys, now):
    return [{"id": key, "date": now.date().isoformat()} for key in keys]


def advance(rows, now, *, preflight=False):
    now = wall_time(now)
    group = next_group(validate(rows, now))
    if not group:
        raise ValueError("Series complete")
    if now >= POSTS[GROUPS.index(group)]:
        raise ValueError("Announcement time reached. The missed round needs review.")
    result = rows + _entries(group[1], now)
    validate(result, now, rows, preflight=preflight)
    return result


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, stderr=subprocess.PIPE)


def parent_list():
    """CI must verify the change against the real base rather than just today's date."""
    event = os.environ.get("GITHUB_EVENT_NAME")
    if event not in ("push", "pull_request") or not os.environ.get("GITHUB_EVENT_PATH"):
        return None
    info = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())
    if event == "pull_request":
        if info["pull_request"]["base"]["ref"] != "main":
            return None
        base = info["pull_request"]["base"]["sha"]
    else:
        if info["ref"] != "refs/heads/main":
            return None
        base = info["before"]
    if not re.fullmatch("[0-9a-f]{40}", base):
        raise ValueError("Missing CI base")
    try:
        git("rev-parse", "--verify", base+"^{tree}")
    except subprocess.CalledProcessError:
        git("fetch", "--no-tags", "--depth=1", "origin", base)
    if not git("ls-tree", base, "data/lab-releases.json"):
        return []
    return json.loads(git("show", base+":data/lab-releases.json"))


def reviewing_pr():
    # The Pages workflow only deploys main. Never grant the lead time to a
    # push, workflow dispatch, or scheduled rebuild.
    return os.environ.get("GITHUB_EVENT_NAME") == "pull_request" and os.environ.get(
        "GITHUB_REF", ""
    ).startswith("refs/pull/")


def private_preview():
    # Only the analytics-free local preview command may use the check window.
    return (not os.environ.get("GITHUB_EVENT_NAME") and Path(sys.argv[0]).name == "build_site.py"
            and "--private" in sys.argv[1:] and "--release" not in sys.argv[1:])


def verify_change():
    validate(json.loads(LOG.read_bytes()), eastern(), parent_list(), preflight=reviewing_pr())


RELEASED = validate(json.loads(LOG.read_bytes()), eastern(), preflight=reviewing_pr() or private_preview())


def permitted(link, ids=RELEASED):
    link = unescape(link)
    if "study=forces" in link:
        return "AERO-01" in ids
    if "study=wake" in link:
        return "AERO-02" in ids
    if "labs/" not in link:
        return True
    if ".ipynb" in link:
        return len(ids) == len(ORDER)
    return (link.split("#")[0].rstrip("/").endswith("labs") and bool(ids)) or any(
        re.search(r"[?&]lab="+key+r"(?:[&#]|$)", link) for key in ids
    )


def filter_html(html, ids=RELEASED):
    def allowed(match):
        url = match[2]
        if permitted(url, ids):
            return match[0]
        if ".ipynb" in url:
            return ""
        if "labs/" in url:
            # Keep named entry points useful, including those in the Garage and on Replay.
            label = match[0].replace("<a ", '<a data-soon="Coming soon" ', 1)
            if 'id="toLab"' in label:
                label = label.replace("Browse Engineering Labs →", "Lap comparison in Labs")
            return label
        return ""
    return re.sub(r"""<a\b[^>]*?\bhref=(["'])(.*?)\1[^>]*>.*?</a>(?: · )?""", allowed, html, flags=re.S)


def card_groups(text, ids):
    """Match the reviewed cards by membership. Keep their art, questions and Garage links."""
    a, b = text.index("const paths = ["), text.index("const byKey")
    cards = {}
    for line in text[a:b].splitlines()[1:-1]:
        _, question, art, entries = json.loads(line.strip().rstrip(","))
        keys = frozenset(key for key in entries if key not in ("car", "v6"))
        if keys in cards or len(entries) != len(set(entries)):
            raise ValueError("Duplicate lab card or experiment")
        cards[keys] = (question, art, [k for k in entries if k in ("car", "v6")])
    groups = []
    for title, keys in GROUPS:
        card = cards.pop(frozenset(keys), None)
        if not card:
            raise ValueError(f"Review the experiment list for {title}")
        if set(keys).issubset(ids):
            question, art, shortcuts = card
            groups.append([title, question, art, [*keys, *shortcuts]])
    if cards:
        raise ValueError("Unrecognized lab card")
    return groups


def catalog(text, ids):
    """Physically omit unopened entries from the directory, grouped tasks and selector."""
    a, b = text.index("const catalog = ["), text.index("const byKey")
    entries = re.findall(r'^  \[\n    "([^"]+)",.*?^  \],', text[a:b], flags=re.M|re.S)
    if sorted(key for key in entries if "-" in key) != sorted(ORDER):
        raise ValueError("Unexpected directory shape")
    groups = card_groups(text, ids)
    visible = {key for group in groups for key in group[3]}
    block = re.sub(r'^  \[\n    "([^"]+)",.*?^  \],\n', lambda m: m[0] if m[1] in visible else "",
                   text[a:text.index("const paths = [")], flags=re.M|re.S)
    text = text[:a]+block+"const paths = "+json.dumps(groups)+";\n"+text[b:]
    text = re.sub(r'^    "([A-Z]+-\d+)": "[^"]*",\n', lambda m: m[0] if m[1] in ids else "", text, flags=re.M)
    if len(ids) < len(ORDER):
        text = re.sub(r'<details class="readingKey"><summary>Student notebooks.*?</details>', "", text)
    # Keep the experiment index restricted to published IDs. The waiting
    # cards link to games only through their Coming soon badges.
    hooks = {
        'section.className = "task";': 'section.id = "round-" + String(collection.childElementCount + 1).padStart(2, "0");',
        'shelf.replaceChildren(home);': 'document.dispatchEvent(new Event("labs:grouped"));',
    }
    for anchor, extra in hooks.items():
        if text.count(anchor) != 1:
            raise ValueError("Missing Labs directory hook")
        text = text.replace(anchor, anchor + '\n      ' + extra)
    # Some shared panels add links to related modules after a computation.
    if "TEL-01" not in ids:
        text = text.replace("Change a car setup and compare the results, or use recorded laps to see where a driver gained time.",
                            "Change one setting, compare the forces and try another run.")
    text = text.replace("  await load();", """
  if (id && !released.has(id) && document.getElementById("pitPreview")) {
    document.getElementById("bench").hidden = true;
    document.getElementById("pitPreview").hidden = false;
  } else await load();
""")
    return """const released = new Set(""" + json.dumps(ids) + """);
function checkLinks() {
  for (const a of document.querySelectorAll('#bench a[href]')) {
    const url = new URL(a.href);
    const other = url.searchParams.get("lab");
    if (released.size<34 && url.pathname.endsWith(".ipynb")) {
      a.removeAttribute('href');
      a.hidden = true;
    } else if (other && !released.has(other)) {
      a.dataset.soon = "Coming soon";
    } else {
      delete a.dataset.soon;
    }
  }
}
new MutationObserver(checkLinks).observe(document.querySelector('#bench'),
  {subtree:true,childList:true,attributes:true,attributeFilter:['href']});
checkLinks();
""" + text


def snapshot():
    # Fetch a fixed revision only for a published module. Never execute a remote build script.
    try:
        tree = git("rev-parse", "--verify", PIN+"^{tree}")
    except subprocess.CalledProcessError:
        git("fetch", "--no-tags", "--depth=1", "origin", PIN)
        tree = git("rev-parse", "--verify", PIN+"^{tree}")
    if tree.decode().strip() != TREE:
        raise ValueError("Review source changed")
    return lambda path: git("show", PIN+":"+path)


def materialize(out, ids, read):
    target = out / "labs"
    if target.exists():
        raise ValueError("Unrestricted Labs tree in production")
    if not ids:
        return
    names = "bench.html bench.css investigate.css directory.js aero.mjs".split()
    # Aero upgrades uses shared lap math before the Lap Simulation card opens.
    if "AERO-03" in ids:
        names += "adapter.mjs vehicle.js vehicle-art.mjs vehicle-models.mjs".split()
        names += "studies.mjs study-art.mjs lap.mjs decisions.mjs".split()
    if "TEL-01" in ids:
        names += "bench.js models.mjs plots.mjs".split()
    if "PWR-04" in ids:
        names += "instruments.js investigate.js".split()
    if "OBS-03" in ids:
        names.append("incident.mjs")
    if "TEL-07" in ids:
        names.append("frequency.mjs")
    # Weather uses the race archive before the last card adds teammate comparisons.
    if "DS-04" in ids:
        names += "science.js conditions.mjs".split()
    if "DS-01" in ids:
        names.append("championship.mjs")
    if "DS-02" in ids:
        names.append("podium.mjs")
    if "DS-05" in ids:
        names += [name+".ipynb" for name in ("circuit","project","instruments","podium","science","signals","vehicle")]
    target.mkdir()
    # Only these six directory covers join the shared Garage images.
    # Never export artwork or experiments from outside the allowlist.
    for name in ("pace", "stints", "corner", "traffic", "panel", "duel"):
        cover = ROOT / "data/lab-art" / f"{name}.webp"
        (target / f"cover-{name}.webp").write_bytes(cover.read_bytes())
    for name in names:
        raw = read("site/labs/"+name)
        if name == "directory.js":
            # Use the same version for both sources in the pinned directory.
            catalog_js = catalog(raw.decode(), ids).replace(".webp?v=2", ".webp?v=4")
            raw = catalog_js.replace('"cover-" + key + ".webp"', '"cover-" + key + ".webp?v=4"').encode()
        if name == "bench.html":
            if "TEL-01" not in ids:
                raw = raw.split(b'<div id="lapTools"')[0]+b'<div id="lapTools" hidden></div></div>'
            if len(ids) < len(ORDER):
                raw = re.sub(b'<a href="project.ipynb".*?</a>', b'', raw)
        (target / name).write_bytes(raw)
    rig = out / "assets/evolution/rig.mjs"
    if "AERO-02" in ids:
        rig.write_bytes(read("site/assets/evolution/rig.mjs"))


def prepare(out):
    ids = RELEASED
    if ids:
        materialize(out, ids, snapshot())
    elif (out/"labs").exists():
        raise ValueError("An unrestricted Labs directory cannot ship")
    (out/"lab-releases.json").write_bytes(LOG.read_bytes())
    studio = out / "assets/studio.js"
    text = studio.read_text(encoding="utf-8")
    if "DS-01" not in ids:
        text = text.replace("Change the full points system in Labs →", "Labs · Points calculator coming soon")
    if "DS-03" not in ids:
        text = text.replace("Compare matched teammate laps in Labs · Melbourne and Sakhir 2025 →",
                            "Labs · Teammate comparison coming soon")
    studio.write_text(text, encoding="utf-8")
    shell = out / "assets/evolution/shell.js"
    text = shell.read_text(encoding="utf-8")
    if not ids:
        text = text.replace("Engineering Labs · all experiments", "Engineering Labs · Coming soon")
    shell.write_text(text.replace("@@OPEN_IDS@@", ",".join(ids)), encoding="utf-8")


# The pit wall gives a different reply in Mini games. Neither line grants access.
RADIO = {
    "Aerodynamics": ("We asked for less drag. The paperwork is still slowing us down.",
                     "Good news. Your reaction time is exempt from the wind tunnel limit."),
    "Lap Analysis": ("We lost two tenths in Turn 3. Has anyone checked under the seat?",
                     "Found one tenth. You can win the other one back at lights out."),
    "Vehicle Dynamics": ("The front wants to turn. The rear has requested a second opinion.",
                         "Both ends of the car have agreed to try a straight line first."),
    "Brakes & Cooling": ("The brakes are glowing. The engineer says that’s their happy color.",
                         "The pit crew would appreciate it if you stopped on the yellow line this time."),
    "Carbon Composites": ("We saved 40 grams. Then someone added a sticker.",
                          "The sticker stays. We’ve taken the weight out of your virtual car instead."),
    "Lap Simulation": ("The fastest line through the corner goes straight through the café.",
                       "The stewards have deleted that lap. The barista gave it five stars."),
    "Hybrid Energy": ("The battery is at 99%. The last percent is on a cool-down lap.",
                      "We’ve diverted the remaining charge to the five red lights."),
    "Engines & Gearing": ("We found eighth gear. The neighbors found our phone number.",
                          "The neighbors have requested a silent start. Your reflexes are cleared to race."),
    "Tires & Stint Pace": ("The driver says the tires are gone. All four are still on the car.",
                           "Update from the garage. Those same tires just set the fastest lap."),
    "Race Strategy": ("Plan A was perfect until another car joined the race.",
                      "Plan B is a pit stop. Plan C depends on where you stop."),
    "Sensors & Diagnostics": ("One sensor says we’re doing 320 km/h. We’re in the garage.",
                              "We checked the wiring. That was the fan. You’re clear to start."),
    "Race Data & Predictions": ("Our model picked three winners. We only ordered one trophy.",
                                "The model predicts you’ll press Try again. Please don’t tell it we told you."),
}


def waiting_grid(cards, opened):
    """Render only display copy, covers and fixed game links for future rounds."""
    waiting, replies = [], {}
    for i, (title, topic, art, _) in enumerate(cards[opened:], opened + 1):
        number = f"{i:02}"
        joke, reply = RADIO[title]
        replies[number] = [title, reply]
        waiting.append(f"""
<section class="task standby" id="round-{number}">
  <div class="tileArt">
    <img width="480" height="270" alt="" loading="lazy" decoding="async" src="../{escape(art)}">
    <span class="round-number">Round {number}
    <a class="round-lock" href="../learn/play/?radio={number}"
       aria-label="Round {number} · Coming soon · {escape(title)} · Open Mini games"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
      <rect x="4" y="8" width="12" height="10" rx="2"/><path d="M6 8V6a4 4 0 0 1 8 0v2m-4 4v2"/>
    </svg>Coming soon</a></span>
  </div>
  <div><h3>{escape(title)}</h3><p>{escape(topic)}</p></div>
  <div class="team-radio"><span><svg aria-hidden="true" width="20" height="18" viewBox="0 0 20 18">
    <path d="M2 7v4m4-7v10m4-12v14m4-11v8m4-6v4"/></svg>Team radio</span>
    <p>{escape(joke)}</p></div>
</section>""")
    return "".join(waiting), replies


def announcement(out):
    """Use only the latest receipt for the homepage and badge. Hide both before launch."""
    assets = out / "assets/evolution"
    names = ("lights-out.css", "lights-out.js")
    if not RELEASED:
        for file in names:
            (assets / file).unlink()
        return
    index = next(i for i, (_, keys) in enumerate(GROUPS) if keys[-1] == RELEASED[-1])
    title, keys = GROUPS[index]
    cards = card_groups(snapshot()("site/labs/directory.js").decode(), ORDER)
    for card in cards:
        art = card[2]
        cover = f"labs/cover-{art}.webp"
        if not (out / cover).is_file():
            cover = f"assets/evolution/studies/cards/{art}.webp"
        if not (out / cover).is_file():
            raise ValueError(f"Missing launch art for {card[0]}")
        card[2] = cover + "?v=4"
    _, topic, cover, _ = cards[index]
    waiting, replies = waiting_grid(cards, index + 1)
    start = int(TARGETS[index].replace(tzinfo=eastern_zone()).timestamp()) * 1000
    revision = sha256(b"".join((assets / name).read_bytes() for name in names)).hexdigest()[:12]
    common = f'data-round="{index + 1:02}" data-key="{keys[0]}" data-start="{start}"'
    detail = (f'data-title="{escape(title)}" data-topic="{escape(topic)}" data-count="{len(keys)}" '
              f'data-cover="{escape(cover)}" data-destination="labs/#round-{index + 1:02}"')
    pages = [("index.html", "", common + " " + detail), ("labs/index.html", "../", common)]
    if replies:
        data = escape(json.dumps(replies, ensure_ascii=False), quote=True)
        pages.append(("learn/play/index.html", "../../", f'data-radio="{data}"'))
    for route, prefix, attrs in pages:
        doc = out / route
        stem = prefix + "assets/evolution/lights-out"
        tags = (f'<link rel="stylesheet" href="{stem}.css?v={revision}">'
                f'<script defer src="{stem}.js?v={revision}" {attrs}></script>')
        html = doc.read_text(encoding="utf-8")
        if route == "labs/index.html" and waiting:
            html = html.replace("</main>", f'<template id="waiting-grid">{waiting}</template></main>', 1)
        doc.write_text(html.replace("</head>", tags + "</head>", 1), encoding="utf-8")


def preview(out, hidden=False):
    if __package__:
        from .wayfinding import QUEUE
    else:
        from wayfinding import QUEUE
    titles = json.dumps({key: name for key, name in QUEUE.items() if key not in RELEASED})
    next_title = escape(next_group(RELEASED)[0])
    destination = "./" if hidden else "../car/"
    action = "See open experiments" if hidden else "Explore the Garage"
    return f'''
<section id="pitPreview" data-names="{escape(titles, quote=True)}" {"hidden" if hidden else ""}>
  <div class="pitCopy">
    <div class="pitKicker">Engineering Labs <span>Coming soon</span></div>
    <h1 id="launchTitle">Still warming<br> <em>the tires.</em></h1>
    <p id="radioLine">The engineers asked for one more lap. They said that last lap, too.</p>
    <p>Change a setup, compare the numbers and see what made the difference.</p>
    <a class="pitAction" href="{destination}">{action} <b aria-hidden="true">→</b></a>
  </div>
  <div class="pitBoard">
    <div class="pitRig" aria-hidden="true">{'<i></i>' * 5}</div>
    <div class="pitNext"><small>Next on the grid</small><strong>{next_title}</strong></div>
  </div>
</section>
<script defer src="../assets/evolution/launch.js?v=1"></script>'''


if __name__ == "__main__":
    if sys.argv[1:] == ["--advance"]:
        updated = advance(json.loads(LOG.read_bytes()), eastern(), preflight=True)
        LOG.write_text(json.dumps(updated, indent=2)+"\n", encoding="utf-8")
        print("Candidate round", *[r["id"] for r in updated[len(RELEASED):]], "requires a verified pull request")
    else:
        verify_change()
        print(len(RELEASED), "published modules")
