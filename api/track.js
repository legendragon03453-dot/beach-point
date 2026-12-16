/* POST { capi } → evento do navegador pela API de Conversões do Meta (ver _lib/meta.js).
   POST { v, s, events:[{type,path,ref,data,x,y,vw,dh}] } → grava eventos de analytics.
   País/cidade vêm dos cabeçalhos da Vercel (sem guardar IP). */
const { handler, readBody, send } = require("./_lib/http");
const { sb } = require("./_lib/supabase");
const { sendBrowserEvent } = require("./_lib/meta");

const TYPES = new Set(["quiz", "pageview", "click", "move", "scroll", "dwell", "leave", "product_click", "product_view", "add_to_cart", "checkout", "search"]);
const dec = (s) => { try { return s ? decodeURIComponent(s) : null; } catch { return s; } };
function ua(s = "") {
  const device = /iPad|Tablet/i.test(s) ? "tablet" : /Mobi|Android|iPhone/i.test(s) ? "mobile" : "desktop";
  const browser = /Edg\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /SamsungBrowser/.test(s) ? "Samsung" : /Chrome\//.test(s) ? "Chrome" : /Safari\//.test(s) ? "Safari" : /Firefox\//.test(s) ? "Firefox" : "Outro";
  const os = /Windows/.test(s) ? "Windows" : /Android/.test(s) ? "Android" : /iPhone|iPad|iOS/.test(s) ? "iOS" : /Mac OS/.test(s) ? "macOS" : /Linux/.test(s) ? "Linux" : "Outro";
  return { device, browser, os };
}

module.exports = handler(async (req, res) => {
  const b = await readBody(req);
  const agent = req.headers["user-agent"] || "";
  if (/bot|crawl|spider|slurp|headless|lighthouse/i.test(agent)) return send(res, 200, { ok: true });
  // API de Conversões: POST { capi: { event_name, event_id, url, fbp, fbc, custom_data } } (pixels.js)
  if (b.capi) { await sendBrowserEvent(req, b.capi); return send(res, 200, { ok: true }); }
  const u = ua(agent);
  const geo = { country: req.headers["x-vercel-ip-country"] || null, region: dec(req.headers["x-vercel-ip-country-region"]), city: dec(req.headers["x-vercel-ip-city"]) };
  const clip = (v, n) => (v == null ? null : String(v).slice(0, n));
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);
  const rows = (Array.isArray(b.events) ? b.events : []).slice(0, 60).filter((e) => TYPES.has(e.type)).map((e) => ({
    visitor: clip(b.v, 40), session: clip(b.s, 40), type: e.type, path: clip(e.path, 200), ref: clip(e.ref, 120),
    data: e.data && typeof e.data === "object" ? JSON.parse(JSON.stringify(e.data).slice(0, 800)) : null,
    x: num(e.x), y: num(e.y), vw: num(e.vw), dh: num(e.dh),
    device: e.vw ? (e.vw < 768 ? "mobile" : e.vw < 1100 ? "tablet" : "desktop") : u.device, browser: u.browser, os: u.os, ...geo
  }));
  if (rows.length) await sb("/rest/v1/events", { method: "POST", body: rows });
  send(res, 200, { ok: true });
});
