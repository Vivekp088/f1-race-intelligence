(() => {
  const start = document.querySelector("#start-game");
  const box = document.querySelector("#brake-game");
  if (!start || !box) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const button = el => el.querySelector("button");
  const status = (el, value) => { el.querySelector("[role=status]").textContent = value; };
  const best = (el, value) => { el.querySelector(".game-best b").textContent = value; };
  const bulbs = [...start.querySelectorAll(".gantry i")];
  const gantry = start.querySelector(".start-scene strong");
  const road = box.querySelector(".pit-road");
  const distance = box.querySelector(".pit-readout strong");
  const speed = box.querySelector(".pit-readout span");
  let startState = "idle", boxState = "idle";
  let delay, launchTime, begin, brakeTime, frame;
  let reactionBest = Infinity, brakeBest = Infinity;

  function light(n) {
    bulbs.forEach((bulb, i) => bulb.classList.toggle("lit", i < n));
  }
  function endStart(message, label) {
    clearTimeout(delay);
    cancelAnimationFrame(launchTime);
    startState = "idle";
    button(start).textContent = "Try again";
    light(0);
    gantry.textContent = label;
    status(start, message);
  }
  function startSequence(n) {
    light(n);
    if (n < 5) {
      delay = setTimeout(() => startSequence(n + 1), 1000);
    } else {
      delay = setTimeout(() => {
        launchTime = requestAnimationFrame(() => {
          light(0);
          gantry.textContent = "Go!";
          status(start, "Lights out. Go!");
          startState = "go";
          begin = performance.now();
          delay = setTimeout(() => endStart("No launch detected. Try again.", "Time out"), 5000);
        });
      }, 1000 + Math.random() * 2000);
    }
  }
  function launch() {
    if (startState === "wait") {
      endStart("Jump start. Wait for every light to go dark.", "Too early");
    } else if (startState === "go") {
      const ms = Math.round(performance.now() - begin);
      reactionBest = Math.min(ms, reactionBest);
      best(start, reactionBest + " ms");
      endStart("Your reaction time was " + ms + " ms.", ms + " ms");
    } else {
      if (boxState !== "idle") endBox("Run cancelled. Ready when you are.");
      startState = "wait";
      button(start).textContent = "Launch";
      gantry.textContent = "Hold…";
      status(start, "Wait for lights out.");
      startSequence(1);
    }
  }

  // Straight-line approach, then constant deceleration to rest.
  const v = 60 / 3.6, stopDistance = 8, stopTime = 2 * stopDistance / v;
  const remaining = t => 40 - v * (t - begin) / 1000;
  function paint(metres, velocity, done = false) {
    distance.textContent = (metres < 0 ? "+" : "") + Math.abs(metres).toFixed(1) + " m";
    speed.textContent = Math.round(velocity * 3.6) + " km/h";
    if (!motion.matches || done)
      road.style.setProperty("--axle", Math.min(92, 75 - metres * 1.4) + "%");
  }
  function endBox(message) {
    cancelAnimationFrame(frame);
    boxState = "idle";
    button(box).removeAttribute("aria-disabled");
    button(box).textContent = "Try again";
    status(box, message);
    speed.textContent = "0 km/h";
  }
  function drive() {
    const now = performance.now();
    if (boxState === "in") {
      if (remaining(now) <= 0) {
        paint(-stopDistance, 0, true);
        endBox("You missed the box. Brake before the front wheels reach the line.");
        return;
      }
      paint(remaining(now), v);
    } else if (boxState === "brake") {
      const fraction = Math.min(1, (now - brakeTime) / 1000 / stopTime);
      const metres = remaining(brakeTime) - stopDistance * fraction * (2 - fraction);
      paint(metres, v * (1 - fraction), fraction === 1);
      if (fraction === 1) {
        const cm = Math.round(Math.abs(metres) * 100);
        brakeBest = Math.min(cm, brakeBest);
        best(box, brakeBest + " cm");
        const result = cm === 0 ? "Right on the line!" : cm + " cm " + (metres < 0 ? "past the line." : "short of the line.");
        endBox(result + (cm <= 10 ? " Perfect stop." : metres < 0 ? " Brake a little earlier." : " Brake a little later."));
        return;
      }
    } else return;
    frame = requestAnimationFrame(drive);
  }
  function pit() {
    if (boxState === "brake") return;
    if (boxState === "idle") {
      if (startState !== "idle") endStart("Run cancelled. Ready when you are.", "On the grid");
      begin = performance.now();
      boxState = "in";
      button(box).textContent = "Brake";
      status(box, "Brake with 8 m remaining.");
      paint(40, v, true);
      drive();
    } else {
      brakeTime = performance.now();
      if (remaining(brakeTime) <= 0) { drive(); return; }
      boxState = "brake";
      status(box, "Braking…");
      button(box).textContent = "Braking…";
      button(box).setAttribute("aria-disabled", "true");
    }
  }
  for (const [panel, action] of [[start, launch], [box, pit]]) {
    const key = button(panel);
    key.disabled = false;
    key.addEventListener("click", action);
    // Trigger on key down to avoid measuring how long a player held Space.
    key.addEventListener("keydown", e => {
      if (e.code !== "Space" && e.key !== "Enter") return;
      e.preventDefault();
      if (!e.repeat) action();
    });
  }
  function cancel() {
    const message = "Run cancelled while away. Start again when ready.";
    if (startState !== "idle") endStart(message, "On the grid");
    if (boxState !== "idle") {
      endBox(message);
      paint(40, 0, true);
    }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
  window.addEventListener("pagehide", cancel);
})();
