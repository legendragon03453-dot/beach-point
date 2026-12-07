// Servidor local (sem dependências): node server.js  →  http://localhost:5173
// Serve os arquivos do site e roda as funções da pasta api/ (iguais às da Vercel).
const http = require("http");
const fs = require("fs");
const path = require("path");
require("./api/_lib/env");

const ROOT = __dirname;
const PORT = process.env.PORT || 5173;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".avif": "image/avif", ".otf": "font/otf", ".ttf": "font/ttf", ".woff2": "font/woff2", ".ico": "image/x-icon", ".json": "application/json"
};
const BLOCK = /^\/(\.env|api\/_lib|scripts|supabase|src|server\.js|build\.js)/;

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (BLOCK.test(p)) { res.writeHead(404); return res.end("404"); }
  // funções do servidor
  const api = p.match(/^\/api\/([a-z0-9-]+)$/);
  if (api) {
    const file = path.join(ROOT, "api", api[1] + ".js");
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end("{}"); }
    delete require.cache[require.resolve(file)]; // recarrega a cada chamada (desenvolvimento)
    return Promise.resolve(require(file)(req, res)).catch((e) => { console.error(e); res.writeHead(500); res.end("{}"); });
  }
  if (p.endsWith("/")) p += "index.html";
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }); return res.end(fs.existsSync(path.join(ROOT, "404.html")) ? fs.readFileSync(path.join(ROOT, "404.html")) : "404"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Beach Point rodando em http://localhost:${PORT}`));
