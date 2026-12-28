"""Offline OBS-02 teaching artifact. No network, pickle loading or Pages runtime dependencies."""

from hashlib import sha256
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

SEED = 2046
NAMES = ["Unchanged", "Spike", "Drift", "Stuck speed", "Missing samples", "Reversed clock", "Channel conflict", "Mixed"]
# Starts refer only to the held-out window. Durations count scheduled samples.
EVENTS = [(6, 2), (19, 13), (41, 10), (61, 5), (77, 3), (91, 8)]
TRAIN_END = pd.Timestamp("2025-04-06T05:40:49Z")
TEST_START = pd.Timestamp("2025-04-06T05:41:04Z")


def frames(data):
    df = pd.DataFrame(data, columns=["utc", "speed", "rpm", "brake", "gear", "throttle", "drs"])
    df["utc"] = pd.to_datetime(df.utc, utc=True)
    df["sec"] = (df.utc - TEST_START).dt.total_seconds()
    if df.isna().any().any() or not df.utc.is_monotonic_increasing or not df.utc.is_unique:
        raise ValueError("Missing or unordered source")
    return df


def signals(df):
    # Windows end before the current sample. All feature scales are fixed teaching constants.
    t = df.sec.diff().fillna(.24)
    speed = df.speed
    clean = speed.ffill()
    delta = clean.diff().fillna(0)
    accel = delta.abs() / (3.6 * t.clip(lower=.12))
    past = accel.shift().rolling(12, min_periods=3)
    med = past.median().fillna(0)
    mad = past.apply(lambda x: np.median(np.abs(x - np.median(x))), raw=True).fillna(0)
    flat = delta.eq(0).groupby(delta.ne(0).cumsum()).cumsum()
    features = pd.DataFrame({
        "Speed change": accel / 42,
        "Rolling deviation": (accel - med).abs() / (5 * (1.4826 * mad + 2)),
        "Speed range": clean / 370,
        "Flat signal": flat / 4,
        "Drive conflict": (df.throttle.gt(85) & (delta < -5)).astype(int),
        "RPM per speed": df.rpm / (clean.clip(lower=15) * 170),
        "Packet time": (.24 - t).abs() / .65,
    })
    # Missing packets and timestamp order are explicit guardrails on the rule baseline.
    rules = features.max(axis=1).clip(upper=1)
    rules[speed.isna() | (t <= 0)] = 1
    reasons = features.idxmax(axis=1)
    reasons[speed.isna()] = "No speed value"
    reasons[t <= 0] = "Clock out of order"
    return features, rules, reasons


def inject(raw, mode):
    held = raw.copy(deep=True)
    tags = np.zeros(len(held), dtype=int)
    start = int(held.index[held.utc >= TEST_START][0])
    if len(held) < start + 101:
        raise ValueError("Short held-out interval")
    for fault, (i, length) in enumerate(EVENTS, start=1):
        if mode not in (fault, 7):
            continue
        left = i + start
        s = slice(left, left + length - 1)
        tags[left:left + length] = fault
        if fault == 1:
            held.loc[s, "speed"] += 290
        elif fault == 2:
            held.loc[s, "speed"] += np.arange(1, length + 1) * 7
        elif fault == 3:
            held.loc[s, "speed"] = held.loc[left - 1, "speed"]
        elif fault == 4:
            held.loc[s, "speed"] = np.nan
        elif fault == 5:
            held.loc[s, "sec"] = held.loc[left - 1, "sec"] - np.arange(1, length + 1) * .24
        elif fault == 6:
            held.loc[s, "throttle"] = 100
            held.loc[s, "speed"] = int(held.loc[left - 1, "speed"]) - np.arange(1, length + 1) * 8
    return held, tags


def build_scores(source):
    raw = json.loads(source)
    drivers = [frames(raw[n]["car_data"]) for n in ("1", "4")]
    train, calibration = [], []
    for df in drivers:
        features, _, _ = signals(df)
        # Skip warm-up and source intervals next to a >1s gap. No injected rows.
        ok = (df.index >= 12) & (df.sec.diff() <= 1)
        train.append(features[ok & (df.utc < TRAIN_END)])
        calibration.append(features[ok & (df.utc >= TRAIN_END) & (df.utc < TEST_START)])
    fit, cal = pd.concat(train), pd.concat(calibration)
    model = IsolationForest(n_estimators=160, max_samples=128, random_state=SEED, n_jobs=1).fit(fit)
    reference = np.sort(-model.score_samples(cal))
    nor = drivers[-1]
    hold = nor.utc >= TEST_START
    first = nor.sec[hold].iloc[0]
    result = dict(source=sha256(source).hexdigest(), seed=SEED, fit=len(fit), calibration=len(cal),
                  train_before=TRAIN_END.isoformat(), test_from=TEST_START.isoformat(), names=NAMES,
                  columns=["elapsed_s", "injection", "rule_pct", "forest_percentile", "evidence", "archive_gap"],
                  scenarios=[])
    for mode in range(len(NAMES)):
        copy, labels = inject(nor, mode)
        features, rule, reasons = signals(copy)
        score = -model.score_samples(features[hold])
        ranks = 100 * np.searchsorted(reference, score, side="right") / len(reference)
        rows = []
        for j, i in enumerate(nor.index[hold]):
            rows.append([round(nor.sec[i] - first, 3), int(labels[i]), round(100 * float(rule[i]), 3),
                         round(float(ranks[j]), 3), reasons[i], int(nor.sec.diff()[i] > 1)])
        result["scenarios"].append(rows)
    return result


if __name__ == "__main__":
    site = Path(__file__).resolve().parents[1] / "site"
    report = build_scores((site / "assets/suzuka-10006-24.json").read_bytes())
    (site / "labs/scores.json").write_text(json.dumps(report, separators=(",", ":")) + "\n", encoding="utf-8")
    print({k: report[k] for k in ("source", "fit", "calibration", "test_from")})
