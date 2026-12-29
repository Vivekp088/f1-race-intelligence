// Use the same output tree as the private deployment without starting a second server.
const fs = require("node:fs");
const path = require("node:path");
function stagedFile(route, origin) {
  const url = new URL(route.request().url());
  if (url.origin !== new URL(origin).origin || route.request().method() !== "GET") return route.abort();
  if (!process.env.STAGED_FILES) return route.continue();
  const root = path.resolve(process.env.STAGED_FILES);
  const doc = decodeURIComponent(url.pathname).slice(1);
  const file = path.resolve(root, doc, !doc || doc.endsWith("/") ? "index.html" : "");
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file))
    return route.fulfill({ status: 404, body: "Missing file" });
  return route.fulfill({ path: file });
}
module.exports = stagedFile;
