const assert = require("node:assert/strict"),
  path = require("node:path"),
  fs = require("node:fs");
const engine = process.env.LEARN_BROWSER || "chromium";
const base = "https://vivekp088.github.io/f1-race-intelligence/";
const root = path.resolve(process.env.STAGED_FILES || path.resolve(__dirname, "../dist/pages"));
const course = require("../site/learn/course.json");
(async () => {
  const browser = await require("playwright")[engine].launch({
    executablePath:
      engine === "chromium" ? process.env.LOCAL_CHROME || undefined : process.env.TEST_ENGINE_PATH || undefined,
  });
  try {
    const reader = await browser.newPage({
      javaScriptEnabled: false,
      viewport: { width: 320, height: 720 },
    });
    for (const slug of Object.keys(
      require("../site/learn/articles.json"),
    ).filter((s) => !["terms", "sources"].includes(s))) {
      await reader.goto(
        require("node:url").pathToFileURL(
          path.join(root, "learn", slug, "index.html"),
        ).href,
      );
      assert.ok(
        (await reader.locator("article").innerText()).length > 500,
        slug,
      );
      assert.ok(await reader.locator("article details a").count(), slug);
      assert.equal(await reader.locator("article .lesson-plate svg[aria-label]").count(),1,slug);
      assert.equal(await reader.locator('article a[href*="view=director"]').count(),1,slug);
    }
    for (const route of [...course.map(l => "practice/" + l.slug), "watch-along"]) {
      const file = path.join(root, "learn", route, "index.html");
      await reader.goto(require("node:url").pathToFileURL(file).href);
      assert.equal(await reader.locator("main h1").count(), 1, route);
      assert.ok((await reader.locator("main > p").innerText()).length > 50, route);
      await reader.locator(".lesson-check summary").click();
      assert.ok(await reader.locator(".lesson-check p").first().isVisible(), route);
      assert.ok(await reader.locator("#lesson-controls").isHidden(), route);
      assert.ok(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route);
    }
    await reader.close();
    for (const width of [320, 390, 768, 1024, 1170, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 830 },
        colorScheme: width === 390 || width === 1024 ? "light" : "dark",
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(6500);
      await page.route("**/*", async (r) => {
        const u = r.request().url();
        if (!u.startsWith(base)) {
          if (/googletagmanager|clarity\.ms|google-analytics/.test(u))
            errors.push("unexpected analytics");
          return r.abort();
        }
        const file = new URL(u).pathname.slice(new URL(base).pathname.length);
        const asset = path.resolve(
          root,
          file + (!file || file.endsWith("/") ? "index.html" : ""),
        );
        if (!asset.startsWith(root + path.sep) || !fs.existsSync(asset)) {
          if (file.startsWith("learn/")) errors.push(file);
          return r.abort();
        }
        await r.fulfill({ path: asset });
      });
      if (width === 320) {
        const data = base + "learn/course.json";
        await page.route(data, r => r.abort());
        await page.goto(base + "learn/practice/strategy/");
        await page.locator("#status").filter({ hasText: "Interactive tools could not load" }).waitFor();
        assert.equal(await page.locator("main h1").innerText(), course.find(l => l.slug === "strategy").hook);
        await page.unroute(data);
      }
      async function fit(name) {
        await page.evaluate(() => document.fonts.ready);
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        assert.ok(extra <= 1, width + " " + name + " overflow " + extra);
        if (process.env.SHOTS && [320, 1440].includes(width))
          await page.screenshot({
            path: process.env.SHOTS + "/" + name + width + ".png",
          });
        if (process.env.AXE && width === 390) {
          await page.addScriptTag({ path: process.env.AXE });
          const violations = await page.evaluate(async () =>
            (await axe.run(document.querySelector("main"))).violations.map(
              (v) => [v.id, v.nodes[0].target],
            ),
          );
          if (violations.length)
            console.log("axe", name, JSON.stringify(violations));
        }
      }
      await page.goto(base);
      await page.waitForSelector("#lights");
      assert.ok(
        (await page.getAttribute("#full", "href")).startsWith("calendar.html"),
      );
      if (width === 390) {
        const modified = fs
          .readFileSync(path.join(root, "index.html"), "utf8")
          .replace(
            '"features":"analyze.html"',
            '"features":"https://example.invalid/"',
          );
        assert.ok(modified.includes('"features":"https://example.invalid/"'));
        await page.route(
          base + "?modified",
          (r) => r.fulfill({ contentType: "text/html", body: modified }),
          { times: 1 },
        );
        await page.goto(base + "?modified#features");
        await page.waitForSelector("#lights");
        assert.equal(page.url(), base + "?modified#features");
      }
      await page.goto(base + "learn/first-race/");
      const lap = page.locator("#tour-lap");
      await lap.waitFor({ state: "visible" });
      assert.equal(await page.locator(".pair-clock strong").first().innerText(), "1:32.291");
      await lap.press("Home");
      assert.equal(await lap.inputValue(), "1");
      assert.ok(await page.locator(".lap-knob button").first().isDisabled());
      await lap.press("End");
      assert.equal(await lap.inputValue(), "53");
      assert.ok(await page.locator(".lap-knob button").last().isDisabled());
      assert.match(await page.getAttribute(".lap-demo a", "href"), /lap=53&drivers=VER,NOR/);
      await fit("lap lesson");
      await page.goto(base + "learn/tyres/");
      assert.equal(await page.locator(".tread i").count(), 5);
      assert.match(await page.innerText(".tyre-guide"), /32 laps/);
      await page.click(".tyre-guide summary");
      await fit("dimensions");
      // Controls can overlap while the page itself still fits the viewport.
      assert.ok(await page.locator(".scrub").evaluate(group => {
        const [first, second, slider] = Array.from(group.querySelectorAll("select,input"),
          el => el.getBoundingClientRect());
        return first.width > 80 && first.right <= second.left &&
          (second.right <= slider.left || second.bottom <= slider.top);
      }), "Separate driver and lap controls at " + width);
      if (width === 390 || width === 1440) {
        assert.match(await page.innerText("#lap-text"), /0.378/);
        await page.press("#run-lap", "Home");
        assert.match(await page.innerText("#lap-text"), /differ/);
        await page.selectOption("#second-run", "SAI");
        await page.press("#run-lap", "End");
        assert.ok(await page.isHidden("#run-replay"));
        await page.goto(base + "learn/research/");
        await page.getByRole("button", { name: "Engines", exact: true }).click();
        assert.ok(await page.locator('[data-kind="Engines"]:visible').count());
        assert.equal(await page.locator('[data-kind]:visible:not([data-kind="Engines"])').count(), 0);
        await page.press("#drag-trade", "End");
        assert.match(await page.innerText("#trade-answer"), /slower/);
        await fit("research");
        await page.goto(base + "learn/facts/");
        assert.equal(await page.locator(".engineering-grid article").count(), 8);
        await fit("facts");
      }
      if (width === 1440) {
        await page.setViewportSize({width: 2048, height: 1070});
        await page.goto(base + "learn/history/");
        assert.ok(await page.locator(".reader.paired").evaluate(e => e.clientWidth >= innerWidth * 0.9));
        await fit("wide article");
        await page.setViewportSize({width, height: 900});
      }
      await page.goto(base + "learn/");
      await page.waitForSelector(".catalogue a");
      await fit("learn");
      assert.equal(await page.locator(".catalogue a[data-find]").count(), 15);
      assert.equal(await page.locator(".catalogue a[data-activity]").count(), 6);
      await page.fill("#find", "undercut");
      assert.ok((await page.locator(".catalogue a[data-find]:visible").count()) >= 1);
      assert.equal(await page.locator(".catalogue section:visible:not(:has(a[data-find]:visible))").count(), 0);
      await page.goto(base + "?city=chicago&round=3#world-times");
      await page.waitForSelector(".race-card");
      assert.equal(await page.inputValue("#race-zone"), "chicago");
      await fit("calendar");
      for (const dest of ["analyze.html", "explore.html", "resources.html"]) {
        await page.goto(base + dest);
        await fit(dest);
      }
      await page.goto(base + "learn/practice/first-race/");
      assert.equal(await page.locator("footer a[href^=\"../resources.html\"]").first().getAttribute("href"), "../resources.html#resources");
      await page.waitForSelector(".bench");
      await page.click("#mode");
      for (const slug of [
        "glossary",
        ...course.map((l) => l.slug),
        "watch-along",
      ]) {
        await page.goto(base + "learn/" + slug + "/");
        if (slug !== "glossary" && slug !== "watch-along") {
          await page.waitForSelector("article aside");
          await fit("article-" + slug);
          await page.goto(base + "learn/practice/" + slug + "/");
        }
        if (slug === "glossary") await page.waitForSelector(".catalogue");
        else {
          await page.waitForSelector(".bench select,.bench input");
          assert.equal(await page.locator("main h1").count(), 1, slug);
          assert.equal(await page.locator("main .lesson-check").count(), 1, slug);
          assert.equal(
            await page.getAttribute("#mode", "aria-pressed"),
            "true",
          );
          if (slug === "first-race") {
            await page.locator(".bench button").first().focus();
            await page.keyboard.press("Enter");
            assert.match(await page.innerText(".read:not(:empty)"), /P3/);
            await page.getByText("Mark reviewed", { exact: true }).click();
          }
          if (slug === "engineer") {
            await page.waitForSelector("textarea");
            await page.fill("textarea", "Risk of traffic");
            const download = page.waitForEvent("download");
            await page.getByText("Download call").click();
            const f = await download;
            assert.match(
              fs.readFileSync(await f.path(), "utf8"),
              /Risk of traffic/,
            );
          }
          if (slug === "telemetry")
            assert.match(await page.innerText(".bench"), /RPM/);
          if (slug === "watch-along")
            await page.waitForSelector(".bench details");
        }
        await fit(slug);
      }
      if (width === 320 || width === 1440) {
        for (const id of [10014, 9693, 10006]) {
          await page.selectOption(".bench select", String(id));
          await page.waitForSelector(".bench details");
          await page.getByText("Guided replay", { exact: true }).click();
          await page.waitForSelector("#jump option", { state: "attached" });
          await page.selectOption("#jump", { label: "Lap 22" });
          await page.waitForFunction(() =>
            document.querySelector("#watchNote").textContent.includes("Lap 22"),
          );
          await fit("replay" + id);
          await page.getByText("Back to Watch along").click();
          await page.waitForSelector(".bench details");
          assert.equal(await page.inputValue(".bench select"), String(id));
        }
      }
      await page.goto(base + "resources.html");
      assert.equal(await page.locator('#demos a[href^="replay.html"]:visible').count(), 3);
      await page.goto(base + "learn/");
      await page.waitForSelector(".catalogue");
      const steps = page.locator(".academy section");
      assert.deepEqual(await steps.locator("small").allTextContents(),
        Array.from({length:6}, (_, i) => "Step " + (i+1) + " of 6"));
      assert.equal(await steps.locator(".lesson-goal").count(), 6);
      assert.equal(await steps.locator("[data-activity]").count(), 6);
      assert.ok(
        await page.evaluate(() =>
          JSON.parse(localStorage.getItem("ri-course")).done.includes(
            "first-race",
          ),
        ),
      );
      if (width === 390) {
        await page.goto(base + "learn/engineer/#tunnel");
        assert.equal(await page.locator(".wind-budget tbody tr").count(), 11);
        await page.goto(base + "learn/strategy/#simulation");
        const result = page.locator(".pit-math output");
        assert.match(await result.innerText(), /0.3 s ahead/);
        const traffic = page.locator(".pit-math input").last();
        await traffic.press("End");
        assert.match(await result.innerText(), /4.3 s behind/);
        await traffic.press("Home");
        for (let step = 0; step < 7; step++) await traffic.press("ArrowRight");
        assert.match(await result.innerText(), /level at pit exit/);
      }
      assert.deepEqual(errors, []);
      console.log(engine, width, "passed");
      if (width === 390) {
        const releases = require("../data/lab-releases.json");
        const index = page;
        await index.goto(base);
        assert(await index.locator('a[href*="labs/"]').count()>0);
        if (!releases.length) {
          await index.goto(base+"labs/?lab=TEL-01");
          await index.waitForFunction(()=>document.querySelector("#launchTitle")?.textContent==="Lap delta");
          assert.match(await index.innerText("#launchTitle"), /lap delta/i);
          assert.equal(await index.locator("#bench").count(),0);
        } else {
          await index.goto(base+"labs/");
          await index.waitForSelector("#quick");
          for (const href of await index.locator('a[href*="lab="]:not([data-soon])').evaluateAll(els=>els.map(el=>el.href)))
            assert(releases.some(row=>row.id===new URL(href).searchParams.get("lab")),href);
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
