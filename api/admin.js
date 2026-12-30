/* Ações do painel que precisam do servidor. Sempre exige um administrador logado,
   exceto "me" e "claim" (o primeiro usuário a reivindicar vira administrador).
   POST { action, ... }  com Authorization: Bearer <token do Supabase> */
const { handler, readBody, send, origin, fail } = require("./_lib/http");
const { sb, userFromReq, isAdmin, getSecret, getContent } = require("./_lib/supabase");
const bling = require("./_lib/bling");
const { quoteShipping, round2, takeStock, getSellers, sellerStamp, getCouponRules } = require("./_lib/shop");
const { paymentLink } = require("./_lib/mp");
const { sendPurchase } = require("./_lib/meta");

const PAY_LABEL = { pix: "Pix", card: "Cartão", cash: "Dinheiro", transfer: "Transferência", link_pix: "Link Pix (Mercado Pago)", link_card: "Link cartão (Mercado Pago)", other: "Outro" };
const PAID = ["paid", "preparing", "shipped", "delivered"];
const clip = (v, n = 200) => String(v ?? "").trim().slice(0, n);

/** Itens do pedido manual: preço do banco, mas o vendedor pode ajustar o valor unitário. */
async function buildLines(items) {
  const raw = (items || []).map((i) => ({ slug: String(i.slug || ""), variant: i.variant ? String(i.variant) : "", qty: Math.max(1, Math.min(999, parseInt(i.qty, 10) || 1)), price: i.price })).filter((i) => i.slug);
  if (!raw.length) throw fail(400, "Adicione pelo menos um produto.");
  const slugs = [...new Set(raw.map((i) => `"${i.slug.replace(/"/g, "")}"`))].join(",");
  const rows = await sb(`/rest/v1/products?slug=in.(${encodeURIComponent(slugs)})&select=slug,name,price,images,bling_id,variants`);
  const map = Object.fromEntries(rows.map((r) => [r.slug, r]));
  return raw.map((i) => {
    const p = map[i.slug];
    if (!p) throw fail(400, `Produto não encontrado: ${i.slug}`);
    const vs = p.variants?.items || [];
    const v = vs.length ? vs.find((x) => x.name === i.variant) : null;
    if (vs.length && !v) throw fail(400, `Escolha ${(p.variants.label || "a variação").toLowerCase()} de ${p.name}.`);
    const def = v && v.price != null ? Number(v.price) : Number(p.price);
    const price = i.price !== undefined && i.price !== null && i.price !== "" && Number(i.price) >= 0 ? round2(Number(i.price)) : def;
    return { slug: p.slug, name: p.name, ...(v ? { variant: v.name, variant_label: p.variants.label || "Variação" } : {}), qty: i.qty, price, ...(price !== def ? { list_price: def } : {}), image: p.images?.[0] || null, bling_id: p.bling_id };
  });
}
/** Cliente e endereço validados (criar e editar pedido). */
function readCustomer(b) {
  const c = b.customer || {}, a = b.address || {};
  if (!clip(c.name)) throw fail(400, "Informe o nome do cliente.");
  const email = clip(c.email, 160).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw fail(400, "E-mail do cliente inválido.");
  const pickup = !!b.pickup;
  if (!pickup && (!a.cep || !a.street || !a.city || !a.uf)) throw fail(400, "Preencha o endereço de entrega ou marque retirada na loja.");
  return {
    pickup, email,
    customer: { name: clip(c.name, 120), email, phone: clip(c.phone, 30), cpf: clip(c.cpf, 20) },
    address: pickup ? { pickup: true } : { cep: clip(a.cep, 9), street: clip(a.street), number: clip(a.number, 20), complement: clip(a.complement), district: clip(a.district, 80), city: clip(a.city, 80), uf: clip(a.uf, 2).toUpperCase() }
  };
}
const shipService = (b, pickup, shipping) => ({ id: "manual", name: pickup ? "Retirada na loja" : clip(b.shipping?.name, 60) || "Frete combinado", company: null, days: Number(b.shipping?.days) || null, cost: b.shipping?.cost != null && b.shipping.cost !== "" ? Number(b.shipping.cost) : shipping });

/** Pedido pago lançado no painel: baixa o estoque uma única vez e manda ao Bling (se conectado). */
async function manualPaid(o) {
  if (o.payment?.stock_taken) return;
  await takeStock(o.items);
  const payment = { ...(o.payment || {}), stock_taken: true };
  await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: { payment } });
  if (bling.configured() && (await getSecret("bling")) && !o.bling_id) await bling.pushOrder({ ...o, payment }).catch((e) => console.error(e));
}

const AUTH = (p, opts = {}) => fetch(process.env.SUPABASE_URL + "/auth/v1" + p, { ...opts, headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`, "Content-Type": "application/json", ...(opts.headers || {}) } }).then((r) => r.json());

module.exports = handler(async (req, res) => {
  const b = await readBody(req);
  const user = await userFromReq(req);
  if (!user) throw fail(401, "Faça login.");
  const admin = await isAdmin(user.id);

  if (b.action === "me") {
    const any = (await sb("/rest/v1/admins?select=user_id&limit=1")).length > 0;
    return send(res, 200, { admin, canClaim: !any, email: user.email });
  }
  if (b.action === "claim") {
    const any = (await sb("/rest/v1/admins?select=user_id&limit=1")).length > 0;
    if (any) throw fail(403, "Já existe um administrador. Peça para ele te adicionar.");
    await sb("/rest/v1/admins", { method: "POST", body: { user_id: user.id, email: user.email, role: "owner" } });
    return send(res, 200, { ok: true });
  }
  if (!admin) throw fail(403, "Acesso só para administradores.");

  switch (b.action) {
    case "admins": {
      return send(res, 200, await sb("/rest/v1/admins?select=*&order=created_at"));
    }
    case "admin_add": {
      const email = String(b.email || "").trim().toLowerCase();
      const list = await AUTH(`/admin/users?per_page=1000`);
      const u = (list.users || []).find((x) => (x.email || "").toLowerCase() === email);
      if (!u) throw fail(404, "Essa pessoa precisa criar uma conta primeiro (em /admin, botão Criar conta).");
      await sb("/rest/v1/admins?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: { user_id: u.id, email, role: "admin" } });
      return send(res, 200, { ok: true });
    }
    case "admin_remove": {
      if (b.user_id === user.id) throw fail(400, "Você não pode remover a si mesmo.");
      await sb(`/rest/v1/admins?user_id=eq.${b.user_id}`, { method: "DELETE" });
      return send(res, 200, { ok: true });
    }
    case "customers": {
      const list = await AUTH(`/admin/users?per_page=1000`);
      return send(res, 200, (list.users || []).map((u) => ({ id: u.id, email: u.email, name: u.user_metadata?.name || "", phone: u.user_metadata?.phone || "", racket_prefs: u.user_metadata?.racket_prefs || null, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })));
    }
    case "integrations": {
      const out = {};
      out.supabase = { ok: true, detail: process.env.SUPABASE_URL };
      try {
        const r = await fetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } });
        const d = await r.json();
        out.mercadopago = { ok: r.ok, detail: r.ok ? `${d.nickname} (${d.site_id})${/^TEST/i.test(d.nickname || "") ? " · conta de TESTE" : ""}` : d.message, test: /^TEST/i.test(d.nickname || "") };
      } catch (e) { out.mercadopago = { ok: false, detail: e.message }; }
      try {
        const q = await quoteShipping("01310100", [{ weight: 0.8, qty: 1, dims: { h: 6, w: 30, l: 55 } }]);
        out.superfrete = { ok: q.length > 0, detail: q.map((s) => `${s.name} R$ ${s.price.toFixed(2)}`).join(" · ") + " (teste para SP)" };
      } catch (e) { out.superfrete = { ok: false, detail: e.message }; }
      const tok = await getSecret("bling");
      const last = await getSecret("bling_last_sync");
      out.bling = { ok: !!tok, configured: bling.configured(), detail: !bling.configured() ? "Falta configurar BLING_CLIENT_ID e BLING_CLIENT_SECRET." : tok ? "Conectado" : "Pronto para conectar", last };
      return send(res, 200, out);
    }
    case "bling_auth": {
      if (!bling.configured()) throw fail(400, "Configure BLING_CLIENT_ID e BLING_CLIENT_SECRET primeiro.");
      const state = Math.random().toString(36).slice(2);
      await sb("/rest/v1/secrets?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: { key: "bling_state", value: { state, by: user.id, back: origin(req) + "/admin/" } } });
      return send(res, 200, { url: bling.authUrl(state) });
    }
    case "bling_sync": return send(res, 200, await bling.syncProducts());
    case "bling_push": {
      const [o] = await sb(`/rest/v1/orders?id=eq.${b.id}&select=*`);
      if (!o) throw fail(404, "Pedido não encontrado.");
      return send(res, 200, { bling_id: await bling.pushOrder(o) });
    }
    case "bling_disconnect": {
      await sb("/rest/v1/secrets?key=eq.bling", { method: "DELETE" });
      return send(res, 200, { ok: true });
    }
    /* ---------- vendedores (comissão) ---------- */
    case "sellers": return send(res, 200, await getSellers());
    case "seller_save": {
      const x = b.seller || {};
      const name = clip(x.name, 80);
      if (!name) throw fail(400, "Informe o nome do vendedor.");
      const rate = Number(x.rate);
      if (!(rate >= 0 && rate <= 100)) throw fail(400, "Comissão entre 0 e 100%.");
      const code = clip(x.code, 30).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      const list = await getSellers();
      if (code && list.some((s) => s.code === code && s.id !== x.id)) throw fail(400, `O código ${code} já é de outro vendedor.`);
      const row = { id: x.id || Math.random().toString(36).slice(2, 10), name, code: code || null, phone: clip(x.phone, 30), email: clip(x.email, 120), rate, active: x.active !== false };
      const next = list.some((s) => s.id === row.id) ? list.map((s) => (s.id === row.id ? row : s)) : [...list, row];
      await sb("/rest/v1/secrets?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: [{ key: "sellers", value: next, updated_at: new Date().toISOString() }] });
      return send(res, 200, row);
    }
    case "seller_remove": {
      const next = (await getSellers()).filter((s) => s.id !== b.id);
      await sb("/rest/v1/secrets?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: [{ key: "sellers", value: next, updated_at: new Date().toISOString() }] });
      return send(res, 200, { ok: true });
    }
    /* ---------- cupons: produtos e primeira compra (secrets.coupon_rules) ---------- */
    case "coupon_rules": return send(res, 200, await getCouponRules());
    case "coupon_rule_save": {
      const code = clip(b.code, 40).toUpperCase().replace(/\s+/g, "");
      if (!code) throw fail(400, "Cupom sem código.");
      const products = [...new Set((Array.isArray(b.products) ? b.products : []).map((x) => clip(x, 120)).filter(Boolean))];
      const rules = await getCouponRules();
      if (products.length || b.first_purchase) rules[code] = { products, first_purchase: !!b.first_purchase };
      else delete rules[code];
      await sb("/rest/v1/secrets?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: [{ key: "coupon_rules", value: rules, updated_at: new Date().toISOString() }] });
      return send(res, 200, rules[code] || null);
    }
    case "order_seller": {
      const [o] = await sb(`/rest/v1/orders?id=eq.${encodeURIComponent(b.id)}&select=id,customer`);
      if (!o) throw fail(404, "Pedido não encontrado.");
      const s = b.seller_id ? (await getSellers()).find((x) => x.id === b.seller_id) : null;
      if (b.seller_id && !s) throw fail(404, "Vendedor não encontrado.");
      const customer = { ...(o.customer || {}), meta: { ...(o.customer?.meta || {}), seller: sellerStamp(s) } };
      await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: { customer } });
      return send(res, 200, { customer });
    }

    /* ---------- pedido manual (como na Loja Integrada / Shopify) ---------- */
    case "manual_order": {
      const pay = b.pay || {};
      const { pickup, email, customer, address } = readCustomer(b);
      const method = PAY_LABEL[pay.method] ? pay.method : "other";
      const isLink = method.startsWith("link_");
      if (isLink && !email) throw fail(400, "Para gerar o link do Mercado Pago, informe o e-mail do cliente.");
      const lines = await buildLines(b.items);
      const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
      const discount = round2(Math.min(subtotal, Math.max(0, Number(b.discount) || 0)));
      const shipping = round2(Math.max(0, Number(b.shipping?.price) || 0));
      const total = round2(subtotal - discount + shipping);
      const seller = b.seller_id ? (await getSellers()).find((x) => x.id === b.seller_id) : null;
      const paid = !!b.paid && !isLink;

      // liga ao cadastro do cliente (aparece em "Minha conta"), se ele já tiver conta
      let userId = null;
      if (email) {
        const list = await AUTH(`/admin/users?per_page=1000`).catch(() => ({}));
        userId = (list.users || []).find((u) => (u.email || "").toLowerCase() === email)?.id || null;
      }
      const [order] = await sb("/rest/v1/orders", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: {
          user_id: userId,
          status: paid ? "paid" : "pending",
          customer: { ...customer, meta: { channel: "manual", by: user.email, at: new Date().toISOString(), seller: sellerStamp(seller) } },
          address,
          items: lines, subtotal, discount, shipping, total, coupon: null,
          shipping_service: shipService(b, pickup, shipping),
          payment: { method, label: PAY_LABEL[method], manual: true, installments: Math.max(1, parseInt(pay.installments, 10) || 1), pix_discount: 0, ...(paid ? { status: "approved", date: new Date().toISOString(), paid_amount: total } : {}) },
          notes: clip(b.notes, 2000) || null
        }
      });
      let url = null;
      if (isLink) {
        const store = (await getContent("store")) || {};
        const l = await paymentLink(order, { base: origin(req), method: method === "link_pix" ? "pix" : "card", installments: Number(store.installments) || 18 });
        url = l.url;
        await sb(`/rest/v1/orders?id=eq.${order.id}`, { method: "PATCH", body: { mp_preference_id: l.id, payment: { ...order.payment, link: url } } });
      }
      if (paid) { await manualPaid(order).catch((e) => console.error(e)); await sendPurchase(order).catch((e) => console.error(e)); }
      return send(res, 200, { id: order.id, number: order.number, total, url });
    }
    /* ---------- editar pedido ----------
       Pedido manual ainda não pago: edita tudo (itens, valores, pagamento).
       Pago, reembolsado ou do site: só cliente, endereço e forma de envio (valores ficam travados). */
    case "order_edit": {
      const [o] = await sb(`/rest/v1/orders?id=eq.${encodeURIComponent(b.id)}&select=*`);
      if (!o) throw fail(404, "Pedido não encontrado.");
      const full = o.customer?.meta?.channel === "manual" && !PAID.includes(o.status) && o.status !== "refunded";
      const { pickup, email, customer, address } = readCustomer(b);
      const meta = { ...(o.customer?.meta || {}), edits: [...(o.customer?.meta?.edits || []), { by: user.email, at: new Date().toISOString(), full }].slice(-20) };
      if ("seller_id" in b) { const s = b.seller_id ? (await getSellers()).find((x) => x.id === b.seller_id) : null; if (!b.seller_id || s) meta.seller = sellerStamp(s); }
      const patch = { customer: { ...customer, meta }, address, notes: "notes" in b ? clip(b.notes, 2000) || null : o.notes };
      let url = null;
      if (!full) {
        // valores travados: muda só o nome do envio (o frete cobrado continua o mesmo)
        patch.shipping_service = { ...(o.shipping_service || {}), name: pickup ? "Retirada na loja" : clip(b.shipping?.name, 60) || o.shipping_service?.name || "Frete combinado" };
      } else {
        const pay = b.pay || {};
        const method = PAY_LABEL[pay.method] ? pay.method : "other";
        const isLink = method.startsWith("link_");
        if (isLink && !email) throw fail(400, "Para gerar o link do Mercado Pago, informe o e-mail do cliente.");
        const lines = await buildLines(b.items);
        const subtotal = round2(lines.reduce((a, l) => a + l.price * l.qty, 0));
        const discount = round2(Math.min(subtotal, Math.max(0, Number(b.discount) || 0)));
        const shipping = pickup ? 0 : round2(Math.max(0, Number(b.shipping?.price) || 0));
        const total = round2(subtotal - discount + shipping);
        const paid = !!b.paid && !isLink;
        Object.assign(patch, {
          items: lines, subtotal, discount, shipping, total,
          shipping_service: shipService(b, pickup, shipping),
          status: paid ? "paid" : o.status === "canceled" ? "pending" : o.status,
          // link antigo do Mercado Pago cobra o valor velho: sai do pedido
          mp_preference_id: null,
          payment: { method, label: PAY_LABEL[method], manual: true, installments: Math.max(1, parseInt(pay.installments, 10) || 1), pix_discount: 0, ...(o.payment?.stock_taken ? { stock_taken: true } : {}), ...(paid ? { status: "approved", date: new Date().toISOString(), paid_amount: total } : {}) }
        });
        if (isLink) {
          const store = (await getContent("store")) || {};
          const l = await paymentLink({ ...o, ...patch }, { base: origin(req), method: method === "link_pix" ? "pix" : "card", installments: Number(store.installments) || 18 });
          url = l.url;
          patch.mp_preference_id = l.id;
          patch.payment.link = url;
        }
      }
      await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: patch });
      const [upd] = await sb(`/rest/v1/orders?id=eq.${o.id}&select=*`);
      if (full && PAID.includes(upd.status)) { await manualPaid(upd).catch((e) => console.error(e)); await sendPurchase(upd).catch((e) => console.error(e)); }
      return send(res, 200, { order: upd, url, full });
    }
    /* ---------- mudar o endereço (slug) de um produto ----------
       Atualiza avaliações, seções do site que citam o produto e pedidos não pagos,
       e guarda o endereço antigo em attrs.old_slugs (links velhos redirecionam). */
    case "product_rename": {
      const from = String(b.from || "");
      const to = String(b.to || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
      if (!to) throw fail(400, "Endereço inválido. Use letras, números e hífen.");
      if (to === from) return send(res, 200, { slug: to });
      const [p] = await sb(`/rest/v1/products?slug=eq.${encodeURIComponent(from)}&select=id,slug,attrs`);
      if (!p) throw fail(404, "Produto não encontrado.");
      const [taken] = await sb(`/rest/v1/products?slug=eq.${encodeURIComponent(to)}&select=id`);
      if (taken) throw fail(400, `Já existe um produto com o endereço "${to}".`);
      const old = [...new Set([...(p.attrs?.old_slugs || []), from])].filter((x) => x !== to).slice(-10);
      await sb(`/rest/v1/products?id=eq.${p.id}`, { method: "PATCH", body: { slug: to, attrs: { ...(p.attrs || {}), old_slugs: old } } });
      // outros produtos que tinham esse endereço como antigo deixam de ter (evita redirecionar errado)
      await sb(`/rest/v1/reviews?product_slug=eq.${encodeURIComponent(from)}`, { method: "PATCH", body: { product_slug: to } }).catch((e) => console.error(e));
      // seções do site (vitrines, coleções, menus) guardam o slug como texto
      const needle = JSON.stringify(from);
      for (const row of await sb(`/rest/v1/site_content?select=key,value`)) {
        const txt = JSON.stringify(row.value);
        if (!txt.includes(needle)) continue;
        await sb(`/rest/v1/site_content?key=eq.${encodeURIComponent(row.key)}`, { method: "PATCH", body: { value: JSON.parse(txt.split(needle).join(JSON.stringify(to))) } });
      }
      // pedidos ainda não pagos: o estoque baixa pelo slug na hora do pagamento
      const pend = await sb(`/rest/v1/orders?status=eq.pending&items=cs.${encodeURIComponent(JSON.stringify([{ slug: from }]))}&select=id,items`).catch(() => []);
      for (const o of pend) await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: { items: o.items.map((i) => (i.slug === from ? { ...i, slug: to } : i)) } });
      return send(res, 200, { slug: to, old });
    }
    case "order_link": {
      const [o] = await sb(`/rest/v1/orders?id=eq.${encodeURIComponent(b.id)}&select=*`);
      if (!o) throw fail(404, "Pedido não encontrado.");
      if (PAID.includes(o.status)) throw fail(400, "Esse pedido já está pago.");
      if (!o.customer?.email) throw fail(400, "O pedido não tem e-mail do cliente.");
      const store = (await getContent("store")) || {};
      const l = await paymentLink(o, { base: origin(req), method: b.method === "pix" ? "pix" : "card", installments: Number(store.installments) || 18 });
      await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: { mp_preference_id: l.id, payment: { ...(o.payment || {}), link: l.url } } });
      return send(res, 200, { url: l.url });
    }
    case "manual_paid": {
      const [o] = await sb(`/rest/v1/orders?id=eq.${encodeURIComponent(b.id)}&select=*`);
      if (!o) throw fail(404, "Pedido não encontrado.");
      if (o.customer?.meta?.channel !== "manual" || !PAID.includes(o.status)) return send(res, 200, { skipped: true });
      await manualPaid(o);
      await sendPurchase(o).catch((e) => console.error(e));
      return send(res, 200, { ok: true });
    }
    default: throw fail(400, "Ação desconhecida.");
  }
});
