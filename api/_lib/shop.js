/* Regras da loja usadas pelo servidor: preços, cupons, frete. */
const { sb, getContent } = require("./supabase");
const { fail } = require("./http");

const round2 = (v) => Math.round(v * 100) / 100;

/** Recalcula o carrinho com os preços do banco (nunca confiar no navegador). */
async function priceCart(items) {
  const clean = (items || []).map((i) => ({ slug: String(i.slug || ""), variant: i.variant ? String(i.variant).slice(0, 80) : "", qty: Math.max(1, Math.min(20, parseInt(i.qty, 10) || 1)) })).filter((i) => i.slug);
  if (!clean.length) throw fail(400, "Sua sacola está vazia.");
  const list = clean.map((i) => `"${i.slug.replace(/"/g, "")}"`).join(",");
  const rows = await sb(`/rest/v1/products?slug=in.(${encodeURIComponent(list)})&active=eq.true&select=slug,name,price,images,weight_kg,dims,stock,bling_id,variants,attrs`);
  const map = Object.fromEntries(rows.map((r) => [r.slug, r]));
  const lines = clean.filter((i) => map[i.slug]).map((i) => {
    const p = map[i.slug];
    if (p.stock !== null && p.stock !== undefined && p.stock < i.qty) throw fail(409, `Estoque insuficiente de ${p.name}.`);
    // variação (ex.: peso e balance): obrigatória quando o produto tem, e tem que existir
    const vs = p.variants?.items || [];
    let v = null;
    if (vs.length) {
      v = vs.find((x) => x.name === i.variant);
      if (!v) throw fail(400, `Escolha ${(p.variants.label || "a variação").toLowerCase()} de ${p.name}.`);
      if (v.stock !== null && v.stock !== undefined && v.stock < i.qty) throw fail(409, `${p.name} (${v.name}) está sem estoque.`);
    }
    const price = v && v.price != null ? Number(v.price) : Number(p.price);
    // preço no Pix definido no produto (attrs.pix_price) vira uma taxa própria; sem ele, usa o % da loja
    const pp = Number(p.attrs?.pix_price), base = Number(p.price);
    const pixRate = pp > 0 && pp < base ? 1 - pp / base : null;
    return { pixRate, slug: p.slug, name: p.name, ...(v ? { variant: v.name, variant_label: p.variants.label || "Variação" } : {}), qty: i.qty, price, image: p.images?.[0] || null, weight: Number(p.weight_kg) || 0.5, dims: p.dims || { h: 10, w: 30, l: 60 }, bling_id: p.bling_id };
  });
  if (!lines.length) throw fail(400, "Os produtos da sacola não estão mais disponíveis.");
  const subtotal = round2(lines.reduce((a, l) => a + l.price * l.qty, 0));
  return { lines, subtotal };
}

/** Valida um cupom e devolve { code, type, value, discount, freeShipping }. */
async function checkCoupon(code, subtotal) {
  if (!code) return null;
  const c = (await sb(`/rest/v1/coupons?code=eq.${encodeURIComponent(String(code).trim().toUpperCase())}&select=*`))[0];
  if (!c || !c.active) throw fail(404, "Cupom inválido.");
  const now = Date.now();
  if (c.starts_at && new Date(c.starts_at).getTime() > now) throw fail(400, "Esse cupom ainda não está valendo.");
  if (c.ends_at && new Date(c.ends_at).getTime() < now) throw fail(400, "Esse cupom expirou.");
  if (c.max_uses && c.uses >= c.max_uses) throw fail(400, "Esse cupom esgotou.");
  if (subtotal < Number(c.min_order)) throw fail(400, `Esse cupom vale para compras a partir de R$ ${Number(c.min_order).toFixed(2).replace(".", ",")}.`);
  const discount = c.type === "percent" ? round2(subtotal * Number(c.value) / 100) : c.type === "fixed" ? Math.min(subtotal, Number(c.value)) : 0;
  return { code: c.code, type: c.type, value: Number(c.value), discount, freeShipping: c.type === "shipping", description: c.description };
}

/** Cotação de frete na SuperFrete. */
async function quoteShipping(cep, lines, insurance = 0) {
  const to = String(cep || "").replace(/\D/g, "");
  if (to.length !== 8) throw fail(400, "CEP inválido.");
  const weight = Math.max(0.3, lines.reduce((a, l) => a + l.weight * l.qty, 0));
  const pkg = {
    height: Math.min(100, Math.max(2, lines.reduce((a, l) => a + (l.dims.h || 10) * l.qty, 0))),
    width: Math.min(100, Math.max(11, ...lines.map((l) => l.dims.w || 30))),
    length: Math.min(100, Math.max(16, ...lines.map((l) => l.dims.l || 60))),
    weight: Math.round(weight * 1000) / 1000
  };
  const r = await fetch("https://api.superfrete.com/api/v0/calculator", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.SUPERFRETE_TOKEN}`, "Content-Type": "application/json", Accept: "application/json", "User-Agent": "BeachPointSite/1.0" },
    body: JSON.stringify({ from: { postal_code: process.env.STORE_CEP || "86600111" }, to: { postal_code: to }, services: "1,2,17", options: { own_hand: false, receipt: false, insurance_value: insurance, use_insurance_value: insurance > 0 }, package: pkg })
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(data)) throw fail(502, "Não foi possível calcular o frete agora. Tente de novo.");
  const store = (await getContent("store")) || {};
  return data.filter((s) => !s.has_error && s.price).map((s) => ({
    id: s.id, name: s.name, company: s.company?.name, price: Number(s.price), days: s.delivery_range?.max || s.delivery_time, logo: s.company?.picture,
    free: !!(store.free_shipping_min && Number(store.free_shipping_min) > 0)
  })).sort((a, b) => a.price - b.price);
}

/** Baixa o estoque dos itens de um pedido pago (produto e variação). */
async function takeStock(items) {
  for (const it of items || []) {
    const [p] = await sb(`/rest/v1/products?slug=eq.${encodeURIComponent(it.slug)}&select=stock,variants`);
    if (!p) continue;
    const body = {};
    if (p.stock !== null) body.stock = Math.max(0, p.stock - it.qty);
    const v = it.variant && p.variants?.items?.find((x) => x.name === it.variant);
    if (v && v.stock !== null && v.stock !== undefined) {
      body.variants = { ...p.variants, items: p.variants.items.map((x) => (x === v ? { ...x, stock: Math.max(0, x.stock - it.qty) } : x)) };
    }
    if (Object.keys(body).length) await sb(`/rest/v1/products?slug=eq.${encodeURIComponent(it.slug)}`, { method: "PATCH", body });
  }
}

/** Vendedores (comissão) ficam em secrets.sellers: [{ id, name, code, phone, rate, active }]. */
async function getSellers() {
  const r = await sb(`/rest/v1/secrets?key=eq.sellers&select=value`);
  return Array.isArray(r[0]?.value) ? r[0].value : [];
}
/** Resumo do vendedor gravado no pedido (customer.meta.seller): a taxa fica congelada na venda. */
const sellerStamp = (s) => (s ? { id: s.id, name: s.name, code: s.code || null, rate: Number(s.rate) || 0 } : null);

module.exports = { priceCart, checkCoupon, quoteShipping, round2, takeStock, getSellers, sellerStamp };
