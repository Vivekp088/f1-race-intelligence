// This is the first deferred Studio script. On a direct globe link, overlap
// the large 3D imports with the rest of Studio and reuse the very same canvas.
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
  window.circuitEntry = {i,canvas,context};
  // Studio still handles retries, offline mode and a lost context.
  Promise.all([
    import("./three.module.min.js"), import("./three.core.min.js"),
    import("./layouts.js"), import("./reference.js"),
    import("./geometry/kit.js").then(kit=>kit.prepareWidths(i))
  ]).catch(()=>{});
})();
