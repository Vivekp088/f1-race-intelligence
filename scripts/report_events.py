"""Normalize OpenF1's supplementary race feeds without changing the F1DB classification."""
from collections import Counter, defaultdict
from datetime import datetime
from math import isfinite
import time

FEEDS = ("race_control", "pit", "weather", "overtakes", "position")
ERRORS = (ValueError, TypeError, KeyError, OSError, OverflowError, AttributeError)


def number(value):
    if type(value) in (int, float) and isfinite(value):
        return value
    return None


def samples(rows, session, kind):
    """Reject mixed sessions. Sort before deriving positions and remove exact duplicates."""
    result = {}
    if not isinstance(rows, list):
        raise ValueError("Invalid feed")
    for r in rows:
        if r["session_key"] != session:
            raise ValueError("Mixed event sessions")
        stamp = round(datetime.fromisoformat(r["date"]).timestamp() * 1000)
        if kind == "race_control":
            message = r["message"]
            if not isinstance(message, str) or not message.strip():
                continue
            values = (number(r.get("lap_number")), str(r.get("flag") or ""), message.strip())
        elif kind == "weather":
            rain = r.get("rainfall")
            values = (number(r.get("air_temperature")), number(r.get("track_temperature")),
                      int(rain) if rain in (0, 1) else None, number(r.get("wind_speed")))
            if all(v is None for v in values):
                continue
        elif kind == "pit":
            lane = number(r.get("lane_duration")) or number(r.get("pit_duration"))
            stopped = number(r.get("stop_duration"))
            if lane is not None and lane <= 0:
                lane = None
            if stopped is not None and (stopped <= 0 or (lane and stopped > lane)):
                stopped = None
            values = (int(r["driver_number"]), int(r["lap_number"]), stopped, lane)
        elif kind == "position":
            values = (int(r["driver_number"]), int(r["position"]))
        else:
            values = (int(r["overtaking_driver_number"]), int(r["overtaken_driver_number"]))
        result[stamp, *values] = None
    return sorted(result, key=lambda item: item[0])


def pit_windows(drivers, feeds):
    positions = defaultdict(list)
    for stamp, num, place in feeds.get("position", []):
        positions[num].append((stamp, place))
    windows = defaultdict(list)
    for num, d in drivers.items():
        # Some feeds disagree on a lap. A unique matched lane duration identifies
        # the same visit without counting it twice or moving the official pit lap.
        visits = d.setdefault("stops", [])
        finishes = {t[0]: t[6] for t in d["times"] if t[6]}
        observed = {}
        for stamp, car, lap, stopped, lane in feeds.get("pit", []):
            if car != num or lap < 1:
                continue
            matches = [s for s in visits if lane and s[2] == lane]
            same = next((s for s in visits if s[0] == lap), None)
            if len(matches) == 1:
                visit = matches[0]
            elif same and (not lane or not same[2] or same in matches):
                visit = same
            elif not same and not matches and lap <= d["laps"]:
                visit = [lap, None, lane, None, None]
                visits.append(visit)
            else:
                continue
            visit[1] = stopped or visit[1]
            visit[2] = visit[2] or lane
            observed[visit[0]] = stamp if visit[0] == lap else finishes.get(visit[0])
        visits.sort(key=lambda s: s[0])
        for visit in visits:
            lap, _, lane, _, _ = visit
            instant = observed.get(lap) or finishes.get(lap)
            if not instant:
                continue
            radius = max(30000, (lane or 0) * 1000)
            windows[num].append((instant - radius, instant + radius))
            for index, cutoff in enumerate(windows[num][-1], 3):
                visit[index] = next((place for t, place in reversed(positions[num]) if t <= cutoff), None)
    return windows


def apply_events(report, feeds):
    drivers = {d["num"]: d for d in report["drivers"]}
    report["feeds"] = list(feeds)
    report["events"] = [[lap, flag, msg] for _, lap, flag, msg in feeds.get("race_control", [])]
    windows = pit_windows(drivers, feeds)
    report["weather"], report["moves"] = [], {}
    times = [t for d in drivers.values() for t in d["times"] if t[6] and t[1]]
    start = min((t[6] - t[1] for t in times if t[0] == 1), default=None)
    if start is None:
        return
    end = max(t[6] for t in times)
    report["weather"] = [[round((stamp - start) / 60000), *values]
                         for stamp, *values in feeds.get("weather", []) if start <= stamp <= end]
    if "pit" in feeds:
        report["moves"] = dict(Counter(
            drivers[a]["code"] for stamp, a, b in feeds.get("overtakes", [])
            if a in drivers and b in drivers and a != b and start <= stamp <= end
            and not any(left <= stamp <= right for left, right in windows[a] + windows[b])
        ))


def refresh_events(report, session, saved, request):
    """Retry late data without discarding an earlier usable feed during an outage."""
    feeds = {}
    changed = False
    now = int(time.time())
    for kind in FEEDS:
        previous = saved.get(kind)
        rows = []
        if previous:
            try:
                rows = samples(previous, session, kind)
            except ERRORS:
                saved.pop(kind, None)
                changed = True
        # Recheck the first snapshot for post-race rulings and delayed stop durations.
        first = saved.get(kind + "_first", 0)
        last = saved.get(kind + "_checked", 0)
        pending_stops = kind == "pit" and not any(r[3] for r in rows)
        if not rows or (now - first < 48 * 3600 and now - last >= 4 * 3600) or (
                pending_stops and now - last >= 86400):
            try:
                raw = request(f"{kind}?session_key={session}")
                fresh = samples(raw, session, kind)
                if fresh and len(fresh) >= len(rows):
                    if kind == "pit" and sum(bool(r[3]) for r in fresh) < sum(bool(r[3]) for r in rows):
                        raise ValueError("Lost stationary readings")
                    saved[kind + "_checked"] = now
                    saved[kind] = raw
                    saved.setdefault(kind + "_first", now)
                    changed = True
                    rows = fresh
            except ERRORS as exc:
                print(f"Session {session} {kind} pending: {exc}")
        if rows:
            feeds[kind] = rows
    if feeds:
        report["session"] = session
        apply_events(report, feeds)
    return changed
