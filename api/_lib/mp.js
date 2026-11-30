/* Link de pagamento do Mercado Pago para um pedido já gravado (pedido manual do painel).
   Usa o mesmo external_reference (id do pedido) do checkout: o webhook confirma igual. */
const { fail } = require("./http");

async function paymentLink(order, { base, method, installments = 10 }) {
  const isLocal = /localhost|127\.0\.0\.1/.test(base);
  const c = order.customer || {};
  const back = `${base}/pedido.html?id=${order.id}`;
  const desc = order.items.map((l) => `${l.qty}x ${l.name}${l.variant ? ` (${l.variant})` : ""}`).join(", ").slice(0, 250);
  const goods = Math.round((Number(order.total) - Number(order.shipping || 0)) * 100) / 100;
  const pref = {
    items: [{ id: `pedido-${order.number}`, title: `Pedido Beach Point #${order.number}`, description: desc, quantity: 1, unit_price: goods, currency_id: "BRL" }],
    shipments: Number(order.shipping) > 0 ? { cost: Number(order.shipping), mode: "not_specified" } : undefined,
    payer: { name: c.name, email: c.email || undefined, ...(String(c.cpf || "").replace(/\D/g, "").length === 11 ? { identification: { type: "CPF", number: c.cpf.replace(/\D/g, "") } } : {}) },
    external_reference: order.id,
    statement_descriptor: "BEACHPOINT",
    back_urls: { success: back, pending: back, failure: back },
    auto_return: isLocal ? undefined : "approved",
    notification_url: isLocal ? undefined : `${base}/api/mp-webhook`,
    payment_methods: method === "pix"
      ? { excluded_payment_types: [{ id: "credit_card" }, { id: "debit_card" }, { id: "ticket" }], installments: 1 }
      : { excluded_payment_types: [{ id: "ticket" }], installments }
  };
  if (goods < 0.5) throw fail(400, "Valor do pedido muito baixo para gerar link.");
  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST", headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": `${order.id}-${method}-${Date.now()}` }, body: JSON.stringify(pref)
  });
  const p = await r.json();
  if (!r.ok) { console.error("MP", p); throw fail(502, "O Mercado Pago não gerou o link. Tente de novo."); }
  return { id: p.id, url: p.init_point };
}

module.exports = { paymentLink };
