(() => {
  const dial = document.getElementById("drag-trade");
  const answer = document.getElementById("trade-answer");
  dial.oninput = () => {
    const loss = dial.valueAsNumber,
      delta = 18 - loss;
    const seconds = (n) => (n / 100).toFixed(2) + " s";
    dial.setAttribute("aria-valuetext", seconds(loss));
    answer.textContent =
      seconds(loss) +
      " lost · " +
      (delta === 0
        ? "Equal lap time"
        : seconds(Math.abs(delta)) +
          (delta > 0 ? " faster" : " slower") +
          " per lap");
  };
  dial.oninput();
  const panel = document.getElementById("filter-rules");
  panel.hidden = false;
  const buttons = panel.querySelectorAll("button");
  function filter(selected) {
    for (const b of buttons)
      b.setAttribute("aria-pressed", String(b === selected));
    for (const row of document.querySelectorAll("#rules [data-kind]"))
      row.hidden =
        selected !== buttons[0] && row.dataset.kind !== selected.textContent;
  }
  for (const b of buttons) b.onclick = () => filter(b);
  addEventListener("hashchange", () => {
    if (/^#rule-\d{4}$/.test(location.hash)) {
      filter(buttons[0]);
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  });
})();
