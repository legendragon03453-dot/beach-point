/* Notificações do Mercado Pago: atualiza o status do pedido.
   O pagamento é sempre consultado na API do MP (o corpo da notificação não é confiável). */
const { handler, readBody, send, query } = require("./_lib/http");
const { sb } = require("./_lib/supabase");
const bling = require("./_lib/bling");
const { sendPurchase } = require("./_lib/meta");

const mpFees = (p) => ({
  fee: Math.round((p.fee_details || []).reduce((a, f) => a + (Number(f.amount) || 0), 0) * 100) / 100,
  fee_details: (p.fee_details || []).map((f) => ({ type: f.type, amount: f.amount, payer: f.fee_payer })),
  net_received: p.transaction_details?.net_received_amount ?? null,
  refunded: Number(p.transaction_amount_refunded) || 0
});
const MAP = { approved: "paid", authorized: "paid", refunded: "refunded", charged_back: "refunded", cancelled: "canceled", rejected: "canceled" };

module.exports = handler(async (req, res) => {
  const q = query(req), b = await readBody(req);
  const type = b.type || q.type || q.topic;
  const id = b.data?.id || q["data.id"] || q.id;
  if (type !== "payment" || !id) return send(res, 200, { ignored: true });

  const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } });
  if (!r.ok) return send(res, 200, { ignored: "payment not found" });
  const pay = await r.json();
  const [orderId, partNo] = String(pay.external_reference || "").split("|");
  if (!orderId) return send(res, 200, { ignored: "no reference" });
  const [order] = await sb(`/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=*`);
  if (!order) return send(res, 200, { ignored: "order not found" });

  const wasPaid = ["paid", "preparing", "shipped", "delivered"].includes(order.status);
  // taxa do MP (fee_details) e líquido recebido também ficam no pedido (painel de resultados)
  const info = (p) => ({ status: p.status, detail: p.status_detail, type: p.payment_type_id, method_id: p.payment_method_id, installments: p.installments, paid_amount: p.transaction_amount, date: p.date_approved, payment_id: String(p.id), ...mpFees(p) });
  let status, patch;
  if (partNo && order.payment?.method === "split") {
    // pagamento dividido: consulta no MP a situação de CADA parte (evita perder atualização se as notificações chegarem juntas)
    const parts = await Promise.all((order.payment.parts || []).map(async (pt) => {
      const ref = encodeURIComponent(`${order.id}|${pt.n}`);
      const s = await fetch(`https://api.mercadopago.com/v1/payments/search?external_reference=${ref}&sort=date_created&criteria=desc`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } }).then((x) => x.json()).catch(() => ({}));
      const list = s.results || [];
      const best = list.find((p) => p.status === "approved") || list.find((p) => ["refunded", "charged_back"].includes(p.status)) || list[0];
      return best ? { ...pt, ...info(best) } : pt;
    }));
    const all = (st) => parts.every((p) => st.includes(p.status));
    const any = (st) => parts.some((p) => st.includes(p.status));
    status = all(["approved", "authorized"]) ? "paid" : any(["refunded", "charged_back"]) ? "refunded" : "pending";
    const paidIds = parts.filter((p) => p.payment_id).map((p) => p.payment_id);
    patch = {
      mp_payment_id: paidIds.join(",") || null,
      payment: { ...order.payment, parts, status: status === "paid" ? "approved" : parts.map((p) => p.status).join(" + "), paid_amount: parts.filter((p) => p.status === "approved").reduce((a, p) => a + Number(p.paid_amount || 0), 0) }
    };
  } else {
    status = MAP[pay.status] || order.status;
    patch = { mp_payment_id: String(pay.id), payment: { ...(order.payment || {}), ...info(pay) } };
    delete patch.payment.payment_id;
  }
  if (!(wasPaid && ["canceled", "pending"].includes(status))) patch.status = wasPaid && status === "paid" ? order.status : status;
  await sb(`/rest/v1/orders?id=eq.${order.id}`, { method: "PATCH", body: patch });

  if (status === "paid" && !wasPaid) {
    // conta o uso do cupom e baixa o estoque
    if (order.coupon) {
      const [c] = await sb(`/rest/v1/coupons?code=eq.${encodeURIComponent(order.coupon)}&select=uses`);
      if (c) await sb(`/rest/v1/coupons?code=eq.${encodeURIComponent(order.coupon)}`, { method: "PATCH", body: { uses: c.uses + 1 } });
    }
    for (const it of order.items) {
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
    if (bling.configured() && (await bling.getSecret("bling"))) await bling.pushOrder({ ...order, ...patch }).catch((e) => console.error(e));
  }
  // API de Conversões do Meta (só quando pago; envia uma vez; falha não trava nada)
  if (status === "paid") await sendPurchase({ ...order, status: patch.status || order.status });
  send(res, 200, { ok: true, status });
});
module.exports.mpFees = mpFees;
