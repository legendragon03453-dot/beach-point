/* POST { code, items, email?, cpf? } → valida o cupom (e-mail/CPF para cupom de primeira compra) */
const { handler, readBody, send } = require("./_lib/http");
const { userFromReq } = require("./_lib/supabase");
const { priceCart, checkCoupon } = require("./_lib/shop");

module.exports = handler(async (req, res) => {
  const { code, items, email, cpf } = await readBody(req);
  const { lines } = await priceCart(items);
  const user = await userFromReq(req).catch(() => null);
  const c = await checkCoupon(code, lines, { email: email || user?.email, cpf, userId: user?.id });
  send(res, 200, c);
});
