/* POST { code, items } → valida o cupom */
const { handler, readBody, send } = require("./_lib/http");
const { priceCart, checkCoupon } = require("./_lib/shop");

module.exports = handler(async (req, res) => {
  const { code, items } = await readBody(req);
  const { subtotal } = await priceCart(items);
  const c = await checkCoupon(code, subtotal);
  send(res, 200, c);
});
