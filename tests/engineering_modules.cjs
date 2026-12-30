// Exercise the static guide, including direct module bookmarks and chart values.
// Run with STAGED_FILES set and TEST_ENGINE=chromium, webkit or firefox.
const path = require("node:path");
const assert = require("node:assert/strict");
const files = require("./staged_files.cjs");
const engine = process.env.TEST_ENGINE || "chromium";
const host = "https://private-staging.test/";
const guide = host + "learn/engineering/";
(async () => {
  assert(process.env.STAGED_FILES && path.isAbsolute(process.env.STAGED_FILES));
  const browser = await require("playwright")[engine].launch({
    executablePath:
      engine === "chromium"
        ? process.env.LOCAL_CHROME
        : process.env.TEST_ENGINE_PATH,
  });
  try {
    const faults = [];
    for (const js of [true, false]) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
        javaScriptEnabled: js,
      });
      page.on("pageerror", (e) => faults.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400) faults.push(r.url());
      });
      await page.route("**/*", (r) => files(r, host));
      page.setDefaultTimeout(12000);
      const l = (q) => page.locator(q);
      await page.goto(guide + "#module-ideas");
      assert.equal(await l(".k-module").count(), 8);
      assert.equal(await l(".k-index a").count(), 40);
      await l("#module-ideas").waitFor({ state: "visible" });
      assert.equal(await l(".k-index a:visible").count(), js ? 6 : 40);
      await l('#module-ideas [href="./das/"]').click();
      await page.waitForURL(guide + "das/");
      assert.match(await l("#rules").textContent(), /10\.4\.2/);
      assert.match(await l(".k-question").innerText(), /Why did Mercedes/);
      assert.match(await l(".k-answer").innerText(), /tire temperature/);
      assert(await l(".k-answer").isVisible(), "Beginner answer must be visible without interaction");
      const quick = await l(".k-answer").boundingBox();
      assert(quick && quick.x >= 0 && quick.x + quick.width <= 391, "Beginner answer must fit mobile");

      if (!js) {
        assert(await l("[data-plate=toe] svg").isVisible());
        assert(await l("[data-compare]").isHidden());
        await page.goto(guide + "f-duct/");
        assert(await l(".k-vent").isHidden());
        assert(await l("[data-bypass]").isVisible());
        await l(".k-deep summary").click();
        assert(await l(".k-deep details p").first().isVisible());
        await page.goto(guide + "rb22/");
        assert.equal(await l(".k-compare h3").count(), 3);
        console.log(
          "Without JavaScript the 40 lessons, diagrams, cases and calculations remain readable.",
        );
        continue;
      }
      for (const selector of [
        ".k-kicker a",
        '[data-set="100"]',
        '[data-set="0"]',
      ]) {
        const box = await l(selector).boundingBox();
        assert(box && box.height >= 44, selector + " must be easy to tap");
      }
      await l('[data-set="100"]').click();
      for (const n of ["-1", "1"])
        assert.match(
          await l('[data-toe="' + n + '"]').getAttribute("transform"),
          /^rotate\(0 /,
        );
      await page.goBack();
      await l("#module-ideas").waitFor({ state: "visible" });
      await l("[data-back]").click();
      await l('[data-module="teams"]').click();
      await l('#module-teams [href="./constructors/"]').click();
      const season = l('[data-key="season"]');
      const team = l("button.k-team").first();
      await team.waitFor();
      assert((await team.boundingBox()).height >= 44);
      await season.selectOption("2009");
      const lead = l(".k-meter-row").first();
      assert.match(await lead.textContent(), /Brawn/);
      assert.equal(await lead.locator("b").textContent(), "8");
      await season.selectOption("");
      await l('[data-key="team"]').selectOption("Ferrari");
      const years = l('[aria-label="Inspect chart season"]');
      for (const year of ["1950", "2004", "2026"]) {
        await years.selectOption(year);
        const row = l("[data-records] tbody tr")
          .filter({ hasText: new RegExp("^" + year) })
          .first();
        assert.equal(
          await l(".k-years [aria-pressed=true]").getAttribute("data-year"),
          year,
        );
        for (const [field, column] of [
          [4, 3],
          [5, 6],
          [6, 7],
          [3, 4],
        ]) {
          await l('[aria-label="Statistic to compare"]').selectOption(
            String(field),
          );
          await years.selectOption(year);
          const expected = await row.locator("td").nth(column).innerText();
          assert(
            (await l(".k-chart-value").innerText()).startsWith(
              year + " · " + expected + " ",
            ),
          );
        }
      }
      await page.goto(guide);
      for (const [term, slug] of [
        ["f-duck", "f-duct"],
        ["F Duct", "f-duct"],
        ["Fduct", "f-duct"],
        ["MP4-25", "f-duct"],
        ["RB22", "active-aero"],
        ["mini DRS", "flex"],
        ["RE40", "blown-floor"],
        ["monkey seat", "sf26-vane"],
        ["traction control", "launch"],
      ]) {
        await l("#k-search").fill(term);
        assert(await l('.k-index a[href="./' + slug + '/"]').isVisible(), term);
      }
      await l("#k-search").fill("f-duck");
      await l('.k-index a[href="./f-duct/"]').click();
      await page.waitForURL(guide + "f-duct/");
      const state = async (covered) => {
        assert.equal(
          await l('[data-vent-set="' + Number(covered) + '"]').getAttribute(
            "aria-pressed",
          ),
          "true",
        );
        assert.equal(
          await l("[data-jet]").getAttribute("opacity"),
          covered ? "1" : "0",
        );
        assert.equal(
          await l("[data-bypass]").getAttribute("opacity"),
          covered ? "0" : "1",
        );
        assert.match(
          await l("[data-result]").innerText(),
          covered ? /separates/ : /bypass/,
        );
      };
      await state(false);
      await l('[data-vent-set="1"]').click();
      await state(true);
      await l('[data-vent-set="0"]').press("Enter");
      await state(false);
      await l(".k-deep summary").click();
      assert.match(await l(".k-deep details").innerText(), /10 kW/);
      await l(".k-photo img").scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const img = document.querySelector(".k-photo img");
        return img?.complete && img.naturalWidth > 0;
      });
      await l(".k-photo img").evaluate((img) => img.decode());
      assert.equal(await l(".k-photo [rel=license]").count(), 1);
      await page.goto(guide + "active-aero/");
      for (const [slug, sign] of [
        ["rb22", -1],
        ["macarena", 1],
      ]) {
        await l('.k-pick a[href="../' + slug + '/#example"]').click();
        await page.waitForURL(guide + slug + "/#example");
        await l("[data-sim=primary]").fill("100");
        assert(
          (await l("[data-flap]").getAttribute("transform")).startsWith(
            "rotate(" + sign * 148 + " ",
          ),
        );
      }
      for (const [slug, tip] of [
        ["flex", 215],
        ["mini-drs", 95],
      ]) {
        await page.goto(guide + slug + "/");
        await l("[data-sim=primary]").fill("100");
        assert(
          (await l("[data-bend]").getAttribute("d")).startsWith(
            "M62 " + tip + "Q",
          ),
        );
        await l("[data-reset]").click();
        assert(
          (await l("[data-bend]").getAttribute("d")).startsWith("M62 150Q"),
        );
      }
      await page.setViewportSize({ width: 1920, height: 1080 });
      for (const route of ["", "f-duct/", "constructors/"]) {
        await page.goto(guide + route);
        const offsets = await page.evaluate(() =>
          [".k-read", "#ri-top"].map(
            (sel) => document.querySelector(sel).getBoundingClientRect().left,
          ),
        );
        assert(
          Math.abs(offsets[0] - offsets[1]) < 1 && offsets[0] < 70,
          "Guide aligns with Learn at desktop width",
        );
      }
      await page.setViewportSize({ width: 390, height: 844 });
      console.log(
        engine,
        "F-duct, search aliases, merged case links, photo, wide layouts and opposite wing paths passed.",
      );
      await page.goto(guide + "pit-stop/");
      const slider = l('[data-sim="primary"]');
      for (const [time, name] of [
        [0, "Settle"],
        [0.25, "Loosen"],
        [0.55, "Remove"],
        [0.95, "Fit"],
        [1.4, "Confirm"],
        [1.75, "Release"],
        [2, "Release"],
      ]) {
        await slider.fill(String(time));
        assert((await l(".k-phases .is-now").innerText()).startsWith(name));
      }
      assert.equal(await l(".k-stops li").count(), 3);
      await page.goto(guide + "wake/");
      const input = l('[data-sim="primary"]');
      for (const gap of [1, 3, 8]) {
        await input.fill(String(gap));
        const values = await l(".k-legend span").allTextContents();
        assert.deepEqual(
          values.map((v) => v.split(" ").pop()),
          [33, 48].map((k) => (100 - k * Math.exp(-gap / 2.5)).toFixed(1)),
        );
      }
      console.log(
        engine,
        "Deep links, steering endpoints, back navigation, 12 chart/table comparisons, 7 pit-stop boundaries and 3 wake samples passed.",
      );
    }
    assert.deepEqual(faults, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
