/* GET ?id=<uuid> → status público do pedido (página de obrigado).
   Também confirma o pagamento direto no MP se ainda estiver pendente (caso o webhook demore). */
const { handler, send, query, fail } = require("./_lib/http");
const { sb } = require("./_lib/supabase");

module.exports = handler(async (req, res) => {
  const { id, payment_id } = query(req);
  if (!/^[0-9a-f-]{36}$/i.test(id || "")) throw fail(400, "Pedido inválido.");
  let [o] = await sb(`/rest/v1/orders?id=eq.${id}&select=id,number,status,items,subtotal,discount,shipping,total,coupon,shipping_service,payment,tracking,created_at,customer,mp_payment_id`);
  if (!o) throw fail(404, "Pedido não encontrado.");
  if (o.status === "pending" && payment_id) {
    // o retorno do MP traz ?payment_id=; reaproveita o webhook para validar
    const hook = require("./mp-webhook");
    await new Promise((resolve) => hook({ method: "POST", url: "/", headers: {}, body: { type: "payment", data: { id: payment_id } } }, { setHeader() {}, end: resolve, statusCode: 200 }));
    [o] = await sb(`/rest/v1/orders?id=eq.${id}&select=id,number,status,items,subtotal,discount,shipping,total,coupon,shipping_service,payment,tracking,created_at,customer,mp_payment_id`);
  }
  // garantia: se o pedido já está pago e o Purchase do servidor ainda não saiu (ex.: falha no webhook), tenta de novo
  if (["paid", "preparing", "shipped", "delivered"].includes(o.status) && process.env.META_CAPI_TOKEN && !o.customer?.meta?.capi?.sent_at) await require("./_lib/meta").sendPurchase(o);
  const { customer, ...pub } = o;
  send(res, 200, { ...pub, first_name: (customer?.name || "").split(" ")[0] });
});
