// On a direct globe link, start the selected circuit while the browser
// parses Studio. Reuse this context and every response in the player.
(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const value = params.get("venue");
  if (location.hash !== "#tour" || params.get("view") !== "map" ||
      params.get("camera") !== "fly" || !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(value)) return;
  const i = Number(value);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias:false, alpha:true, powerPreference:"high-performance" });
  if (!context) return;
  const requests = new Map();
  window.circuitEntry = {i, canvas, context, requests};
  for (const url of [
    "data/calendar_2027.json", "assets/circuit-teams.json",
    "assets/ride-" + i + ".json", "assets/scenery-" + Math.floor(i / 4) + ".b64"
  ]) {
    const pending = fetch(url);
    requests.set(url, pending);
    // A failed early request may be retried by the normal data loader.
    pending.catch(() => requests.delete(url));
  }
  // Studio still handles retries, offline mode and a lost context.
  Promise.all([
    import("./three.module.min.js"), import("./three.core.min.js"),
    import("./layouts.js"), import("./reference.js"),
    import("./geometry/kit.js").then(kit=>kit.prepareWidths(i))
  ]).catch(()=>{});
})();
