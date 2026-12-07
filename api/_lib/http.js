/* Utilidades HTTP para as funções (funciona na Vercel e no server.js local). */
async function readBody(req) {
  if (req.body !== undefined && req.body !== null) return typeof req.body === "string" ? safe(req.body) : req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return safe(Buffer.concat(chunks).toString("utf8"));
}
const safe = (s) => { try { return s ? JSON.parse(s) : {}; } catch { return {}; } };
function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}
const query = (req) => Object.fromEntries(new URL(req.url, "http://x").searchParams);
const origin = (req) => {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
};
/** Envolve o handler: trata erros e devolve JSON. */
const handler = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) { console.error(e); send(res, e.status || 500, { error: e.expose ? e.message : "Erro interno. Tente novamente." }); }
};
const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });
module.exports = { readBody, send, query, origin, handler, fail };
