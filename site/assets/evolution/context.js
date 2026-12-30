// Explanations share the replay clock. Never infer events from missing samples.
(function () {
  const windows = {
    9693: [
      44,
      "Norris starts a stint on intermediates on lap 44. Verstappen follows on lap 46. Compare those two laps.",
    ],
    10006: [
      22,
      "Both cars start a hard stint on lap 22. Compare the gap before and after the change.",
    ],
    10014: [
      14,
      "Russell starts on mediums on lap 14. Piastri starts his medium stint a lap later.",
    ],
  };
  function caption(r, lap) {
    const event = windows[r.id];
    const note =
      lap === r.laps
        ? "Final lap. Compare the recorded finish with your prediction."
        : event && lap >= event[0] && lap <= event[0] + 2
          ? event[1]
          : lap <= 3
            ? "Opening laps. Compare the start order with the first completed lap."
            : "Watch the interval over several laps. One quick lap may be an outlier.";
    return "Lap " + lap + " · " + note;
  }
  const key = "ri-reading-v1";
  function beginner() {
    try {
      return localStorage.getItem(key) === "simple";
    } catch {
      return false;
    }
  }
  window.RaceGuide = { caption, windows, beginner };
  const script = document.currentScript;
  const lab = new URL("../../learn/", script.src);
  if (document.documentElement.hasAttribute("data-chapter")) return;
  const guided =
    new URLSearchParams(location.search).get("guide") === "1" &&
    location.pathname.endsWith("/replay.html");
  if (!guided && !beginner()) return;
  const box = document.createElement("aside");
  box.className = "guideBand";
  const note = document.createElement("span");
  if (guided) note.id = "watchNote";
  note.textContent = guided
    ? "Choose Play to follow the race. Use the lap picker to move between chapters."
    : "Gap is time behind the leader. Interval is time to the car ahead. A stint is a run on one set of tires.";
  const link = document.createElement("a");
  link.href = new URL(guided ? "watch-along/" : "glossary/", lab);
  link.textContent = guided ? "Back to Watch along" : "Open glossary";
  if (
    guided &&
    Object.hasOwn(windows, new URLSearchParams(location.search).get("session"))
  )
    link.search =
      "?session=" + Number(new URLSearchParams(location.search).get("session"));
  const hide = document.createElement("button");
  hide.type = "button";
  hide.textContent = "Hide tips";
  box.id = "race-tips";
  box.setAttribute("aria-label", "Race tips");
  box.append(note, link, hide);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "tips-corner";
  toggle.title = "Show race tips";
  toggle.setAttribute("aria-label", toggle.title);
  toggle.setAttribute("aria-controls", box.id);
  document.body.append(toggle, box);

  // Show the introduction once per page in this tab. Replay chapters are
  // opt-in, so leave their changing captions open until explicitly closed.
  const seen = "ri-tips:" + location.pathname;
  let expand = true;
  if (!guided) {
    try {
      expand = !sessionStorage.getItem(seen);
      sessionStorage.setItem(seen, "1");
    } catch { /* Storage is optional. */ }
  }
  let timer;
  let reopened = false;
  function display(open) {
    clearTimeout(timer);
    box.hidden = !open;
    toggle.hidden = open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  function close() {
    display(false);
    toggle.focus({preventScroll: true});
  }
  hide.addEventListener("click", close);
  toggle.addEventListener("click", () => {
    reopened = true;
    display(true);
    link.focus({preventScroll: true});
  });
  box.addEventListener("keydown", event => {
    if (event.key === "Escape") close();
  });
  display(expand);
  if (expand && !guided) {
    const schedule = () => {
      clearTimeout(timer);
      if (!reopened && !box.hidden && !box.matches(":focus-within, :hover")) {
        timer = setTimeout(() => display(false), 8000);
      }
    };
    box.addEventListener("pointerenter", () => clearTimeout(timer));
    box.addEventListener("pointerleave", schedule);
    box.addEventListener("focusin", () => clearTimeout(timer));
    box.addEventListener("focusout", () => queueMicrotask(schedule));
    schedule();
  }
})();
