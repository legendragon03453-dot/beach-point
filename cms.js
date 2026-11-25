/* =========================================================
   BEACH POINT — conteúdo vindo do painel (Supabase)
   Carrega produtos e textos editáveis, aplica no site e libera
   o restante dos scripts (window.BP_READY).
   - Visitas seguintes abrem na hora com o cache e atualizam em segundo plano.
   - Se o banco estiver fora do ar, o site usa os dados de data.js.
   ========================================================= */
(() => {
  const SB_URL = "https://wovxeaabxplfljswwmss.supabase.co";
  const SB_KEY = "sb_publishable_2OCjm0OoTIFmUvf-iyVtjw_n13R8RxB"; // chave pública (somente leitura com RLS)
  window.BP_SB = { url: SB_URL, key: SB_KEY };
  // cliente do Supabase (login de clientes, avaliações) nas páginas que carregam a biblioteca
  if (window.supabase?.createClient) window.BP_SUPA = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: "bp_auth" } });
  const BP = window.BP;
  const CACHE = "bp_cms_v1";
  const fresh = /[?&](fresh|heatmap|preview|edit)=/.test(location.search);

  const rest = (p) => fetch(`${SB_URL}/rest/v1/${p}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const load = () => Promise.all([
    rest("products?select=*&active=eq.true&order=featured.desc,relevance.desc,sort.asc"),
    rest("site_content?select=key,value")
  ]).then(([products, content]) => ({ products, content: Object.fromEntries(content.map((r) => [r.key, r.value])), at: Date.now() }));

  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  // faixa do topo: se o texto não cabe numa linha (celular), ele passa correndo em vez de quebrar em 2 linhas
  function fitAnnounce(bar) {
    const link = bar.querySelector("a"); if (!link) return;
    const text = (link.querySelector(".announce__t")?.textContent || link.textContent).trim();
    const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    bar.classList.remove("is-marquee"); link.textContent = text;
    const fits = () => { bar.style.whiteSpace = "nowrap"; const ok = link.scrollWidth <= link.clientWidth + 1; bar.style.whiteSpace = ""; return ok; };
    if (fits() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    bar.classList.add("is-marquee");
    link.innerHTML = `<span class="announce__track" style="--dur:${Math.max(12, Math.round(text.length / 5))}s"><span class="announce__t">${esc(text)}</span><span class="announce__t" aria-hidden="true">${esc(text)}</span></span>`;
    link.setAttribute("aria-label", text);
  }
  let annW = innerWidth;
  addEventListener("resize", () => { if (Math.abs(innerWidth - annW) < 40) return; annW = innerWidth; const b = document.getElementById("announce"); if (b && !b.hidden) fitAnnounce(b); });

  function apply(d) {
    if (!d || !Array.isArray(d.products)) return;
    const c = d.content || {};
    // ---------- produtos ----------
    if (d.products.length) {
      const prods = {};
      d.products.forEach((r, i) => {
        const img = (r.images && r.images[0]) || "assets/img/logo.svg";
        prods[r.slug] = {
          slug: r.slug, name: r.name, brand: r.brand || "Beach Point", cat: r.cat, price: Number(r.price),
          oldPrice: r.old_price ? Number(r.old_price) : undefined, tag: r.tag || undefined, img, images: r.images?.length ? r.images : [img],
          desc: undefined, description: r.description || "", specs: r.specs || [], attrs: r.attrs || {}, stock: r.stock, variants: r.variants?.items?.length ? r.variants : null, sid: r.shopify_id || "",
          url: r.external_url || "", featured: r.featured, relevance: r.relevance, order: i,
          contain: !/assets\/(products|img)\//.test(img)
        };
      });
      BP.products = prods;
    }
    // ---------- conteúdo ----------
    const home = c.home || {};
    if (c.store) { BP.company = { ...BP.company, ...c.store }; if (c.store.pix_discount != null) BP.PIX_DISCOUNT = Number(c.store.pix_discount); if (c.store.installments) BP.INSTALLMENTS = Number(c.store.installments); if (c.store.installments_mode) BP.INSTALL_MODE = c.store.installments_mode; }
    if (c.categories) BP.categories = c.categories;
    if (c.mega) BP.mega = c.mega;
    if (c.faq) BP.faq = c.faq;
    if (home.kit1) BP.rows.kit1 = home.kit1.items || BP.rows.kit1;
    if (home.kit2) BP.rows.kit2 = home.kit2.items || BP.rows.kit2;
    if (home.offers) BP.rows.offers = home.offers.items || [];
    if (home.equip?.cards) BP.equipCards = home.equip.cards;
    if (home.brands) BP.brands = home.brands;
    if (home.testimonials) BP.testimonials = home.testimonials;
    if (home.influencers) BP.influencers = home.influencers;
    BP.content = c;
    // nunca mostrar no site um produto que não existe mais
    const ok = (s) => !!BP.products[s];
    Object.values(BP.categories || {}).forEach((x) => (x.items = (x.items || []).filter(ok)));
    Object.values(BP.mega || {}).forEach((x) => (x.items = (x.items || []).filter(ok)));
    Object.keys(BP.rows).forEach((k) => (BP.rows[k] = (BP.rows[k] || []).filter(ok)));
  }

  function bind() {
    const c = BP.content || {};
    document.querySelectorAll("[data-cms]").forEach((el) => { const v = get(c, el.dataset.cms); if (typeof v === "string" && v) el.textContent = v; });
    document.querySelectorAll("[data-cms-src]").forEach((el) => { const v = get(c, el.dataset.cmsSrc); if (typeof v === "string" && v) el.src = v; });
    document.querySelectorAll("[data-cms-href]").forEach((el) => { const v = get(c, el.dataset.cmsHref); if (typeof v === "string" && v) el.href = v; });
    // faixa de aviso no topo
    const a = c.announcement, bar = document.getElementById("announce");
    if (bar && a?.active && a.text) { bar.hidden = false; if (a.bg) bar.style.background = a.bg; if (a.color) bar.style.color = a.color; fitAnnounce(bar); }
    // seção de ofertas da home
    const off = document.getElementById("offers");
    if (off) off.hidden = !(c.home?.offers?.active && BP.rows.offers?.length);
    // banners do topo da home (painel → Banner principal). 1 banner = fixo; 2 ou mais = slides
    const h = c.hero || {}, old = c.banners || {};
    let slides = h.slides;
    if (!Array.isArray(slides)) slides = [...(h.banner ? [{ image: h.banner, mobile: h.bannerMobile, link: h.bannerLink, alt: h.bannerAlt }] : []), ...(old.items || [])]; // formato antigo
    heroBanners({ items: slides, keepMain: h.mode !== "image", interval: h.interval || old.interval });
    // esconde categorias que não têm nenhum produto cadastrado (voltam sozinhas quando o lojista cadastrar)
    const CATS = ["raquetes", "bolas", "roupas", "raqueteiras", "acessorios", "kits"];
    const has = new Set(Object.values(BP.products || {}).map((p) => p.cat));
    const empty = (cat) => CATS.includes(cat) && !has.has(cat);
    document.querySelectorAll(".cat[data-cat]").forEach((el) => { if (empty(el.dataset.cat)) el.style.display = "none"; });
    document.querySelectorAll('a[href*="cat="]:not(.collection)').forEach((el) => { const m = (el.getAttribute("href") || "").match(/[?&]cat=(\w+)/); if (m && empty(m[1])) el.style.display = "none"; });
    // SEO padrão da home
    if (document.body.dataset.page === "home" && c.seo?.title) document.title = c.seo.title;
  }

  /* ---------- carrossel de banners (cadastrados no painel) ----------
     Cada banner pode ter imagem de computador, de celular, ou as duas:
     - computador: mostra os banners que têm imagem de computador
     - celular: mostra todos (usa a imagem de celular; sem ela, a de computador inteira)
     Com 2 ou mais visíveis no aparelho, vira slides automáticos. */
  function heroBanners(cfg) {
    const hero = document.querySelector(".hero"), main = hero && hero.querySelector(".hero__slide");
    if (!main || hero.dataset.banners) return;
    hero.dataset.banners = "1";
    const items = (cfg.items || []).filter((x) => x && (x.image || x.mobile) && !x.hidden);
    const dotsTpl = main.querySelector(".hero__dots");
    if (!items.length) { if (dotsTpl) dotsTpl.style.display = "none"; return; }
    const keepMain = cfg.keepMain !== false;
    const hasDesk = items.some((x) => x.image);
    const all = [];
    // slide de texto: fica se o lojista quiser, ou no computador quando nenhum banner tem imagem de computador
    if (keepMain || !hasDesk) all.push({ el: main, desk: true, mob: keepMain, main: true });
    else main.remove();
    items.forEach((it, i) => {
      const s = document.createElement("div");
      s.className = "hero__slide hero__slide--img" + (it.mobile ? "" : " hero__slide--nomob");
      if (!it.mobile && it.image) { const bl = document.createElement("div"); bl.className = "hero__blur"; bl.style.backgroundImage = `url("${String(it.image).replace(/"/g, "%22")}")`; s.appendChild(bl); }
      const wrap = document.createElement(it.link ? "a" : "div");
      wrap.className = "hero__imglink";
      if (it.link) wrap.href = it.link;
      const pic = document.createElement("picture");
      if (it.mobile && it.image) { const src = document.createElement("source"); src.media = "(max-width: 860px)"; src.srcset = it.mobile; pic.appendChild(src); }
      const img = document.createElement("img");
      img.src = it.image || it.mobile; img.alt = it.alt || "Banner Beach Point"; img.decoding = "async";
      if (all.length || i > 0) img.loading = "lazy"; else img.fetchPriority = "high";
      pic.appendChild(img); wrap.appendChild(pic); s.appendChild(wrap);
      hero.appendChild(s);
      all.push({ el: s, desk: !!it.image, mob: true, nomob: !it.mobile });
    });
    hero.classList.toggle("hero--nomain", !all.some((x) => x.main));

    const mq = matchMedia("(max-width: 860px)");
    const still = /[?&](edit|preview)=/.test(location.search);
    const ms = Math.min(20, Math.max(3, Number(cfg.interval) || 6)) * 1000;
    let set = [], cur = 0, timer = null;
    const show = (k) => {
      if (!set.length) return;
      cur = (k + set.length) % set.length;
      set.forEach((x, j) => { x.el.classList.toggle("is-active", j === cur); x.el.setAttribute("aria-hidden", j === cur ? "false" : "true"); x.el.querySelectorAll(".hero__dots [data-go]").forEach((b) => b.classList.toggle("is-active", +b.dataset.go === cur)); });
    };
    const play = () => { clearInterval(timer); if (!still && set.length > 1) timer = setInterval(() => show(cur + 1), ms); };
    function apply() {
      const mob = mq.matches;
      set = all.filter((x) => (mob ? x.mob : x.desk));
      if (!set.length) set = all.slice(0, 1);
      all.forEach((x) => { const on = set.includes(x); x.el.classList.toggle("is-off", !on); x.el.classList.remove("is-base", "is-active"); });
      set[0].el.classList.add("is-base");
      // proporção do topo no celular: tudo com arte de celular = em pé; nenhuma = deitado; misturado = em pé, e a arte deitada aparece inteira sobre um fundo desfocado
      const imgs = set.filter((x) => !x.main);
      const noMob = imgs.filter((x) => x.nomob).length;
      hero.classList.toggle("hero--deskonly", imgs.length > 0 && noMob === imgs.length);
      hero.classList.toggle("hero--mixed", noMob > 0 && noMob < imgs.length);
      hero.classList.toggle("has-slides", set.length > 1);
      // indicadores 01 02 03… + seta, refeitos para os slides deste aparelho
      all.forEach((x) => { const d = x.el.querySelector(".hero__dots"); if (d && !x.main) d.remove(); else if (d) d.style.display = "none"; });
      if (set.length > 1) set.forEach((x) => {
        let d = x.el.querySelector(".hero__dots");
        if (!d) { d = document.createElement("div"); d.className = "hero__dots"; x.el.appendChild(d); }
        d.style.display = ""; d.hidden = false; d.innerHTML = "";
        for (let k = 0; k < set.length; k++) { const b = document.createElement("button"); b.type = "button"; b.textContent = String(k + 1).padStart(2, "0"); b.setAttribute("aria-label", "Banner " + (k + 1)); b.dataset.go = k; d.appendChild(b); }
        const nx = document.createElement("button"); nx.type = "button"; nx.className = "hero__next"; nx.setAttribute("aria-label", "Próximo banner"); nx.innerHTML = '<img src="assets/img/arrow.svg" alt="" width="24" height="7" />'; d.appendChild(nx);
      });
      show(0); play();
    }
    hero.addEventListener("click", (e) => {
      const b = e.target.closest(".hero__dots button"); if (!b) return;
      e.preventDefault(); show(b.dataset.go != null ? +b.dataset.go : cur + 1); play();
    });
    hero.addEventListener("mouseenter", () => clearInterval(timer));
    hero.addEventListener("mouseleave", play);
    let x0 = null;
    hero.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener("touchend", (e) => { if (x0 == null || set.length < 2) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) { show(cur + (dx < 0 ? 1 : -1)); play(); } x0 = null; });
    document.addEventListener("visibilitychange", () => (document.hidden ? clearInterval(timer) : play()));
    mq.addEventListener?.("change", apply);
    apply();
  }

  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE)); } catch {}
  const save = (d) => { try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch {} };
  const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

  window.BP_READY = (async () => {
    if (cached && !fresh) {
      apply(cached);
      // atualiza em segundo plano para a próxima página
      load().then(save).catch(() => {});
    } else {
      try { const d = await Promise.race([load(), timeout(3500)]); apply(d); save(d); }
      catch { if (cached) apply(cached); }
    }
    bind();
    // modo edição do painel: carrega a ponte de edição visual
    if (/[?&]edit=/.test(location.search)) { const s = document.createElement("script"); s.src = "/edit.js?v=" + Date.now(); document.body.appendChild(s); }
  })();

  /* helpers públicos de leitura */
  window.BP_REST = rest;
})();
