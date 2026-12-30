"""Create the public build from an append-only release list. Nothing unlocks in a browser."""
from datetime import date, datetime, timedelta, timezone
from html import unescape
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
START = date(2027, 1, 5)
OPEN_HOUR = 8  # New York local time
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
INTERVAL = timedelta(days=3)


def next_group(ids):
    return next(((name, keys) for name, keys in GROUPS if keys[0] not in ids), None)


def eastern():
    try:
        zone = ZoneInfo("America/New_York")
    except ZoneInfoNotFoundError:
        # Windows without tzdata. The conservative winter offset never opens early.
        zone = timezone(timedelta(hours=-5))
    return datetime.now(zone)


def validate(rows, now, previous=None):
    if type(rows) is not list or len(rows) > len(ORDER):
        raise ValueError("Invalid release list")
    due = START
    offset = 0
    for _, keys in GROUPS:
        if offset == len(rows):
            break
        batch = rows[offset:offset + len(keys)]
        if len(batch) != len(keys) or not isinstance(batch[0], dict):
            raise ValueError("Each release must contain a complete group")
        stamp = batch[0].get("date")
        if not isinstance(stamp, str) or batch != [{"id": key, "date": stamp} for key in keys]:
            raise ValueError("Keep the approved order and use one date per group")
        day = date.fromisoformat(stamp)
        if day.isoformat() != stamp or day < due or day > now.date() or (day == now.date() and now.hour < OPEN_HOUR):
            raise ValueError("Release outside the approved window")
        due = day + INTERVAL
        offset += len(keys)
    if previous is not None and rows != previous:
        released = validate(previous, now)
        group = next_group(released)
        if not group or rows != previous + _entries(group[1], now):
            raise ValueError("Append only the next complete group on its release date")
    return ORDER[:offset]


def _entries(keys, now):
    return [{"id": key, "date": now.date().isoformat()} for key in keys]


def advance(rows, now):
    group = next_group(validate(rows, now))
    if not group:
        raise ValueError("Series complete")
    result = rows + _entries(group[1], now)
    validate(result, now, rows)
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


def verify_change():
    validate(json.loads(LOG.read_bytes()), eastern(), parent_list())


RELEASED = validate(json.loads(LOG.read_bytes()), eastern())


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
    # Directory covers travel with the first published activity in each group.
    covers = {"TEL-01": "pace", "TEL-04": "stints", "SIM-01": "corner",
              "SIM-03": "traffic", "STR-01": "panel", "DS-01": "duel"}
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
    for first, key in covers.items():
        if first in ids:
            artwork = ROOT / "data/lab-art" / f"{key}.webp"
            (target / f"cover-{key}.webp").write_bytes(artwork.read_bytes())
    for name in names:
        raw = read("site/labs/"+name)
        if name == "directory.js":
            # Version both directory thumbnails and the six dedicated round covers.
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

def preview(out, hidden=False):
    if __package__:
        from .wayfinding import QUEUE
    else:
        from wayfinding import QUEUE
    from html import escape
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
        updated = advance(json.loads(LOG.read_bytes()), eastern())
        LOG.write_text(json.dumps(updated, indent=2)+"\n", encoding="utf-8")
        print("Candidate group", *[r["id"] for r in updated[len(RELEASED):]], "requires a verified pull request")
    else:
        verify_change()
        print(len(RELEASED), "published modules")
