// DS-02. A binary classification task per entry. All form features stop before the GP.
const sum = (a) => a.reduce((s, n) => s + n, 0);
const mean = (a) => sum(a) / a.length;
export const dot = (a, b) => sum(a.map((v, i) => v * b[i]));
const logistic = (x) => 1 / (1 + Math.exp(-x));
export function samples(events) {
  let prior = null;
  const cars = new Map(),
    teams = new Map(),
    rows = [];
  for (const event of events) {
    if (prior && prior >= event.date) throw Error("Unordered race dates");
    // Read whole field before updating any history. Order of finish never enters x.
    const batch = event.results.map(([driver, team, pos]) => {
      const d = cars.get(driver) || [],
        c = teams.get(team) || [];
      const podiums = (a) => a.filter((p) => p <= 3).length;
      // Weak prior of 0.15 per entry. Unclassified finishes have zero point-finishing form.
      const x = [
        (podiums(d) + 0.3) / (d.length + 2),
        (podiums(c) + 0.3) / (c.length + 2),
        (d.filter((p) => p <= 10).length + 1) / (d.length + 2),
      ];
      return {
        date: event.date,
        asOf: prior,
        year: event.year,
        round: event.round,
        driver,
        team,
        x,
        y: +(Number.isInteger(pos) && pos <= 3),
        history: d.length,
        teamHistory: c.length,
      };
    });
    rows.push(...batch.sort((a, b) => (a.driver < b.driver ? -1 : 1)));
    for (const [driver, team, pos] of event.results) {
      const result = Number.isInteger(pos) ? pos : 99;
      cars.set(driver, [...(cars.get(driver) || []), result].slice(-5));
      teams.set(team, [...(teams.get(team) || []), result].slice(-10));
    }
    prior = event.date;
  }
  return rows;
}
export function predict(model, x) {
  if (x.length !== 3 || !x.every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
    throw Error("Invalid feature");
  const effects = x.map(
    (v, j) => ((v - model.avg[j]) / model.sd[j]) * model.beta[j + 1],
  );
  return { p: logistic(model.beta[0] + sum(effects)), effects };
}
export function train(rows) {
  const data = rows.filter((r) => r.year < 2025);
  if (!data.length || data.some((r) => r.date >= "2025" || r.asOf >= r.date))
    throw Error("Invalid feature cutoff");
  const avg = [0, 1, 2].map((j) => mean(data.map((r) => r.x[j])));
  const sd = avg.map(
    (v, j) => Math.sqrt(mean(data.map((r) => (r.x[j] - v) ** 2))) || 1,
  );
  const base = mean(data.map((r) => r.y));
  const beta = [0, 0, 0, 0],
    n = data.length;
  const matrix = data.map((r) => [
    1,
    ...r.x.map((v, j) => (v - avg[j]) / sd[j]),
  ]);
  for (let iter = 0; iter < 450; iter++) {
    const gradient = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const x = matrix[i],
        diff =
          logistic(beta[0] + x[1] * beta[1] + x[2] * beta[2] + x[3] * beta[3]) -
          data[i].y;
      for (let k = 0; k < 4; k++) gradient[k] += x[k] * diff;
    }
    for (let j = 0; j < 4; j++)
      beta[j] -= 0.2 * (gradient[j] / n + (j ? 0.01 * beta[j] : 0));
  }
  return {
    avg,
    sd,
    base,
    beta,
    n,
    through: data.at(-1).date,
    iterations: 450,
    l2: 0.01,
    step: 0.2,
  };
}
export function interval(k, n) {
  if (!n) return [null, null];
  const z = 1.96,
    p = k / n,
    a = p + (z * z) / (2 * n),
    b = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)),
    d = 1 + (z * z) / n;
  return [Math.max(0, (a - b) / d), Math.min(1, (a + b) / d)];
}
export function evaluate(rows, model, year) {
  if (![2025, 2026].includes(year)) throw Error("Use a held-out year.");
  const results = rows
    .filter((r) => r.year === year)
    .map((r) => ({ ...r, ...predict(model, r.x) }));
  if (!results.length) throw Error("No test observations");
  const bins = Array.from({ length: 5 }, (_, i) => {
    const group = results.filter((r) => Math.min(4, Math.floor(r.p * 5)) === i),
      n = group.length,
      k = sum(group.map((r) => r.y));
    return {
      n,
      k,
      forecast: n ? mean(group.map((r) => r.p)) : null,
      observed: n ? k / n : null,
      bounds: interval(k, n),
    };
  });
  const brier = mean(results.map((r) => (r.p - r.y) ** 2)),
    baseline = mean(results.map((r) => (model.base - r.y) ** 2)),
    logLoss = mean(
      results.map((r) => -Math.log(Math.max(1e-14, r.y ? r.p : 1 - r.p))),
    );
  return { results, bins, brier, baseline, logLoss, n: results.length };
}
