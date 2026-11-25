/* =========================================================
   BEACH POINT — analytics próprio (vai para o painel)
   Visitas, cliques (mapa de calor), rolagem, tempo e produtos.
   Anônimo: um id aleatório por navegador, sem nome, e-mail ou IP.
   ========================================================= */
(() => {
  const params = new URLSearchParams(location.search);
  if (params.has("heatmap") || params.has("preview") || params.has("edit") || localStorage.getItem("bp_no_track") || location.pathname.startsWith("/admin") || navigator.webdriver) return;

  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} };
  const rid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  let visitor = ls("bp_vid"); if (!visitor) { visitor = rid(); ls("bp_vid", visitor); }
  let session, first = false;
  try {
    const s = JSON.parse(sessionStorage.getItem("bp_sid") || "null");
    if (s && Date.now() - s.t < 30 * 60e3) session = s.id; else { session = rid(); first = true; }
    sessionStorage.setItem("bp_sid", JSON.stringify({ id: session, t: Date.now() }));
  } catch { session = rid(); first = true; }

  const path = location.pathname.replace(/\/index\.html$/, "/") || "/";
  const slug = params.get("p");
  const docH = () => Math.max(document.documentElement.scrollHeight, 1);
  const docW = () => Math.max(document.documentElement.scrollWidth, 1);
  const vw = () => innerWidth;
  const queue = [];
  const push = (type, extra = {}) => { queue.push({ type, path, vw: vw(), dh: docH(), ...extra }); if (queue.length >= 40) flush(); };
  function flush(beacon) {
    if (!queue.length) return;
    const body = JSON.stringify({ v: visitor, s: session, events: queue.splice(0, queue.length) });
    if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  }
  setInterval(() => flush(), 6000);
  addEventListener("pagehide", () => { push("leave", { data: { t: Math.round((Date.now() - t0) / 1000) } }); flush(true); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(true); });

  // origem da visita
  let ref = "";
  const utm = params.get("utm_source");
  if (utm) ref = utm;
  else if (document.referrer) { try { const h = new URL(document.referrer).hostname.replace(/^www\./, ""); if (h !== location.hostname) ref = h; } catch {} }
  const t0 = Date.now();
  push("pageview", { ref, data: { first, title: document.title.slice(0, 80), ...(slug ? { slug } : {}), lang: navigator.language } });
  if (slug && path.includes("produto")) push("product_view", { data: { slug } });
  if (path.includes("checkout")) push("checkout");

  // cliques (posição relativa à página inteira → mapa de calor)
  document.addEventListener("click", (e) => {
    push("click", { x: +(e.pageX / docW()).toFixed(4), y: +(e.pageY / docH()).toFixed(5), data: { tag: (e.target.closest("a,button")?.textContent || "").trim().slice(0, 40) } });
    const card = e.target.closest("[data-slug], .pcard, .bubble__p, .mega__item, a[href*='produto.html?p=']");
    let s = card?.dataset?.slug;
    if (!s) { const a = e.target.closest("a[href*='produto.html?p=']"); if (a) s = new URL(a.href).searchParams.get("p"); }
    if (s) push("product_click", { data: { slug: s, from: path } });
  }, { capture: true, passive: true });

  // movimento do mouse (amostra leve, só desktop)
  if (matchMedia("(pointer: fine)").matches) {
    let lastMove = 0, moves = 0;
    addEventListener("mousemove", (e) => {
      const now = Date.now();
      if (now - lastMove < 1200 || moves > 60) return;
      lastMove = now; moves++;
      push("move", { x: +(e.pageX / docW()).toFixed(4), y: +(e.pageY / docH()).toFixed(5) });
    }, { passive: true });
  }

  // profundidade de rolagem (25/50/75/100)
  let maxDepth = 0;
  const onScroll = () => {
    const d = Math.min(100, Math.floor(((scrollY + innerHeight) / docH()) * 4) * 25);
    if (d > maxDepth) { maxDepth = d; push("scroll", { data: { depth: d } }); }
  };
  addEventListener("scroll", onScroll, { passive: true });
  setTimeout(onScroll, 1500);

  // atenção: onde a pessoa "para" (a cada 5s com a aba visível)
  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    push("dwell", { y: +((scrollY + innerHeight / 2) / docH()).toFixed(4) });
  }, 5000);

  // eventos do site
  document.addEventListener("bp:add", (e) => push("add_to_cart", { data: { slug: e.detail?.slug } }));
  document.addEventListener("bp:quiz", (e) => push("quiz", { data: e.detail }));
  let sT;
  document.addEventListener("input", (e) => {
    if (!e.target.matches("#searchInput, #pfQ")) return;
    clearTimeout(sT);
    sT = setTimeout(() => push("search", { data: { q: e.target.value.trim().slice(0, 60) } }), 1200);
  });
})();
