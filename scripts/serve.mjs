// Yerel deneme sunucusu: node scripts/serve.mjs → http://localhost:8123
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
http.createServer(async (q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!p.startsWith(root + path.sep)) return r.writeHead(403).end();
  try { const b = await fs.readFile(p); r.writeHead(200, { "content-type": (T[path.extname(p)] || "text/plain") + "; charset=utf-8", "cache-control": "no-store" }).end(b); }
  catch { r.writeHead(404).end("yok"); }
}).listen(8123, "127.0.0.1", () => console.log("http://localhost:8123"));
