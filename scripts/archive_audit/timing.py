"""Reconcile unadjusted site timing. Keep opening rows in a separate comparison."""

import base64
import gzip
import json
from collections import Counter
from datetime import date

from . import ROOT, Mismatch, assignment, expect, rows, unique

TARGET = dict(site=104280, stints=5422, pack=104434, shared=103791, shared_null=51,
              numeric=103740, equal=101922, different=1818, opening=1801, later=17,
              site_only=489, pack_only=643, missing_identity=182, site_null=358)


def classify(site, pack):
    if site is None:
        return "pack_only"
    if pack is None:
        return "site_only"
    if site[2] is None:
        return "shared_null"
    if site[2] == pack[2]:
        return "equal"
    return "opening" if site[1] == 1 else "later"


def number_map(results):
    mapping = {}
    for driver, car in results:
        if car is None or driver in mapping or int(car) in mapping.values():
            raise Mismatch("ambiguous car assignment for a modern race")
        mapping[driver] = int(car)
    return mapping


def site_data():
    assets = ROOT / "site/assets"
    catalog = unique(assignment(assets / "catalogue.js", "raceCatalogue"), lambda r: str(r["id"]), "session")
    files = assignment(assets / "snapshots.js", "lapFiles")
    openings = assignment(assets / "openings.js", "openingLaps")
    sessions = {}
    expect(len(set(files.values())), 19, "timing shard count")
    for name in sorted(set(files.values())):
        data = json.loads(gzip.decompress(base64.b64decode((assets / name).read_bytes(), validate=True)))
        for sid, (laps, stints) in data.items():
            expect(sid in sessions, False, "duplicated timing session")
            expect(files[sid], name, sid)
            expect(all(len(x) == 9 for x in laps) and all(len(x) == 6 for x in stints), True, sid)
            sessions[sid] = (laps, stints)
    expect(catalog.keys() == files.keys() == sessions.keys(), True, "catalogue, manifest and timing keys")
    expect({k: len(v) for k, v in openings.items()}, {"9496": 36, "9523": 16, "10033": 475}, "opening records")
    return catalog, sessions, openings


def reconcile(root, db):
    catalog, sessions, openings = site_data()
    links = unique(rows(root / "07-Links/site-races.csv"), lambda r: r["site_session_id"], "site join")
    expect((len(links), len({r["raceId"] for r in links.values()}), catalog.keys() == links.keys()),
           (93, 93, True), "session links")
    audit, exceptions, patches = [], [], []
    later, unmatched = Counter(), Counter()
    for sid, event in catalog.items():
        race = int(links[sid]["raceId"])
        year, rnd, day = db.execute("SELECT year,round,date FROM races WHERE raceId=?", (race,)).fetchone()
        expect((year, rnd), (event["year"], event["round"]), sid)
        expect((day, event["date"]), (links[sid]["race_data_date"], links[sid]["site_date"]), sid)
        delta = (date.fromisoformat(event["date"]) - date.fromisoformat(day)).days
        expect(delta, int(year == 2024 and event["city"] == "Las Vegas"), f"calendar date {sid}")
        numbers = number_map(db.execute("SELECT driverId,number FROM results WHERE raceId=?", (race,)))
        laps = db.execute("SELECT driverId,lap,milliseconds FROM clean_laps WHERE raceId=?", (race,))
        # Keys for unlinked drivers are deliberately not car numbers.
        pack = unique(laps, lambda r: (numbers.get(r[0], f"unlinked:{r[0]}"), r[1]), "archive lap")
        raw, stints = sessions[sid]
        site = unique(raw, lambda r: (int(r[0]), r[1]), "raw site lap")
        counts = Counter(site=len(site), stints=len(stints), pack=len(pack),
                         site_null=sum(r[2] is None for r in raw))
        for key in sorted(site.keys() | pack.keys(), key=lambda k: (k[1], str(k[0]))):
            left, right = site.get(key), pack.get(key)
            kind = classify(left, right)
            counts[kind] += 1
            if kind == "equal":
                continue
            if kind == "later":
                later[year, event["city"], key[1]] += 1
            missing = isinstance(key[0], str)
            if missing:
                unmatched[right[0], race] += 1
                counts["missing_identity"] += 1
            exceptions.append(dict(year=year, round=rnd, session=sid, race_id=race, car=None if missing else key[0],
                                   driver_id=right[0] if right else None, lap=key[1], reason=kind,
                                   identity_missing=missing, site_ms=left[2] if left else None,
                                   archive_ms=right[2] if right else None))
        counts["different"] = counts["opening"] + counts["later"]
        counts["numeric"] = counts["equal"] + counts["different"]
        counts["shared"] = counts["numeric"] + counts["shared_null"]
        expect(counts["site"] - counts["site_only"], counts["shared"], sid)
        expect(counts["pack"] - counts["pack_only"], counts["shared"], sid)
        audit.append(dict(year=year, round=rnd, session=sid, race_id=race, site_date=event["date"],
                          archive_date=day, **{k: counts[k] for k in TARGET}))

        # This evaluates the replacement keys only, prior to the replay engine's
        # additional clock, retirement, gap and validity rules.
        changes = unique(openings.get(sid, []), lambda r: (r[0], r[1]), "opening supplement")
        for key, change in changes.items():
            expect(len(change), 8, "supplement width")
            old, ref = site.get(key), pack.get(key)
            ms = round(1000 * change[3])
            patches.append(dict(session=sid, car=key[0], lap=key[1], site_ms=old[2] if old else None,
                                supplement_ms=ms, archive_ms=ref[2] if ref else None,
                                existing=old is not None, matches_archive=ms == ref[2] if ref else None))
    expect(dict(later), {(2024, "Suzuka", 2): 1, (2026, "Zandvoort", 3): 1, (2023, "Monza", 50): 7,
                         (2026, "Lusail", 21): 8}, "later differences")
    expect(dict(unmatched), {(850, 1188): 69, (850, 1190): 56, (850, 1191): 57}, "missing result identities")
    totals = {k: sum(row[k] for row in audit) for k in TARGET}
    for name, target in TARGET.items():
        expect(totals[name], target, name)
    opening = dict(rows=len(patches), new_keys=sum(not x["existing"] for x in patches),
                   matched=sum(x["matches_archive"] is True for x in patches),
                   differing=sum(x["matches_archive"] is False for x in patches),
                   no_archive=sum(x["matches_archive"] is None for x in patches))
    expect(Counter(item["session"] for item in patches if not item["existing"]), {"10033": 446},
           "supplement-only additions")
    return totals, opening, audit, exceptions, patches
