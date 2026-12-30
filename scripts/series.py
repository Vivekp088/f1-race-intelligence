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
ORDER = tuple("""AERO-01 AERO-02 TEL-01 TEL-02 TEL-03 DYN-02 DYN-03 DYN-04 DYN-01 TEL-04 TEL-05
PWR-01 PWR-03 SIM-01 SIM-02 SIM-04 AERO-03 PWR-02 SIM-03 TEL-06 THM-01 THM-02 STR-01 STR-02
OBS-01 OBS-02 OBS-03 TEL-07 PWR-04 DS-01 DS-03 DS-04 DS-02 DS-05""".split())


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
    for index, row in enumerate(rows):
        if not isinstance(row, dict) or set(row) != {"id", "date"} or row["id"] != ORDER[index]:
            raise ValueError("Keep the approved order")
        day = date.fromisoformat(row["date"])
        if day.isoformat() != row["date"] or day < due or day > now.date() or (day == now.date() and now.hour < OPEN_HOUR):
            raise ValueError("Release outside the approved window")
        due = day + timedelta(days=3)
    if previous is not None and rows != previous:
        if rows[:-1] != previous or len(rows) != len(previous)+1 or day != now.date():
            raise ValueError("Append only one module on its release date")
    return ORDER[:len(rows)]


def advance(rows, now):
    pos = len(validate(rows, now))
    if pos == len(ORDER):
        raise ValueError("Series complete")
    result = rows + [{"id": ORDER[pos], "date": now.date().isoformat()}]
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


def catalog(text, ids):
    """Physically omit unopened entries from the directory, grouped tasks and selector."""
    a, b = text.index("const catalog = ["), text.index("const byKey")
    entries = re.findall(r'^  \[\n    "([^"]+)",.*?^  \],', text[a:b], flags=re.M|re.S)
    if sorted(key for key in entries if "-" in key) != sorted(ORDER):
        raise ValueError("Unexpected directory shape")
    block = re.sub(r'^  \[\n    "([^"]+)",.*?^  \],\n', lambda m: m[0] if m[1] in ids else "",
                   text[a:text.index("const paths = [")], flags=re.M|re.S)
    groups = []
    for line in text[text.index("const paths = ["):b].splitlines()[1:-1]:
        group = json.loads(line.strip().rstrip(","))
        group[3] = [key for key in group[3] if key in ids]
        if group[3]:
            groups.append(group)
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
    names += [f"cover-{name}.webp" for first, name in covers.items() if first in ids]
    if "TEL-01" in ids:
        names += "adapter.mjs bench.js models.mjs plots.mjs".split()
    if "DYN-03" in ids:
        names += "vehicle.js vehicle-art.mjs vehicle-models.mjs".split()
    if "SIM-01" in ids:
        names += "studies.mjs study-art.mjs lap.mjs decisions.mjs".split()
    if "OBS-03" in ids:
        names += "instruments.js investigate.js incident.mjs".split()
    if "TEL-07" in ids:
        names.append("frequency.mjs")
    if "DS-01" in ids:
        names += "science.js championship.mjs".split()
    # The matched teammate study and the later weather study share aligned lap records.
    if "DS-03" in ids:
        names.append("conditions.mjs")
    if "DS-02" in ids:
        names.append("podium.mjs")
    if "DS-05" in ids:
        names += [name+".ipynb" for name in ("circuit","project","instruments","podium","science","signals","vehicle")]
    target.mkdir()
    for name in names:
        raw = read("site/labs/"+name)
        if name == "directory.js":
            raw = catalog(raw.decode(), ids).encode()
        if name == "aero.mjs" and "AERO-02" not in ids:
            raw = raw.split(b"// Schematic normalized")[0]+b"export const FIA ="+raw.split(b"export const FIA =")[1]
        if name == "bench.html":
            if "TEL-01" not in ids:
                raw = raw.split(b'<div id="lapTools"')[0]+b'<div id="lapTools" hidden></div></div>'
            if len(ids) < len(ORDER):
                raw = re.sub(b'<a href="project.ipynb".*?</a>', b'', raw)
        (target / name).write_bytes(raw)
    rig = out / "assets/evolution/rig.mjs"
    if "AERO-02" in ids:
        rig.write_bytes(read("site/assets/evolution/rig.mjs"))
    else:
        code = rig.read_text(encoding="utf-8").replace("const wings = null;", "const wings = await import('../../labs/aero.mjs');")
        rig.write_text(code, encoding="utf-8")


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
    next_title = escape(QUEUE[ORDER[len(RELEASED)]])
    schedule = "New labs are scheduled three days apart."
    if not RELEASED:
        schedule = (f"The first lab is scheduled for {START:%A, %B} {START.day}, {START.year} "
                    f"at {OPEN_HOUR} a.m. New York time. A new lab follows every three days.")
    destination = "./" if hidden else "../car/"
    action = "See open experiments" if hidden else "Explore the Garage"
    return f'''
<section id="pitPreview" data-names="{escape(titles, quote=True)}" {"hidden" if hidden else ""}>
  <div class="pitCopy">
    <div class="pitKicker">Engineering Labs <span>Coming soon</span></div>
    <h1 id="launchTitle">Still warming<br> <em>the tires.</em></h1>
    <p id="radioLine">The engineers asked for one more lap. They said that last lap, too.</p>
    <p>Change a setup, compare the numbers and see what made the difference. {schedule}</p>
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
        print("Candidate", updated[-1]["id"], "requires a verified pull request")
    else:
        verify_change()
        print(len(RELEASED), "published modules")
