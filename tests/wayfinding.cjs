const { chromium } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const base = "https://vivekp088.github.io/f1-race-intelligence/";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME || undefined,
  });
  try {
    for (const width of [320, 390, 768, 1024, 1161, 1280, 1440, 1920]) {
      const p = await b.newPage({
        viewport: { width, height: 850 },
        reducedMotion: "reduce",
        colorScheme: width === 390 || width === 1280 ? "light" : "dark",
        hasTouch: width < 1100,
        serviceWorkers: "block",
      });
      const errors = [];
      p.setDefaultTimeout(4500);
      p.on("pageerror", (e) => errors.push(e.stack));
      await p.route("**/*", (r) => {
        const u = r.request().url();
        if (!u.startsWith(base)) return r.abort();
        const f = new URL(u).pathname.slice(new URL(base).pathname.length);
        const file = path.resolve(
          __dirname,
          process.env.STAGED_FILES || "../dist/pages",
          f,
          !f || f.endsWith("/") ? "index.html" : "",
        );
        return fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
      });
      const fit = async () => {
        await p.evaluate(() => document.fonts.ready);
        if (width <= 768) {
          const small = await p.locator(
            "main :is(select, input:not([type]), input[type=search], input[type=text], input[type=number]):visible",
          ).evaluateAll((els) => els
            .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16)
            .map((e) => e.id || e.name || e.tagName));
          assert.deepEqual(small, [], "Small mobile fields on " + p.url());
        }
        if (width >= 1161) {
          assert(
            await p.evaluate(() => {
              const box = document
                .querySelector("#ri-top")
                .getBoundingClientRect();
              return [
                ...document.querySelectorAll(
                  "#ri-top .ri-group > a, #ri-top .ri-actions, #ri-top .ri-word",
                ),
              ].every((el) => {
                const r = el.getBoundingClientRect();
                return (
                  r.width > 0 &&
                  r.left >= box.left - 1 &&
                  r.right <= box.right + 1
                );
              });
            }),
            "Header control outside the page gutter at " +
              width +
              " on " +
              p.url(),
          );
        }
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
          width + " " + p.url(),
        );
      };
      const menu = async () => {
        if (width < 1161) await p.tap("#nav-toggle");
        else await p.click('summary[aria-label="Race Studio destinations"]');
      };
      await p.goto(base);
      await fit();
      assert.deepEqual(await p.locator(".ri-group > a").allTextContents(), [
        "Season",
        "Race Studio",
        "Circuits",
        "Garage",
        "Labs",
        "Learn",
        "Resources",
      ]);
      assert.equal(await p.getAttribute(".front .go", "href"), "studio.html");
      assert.equal(await p.locator(".front .go").innerText(), "Open Race Studio");
      assert.equal(await p.locator(".ri-split section").count(), 13);
      const season = p.locator('[data-section="Season"]');
      for (const menu of [".ri-compact", ".ri-split"]) {
        assert.deepEqual(await season.locator(menu+" section a").allTextContents(),
          ["Calendar", "Race reports", "2027 guide", "Track guide", "Standings", "Drivers", "Teams"]);
      }
      async function icons(selector, names) {
        const links = p.locator(selector + " a");
        assert.deepEqual(await links.allTextContents(),names);
        for (const link of await links.all()) {
          assert(await link.locator('svg[aria-hidden=true]').isVisible());
          assert((await link.boundingBox()).height >= 44);
          assert(await link.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        }
      }
      await icons(".resource-links",["Site guide","Pit wall resources","Privacy","Data & credits"]);
      await p.click('.endnote a[href="about/"]');
      await p.waitForURL("**/about/");
      await fit();
      for (const btn of await p.locator(".itinerary button").all()) {
        await btn.click();
        assert.equal(await p.locator(".itinerary li a:visible").count(), 3);
        await fit();
      }
      const guideLinks = await p
        .locator(".guideList a")
        .evaluateAll((a) => a.map((x) => x.href));
      const menuLinks = await p
        .locator(".ri-compact a")
        .evaluateAll((a) => a.map((x) => x.href));
      for (const url of menuLinks)
        assert(url === p.url() || guideLinks.includes(url), url);
      await p.fill(".siteGuide input", "cost cap");
      assert(
        await p
          .locator(".guideList a:visible")
          .filter({ hasText: "FIA cost cap" })
          .count(),
      );
      await p.fill(".siteGuide input", "nothing_like_this");
      assert.equal(await p.locator(".guideList a:visible").count(), 0);
      await p.click(".siteGuide button[type=reset]");
      assert.equal(await p.locator(".guideList details:visible").count(), 7);
      await p.goto(base+"learn/");
      await fit();
      await icons('.pit-search .topicLinks',["Tech Files","Engineering Labs","Glossary","Investigations","Watch along","Mini games"]);
      await p.click('.pit-search a[href="play/"]');
      await p.waitForURL("**/learn/play/");
      assert(await p.locator(".race-games").isVisible());
      await p.goto(base + "learn/glossary/");
      const cards = p.locator(".catalogue a[data-find]:visible");
      const total = await cards.count();
      for (const query of ["Active aero", "  ACTIVE   AERODYNAMICS  "]) {
        await p.fill("#find", query);
        assert.equal(await p.innerText("#matches"), "1 match");
        assert.equal(await cards.count(), 1);
        assert.equal(await cards.locator("b").innerText(), "Active aerodynamics");
        assert.equal(await cards.getAttribute("href"), "../engineering/active-aero/");
      }
      await p.fill("#find", "");
      assert.equal(await cards.count(), total);
      await p.goto(base);
      await menu();
      await fit();
      assert(
        await p.locator('#site-nav a[href="replay.html"]:visible').count(),
      );
      await p.keyboard.press("Escape");
      await p.click("#ri-open");
      assert.equal(await p.locator("#ri-results a").count(), 7);
      await p.fill("#ri-search", "active aerodynamics");
      assert.equal(await p.locator('#ri-results a[href$="/learn/engineering/active-aero/"]').count(), 1);
      await p.fill("#ri-search", "g-force");
      assert((await p.locator("#ri-results a").first().getAttribute("href")).endsWith("replay.html"));
      await p.fill("#ri-search", "tyres");
      assert.match(await p.innerText("#ri-results"), /tire/i);
      await p.fill("#ri-search", "undercut");
      await p.click("#ri-results a");
      await p.waitForURL("**/learn/strategy/");
      await fit();
      for (const dest of [
        "calendar.html",
        "season/reports/",
        "season/guide/",
        "season/tracks/",
        "analyze.html",
        "resources.html#getting-started",
        "walkthrough.html",
        "learn/car/",
        "car/checks/",
        "studio.html?view=strategy",
        "replay.html",
        "grid/",
        "grid/?view=teams&year=2025",
        "circuits/",
        "standings/",
        "app/",
        "learn/practice/car/",
      ]) {
        await p.goto(base + dest);
        await fit();
        assert.equal(await p.locator("#ri-top").count(), 1, dest);
        assert.doesNotMatch(await p.innerText(".ri-trail"), /&amp;|&#/);
        const page = {"calendar.html":"Calendar", "season/reports/":"Race reports", "season/guide/":"2027 guide", "season/tracks/":"Track guide", "grid/":"Drivers", "grid/?view=teams&year=2025":"Teams", "standings/":"Standings"}[dest];
        if (page) {
          await p.locator('#season-tools a[aria-current=page]').filter({hasText:page}).waitFor({state:"attached"});
          assert.equal(await p.locator('#season-tools a[aria-current=page]').count(),1);
          assert.equal(await p.locator('#season-tools a').count(),7);
          assert.equal(await p.locator('#tool-switch strong').textContent(),page);
        }
        if (dest === "season/reports/") {
          await p.goto(base + dest + "?round=23&view=timing#sources");
          await p.locator("#sources[open] .rr-source").first().waitFor();
          assert.equal(new URL(p.url()).hash, "#sources");
          assert.equal(await p.locator("#rr-tabs [aria-pressed=true]").innerText(), "Timing");
          await fit();
          await p.selectOption("#rr-picker", "1");
          await p.waitForURL("**/season/reports/?season=2026&round=1&view=timing");
          assert.equal(await p.locator("#sources[open]").count(), 0);
        }
        if (dest === "season/guide/") {
          const picker = p.locator("#wb-round");
          await picker.selectOption("24");
          const times = p.locator("#wb-times");
          const watch = p.locator("#wb-watch");
          assert.match(await times.getAttribute("href"), /round=24$/);
          assert.match(await watch.getAttribute("href"), /#round-24$/);
          await picker.evaluate((el) => {
            el.options[0].value = "invalid";
            el.selectedIndex = 0;
            el.dispatchEvent(new Event("change"));
          });
          assert.match(await times.getAttribute("href"), /round=24$/);
          assert.match(await watch.getAttribute("href"), /#round-24$/);
        }
        if (page || ["car/checks/", "studio.html?view=strategy", "replay.html"].includes(dest)) {
          const toggle = p.locator("#tool-switch");
          await toggle.waitFor({ state: "attached" });
          const nav = p.locator("#" + await toggle.getAttribute("aria-controls"));
          assert.equal(await toggle.isVisible(), width <= 760);
          assert.equal(await nav.isVisible(), width > 760);
          if (width <= 760) {
            await toggle.focus();
            await p.keyboard.press("Enter");
            assert(await nav.isVisible());
            await fit();
            await p.keyboard.press("Escape");
            assert(!await nav.isVisible());
            assert(await toggle.evaluate(b => document.activeElement === b));
            if (dest === "replay.html") {
              await toggle.tap();
              await p.tap("#ghost");
              assert.match(await toggle.innerText(), /Replay/);
              assert(!await nav.isVisible());
            }
          }
        }
        if (dest === "standings/") {
          assert.equal(await p.locator('.standings-table-wrap[tabindex="0"][role="region"]').count(), 2);
        }
        if (dest === "circuits/") {
          assert(await p.getByRole("button", { name: /^Enlarge map/ }).isVisible());
        }
        if (dest.startsWith("resources"))
          assert(await p.locator("#tab-mac").isVisible());
        if (dest === "walkthrough.html") {
          assert.equal(await p.locator("#labCuts button").count(), 3);
          assert(await p.locator("#labCuts button, #labCars button").evaluateAll(
            buttons => buttons.every(b => b.getBoundingClientRect().height >= 44),
          ));
          await p.click("#labCars button:nth-child(2)");
          await p.click("#labCuts button:nth-child(3)");
          assert.equal(await p.innerText("#labName"), "Oscar Piastri");
          assert.match(await p.innerText("#labText"), /^S3 /);
          assert.match(await p.getAttribute("#labReplay", "href"), /drivers=PIA,VER/);
        }
      }
      await p.goto(base + "resources.html#architecture");
      await p.waitForURL("**/walkthrough.html#architecture");
      assert.deepEqual(errors, []);
      console.log(width, "routes, keyboard, search, layout OK");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
