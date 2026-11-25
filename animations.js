/* =========================================================
   BEACH POINT - animações de entrada, scroll trigger e interações
   (GSAP 3 + ScrollTrigger)
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(() => {
  const loader = document.getElementById("loader");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (!window.gsap || !window.ScrollTrigger || reduced || /[?&](heatmap|edit)=/.test(location.search)) {
    loader?.remove();
    return; // sem GSAP (ou com "reduzir movimento"): o site funciona com o fallback CSS
  }

  gsap.registerPlugin(ScrollTrigger);
  const html = document.documentElement;
  html.classList.add("gsap", "is-loading");
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ease = "expo.out";

  /* ---------- quebra títulos em palavras (para revelar palavra por palavra) ---------- */
  function splitWords(el) {
    if (!el || el.dataset.split) return [];
    el.dataset.split = "1";
    const out = [];
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span"); w.className = "w";
            const i = document.createElement("span"); i.textContent = part;
            w.appendChild(i); frag.appendChild(w); out.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
    return out;
  }

  const has = (s) => !!document.querySelector(s);
  const isHome = has(".hero");

  /* =========================================================
     1) ANIMAÇÃO DE ENTRADA (loader + hero na home; cabeçalho nas páginas)
     ========================================================= */
  const intro = gsap.timeline({ paused: true, defaults: { ease } });
  intro
    .fromTo(".nav__bar", { yPercent: -110 }, { yPercent: 0, duration: 1.1 }, 0)
    .from(".nav__logo, .nav__link, .nav__actions .icon-btn", { y: -24, opacity: 0, stagger: 0.04, duration: 0.8, clearProps: "transform,opacity" }, 0.25);
  if (isHome) {
    const heroWords = splitWords($(".hero__kicker"));
    intro
      .fromTo(".hero__slide", { clipPath: "inset(12% 6% 12% 6% round 30px)" }, { clipPath: "inset(0% 0% 0% 0% round 30px)", duration: 1.4, clearProps: "clipPath" }, 0.05)
      .from(".hero__beach", { opacity: 0, duration: 1.6, ease: "power2.out" }, 0.4)
      .from(".hero__girl", { xPercent: 10, opacity: 0, scale: 1.06, duration: 1.6 }, 0.35)
      .from(heroWords, { yPercent: 110, duration: 1, stagger: 0.05 }, 0.55)
      .from(".hero__title .hl-in", { yPercent: 115, duration: 1.2, stagger: 0.12 }, 0.65)
      .from(".hero__text", { y: 30, opacity: 0, duration: 1, clearProps: "transform,opacity" }, 0.95)
      .from(".hero__btn", { y: 30, opacity: 0, scale: 0.9, duration: 1, clearProps: "transform,opacity" }, 1.05)
      .from(".hero__dots > *", { y: 16, opacity: 0, stagger: 0.06, duration: 0.7, clearProps: "transform,opacity" }, 1.15)
      .from(".cats", { y: 50, opacity: 0, duration: 1, clearProps: "transform,opacity" }, 1.1)
      .from(".cat", { y: 20, opacity: 0, stagger: 0.05, duration: 0.7, clearProps: "transform,opacity" }, 1.2);
  }
  // páginas internas: cabeçalho da página entra em cascata
  if (has(".phero")) {
    intro
      .from(".phero", { clipPath: "inset(10% 4% 10% 4% round 30px)", duration: 1.2, clearProps: "clipPath" }, 0.05)
      .from(splitWords($(".phero__title")), { yPercent: 110, duration: 1, stagger: 0.05 }, 0.3)
      .from(".phero__crumbs, .phero__sub, .phero__extra", { y: 24, opacity: 0, duration: 0.9, stagger: 0.08, clearProps: "transform,opacity" }, 0.45);
  }
  if (has("[data-intro]")) intro.from("[data-intro]", { y: 40, opacity: 0, duration: 1, stagger: 0.1, clearProps: "transform,opacity" }, 0.3);

  const start = () => { html.classList.remove("is-loading"); setupScroll(); ScrollTrigger.refresh(); };

  if (loader) {
    // loader só na primeira visita da sessão (e mais curto)
    try { sessionStorage.setItem("bp_seen", "1"); } catch {}
    const minTime = new Promise((r) => setTimeout(r, 700));
    const loaded = new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
    const counter = { v: 0 };
    gsap.to(counter, { v: 100, duration: 0.7, ease: "power2.inOut", onUpdate: () => { $("#loaderCount").textContent = Math.round(counter.v); } });
    gsap.to("#loaderBar", { scaleX: 1, duration: 0.7, ease: "power2.inOut" });
    gsap.from(".loader__logo", { y: 20, opacity: 0, duration: 0.6, ease });
    Promise.all([minTime, Promise.race([loaded, new Promise((r) => setTimeout(r, 1800))])]).then(() => {
      scrollTo(0, 0);
      gsap.timeline({ onComplete: () => { loader.remove(); start(); } })
        .to(".loader__inner", { y: -40, opacity: 0, duration: 0.4, ease: "power2.in" })
        .to(loader, { clipPath: "inset(0 0 100% 0)", duration: 0.8, ease: "expo.inOut" }, "-=0.1")
        .add(() => intro.play(), "-=0.5");
    });
  } else {
    intro.timeScale(1.4).play();
    start();
  }

  /* =========================================================
     2) SCROLL TRIGGER
     ========================================================= */
  function setupScroll() {
    const mm = gsap.matchMedia();

    // barra de progresso de leitura
    gsap.to("#progressBar", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

    // navbar some ao descer e volta ao subir
    const nav = $("#nav");
    ScrollTrigger.create({
      start: 0, end: "max",
      onUpdate(self) {
        const megaOpen = $("#mega").classList.contains("is-open") || nav.classList.contains("menu-open");
        nav.classList.toggle("is-hidden", self.direction === 1 && self.scroll() > 500 && !megaOpen);
      }
    });

    // velocidade do scroll acelera as linhas animadas (decai sozinha, sem loop extra)
    let boost = 0, boostAt = 0;
    ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => {
      const cur = window.BP_SCROLL_BOOST;
      boost = Math.max(cur, Math.min(Math.abs(self.getVelocity()) / 350, 7)); boostAt = performance.now();
    } });
    Object.defineProperty(window, "BP_SCROLL_BOOST", { configurable: true, get: () => boost * Math.pow(0.93, (performance.now() - boostAt) / 16.7) });

    // hero: parallax ao sair da tela
    if (isHome) mm.add("(min-width: 861px)", () => {
      // fromTo com valores iniciais explícitos: ao voltar ao topo o hero sempre
      // retorna 100% (antes o estado inicial podia ser capturado já "apagado")
      const st = () => ({ trigger: ".hero", start: "top top", end: "bottom top", scrub: true, invalidateOnRefresh: true });
      gsap.fromTo(".hero__girl", { yPercent: 0 }, { yPercent: 14, ease: "none", immediateRender: false, scrollTrigger: st() });
      gsap.fromTo(".hero__content", { y: 0, opacity: 1 }, { y: -120, opacity: 0.2, ease: "none", immediateRender: false, scrollTrigger: st() });
      // garantia extra: ao voltar ao topo, limpa qualquer resto de estilo
      ScrollTrigger.create({ trigger: ".hero", start: "top top", onLeaveBack: () => gsap.set(".hero__content", { opacity: 1, y: 0 }) });
    });

    // títulos palavra por palavra
    $$(".h-section, .h-big, .equip__title, .testi__title").forEach((h) => {
      gsap.from(splitWords(h), { yPercent: 110, duration: 1, ease, stagger: 0.04, scrollTrigger: { trigger: h, start: "top 88%" } });
    });
    $$(".see-all, .sub, .equip__text, .pill").forEach((el) =>
      gsap.from(el, { y: 24, opacity: 0, duration: 0.9, ease, clearProps: "transform,opacity", scrollTrigger: { trigger: el, start: "top 90%" } })
    );

    // entradas em grupo (stagger)
    const batch = (sel, from, stagger = 0.08) => {
      if (!has(sel)) return;
      gsap.set(sel, from);
      ScrollTrigger.batch(sel, {
        start: "top 90%", once: true,
        onEnter: (els) => gsap.to(els, { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 1.1, ease, stagger, clearProps: "transform,opacity" })
      });
    };
    batch(".pcard", { y: 90, opacity: 0, rotation: 2 });
    batch(".info__item", { y: 30, opacity: 0 });
    batch(".collection", { y: 110, opacity: 0, scale: 0.94 }, 0.1);
    batch(".faq__item", { x: 40, opacity: 0 }, 0.07);
    batch(".footer__top > *", { y: 40, opacity: 0 }, 0.08);
    batch(".anim-in", { y: 50, opacity: 0 }, 0.08);   // blocos genéricos das páginas internas
    if (has(".inf")) {
      $$(".inf").forEach((el, i) => gsap.set(el, { y: 120, opacity: 0, rotation: i % 2 ? 4 : -4 }));
      ScrollTrigger.batch(".inf", { start: "top 92%", once: true, onEnter: (els) => gsap.to(els, { y: 0, rotation: 0, opacity: 1, duration: 1.2, ease, stagger: 0.1, clearProps: "transform,opacity" }) });
    }

    // parallax nas fotos das coleções e influenciadores
    $$(".collection img, .inf > img, [data-parallax]").forEach((img) =>
      gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true } })
    );

    if (has(".equip")) {
      // seção equipamentos cresce ao entrar
      gsap.fromTo(".equip", { scale: 0.9, borderRadius: 90 }, { scale: 1, borderRadius: 50, ease: "none", scrollTrigger: { trigger: ".equip", start: "top bottom", end: "top 35%", scrub: true } });
      gsap.from(".equip__btn", { y: 40, opacity: 0, duration: 1, ease, clearProps: "transform,opacity", scrollTrigger: { trigger: ".equip__btn", start: "top 95%" } });
    }
    if (has(".brands")) gsap.from(".brands", { opacity: 0, y: 30, duration: 1, ease, clearProps: "transform,opacity", scrollTrigger: { trigger: ".brands", start: "top 92%" } });
    // depoimentos: o bloco "abre" ao entrar
    if (has(".testi")) gsap.fromTo(".testi", { clipPath: "inset(6% 5% 6% 5% round 70px)" }, { clipPath: "inset(0% 0% 0% 0% round 50px)", ease: "none", scrollTrigger: { trigger: ".testi", start: "top bottom", end: "top 30%", scrub: true } });

    // FAQ e footer
    if (has(".faq")) gsap.from(".faq", { y: 80, opacity: 0, duration: 1.2, ease, clearProps: "transform,opacity", scrollTrigger: { trigger: ".faq", start: "top 90%" } });
    gsap.from(".footer__mega span", { yPercent: 60, opacity: 0, duration: 1.4, ease, clearProps: "transform,opacity", scrollTrigger: { trigger: ".footer__mega", start: "top 98%" } });

    // garante cálculos certos quando imagens lazy terminam de carregar
    $$("img[loading=lazy]").forEach((img) => img.complete || img.addEventListener("load", () => ScrollTrigger.refresh(), { once: true }));
  }

  /* =========================================================
     3) INTERAÇÕES
     ========================================================= */
  if (fine) {
    // cursor personalizado
    const cursor = $("#cursor");
    const cx = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3" });
    const cy = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3" });
    addEventListener("mousemove", (e) => { cx(e.clientX); cy(e.clientY); cursor.classList.add("is-on"); });
    document.addEventListener("mouseleave", () => cursor.classList.remove("is-on"));
    document.addEventListener("mouseover", (e) => {
      const view = e.target.closest(".pcard, .collection, .inf, .ecard__ph, .bubble__p, .mega__item");
      const overBtn = e.target.closest("button, .btn");
      const link = e.target.closest("a, button, input, .faq__q");
      cursor.classList.toggle("is-view", !!view && !overBtn);
      cursor.classList.toggle("is-link", !!link && !(view && !overBtn));
    });

    // botões magnéticos
    $$(".btn, .testi__arrow, .icon-btn, .socials a, .hero__dots img").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
      const my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.3);
        my((e.clientY - r.top - r.height / 2) * 0.4);
      });
      el.addEventListener("mouseleave", () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, .35)" }));
    });

    // tilt 3D nos cards de produto e influenciadores
    const tilt = (el, max) => {
      el.classList.add("tilt");
      const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3" });
      const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3" });
      gsap.set(el, { transformPerspective: 900 });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * max);
        rx(-((e.clientY - r.top) / r.height - 0.5) * max);
      });
      el.addEventListener("mouseleave", () => { rx(0); ry(0); });
    };
    $$(".pcard").forEach((el) => tilt(el, 10));
    $$(".inf").forEach((el) => tilt(el, 8));
    // cards renderizados depois (filtros, "carregar mais") ganham o mesmo efeito
    window.BPFX = { tilt: (root = document) => $$(".pcard:not(.tilt)", root).forEach((el) => tilt(el, 10)) };

    // hero acompanha o mouse (profundidade)
    const slide = $(".hero__slide");
    if (slide) {
      const gx = gsap.quickTo(".hero__girl", "x", { duration: 1.2, ease: "power3" });
      const bx = gsap.quickTo(".hero__beach", "x", { duration: 1.4, ease: "power3" });
      const tx = gsap.quickTo(".hero__title", "x", { duration: 1.2, ease: "power3" });
      slide.addEventListener("mousemove", (e) => {
        const r = slide.getBoundingClientRect();
        const k = (e.clientX - r.left) / r.width - 0.5;
        gx(k * -30); bx(k * 40); tx(k * 12);
      });
      slide.addEventListener("mouseleave", () => { gx(0); bx(0); tx(0); });
    }
  }

  // ondinha ao clicar em botões
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".btn, .pcard__add, .ecard__panel a");
    if (!b) return;
    const r = b.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2;
    const s = document.createElement("span");
    s.className = "ripple";
    Object.assign(s.style, { width: d + "px", height: d + "px", left: e.clientX - r.left - d / 2 + "px", top: e.clientY - r.top - d / 2 + "px" });
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    b.style.overflow = "hidden";
    b.appendChild(s);
    setTimeout(() => s.remove(), 700);
  });

  // produto "voa" até a sacola ao adicionar
  document.addEventListener("bp:add", (e) => {
    const { slug, src } = e.detail;
    const cartBtn = $("#openCart");
    const from = src?.closest(".pcard, .pd")?.querySelector(".pcard__ph img, .pd__main img") || src;
    if (!from || !cartBtn) return;
    const a = from.getBoundingClientRect(), b = cartBtn.getBoundingClientRect();
    const size = Math.min(a.width, 140);
    const img = document.createElement("img");
    img.className = "fly";
    img.src = window.BP.products[slug]?.img || from.src;
    Object.assign(img.style, { width: size + "px", height: size + "px", left: a.left + a.width / 2 - size / 2 + "px", top: a.top + a.height / 2 - size / 2 + "px" });
    document.body.appendChild(img);
    $("#nav").classList.remove("is-hidden");
    gsap.timeline({ onComplete: () => img.remove() })
      .to(img, { x: b.left + b.width / 2 - (a.left + a.width / 2), duration: 0.9, ease: "power2.inOut" }, 0)
      .to(img, { y: b.top + b.height / 2 - (a.top + a.height / 2), duration: 0.9, ease: "back.in(1.4)" }, 0)
      .to(img, { scale: 0.12, borderRadius: "50%", duration: 0.9, ease: "power2.in" }, 0)
      .to(cartBtn, { scale: 1.35, duration: 0.15, yoyo: true, repeat: 1, ease: "power2.out" }, 0.85);
  });
});
