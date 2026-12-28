// Production server: serves the built website (../dist) together with the staff software
// (/software) and its API (/api/*). Use it instead of a static host, because the software
// needs this backend. Run: npm run build && npm run serve   (PORT and JIGYASA_DATA_PATH are optional).
const http = require("node:http");
const path = require("node:path");
const { mkdirSync } = require("node:fs");
const { readFile, stat } = require("node:fs/promises");

// One shared copy of the data for every device. Must be set before server.cjs is loaded.
process.env.JIGYASA_SHARED = "1";
// Hostinger replaces the whole app folder (…/domains/<site>/hbuilds/…) on every deploy, so there
// the data is kept in the home folder instead.
const hosted = /^(.*?)[\\/]domains[\\/].*[\\/]hbuilds[\\/]/.exec(__dirname + path.sep);
if (!process.env.JIGYASA_DATA_PATH && hosted) process.env.JIGYASA_DATA_PATH = path.join(hosted[1], "jigyasa-data", "data.json");
if (process.env.JIGYASA_DATA_PATH) mkdirSync(path.dirname(process.env.JIGYASA_DATA_PATH), { recursive: true, mode: 0o700 });
const serveSoftware = require("./server.cjs");

const distPath = path.resolve(__dirname, "../dist");
const port = Number(process.env.PORT) || 4173;
const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml", ".pdf": "application/pdf", ".ico": "image/x-icon", ".webp": "image/webp",
};

function serveStatic(request, response) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname); }
  catch { response.writeHead(400); return response.end("Bad request"); }
  const target = path.join(distPath, pathname === "/" ? "index.html" : pathname);
  if (target !== distPath && !target.startsWith(distPath + path.sep)) {
    response.writeHead(403); return response.end("Forbidden");
  }
  return stat(target).then((info) => (info.isDirectory() ? path.join(target, "index.html") : target))
    .then((file) => readFile(file).then((content) => {
      const isAsset = pathname.startsWith("/assets/") && /-[\w-]{8}\./.test(pathname);
      response.writeHead(200, { "Content-Type": mimeTypes[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": isAsset ? "public, max-age=31536000, immutable" : "no-cache" });
      response.end(content);
    }))
    .catch(() => { response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); response.end("Not found"); });
}

http.createServer((request, response) => {
  // One bad request must not stop the site for everyone.
  Promise.resolve(serveSoftware(request, response, () => serveStatic(request, response))).catch((error) => {
    console.error(error);
    if (!response.headersSent) response.writeHead(400);
    response.end();
  });
}).listen(port, () => console.log(`Jigyasa website + software running at http://localhost:${port}  (staff login: /software)\nData file: ${process.env.JIGYASA_DATA_PATH || "software/data.json"}`));
