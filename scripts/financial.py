"""Team financial rules, kept separate from race-weekend scrutineering."""

RULES = "https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_d_financial_-_f1_teams_-_iss_05_-_2026-02-27.pdf"
RED_BULL = "https://www.fia.com/sites/default/files/rbr_public_summary_aba_-_article_6.32_1.pdf"
ASTON = "https://www.fia.com/sites/default/files/amr_public_summary_aba_-_article_6.32_0.pdf"


def financial():
    return f"""<section id="cost-cap" class="budget-guide" aria-labelledby="cap-title">
<span class="eyeline">2026 · Team financial regulations</span><h2 id="cap-title">Can the team afford another floor?</h2>
<div class="budget-columns">
<div><p>Imagine the first floor saved time in the simulator. A second design needs new tooling, parts for both cars and spares. Building it today leaves less money for accident damage or a later upgrade. A team can reuse tooling, test one prototype or delay production while it checks the gain on track.</p>
<p>Start with the reporting group’s costs. Teams document exclusions and adjustments to reach <strong>relevant costs</strong>. Direct marketing costs and driver pay are examples of exclusions. Reclassifying a design engineer’s work as marketing does not make it exempt. Teams need records showing what the work was for.</p>
<p>The 2026 team base cap is <strong>$215 million</strong> through 24 competitions, plus $1.8 million per extra competition, subject to indexation. Separate rules cover power unit manufacturers. Changes in what counts make headline caps across seasons hard to compare.</p></div>
<div class="budget-sim" hidden><span class="eyeline">Illustrative team · USD millions</span>
<label for="baseCost">Relevant costs so far <output for="baseCost"></output></label>
<input id="baseCost" type="range" min="195" max="220" value="211" step="0.1">
<label for="newCost">Proposed upgrade <output for="newCost"></output></label>
<input id="newCost" type="range" min="0" max="10" value="2" step="0.1">
<label for="capRounds">Competitions <output for="capRounds"></output></label>
<input id="capRounds" type="range" min="20" max="26" value="24">
<div class="cap-track"><i></i><b></b></div>
<div role="status" id="capResult"></div><small>Simulation · indexed adjustment assumed zero. All upgrade spending in this example counts. The marker shows the cap on a $190m–$230m scale.</small>
<button type="button" id="capReset">Reset example</button></div></div>
<h3>What happens during an audit?</h3>
<div class="field-panels">
<article><h3>1 · Trace the money</h3><p>The FIA Cost Cap Administration reviews the submission. In a floor project it could compare invoices, staff time and shared supplier charges with the cost breakdown. The distinction is between the amount spent and what the rules require the team to report.</p></article>
<article><h3>2 · Classify the breach</h3><p>Inaccurate reporting can be procedural even when the team is under the cap. Missing the submission entirely is a separate breach. An overspend below 2% is minor under the cited 2026 rules. At 2% or more it is material. Neither category permits overspending.</p></article>
<article><h3>3 · Determine the sanction</h3><p>The administration may offer an accepted breach agreement for a procedural or minor case. A panel finding of minor overspend brings a fine and any appropriate minor sporting sanctions. A material overspend requires a constructors’ points deduction and a fine, with further sanctions possible. Non-submission also carries a mandatory constructors’ points deduction if established by the panel.</p></article></div>
<h3>Two filings, two outcomes</h3>
<p>These agreements concern the <strong>2021 reporting year</strong>. The overspend threshold then was 5%. Use the rules in force for each case.</p>
<div class="field-panels">
<article><span class="eyeline">Red Bull Racing · Overspend and reporting</span><h3>$7 million and less aero testing</h3>
<p>After corrections, the FIA found a £1,864,000 overspend, about 1.6%. Red Bull accepted a fine and a 10% reduction in the coefficient governing permitted wind tunnel and CFD work for 12 months. Each development idea had to compete for fewer test runs.</p><a href="{RED_BULL}">Read Red Bull’s agreement ↗</a></article>
<article><span class="eyeline">Aston Martin · Reporting</span><h3>$450,000 for a procedural breach</h3>
<p>Aston Martin incorrectly excluded or adjusted costs. After correction, its relevant costs remained within the limit. The penalty shows why a team must be able to justify the treatment of each cost even with budget left.</p><a href="{ASTON}">Read Aston Martin’s agreement ↗</a></article></div>
<p><a href="{RULES}">2026 FIA Section D · Issue 5 · D4–D5, D8, D10 and D12 ↗</a></p></section>"""
