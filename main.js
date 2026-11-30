/* =========================================================
   BEACH POINT - interações (todas as páginas)
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(() => {
  const BP = window.BP;
  const { products: P, categories, mega, rows, equipCards, brands, testimonials, influencers, faq, company } = BP;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = matchMedia("(hover: hover)").matches;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const CAT_LABEL = { raquetes: "Raquetes", bolas: "Bolas", roupas: "Vestuário", raqueteiras: "Raqueteiras & Mochilas", acessorios: "Acessórios", kits: "Kits" };
  const productHref = (slug) => `produto.html?p=${encodeURIComponent(slug)}`;
  const pix = (v) => v * (1 - BP.PIX_DISCOUNT);
  // texto do parcelamento conforme o painel (com juros do Mercado Pago não dá para prometer o valor da parcela)
  const instText = (total, html) => {
    const n = Number(BP.INSTALLMENTS) || 1, mode = BP.INSTALL_MODE || "value";
    if (mode === "hide" || n < 2 || !total) return "";
    const b = (s) => (html ? `<b>${s}</b>` : s);
    return mode === "plain" ? `em até ${b(n + "x")} no cartão` : `em até ${b(`${n}x de ${brl(total / n)}`)}`;
  };
  // desconto no Pix de um produto: preço no Pix definido no painel (attrs.pix_price) ou o % padrão da loja
  const pixRateOf = (p) => { const pp = Number(p?.attrs?.pix_price); return pp > 0 && pp < p.price ? 1 - pp / p.price : BP.PIX_DISCOUNT; };
  const pixFor = (p, price = p.price) => { const pp = Number(p?.attrs?.pix_price); return pp > 0 && pp < p.price && price === p.price ? pp : price * (1 - pixRateOf(p)); };
  // taxa média de Pix da sacola (cada item com a sua): é a mesma conta do servidor
  const pixRateCart = (entries) => { const sub = entries.reduce((a, [l, q]) => a + l.price * q, 0); return sub > 0 ? entries.reduce((a, [l, q]) => a + l.price * q * pixRateOf(l.p), 0) / sub : BP.PIX_DISCOUNT; };
  const off = (p) => (p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  /* ---------------- toast ---------------- */
  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("is-on"), 2200);
  }

  /* =========================================================
     CARD DE PRODUTO (reutilizado em todas as páginas)
     ========================================================= */
  const HEART = '<svg viewBox="0 0 24 24"><path d="M20.7 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 20.9l8.7-8.6a5.5 5.5 0 0 0 0-7.7z" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function pcard(slug, i = 0) {
    const p = P[slug];
    if (!p) return "";
    const o = off(p);
    const badge = o ? `<span class="pcard__badge">-${o}%</span>` : p.tag ? `<span class="pcard__badge pcard__badge--tag">${p.tag}</span>` : "";
    return `<article class="pcard reveal" style="--d:${(i % 5) * 0.06}s" data-slug="${slug}">
      <a class="pcard__ph${p.contain ? " is-contain" : ""}" href="${productHref(slug)}" tabindex="-1" aria-hidden="true"><img src="${p.img}" alt="" loading="lazy" decoding="async" /></a>
      ${badge}
      <button class="pcard__fav" data-fav="${slug}" aria-label="Favoritar ${p.name}">${HEART}</button>
      <div class="pcard__body">
        <h3 class="pcard__name"><a href="${productHref(slug)}">${p.name}</a></h3>
        <p class="pcard__desc">${p.desc || p.brand + " · " + CAT_LABEL[p.cat]}</p>
        <p class="pcard__price">${p.oldPrice ? `<s>${brl(p.oldPrice)}</s>` : ""}${brl(p.price)}</p>
        <a class="pcard__more" href="${productHref(slug)}">Ver produto</a>
        <button class="pcard__add" data-add="${slug}" aria-label="Adicionar à sacola"><img src="assets/img/ic-bag.svg" alt="" /></button>
      </div>
    </article>`;
  }
  $$("[data-products]").forEach((el) => { el.innerHTML = (rows[el.dataset.products] || []).map(pcard).join(""); });

  /* =========================================================
     FAVORITOS
     ========================================================= */
  let favs = new Set(store.get("bp_favs", []));
  const paintFavs = () => $$("[data-fav]").forEach((b) => b.classList.toggle("is-on", favs.has(b.dataset.fav)));
  paintFavs();

  /* =========================================================
     CARRINHO (localStorage) + finalizar pelo WhatsApp
     ========================================================= */
  let cart = store.get("bp_cart", {});
  // link de carrinho pronto (gerado no painel): ?sacola=slug:2,slug%3A%3Avariação:1&cupom=CODIGO&vendedor=CODIGO
  {
    const q = new URLSearchParams(location.search);
    const raw = (location.search.match(/[?&]sacola=([^&#]*)/) || [])[1];
    if (raw) {
      const next = {};
      raw.split(",").forEach((part) => {
        const i = part.lastIndexOf(":");
        try { const key = decodeURIComponent(i < 0 ? part : part.slice(0, i)); if (key) next[key] = Math.max(1, Math.min(20, parseInt(i < 0 ? "1" : part.slice(i + 1), 10) || 1)); } catch (e) {}
      });
      if (Object.keys(next).length) { cart = next; store.set("bp_cart", cart); }
    }
    if (q.get("cupom")) store.set("bp_coupon", q.get("cupom").trim().toUpperCase());
    if (q.get("vendedor")) store.set("bp_seller", { code: q.get("vendedor").trim().toUpperCase(), t: Date.now() });
    if (raw || q.has("cupom") || q.has("vendedor")) {
      ["sacola", "cupom", "vendedor"].forEach((k) => q.delete(k));
      history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    }
  }
  // item da sacola: "slug" ou "slug::variação" (ex.: raquete com peso e balance)
  function cartLine(key) {
    const i = key.indexOf("::");
    const slug = i < 0 ? key : key.slice(0, i), variant = i < 0 ? "" : key.slice(i + 2);
    const p = P[slug];
    if (!p) return null;
    const vs = p.variants?.items || [];
    if (vs.length && !variant) return null; // precisa escolher a variação
    const v = variant ? vs.find((x) => x.name === variant) : null;
    if (variant && !v) return null;
    return { key, slug, variant, p, img: p.img, price: v && v.price != null ? Number(v.price) : p.price, name: p.name, label: v ? `${p.variants.label || "Variação"}: ${v.name}` : "" };
  }
  const cartEntries = () => Object.entries(cart).map(([k, q]) => [cartLine(k), q]).filter(([l]) => l);
  function renderCart() {
    const entries = cartEntries();
    const count = entries.reduce((a, [, q]) => a + q, 0);
    const total = entries.reduce((a, [l, q]) => a + l.price * q, 0);
    const badge = $("#cartBadge");
    badge.hidden = count === 0;
    badge.textContent = count;
    $("#cartTotal").textContent = brl(total);
    $("#cartPix").textContent = total ? [`ou ${brl(total * (1 - pixRateCart(entries)))} no Pix`, instText(total)].filter(Boolean).join(" · ") : "";
    $("#cartItems").innerHTML = entries.length
      ? entries.map(([l, q]) => `<div class="citem">
          <a href="${productHref(l.slug)}"><img src="${l.img}" alt="" loading="lazy" /></a>
          <div><b>${l.name}</b>${l.label ? `<small class="citem__var">${l.label}</small>` : ""}<span>${brl(l.price * q)}</span>
            <div class="qty"><button data-qty="${l.key}" data-d="-1" aria-label="Diminuir">−</button><em>${q}</em><button data-qty="${l.key}" data-d="1" aria-label="Aumentar">+</button></div>
          </div>
          <button class="rm" data-rm="${l.key}">remover</button>
        </div>`).join("")
      : '<p class="drawer__empty">Sua sacola está vazia.<br/>Bora montar seu kit? 🎾</p>';
    store.set("bp_cart", cart);
    document.dispatchEvent(new CustomEvent("bp:cart"));
  }
  function addToCart(key, src, qty = 1) {
    const slug = key.split("::")[0];
    // produto com variação (peso/balance, tamanho...): escolhe na página do produto
    if (!cartLine(key)) {
      if (P[slug]?.variants && !/[?&]p=/.test(location.search)) { location.href = productHref(slug) + "#variacao"; return; }
      toast(P[slug]?.variants ? `Escolha ${(P[slug].variants.label || "a variação").toLowerCase()}` : "Produto indisponível");
      return;
    }
    cart[key] = (cart[key] || 0) + qty;
    document.dispatchEvent(new CustomEvent("bp:add", { detail: { slug, src, variant: cartLine(key).variant || "", qty } }));
    renderCart();
    const b = $("#cartBadge");
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    toast(`${P[slug].name} adicionado à sacola`);
  }
  renderCart();
  // sacola sincronizada entre abas
  addEventListener("storage", (e) => { if (e.key === "bp_cart") { cart = store.get("bp_cart", {}); renderCart(); } if (e.key === "bp_favs") { favs = new Set(store.get("bp_favs", [])); paintFavs(); } });

  function whatsappOrder() {
    const entries = cartEntries();
    if (!entries.length) { toast("Adicione produtos à sacola"); return; }
    const total = entries.reduce((a, [l, q]) => a + l.price * q, 0);
    const lines = entries.map(([l, q]) => `• ${q}x ${l.name}${l.label ? ` (${l.label})` : ""}: ${brl(l.price * q)}`);
    const msg = `Olá, Beach Point! Quero finalizar meu pedido:\n\n${lines.join("\n")}\n\nSubtotal: ${brl(total)}\n(Pix: ${brl(total * (1 - pixRateCart(entries)))})`;
    window.BPTrack?.whatsapp({ name: "carrinho", value: total, items: entries.map(([l, q]) => ({ slug: l.slug, variant: l.variant, qty: q })) });
    open(`https://wa.me/${company.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  }

  /* =========================================================
     OVERLAYS (sacola / busca)
     ========================================================= */
  const scrim = $("#scrim");
  let openLayer = null;
  function openL(el) {
    closeL();
    openLayer = el;
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
    scrim.classList.add("is-on");
  }
  function closeL() {
    if (!openLayer) return;
    openLayer.classList.remove("is-open");
    openLayer.setAttribute("aria-hidden", "true");
    scrim.classList.remove("is-on");
    openLayer = null;
  }
  scrim.addEventListener("click", closeL);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeL(); closeBubble(true); closeMega(true); } });
  $("#openCart").addEventListener("click", () => openL($("#cartDrawer")));
  $("#openSearch").addEventListener("click", () => openSearch(""));

  function miniCard(slug, i) {
    const p = P[slug];
    return `<a class="bubble__p" style="--i:${i}" href="${productHref(slug)}">
      <div class="ph"><img src="${p.img}" alt="" loading="lazy" decoding="async" /></div>
      <div><b>${p.name}</b><span>${brl(p.price)}</span></div></a>`;
  }

  function openSearch(q) {
    openL($("#search"));
    const inp = $("#searchInput");
    inp.value = q;
    doSearch();
    setTimeout(() => inp.focus(), 60);
  }
  function doSearch() {
    const q = norm($("#searchInput").value.trim());
    const res = Object.keys(P).filter((s) => !q || norm(`${P[s].name} ${P[s].brand} ${CAT_LABEL[P[s].cat]}`).includes(q));
    $("#searchResults").innerHTML = q
      ? (res.length ? res.slice(0, 12).map(miniCard).join("") + `<a class="search__all" href="produtos.html?q=${encodeURIComponent($("#searchInput").value.trim())}">Ver todos os ${res.length} resultados →</a>` : '<p class="search__none">Nenhum produto encontrado.</p>')
      : Object.keys(P).slice(0, 8).map(miniCard).join("");
  }
  let searchT;
  $("#searchInput").addEventListener("input", () => { clearTimeout(searchT); searchT = setTimeout(doSearch, 120); });

  /* clique global (delegação) */
  document.addEventListener("click", (e) => {
    const t = e.target;
    const add = t.closest("[data-add]");
    if (add) { e.preventDefault(); e.stopPropagation(); addToCart(add.dataset.add, add, +(add.dataset.qty || 1)); return; }
    const fav = t.closest("[data-fav]");
    if (fav) {
      e.preventDefault(); e.stopPropagation();
      const s = fav.dataset.fav;
      favs.has(s) ? favs.delete(s) : favs.add(s);
      store.set("bp_favs", [...favs]);
      paintFavs();
      toast(favs.has(s) ? "Adicionado aos favoritos" : "Removido dos favoritos");
      document.dispatchEvent(new CustomEvent("bp:favs"));
      return;
    }
    const qty = t.closest("[data-qty]");
    if (qty) { const s = qty.dataset.qty; cart[s] += +qty.dataset.d; if (cart[s] <= 0) delete cart[s]; renderCart(); return; }
    const rm = t.closest("[data-rm]");
    if (rm) { delete cart[rm.dataset.rm]; renderCart(); return; }
    if (t.closest("[data-close]")) { closeL(); return; }
    // card inteiro clicável (exceto botões/links internos)
    const card = t.closest(".pcard");
    if (card && !t.closest("a,button")) location.href = productHref(card.dataset.slug);
  });
  $("#checkout").addEventListener("click", () => { if (!Object.keys(cart).length) return toast("Adicione produtos à sacola"); location.href = "checkout.html"; });
  $("#checkoutWa")?.addEventListener("click", (e) => { e.preventDefault(); whatsappOrder(); });

  /* =========================================================
     CATEGORIAS (home) - balão de conversa com produtos
     ========================================================= */
  const bubble = $("#bubble");
  let bubbleCat = null, bubbleT, typingT;
  function openBubble(catEl) {
    clearTimeout(bubbleT);
    const wrap = bubble.parentElement;
    const key = catEl.dataset.cat;
    const data = categories[key];
    $$(".cat").forEach((c) => c.classList.toggle("is-active", c === catEl));
    const wide = data.items.length > 3;
    bubble.classList.toggle("bubble--wide", wide);
    const bw = wide ? 640 : 470;
    const wr = wrap.getBoundingClientRect();
    const cr = catEl.getBoundingClientRect();
    const center = cr.left + cr.width / 2 - wr.left;
    const gut = parseFloat(getComputedStyle(wrap).paddingLeft);
    const left = Math.max(gut, Math.min(center - bw / 2, wr.width - gut - bw));
    bubble.style.left = left + "px";
    bubble.style.top = cr.bottom - wr.top + 26 + "px";
    bubble.style.setProperty("--x", center - left + "px");
    if (bubbleCat !== key) {
      bubbleCat = key;
      bubble.innerHTML = `
        <div class="bubble__head">
          <div class="bubble__who"><span class="bubble__avatar"><img src="${$("img", catEl).src}" alt="" /></span>
            <div><b>${data.label}</b><small>Beach Point • online</small></div></div>
          <a class="bubble__all" href="${$(".cat__link", catEl).getAttribute("href")}">Ver tudo →</a>
        </div>
        <div class="bubble__slot"><div class="typing"><i></i><i></i><i></i></div></div>`;
      clearTimeout(typingT);
      typingT = setTimeout(() => {
        const slot = $(".bubble__slot", bubble);
        if (slot && bubbleCat === key) slot.innerHTML = `<div class="bubble__grid">${data.items.map(miniCard).join("")}</div>`;
      }, reduced ? 0 : 420);
    }
    bubble.classList.add("is-open");
    bubble.setAttribute("aria-hidden", "false");
  }
  function closeBubble(now) {
    if (!bubble) return;
    clearTimeout(bubbleT);
    const go = () => {
      bubble.classList.remove("is-open");
      bubble.setAttribute("aria-hidden", "true");
      $$(".cat").forEach((c) => c.classList.remove("is-active"));
      bubbleCat = null;
    };
    now ? go() : (bubbleT = setTimeout(go, 220));
  }
  if (bubble) {
    // clicar no ícone vai direto para a categoria (href normal); passar o mouse abre o balão
    if (canHover) $$(".cat").forEach((c) => {
      c.addEventListener("mouseenter", () => openBubble(c));
      c.addEventListener("mouseleave", () => closeBubble());
    });
    bubble.addEventListener("mouseenter", () => clearTimeout(bubbleT));
    bubble.addEventListener("mouseleave", () => closeBubble());
    addEventListener("resize", () => closeBubble(true));
  }

  /* =========================================================
     MEGA MENU (navbar) - painel largo ao passar o mouse
     ========================================================= */
  const megaEl = $("#mega"), megaInner = $("#megaInner");
  let megaKey = null, megaT;
  function openMega(btn) {
    clearTimeout(megaT);
    const key = btn.dataset.mega;
    const d = mega[key];
    $$(".nav__link").forEach((b) => b.classList.toggle("is-open", b === btn));
    if (megaKey !== key) {
      megaKey = key;
      megaInner.innerHTML = `
        <div class="mega__side">
          <h4>${d.title}${d.tag ? `<span class="mega__tag">${d.tag}</span>` : ""}</h4>
          ${d.links.map(([l, h]) => `<a href="${h}">${l} <span>→</span></a>`).join("")}
        </div>
        <div class="mega__grid">${d.items.map((s, i) => `
          <a class="mega__item" style="--i:${i}" href="${productHref(s)}">
            <div class="ph"><img src="${P[s].img}" alt="" decoding="async" /></div>
            <div><b>${P[s].name}</b><span>${brl(P[s].price)}</span></div>
          </a>`).join("")}</div>`;
      megaEl.classList.remove("is-open"); void megaEl.offsetWidth; // reinicia a animação
    }
    megaEl.classList.add("is-open");
    megaEl.setAttribute("aria-hidden", "false");
  }
  function closeMega(now) {
    clearTimeout(megaT);
    const go = () => { megaEl.classList.remove("is-open"); megaEl.setAttribute("aria-hidden", "true"); $$(".nav__link").forEach((b) => b.classList.remove("is-open")); megaKey = null; };
    now ? go() : (megaT = setTimeout(go, 200));
  }
  if (canHover) {
    $$(".nav__link").forEach((b) => {
      b.addEventListener("mouseenter", () => openMega(b));
      b.addEventListener("mouseleave", () => closeMega());
    });
    megaEl.addEventListener("mouseenter", () => clearTimeout(megaT));
    megaEl.addEventListener("mouseleave", () => closeMega());
  }
  $("#burger").addEventListener("click", () => $("#nav").classList.toggle("menu-open"));
  // destaca o item do menu da página atual
  const here = location.pathname.split("/").pop() + location.search;
  $$(".nav__link").forEach((a) => a.classList.toggle("is-current", here !== "" && a.getAttribute("href") === here));

  /* =========================================================
     CONTEÚDO DA HOME (só roda se a seção existir)
     ========================================================= */
  const fill = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; return el; };
  fill("#equipTrack", equipCards.map((c) => `
    <article class="ecard">
      <div class="ecard__ph"><img class="${c.flip ? "flip" : ""}" src="${c.img}" alt="" loading="lazy" decoding="async" style="object-position:${c.pos || "50% 50%"}" /></div>
      <div class="ecard__panel"><h3>${c.title}</h3><p>${c.text}</p><a href="produtos.html">Saiba Mais</a></div>
    </article>`).join(""));

  fill("#brandsTrack", brands.map((b) => `
    <div class="brand"><img src="${b.src}" alt="" width="${b.w}" height="${b.h}" style="width:${b.w}px;height:${b.h}px" loading="lazy" decoding="async" /></div>`).join(""));

  fill("#testiTrack", testimonials.map((t) => `
    <article class="tcard ${t.dark ? "tcard--dark" : ""}">
      <img src="${t.img}" alt="" loading="lazy" decoding="async" style="object-position:${t.pos || "50% 50%"}" />
      <div class="tquote">
        <img class="tquote__av" src="${t.avatar || t.img}" alt="" loading="lazy" style="object-position:${t.pos || "50% 30%"}" />
        <div class="tquote__who"><b>${t.name}</b><span>${t.meta}</span></div>
        <span class="tquote__mark">“</span>
        <p class="tquote__text">${t.text}</p>
      </div>
    </article>`).join(""));

  fill("#influencersGrid", influencers.map((f, i) => `
    <a class="inf reveal" style="--d:${i * 0.08}s" href="${f.href === "#" ? "produtos.html" : f.href}">
      <img src="${f.img}" alt="${f.name}" loading="lazy" decoding="async" />
      <div class="inf__frame">
        <div class="inf__top"><span class="inf__brand">BEACH<br/>POINT</span><span class="inf__badge">Coleção</span></div>
        <div class="inf__bottom">
          <h3 class="inf__name">${f.name}</h3>
          <span class="inf__cta">Ver coleção <img src="assets/img/ic-colecao.svg" alt="" /></span>
        </div>
      </div>
    </a>`).join(""));

  /* FAQ (acordeão) - usado na home e em páginas com .faq__list */
  const faqList = fill("#faqList", faq.map((f, i) => `
    <div class="faq__item reveal ${i === 0 ? "is-open" : ""}" style="--d:${i * 0.05}s">
      <button class="faq__q" aria-expanded="${i === 0}">${f.q}<span class="faq__icon"></span></button>
      <div class="faq__a"><div><p>${f.a}</p></div></div>
    </div>`).join(""));
  document.addEventListener("click", (e) => {
    const q = e.target.closest(".faq__q");
    if (!q) return;
    const item = q.parentElement, list = item.parentElement;
    const open = !item.classList.contains("is-open");
    $$(".faq__item", list).forEach((it) => { it.classList.remove("is-open"); $(".faq__q", it).setAttribute("aria-expanded", "false"); });
    if (open) { item.classList.add("is-open"); q.setAttribute("aria-expanded", "true"); }
  });

  /* =========================================================
     MARQUEE ENGINE - linhas animadas (vertical e horizontal)
     Só anima o que está visível na tela e com a aba ativa.
     ========================================================= */
  const marquees = [];
  function setupMarquee(root) {
    const track = $(".marquee__track", root);
    const vertical = root.classList.contains("marquee--y");
    const originals = [...track.children];
    const size = () => (vertical ? root.clientHeight : root.clientWidth);
    const tsize = () => (vertical ? track.scrollHeight : track.scrollWidth);
    let guard = 0;
    while (tsize() < size() * 1.2 && guard++ < 20) originals.forEach((n) => track.appendChild(n.cloneNode(true)));
    [...track.children].forEach((n) => { const c = n.cloneNode(true); c.setAttribute("aria-hidden", "true"); track.appendChild(c); });
    const m = {
      root, track, vertical,
      speed: reduced ? 0 : +(root.dataset.speed || 50),
      dir: root.dataset.dir === "down" || root.dataset.dir === "right" ? -1 : 1,
      offset: 0, half: tsize() / 2, paused: false, visible: false, nudge: 0
    };
    if (root.hasAttribute("data-pause")) {
      root.addEventListener("mouseenter", () => (m.paused = true));
      root.addEventListener("mouseleave", () => (m.paused = false));
    }
    new IntersectionObserver(([en]) => { m.visible = en.isIntersecting; if (m.visible) wake(); }, { rootMargin: "100px" }).observe(root);
    marquees.push(m);
    return m;
  }
  $$(".marquee").forEach(setupMarquee);
  const remeasure = () => marquees.forEach((m) => (m.half = (m.vertical ? m.track.scrollHeight : m.track.scrollWidth) / 2));
  let rzT;
  addEventListener("resize", () => { clearTimeout(rzT); rzT = setTimeout(remeasure, 150); });
  document.fonts?.ready.then(remeasure);

  let last = performance.now(), running = false;
  function tick(now) {
    const dt = Math.min(64, now - last) / 1000;
    last = now;
    let any = false;
    for (const m of marquees) {
      if (!m.visible || !m.half) continue;
      any = true;
      let delta = m.paused ? 0 : m.speed * m.dir * dt * (1 + (window.BP_SCROLL_BOOST || 0));
      if (m.nudge) { const step = m.nudge * Math.min(1, dt * 7); m.nudge -= step; if (Math.abs(m.nudge) < 0.5) m.nudge = 0; delta += step; }
      if (!delta) continue;
      m.offset = (((m.offset + delta) % m.half) + m.half) % m.half;
      m.track.style.transform = m.vertical ? `translate3d(0,${-m.offset}px,0)` : `translate3d(${-m.offset}px,0,0)`;
    }
    // nenhuma linha visível: o loop dorme até alguma voltar à tela
    if (any) requestAnimationFrame(tick); else running = false;
  }
  function wake() { if (!running && marquees.length) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  window.BP_MARQUEES = marquees;

  const testiM = marquees.find((m) => m.root.id === "testiMarquee");
  if (testiM) {
    const cardStep = () => { const c = $(".tcard", testiM.track); return c.offsetWidth + parseFloat(getComputedStyle(c).marginRight); };
    $("#testiNext").addEventListener("click", () => { testiM.nudge += cardStep(); wake(); });
    $("#testiPrev").addEventListener("click", () => { testiM.nudge -= cardStep(); wake(); });
  }

  /* =========================================================
     SCROLL: reveal (fallback sem GSAP), navbar, footer
     ========================================================= */
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  const observeReveals = (root = document) => $$(".reveal:not(.is-in)", root).forEach((el) => io.observe(el));
  observeReveals();

  const nav = $("#nav"), mega2 = $(".footer__mega");
  let ticking = false;
  function onScroll() {
    ticking = false;
    nav.classList.toggle("is-scrolled", scrollY > 20);
    const left = document.documentElement.scrollHeight - scrollY - innerHeight;
    const p = Math.max(0, Math.min(1, 1 - left / 700));
    mega2.style.setProperty("--fill", (p * 100).toFixed(1) + "%");
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* =========================================================
     NEWSLETTER
     ========================================================= */
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  $("#newsForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = e.target.email, msg = $("#newsMsg");
    if (!validEmail(inp.value)) { msg.textContent = "Digite um e-mail válido."; msg.className = "news-msg err"; return; }
    if (window.BP_SB) fetch(`${BP_SB.url}/rest/v1/subscribers`, { method: "POST", headers: { apikey: BP_SB.key, Authorization: `Bearer ${BP_SB.key}`, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ email: inp.value.trim().toLowerCase() }) }).catch(() => {});
    msg.textContent = "Pronto! Você vai receber nossas novidades."; msg.className = "news-msg ok";
    inp.value = "";
  });

  $("#year").textContent = new Date().getFullYear();

  /* botão flutuante do WhatsApp (todas as páginas da loja) */
  if (!$(".wa-float")) {
    const wa = document.createElement("a");
    wa.className = "wa-float";
    wa.href = `https://wa.me/${company.whatsapp || "5543998302091"}?text=${encodeURIComponent("Olá, Beach Point! Vim pelo site e quero ajuda.")}`;
    wa.target = "_blank"; wa.rel = "noopener";
    wa.setAttribute("aria-label", "Falar com a Beach Point no WhatsApp");
    wa.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6c-2 0-3.9-.5-5.6-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5 1.9.8 2.6.9 3.6.7.6-.1 1.9-.8 2.1-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4z"/></svg><span>Fale conosco</span>';
    document.body.appendChild(wa);
  }

  /* API compartilhada com pages.js / animations.js */
  window.BPUI = { $, $$, P, brl, pix, pixFor, instText, pixRateOf, pixRateCart, off, norm, store, toast, pcard, miniCard, productHref, CAT_LABEL, addToCart, paintFavs, observeReveals, whatsappOrder, validEmail, getFavs: () => [...favs], getCart: () => ({ ...cart }), cartLine, cartEntries };
});
