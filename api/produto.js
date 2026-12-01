/* GET /produto.html?p=<slug> → a mesma página do produto, mas com título, descrição e foto do
   produto nas tags (prévia ao mandar o link no WhatsApp/Instagram/Facebook).
   Endereço antigo (produto que mudou de slug) → redireciona para o novo. */
const fs = require("fs");
const path = require("path");
const { query, origin } = require("./_lib/http");
const { sb } = require("./_lib/supabase");

let TPL = null;
const tpl = () => (TPL ??= fs.readFileSync(path.join(__dirname, "..", "produto.html"), "utf8"));
const attr = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const brl = (v) => "R$ " + Number(v || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function html(res, body, cache) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.end(body);
}

module.exports = async (req, res) => {
  const page = tpl();
  const slug = String(query(req).p || "").slice(0, 120);
  if (!slug) return html(res, page, "public, max-age=0, s-maxage=300");
  try {
    const sel = "slug,name,price,old_price,images,description,brand,active,attrs";
    let [p] = await sb(`/rest/v1/products?slug=eq.${encodeURIComponent(slug)}&select=${sel}`);
    if (!p) {
      // endereço antigo: o produto foi renomeado
      [p] = await sb(`/rest/v1/products?attrs->old_slugs=cs.${encodeURIComponent(JSON.stringify([slug]))}&select=${sel}&limit=1`);
      if (p) {
        const q = new URLSearchParams(query(req)); q.set("p", p.slug);
        res.statusCode = 301;
        res.setHeader("Location", `/produto.html?${q}`);
        res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600");
        return res.end();
      }
      return html(res, page, "public, max-age=0, s-maxage=60");
    }
    const base = origin(req);
    const img = p.images?.[0] ? (/^https?:/.test(p.images[0]) ? p.images[0] : `${base}/${p.images[0].replace(/^\//, "")}`) : `${base}/assets/img/logo.svg`;
    const title = `${p.name} | Beach Point`;
    const text = String(p.description || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    const price = `${p.old_price ? `De ${brl(p.old_price)} por ` : ""}${brl(p.price)}`;
    const desc = `${price} · ${text || `${p.brand || "Beach Point"} original, com garantia e envio para todo o Brasil.`}`.slice(0, 200);
    const url = `${base}/produto.html?p=${encodeURIComponent(p.slug)}`;
    const tags = `<title>${attr(title)}</title>
  <meta name="description" content="${attr(desc)}" />
  <meta property="og:title" content="${attr(p.name)}" />
  <meta property="og:description" content="${attr(desc)}" />
  <meta property="og:type" content="product" />
  <meta property="og:url" content="${attr(url)}" />
  <meta property="og:image" content="${attr(img)}" />
  <meta property="og:site_name" content="Beach Point" />
  <meta property="product:price:amount" content="${Number(p.price).toFixed(2)}" />
  <meta property="product:price:currency" content="BRL" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="canonical" href="${attr(url)}" />`;
    const out = page
      .replace(/<title>[\s\S]*?<\/title>/, "")
      .replace(/<meta name="description"[^>]*>\s*/, "")
      .replace(/<meta property="og:(title|description|type)"[^>]*>\s*/g, "")
      .replace(/<meta charset="utf-8" \/>/, `<meta charset="utf-8" />\n  ${tags}`);
    html(res, out, "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
  } catch (e) {
    console.error(e);
    html(res, page, "public, max-age=0, s-maxage=30");
  }
};
