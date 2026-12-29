const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = "https://vivekp088.github.io/f1-race-intelligence/",
  root = path.resolve(__dirname, "../dist/pages");
const engine = process.env.LEARN_BROWSER || "chromium";
if (require.main === module)
  (async () => {
    const browser = await require("playwright")[engine].launch({
      executablePath:
        engine === "chromium" ? process.env.LOCAL_CHROME : undefined,
    });
    try {
      await check(browser);
    } finally {
      await browser.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
async function check(browser) {
  const errors = [];
  const page = await browser.newPage({
    acceptDownloads: true,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const rel = new URL(url).pathname.slice(new URL(base).pathname.length),
      file = path.join(root, rel, rel.endsWith("/") ? "index.html" : "");
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      errors.push(rel);
      return route.abort();
    }
    return route.fulfill({
      path: file,
      ...(/\.m?js$/.test(file) ? { contentType: "text/javascript" } : {}),
    });
  });
  await page.addInitScript(() => {
    localStorage.setItem("vp-analytics-consent-f1-v3", "no");
  });
  for (const id of [
    "TEL-01",
    "TEL-02",
    "TEL-03",
    "TEL-04",
    "TEL-05",
    "DYN-02",
  ]) {
    await page.goto(base + "labs/?lab=" + id);
    try {
      await page.waitForSelector("#plot svg");
    } catch (e) {
      console.error(await page.innerText("#bench"), errors);
      throw e;
    }
    assert.equal(await page.inputValue("#experimentPicker"), id);
    assert.equal(await page.locator("#experimentPicker option").count(), 36);
    console.log(id, await page.locator("#readings b").allTextContents());
    if (id === "DYN-02") {
      const dots = page.locator('#plot svg circle[visibility="visible"]');
      await page.locator("#seek").press("End");
      assert.equal(await dots.count(), 2);
      const positions = await dots.evaluateAll((els) =>
        els.map((el) => [el.getAttribute("cx"), el.getAttribute("cy")]),
      );
      assert.equal(positions[0][0], positions[1][0]);
      await page.locator("#plot svg").click();
      assert.notEqual(await dots.first().getAttribute("cx"), positions[0][0]);
      assert.equal(await page.getAttribute("#seek", "aria-valuetext"), await page.textContent("#sample"));
    }
    if (id === "TEL-01")
      assert.equal(
        await page.locator("#readings b").first().textContent(),
        "+0.426 s",
      );
    for (const theme of ["dark", "light"]) {
      await page.evaluate(
        (t) => (document.documentElement.dataset.theme = t),
        theme,
      );
      for (const width of process.env.FULL
        ? [320, 390, 768, 1024, 1280, 1440, 1920, 2560]
        : [320, 1440]) {
        await page.setViewportSize({ width, height: 940 });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        assert(overflow <= 1, id + " " + width + " overflow " + overflow);
        if (
          process.env.LAB_SHOTS &&
          ((width === 1440 && theme === "dark") ||
            (width === 390 && theme === "light"))
        )
          await page.screenshot({
            path: path.join(process.env.LAB_SHOTS, id + "-" + width + ".png"),
            fullPage: true,
          });
      }
      if (process.env.AXE) {
        await page.addScriptTag({ path: process.env.AXE });
        const failures = await page.evaluate(async () =>
          (
            await window.axe.run({
              runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
            })
          ).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
        );
        if (failures.length) errors.push(JSON.stringify([id, theme, failures]));
      }
    }
    const seek = page.locator("#seek"),
      before = await seek.inputValue();
    await seek.press("ArrowRight");
    assert.equal(Number(await seek.inputValue()), Number(before) + 1);
    const selected = await page.locator("#sample").textContent();
    await page.setViewportSize({ width: 768, height: 940 });
    await page.evaluate(() =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
    );
    assert.equal(Number(await seek.inputValue()), Number(before) + 1);
    assert.equal(await page.locator("#sample").textContent(), selected);
    for (const button of ["save", "config"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.click("#" + button),
      ]);
      const result = fs.readFileSync(await download.path(), "utf8");
      if (button === "save")
        assert(result.startsWith("module_id,") && result.includes(id));
      else {
        const r = JSON.parse(result);
        if (process.env.LAB_RUNS)
          fs.writeFileSync(path.join(process.env.LAB_RUNS, id + ".json"), result);
        assert.equal(r.result.config_hash.length, 64);
        assert.equal(r.config.module_id, id);
      }
    }
    if (id.startsWith("TEL-0") && id < "TEL-04") {
      await page.selectOption("[name=venue]", "yas");
      await page.waitForFunction(() =>
        document
          .querySelector("#figureTitle")
          .textContent.includes("Yas Marina"),
      );
      await page.selectOption("[name=comparison]", "ANT");
      if (id === "TEL-01")
        assert.equal(
          await page.locator("#readings b").first().textContent(),
          "-0.175 s",
        );
      if (id === "TEL-01") {
        await page.locator("#seek").press("End");
        await page.click('#labModes a[data-mode="TEL-02"]');
        await page.waitForFunction(() => document.querySelector("#figureTitle")?.textContent.includes("Yas Marina"));
        assert.equal(await page.inputValue("[name=comparison]"), "ANT");
        assert.equal(await page.inputValue("#seek"), await page.getAttribute("#seek","max"));
      }
    } else if (id === "DYN-02") {
      await page.selectOption("[name=plot]", "energy");
      assert.match(await page.innerText("#plotTitle"), /energy/);
      await page.fill("[name=entry]", "0");
      assert(await page.isDisabled("#save"));
      await page.selectOption("[name=preset]", "ideal");
      assert(await page.isEnabled("#save"));
    } else {
      await page.selectOption("[name=driver]", "RUS");
      await page.selectOption("[name=stint]", "2");
      assert(await page.isDisabled("#save"));
      assert((await page.innerText("#notice")).includes("five"));
    }
  }
  assert.deepEqual(errors, []);
  await page.close();
}
module.exports = check;
