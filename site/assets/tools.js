// Shared view names and display units. Telemetry and timing calculations stay in SI.
(() => {
  "use strict";
  window.StudioViews = {
    director: "Race director",
    map: "Circuit 3D",
    heat: "Lap heatmap",
    strategy: "Strategy",
    dna: "Driver DNA",
    title: "Championship",
    globe: "World tour",
    detective: "Race detective",
    passport: "My passport",
  };

  const field = document.getElementById("units");
  const storage = "ri-display-units";
  try { if (localStorage.getItem(storage) === "us") field.value = "us"; } catch {}
  const explicit = new URLSearchParams(location.search).get("units");
  if (explicit==="metric" || explicit==="us") field.value=explicit;
  const us = () => field.value === "us";
  const units = window.RaceUnits = {
    speed: v => us() ? v / 1.609344 : v,
    speedLabel: () => us() ? "mph" : "km/h",
    length: (v, places=0) => units.speed(v).toLocaleString("en-US", {minimumFractionDigits:places,maximumFractionDigits:places}) + (us() ? " mi" : " km"),
    temperature: v => v == null || v === "" || !Number.isFinite(+v) ? "—" : (us() ? (+v*1.8+32).toFixed(1)+"°F" : (+v).toFixed(1)+"°C"),
  };
  field.addEventListener("change", () => {
    try { localStorage.setItem(storage,field.value); } catch {}
    window.dispatchEvent(new Event("unitschange"));
  });
})();
