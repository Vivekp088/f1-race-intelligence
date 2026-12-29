(() => {
  const root = document.querySelector(".siteGuide");
  const nav = root.querySelector('[role="group"]');
  const buttons = [...nav.querySelectorAll("button")];
  function choose(button) {
    for (const el of buttons) {
      el.setAttribute("aria-pressed", String(el === button));
      document.getElementById(el.getAttribute("aria-controls")).hidden =
        el !== button;
    }
  }
  buttons.forEach((b) => (b.onclick = () => choose(b)));
  choose(buttons[0]);
  nav.hidden = false;
  const form = root.querySelector("form"),
    input = form.querySelector("input");
  const groups = [...root.querySelectorAll("details")];
  let expanded;
  function filter() {
    const q = input.value.toLowerCase().trim();
    if (!expanded && q) expanded = groups.filter((d) => d.open);
    let count = 0;
    for (const group of groups) {
      const all = group
        .querySelector("summary")
        .textContent.toLowerCase()
        .includes(q);
      let category = "",
        found = 0;
      for (const el of group.lastElementChild.children) {
        if (el.matches("h3")) {
          category = el.textContent.toLowerCase();
          el.hidden = true;
          continue;
        }
        el.hidden =
          !all && !(category + " " + el.textContent.toLowerCase()).includes(q);
        if (!el.hidden) {
          if (category)
            [...group.querySelectorAll("h3")].find(
              (n) => n.textContent.toLowerCase() === category,
            ).hidden = false;
          found++;
        }
      }
      group.hidden = !found;
      if (q || expanded) group.open = q ? !!found : expanded.includes(group);
      count += found;
    }
    if (!q) expanded = null;
    root.querySelector("output").textContent = !q
      ? ""
      : count
        ? count + (count === 1 ? " link" : " links")
        : "No matching features. Try a shorter name.";
  }
  form.hidden = false;
  form.onsubmit = (event) => event.preventDefault();
  form.onreset = () => {
    input.value = "";
    filter();
    input.focus();
  };
  input.oninput = filter;
})();
