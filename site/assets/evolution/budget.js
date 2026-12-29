(() => {
  // Values use integer tenths of a million dollars across both views.
  function teamBudget(base, cost, races) {
    const cap = 2150 + Math.max(0, races-24)*18, total = base + cost;
    const gap = total-cap;
    return {cap,total,gap,material:gap*100>=cap*2};
  }
  if (typeof module === "object") module.exports = teamBudget;
  if (typeof document === "undefined") return;
  window.teamBudget = teamBudget;
  const panel = document.querySelector(".budget-sim");
  if (!panel) return;
  const sliders = [...panel.querySelectorAll("input")];
  const money = tenths => "$" + (tenths / 10).toFixed(1) + "m";
  function show() {
    // Integer tenths of a million avoid boundary errors at exactly 2%.
    const [base, cost, races] = sliders.map((el,i) => {
      const n = Math.round(el.valueAsNumber * (i===2 ? 1 : 10));
      el.previousElementSibling.querySelector("output").value = i===2 ? String(n) : money(n);
      return n;
    });
    const {cap, total, gap, material} = teamBudget(base, cost, races);
    const result = document.getElementById("capResult");
    const marker = n => (n-1900)/4 + "%";
    panel.querySelector("i").style.width = marker(total);
    panel.querySelector("b").style.left = marker(cap);
    panel.dataset.risk = gap>0 ? "over" : "within";
    const outcome = gap===0 ? "At the limit" : gap<0 ? money(-gap)+" left"
      : money(gap)+" over · "+(material ? "Material" : "Minor")+" overspend";
    result.textContent = money(total)+" against "+money(cap)+" · "+outcome;
  }
  panel.addEventListener("input",show);
  document.getElementById("capReset").onclick=()=>{for (const s of sliders) s.value=s.defaultValue;show()};
  show();
  panel.hidden = false;
})();
