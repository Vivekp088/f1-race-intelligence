// End-to-end test of the static build. Use STAGED_FILES on a private build.
const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const base = "https://private-staging.test/",
  sheet = base + "car/blueprint/";
const pw = require("playwright"),
  engine = process.argv[2] || "chromium";
const marker = process.env.G;
assert(process.env.STAGED_FILES);
(async () => {
  const browser = await pw[engine].launch(
    engine === "chromium"
      ? {
          executablePath: process.env.LOCAL_CHROME,
          args: ["--enable-unsafe-swiftshader"],
        }
      : {},
  );
  const problems = [],
    requests = [];
  let scans = 0,
    count = 0;
  try {
    async function newpage(width, js = true) {
      const p = await browser.newPage({
        viewport: { width, height: 875 },
        hasTouch: true,
        reducedMotion: "reduce",
        javaScriptEnabled: js,
      });
      p.setDefaultTimeout(16000);
      await p.route("**/*", (r) => require("./staged_files.cjs")(r, base));
      p.on("pageerror", (e) => problems.push(e.message));
      p.on("response", (r) => {
        if (r.status() > 399) problems.push(r.url());
      });
      p.on("request", (r) => requests.push(new URL(r.url()).pathname));
      return p;
    }
    async function fit(p) {
      await p.evaluate(() => document.fonts.ready);
      const bad = await p.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            ".fig-rail a span,.fig-actions button,.fig-note h3,.fig-text p,.fig-bar button,#fig-reader,#ri-top,#fig-slot",
          ),
        )
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.tagName + "#" + e.id + "." + e.className),
      );
      assert.deepEqual(bad, []);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      count++;
    }
    async function check(p) {
      if (!process.env.AXE_CORE) return;
      if (!(await p.evaluate(() => !!window.axe)))
        await p.addScriptTag({ path: process.env.AXE_CORE });
      const res = await p.evaluate(async () =>
        (
          await axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((v) => [
          v.id,
          v.nodes
            .slice(0, 3)
            .map((n) => [n.target, n.failureSummary.slice(0, 110)]),
        ]),
      );
      if (res.length) problems.push([p.url(), res]);
      scans++;
    }
    for (const w of [
      320, 390, 768, 820, 821, 1024, 1160, 1161, 1221, 1261, 1321, 1440, 1920,
    ]) {
      const p = await newpage(w);
      await p.goto(sheet);
      await fit(p);
      assert.equal(
        await p.locator(".ri-guide-main,.ri-guide-short,canvas").count(),
        0,
      );
      assert.equal(await p.locator("[data-fig]").count(), 12);
      assert.equal(await p.locator(".fig-ends figure").count(), 2);
      for (const v of ["profile", "plan", "cutaway"]) {
        await p.locator('[data-proj="' + v + '"]').tap();
        assert.equal(
          await p.locator(".fig-view:visible").getAttribute("data-projection"),
          v,
        );
        assert.equal(await p.locator(".fig-view:visible circle").count(), 12);
        await fit(p);
      }
      if ([320, 390, 768, 1440].includes(w)) {
        await check(p);
        await p.locator('[data-fig="0"]').focus();
        await p.keyboard.press("Enter");
        assert.equal(
          await p.locator("#fig-reader:visible h3").textContent(),
          "Front wing",
        );
        for (let i = 0; i < 12; i++) {
          const n = p.locator("#fig-slot [data-id]");
          assert.equal(await n.getAttribute("data-id"), String(i));
          assert.equal(
            await n.locator(".fig-lookup a").count(),
            [3, 9].includes(i) ? 2 : 3,
          );
          assert.equal(await n.locator(".fig-text nav a").count(), 1);
          await fit(p);
          if (i === 7) await check(p);
          await p.tap('[data-step="1"]');
        }
        await p.tap('[data-step="-1"]');
        assert.equal(await p.locator("#fig-slot h3").textContent(), "Gearbox");
        await p.keyboard.press("Escape");
        await p.waitForSelector("#fig-reader", { state: "hidden" });
        await p.waitForFunction(
          () => document.activeElement.dataset.fig === "0",
        );
        await p.locator('[data-fig="7"]').tap();
        assert(p.url().endsWith("#brake"));
        await p.reload();
        await p.waitForSelector("#fig-reader:visible");
        assert.equal(
          await p.locator("#fig-slot h3").textContent(),
          "Carbon brakes",
        );
        await p.tap("#fig-close");
        if (marker && engine == "chromium" && w === 390)
          await p
            .locator(".fig-board")
            .screenshot({ path: marker + "/shots/mobile-key.png" });
        await p.goto(base + "car/?view=blueprint#benchCar");
        await p.waitForURL(sheet);
        if (w <= 390) {
          await p.tap("#nav-toggle");
          assert.equal(
            await p.locator("div.ri-compact a.ri-in-guide:visible").count(),
            2,
          );
          await p.locator("[data-section=Garage] a.ri-in-guide:visible").tap();
        } else if (w === 1440) {
          await p.click('summary[aria-label="Learn destinations"]');
          await p.locator("[data-section=Learn] a.ri-in-guide:visible").click();
        }
        if (w !== 768) await p.waitForURL(base + "learn/engineering/");
      }
      await p.close();
    }
    const off = await newpage(390, false);
    await off.goto(base + "car/");
    await off.locator("a.sheet-link").tap();
    await off.waitForURL(sheet);
    assert.equal(await off.locator(".fig-note:visible").count(), 12);
    await off.locator('[data-fig="11"]').tap();
    assert(off.url().endsWith("#gearbox"));
    await off.close();
    const finder = await newpage(390);
    await finder.goto(sheet);
    assert(!requests.some((s) => s.includes("/components/")));
    await finder.locator('.draft-head [href="parts/"]').tap();
    await finder.waitForURL(sheet + "parts/");
    await finder.locator(".pi-card.is-current").waitFor();
    await fit(finder);
    await check(finder);
    const before = new Set(requests.filter((s) => s.includes("/components/")));
    assert(before.size <= 1, "Inactive drawings transferred: " + before.size);
    const inspected = await finder.evaluate(async () => {
      const list = Array.from(document.querySelectorAll("#pi-list a"));
      const ids = new Set();
      for (const link of list) {
        link.click();
        const card = document.querySelector(".pi-card.is-current");
        if (
          !card ||
          link.hash !== "#" + card.id ||
          link.getAttribute("aria-current") !== "true"
        )
          throw Error(link.textContent);
        const image = card.querySelector(".pi-drawing img");
        image.loading = "eager";
        await image.decode();
        if (
          image.naturalWidth !== 640 ||
          image.naturalHeight !== 360 ||
          !card.querySelector(".pi-map svg circle") ||
          card.scrollWidth > card.clientWidth + 1
        )
          throw Error("invalid plate " + card.id);
        ids.add(card.id);
      }
      return ids.size;
    });
    assert.equal(inspected, 137);
    await finder.waitForFunction(
      () =>
        location.hash ===
        document.querySelector("#pi-list [aria-current]").hash,
    );

    await finder.fill("#pi-search", "caliper");
    assert.equal(await finder.locator("#pi-list a:visible").count(), 4);
    await finder.tap("#pi-next");
    assert.equal(
      await finder.locator(".is-current h2").innerText(),
      "Left rear caliper",
    );
    await finder.locator("#pi-list a[aria-current]").press("ArrowDown");
    assert.equal(
      await finder.locator(".is-current h2").innerText(),
      "Right front caliper",
    );
    await finder.waitForURL(sheet + "parts/#part-caliper-rf");
    await finder.reload();
    await finder.waitForSelector("#part-caliper-rf.is-current");
    await finder.selectOption("#pi-filter", "brakes");
    assert.equal(await finder.locator("#pi-list a:visible").count(), 20);
    await finder.fill("#pi-search", "<img src=x>");
    assert(await finder.isVisible("#pi-empty"));
    await check(finder);
    await finder.tap("#pi-empty button");
    assert.equal(await finder.locator("#pi-list a:visible").count(), 137);
    await finder.fill("#pi-search", "mgu k");
    assert.equal(await finder.locator(".is-current h2").textContent(), "MGU-K");
    await finder.setViewportSize({ width: 1440, height: 890 });
    await fit(finder);
    await check(finder);
    await finder.close();
    const plain = await newpage(320, false);
    await plain.goto(sheet + "parts/#part-gear-8");
    assert.equal(
      await plain.locator(".pi-card:visible h2").innerText(),
      "Gear pair 8",
    );
    await plain.locator('[href="#part-turbine"]').tap();
    assert.equal(
      await plain.locator(".pi-card:visible h2").innerText(),
      "Exhaust turbine",
    );
    await plain.close();
    console.log(
      engine,
      "directory",
      inspected,
      "drawings, search, keyboard, deep links and scriptless selection passed",
    );
    const heavy = requests.filter((p) =>
      /\.glb$|three\.|\/car\.js$|bodywork\.js|driveline\.mjs|cinematic|ri25/i.test(
        p,
      ),
    );
    assert.deepEqual(heavy, []);
    console.log(
      JSON.stringify({
        engine,
        version: browser.version(),
        layouts: count,
        scans,
        heavy,
        problems,
      }),
    );
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
