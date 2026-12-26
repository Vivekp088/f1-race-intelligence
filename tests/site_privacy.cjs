// Run after scripts/build_site.py using Playwright. No analytics leave the browser.
const { chromium } = require("playwright");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = "https://vivekp088.github.io/f1-race-intelligence/";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME || undefined,
  });
  try {
    for (const width of [320, 390, 768, 1280, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 780 },
        serviceWorkers: "block",
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(6000);
      const hits = [],
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/*", async (route) => {
        const url = route.request().url();
        if (!url.startsWith(base)) {
          if (/googletagmanager|analytics|clarity\.ms/.test(url))
            hits.push(url);
          return route.fulfill({
            body: "",
            contentType: "application/javascript",
          });
        }
        const rel = new URL(url).pathname.slice(new URL(base).pathname.length);
        const file = path.join(
          __dirname,
          "../dist/pages",
          rel.endsWith("/") || !rel ? rel + "index.html" : rel,
        );
        await route.fulfill({ path: file });
      });
      const control = (name) => p.getByRole("button", { name, exact: true });
      await p.addInitScript(() =>
        localStorage.setItem("vp-analytics-consent-portfolio-v3", "yes"),
      );
      // The dashboard used to move down by a full row after its scripts loaded.
      for (const routeName of ["replay.html", "studio.html", "app/"]) {
        let resume;
        const pending = new Promise(resolve => { resume = resolve; });
        const delayShell = async route => {
          await pending;
          await route.fallback();
        };
        const shell = "**/evolution/shell.js*";
        await p.route(shell, delayShell);
        const header = p.locator("#ri-top");
        let initial;
        try {
          await p.goto(base + routeName, { waitUntil: "commit" });
          await header.waitFor({ state: "attached" });
          initial = await header.evaluate(el => {
            const host = document.querySelector("#vp-privacy-host");
            if (document.readyState === "complete" || !host || host.getBoundingClientRect().bottom > el.getBoundingClientRect().top) return -1;
            return el.getBoundingClientRect().top;
          });
        } finally {
          resume();
        }
        await p.waitForLoadState("load");
        await p.unroute(shell, delayShell);
        assert(initial >= 44, routeName + " must reserve the first-visit row");
        assert.equal(await header.evaluate(el => el.getBoundingClientRect().top), initial);
        assert.equal(hits.length, 0);
      }
      // Delay a deferred script. The first-visit panel must precede the masthead
      // even before DOMContentLoaded, with the skip link still first.
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      await p.route("**/evolution/navigation.js*", async (route) => {
        await gate;
        await route.fallback();
      });
      await p.goto(base, { waitUntil: "commit" });
      let top;
      try {
        await p.locator("header.mast").waitFor({ state: "attached" });
        top = await p.evaluate(() => {
          const h = document.querySelector("#vp-privacy-host");
          if (
            !h ||
            !h.previousElementSibling?.matches(".jumpContent") ||
            h.getBoundingClientRect().height < 44 ||
            document.readyState === "complete"
          )
            return -1;
          return document.querySelector("header.mast").getBoundingClientRect()
            .top;
        });
      } finally {
        release();
      }
      await p.waitForLoadState("load");
      assert(top > 0, "reserve consent space before deferred scripts finish");
      assert.equal(
        await p
          .locator("header.mast")
          .evaluate((el) => el.getBoundingClientRect().top),
        top,
      );
      const host = p.locator("#vp-privacy-host");
      assert(await control("Decline").isVisible());
      assert(
        await host.evaluate(
          (h) =>
            h.getBoundingClientRect().bottom <=
            document.querySelector("main").getBoundingClientRect().top,
        ),
      );
      assert(await host.evaluate((h) => h.scrollWidth <= innerWidth));
      assert.equal(hits.length, 0);
      const shield = control("Privacy settings");
      await control("Minimize privacy options").click();
      assert(await shield.isVisible());
      assert.equal(await p.evaluate(() => localStorage.getItem("vp-analytics-consent-f1-v3")), null);
      await shield.focus();
      await p.keyboard.press("Enter");
      assert(await control("Decline").evaluate(b => b.matches(":focus")));
      await p.keyboard.press("Escape");
      assert(await shield.evaluate(b => b.matches(":focus")));
      assert.equal(hits.length, 0);
      await shield.click();
      await control("Decline").click();
      await p.goto(base + "app/");
      assert.equal(hits.length, 0);
      assert.equal(await control("Accept").count(), 0);
      const settings = control("Privacy settings");
      assert(await settings.isVisible());
      assert(
        await settings.evaluate((button) => {
          const box = button.getBoundingClientRect();
          const icon = button.querySelector("svg").getBoundingClientRect();
          return box.width === 44 && box.height === 44 &&
            box.left >= 0 && box.right <= innerWidth &&
            icon.width === 20 && icon.height === 20 &&
            Math.abs(icon.x - box.x - 12) < 1 && Math.abs(icon.y - box.y - 12) < 1;
        }),
        "Center the small shield in a full touch target",
      );
      await settings.click();
      await control("Accept").click();
      await p.waitForLoadState("networkidle");
      assert.equal(hits.length, 1);
      assert.match(hits[0], /googletagmanager\.com\/gtm\.js/);
      await p.goto(base + "studio.html");
      assert.equal(hits.length, 2);
      await control("Privacy settings").click();
      await Promise.all([p.waitForEvent("load"), control("Decline").click()]);
      await p.goto(base + "replay.html");
      assert.equal(hits.length, 2);
      assert.deepEqual(errors, []);
      await p.close();
      console.log(
        width,
        "layout, scope, reject, grant, reload and revoke passed",
      );
    }
  } finally {
    await b.close();
  }
})();
