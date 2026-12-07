/* =========================================================
   BEACH POINT — Pixel do Meta + Google Analytics 4 (eventos de compra)
   O código base (fbq / gtag) está no <head> de todas as páginas (build.js).
   content_ids = ID do produto na Shopify (o mesmo do catálogo do Meta,
   content_type "product_group"), para não quebrar os anúncios de catálogo.
   Produto sem shopify_id usa o slug.
   ========================================================= */
(function () {
  const BRL = "BRL";
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const P = () => (window.BP && window.BP.products) || {};
  const fb = (...a) => { try { window.fbq && window.fbq(...a); } catch (e) {} };
  const ga = (...a) => { try { window.gtag && window.gtag(...a); } catch (e) {} };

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
      fb("track", "ViewContent", { content_ids: [x.id], content_type: "product_group", content_name: x.name, content_category: x.cat, value: x.price, currency: BRL });
      ga("event", "view_item", { currency: BRL, value: x.price, items: [gaItem(x, 1)] });
    },
    add(slug, variant, qty) {
      const x = info(slug, variant), q = qty || 1;
      fb("track", "AddToCart", { content_ids: [x.id], content_type: "product_group", content_name: x.name, value: r2(x.price * q), currency: BRL, num_items: q, ...fbExtra([x]) });
      ga("event", "add_to_cart", { currency: BRL, value: r2(x.price * q), items: [gaItem(x, q)] });
    },
    // lines: [{ slug, variant, qty }]
    checkout(lines) {
      if (!lines.length) return;
      const xs = lines.map((l) => ({ ...info(l.slug, l.variant), qty: l.qty }));
      const value = r2(xs.reduce((a, x) => a + x.price * x.qty, 0));
      const num = xs.reduce((a, x) => a + x.qty, 0);
      fb("track", "InitiateCheckout", { content_ids: [...new Set(xs.map((x) => x.id))], content_type: "product_group", num_items: num, value, currency: BRL, ...fbExtra(xs) });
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
  window.BPTrack = T;

  // "Adicionar à sacola" em qualquer lugar do site (main.js dispara bp:add)
  document.addEventListener("bp:add", (e) => {
    const d = e.detail || {};
    if (d.slug) T.add(d.slug, d.variant, d.qty);
  });
})();
