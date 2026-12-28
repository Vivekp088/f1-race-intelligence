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
  await page.fill("#lookFor", "wind tunnel");
  assert.equal(await page.locator(".experiment").count(), 1);
  await page.fill("#quick", "40");
  assert.match(await page.innerText("#quickF"), /4\.00×/);
  await page.click("#intoRig");
  await page.waitForSelector("#windNote:visible");
  assert.equal(await page.inputValue("#flowSpeed"), "40");
  assert.match(await page.innerText("#rigEq"), /Issue 19/);
  const drag = await page.locator("#balanceRig b").first().textContent();
  await page.selectOption("#wingMode", "straight");
  assert.ok(
    Number(await page.locator("#balanceRig b").first().textContent()) <
      Number(drag),
  );
  await page.click("#windTabs button:last-child");
  await page.fill("#rInz", ".75");
  assert.match(await page.innerText("#probeOut"), /slower/);
  await fit();
  await page.click("#windTabs button:first-child");
  await page.selectOption("#flowSpeed", "0");
  await page.click("#windSave");
  assert.doesNotMatch(await page.innerText("#windNote"), /NaN|Infinity/);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#windExport"),
  ]);
  assert.equal(JSON.parse(fs.readFileSync(await file.path())).F.load, 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Labs directory, WebGL fallback and tunnel comparison passed");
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
