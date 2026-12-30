/* API de Conversões do Meta: evento Purchase enviado pelo servidor quando o pedido fica pago.
   - event_id = número do pedido (o mesmo eventID do Pixel no navegador → o Meta deduplica)
   - envia uma vez por pedido (marca customer.meta.capi.sent_at no pedido)
   - sem META_CAPI_TOKEN não faz nada; qualquer falha só vai para o log, nunca trava o pedido
   Variáveis: META_CAPI_TOKEN (obrigatória), META_TEST_EVENT_CODE (opcional, "Eventos de teste").
   O código de teste vale SÓ para pedidos com e-mail contendo "+teste"; os demais vão sempre para a
   produção da Meta. Pedido "+teste" sem código de teste configurado não é enviado. */
const crypto = require("crypto");
const { sb } = require("./supabase");

const PIXEL = "1389448392342708";
const GRAPH = "v26.0"; // versão atual da Graph API (v21.0 é desligada em 21/01/2027)
const PROD = /^(www\.)?beachpoint\.com\.br$/;
const PAID = ["paid", "preparing", "shipped", "delivered"];

const sha = (v) => (v ? crypto.createHash("sha256").update(String(v)).digest("hex") : undefined);
const noAccent = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const lower = (s) => String(s || "").trim().toLowerCase();

function phone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length === 10 || d.length === 11) d = "55" + d; // DDD + número
  return d;
}

/** IP, user agent e origem da requisição do checkout (guardados no pedido para usar depois). */
function requestMeta(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return { ip: xf || req.headers["x-real-ip"] || req.socket?.remoteAddress || null, ua: String(req.headers["user-agent"] || "").slice(0, 400) || null };
}

function userData(order) {
  const c = order.customer || {}, a = order.address || {}, m = c.meta || {};
  const parts = lower(c.name).split(/\s+/).filter(Boolean);
  const name = (s) => s.replace(/[^\p{L}]/gu, "");
  // id estável do cliente (conta, senão CPF) → external_id, quando existir
  const extId = order.user_id || String(c.cpf || "").replace(/\D/g, "");
  const ud = {
    em: sha(lower(c.email)),
    ph: sha(phone(c.phone)),
    external_id: sha(extId),
    fn: sha(name(parts[0] || "")),
    ln: sha(parts.length > 1 ? name(parts[parts.length - 1]) : ""),
    ct: sha(noAccent(lower(a.city)).replace(/[^a-z]/g, "")),
    st: sha(noAccent(lower(a.uf)).replace(/[^a-z]/g, "").slice(0, 2)),
    zp: sha(String(a.cep || "").replace(/\D/g, "")),
    country: sha("br"),
    client_ip_address: m.ip || undefined,
    client_user_agent: m.ua || undefined,
    fbp: m.fbp || undefined,
    fbc: m.fbc || undefined
  };
  for (const k of Object.keys(ud)) if (!ud[k]) delete ud[k];
  return ud;
}

/** Envia o Purchase se o pedido estiver pago e ainda não tiver sido enviado. Nunca lança erro. */
async function sendPurchase(order) {
  try {
    const token = process.env.META_CAPI_TOKEN;
    if (!token || !order || !PAID.includes(order.status)) return { skipped: true };
    // relê o pedido para ter os dados completos e o estado atual da marcação
    const [o] = await sb(`/rest/v1/orders?id=eq.${encodeURIComponent(order.id)}&select=id,number,status,items,total,customer,address,payment,created_at,user_id`);
    if (!o || !PAID.includes(o.status)) return { skipped: true };
    const meta = o.customer?.meta || {};
    if (meta.capi?.sent_at) return { skipped: "already sent" };
    // pedido manual (venda lançada no painel) pago no Mercado Pago também vale como conversão
    const isTestOrder = /\+teste/i.test(String(o.customer?.email || ""));
    const test = isTestOrder ? process.env.META_TEST_EVENT_CODE || "" : "";
    if (isTestOrder && !test) { console.log("[CAPI] pedido de teste sem META_TEST_EVENT_CODE, não enviado:", o.number); return { skipped: "test order without code" }; }
    let host = "";
    try { host = new URL(meta.origin || "https://beachpoint.com.br").hostname; } catch {}
    // pedido feito em localhost/prévia só vai para o Meta em modo de teste
    if (!PROD.test(host) && !test) return { skipped: "not production" };

    const slugs = [...new Set((o.items || []).map((i) => i.slug))];
    const prods = slugs.length ? await sb(`/rest/v1/products?slug=in.(${encodeURIComponent(slugs.map((s) => `"${s.replace(/"/g, "")}"`).join(","))})&select=slug,shopify_id`) : [];
    const sid = Object.fromEntries(prods.map((p) => [p.slug, p.shopify_id]));
    const contentIds = [...new Set((o.items || []).map((i) => String(sid[i.slug] || i.slug)))];
    const isManual = meta.channel === "manual";
    // momento do pagamento: payment.date, senão a criação do pedido
    const paidAt = Date.parse(o.payment?.date || "") || Date.parse(o.created_at || "") || Date.now();
    // pedido manual pago há mais de 6 dias não é enviado (evita mandar venda antiga com data de hoje, ex.: ao abrir a página do pedido)
    if (isManual && Date.now() - paidAt > 6 * 864e5) return { skipped: "manual order too old" };
    const eventTime = Math.floor((Date.now() - paidAt < 6 * 864e5 ? paidAt : Date.now()) / 1000);

    const body = {
      data: [{
        event_name: "Purchase",
        event_time: eventTime,
        event_id: String(o.number),
        action_source: isManual ? "chat" : "website",
        ...(isManual ? {} : { event_source_url: `${meta.origin || "https://beachpoint.com.br"}/pedido.html?id=${o.id}` }),
        user_data: userData(o),
        custom_data: {
          value: Math.round(Number(o.total) * 100) / 100,
          currency: "BRL",
          content_ids: contentIds,
          content_type: "product_group",
          num_items: (o.items || []).reduce((a, i) => a + (Number(i.qty) || 1), 0),
          order_id: String(o.number)
        }
      }],
      ...(test ? { test_event_code: test } : {})
    };
    const r = await fetch(`https://graph.facebook.com/${GRAPH}/${PIXEL}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(2500)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("[CAPI] falha no pedido", o.number, r.status, JSON.stringify(d.error || d).slice(0, 500)); return { ok: false }; }
    const capi = { sent_at: new Date().toISOString(), events_received: d.events_received ?? null, fbtrace_id: d.fbtrace_id || null, ...(test ? { test: true } : {}) };
    // modo de teste não marca como enviado (permite repetir o teste e mandar o real depois)
    if (!test) await sb(`/rest/v1/orders?id=eq.${o.id}`, { method: "PATCH", body: { customer: { ...o.customer, meta: { ...meta, capi } } } });
    else console.log("[CAPI] teste enviado, pedido", o.number, JSON.stringify(capi));
    return { ok: true };
  } catch (e) {
    console.error("[CAPI] erro", order?.number, e.message);
    return { ok: false };
  }
}

/* Eventos do navegador espelhados pelo servidor (PageView, ViewContent, AddToCart, InitiateCheckout).
   O navegador gera o event_id e usa o mesmo no fbq({eventID}) → o Meta deduplica.
   Só sai para a Meta quando a página está em beachpoint.com.br / www.beachpoint.com.br.
   Sem dados pessoais: só IP, user agent, fbp e fbc (identificadores técnicos, sem hash pela regra do Meta). */
const BROWSER_EVENTS = new Set(["PageView", "ViewContent", "AddToCart", "InitiateCheckout"]);
const clip = (v, n) => (v == null ? undefined : String(v).slice(0, n));
function customData(c) {
  if (!c || typeof c !== "object") return undefined;
  const out = {};
  const num = (v) => (typeof v === "number" && isFinite(v) ? Math.round(v * 100) / 100 : undefined);
  if (num(c.value) !== undefined) out.value = num(c.value);
  if (c.currency) out.currency = clip(c.currency, 3);
  if (Array.isArray(c.content_ids)) out.content_ids = c.content_ids.slice(0, 50).map((x) => clip(x, 60));
  if (c.content_type) out.content_type = clip(c.content_type, 30);
  if (c.content_name) out.content_name = clip(c.content_name, 150);
  if (c.content_category) out.content_category = clip(c.content_category, 80);
  if (Number.isInteger(c.num_items)) out.num_items = c.num_items;
  if (Array.isArray(c.product_variant_ids)) out.product_variant_ids = c.product_variant_ids.slice(0, 50).map((x) => clip(x, 60));
  return Object.keys(out).length ? out : undefined;
}

/** Envia um evento do navegador pela API de Conversões. Nunca lança erro. */
async function sendBrowserEvent(req, e) {
  try {
    const token = process.env.META_CAPI_TOKEN;
    if (!token || !e || !BROWSER_EVENTS.has(e.event_name) || !e.event_id) return { skipped: true };
    let host = "";
    try { host = new URL(String(e.url || "")).hostname; } catch {}
    if (!PROD.test(host)) return { skipped: "not production" }; // localhost / prévias nunca vão para a Meta
    const test = /^TEST\d{3,12}$/.test(String(e.test_event_code || "")) ? e.test_event_code : "";
    const { ip, ua } = requestMeta(req);
    const user_data = { client_ip_address: ip || undefined, client_user_agent: ua || undefined, fbp: clip(e.fbp, 200), fbc: clip(e.fbc, 500) };
    for (const k of Object.keys(user_data)) if (!user_data[k]) delete user_data[k];
    const body = {
      data: [{
        event_name: e.event_name,
        event_time: Math.floor(Date.now() / 1000),
        event_id: clip(e.event_id, 100),
        action_source: "website",
        event_source_url: clip(e.url, 1000),
        user_data,
        ...(customData(e.custom_data) ? { custom_data: customData(e.custom_data) } : {})
      }],
      ...(test ? { test_event_code: test } : {})
    };
    const r = await fetch(`https://graph.facebook.com/${GRAPH}/${PIXEL}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(2500)
    });
    if (!r.ok) { const d = await r.json().catch(() => ({})); console.error("[CAPI]", e.event_name, r.status, JSON.stringify(d.error || d).slice(0, 400)); return { ok: false }; }
    return { ok: true };
  } catch (err) {
    console.error("[CAPI] erro", e?.event_name, err.message);
    return { ok: false };
  }
}

module.exports = { sendPurchase, sendBrowserEvent, requestMeta, PAID };
