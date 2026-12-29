// DS-03 and DS-04. Millisecond UTC clock, no interpolation across unavailable readings.
const finite = Number.isFinite;
export function weather(samples) {
  return samples.map(
    ([
      lap,
      start,
      ms,
      tire,
      age,
      fresh,
      pos,
      flag,
      offset,
      air,
      track,
      wind,
      direction,
      rain,
    ]) => {
      const end = finite(ms) && ms > 0 && finite(start) ? start + ms : null;
      const at = finite(offset) && finite(start) ? start + offset : null;
      const valid = end !== null && at !== null && at >= start && at < end;
      const number = (x) => (valid && finite(x) ? x : null);
      const usable = valid && typeof rain === "boolean";
      return {
        lap,
        start,
        ms,
        seconds: finite(ms) ? ms / 1000 : null,
        tire,
        age,
        fresh,
        pos,
        flag,
        at,
        valid,
        air: number(air),
        track: number(track),
        wind: number(wind),
        direction: number(direction),
        rain: usable ? rain : null,
      };
    },
  );
}
export function median(values) {
  if (!values.length || values.some((v) => !finite(v))) return null;
  const a = values.toSorted
    ? values.toSorted((a, b) => a - b)
    : [...values].sort((a, b) => a - b);
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
}
function mad(values) {
  const c = median(values);
  return median(values.map((v) => Math.abs(v - c)));
}
// Sensitivity interval for matched pairs. Autocorrelation between laps is not modeled.
export function band(values) {
  if (values.length < 6) return [null, null];
  let state = 1848;
  const draws = Array.from({ length: 1000 }, () =>
    median(
      values.map(() => {
        state = (1664525 * state + 1013904223) >>> 0;
        return values[Math.floor((state / 4294967296) * values.length)];
      }),
    ),
  ).sort((a, b) => a - b);
  return [draws[24], draws[974]];
}
export function comparison(event, race, { pair, ageGap, window, flip }) {
  const [one, two] = flip
    ? [...event.pairs[pair]].reverse()
    : event.pairs[pair];
  const qa = race.results.find((r) => r[0] === one),
    qb = race.results.find((r) => r[0] === two);
  if (
    !qa ||
    !qb ||
    qa[1] !== qb[1] ||
    event.round !== race.round ||
    race.year !== 2025
  )
    throw Error("Team or event mismatch");
  const a = weather(event.drivers[one].samples),
    b = weather(event.drivers[two].samples);
  const lookup = new Map(b.map((r) => [r.lap, r]));
  const first = (laps, q) =>
    finite(q[5]) && laps[0]?.lap === 1 && finite(laps[0]?.pos)
      ? q[5] - laps[0].pos
      : null;
  const start = [first(a, qa), first(b, qb)];
  let qual = null;
  if (qa[6] && qb[6])
    for (let j = 9; j >= 7; j--)
      if (finite(qa[j]) && finite(qb[j])) {
        qual = { segment: "Q" + (j - 6), delta: (qa[j] - qb[j]) / 1000 };
        break;
      }
  const pairs = [],
    excluded = { missing: 0, timing: 0, conditions: 0, tires: 0 };
  const last = Math.max(a.at(-1).lap, b.at(-1).lap);
  const before = new Map(a.map((r) => [r.lap, r]));
  for (let lap = 2; lap <= Math.min(window, last); lap++) {
    const r = before.get(lap),
      s = lookup.get(lap);
    if (
      !r ||
      !s ||
      ![r.ms, s.ms, r.age, s.age].every(finite) ||
      !r.tire ||
      !s.tire ||
      ![r.fresh, s.fresh].every((x) => typeof x === "boolean")
    )
      excluded.missing++;
    else if (r.flag || s.flag) excluded.timing++;
    else if (
      r.rain === null ||
      r.rain !== s.rain ||
      ![r.track, s.track].every(finite) ||
      Math.abs(r.track - s.track) > 1
    )
      excluded.conditions++;
    else if (
      r.tire !== s.tire ||
      Math.abs(r.age - s.age) > ageGap ||
      r.fresh !== s.fresh
    )
      excluded.tires++;
    else pairs.push({ lap, delta: (r.ms - s.ms) / 1000, a: r, b: s });
  }
  const delta = pairs.map((r) => r.delta);
  return {
    one,
    two,
    team: qa[1],
    pairs,
    excluded,
    start,
    qual,
    n: pairs.length,
    pace: median(delta),
    bounds: band(delta),
    mad: [
      mad(pairs.map((r) => r.a.seconds)),
      mad(pairs.map((r) => r.b.seconds)),
    ],
  };
}
