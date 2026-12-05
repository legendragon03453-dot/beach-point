/* POST checkout → cria o pedido e a preferência de pagamento no Mercado Pago.
   Corpo: { items, customer:{name,email,phone,cpf}, address:{cep,street,number,complement,district,city,uf},
            shippingId, coupon, method:'pix'|'card'|'split',
            split:{ amount, methods:['pix'|'card','pix'|'card'] } }  (header Authorization opcional: cliente logado)
   method 'split' = pagamento dividido em 2 (ex.: Pix + cartão ou dois cartões). Cada parte vira uma
   preferência no MP com external_reference "<pedido>|<parte>"; o pedido só fica pago quando as duas forem aprovadas. */
const { handler, readBody, send, origin, fail } = require("./_lib/http");
const { sb, userFromReq, getContent } = require("./_lib/supabase");
const { priceCart, checkCoupon, quoteShipping, round2, getSellers, sellerStamp } = require("./_lib/shop");
const { requestMeta } = require("./_lib/meta");

/* Rastreamento guardado no pedido: UTM da visita, cookies do Meta (fbp/fbc), IP e user agent.
   Usado pela API de Conversões do Meta e pelo painel de resultados. Nunca bloqueia o checkout. */
function trackMeta(req, t) {
  try {
    t = t && typeof t === "object" ? t : {};
    const clip = (v, n) => (v == null || v === "" ? null : String(v).slice(0, n));
    const u = t.utm && typeof t.utm === "object" ? t.utm : {};
    const utm = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) if (u[k]) utm[k] = clip(u[k], 150);
    if (u.at) utm.at = clip(u.at, 40);
    return { ...requestMeta(req), origin: origin(req), fbp: clip(t.fbp, 200), fbc: clip(t.fbc, 400), utm: Object.keys(utm).length ? utm : null };
  } catch { return null; }
}

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") throw fail(405, "Use POST.");
  const b = await readBody(req);
  const c = b.customer || {}, a = b.address || {};
  if (!c.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email || "")) throw fail(400, "Preencha nome e e-mail válidos.");
  if ((c.cpf || "").replace(/\D/g, "").length !== 11) throw fail(400, "Informe um CPF válido.");
  if (!a.cep || !a.street || !a.number || !a.city || !a.uf) throw fail(400, "Preencha o endereço de entrega.");

  const user = await userFromReq(req).catch(() => null);
  // vendedor que mandou o link de carrinho (?vendedor=CODIGO): a comissão fica registrada no pedido
  let seller = null;
  if (b.seller) seller = (await getSellers().catch(() => [])).find((s) => s.active !== false && s.code && s.code === String(b.seller).trim().toUpperCase()) || null;
  const store = (await getContent("store")) || {};
  const { lines, subtotal } = await priceCart(b.items);
  const coupon = b.coupon ? await checkCoupon(b.coupon, lines, { email: c.email, cpf: c.cpf, userId: user?.id }) : null;

  // frete recalculado no servidor
  const options = await quoteShipping(a.cep, lines);
  const ship = options.find((o) => String(o.id) === String(b.shippingId)) || options[0];
  if (!ship) throw fail(400, "Não há frete disponível para esse CEP.");
  const freeMin = Number(store.free_shipping_min) || 0;
  let shipping = (coupon?.freeShipping || (freeMin > 0 && subtotal >= freeMin)) ? 0 : ship.price;

  let discount = coupon?.discount || 0;
  const storeRate = Number(store.pix_discount) || 0;
  // taxa média do Pix na sacola (cada produto pode ter o seu preço no Pix)
  const pixRate = subtotal > 0 ? lines.reduce((a, l) => a + l.price * l.qty * (l.pixRate ?? storeRate), 0) / subtotal : storeRate;
  const goods = Math.max(0, subtotal - discount);
  const split = b.method === "split";
  const pix = b.method === "pix";
  let pixOff = 0, parts = null;
  if (split) {
    // valor de cada parte "cheio"; quem paga no Pix ganha o desconto proporcional à parte dos produtos
    const full = round2(goods + shipping);
    const ms = (b.split?.methods || []).map((m) => (m === "pix" ? "pix" : "card"));
    const a1 = round2(Number(b.split?.amount));
    if (ms.length !== 2 || !(a1 >= 5) || full - a1 < 5) throw fail(400, "No pagamento dividido, cada parte precisa ter pelo menos R$ 5,00.");
    const share = full > 0 ? goods / full : 0;
    parts = [a1, round2(full - a1)].map((base, i) => {
      const off = ms[i] === "pix" ? round2(base * share * pixRate) : 0;
      pixOff += off;
      return { n: i + 1, method: ms[i], base, pix_discount: off, amount: round2(base - off), status: "pending" };
    });
    pixOff = round2(pixOff);
  } else if (pix) pixOff = round2(goods * pixRate);
  discount = round2(discount + pixOff);
  const total = parts ? round2(parts[0].amount + parts[1].amount) : round2(Math.max(0, subtotal - discount) + shipping);

  const [order] = await sb("/rest/v1/orders", {
    method: "POST", headers: { Prefer: "return=representation" },
    body: {
      user_id: user?.id || null,
      customer: { name: c.name.trim(), email: c.email.trim().toLowerCase(), phone: c.phone || "", cpf: c.cpf, meta: { ...(trackMeta(req, b.tracking) || {}), ...(seller ? { seller: sellerStamp(seller) } : {}) } },
      address: a, items: lines.map(({ dims, weight, ...l }) => l),
      subtotal, discount, shipping, total, coupon: coupon?.code || null,
      // cost = valor da cotação SuperFrete (o que a loja paga pela etiqueta, mesmo com frete grátis)
      shipping_service: { id: ship.id, name: ship.name, company: ship.company, days: ship.days, cost: ship.price },
      payment: split ? { method: "split", pix_discount: pixOff, parts } : { method: pix ? "pix" : "card", pix_discount: pixOff }
    }
  });

  const base = origin(req);
  const isLocal = /localhost|127\.0\.0\.1/.test(base);
  const desc = lines.map((l) => `${l.qty}x ${l.name}${l.variant ? ` (${l.variant})` : ""}`).join(", ").slice(0, 250);
  const back = (q) => ({ success: `${base}/pedido.html?id=${order.id}${q}`, pending: `${base}/pedido.html?id=${order.id}${q}`, failure: `${base}/pedido.html?id=${order.id}${q}` });
  const methods = (m) => m === "pix"
    ? { excluded_payment_types: [{ id: "credit_card" }, { id: "debit_card" }, { id: "ticket" }], installments: 1 }
    : { excluded_payment_types: [{ id: "ticket" }], installments: Number(store.installments) || 10 };
  async function preference({ ref, title, amount, ship, method, q, key }) {
    const pref = {
      items: [{ id: `pedido-${order.number}`, title, description: desc, quantity: 1, unit_price: amount, currency_id: "BRL", picture_url: lines[0].image?.startsWith("http") ? lines[0].image : undefined }],
      shipments: ship > 0 ? { cost: ship, mode: "not_specified" } : undefined,
      payer: { name: c.name, email: c.email, identification: { type: "CPF", number: c.cpf.replace(/\D/g, "") } },
      external_reference: ref,
      statement_descriptor: "BEACHPOINT",
      back_urls: back(q),
      auto_return: isLocal ? undefined : "approved",
      notification_url: isLocal ? undefined : `${base}/api/mp-webhook`,
      payment_methods: methods(method)
    };
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST", headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": key }, body: JSON.stringify(pref)
    });
    const p = await r.json();
    if (!r.ok) { console.error("MP", p); throw fail(502, "Não foi possível abrir o pagamento. Tente de novo."); }
    return p;
  }

  if (parts) {
    // o frete já está dentro do valor de cada parte
    for (const pt of parts) {
      const p = await preference({ ref: `${order.id}|${pt.n}`, title: `Pedido Beach Point #${order.number} - pagamento ${pt.n} de 2`, amount: pt.amount, ship: 0, method: pt.method, q: `&parte=${pt.n}`, key: `${order.id}-${pt.n}` });
      Object.assign(pt, { preference_id: p.id, url: p.init_point });
    }
    await sb(`/rest/v1/orders?id=eq.${order.id}`, { method: "PATCH", body: { mp_preference_id: parts.map((x) => x.preference_id).join(","), payment: { method: "split", pix_discount: pixOff, parts } } });
    return send(res, 200, { order: order.id, number: order.number, total, url: parts[0].url, parts: parts.map(({ n, method, amount }) => ({ n, method, amount })) });
  }

  const p = await preference({ ref: order.id, title: `Pedido Beach Point #${order.number}`, amount: round2(total - shipping), ship: shipping, method: pix ? "pix" : "card", q: "", key: order.id });
  await sb(`/rest/v1/orders?id=eq.${order.id}`, { method: "PATCH", body: { mp_preference_id: p.id } });
  send(res, 200, { order: order.id, number: order.number, total, url: p.init_point, sandbox_url: p.sandbox_init_point });
});
