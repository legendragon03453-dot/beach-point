/* Retorno do OAuth do Bling: troca o código pelo token e volta ao painel. */
const { handler, query, fail } = require("./_lib/http");
const { getSecret, sb } = require("./_lib/supabase");
const bling = require("./_lib/bling");

module.exports = handler(async (req, res) => {
  const { code, state } = query(req);
  const saved = await getSecret("bling_state");
  if (!code || !saved || saved.state !== state) throw fail(400, "Autorização do Bling inválida ou expirada. Tente conectar de novo pelo painel.");
  await bling.exchangeCode(code);
  await sb("/rest/v1/secrets?key=eq.bling_state", { method: "DELETE" });
  res.statusCode = 302;
  res.setHeader("Location", (saved.back || "/admin/") + "?bling=ok#integracoes");
  res.end();
});
