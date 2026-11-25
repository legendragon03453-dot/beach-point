/* Custo por item ("Custo por item" das variações na Shopify) — SÓ LEITURA na Shopify.
   Guardado na tabela "secrets" (chave shopify_costs), que é só do servidor: o custo não vai
   para o navegador (a tabela products é lida pelo site público).
   Variáveis: SHOPIFY_STORE_DOMAIN (ex.: minhaloja.myshopify.com) e SHOPIFY_ADMIN_TOKEN
   (app personalizado com read_products e read_inventory). Sem elas, custo = null. */
const { getSecret, setSecret } = require("./supabase");

const API_VERSION = "2026-07";
const QUERY = `query Costs($c: String) { productVariants(first: 250, after: $c) { pageInfo { hasNextPage endCursor } nodes { legacyResourceId product { legacyResourceId } inventoryItem { unitCost { amount currencyCode } } } } }`;
const MAX_AGE = 6 * 3600e3;
const configured = () => !!(process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_ADMIN_TOKEN);

async function fetchCosts() {
  const domain = process.env.SHOPIFY_STORE_DOMAIN.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const variants = {}, products = {};
  let cursor = null;
  for (let page = 0; page < 40; page++) {
    const r = await fetch(`https://${domain}/admin/api/${API_VERSION}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": process.env.SHOPIFY_ADMIN_TOKEN },
      body: JSON.stringify({ query: QUERY, variables: { c: cursor } }),
      signal: AbortSignal.timeout(15000)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.errors) throw new Error(`Shopify ${r.status}: ${JSON.stringify(d.errors || d).slice(0, 300)}`);
    const conn = d.data.productVariants;
    for (const v of conn.nodes) {
      const amount = v.inventoryItem?.unitCost?.amount;
      const cost = amount != null && amount !== "" ? Number(amount) : null;
      variants[v.legacyResourceId] = { product: v.product?.legacyResourceId || null, cost };
      // custo do produto = custo da 1ª variação que tiver custo (usado quando o item não tem variação)
      const pid = v.product?.legacyResourceId;
      if (pid && cost != null && products[pid] == null) products[pid] = cost;
    }
    if (!conn.pageInfo.hasNextPage) break;
    cursor = conn.pageInfo.endCursor;
  }
  const value = { at: new Date().toISOString(), variants, products };
  await setSecret("shopify_costs", value);
  return value;
}

/** Tabela de custos (atualiza da Shopify se tiver mais de 6h). Nunca lança erro. */
async function getCosts({ force = false } = {}) {
  let cached = null;
  try { cached = await getSecret("shopify_costs"); } catch {}
  if (!configured()) return { ...(cached || { variants: {}, products: {} }), source: cached ? "cache" : "none" };
  if (!force && cached && Date.now() - Date.parse(cached.at) < MAX_AGE) return { ...cached, source: "cache" };
  try { return { ...(await fetchCosts()), source: "shopify" }; }
  catch (e) { console.error("[custos] falha ao ler a Shopify:", e.message); return { ...(cached || { variants: {}, products: {} }), source: cached ? "cache (falha na Shopify)" : "erro" }; }
}

module.exports = { getCosts, configured };
