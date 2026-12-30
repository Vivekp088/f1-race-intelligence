(() => {
  const preview = document.getElementById("pitPreview");
  const key = new URL(location.href).searchParams.get("lab");
  if (!preview || !key) return;
  const names = JSON.parse(preview.dataset.names);
  if (!Object.hasOwn(names, key)) return;
  const lines = {
    AERO:"We asked for less drag. The paperwork is still slowing us down.",
    DYN:"We’re finding the limit. So far, we’ve found the gravel.",
    TEL:"The data is in. Two engineers are still arguing about turn one.",
    OBS:"Radio check. If you can read this, at least one channel works.",
    DS:"The model is 100% confident it needs another run.",
    PWR:"We’re saving a little energy for the launch.",
    SIM:"Plan A was to be ready. We’re on Plan B.",
    STR:"One more layer of carbon. Then we’ll call it a wrap.",
    THM:"The brakes are hot. This experiment needs a cool-down lap."
  };
  document.getElementById("launchTitle").textContent=names[key];
  document.getElementById("radioLine").textContent=lines[key.split("-")[0]];
  document.title=names[key]+" · Coming soon · F1 Race Intelligence";
})();
