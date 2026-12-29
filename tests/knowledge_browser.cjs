// Exercise built static bytes without contacting external services.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve(process.env.STAGED_FILES || "dist/pages"),
  base = "https://private-staging.test/",
  dir = "learn/engineering/",
  engine = process.env.TEST_ENGINE || "chromium";
const shots = process.env.GUIDE_SHOTS,
  axe = process.env.AXE_CORE,
  errors = [],
  findings = [],
  times = [];
(async () => {
  const b = await require("playwright")[engine].launch({
    executablePath:
      engine === "chromium"
        ? process.env.LOCAL_CHROME
        : process.env.TEST_ENGINE_PATH,
  });
  try {
    const page = await b.newPage({
      viewport: { width: 1440, height: 980 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.origin !== new URL(base).origin) return route.abort();
      const p = path.resolve(
        root,
        decodeURIComponent(u.pathname.slice(1)),
        u.pathname.endsWith("/") ? "index.html" : "",
      );
      return p.startsWith(root + path.sep) && fs.existsSync(p)
        ? route.fulfill({ path: p })
        : route.fulfill({ status: 404, body: "Missing" });
    });
    const visit = async (slug) => {
      await page.goto(base + dir + (slug ? slug + "/" : ""));
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator("main h1").count(), 1, slug);
      assert.equal(
        await page.locator("nav[aria-label=Breadcrumb]").count(),
        1,
        slug,
      );
      times.push(
        await page.evaluate(
          () => performance.getEntriesByType("navigation")[0].duration,
        ),
      );
    };
    const widths = async (slug, w) => {
      await page.setViewportSize({ width: w, height: w > 740 ? 980 : 844 });
      const d = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (d > 1) errors.push([slug, w, d]);
    };
    const snap = async (slug, w, theme) => {
      if (!shots || engine !== "chromium") return;
      await page.waitForTimeout(190);
      await page.screenshot({
        path: path.join(
          shots,
          (slug || "index") + "-" + w + "-" + theme + ".png",
        ),
      });
    };
    const audit = async (slug, theme) => {
      if (!axe || engine !== "chromium") return;
      if (!(await page.evaluate(() => !!window.axe)))
        await page.addScriptTag({ path: axe });
      const result = await page.evaluate(async () =>
        (
          await window.axe.run("main", {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((v) => [
          v.id,
          v.impact,
          v.nodes.map((n) => [n.target, n.failureSummary]).slice(0, 3),
        ]),
      );
      if (result.length) findings.push({ slug, theme, result });
    };
    await visit("");
    await page.locator("#k-search").fill("DAS");
    assert(await page.locator('.k-index a[href="./das/"]').isVisible());
    await page.locator("#k-search").fill("xyzzy");
    assert.equal(await page.locator(".k-index a:visible").count(), 0);
    const slugs = await page
      .locator(".k-index a")
      .evaluateAll((els) => els.flatMap((x) => x.dataset.examples.split(" ")));
    assert.equal(slugs.length, 47);
    assert.equal(new Set(slugs).size, 47);
    for (const slug of ["", ...slugs]) {
      await visit(slug);
      if (slug) {
        assert.equal(
          await page.locator("[data-topic]").getAttribute("data-topic"),
          slug,
        );
        const solution = page.locator(".k-deep details");
        await solution.locator("summary").click();
        assert(await solution.locator("p").first().isVisible(), slug);
        const photo = page.locator("figure.k-photo img");
        if (await photo.count()) {
          await photo.scrollIntoViewIfNeeded();
          await page.waitForFunction(() => {
            const img = document.querySelector(".k-photo img");
            return img?.complete && img.naturalWidth > 0;
          });
          await photo.evaluate((img) => img.decode());
          assert(
            await photo.evaluate((img) => img.naturalWidth > 0 && !!img.alt),
          );
        }
      }
      const advanced = [
        "",
        "das",
        "f-duct",
        "rb22",
        "alignment",
        "decisions",
        "pit-stop",
        "differential",
        "constructors",
        "suppliers",
        "lineage",
        "economics",
        "ford",
        "freight",
        "signals",
        "wake",
        "balance",
        "safety",
      ].includes(slug);
      for (const w of [320, 390, 768, 1440, 1600, 1920, 2560])
        await widths(slug, w);
      if (advanced) {
        await snap(slug, 1440, "dark");
        await audit(slug, "dark");
      }
      if (slug === "constructors") {
        const sel = (key) => page.locator('[data-key="' + key + '"]');
        await sel("season").selectOption("2009");
        assert((await page.locator("tbody").textContent()).includes("Brawn"));
        await page.getByRole("button", { name: "Brawn", exact: true }).click();
        assert(
          (await page.locator("[data-summary]").textContent()).includes(
            "47.1%",
          ),
        );
        await sel("decade").selectOption("1960");
        assert.equal(await page.locator("tbody tr").count(), 0);
        await page.locator("[data-history-reset]").click();
        assert.equal(await page.locator("tbody tr").count(), 11);
        await sel("engine").selectOption("Mercedes");
        assert.equal(await page.locator("tbody tr").count(), 4);
        await page.locator("[data-history-reset]").click();
      }
      if (slug === "suppliers") {
        await page.locator("[data-key=season]").selectOption("2024");
        assert(
          (await page.locator("[data-records]").textContent()).includes(
            "Honda RBPT",
          ),
        );
        await page.locator("[data-history-reset]").click();
        assert.equal(await page.locator(".k-map").count(), 5);
      }
      if (slug === "lineage") {
        await page.locator("[data-key=family]").selectOption("3");
        assert(
          (await page.locator("[data-family]:visible").textContent()).includes(
            "Jordan",
          ),
        );
      }
      if (slug === "economics") {
        const damage = page.locator("[data-damage]");
        await damage.focus();
        await damage.press("End");
        assert(
          (
            await page.locator("[data-cost] [role=status]").textContent()
          ).includes("over"),
        );
        await page.locator("[data-cost-reset]").click();
        assert(
          (
            await page.locator("[data-cost] [role=status]").textContent()
          ).includes("$0.6m left"),
        );
      }
      const slide = page.locator("[data-sim=primary]");
      if (await slide.count()) {
        await slide.focus();
        await slide.press("End");
        assert.equal(await slide.inputValue(), await slide.getAttribute("max"));
        assert((await page.locator("[data-result]").textContent()).length > 4);
        const play = page.locator("[data-play]");
        if (await play.count()) {
          await play.click();
          await page.waitForTimeout(390);
          await play.click();
          assert.equal(await play.textContent(), "Play");
          assert(Number(await slide.inputValue()) > 0);
        }
        if (await page.locator(".k-controls select").count())
          await page.locator(".k-controls select").selectOption({ index: 1 });
        await page.locator("[data-reset]").click();
        assert.equal(
          await slide.inputValue(),
          await slide.getAttribute("value"),
        );
      }
      if (slug === "decisions") {
        const q = page.locator("[data-decisions] input");
        await q.fill("Russell");
        assert.equal(await page.locator("[data-case]:visible").count(), 2);
        await page.locator("[data-decisions] select").selectOption("2021");
        assert.equal(await page.locator("[data-case]:visible").count(), 1);
        await page.locator("[data-case]:visible summary").click();
      }
      if (slug === "freight") {
        await page.locator("[data-legs] select").selectOption("2");
        assert.equal(await page.locator("[data-leg]:visible").count(), 1);
      }
      if (advanced) {
        await page.evaluate(() => {
          document.documentElement.dataset.theme = "light";
          window.scrollTo(0, 0);
        });
        await widths(slug, 390);
        await snap(slug, 390, "light");
        await audit(slug, "light");
      }
    }
    await page.goto(base + "learn/");
    await page.fill("#find", "Dual Axis");
    assert(
      await page.locator('.k-hits a[href="engineering/das/"]').isVisible(),
    );
    console.log(
      JSON.stringify({
        engine,
        version: b.version(),
        pages: slugs.length + 1,
        widths: [320, 390, 768, 1440, 1600, 1920, 2560],
        errors,
        findings,
        localP95ms: times.sort((a, b) => a - b)[
          Math.floor(times.length * 0.95)
        ],
      }),
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(findings, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
