/* Integração Bling (API v3, OAuth2). Tokens guardados na tabela "secrets". */
const { getSecret, setSecret, sb } = require("./supabase");

const API = "https://api.bling.com.br/Api/v3";
const OAUTH = "https://www.bling.com.br/Api/v3/oauth";
const basic = () => "Basic " + Buffer.from(`${process.env.BLING_CLIENT_ID}:${process.env.BLING_CLIENT_SECRET}`).toString("base64");
const configured = () => !!(process.env.BLING_CLIENT_ID && process.env.BLING_CLIENT_SECRET);

const authUrl = (state) => `${OAUTH}/authorize?response_type=code&client_id=${encodeURIComponent(process.env.BLING_CLIENT_ID)}&state=${encodeURIComponent(state)}`;

async function tokenRequest(params) {
  const r = await fetch(`${OAUTH}/token`, {
    method: "POST",
    headers: { Authorization: basic(), "Content-Type": "application/x-www-form-urlencoded", Accept: "1.0" },
    body: new URLSearchParams(params).toString()
  });
  const d = await r.json();
  if (!r.ok) throw new Error("Bling OAuth: " + JSON.stringify(d));
  const tok = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in - 60) * 1000 };
  await setSecret("bling", tok);
  return tok;
}
const exchangeCode = (code) => tokenRequest({ grant_type: "authorization_code", code });

async function accessToken() {
  const t = await getSecret("bling");
  if (!t) throw new Error("Bling não conectado.");
  if (Date.now() < t.expires_at) return t.access_token;
  return (await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh_token })).access_token;
}

async function api(path, { method = "GET", body } = {}) {
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", Accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  const d = text ? JSON.parse(text) : {};
  if (!r.ok) throw new Error(`Bling ${r.status}: ${text.slice(0, 400)}`);
  return d;
}

/** Puxa produtos do Bling para a loja (cria os novos, atualiza preço/estoque dos que já têm bling_id). */
async function syncProducts() {
  let page = 1, total = 0, created = 0, updated = 0;
  const existing = await sb("/rest/v1/products?select=slug,bling_id");
  const byBling = Object.fromEntries(existing.filter((p) => p.bling_id).map((p) => [p.bling_id, p.slug]));
  const slugs = new Set(existing.map((p) => p.slug));
  for (;;) {
    const d = await api(`/produtos?pagina=${page}&limite=100&criterio=2`);
    const list = d.data || [];
    if (!list.length) break;
    for (const p of list) {
      total++;
      const id = String(p.id);
      const stock = p.estoque?.saldoVirtualTotal;
      if (byBling[id]) {
        await sb(`/rest/v1/products?slug=eq.${encodeURIComponent(byBling[id])}`, { method: "PATCH", body: { price: p.preco, ...(stock !== undefined ? { stock: Math.max(0, Math.floor(stock)) } : {}) } });
        updated++;
      } else {
        let slug = (p.codigo || p.nome).toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "produto-" + id;
        while (slugs.has(slug)) slug += "-b";
        slugs.add(slug);
        await sb("/rest/v1/products", { method: "POST", body: { slug, name: p.nome, price: p.preco || 0, images: p.imagemURL ? [p.imagemURL] : [], bling_id: id, active: false, cat: "acessorios", brand: "", stock: stock !== undefined ? Math.max(0, Math.floor(stock)) : null } });
        created++;
      }
    }
    if (list.length < 100) break;
    page++;
  }
  await setSecret("bling_last_sync", { at: new Date().toISOString(), total, created, updated });
  return { total, created, updated };
}

/** Cria o pedido de venda no Bling a partir de um pedido pago. */
async function pushOrder(order) {
  const c = order.customer || {}, a = order.address || {};
  const contato = await api("/contatos", { method: "POST", body: {
    nome: c.name, tipo: "F", numeroDocumento: (c.cpf || "").replace(/\D/g, ""), email: c.email, celular: c.phone, situacao: "A",
    endereco: { geral: { endereco: a.street, numero: a.number, complemento: a.complement, bairro: a.district, cep: a.cep, municipio: a.city, uf: a.uf } }
  } }).catch(() => null);
  const body = {
    numeroLoja: String(order.number),
    data: order.created_at.slice(0, 10),
    contato: contato?.data?.id ? { id: contato.data.id } : undefined,
    itens: order.items.map((i) => ({ codigo: i.slug, descricao: i.variant ? `${i.name} - ${i.variant}` : i.name, quantidade: i.qty, valor: i.price, ...(i.bling_id ? { produto: { id: Number(i.bling_id) } } : {}) })),
    desconto: { valor: Number(order.discount) || 0, unidade: "REAL" },
    transporte: { frete: Number(order.shipping) || 0 },
    observacoes: `Pedido #${order.number} do site (Mercado Pago ${order.mp_payment_id || ""})`
  };
  const d = await api("/pedidos/vendas", { method: "POST", body });
  const id = String(d.data?.id || "");
  if (id) await sb(`/rest/v1/orders?id=eq.${order.id}`, { method: "PATCH", body: { bling_id: id } });
  return id;
}

module.exports = { configured, authUrl, exchangeCode, api, syncProducts, pushOrder, getSecret };
