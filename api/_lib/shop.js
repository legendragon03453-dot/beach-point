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

/** Regras extras dos cupons (sem migração): secrets.coupon_rules = { CODIGO: { products: [slugs], first_purchase: bool } }. */
async function getCouponRules() {
  const r = await sb(`/rest/v1/secrets?key=eq.coupon_rules&select=value`);
  const v = r[0]?.value;
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

const PAID = ["paid", "preparing", "shipped", "delivered"];
/** Cliente já tem compra paga? Confere e-mail, CPF (com e sem máscara) e conta logada. */
async function hasPurchase({ email, cpf, userId } = {}) {
  const q = (v) => `"${String(v).replace(/["\\,()]/g, "")}"`;
  const ors = [];
  const em = String(email || "").trim().toLowerCase();
  if (em) ors.push(`customer->>email.eq.${q(em)}`);
  const d = String(cpf || "").replace(/\D/g, "");
  if (d.length === 11) ors.push(`customer->>cpf.eq.${q(d)}`, `customer->>cpf.eq.${q(d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"))}`);
  if (userId) ors.push(`user_id.eq.${q(userId)}`);
  if (!ors.length) return false;
  const rows = await sb(`/rest/v1/orders?select=id&status=in.(${PAID.join(",")})&or=(${encodeURIComponent(ors.join(","))})&limit=1`);
  return rows.length > 0;
}

/** Valida um cupom e devolve { code, type, value, discount, freeShipping, products, first_purchase, lines }.
    lines = itens da sacola já calculados por priceCart (para cupom só de alguns produtos);
    who = { email, cpf, userId } (para cupom de primeira compra). */
async function checkCoupon(code, lines, who = {}) {
  if (!code) return null;
  const c = (await sb(`/rest/v1/coupons?code=eq.${encodeURIComponent(String(code).trim().toUpperCase())}&select=*`))[0];
  if (!c || !c.active) throw fail(404, "Cupom inválido.");
  const rule = (await getCouponRules().catch(() => ({})))[c.code] || {};
  const now = Date.now();
  if (c.starts_at && new Date(c.starts_at).getTime() > now) throw fail(400, "Esse cupom ainda não está valendo.");
  if (c.ends_at && new Date(c.ends_at).getTime() < now) throw fail(400, "Esse cupom expirou.");
  if (c.max_uses && c.uses >= c.max_uses) throw fail(400, "Esse cupom esgotou.");
  const subtotal = round2(lines.reduce((a, l) => a + l.price * l.qty, 0));
  if (subtotal < Number(c.min_order)) throw fail(400, `Esse cupom vale para compras a partir de R$ ${Number(c.min_order).toFixed(2).replace(".", ",")}.`);
  // só alguns produtos: o desconto vale apenas sobre eles
  const only = Array.isArray(rule.products) && rule.products.length ? new Set(rule.products) : null;
  const elig = only ? lines.filter((l) => only.has(l.slug)) : lines;
  if (!elig.length) throw fail(400, "Esse cupom não vale para os produtos da sua sacola.");
  // primeira compra: precisa saber quem é, e não pode ter compra paga
  if (rule.first_purchase) {
    if (!String(who.email || "").trim() && !who.userId) throw fail(400, "Esse cupom é de primeira compra: preencha seu e-mail acima e aplique de novo.");
    if (await hasPurchase(who)) throw fail(400, "Esse cupom é só para a primeira compra, e você já comprou com a gente.");
  }
  const base = round2(elig.reduce((a, l) => a + l.price * l.qty, 0));
  const discount = c.type === "percent" ? round2(base * Number(c.value) / 100) : c.type === "fixed" ? round2(Math.min(base, Number(c.value))) : 0;
  // desconto de cada item (proporcional), para mostrar o preço novo no checkout
  let left = discount;
  const per = elig.map((l, i) => {
    const off = i === elig.length - 1 ? round2(left) : round2(discount * (l.price * l.qty) / (base || 1));
    left = round2(left - off);
    return { slug: l.slug, variant: l.variant || null, off };
  });
  return { code: c.code, type: c.type, value: Number(c.value), discount, freeShipping: c.type === "shipping", description: c.description, products: only ? [...only] : null, first_purchase: !!rule.first_purchase, lines: per };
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

module.exports = { priceCart, checkCoupon, getCouponRules, hasPurchase, quoteShipping, round2, takeStock, getSellers, sellerStamp };
