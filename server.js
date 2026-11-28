// VarsityPay web server (Phase 3). Node built-ins only, no dependencies.
// Serves the static web app and proxies /api/* to the Phase 2 API on
// localhost:3100. The proxy exists because the API sends no CORS headers,
// so the browser must stay same-origin. Run: node server.js (port 3200,
// or PORT env). The API must already be running: cd ../api && npm start.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const API = process.env.VARSITYPAY_API_URL || "http://localhost:3100";
const PORT = Number(process.env.PORT || 3200);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  // Proxy /api/* to the Phase 2 API, keeping the browser same-origin.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    try {
      const target = API + url.pathname.slice(4) + url.search;
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : await new Promise((resolve, reject) => {
        const chunks = [];
        req.on("data", (c) => chunks.push(c));
        req.on("end", () => resolve(Buffer.concat(chunks)));
        req.on("error", reject);
      });
      const upstream = await fetch(target, {
        method: req.method,
        headers: { "Content-Type": req.headers["content-type"] || "application/json" },
        body,
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, { "Content-Type": upstream.headers.get("content-type") || "application/json" });
      res.end(text);
    } catch (e) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "API_UNREACHABLE", message: `could not reach the VarsityPay API at ${API}: ${e.message}. Start it first: cd ../api && npm start` }));
    }
    return;
  }
  // Static files.
  let path = url.pathname === "/" ? "/index.html" : url.pathname;
  if (path.includes("..")) { res.writeHead(400); res.end("bad path"); return; }
  try {
    const data = await readFile(join(root, decodeURIComponent(path)));
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("not found");
  }
});

server.listen(PORT, () => {
  console.log(JSON.stringify({ ok: true, service: "varsitypay-web", port: PORT, api: API }));
});
