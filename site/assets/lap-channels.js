// Share one recorded sample between the on-track display and the lap panel.
(function (root) {
  "use strict";

  function modeOf({speed, throttle, brake}) {
    if (speed === 0) return "Stopped";
    if (brake === "On" && throttle === 100) return "Mixed input";
    if (brake === "On") return "Braking";
    if (throttle > 0) return "On power";
    if (throttle === 0 && speed > 0 && brake === "Off") return "Coasting";
    return "—";
  }

  function at(samples, seconds, index, year, loads) {
    // Time uses seconds here. A driver change can leave just three sector
    // times, with no car data. Never infer pedal positions from road speed.
    const row = samples[index], next = samples[index + 1];
    const age = seconds - row?.t;
    const exact = Math.abs(age) < 1e-8;
    const covered = age > 0 && next && seconds < next.t && next.t - row.t <= 1 + 1e-8;
    const sample = (exact || covered) ? row.reading ?? null : null;
    const values = root.RaceInstruments.reading(sample, year);
    const g = !sample ? null : loads ? loads.at(seconds) : root.RaceInstruments.longitudinalG(samples, index);
    // A held speed followed by a large catch-up step can mimic a severe
    // deceleration (Madrid, 279 to 176 km/h in 240 ms). Exclude double-digit
    // estimates from the gauge without editing the recorded speed or pedals.
    return {sample, mode: modeOf(values), values, g: Math.abs(g) >= 10 ? null : g};
  }

  function interpolate(xs, ys, value) {
    if (value <= xs[0]) return ys[0];
    let lo = 0, hi = xs.length - 1;
    if (value >= xs[hi]) return ys[hi];
    while (hi - lo > 1) {
      const mid = (hi + lo) >>> 1;
      if (xs[mid] <= value) lo = mid;
      else hi = mid;
    }
    const fraction = (value - xs[lo]) / (xs[hi] - xs[lo]);
    return ys[lo] + (ys[hi] - ys[lo]) * fraction;
  }

  // The first and last sensor samples need not coincide with the line.
  // Anchor the visual path to all four timing lines, without adding any
  // sensor readings. Each sector spans 10,000 units on the elevation chart.
  function timeline(trace, splits) {
    const ms = [0], distance = [0];
    let start = 0, cursor = 0;
    for (let sector = 0; sector < 3; sector++) {
      const end = start + splits[sector] * 1000;
      const finish = (sector + 1) * 10000;
      while (cursor < trace.length && trace[cursor][0] < end - 1e-5) {
        const row = trace[cursor++];
        // Near a split, two rounded positions only a few milliseconds apart
        // can make the car appear to brake at the line. Give the timing gate
        // one camera smoothing step on either side, leaving sensor times alone.
        if (row[0] <= start + 55 || row[0] >= end - 55) continue;
        // Discard duplicate time or distance points so seeking is reversible.
        if (row[0] <= ms[ms.length - 1] + 1e-5 ||
            !(row[5] > distance[distance.length - 1] && row[5] < finish)) continue;
        ms.push(row[0]);
        distance.push(row[5]);
      }
      ms.push(end);
      distance.push(finish);
      start = end;
    }
    return {
      positionAt: timeMS => interpolate(ms, distance, timeMS) / 30000,
      timeAt: x => interpolate(distance, ms, x) / 1000,
    };
  }

  root.LapChannels = {at, timeline};
})(globalThis);
