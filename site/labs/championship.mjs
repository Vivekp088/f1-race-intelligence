// F1DB-derived results. See scripts/lab_catalog.py for the column order.
export const scales = [
  [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  [10, 8, 6, 5, 4, 3, 2, 1],
  [10, 6, 4, 3, 2, 1],
  [1],
];
const sprintScale = [8, 7, 6, 5, 4, 3, 2, 1];
const award = (pos, scale) =>
  Number.isInteger(pos) && pos > 0 ? (scale[pos - 1] ?? 0) : 0;
export const bonus = (pos, fast) =>
  Number.isInteger(pos) && pos >= 1 && pos <= 10 && fast === 1 ? 1 : 0;
function countback(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i];
  return 0;
}
export function rank(a, b, year) {
  return (
    b.score - a.score ||
    countback(a.places, b.places) ||
    (year >= 2026 ? countback(a.qual, b.qual) : 0)
  );
}
export function standings(events, { year, round, scale, sprints, fast }) {
  const rounds = events.filter((e) => e.year === year && e.round <= round);
  if (rounds.length !== round || !round || !scales[scale])
    throw Error("Missing season or scoring scale");
  const scores = new Map(),
    held = [];
  const make = (code) => {
    if (!scores.has(code))
      scores.set(code, {
        code,
        score: 0,
        places: Array(24).fill(0),
        qual: Array(24).fill(0),
        gps: 0,
        bonus: 0,
        sprint: 0,
        actual: 0,
      });
    return scores.get(code);
  };
  for (const event of rounds) {
    // Freeze the entire affected session if standard awards cannot reproduce the record.
    const lock = event.results.some(
      ([, , pos, pts, fl]) =>
        pts !== award(pos, scales[0]) + (year <= 2024 ? bonus(pos, fl) : 0),
    );
    const sprintLock = event.sprint.some(
      ([, pos, pts]) => pts !== award(pos, sprintScale),
    );
    if (lock) held.push("R" + event.round + " GP");
    if (sprintLock) held.push("R" + event.round + " Sprint");
    for (const [code, , pos, pts, fl, , q] of event.results) {
      const row = make(code);
      if (Number.isInteger(pos)) row.places[pos - 1]++;
      if (Number.isInteger(q)) row.qual[q - 1]++;
      row.actual += pts;
      row.gps += lock ? pts : award(pos, scales[scale]);
      if (!lock && (fast === 2 || (fast === 0 && year <= 2024)))
        row.bonus += bonus(pos, fl);
    }
    for (const [code, pos, pts] of event.sprint) {
      const row = make(code);
      row.actual += pts;
      if (sprints) row.sprint += sprintLock ? pts : award(pos, sprintScale);
    }
  }
  const totals = rounds.at(-1).totals,
    drivers = Object.keys(totals);
  for (const row of scores.values())
    if (row.actual !== (totals[row.code] ?? 0))
      throw Error("Standings contain an unresolved adjustment");
  const table = drivers
    .map((code, i) => {
      const row = make(code);
      if (row.actual !== totals[code]) throw Error("Missing awarded points");
      return {
        ...row,
        score: row.gps + row.bonus + row.sprint,
        actualRank: i + 1,
      };
    })
    .sort((a, b) => rank(a, b, year));
  table.forEach((r, i) => {
    const tied = i > 0 && rank(r, table[i - 1], year) === 0;
    r.rank = tied ? table[i - 1].rank : i + 1;
    r.shared = tied || !!(table[i + 1] && rank(r, table[i + 1], year) === 0);
  });
  return { table, held, round: rounds.at(-1) };
}
export function query(events, { year, kind, venue, team, metric, minimum }) {
  if (
    events.length > 100 ||
    !Number.isInteger(minimum) ||
    minimum < 1 ||
    minimum > 24 ||
    ![0, 1, 2, 3].includes(metric) ||
    ![0, 1].includes(kind)
  )
    throw Error("Choose a bounded query");
  const groups = new Map();
  for (const event of events) {
    if ((year && event.year !== year) || (venue && venue !== event.venue))
      continue;
    if (event.results.length > 24) throw Error("Unexpected field size");
    for (const [code, constructor, pos, pts, , , q] of event.results) {
      if (team && team !== constructor) continue;
      const key = kind ? constructor : code;
      if (!groups.has(key))
        groups.set(key, {
          key,
          n: 0,
          points: 0,
          wins: 0,
          podiums: 0,
          poles: 0,
        });
      const g = groups.get(key);
      g.n++;
      g.points += pts;
      g.wins += +(pos === 1);
      g.podiums += +(Number.isInteger(pos) && pos <= 3);
      g.poles += +(q === 1);
    }
  }
  return [...groups.values()]
    .filter((r) => r.n >= minimum)
    .map((r) => ({
      ...r,
      value: [r.points, r.wins, (100 * r.podiums) / r.n, r.poles][metric],
    }))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key, "en"));
}
