// One opt-in checkpoint on this device. No account, telemetry samples or lap history.
window.LapResume = (() => {
  "use strict";
  const key = "ri-lap-resume-v1";
  const cameras = ["stationary", "orbit", "fly", "on", "chase", "above", "trackside", "grandstand", "pitwall"];
  const layers = ["mini", "asphalt", "sector", "brake", "speed"];

  function valid(lap) {
    return lap && Number.isInteger(lap.venue) && lap.venue >= 0 && lap.venue < 28 &&
      typeof lap.name === "string" && lap.name.length > 0 && lap.name.length <= 80 &&
      typeof lap.driver === "string" && /^[A-Z]{3}$/.test(lap.driver) &&
      Number.isInteger(lap.year) && lap.year >= 2021 && lap.year <= 2100 &&
      Number.isInteger(lap.lap) && lap.lap > 0 && lap.lap <= 200 &&
      Number.isFinite(lap.at) && lap.at >= 0 && lap.at <= 3600 &&
      cameras.includes(lap.camera) && layers.includes(lap.layer) &&
      typeof lap.custom === "boolean" && typeof lap.full === "boolean" &&
      (lap.session === null ? !lap.custom : Number.isSafeInteger(lap.session) && lap.session > 0) &&
      typeof lap.night === "boolean" && typeof lap.season === "string" && /^(?:20\d\d)?$/.test(lap.season);
  }

  function state() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value?.enabled === true ? value : null;
    } catch { return null; }
  }
  const enabled = () => !!state();
  function read() {
    const lap = state()?.lap;
    return valid(lap) ? lap : null;
  }
  function write(lap) {
    try {
      localStorage.setItem(key, JSON.stringify({enabled:true, lap}));
      return true;
    } catch { return false; }
  }
  function enable(on) {
    if (on) return enabled() || write(null);
    try { localStorage.removeItem(key); return true; } catch { return false; }
  }
  function href(lap) {
    if (!valid(lap)) return null;
    const q = new URLSearchParams({
      view:"map", venue:lap.venue, camera:lap.camera, layer:lap.layer, resume:1
    });
    if (lap.session) q.set("session", lap.session);
    if (lap.season) q.set("season", lap.season);
    if (lap.night) q.set("night", "1");
    return "studio.html?" + q + "#tour";
  }
  return {key, enabled, enable, read, href,
    save: lap => !!valid(lap) && enabled() && write(lap),
    clear: () => !enabled() || write(null)
  };
})();
