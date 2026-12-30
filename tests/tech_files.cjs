// Run against a frozen private build. TEST_ENGINE selects the Playwright engine.
// AXE_CORE optionally points to a local axe.min.js, never a hosted dependency.
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const files = require("./staged_files.cjs");
const engine = process.env.TEST_ENGINE || "chromium";
const base = "https://private-staging.test/";
const hub = base + "learn/engineering/";
const root = process.env.STAGED_FILES;
assert(root);
const tests = {
  errors: [],
  findings: [],
  scans: 0,
  drawings: 0,
  keys: 0,
  widths: 0,
};
(async () => {
  const browser = await require("playwright")[engine].launch(
    engine === "chromium" ? { executablePath: process.env.LOCAL_CHROME } : {},
  );
  try {
    async function tab(js = true) {
      const p = await browser.newPage({
        reducedMotion: "reduce",
        hasTouch: true,
        javaScriptEnabled: js,
      });
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => tests.errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) tests.errors.push(r.url());
      });
      await p.route("**/*", (r) => {
        const url = new URL(r.request().url());
        if (
          !url.href.startsWith(base) ||
          /\.glb$|\/three\.|\.wasm$/.test(url.pathname)
        )
          tests.errors.push(url.pathname);
        return files(r, base);
      });
      return p;
    }
    const p = await tab();
    const l = (x) => p.locator(x);
    const view = (width) =>
      p.setViewportSize({ width, height: width > 800 ? 1024 : 844 });
    async function scan(slug, theme) {
      if (!process.env.AXE_CORE || engine !== "chromium") return;
      if (!(await p.evaluate(() => !!window.axe)))
        await p.addScriptTag({ path: process.env.AXE_CORE });
      const issues = await p.evaluate(async () =>
        (
          await window.axe.run({
            runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          })
        ).violations.map((issue) => [
          issue.id,
          issue.nodes.slice(0, 2).map((x) => x.target),
        ]),
      );
      if (issues.length) tests.findings.push([slug, theme, issues]);
      tests.scans++;
    }
    // Start in the same strip as the user, on a route that does not load a 3D engine.
    for (const width of [320, 390, 760, 768, 990, 1024, 1440, 2048]) {
      await view(width);
      await p.goto(base + "car/history/");
      const strip = l("#garage-tools");
      const names = await strip.locator("a").allTextContents();
      assert.equal(names.length, 8);
      assert.deepEqual(names.slice(-2), ["History", "Tech Files"]);
      assert.equal(
        await l(
          '#site-nav > .ri-group > a[href$="learn/engineering/"]',
        ).count(),
        0,
      );
      if (width <= 760) await l("#tool-switch").tap();
      await strip.getByRole("link", { name: "Tech Files" }).press("Enter");
      await p.waitForURL(hub);
      assert.equal((await l("h1").textContent()).trim(), "Tech Files");
      assert.equal(await l(".tf-cover").count(), 8);
      assert.equal(
        await strip.locator("[aria-current=page]").innerText(),
        "Tech Files",
      );
      if (width <= 760)
        assert.match(await l("#tool-switch").innerText(), /Tech Files/);
      await l("#ri-open").click();
      for (const phrase of ["Engineering guide", "Tech Files"]) {
        await l("#ri-search").fill(phrase);
        const result = l("#ri-results a").first();
        assert.equal(await result.getAttribute("href"), hub);
        assert.equal(await result.innerText(), "Tech Files");
      }
      await p.keyboard.press("Escape");
    }
    const slugs = fs
      .readdirSync(path.join(root, "learn/engineering/"))
      .filter((s) =>
        fs.existsSync(path.join(root, "learn/engineering/", s, "index.html")),
      )
      .filter((s) =>
        fs
          .readFileSync(
            path.join(root, "learn/engineering/", s, "index.html"),
            "utf8",
          )
          .includes('id="tf-plate"'),
      );
    assert.equal(slugs.length, 37);
    const plate = l('[aria-controls="tf-plate"]');
    const diagram = l('[aria-controls="tf-diagram"]');
    for (const slug of slugs) {
      const url = hub + slug + "/";
      await p.goto(url);
      assert.equal(
        await l("#garage-tools [aria-current=location]").textContent(),
        "Tech Files",
      );
      assert(await l("#tf-diagram").isVisible());
      assert(await l("#tf-plate").isHidden());
      if (slug === "f-duct") await l('[data-vent-set="1"]').click();
      if (slug === "das") await l('[data-set="100"]').click();
      if (slug === "pit-stop") await l("[data-play]").click();
      await plate.press("Enter");
      assert.equal(p.url(), url + "#blueprint");
      assert.equal(await plate.getAttribute("aria-pressed"), "true");
      assert(await l("#tf-diagram").isHidden());
      assert(await l("#tf-plate").isVisible());
      if (slug === "pit-stop")
        assert.equal(await l("[data-play]").textContent(), "Play");
      const keys = l(".tf-key a");
      if (await keys.count()) {
        const img = l(".tf-drawing img");
        assert(
          await img.evaluate(async (x) => {
            await x.decode();
            return x.naturalWidth === 760 && x.naturalHeight === 420;
          }),
        );
        assert.deepEqual(
          await l(".tf-drawing a").evaluateAll((els) =>
            els.map((e) => e.getAttribute("href")),
          ),
          await keys.evaluateAll((els) =>
            els.map((e) => e.getAttribute("href")),
          ),
        );
        tests.keys += await keys.count();
        tests.drawings++;
      } else assert(await l(".tf-floor").isVisible());
      for (const [width, theme] of [
        [320, "light"],
        [390, "light"],
        [768, "dark"],
        [1440, "dark"],
      ]) {
        await view(width);
        const problems = await p.evaluate(async (theme) => {
          document.documentElement.dataset.theme = theme;
          await document.fonts.ready;
          const bad = [];
          if (document.documentElement.scrollWidth > innerWidth + 1)
            bad.push("page");
          for (const item of document.querySelectorAll(
            ".tf-key a, .tf-views button,.tf-source a",
          )) {
            const r = item.getBoundingClientRect();
            if (
              r.height < 43.9 ||
              r.width < 43.9 ||
              r.left < 0 ||
              r.right > innerWidth + 1 ||
              item.scrollWidth > item.clientWidth + 1
            )
              bad.push(item.textContent);
          }
          const img = document.querySelector(".tf-drawing img");
          if (img) {
            const a = img.getBoundingClientRect(),
              b = document
                .querySelector(".tf-drawing svg")
                .getBoundingClientRect();
            if (
              ["left", "top", "height", "width"].some(
                (k) => Math.abs(a[k] - b[k]) > 1,
              )
            )
              bad.push("marker alignment");
          }
          return bad;
        }, theme);
        assert.deepEqual(
          problems,
          [],
          slug + " at " + width + "px " + JSON.stringify(problems),
        );
        tests.widths++;
        if (width === 390 || width === 1440) await scan(slug, theme);
      }
      await diagram.press("Space");
      assert.equal(p.url(), url + "#example");
      if (slug === "f-duct")
        assert.equal(await l("[data-jet]").getAttribute("opacity"), "1");
      if (slug === "das")
        assert.equal(
          await l('[data-set="100"]').getAttribute("aria-pressed"),
          "true",
        );
    }
    await view(390);
    const link = hub + "brake-duct/#blueprint";
    await p.goto(link);
    assert(await l("#tf-plate").isVisible());
    await l(".tf-drawing a").nth(1).tap();
    await p.waitForURL(base + "car/blueprint/parts/#part-caliper-lf");
    await l("#part-caliper-lf.is-current").waitFor();
    await p.goBack();
    assert.equal(p.url(), link);
    assert(await l("#tf-plate").isVisible());
    await l(".tf-key a").last().press("Enter");
    await p.waitForURL(base + "car/blueprint/parts/#part-pads-lf");
    await l("#part-pads-lf.is-current").waitFor();
    await p.goto(hub + "das/#blueprint");
    await l(".tf-source a").first().tap();
    await l("#fig-reader[open] #suspension").waitFor();
    const offline = await tab(false);
    await offline.goto(hub + "f-duct/#blueprint");
    assert(await offline.locator("#tf-plate").isVisible());
    assert(await offline.locator("#tf-diagram").isVisible());
    assert(await offline.locator(".tf-views").isHidden());
    console.log(
      JSON.stringify({
        engine,
        version: browser.version(),
        examples: slugs.length,
        ...tests,
      }),
    );
    assert.deepEqual(tests.errors, []);
    assert.deepEqual(tests.findings, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
