/* GET /api/painel/pedidos?de=AAAA-MM-DD&ate=AAAA-MM-DD[&pagina=N]
   Endpoint SÓ DE LEITURA para o painel de resultados externo.
   Autenticação: "Authorization: Bearer <PAINEL_READ_KEY>" (variável de ambiente da Vercel).
   Datas no fuso de São Paulo (-03:00). 500 pedidos por página.
   Sem dados pessoais do cliente: só cidade e estado.
   Único efeito colateral: pedidos pagos antigos sem taxa do Mercado Pago recebem a taxa/líquido
   buscados no MP pelo payment_id (gravados no próprio pedido, para não buscar de novo). */
const crypto = require("crypto");
const { handler, send, query, fail } = require("./_lib/http");
const { sb } = require("./_lib/supabase");
const { getCosts } = require("./_lib/costs");
const { mpFees } = require("./mp-webhook");

const PAGE = 500;
const BACKFILL_MAX = 40; // por requisição (o resto completa nas próximas chamadas)
const TZ = "-03:00";
const r2 = (n) => (n == null || n === "" || isNaN(n) ? null : Math.round(Number(n) * 100) / 100);
const sp = (iso) => { const t = Date.parse(iso || ""); return isNaN(t) ? null : new Date(t - 3 * 3600e3).toISOString().replace(/\.\d{3}Z$/, TZ); };
const PAID = ["paid", "preparing", "shipped", "delivered"];

function authorized(req) {
  const key = process.env.PAINEL_READ_KEY || "";
  const got = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (key.length < 16 || !got) return false;
  const a = crypto.createHash("sha256").update(key).digest(), b = crypto.createHash("sha256").update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

const methodName = (p) => (p?.method_id === "pix" || p?.type === "bank_transfer" ? "pix" : p?.type === "debit_card" ? "debito" : p?.type === "credit_card" ? "cartao" : p?.method === "pix" ? "pix" : p?.method === "card" ? "cartao" : p?.type || null);

/** Lista de pagamentos do MP do pedido (1, ou 2 no dividido). */
function payments(o) {
  const p = o.payment || {};
  const one = (x, id) => ({
    payment_id: id || x.payment_id || null,
    forma: methodName(x),
    parcelas: x.installments ?? null,
    valor: r2(x.paid_amount ?? x.amount),
    taxa: x.fee !== undefined ? r2(x.fee) : null,
    liquido: x.net_received !== undefined ? r2(x.net_received) : null,
    reembolsado: x.refunded !== undefined ? r2(x.refunded) : null,
    status_mp: x.status || null
  });
  if (p.method === "split") return (p.parts || []).map((pt) => ({ parte: pt.n, ...one(pt) }));
  return o.mp_payment_id || p.status ? [one(p, o.mp_payment_id)] : [];
}

/** Pedidos pagos sem a taxa do MP: busca no Mercado Pago e grava no pedido. */
async function backfillFees(orders) {
  const need = orders.filter((o) => {
    if (!o.mp_payment_id || !(PAID.includes(o.status) || o.status === "refunded")) return false;
    const p = o.payment || {};
    return p.method === "split" ? (p.parts || []).some((pt) => pt.payment_id && pt.fee === undefined) : p.fee === undefined;
  }).slice(0, BACKFILL_MAX);
  const get = async (id) => {
    const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(8000) });
    return r.ok ? r.json() : null;
  };
  let done = 0;
  for (let i = 0; i < need.length; i += 5) {
    await Promise.all(need.slice(i, i + 5).map(async (o) => {
      try {
        const p = { ...(o.payment || {}) };
        if (p.method === "split") {
          p.parts = await Promise.all((p.parts || []).map(async (pt) => {
            if (!pt.payment_id || pt.fee !== undefined) return pt;
            const mp = await get(pt.payment_id);
            return mp ? { ...pt, ...mpFees(mp) } : pt;
          }));
        } else {
          const mp = await get(String(o.mp_payment_id).split(",")[0]);
          if (!mp) return;
          Object.assign(p, mpFees(mp), { installments: p.installments ?? mp.installments, type: p.type ?? mp.payment_type_id, method_id: p.method_id ?? mp.payment_method_id, date: p.date ?? mp.date_approved, paid_amount: p.paid_amount ?? mp.transaction_amount });
        }
        await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: { payment: p } });
        o.payment = p; done++;
      } catch (e) { console.error("[painel] taxa MP do pedido", o.number, e.message); }
    }));
  }
  return { atualizados: done, pendentes: Math.max(0, orders.filter((o) => o.mp_payment_id && (o.payment || {}).fee === undefined && (o.payment || {}).method !== "split").length - done) };
}

function statusOf(o, refunded) {
  if (o.status === "refunded") return refunded > 0 && refunded < Number(o.total) - 0.01 ? "parcialmente reembolsado" : "reembolsado";
  if (o.status === "canceled") return "cancelado";
  if (PAID.includes(o.status)) return refunded > 0 ? (refunded >= Number(o.total) - 0.01 ? "reembolsado" : "parcialmente reembolsado") : "pago";
  return "pendente";
}

module.exports = handler(async (req, res) => {
  if (req.method !== "GET") throw fail(405, "Use GET.");
  if (!authorized(req)) return send(res, 401, { error: "Não autorizado." });

  const q = query(req);
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(q.de || "") || !re.test(q.ate || "")) throw fail(400, "Informe de=AAAA-MM-DD e ate=AAAA-MM-DD.");
  const from = new Date(`${q.de}T00:00:00${TZ}`), to = new Date(Date.parse(`${q.ate}T00:00:00${TZ}`) + 864e5);
  if (isNaN(from) || isNaN(to) || to <= from) throw fail(400, "Período inválido.");
  const page = Math.max(1, parseInt(q.pagina || q.page, 10) || 1);

  const cols = "id,number,status,created_at,items,subtotal,discount,shipping,total,coupon,shipping_service,payment,mp_payment_id,address,customer";
  const rows = await sb(`/rest/v1/orders?select=${cols}&created_at=gte.${encodeURIComponent(from.toISOString())}&created_at=lt.${encodeURIComponent(to.toISOString())}&order=created_at.asc,number.asc&offset=${(page - 1) * PAGE}&limit=${PAGE + 1}`);
  const hasMore = rows.length > PAGE;
  const orders = rows.slice(0, PAGE);

  const fees = await backfillFees(orders);

  // produtos (IDs da Shopify) e custos
  const slugs = [...new Set(orders.flatMap((o) => (o.items || []).map((i) => i.slug)))];
  const prods = slugs.length ? await sb(`/rest/v1/products?slug=in.(${encodeURIComponent(slugs.map((s) => `"${String(s).replace(/"/g, "")}"`).join(","))})&select=slug,shopify_id,variants`) : [];
  const P = Object.fromEntries(prods.map((p) => [p.slug, p]));
  const costs = await getCosts();

  const pedidos = orders.map((o) => {
    const pay = o.payment || {};
    const list = payments(o);
    const refunded = r2(list.reduce((a, x) => a + (x.reembolsado || 0), 0)) || 0;
    const pixOff = r2(pay.pix_discount) || 0;
    const paidAt = pay.method === "split"
      ? ((pay.parts || []).every((pt) => pt.date) ? (pay.parts || []).map((pt) => pt.date).sort().pop() : null)
      : pay.date || null;
    const ss = o.shipping_service || {};
    const meta = o.customer?.meta || {};
    const utm = meta.utm || {};
    const parcelas = list.length ? Math.max(...list.map((x) => Number(x.parcelas) || 0)) || null : null;
    return {
      numero: o.number,
      canal: meta.channel || null,
      criado_em: sp(o.created_at),
      pago_em: sp(paidAt),
      status: statusOf(o, refunded),
      valor_reembolsado: refunded,
      total_pago: r2(o.total),
      subtotal_produtos: r2(o.subtotal),
      cupom: o.coupon ? { codigo: o.coupon, valor: r2(Math.max(0, Number(o.discount) - pixOff)) } : null,
      desconto_pix: pixOff,
      frete: {
        cobrado: r2(o.shipping),
        // custo = cotação da SuperFrete no checkout (gravada a partir de 25/11/2026); antes disso só dá para saber quando o cliente pagou o frete
        custo_loja: ss.cost != null ? r2(ss.cost) : Number(o.shipping) > 0 ? r2(o.shipping) : null,
        servico: [ss.company, ss.name].filter(Boolean).join(" ") || null
      },
      pagamento: {
        forma: pay.method === "split" ? "dividido" : pay.method === "pix" ? "pix" : pay.method === "card" ? "cartao" : null,
        parcelas,
        taxa_total: list.length && list.every((x) => x.taxa != null) ? r2(list.reduce((a, x) => a + x.taxa, 0)) : null,
        liquido_total: list.length && list.every((x) => x.liquido != null) ? r2(list.reduce((a, x) => a + x.liquido, 0)) : null,
        mercado_pago: list
      },
      itens: (o.items || []).map((i) => {
        const p = P[i.slug] || {};
        const v = i.variant ? (p.variants?.items || []).find((x) => x.name === i.variant) : null;
        const vid = v?.sid ? String(v.sid) : null;
        const pid = p.shopify_id ? String(p.shopify_id) : null;
        let cost = vid && costs.variants?.[vid] ? costs.variants[vid].cost : null;
        if (cost == null && pid && !vid) cost = costs.products?.[pid] ?? null;
        return {
          produto: i.name, variacao: i.variant || null, quantidade: i.qty, preco_unitario: r2(i.price),
          slug: i.slug, shopify_product_id: pid, shopify_variant_id: vid,
          custo_unitario: cost == null ? null : r2(cost)
        };
      }),
      origem: { utm_source: utm.utm_source || null, utm_medium: utm.utm_medium || null, utm_campaign: utm.utm_campaign || null, utm_content: utm.utm_content || null },
      cidade: o.address?.city || null,
      estado: o.address?.uf || null
    };
  });

  send(res, 200, {
    periodo: { de: q.de, ate: q.ate, fuso: "America/Sao_Paulo" },
    pagina: page, por_pagina: PAGE, quantidade: pedidos.length, proxima_pagina: hasMore ? page + 1 : null,
    custos: { fonte: costs.source, atualizado_em: costs.at || null },
    taxas_mp: fees,
    pedidos
  });
});
