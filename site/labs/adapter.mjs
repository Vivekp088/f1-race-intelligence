// Adapter receives the versioned model from the host.

export function trace(raw, car, instruments, year, prepare) {
  const samples = raw[car.number].car_data.map(
    ([stamp, speed, rpm, brake, n_gear, throttle]) => {
      const r = instruments.reading(
        { speed, rpm, brake, n_gear, throttle },
        year,
      );
      if (r.speed === null)
        throw Error("Missing speed. Cannot align this lap.");
      return {
        v: r.speed / 3.6,
        t: (Date.parse(stamp) - car.start) / 1000,
        gear: r.gear,
        throttle: r.throttle,
        brake: r.brake === "—" ? null : r.brake === "On",
      };
    },
  );
  return prepare(
    samples,
    car.splits.map((x) => x / 1000),
  );
}

export async function fingerprint(input) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return Array.from(new Uint8Array(digest), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
