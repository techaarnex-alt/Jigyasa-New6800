// Production server: serves the built website (../dist) together with the staff software
// (/software) and its API (/api/*). Use it instead of a static host, because the software
// needs this backend. Run: npm run build && npm run serve   (PORT and JIGYASA_DATA_PATH are optional).
const http = require("node:http");
const path = require("node:path");
const { readFile, stat } = require("node:fs/promises");
const serveSoftware = require("./server.cjs");

const distPath = path.resolve(__dirname, "../dist");
const port = Number(process.env.PORT) || 4173;
const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml", ".pdf": "application/pdf", ".ico": "image/x-icon", ".webp": "image/webp",
};

function serveStatic(request, response) {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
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
  serveSoftware(request, response, () => serveStatic(request, response));
}).listen(port, () => console.log(`Jigyasa website + software running at http://localhost:${port}  (staff login: /software)`));
