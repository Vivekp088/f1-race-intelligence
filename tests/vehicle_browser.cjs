const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = "https://vivekp088.github.io/f1-race-intelligence/",
  root = path.resolve(__dirname, "../dist/pages");
module.exports = async function check(browser) {
  const page = await browser.newPage({
      reducedMotion: "reduce",
      acceptDownloads: true,
    }),
    errors = [];
  page.setDefaultTimeout(8500);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() =>
    localStorage.setItem("vp-analytics-consent-f1-v3", "no"),
  );
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (!url.startsWith(base) || url.includes("three.module.min.js"))
      return route.abort();
    const rel = new URL(url).pathname.slice(new URL(base).pathname.length);
    const file = path.resolve(root, rel, rel.endsWith("/") ? "index.html" : "");
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      errors.push(rel);
      return route.abort();
    }
    return route.fulfill({
      path: file,
      ...(/\.m?js$/.test(file) ? { contentType: "text/javascript" } : {}),
    });
  });
  async function fit() {
    for (const colorScheme of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme });
      await page.evaluate(
        (t) => (document.documentElement.dataset.theme = t),
        colorScheme,
      );
      if (process.env.AXE) {
        await page.addScriptTag({ path: process.env.AXE });
        const result = await page.evaluate(async () =>
          (
            await window.axe.run({
              runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
            })
          ).violations.map((v) => [
            v.id,
            v.nodes.slice(0, 4).map((n) => n.target),
          ]),
        );
        if (result.length)
          errors.push(JSON.stringify([page.url(), colorScheme, result]));
      }
      for (const width of [320, 390, 430, 768, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 820 });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
          width + " " + page.url(),
        );
      }
    }
  }
  await page.goto(base + "labs/");
  await page.waitForSelector("#quick");
  await fit();
  await page.click(".ri-flyout summary");
  const targets = await page
    .locator(".ri-flyout section a")
    .evaluateAll((a) => a.map((x) => x.href));
  assert.equal(new Set(targets).size, 38);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 810 });
  await page.click("#nav-toggle");
  assert.deepEqual(
    await page
      .locator(".ri-labs section a:visible")
      .evaluateAll((a) => a.map((x) => x.href)),
    targets,
  );
  await page.keyboard.press("Escape");
  await page.click("#nav-toggle");
  await page.fill("#ri-filter", "wake survey");
  assert.equal(await page.locator(".ri-compact a:visible").count(), 1);
  await page.fill("#ri-filter", "zxy-not-a-page");
  assert(await page.isVisible("#ri-empty"));
  await page.fill("#ri-filter", "labs");
  assert.equal(await page.locator(".ri-labs a:visible").count(), 38);
  await page.keyboard.press("Escape");
  await page.click("#nav-toggle");
  assert.equal(await page.locator(".ri-group > a:visible").count(), 7);
  await page.fill("#ri-filter", "tire");
  await page.setViewportSize({ width: 1280, height: 810 });
  await page.waitForFunction(
    () => document.querySelectorAll(".ri-group[hidden]").length === 0,
  );
  assert.equal(await page.locator(".ri-group > a:visible").count(), 7);
  await page.setViewportSize({ width: 390, height: 810 });
  assert.equal(await page.innerText("#foundV"), "34 labs · 2 car views");
  assert.equal(await page.locator("#shelf h3").count(), 12);
  const covers = page.locator("#shelf .task img");
  assert.equal(await covers.count(), 12);
  await covers.evaluateAll(images => Promise.all(images.map(img => {
    img.loading = "eager";
    return img.decode();
  })));
  const entries = await page.locator("#shelf a").evaluateAll(list => list.map(a => a.dataset.entry));
  assert.equal(entries.length, 36);
  assert.equal(new Set(entries).size, 36);
  assert.equal(entries.filter(v => /^[A-Z]+-\d{2}$/.test(v)).length, 34);
  await page.selectOption("#labKind", "List");
  assert.equal(await page.locator("#shelf h3").count(), 9);
  await page.click("#clearV");
  assert.ok((await page.locator("#shelf").boundingBox()).height < 8000);
  await page.fill("#lookFor", "Where did I lose time?");
  assert.equal(await page.locator("#shelf a[href*='TEL-0']:visible").count(), 3);
  await page.fill("#lookFor", "grip tyre");
  assert.equal(await page.locator(".experiment").count(), 1);
  assert.equal(await page.locator(".experiment").getAttribute("href"), "?lab=DYN-03");
  await page.fill("#lookFor", "DS-02");
  assert.equal(await page.locator(".experiment").getAttribute("href"), "?lab=DS-02");
  await page.fill("#lookFor", "missing-activity");
  assert.equal(await page.locator("#shelf h3").count(), 0);
  assert.match(await page.innerText("#empty"), /No experiments/);
  await page.click("#clearV");
  await page.selectOption("#labKind", "Vehicle dynamics");
  assert.equal(await page.locator(".experiment").count(), 4);
  await page.click("#clearV");
  assert.equal(await page.locator(".experiment").count(), 36);
  await page.fill("#lookFor", "wind tunnel");
  await page.reload();
  await page.waitForSelector("#quick");
  assert.equal(await page.inputValue("#lookFor"), "wind tunnel");
  assert.equal(await page.locator(".experiment").count(), 1);
  assert.match(await page.locator(".experiment").getAttribute("href"), /study=wake/);
  const reference = await page.textContent("#quickRef");
  assert.match(reference, /^[0-9]+ N$/);
  assert.ok((await page.textContent("#quickF")).startsWith(reference));
  const baselineY = Number(await page.getAttribute("#dragPoint", "cy"));
  await page.locator("#dragCurve").click();
  assert.ok(Number(await page.inputValue("#quick")) > 20);
  await page.locator("#quick").press("Home");
  assert.match(await page.innerText("#quickF"), /^0 N/);
  await page.fill("#quick", "40");
  assert.ok(Number(await page.getAttribute("#dragPoint", "cy")) < baselineY);
  assert.equal(await page.textContent("#quickRef"), reference);
  assert.equal(await page.getAttribute("#quick", "aria-valuetext"), "40 meters per second");
  assert.match(await page.innerText("#quickF"), /4\.00×/);
  await page.click("#intoRig");
  await page.waitForSelector("#windNote:visible");
  assert.equal(await page.inputValue("#flowSpeed"), "40");
  assert.match(await page.innerText("#rigEq"), /Issue 19/);
  await page.waitForSelector("#windPlan:visible");
  assert.equal(await page.isVisible("#openRig"), false);
  assert.ok(await page.isVisible("#trim"));
  const split = await page.textContent("#planFront");
  const drag = await page.locator("#balanceRig b").first().textContent();
  await page.selectOption("#wingMode", "straight");
  assert.ok(
    Number(await page.locator("#balanceRig b").first().textContent()) <
      Number(drag),
  );
  assert.notEqual(await page.textContent("#planFront"), split);
  await page.click("#windTabs button:last-child");
  assert.equal(await page.isVisible("#windPlan"), false);
  assert(await page.isEnabled("#surveyX"));
  await page.fill("#rInz", ".75");
  assert.match(await page.innerText("#probeOut"), /slower/);
  await fit();
  await page.click("#windTabs button:first-child");
  await page.selectOption("#flowSpeed", "0");
  await page.click("#windSave");
  assert.equal(await page.textContent("#planFront"), "Front —");
  assert.doesNotMatch(await page.innerText("#windNote"), /NaN|Infinity/);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#windExport"),
  ]);
  assert.equal(JSON.parse(fs.readFileSync(await file.path())).F.load, 0);
  await page.goto(base + "labs/?lab=AERO-02");
  await page.waitForSelector("#traverse:visible");
  assert.ok(await page.isVisible("#surveyX"));
  for (const id of [
    "DYN-01",
    "DYN-03",
    "DYN-04",
    "PWR-01",
    "PWR-03",
    "THM-01",
    "STR-01",
    "OBS-01",
    "SIM-01",
    "SIM-02",
    "SIM-04",
    "AERO-03",
    "PWR-02",
    "SIM-03",
    "TEL-06",
    "STR-02",
    "THM-02",
    "OBS-02",
  ]) {
    await page.goto(base + "labs/?lab=" + id);
    await page.waitForSelector("#drawV svg");
    assert.equal(await page.inputValue("#experimentPicker"), id);
    if (id === "STR-01") {
      await page.click("#meshV summary");
      assert.equal(await page.locator("#meshResults tbody tr").count(), 4);
      assert.equal(await page.locator("#meshResults circle").count(), 32);
    }
    await fit();
    await page.setViewportSize({ width: 390, height: 850 });
    await page.click("#miniButtonV");
    assert.equal(await page.evaluate(() => document.activeElement.id), "chartV");
    assert(await page.getAttribute("#scrubV", "aria-valuetext"));
    if (id === "OBS-02") {
      assert.equal(await page.inputValue("#scrubV"), "0");
      await page.selectOption("#knobwhich", "1");
      assert.equal(await page.inputValue("#channelV"), "2");
      await page.fill("#scrubV", "6");
      assert.match(await page.innerText("#stateV"), /Spike/);
      await page.click("#resetV");
    }
    const before = await page.innerText("#statsV");
    await page.click("#presetV");
    assert.notEqual(await page.innerText("#statsV"), before, id);
    await page.selectOption("#channelV", { index: 1 });
    await page.fill("#scrubV", "0");
    await page.click("#playV");
    await page.waitForFunction(
      () => document.querySelector("#scrubV").valueAsNumber > 0,
    );
    await page.fill("#scrubV", "2");
    assert.equal(await page.innerText("#playV"), "Play");
    if (id === "OBS-01") {
      await page.selectOption("#pilotV", "1");
      await page.selectOption("#stationV", "6");
      assert.match(
        await page.getAttribute("#stationLink", "href"),
        /station=C2/,
      );
    } else await page.click("#pinV");
    assert(await page.locator(".labNotes details").evaluateAll(items =>
      items.length === 2 && items.every(el => {
        const css = getComputedStyle(el);
        return parseFloat(css.paddingLeft) >= 16 && parseFloat(css.paddingRight) >= 16;
      })), "Both explanation and results need a gutter");
    await page.locator(".vehicleDocs summary").last().click();
    await page.waitForSelector("#dataV tbody tr");
    assert.doesNotMatch(
      await page.innerText("#dataV"),
      /NaN|Infinity|undefined/,
    );
    const [json] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#saveV"),
    ]);
    const record = JSON.parse(fs.readFileSync(await json.path()));
    assert.equal(record.id, id);
    if (id === "OBS-01")
      assert.ok(
        !record.rows && record.derived && record.input_sha256.length === 64,
      );
    else assert.ok(record.rows.length > 2 && record.reference);
    await page.click("#resetV");
    assert.equal(await page.innerText("#statsV"), before);
  }
  for (const id of ["PWR-04", "TEL-07", "OBS-03"]) {
    await page.goto(base + "labs/?lab=" + id);
    await page.waitForSelector("#xJson:enabled");
    await fit();
    const start = await page.innerText("#statsV");
    if (id === "PWR-04") {
      await page.selectOption("#year", "1956");
      assert.match(await page.innerText("#statsV"), /Unknown/);
      await page.click("#laterX");
      assert.equal(await page.inputValue("#year"), "1957");
    } else if (id === "TEL-07") {
      for (const [scene, word] of [
        ["2", "Ambiguous"],
        ["3", "No peak"],
      ]) {
        await page.selectOption("#scene", scene);
        await page.waitForFunction(
          (t) => document.querySelector("#statsV").textContent.includes(t),
          word,
        );
      }
      await page.selectOption("#scene", "4");
      const pick = (buffer) =>
        page.setInputFiles("#pickX", {
          name: "secret.wav",
          mimeType: "audio/wav",
          buffer,
        });
      await pick(Buffer.from("Invalid"));
      await page.waitForFunction(() =>
        /16-bit/.test(document.querySelector("#answerX").textContent),
      );
      assert.ok(await page.isDisabled("#xJson"));
      await pick(require("./rpm_fixture.cjs")());
      await page.waitForSelector("#xJson:enabled");
      assert.match(await page.innerText("#statsV"), /599\.9|600/);
    } else {
      await page.fill("#buffer", "180");
      assert.notEqual(await page.innerText("#statsV"), start);
      await page.click("#nextEventX");
      await page.fill("#seekX", "0");
      await page.click("#playX");
      await page.waitForFunction(
        () => document.querySelector("#seekX").valueAsNumber > 0,
      );
      await page.fill("#seekX", "3");
      assert.equal(await page.innerText("#playX"), "Play");
    }
    const [json] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#xJson"),
    ]);
    const data = JSON.parse(fs.readFileSync(await json.path()));
    assert.equal(data.id, id);
    assert.ok(data.rows.length >= 2);
    assert.doesNotMatch(JSON.stringify(data), /secret\.wav|"signal"|"bytes"/);
    await page.click("#resetX");
    await page.waitForSelector("#xJson:enabled");
    assert.equal(await page.innerText("#statsV"), start);
  }
  for (const id of ["DS-01", "DS-02", "DS-03", "DS-04", "DS-05"]) {
    await page.goto(base + "labs/?lab=" + id);
    await page.waitForSelector("#xJson:enabled");
    await fit();
    assert.equal(await page.locator("#xTable tr").count(), 0);
    await page.click("details:has(#xTable) summary");
    await page.waitForSelector("#xTable tbody tr");
    await page.click("details:has(#xTable) summary");
    await page.waitForSelector("#xTable tr", { state: "detached" });
    const initial = await page.innerText("#statsV");
    await page.click("#presetX");
    if (id === "DS-01") {
      assert.match(await page.innerText("#answerX"), /countback/);
      await page.getByRole("button", { name: "Title fight" }).click();
      await page.selectOption("#year", "2023");
      assert.equal(await page.inputValue("#round"), "22");
      await page.fill("#round", "1");
      await page.selectOption("#sprints", "0");
    } else if (id === "DS-02") {
      await page.click("#yesResult");
      assert.match(await page.innerText("#readX"), /Top three/);
      await page.click("#hideResult");
      await page.click("#noResult");
      await page.selectOption("#year", "2025");
      await page.selectOption("#driver", "VER");
      await page.getByRole("button", { name: "Accuracy" }).click();
      assert.match(await page.innerText("#extraX"), /0\.0784/);
    } else if (id === "DS-03") {
      assert.match(await page.innerText("#answerX"), /Small sample/);
      await page.fill("#window", "2");
      assert.ok(await page.isDisabled("#laterPair"));
      await page.fill("#window", "57");
      await page.click("#swapPair");
      assert.match(await page.innerText("#statsV"), /\+0\.117/);
      await page.click("#laterPair");
      await page.selectOption("#event", "1");
    } else if (id === "DS-04") {
      await page.click("#rainX");
      await page.click("#tireX");
      await page.fill("#lap", "42");
      await page.click("#lapPlayX");
      await page.waitForFunction(
        () => document.querySelector("#lap").valueAsNumber > 42,
      );
      await page.click("#lapPlayX");
      assert.equal(await page.innerText("#lapPlayX"), "Play laps");
      await page.selectOption("#field", "2");
      await page.selectOption("#us", "1");
      await page.fill("#lap", "1");
      assert.match(await page.innerText("#statsV"), /mph/);
      await page.selectOption("#event", "1");
      assert.ok(await page.isDisabled("#rainX"));
      await page.selectOption("#field", "3");
      const labels = await page.locator("#diagramX text").allTextContents();
      assert(labels.includes("Yes") && labels.includes("No"), "Fixed dry/rain scale");
    } else {
      await page.selectOption("#venue", "Melbourne");
      await page.fill("#minimum", "4");
      assert.match(await page.innerText("#answerX"), /No rows/);
      await page.fill("#minimum", "1");
      const [f] = await Promise.all([
        page.waitForEvent("download"),
        page.click("#xCsv"),
      ]);
      assert.match(fs.readFileSync(await f.path(), "utf8"), /McLaren/);
    }
    await page.click("#resetX");
    assert.equal(await page.innerText("#statsV"), initial);
    await page.setViewportSize({ width: 390, height: 790 });
    await page.click("#miniButtonX");
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "chartX",
    );
    const [json] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#xJson"),
    ]);
    const report = JSON.parse(fs.readFileSync(await json.path()));
    assert.equal(report.id, id);
    assert.ok(report.rows.length > 2);
    assert.doesNotMatch(
      await page.innerText("#startLab"),
      /NaN|Infinity|undefined/,
    );
  }
  await page.route(/\/labs\/weekends\.json(\?|$)/, (route) =>
    route.fulfill({ contentType: "application/json", body: "{}" }),
  );
  await page.goto(base + "labs/?lab=DS-05");
  await page
    .getByRole("alert")
    .filter({ hasText: "could not verify" })
    .waitFor();
  assert.equal(await page.locator("#xJson").count(), 0);

  await page.route(/\/labs\/scores\.json(\?|$)/, (route) =>
    route.fulfill({ contentType: "application/json", body: "{}" }),
  );
  await page.goto(base + "labs/?lab=OBS-02");
  await page
    .getByText("its input could not be verified", { exact: false })
    .first()
    .waitFor();
  assert.equal(await page.locator("#saveV").count(), 0);
  await page.route("**/assets/suzuka-10006-24.json", async (route) =>
    route.fulfill({ contentType: "application/json", body: "{}" }),
  );
  await page.goto(base + "labs/?lab=OBS-01");
  await page
    .getByText("Could not verify the saved session.", { exact: false })
    .first()
    .waitFor();
  assert.equal(await page.locator("#saveV").count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    "Labs menu, vehicle and race workbenches, WebGL fallback and tunnel comparison passed",
  );
};
if (require.main === module)
  (async () => {
    const b = await require("playwright").chromium.launch({
      executablePath: process.env.LOCAL_CHROME,
    });
    try {
      await module.exports(b);
    } finally {
      await b.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
