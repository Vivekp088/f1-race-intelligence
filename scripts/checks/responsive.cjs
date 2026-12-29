"use strict";
// Run after the static site build. Network requests are served from the build
// only. The dedicated Atlas and Studio journeys exercise real WebGL separately.
// Pass a directory outside the site for per-route results and the two screenshots.
const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright"),
  { createHash } = require("node:crypto"),
  z = require("node:zlib");
const root = path.resolve(process.env.PAGES || "dist/pages"),
  base = "https://vivekp088.github.io/f1-race-intelligence/";
const dir = path.resolve(process.argv[2] || "dist/layout-checks");
if (dir === root || dir.startsWith(root + path.sep))
  throw Error("Use an output directory outside the website.");
fs.mkdirSync(dir, { recursive: true });
const ids = JSON.parse(fs.readFileSync(path.join(root,"lab-releases.json"),"utf8")).map(r=>r.id);
const pages = fs
  .readdirSync(root, { recursive: true })
  .map((s) => s.split(path.sep).join("/"))
  .filter((s) => s.endsWith(".html") && !s.startsWith("assets/"))
  .map((s) => s.replace(/index.html$/, ""));
const studio = "director heat map strategy dna title globe detective passport"
  .split(" ")
  .map((view) => "studio.html?session=10014&view=" + view);
if (ids.length > 34 || new Set(ids).size !== ids.length || pages.length === 0)
  throw Error("Check the tracker and site build");
const routes = [...pages, ...studio, ...ids.map((k) => "labs/?lab=" + k)];
const todo = routes.filter((r) =>
  new RegExp(process.env.WHICH || ".*").test(r),
);
if (!todo.length) throw Error("No matching routes");
const gzip = {},
  hashes = new Map(),
  axe = process.env.AXE || require.resolve("axe-core/axe.min.js");
const wset = [320, 390, 768, 1024, 1280, 1440, 1920, 2560];
let passes = 0,
  scans = 0,
  failed = 0;
async function check(browser, route) {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 831 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
    colorScheme: "light",
  });
  const key = route.replace(/[^a-z0-9-]+/gi, "_") || "home";
  const rec = {
    route,
    tests: [],
    scans: [],
    assets: {},
    errors: [],
    missing: [],
    issues: [],
    requests: [],
    external: [],
    approxGzip: 0,
    sourceBytes: 0,
  };
  p.setDefaultTimeout(10000);
  p.on("pageerror", (err) => rec.errors.push(err.message));
  p.on("console", (a) => {
    if (a.type() === "error") rec.errors.push(a.text().slice(0, 155));
  });
  await p.addInitScript(() =>
    localStorage.setItem("vp-analytics-consent-f1-v3", "no"),
  );
  await p.route("**/*", async (r) => {
    const u = r.request().url();
    if (!u.startsWith(base)) {
      if (!u.startsWith("data:")) rec.external.push(new URL(u).hostname);
      return r.abort();
    }
    const rel = decodeURI(
      new URL(u).pathname.slice(new URL(base).pathname.length),
    );
    const file = path.resolve(
      root,
      rel,
      rel.endsWith("/") || rel === "" ? "index.html" : "",
    );
    if (
      !file.startsWith(root + path.sep) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      rec.missing.push(rel);
      return r.abort();
    }
    const bytes = fs.statSync(file).size;
    gzip[file] ??= /\.(css|html|m?js|json|svg|txt|b64)$/.test(file)
      ? z.gzipSync(fs.readFileSync(file)).length
      : bytes;
    // Fingerprint the build that was actually exercised, including JS entry
    // points and local data. A later weekly pass rejects stale layout reports.
    if (route.startsWith("labs/")) {
      if (!hashes.has(file))
        hashes.set(file, createHash("sha256").update(fs.readFileSync(file)).digest("hex"));
      rec.assets[path.relative(root, file).split(path.sep).join("/")] = hashes.get(file);
    }
    rec.requests.push([rel, gzip[file]]);
    rec.sourceBytes += bytes;
    rec.approxGzip += gzip[file];
    return r.fulfill({
      path: file,
      ...(/\.m?js$/.test(rel) ? { contentType: "text/javascript" } : {}),
    });
  });
  try {
    await p.goto(base + route, { waitUntil: "domcontentloaded" });
    if (route.includes("?lab=")) {
      let id = route.split("=").pop();
      await p.waitForSelector(
        /^AERO-0[12]$/.test(id)
          ? "#windNote"
          : /^(TEL-0[1-5]|DYN-02)$/.test(id)
            ? "#save:enabled"
            : "#saveV:enabled,#xJson:enabled",
      );
      if (/^AERO-0[12]$/.test(id)) {
        await p.waitForSelector(id === "AERO-01" ? "#wingMode" : "#traverse");
      } else if ((await p.inputValue("#experimentPicker")) !== id) {
        throw Error("Loaded the wrong experiment for " + id);
      }
    } else if (route === "labs/") await p.waitForSelector(ids.length ? "#quick" : "#pitPreview");
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(170);
    rec.title = await p.title();

    await p.addScriptTag({ path: axe });
    for (const w of wset) {
      await p.setViewportSize({
        width: w,
        height: w === 320 ? 656 : w === 390 ? 844 : 915,
      });
      for (const theme of ["light", "dark"]) {
        const status = await p.evaluate(async (theme) => {
          document.documentElement.dataset.theme = theme;
          document.documentElement.style.colorScheme = theme;
          document.documentElement.dataset.themePreference = theme;
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          const view = document.documentElement;
          const box = (e) => e.getBoundingClientRect();
          const path = (e) =>
            (e?.tagName || "").toLowerCase() +
            (e?.id
              ? "#" + e.id
              : e?.className
                ? "." + String(e.className).replaceAll(" ", ".").slice(0, 70)
                : "");
          const main =
            document.querySelector("#bench,main:not([hidden]),#main") ||
            document.body;
          const m = box(main);
          const checks = [
            ...document.querySelectorAll(
              "button,a,input:not([type=hidden]),select,h1,h2,h3,summary,canvas,output,svg[role=img],.vSetup,footer,#ri-top",
            ),
          ];
          let clip = [],
            lost = [],
            tiny = [],
            small = [],
            low = [];
          for (const el of checks) {
            const rect = box(el);
            if (
              !rect.width ||
              !rect.height ||
              !el.checkVisibility({
                checkOpacity: true,
                checkVisibilityCSS: true,
              }) ||
              el.matches(".skip,.jumpContent") ||
              el.closest("details:not([open])>div")
            )
              continue;
            const style = getComputedStyle(el);
            if (style.visibility === "hidden" || el.closest("[hidden],[inert]"))
              continue;
            const ident =
              path(el.parentElement) +
              ">" +
              path(el) +
              " " +
              (el.textContent || el.title || el.ariaLabel || "")
                .trim()
                .slice(0, 32);
            if (rect.left < -1 || rect.right > innerWidth + 1) {
              let intentional = false;
              for (
                let b = el.parentElement;
                b && b !== document.body;
                b = b.parentElement
              )
                if (
                  ["auto", "scroll"].includes(getComputedStyle(b).overflowX) &&
                  b.scrollWidth > b.clientWidth + 1
                ) {
                  intentional = true;
                  break;
                }
              if (!intentional) lost.push(ident);
            }
            if (
              el.clientWidth &&
              el.scrollWidth > el.clientWidth + 3 &&
              !el.matches("input,canvas,select,a:has(img)") &&
              ["clip", "hidden"].includes(style.overflowX)
            )
              clip.push(ident);
            if (
              el.matches("button,select,summary,a:not(p a,li a)") &&
              style.display !== "inline" &&
              (rect.width < 24 || rect.height < 24) &&
              !el.matches("a:has(svg)")
            )
              tiny.push(ident);
            if (
              innerWidth <= 768 &&
              el.matches(
                "select,textarea,input:not([type]),input[type=text],input[type=search],input[type=number]",
              ) &&
              parseFloat(style.fontSize) < 16
            )
              small.push(ident);
            if (el.matches("button,select") && rect.height < 39)
              low.push(ident);
          }
          return {
            x: view.scrollWidth - innerWidth,
            w: innerWidth,
            theme,
            margin: [Math.round(m.left), Math.round(innerWidth - m.right)],
            clip,
            lost,
            warn: tiny,
            small,
            low,
          };
        }, theme);
        rec.tests.push(status);
        if (
          (w === 390 && theme === "light") ||
          (w === 1440 && theme === "dark")
        ) {
          if (process.env.SHOTS !== "no")
            await p.screenshot({
              path: dir + "/" + key + "-" + w + ".jpg",
              quality: 78,
            });
          {
            const issues = await p.evaluate(async () =>
              (
                await axe.run({
                  runOnly: [
                    "wcag2a",
                    "wcag2aa",
                    "wcag21a",
                    "wcag21aa",
                    "wcag22aa",
                  ],
                })
              ).violations.map((v) => ({
                id: v.id,
                n: v.nodes.length,
                target: v.nodes
                  .slice(0, 5)
                  .map((n) => [n.target, n.failureSummary.slice(0, 230)]),
              })),
            );
            rec.scans.push([w, theme]);
            scans++;
            if (issues.length) rec.issues.push([w, issues]);
          }
        }
      }
    }
  } catch (e) {
    rec.errors.push(String(e.message).slice(0, 210));
  } finally {
    await p.close();
  }
  const defects = rec.tests.filter(
    (x) => x.x || x.lost.length || x.clip.length || x.small.length,
  );
  const bad =
    defects.length ||
    rec.issues.length ||
    rec.missing.length ||
    rec.errors.length ||
    rec.external.length;
  if (bad) failed++;
  passes += rec.tests.length - defects.length;
  fs.writeFileSync(path.join(dir, key + ".json"), JSON.stringify(rec, null, 2));
  console.log(
    bad ? "FAIL" : "PASS",
    route || "HOME",
    rec.tests.length,
    rec.issues.length,
    rec.errors.slice(0, 1),
    rec.missing,
    Math.round(rec.approxGzip / 1024) + " KiB",
  );
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME || undefined,
    args: ["--disable-webgl"],
  });
  try {
    await Promise.all(
      Array.from({ length: 2 }, async () => {
        while (todo.length) await check(browser, todo.shift());
      }),
    );
  } finally {
    await browser.close();
  }
  console.log({
    layoutsPassing: passes,
    axeScans: scans,
    failedRoutes: failed,
  });
  if (failed) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
