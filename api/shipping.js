/* POST { cep, items:[{slug,qty}] } → opções de frete (SuperFrete) */
const { handler, readBody, send } = require("./_lib/http");
const { priceCart, quoteShipping } = require("./_lib/shop");
const { getContent } = require("./_lib/supabase");

module.exports = handler(async (req, res) => {
  const { cep, items } = await readBody(req);
  const { lines, subtotal } = await priceCart(items);
  let options = await quoteShipping(cep, lines);
  const store = (await getContent("store")) || {};
  const min = Number(store.free_shipping_min) || 0;
  if (min > 0 && subtotal >= min && options.length) options[0] = { ...options[0], price: 0, free: true };
  send(res, 200, { options, subtotal });
});
