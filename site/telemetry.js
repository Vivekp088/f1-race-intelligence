let next = 0;
async function read(path, filters, range = "") {
  for (let attempt = 0; attempt < 2; attempt++) {
    await new Promise((r) => setTimeout(r, Math.max(0, next - Date.now())));
    next = Date.now() + 550;
    try {
      const res = await fetch(
        "https://api.openf1.org/v1/" +
          path +
          "?" +
          new URLSearchParams(filters) +
          range,
        { signal: AbortSignal.timeout(16000), credentials: "omit" },
      );
      if (res.status === 429) {
        next =
          Date.now() +
          Math.min(
            15000,
            Math.max(2500, +res.headers.get("Retry-After") * 1000 || 0),
          );
        if (attempt === 0) continue;
        throw Error("OpenF1 is rate limiting requests. Try again shortly.");
      }
      if (!res.ok) throw Error("OpenF1 HTTP " + res.status);
      const rows = await res.json();
      if (!Array.isArray(rows)) throw Error("Unexpected response");
      return rows;
    } catch (e) {
      if (attempt) throw e;
      next = Date.now() + 1200;
    }
  }
}
onmessage = async ({ data: { session_key, lap, cars, laps, stints, skipLocations } }) => {
  try {
    if (!laps?.length)
      laps = await read("laps", { session_key, lap_number: lap });
    const result = [],
      warnings = [];
    let saved;
    const snapshot = {11436: "yas-11436-24.json", 10006: "suzuka-10006-24.json"}[session_key];
    if (snapshot && lap === 24) {
      try {
        const response = await fetch("assets/" + snapshot, {
          signal: AbortSignal.timeout(5000),
        });
        if (response.ok) saved = await response.json();
      } catch {}
    }
    for (const [i, [code, driver_number]] of cars.entries()) {
      postMessage({
        progress: "Reading " + code + " · " + (i + 1) + " of " + cars.length,
      });
      try {
        const r = laps.find(
          (x) => +x.driver_number === driver_number && +x.lap_number === lap,
        );
        const start = Date.parse(r?.date_start),
          duration = Number(r?.lap_duration);
        if (!Number.isFinite(start) || !(duration > 30 && duration < 300))
          throw Error("no timed lap");
        const range =
          "&date>=" +
          new Date(start).toISOString() +
          "&date<=" +
          new Date(start + duration * 1000).toISOString();
        const cached = saved?.[driver_number];
        const series = async (name, valid) =>
          (cached
            ? name === "car_data"
              ? cached.car_data.map(
                  ([date, speed, rpm, brake, n_gear, throttle, drs]) => ({
                    date,
                    speed,
                    rpm,
                    brake,
                    n_gear,
                    throttle,
                    drs,
                  }),
                )
              : (cached.location || []).map(([date, x, y]) => ({ date, x, y }))
            : await read(name, { session_key, driver_number }, range)
          )
            .map((x) => ({ ...x, t: (Date.parse(x.date) - start) / 1000 }))
            .filter((x) => x.t >= 0 && x.t <= duration && valid(x))
            .sort((a, b) => a.t - b.t);
        const samples = await series(
          "car_data",
          (x) => Number.isFinite(x.speed) && x.speed >= 0 && x.speed <= 450,
        );
        if (samples.length < 2) throw Error("no speed trace");
        let locations = [];
        try {
          if (!skipLocations) locations = await series(
            "location",
            (x) =>
              Number.isFinite(x.x) &&
              Number.isFinite(x.y) &&
              (x.x !== 0 || x.y !== 0),
          );
        } catch {}
        result.push({ code, duration, samples, locations });
      } catch (e) {
        warnings.push(code + " · " + e.message);
      }
    }
    if (!result.length)
      throw Error(warnings.join(" / ") + ". Try another lap or reload.");
    if (!stints?.length)
      stints = await read("stints", { session_key }).catch(() => []);
    postMessage({ result, warnings, stints });
  } catch (e) {
    postMessage({ error: e.message || "Telemetry unavailable" });
  }
};
