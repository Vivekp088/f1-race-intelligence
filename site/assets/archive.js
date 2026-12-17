// F1DB v2026.23.0 (CC BY 4.0), keyed by OpenF1 completed Race session, never by country alone.
(() => {
  const base = new URL(".", document.currentScript.src),
    cache = new Map();
  const races = window.raceCatalogue;
  const sprintMeetings = new Set([9070, 9118, 9141, 9221, 9213, 9205, 9673, 9507, 9550, 9617, 9636, 9655, 9998, 10033, 9939, 9888, 9869, 9850, 11245, 11280, 11291, 11326, 11353, 11388]);
  for(const race of races){
    if(race.key===9)race.city="Austin, Texas";
    race.sprint=sprintMeetings.has(race.id)
  }
  const label = (r) => r.year + " · " + r.city;
  const id = (r) => [r.year, r.country, r.meeting].join("|");
  function link(r, codes = [], hash = "compare-heading", lap = 1) {
    const q = new URLSearchParams({
      race: id(r),
      drivers: codes.join(","),
      lap,
      open: 1,
    });
    return new URL("../app/?" + q + "#" + hash, base).href;
  }
  function bind(year, pick, update, initial = races.at(-1)) {
    const load = () => {
      pick.replaceChildren();
      for (const r of races.filter((v) => v.year === +year.value))
        pick.add(
          new Option(
            "R" + String(r.round).padStart(2, "0") + " · " + r.city + (r.sprint ? " · Sprint" : ""),
            r.id,
          ),
        );
    };
    for (const y of new Set(races.map((r) => r.year).reverse()))
      year.add(new Option(y, y));
    year.value = initial.year;
    load();
    pick.value = initial.id;
    const notify = () => update(races.find((r) => r.id === +pick.value));
    year.onchange = () => {
      load();
      notify();
    };
    pick.onchange = notify;
    notify();
  }
  async function snapshot(r) {
    if (!r || !window.lapFiles?.[r.id] || !window.DecompressionStream)
      return null;
    const url = new URL(window.lapFiles[r.id], base);
    if (!cache.has(url.href)) {
      cache.set(
        url.href,
        (async () => {
          const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
          if (!res.ok) throw Error("Snapshot unavailable");
          const bytes = Uint8Array.from(atob(await res.text()), (c) =>
            c.charCodeAt(0),
          );
          const stream = new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("gzip"));
          return new Response(stream).json();
        })(),
      );
    }
    try {
      const row = (await cache.get(url.href))[r.id];
      if (!row) return null;
      return {
        laps: row[0].map(
          ([
            driver_number,
            lap_number,
            ms,
            s1,
            s2,
            s3,
            st_speed,
            is_pit_out_lap,
            start,
          ]) => ({
            driver_number,
            lap_number,
            lap_duration: ms ? ms / 1000 : null,
            duration_sector_1: s1 ? s1 / 1000 : null,
            duration_sector_2: s2 ? s2 / 1000 : null,
            duration_sector_3: s3 ? s3 / 1000 : null,
            st_speed,
            is_pit_out_lap: !!is_pit_out_lap,
            date_start: start ? new Date(start).toISOString() : null,
            session_key: r.id,
          }),
        ),
        stints: row[1].map(
          ([
            driver_number,
            stint_number,
            lap_start,
            lap_end,
            compound,
            tyre_age_at_start,
          ]) => ({
            driver_number,
            stint_number,
            lap_start,
            lap_end,
            compound,
            tyre_age_at_start,
            session_key: r.id,
          }),
        ),
      };
    } catch {
      cache.delete(url.href);
      return null;
    }
  }
  function drivers(r) {
    return r.drivers.map(([name_acronym, driver_number]) => ({
      name_acronym,
      driver_number,
      full_name: window.driverNames[name_acronym],
    }));
  }
  function find(endpoint, params) {
    const r = races.find((r) =>
      params.session_key
        ? r.id === +params.session_key
        : params.meeting_key
          ? r.meeting === +params.meeting_key
          : r.year === +params.year && r.country === params.country_name,
    );
    if (!r) return null;
    if (
      endpoint === "sessions" &&
      !params.meeting_key &&
      races.filter((x) => x.year === r.year && x.country === r.country).length >
        1
    )
      return null;
    return r;
  }
  async function saved(endpoint, params) {
    const r = find(endpoint, params);
    if (!r) return null;
    if (endpoint === "sessions")
      return [
        {
          session_key: r.id,
          meeting_key: r.meeting,
          session_name: "Race",
          date_start: r.start,
          date_end: r.end,
          year: r.year,
          country_name: r.country,
          location: r.city,
          circuit_short_name: r.city,
        },
      ];
    if (endpoint === "drivers") return drivers(r);
    if (["laps", "stints"].includes(endpoint)) {
      const rows = (await snapshot(r))?.[endpoint];
      return rows?.length ? rows : null;
    }
    return null;
  }
  window.Archive = { races, label, id, link, bind, snapshot, drivers, saved };
})();
