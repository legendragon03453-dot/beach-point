/* =========================================================
   BEACH POINT — Pixel do Meta + Google Analytics 4 (eventos de compra)
   O código base (fbq / gtag) está no <head> de todas as páginas (build.js).
   content_ids = ID do produto na Shopify (o mesmo do catálogo do Meta,
   content_type "product_group"), para não quebrar os anúncios de catálogo.
   Produto sem shopify_id usa o slug.
   O Pixel e o GA4 só carregam em beachpoint.com.br (ver <head>); fora dele
   fbq/gtag não existem e todas as chamadas abaixo viram no-op.
   PageView, ViewContent, AddToCart e InitiateCheckout também vão pelo servidor
   (API de Conversões, via /api/track) com o mesmo event_id do fbq; o Purchase
   vai pelo webhook do Mercado Pago (api/_lib/meta.js) com event_id = nº do pedido.
   ========================================================= */
(function () {
  const BRL = "BRL";
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const P = () => (window.BP && window.BP.products) || {};
  const fb = (...a) => { try { window.fbq && window.fbq(...a); } catch (e) {} };
  const ga = (...a) => { try { window.gtag && window.gtag(...a); } catch (e) {} };
  const cookie = (n) => { const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  // ---- API de Conversões: o mesmo evento sai do navegador (fbq) e do servidor (/api/track), com o mesmo event_id ----
  // Só no domínio oficial (BP_TRACKING, definido no <head>); em localhost/prévia nada é enviado.
  const newId = (name) => name + "." + Date.now().toString(36) + "." + Math.random().toString(36).slice(2, 10);
  let testCode = "";
  try {
    const tc = new URLSearchParams(location.search).get("test_event_code");
    if (tc && /^TEST\d{3,12}$/.test(tc)) sessionStorage.setItem("bp_test_code", tc);
    testCode = sessionStorage.getItem("bp_test_code") || "";
  } catch (e) {}
  function server(name, id, custom) {
    if (!window.BP_TRACKING) return;
    const go = (beacon) => {
      const body = JSON.stringify({ capi: { event_name: name, event_id: id, url: location.href.slice(0, 1000), fbp: cookie("_fbp") || null, fbc: cookie("_fbc") || lsGet("bp_fbc") || null, custom_data: custom || null, ...(testCode ? { test_event_code: testCode } : {}) } });
      if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      else fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    };
    // espera o fbevents.js criar o cookie _fbp (até 1,5s); se a página fechar antes, envia na hora
    let done = false, tries = 0;
    const send = (beacon) => { if (done) return; done = true; removeEventListener("pagehide", onHide); go(beacon); };
    const onHide = () => send(true);
    addEventListener("pagehide", onHide);
    (function wait() { if (cookie("_fbp") || tries++ >= 10) send(false); else setTimeout(wait, 150); })();
  }
  // fbq + servidor com o mesmo event_id
  const track = (name, params) => { const id = newId(name); fb("track", name, params, { eventID: id }); server(name, id, params); };

  // linha → dados do produto/variação
  function info(slug, variant) {
    const p = P()[slug] || {};
    const v = variant && p.variants ? (p.variants.items || []).find((x) => x.name === variant) : null;
    return {
      id: String(p.sid || slug),
      vid: v && v.sid ? String(v.sid) : null,
      name: p.name || slug,
      brand: p.brand || "",
      cat: p.cat || "",
      variant: variant || "",
      price: r2(v && v.price != null ? v.price : p.price)
    };
  }
  const gaItem = (x, qty) => ({ item_id: x.id, item_name: x.name, item_brand: x.brand, item_category: x.cat, item_variant: x.variant || undefined, price: x.price, quantity: qty || 1 });
  const fbExtra = (list) => {
    const vids = list.map((x) => x.vid).filter(Boolean);
    return vids.length ? { product_variant_ids: vids } : {};
  };

  const T = {
    view(slug) {
      const x = info(slug);
      track("ViewContent", { content_ids: [x.id], content_type: "product_group", content_name: x.name, content_category: x.cat, value: x.price, currency: BRL });
      ga("event", "view_item", { currency: BRL, value: x.price, items: [gaItem(x, 1)] });
    },
    add(slug, variant, qty) {
      const x = info(slug, variant), q = qty || 1;
      track("AddToCart", { content_ids: [x.id], content_type: "product_group", content_name: x.name, value: r2(x.price * q), currency: BRL, num_items: q, ...fbExtra([x]) });
      ga("event", "add_to_cart", { currency: BRL, value: r2(x.price * q), items: [gaItem(x, q)] });
    },
    // lines: [{ slug, variant, qty }]
    checkout(lines) {
      if (!lines.length) return;
      // uma vez por sessão do navegador para a mesma sacola (recarregar o checkout não repete);
      // se itens ou quantidades mudarem, dispara de novo. Vale para o Meta e para o GA4.
      const sig = lines.map((l) => [l.slug, l.variant || "", l.qty].join("|")).sort().join(";");
      try { if (sessionStorage.getItem("bp_ic_sig") === sig) return; sessionStorage.setItem("bp_ic_sig", sig); } catch (e) {}
      const xs = lines.map((l) => ({ ...info(l.slug, l.variant), qty: l.qty }));
      const value = r2(xs.reduce((a, x) => a + x.price * x.qty, 0));
      const num = xs.reduce((a, x) => a + x.qty, 0);
      track("InitiateCheckout", { content_ids: [...new Set(xs.map((x) => x.id))], content_type: "product_group", num_items: num, value, currency: BRL, ...fbExtra(xs) });
      ga("event", "begin_checkout", { currency: BRL, value, items: xs.map((x) => gaItem(x, x.qty)) });
    },
    // pedido confirmado: dispara uma vez por pedido (eventID = número do pedido)
    purchase(o) {
      const key = "bp_px_" + o.number;
      try { if (localStorage.getItem(key)) return; } catch (e) {}
      const xs = (o.items || []).map((i) => ({ ...info(i.slug, i.variant), price: r2(i.price), qty: i.qty || 1, name: i.name || info(i.slug).name }));
      const value = r2(o.total);
      fb("track", "Purchase", { content_ids: [...new Set(xs.map((x) => x.id))], content_type: "product_group", num_items: xs.reduce((a, x) => a + x.qty, 0), value, currency: BRL, ...fbExtra(xs) }, { eventID: String(o.number) });
      ga("event", "purchase", { transaction_id: String(o.number), value, currency: BRL, shipping: r2(o.shipping), coupon: o.coupon || undefined, items: xs.map((x) => gaItem(x, x.qty)) });
      try { localStorage.setItem(key, "1"); } catch (e) {}
    }
  };
  // clique que abre o WhatsApp → Contact (Meta) + generate_lead (GA4)
  // d: { name, value, items:[{slug,variant,qty}] }
  T.whatsapp = function (d) {
    d = d || {};
    const xs = (d.items || []).map((l) => ({ ...info(l.slug, l.variant), qty: l.qty || 1 }));
    const value = r2(d.value != null ? d.value : xs.reduce((a, x) => a + x.price * x.qty, 0));
    const name = d.name || (xs.length === 1 ? xs[0].name : "site");
    fb("track", "Contact", { content_name: name, value, currency: BRL, ...(xs.length ? { content_ids: [...new Set(xs.map((x) => x.id))], content_type: "product_group" } : {}) });
    ga("event", "generate_lead", { method: "whatsapp", value, currency: BRL, item_name: name, ...(xs.length ? { items: xs.map((x) => gaItem(x, x.qty)) } : {}) });
  };
  // clique em "Pagar com Mercado Pago" / "Pagar 1º pagamento"
  // d: { lines:[{slug,variant,qty}], value, payment_type: 'pix'|'cartao'|'pix+cartao'... }
  T.payment = function (d) {
    const xs = (d.lines || []).map((l) => ({ ...info(l.slug, l.variant), qty: l.qty || 1 }));
    const value = r2(d.value);
    fb("track", "AddPaymentInfo", { value, currency: BRL, content_ids: [...new Set(xs.map((x) => x.id))], content_type: "product_group", ...fbExtra(xs) });
    ga("event", "add_payment_info", { currency: BRL, value, payment_type: d.payment_type, items: xs.map((x) => gaItem(x, x.qty)) });
  };

  // ---- origem da visita (UTM) e identificadores do Meta, guardados para o pedido ----
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
  try {
    const q = new URLSearchParams(location.search);
    const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    if (keys.some((k) => q.get(k))) {
      const u = { at: new Date().toISOString(), landing: location.pathname };
      keys.forEach((k) => { if (q.get(k)) u[k] = q.get(k).slice(0, 150); });
      ls("bp_utm", JSON.stringify(u)); // última visita com UTM vence
    }
    const fbclid = q.get("fbclid");
    if (fbclid) ls("bp_fbc", "fb.1." + Date.now() + "." + fbclid);
  } catch (e) {}
  // dados que vão junto no checkout (o servidor completa com IP e user agent)
  T.context = function () {
    let utm = null;
    try { utm = JSON.parse(ls("bp_utm") || "null"); } catch (e) {}
    return { utm, fbp: cookie("_fbp") || null, fbc: cookie("_fbc") || ls("bp_fbc") || null, url: location.href.slice(0, 500) };
  };

  window.BPTrack = T;

  // PageView: o fbq já disparou no <head> com window.BP_PV_ID; aqui vai a cópia do servidor com o mesmo id
  if (window.BP_PV_ID) server("PageView", window.BP_PV_ID, null);

  // qualquer link do site que abre o WhatsApp da loja (cabeçalho, rodapé, botão flutuante, pedido...)
  // captura antes do navegador seguir o link; links na mesma aba esperam o evento sair
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com/send"]');
    if (!a || /wa\.me\/\?/.test(a.href)) return; // wa.me/?text= = compartilhar post, não é contato
    const ds = a.dataset || {};
    let d = { name: ds.waName, value: ds.waValue != null ? Number(ds.waValue) : undefined };
    if (ds.waSlug) d.items = [{ slug: ds.waSlug, qty: 1 }];
    else if (!d.name) {
      const slug = /produto/.test(location.pathname) && new URLSearchParams(location.search).get("p");
      if (slug && P()[slug]) d.items = [{ slug, qty: 1 }];
      else if (/pedido/.test(location.pathname)) d.name = "pedido";
    }
    T.whatsapp(d);
    const sameTab = (a.target || "_self") === "_self" && !e.ctrlKey && !e.metaKey && !e.shiftKey;
    if (sameTab && (window.fbq || window.gtag)) { e.preventDefault(); const href = a.href; setTimeout(() => { location.href = href; }, 300); }
  }, true);

  // "Adicionar à sacola" em qualquer lugar do site (main.js dispara bp:add)
  document.addEventListener("bp:add", (e) => {
    const d = e.detail || {};
    if (d.slug) T.add(d.slug, d.variant, d.qty);
  });
})();
