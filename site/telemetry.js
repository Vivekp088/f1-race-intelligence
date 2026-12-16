let next = 0;
async function read(path, filters, range = "") {
  await new Promise((r) => setTimeout(r, Math.max(0, next - Date.now())));
  next = Date.now() + 450;
  const res = await fetch(
    "https://api.openf1.org/v1/" +
      path +
      "?" +
      new URLSearchParams(filters) +
      range,
    { credentials: "omit", signal: AbortSignal.timeout(18000) },
  );
  if (!res.ok)
    throw Error("OpenF1 returned " + res.status + ". Try again later.");
  return res.json();
}
onmessage = async ({ data: { race, lap, cars } }) => {
  try {
    const session = (
      await read("sessions", {
        year: 2025,
        country_name: race,
        session_name: "Race",
      })
    ).find(
      (x) => x.session_name === "Race" && Date.parse(x.date_end) < Date.now(),
    );
    if (!session) throw Error("No completed race available.");
    const session_key = session.session_key,
      laps = await read("laps", { session_key, lap_number: lap }),
      result = [];
    for (const [code, driver_number] of cars) {
      const r = laps.find(
          (x) => +x.driver_number === driver_number && +x.lap_number === lap,
        ),
        start = Date.parse(r?.date_start),
        duration = Number(r?.lap_duration);
      if (!Number.isFinite(start) || !(duration > 30 && duration < 300))
        throw Error(
          "No usable lap for " + code + ". Change the lap or driver.",
        );
      const range =
        "&date>=" +
        new Date(start).toISOString() +
        "&date<=" +
        new Date(start + duration * 1000).toISOString();
      const series = async (name, valid) =>
        (await read(name, { session_key, driver_number }, range))
          .map((x) => ({ ...x, t: (Date.parse(x.date) - start) / 1000 }))
          .filter((x) => x.t >= 0 && x.t <= duration && valid(x))
          .sort((a, b) => a.t - b.t);
      const samples = await series(
        "car_data",
        (x) => Number.isFinite(x.speed) && x.speed >= 0 && x.speed <= 450,
      );
      if (samples.length < 2) throw Error("No speed trace for " + code);
      let locations = [];
      try {
        locations = await series(
          "location",
          (x) =>
            Number.isFinite(x.x) &&
            Number.isFinite(x.y) &&
            (x.x !== 0 || x.y !== 0),
        );
      } catch {}
      result.push({ code, duration, samples, locations });
    }
    postMessage({ result });
  } catch (e) {
    postMessage({ error: e.message || "Telemetry unavailable" });
  }
};
