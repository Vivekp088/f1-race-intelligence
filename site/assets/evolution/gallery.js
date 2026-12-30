// Keep the circuit available without script. Images load only when requested.
(() => {
  const root = document.getElementById("feature-reel");
  if (!root) return;
  const views = [null, ...root.querySelectorAll(".feature-view")];
  const controls = root.querySelector(".feature-controls");
  const dots = [...controls.querySelectorAll("[data-feature]")];
  const toggle = controls.querySelector("#feature-run");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const circuit = root.querySelector("figcaption");
  const status = root.querySelector("#feature-status");
  const unavailable = new Set();
  const still = () => motion.matches || navigator.connection?.saveData ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2);
  let active = 0, timer, revision = 0;
  let playing = !still(), visible = false, hover = false;
  root.setAttribute("aria-roledescription", "carousel");
  controls.hidden = false;
  function nextAuto() {
    for (let step = 1; step < views.length; step++) {
      const candidate = (active + step) % views.length;
      if (!unavailable.has(candidate)) return candidate;
    }
    return active;
  }
  function schedule() {
    clearTimeout(timer);
    const next = nextAuto();
    if (playing && next === active) playing = false;
    toggle.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
    toggle.querySelector("path").setAttribute("d", playing ? "M8 5v14M16 5v14" : "M6 4l13 8-13 8Z");
    const running = playing && visible && !hover && !document.hidden;
    root.classList.toggle("reel-running", running);
    if (running) timer = setTimeout(() => show(next, false), 8500);
  }
  async function show(index, manual = true) {
    if (manual) playing = false;
    clearTimeout(timer);
    const request = ++revision;
    const next = (index + views.length) % views.length;
    const view = views[next];
    if (view) {
      const frame = view.querySelector(".feature-image");
      // An inert template keeps the normal image source and alt text together.
      const img = frame.querySelector("img") ||
        frame.appendChild(frame.querySelector("template").content.firstElementChild.cloneNode(true));
      try {
        img.loading = "eager";
        await img.decode();
      } catch {
        if (request === revision) {
          img.remove();
          unavailable.add(next);
          if (manual || nextAuto() === active) status.textContent = "Image unavailable. Select another slide or retry.";
          schedule();
        }
        return;
      }
    }
    if (request !== revision) return;
    unavailable.delete(next);
    status.textContent = "";
    active = next;
    root.classList.toggle("feature-open", active > 0);
    circuit.toggleAttribute("inert", active > 0);
    views.forEach((panel, i) => {
      if (panel) panel.hidden = active !== i;
      dots[i].setAttribute("aria-current", String(i === active));
    });
    schedule();
  }
  function pause() {
    playing = false;
    ++revision;
    schedule();
  }
  dots.forEach((dot, i) => dot.addEventListener("click", () => show(i)));
  controls.querySelector("#feature-back").addEventListener("click", () => show(active - 1));
  controls.querySelector("#feature-next").addEventListener("click", () => show(active + 1));
  toggle.addEventListener("click", () => {
    ++revision;
    playing = !playing;
    if (playing) {
      unavailable.clear();
      status.textContent = "";
      hover = false;
    }
    schedule();
  });
  root.addEventListener("focusin", e => {
    if (e.target !== toggle || e.target.matches(":focus-visible")) pause();
  });
  root.addEventListener("keydown", e => {
    if (e.target === toggle && (e.key === "Tab" || e.key === "Escape")) pause();
    if (!controls.contains(e.target) || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const index = (active + (e.key === "ArrowRight" ? 1 : views.length - 1)) % views.length;
    dots[index].focus();
    show(index);
  });
  root.addEventListener("pointerenter", e => {
    if (e.pointerType !== "mouse") return;
    hover = true;
    ++revision;
    schedule();
  });
  root.addEventListener("pointerleave", () => { hover = false; schedule(); });
  document.addEventListener("visibilitychange", () => { ++revision; schedule(); });
  motion.addEventListener("change", pause);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) ++revision;
      schedule();
    }, {threshold: .15}).observe(root);
  } else visible = true;
  show(0, false);
})();
