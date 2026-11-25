/* =========================================================
   BEACH POINT · PAINEL - núcleo
   Login, navegação, componentes (modal, upload de imagens,
   seletor de produtos, editor de texto, listas editáveis).
   ========================================================= */
const SB_URL = "https://wovxeaabxplfljswwmss.supabase.co";
const SB_KEY = "sb_publishable_2OCjm0OoTIFmUvf-iyVtjw_n13R8RxB";
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: "bp_auth" } });
const ATTRS = window.BP.ATTRS;
/* =========================================================
   TAMANHOS IDEAIS DAS IMAGENS (medidos no site, tela de 1920 px)
   usados nos campos de imagem e na aba "Medidas e tamanhos"
   ========================================================= */
const SIZES = {
  banner:    { w: 1840, h: 964,  where: "Banner do topo (computador)", tip: "Deitado. Pode ter texto na arte: a imagem aparece inteira, sem nada por cima." },
  bannerMob: { w: 1080, h: 1920, where: "Banner do topo (celular)", tip: "Em pé, formato Stories. Opcional, mas sem ela a arte do computador aparece cortada nas laterais no celular." },
  heroFoto:  { w: 1500, h: 1200, where: "Foto do banner principal com texto", tip: "PNG com fundo transparente (só a pessoa ou o produto recortado)." },
  produto:   { w: 1200, h: 1200, where: "Fotos de produto", tip: "Quadrada, fundo branco ou transparente, produto centralizado. A 1ª foto é a capa." },
  colecao:   { w: 900,  h: 1200, where: "Coleções (Masculino, Feminino…)", tip: "Em pé (3:4). Deixe o principal no centro." },
  equip:     { w: 1200, h: 1000, where: "Cards de equipamentos", tip: "O site corta a foto de jeitos diferentes no computador e no celular: deixe o principal bem no centro." },
  marca:     { w: 600,  h: 200,  where: "Logos das marcas", tip: "PNG com fundo transparente, logo sem margem sobrando." },
  depo:      { w: 1400, h: 1050, where: "Depoimentos (foto grande)", tip: "Deitada (4:3)." },
  avatar:    { w: 300,  h: 300,  where: "Fotos pequenas (rosto, autor)", tip: "Quadrada, rosto centralizado." },
  influ:     { w: 800,  h: 1300, where: "Influenciadores", tip: "Em pé. Deixe o rosto no terço de cima." },
  blogCapa:  { w: 1600, h: 900,  where: "Capa do post do blog", tip: "Deitada (16:9)." },
  blogImg:   { w: 1600, h: 0,    where: "Imagens dentro do post", tip: "1600 px de largura, altura livre." },
  og:        { w: 1200, h: 630,  where: "Imagem ao compartilhar (WhatsApp, Facebook)", tip: "Padrão das redes sociais." }
};
const sizeTxt = (k) => { const z = SIZES[k]; return z ? (z.h ? `${z.w} × ${z.h} px` : `${z.w} px de largura`) : ""; };
const sizeChip = (k) => SIZES[k] ? `<span class="sizechip" title="${esc(SIZES[k].tip)}">${ic("ruler")} Tamanho ideal: <b>${sizeTxt(k)}</b></span>` : "";
/* avisa se a imagem escolhida tem proporção bem diferente da ideal (vai aparecer cortada) */
function checkSize(url, k) {
  const z = SIZES[k]; if (!z || !z.h || !url) return;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    // foto recortada do banner com texto: se tiver fundo (cantos opacos), provavelmente é uma arte de banner no lugar errado
    if (k === "heroFoto") {
      try {
        const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const x = c.getContext("2d"); x.drawImage(img, 0, 0);
        const W = c.width - 1, H = c.height - 1;
        const opaque = [[0, 0], [W, 0], [0, H], [W, H]].every(([a, b]) => x.getImageData(a, b, 1, 1).data[3] > 250);
        if (opaque) { toast("Essa imagem tem fundo. Este campo é só para a foto RECORTADA ao lado do texto. Para usar sua arte como banner, escolha “Só imagem” no topo deste formulário.", "warn"); return; }
      } catch (e) {}
    }
    const r = img.naturalWidth / img.naturalHeight, ideal = z.w / z.h;
    if (Math.abs(r - ideal) / ideal > 0.15) toast(`Atenção: essa imagem tem ${img.naturalWidth} × ${img.naturalHeight} px. O ideal aqui é ${sizeTxt(k)}, então ela pode aparecer cortada.`, "warn");
    else if (img.naturalWidth < z.w * 0.6) toast(`Imagem pequena (${img.naturalWidth} px de largura): pode ficar sem nitidez. O ideal é ${sizeTxt(k)}.`, "warn");
  };
  img.src = absImg(url);
}
const CATS = { raquetes: "Raquetes", bolas: "Bolas", roupas: "Vestuário", raqueteiras: "Raqueteiras & Mochilas", acessorios: "Acessórios", kits: "Kits" };


/* ---------- ícones (traço, sem emoji) ---------- */
const ICONS = {
  ruler: "M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z",
  receipt: "M5 2h14v20l-3.5-2-3.5 2-3.5-2L5 22zM9 7h6M9 11h6M9 15h4",
  box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  tag: "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01",
  layout: "M3 3h18v18H3zM3 9h18M9 21V9",
  menu: "M3 6h18M3 12h18M3 18h18",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  chart: "M3 3v18h18M7 15l4-4 3 3 6-6",
  image: "M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21",
  plug: "M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15l1.6 2.8-2.2 2.2-2.8-1.6a7 7 0 0 1-2 .8L13 22h-3l-.9-2.8a7 7 0 0 1-2-.8l-2.8 1.6L2 17.8 3.6 15a7 7 0 0 1-.8-2L0 12v-1l2.8-.9a7 7 0 0 1 .8-2L2 5.2 4.2 3l2.8 1.6a7 7 0 0 1 2-.8L10 1h3l.9 2.8a7 7 0 0 1 2 .8L18.8 3 21 5.2l-1.6 2.8a7 7 0 0 1 .8 2l2.8.9v2l-2.8.9a7 7 0 0 1-.8 2z",
  external: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  up: "M18 15l-6-6-6 6", down: "M6 9l6 6 6-6", left: "M15 18l-6-6 6-6", right: "M9 18l6-6-6-6",
  x: "M18 6L6 18M6 6l12 12",
  check: "M20 6L9 17l-5-5",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  unlink: "M18.8 13.2l1.7-1.7a5 5 0 0 0-7-7l-1.7 1.7M5.2 10.8l-1.7 1.7a5 5 0 0 0 7 7l1.7-1.7M2 2l20 20",
  table: "M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18",
  eraser: "M20 20H7L3 16l10-10 7 7-6.5 6.5M6.5 11.5l6 6",
  alignLeft: "M17 10H3M21 6H3M21 14H3M17 18H3", alignCenter: "M18 10H6M21 6H3M21 14H3M18 18H6", alignRight: "M21 10H7M21 6H3M21 14H3M21 18H7",
  ol: "M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  chat: "M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 21l2.2-5.4A8.4 8.4 0 1 1 21 11.5z",
  mail: "M4 4h16v16H4zM22 6l-10 7L2 6",
  desktop: "M2 3h20v14H2zM8 21h8M12 17v4", tablet: "M5 2h14v20H5zM12 18h.01", mobile: "M7 2h10v20H7zM12 18h.01",
  folder: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6",
  back: "M19 12H5M12 19l-7-7 7-7",
  refresh: "M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15",
  dollar: "M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  cart: "M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM20 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6",
  trending: "M23 6l-9.5 9.5-5-5L1 18M17 6h6v6",
  percent: "M19 5L5 19M6.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  userplus: "M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 8v6M23 11h-6",
  alert: "M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  quote: "M3 21c3 0 7-1 7-8V5H3v7h4c0 4-2 5-4 5zM14 21c3 0 7-1 7-8V5h-7v7h4c0 4-2 5-4 5z",
  heading: "M4 7V4h16v3M9 20h6M12 4v16",
  para: "M13 4v16M17 4v16M19 4H9.5a4.5 4.5 0 0 0 0 9H13",
  video: "M23 7l-7 5 7 5zM1 5h15v14H1z",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  button: "M3 7h18v10H3zM8 12h8",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  columns: "M3 3h18v18H3zM12 3v18",
  truck: "M1 3h15v13H1zM16 8h4l3 3v5h-7zM5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  pin: "M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  card: "M1 4h22v16H1zM1 10h22",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  bold: "M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z", italic: "M19 4h-9M14 20H5M15 4L9 20", underline: "M6 3v7a6 6 0 0 0 12 0V3M4 21h16", strike: "M17.3 4.9A4.6 4.6 0 0 0 13 3h-2a4 4 0 0 0 0 8h2a4 4 0 0 1 0 8h-2.5a4.6 4.6 0 0 1-4.3-2M4 12h16",
  dots: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  calendar: "M3 4h18v18H3zM16 2v4M8 2v4M3 10h18",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  hr: "M3 12h18",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"
};
const ic = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ""}"/></svg>`;

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (v) => Number(v || 0).toLocaleString("pt-BR");
const fdate = (d, time) => d ? new Date(d).toLocaleString("pt-BR", time ? { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", year: "numeric" }) : "-";
const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? "agora" : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} d`; };
const slugify = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const uid = () => Math.random().toString(36).slice(2, 10);

function toast(msg, type = "ok") {
  const t = document.createElement("div");
  t.className = `toast toast--${type}`;
  t.textContent = msg;
  $("#toasts").appendChild(t);
  const ms = type === "warn" ? 7000 : 2800;
  setTimeout(() => t.classList.add("is-out"), ms);
  setTimeout(() => t.remove(), ms + 500);
}
async function guard(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
  catch (e) { console.error(e); toast(e.message || "Algo deu errado", "err"); throw e; }
}
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

/* chamadas ao servidor (/api/admin) */
async function api(action, body = {}) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ action, ...body }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Falha na operação");
  return d;
}

/* conteúdo do site (site_content) */
const content = {
  cache: {},
  async get(key, fallback = {}) {
    if (key in this.cache) return clone(this.cache[key]);
    const row = must(await sb.from("site_content").select("value").eq("key", key).maybeSingle());
    this.cache[key] = row?.value ?? fallback;
    return clone(this.cache[key]);
  },
  async set(key, value) {
    must(await sb.from("site_content").upsert({ key, value }));
    this.cache[key] = clone(value);
    try { localStorage.removeItem("bp_cms_v1"); } catch {}
  }
};

/* produtos (cache simples para seletores) */
let PRODUCTS = [];
async function loadProducts(force) {
  if (PRODUCTS.length && !force) return PRODUCTS;
  PRODUCTS = must(await sb.from("products").select("*").order("featured", { ascending: false }).order("relevance", { ascending: false }).order("sort"));
  return PRODUCTS;
}
const prodBySlug = (s) => PRODUCTS.find((p) => p.slug === s);
const img0 = (p) => (p?.images?.[0] ? (p.images[0].startsWith("http") ? p.images[0] : "/" + p.images[0]) : "/assets/img/logo.svg");
const absImg = (src) => !src ? "" : /^(https?:|data:|\/)/.test(src) ? src : "/" + src;

/* =========================================================
   MODAL
   ========================================================= */
function modal({ title, body = "", wide, side, actions = [], onOpen }) {
  const m = document.createElement("div");
  m.className = `modal${wide ? " modal--wide" : ""}${side ? " modal--side" : ""}`;
  m.innerHTML = `
    <div class="modal__card" role="dialog" aria-modal="true">
      <header class="modal__head"><h3>${title}</h3><button class="icon x" data-x aria-label="Fechar">${ic("x")}</button></header>
      <div class="modal__body">${body}</div>
      ${actions.length ? `<footer class="modal__foot">${actions.map((a, i) => `<button class="btn ${a.cls || (i === actions.length - 1 ? "btn--primary" : "")}" data-a="${i}">${a.label}</button>`).join("")}</footer>` : ""}
    </div>`;
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add("is-open"));
  const close = () => { m.classList.remove("is-open"); setTimeout(() => m.remove(), 250); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape" && !document.querySelector(".modal:last-of-type .rte:focus")) close(); };
  document.addEventListener("keydown", onKey);
  m.addEventListener("mousedown", (e) => { if (e.target === m) close(); });
  $("[data-x]", m).addEventListener("click", close);
  $$("[data-a]", m).forEach((b) => b.addEventListener("click", async () => {
    const a = actions[+b.dataset.a];
    if (!a.onClick) return close();
    b.disabled = true;
    try { const keep = await a.onClick(m); if (keep !== false) close(); } catch (e) { toast(e.message || "Erro", "err"); } finally { b.disabled = false; }
  }));
  onOpen?.(m, close);
  return { el: m, close };
}
const confirmDlg = (title, text, label = "Confirmar", danger = true) => new Promise((res) => {
  modal({ title, body: `<p>${text}</p>`, actions: [{ label: "Cancelar", onClick: () => res(false) }, { label, cls: danger ? "btn--danger" : "btn--primary", onClick: () => res(true) }] });
});

const askText = (title, label, value = "") => new Promise((res) => {
  modal({ title, body: `<label class="form"><span class="label">${label}</span><input class="input" data-ask value="${esc(value)}" /></label>`,
    actions: [{ label: "Cancelar", onClick: () => res(null) }, { label: "OK", onClick: (m) => res($("[data-ask]", m).value.trim()) }],
    onOpen: (m) => setTimeout(() => $("[data-ask]", m).focus(), 50) });
});
/** Botões de alternar lista/grade (lembra a escolha). */
const viewMode = (key, def = "list") => { try { return localStorage.getItem("bp_view_" + key) || def; } catch { return def; } };
const viewToggle = (key) => `<div class="seg-toggle" data-view-toggle="${key}"><button type="button" data-view="list" class="${viewMode(key) === "list" ? "is-on" : ""}" title="Em linha">${ic("list")}</button><button type="button" data-view="grid" class="${viewMode(key) === "grid" ? "is-on" : ""}" title="Em grade">${ic("grid")}</button></div>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-view-toggle] [data-view]"); if (!b) return;
  const wrap = b.closest("[data-view-toggle]");
  try { localStorage.setItem("bp_view_" + wrap.dataset.viewToggle, b.dataset.view); } catch {}
  $$("button", wrap).forEach((x) => x.classList.toggle("is-on", x === b));
  wrap.dispatchEvent(new CustomEvent("viewchange", { bubbles: true, detail: b.dataset.view }));
});

/* =========================================================
   IMAGENS: compressão + upload para o Storage + biblioteca
   ========================================================= */
function shrinkImage(file, max = 2000, q = 0.84) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return Promise.resolve(file);
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => res(b || file), "image/webp", q);
    };
    img.onerror = () => res(file);
    img.src = URL.createObjectURL(file);
  });
}
async function uploadImage(file, folder = "geral") {
  const blob = await shrinkImage(file);
  const ext = blob.type === "image/webp" ? "webp" : (file.name.split(".").pop() || "bin").toLowerCase();
  const path = `${folder}/${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, "")).slice(0, 40) || "img"}.${ext}`;
  must(await sb.storage.from("media").upload(path, blob, { contentType: blob.type || file.type, cacheControl: "31536000" }));
  return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
}
/** Abre a biblioteca e devolve a URL escolhida (ou null). */
function pickImage({ folder = "geral", multiple = false, size = "" } = {}) {
  return new Promise((resolve) => {
    let chosen = [];
    const { el, close } = modal({
      title: "Escolher imagem", wide: true,
      body: `
        <div class="picker__bar">
          <label class="btn btn--primary">${ic("upload")} Enviar do computador<input type="file" accept="image/*" ${multiple ? "multiple" : ""} hidden data-up /></label>
          <input class="input" placeholder="…ou cole o endereço de uma imagem (https://…)" data-url />
          <button class="btn" data-use-url>Usar endereço</button>
        </div>
        ${SIZES[size] ? `<div class="sizetip">${ic("ruler")}<div><b>Tamanho ideal para este lugar: ${sizeTxt(size)}</b><span>${esc(SIZES[size].tip)}</span></div></div>` : ""}
        <div class="dropzone">${ic("upload")}<span><b>Arraste fotos para cá</b> ou clique em “Enviar do computador”. Elas são otimizadas automaticamente antes de subir.</span></div>
        <div class="media-grid" data-grid><div class="loading">Carregando biblioteca…</div></div>`,
      actions: multiple ? [{ label: "Cancelar", onClick: () => resolve(null) }, { label: "Usar selecionadas", onClick: () => resolve(chosen.length ? chosen : null) }] : [],
      onOpen: async (m) => {
        const grid = $("[data-grid]", m);
        const draw = async () => {
          const folders = ["geral", "produtos", "blog", "site", "banners"];
          const lists = await Promise.all(folders.map((f) => sb.storage.from("media").list(f, { limit: 200, sortBy: { column: "created_at", order: "desc" } }).then((r) => (r.data || []).filter((x) => x.id).map((x) => ({ ...x, url: sb.storage.from("media").getPublicUrl(`${f}/${x.name}`).data.publicUrl })))));
          const all = lists.flat().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          grid.innerHTML = all.length ? all.map((f) => `<button class="media-item" data-pick="${esc(f.url)}"><img src="${esc(f.url)}" loading="lazy" alt="" /></button>`).join("") : `<p class="hint">Nenhuma imagem enviada ainda.</p>`;
        };
        draw();
        const done = (url) => { if (multiple) { chosen.push(url); } else { resolve(url); close(); } };
        $("[data-up]", m).addEventListener("change", async (e) => {
          const files = [...e.target.files];
          grid.insertAdjacentHTML("afterbegin", `<div class="media-item is-loading">Enviando ${files.length}…</div>`);
          try {
            const urls = [];
            for (const f of files) urls.push(await uploadImage(f, folder));
            if (multiple) { chosen.push(...urls); resolve(chosen); close(); } else done(urls[0]);
          } catch (err) { toast("Falha no envio: " + err.message, "err"); draw(); }
        });
        // arrastar e soltar imagens direto na janela
        const card = m.querySelector(".modal__card") || m;
        ["dragenter", "dragover"].forEach((t) => card.addEventListener(t, (e) => { e.preventDefault(); card.classList.add("is-drop"); }));
        ["dragleave", "drop"].forEach((t) => card.addEventListener(t, (e) => { e.preventDefault(); if (t === "drop" || !card.contains(e.relatedTarget)) card.classList.remove("is-drop"); }));
        card.addEventListener("drop", async (e) => {
          const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith("image/"));
          if (!files.length) return;
          grid.insertAdjacentHTML("afterbegin", `<div class="media-item is-loading">Enviando ${files.length}…</div>`);
          try { const urls = []; for (const f of (multiple ? files : files.slice(0, 1))) urls.push(await uploadImage(f, folder)); if (multiple) { chosen.push(...urls); resolve(chosen); close(); } else done(urls[0]); }
          catch (err) { toast("Falha no envio: " + err.message, "err"); draw(); }
        });
        $("[data-use-url]", m).addEventListener("click", () => { const v = $("[data-url]", m).value.trim(); if (v) { if (multiple) { resolve([v]); close(); } else done(v); } });
        grid.addEventListener("click", (e) => {
          const b = e.target.closest("[data-pick]");
          if (!b) return;
          if (multiple) { b.classList.toggle("is-on"); const u = b.dataset.pick; chosen = chosen.includes(u) ? chosen.filter((x) => x !== u) : [...chosen, u]; }
          else done(b.dataset.pick);
        });
      }
    });
    el.addEventListener("transitionend", () => {}, { once: true });
  });
}
/** Campo de imagem (preview + trocar + remover). */
function imageField(name, value, label = "Imagem", folder = "site", size = "") {
  return `<div class="imgfield" data-imgfield="${name}" data-folder="${folder}" data-size="${size}">
    <span class="label">${label}</span>${sizeChip(size)}
    <div class="imgfield__box" title="Clique para escolher ou arraste uma foto aqui">${value ? `<img src="${esc(absImg(value))}" alt="" />` : `<span>${ic("upload")} Clique ou arraste uma foto</span>`}</div>
    <input type="hidden" name="${name}" value="${esc(value || "")}" />
    <div class="imgfield__btns"><button type="button" class="btn btn--sm" data-img-change>${value ? "Trocar" : "Enviar imagem"}</button>${value ? `<button type="button" class="btn btn--sm btn--ghost" data-img-clear>Remover</button>` : ""}</div>
  </div>`;
}
document.addEventListener("click", async (e) => {
  const f = e.target.closest("[data-imgfield]");
  if (!f) return;
  const input = $("input", f);
  const set = (v) => { input.value = v; $(".imgfield__box", f).innerHTML = v ? `<img src="${esc(absImg(v))}" alt="" />` : `<span>Sem imagem</span>`; input.dispatchEvent(new Event("change", { bubbles: true })); checkSize(v, f.dataset.size); };
  if (e.target.closest("[data-img-change]")) { const url = await pickImage({ folder: f.dataset.folder, size: f.dataset.size }); if (url) set(url); }
  if (e.target.closest("[data-img-clear]")) set("");
  if (e.target.closest(".imgfield__box")) { const url = await pickImage({ folder: f.dataset.folder, size: f.dataset.size }); if (url) set(url); }
});
/* arrastar uma foto do computador direto em cima do campo de imagem */
["dragenter", "dragover"].forEach((t) => document.addEventListener(t, (e) => { const f = e.target.closest?.("[data-imgfield]"); if (f) { e.preventDefault(); f.classList.add("is-drop"); } }));
document.addEventListener("dragleave", (e) => { const f = e.target.closest?.("[data-imgfield]"); if (f && !f.contains(e.relatedTarget)) f.classList.remove("is-drop"); });
document.addEventListener("drop", async (e) => {
  const f = e.target.closest?.("[data-imgfield]");
  if (!f) return;
  e.preventDefault(); f.classList.remove("is-drop");
  const file = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith("image/"));
  if (!file) return;
  const box = $(".imgfield__box", f);
  box.innerHTML = `<span>Enviando…</span>`;
  try {
    const url = await uploadImage(file, f.dataset.folder);
    const input = $("input", f);
    input.value = url; box.innerHTML = `<img src="${esc(url)}" alt="" />`;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    checkSize(url, f.dataset.size);
    toast("Imagem enviada");
  } catch (err) { box.innerHTML = `<span>Sem imagem</span>`; toast("Falha no envio: " + err.message, "err"); }
});

/* =========================================================
   SELETOR DE PRODUTOS (lista ordenável)
   ========================================================= */
function productsField(name, slugs = [], label = "Produtos") {
  return `<div class="pfield" data-pfield="${name}">
    <span class="label">${label}</span>
    <div class="pfield__list">${slugs.map(chip).join("")}</div>
    <input type="hidden" name="${name}" value="${esc(JSON.stringify(slugs))}" />
    <button type="button" class="btn btn--sm" data-padd>+ Adicionar produtos</button>
  </div>`;
}
function chip(s) {
  const p = prodBySlug(s);
  return `<span class="pchip" data-slug="${esc(s)}"><img src="${esc(img0(p))}" alt="" /><b>${esc(p?.name || s + " (removido)")}</b><button type="button" data-pl>${ic("left")}</button><button type="button" data-pr>${ic("right")}</button><button type="button" data-px>${ic("x")}</button></span>`;
}
function syncPfield(f) { $("input", f).value = JSON.stringify($$(".pchip", f).map((c) => c.dataset.slug)); $("input", f).dispatchEvent(new Event("change", { bubbles: true })); }
function pickProducts(selected = []) {
  return new Promise((resolve) => {
    let sel = [...selected];
    modal({
      title: "Escolher produtos", wide: true,
      body: `<input class="input" placeholder="Buscar por nome, marca…" data-q autofocus /><div class="ppick" data-list></div>`,
      actions: [{ label: "Cancelar", onClick: () => resolve(null) }, { label: "Confirmar", onClick: () => resolve(sel) }],
      onOpen: (m) => {
        const draw = (q = "") => {
          const k = slugify(q);
          $("[data-list]", m).innerHTML = PRODUCTS.filter((p) => !k || slugify(`${p.name} ${p.brand} ${p.cat}`).includes(k)).slice(0, 120).map((p) => `
            <button type="button" class="ppick__item ${sel.includes(p.slug) ? "is-on" : ""}" data-s="${esc(p.slug)}"><img src="${esc(img0(p))}" alt="" /><span><b>${esc(p.name)}</b><small>${brl(p.price)} · ${CATS[p.cat] || p.cat}${p.active ? "" : " · oculto"}</small></span><i>${ic("check")}</i></button>`).join("");
        };
        draw();
        $("[data-q]", m).addEventListener("input", (e) => draw(e.target.value));
        $("[data-list]", m).addEventListener("click", (e) => {
          const b = e.target.closest("[data-s]"); if (!b) return;
          const s = b.dataset.s;
          sel = sel.includes(s) ? sel.filter((x) => x !== s) : [...sel, s];
          b.classList.toggle("is-on");
        });
      }
    });
  });
}
document.addEventListener("click", async (e) => {
  const f = e.target.closest("[data-pfield]");
  if (!f) return;
  const c = e.target.closest(".pchip");
  if (e.target.closest("[data-padd]")) {
    const cur = JSON.parse($("input", f).value || "[]");
    const r = await pickProducts(cur);
    if (r) { $(".pfield__list", f).innerHTML = r.map(chip).join(""); syncPfield(f); }
  }
  if (c && e.target.closest("[data-px]")) { c.remove(); syncPfield(f); }
  if (c && e.target.closest("[data-pl]") && c.previousElementSibling) { c.previousElementSibling.before(c); syncPfield(f); }
  if (c && e.target.closest("[data-pr]") && c.nextElementSibling) { c.nextElementSibling.after(c); syncPfield(f); }
});

/* =========================================================
   EDITOR DE TEXTO RICO (inspirado no estúdio do Komvoss)
   ========================================================= */
const ALLOWED = { P: [], H1: [], H2: [], H3: [], H4: [], H5: [], STRONG: [], B: [], EM: [], I: [], U: [], S: [], STRIKE: [], A: ["href", "target"], UL: [], OL: [], LI: [], BLOCKQUOTE: [], BR: [], HR: [], TABLE: [], THEAD: [], TBODY: [], TR: [], TD: ["colspan"], TH: ["colspan"], SPAN: ["style"], DIV: [], IMG: ["src", "alt"] };
function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const walk = (node) => {
    [...node.children].forEach((el) => {
      if (!(el.tagName in ALLOWED)) { if (["SCRIPT", "STYLE", "IFRAME", "OBJECT"].includes(el.tagName)) el.remove(); else { walk(el); el.replaceWith(...el.childNodes); } return; }
      [...el.attributes].forEach((a) => {
        if (a.name === "style" && el.tagName !== "SPAN" && !/^text-align/.test(a.value)) { el.removeAttribute("style"); return; }
        if (a.name === "style") { const keep = a.value.split(";").filter((d) => /^\s*(color|font-size|font-weight|text-align)\s*:/.test(d)).join(";"); keep ? el.setAttribute("style", keep) : el.removeAttribute("style"); return; }
        if (!ALLOWED[el.tagName].includes(a.name)) el.removeAttribute(a.name);
        if ((a.name === "href" || a.name === "src") && /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
      });
      walk(el);
    });
  };
  walk(doc.body.firstChild);
  return doc.body.firstChild.innerHTML;
}
const COLORS = ["#252a22", "#4b5147", "#697161", "#428720", "#67cd36", "#cdfe6d", "#e5484d", "#f5a623", "#2563eb"];
function rte(name, html = "", { minimal } = {}) {
  return `<div class="rte-wrap" data-rte="${name}">
    <div class="rte-bar">
      <select data-block title="Estilo do parágrafo"><option value="p">Parágrafo</option><option value="h2">Título H2</option><option value="h3">Título H3</option><option value="h4">Título H4</option><option value="blockquote">Citação</option></select>
      <button type="button" data-cmd="bold" title="Negrito (Ctrl+B)">${ic("bold")}</button>
      <button type="button" data-cmd="italic" title="Itálico (Ctrl+I)">${ic("italic")}</button>
      <button type="button" data-cmd="underline" title="Sublinhado">${ic("underline")}</button>
      <button type="button" data-cmd="strikeThrough" title="Riscado">${ic("strike")}</button>
      <span class="rte-sep"></span>
      <button type="button" data-cmd="insertUnorderedList" title="Lista">${ic("list")}</button>
      <button type="button" data-cmd="insertOrderedList" title="Lista numerada">${ic("ol")}</button>
      <button type="button" data-cmd="justifyLeft" title="Alinhar à esquerda">${ic("alignLeft")}</button>
      <button type="button" data-cmd="justifyCenter" title="Centralizar">${ic("alignCenter")}</button>
      <button type="button" data-cmd="justifyRight" title="Alinhar à direita">${ic("alignRight")}</button>
      <span class="rte-sep"></span>
      <button type="button" data-link title="Link">${ic("link")}</button>
      <button type="button" data-cmd="unlink" title="Remover link">${ic("unlink")}</button>
      ${minimal ? "" : `<button type="button" data-cmd="insertHorizontalRule" title="Linha divisória">${ic("hr")}</button><button type="button" data-table title="Inserir tabela">${ic("table")}</button>`}
      <span class="rte-colors">${COLORS.map((c) => `<button type="button" data-color="${c}" style="background:${c}" title="Cor"></button>`).join("")}</span>
      <button type="button" data-cmd="removeFormat" title="Limpar formatação">${ic("eraser")}</button>
    </div>
    <div class="rte" contenteditable="true" spellcheck="true">${sanitize(html)}</div>
    <input type="hidden" name="${name}" value="${esc(sanitize(html))}" />
  </div>`;
}
document.addEventListener("click", (e) => {
  const w = e.target.closest("[data-rte]");
  if (!w || !e.target.closest(".rte-bar")) return;
  const ed = $(".rte", w);
  const b = e.target.closest("button");
  if (!b) return;
  ed.focus();
  document.execCommand("styleWithCSS", false, true);
  if (b.dataset.cmd) document.execCommand(b.dataset.cmd);
  if (b.dataset.color) document.execCommand("foreColor", false, b.dataset.color);
  if ("link" in b.dataset) { const sel = getSelection(); const range = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null; askText("Link", "Endereço (https://… ou produtos.html)").then((u) => { if (!u) return; ed.focus(); if (range) { sel.removeAllRanges(); sel.addRange(range); } document.execCommand("createLink", false, u); syncRte(w); }); }
  if ("table" in b.dataset) document.execCommand("insertHTML", false, `<table><tbody>${"<tr>" + "<td>&nbsp;</td>".repeat(3) + "</tr>"}${"<tr>" + "<td>&nbsp;</td>".repeat(3) + "</tr>"}</tbody></table><p></p>`);
  syncRte(w);
});
document.addEventListener("change", (e) => {
  if (!e.target.matches("[data-block]")) return;
  const w = e.target.closest("[data-rte]");
  $(".rte", w).focus();
  document.execCommand("formatBlock", false, e.target.value);
  syncRte(w);
});
document.addEventListener("input", (e) => { const w = e.target.closest?.("[data-rte]"); if (w && e.target.classList.contains("rte")) syncRte(w); });
document.addEventListener("paste", (e) => {
  const ed = e.target.closest?.(".rte");
  if (!ed) return;
  e.preventDefault();
  const html = e.clipboardData.getData("text/html");
  const text = e.clipboardData.getData("text/plain");
  document.execCommand("insertHTML", false, html ? sanitize(html) : text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join(""));
  syncRte(ed.closest("[data-rte]"));
});
function syncRte(w) { const v = sanitize($(".rte", w).innerHTML); $("input", w).value = v; }

/* =========================================================
   LISTA EDITÁVEL (depoimentos, coleções, FAQ, links…)
   schema: [{ k, label, type: text|textarea|image|url|number|check, wide }]
   ========================================================= */
/* =========================================================
   CAMPO DE LINK com seletor: produto, categoria, marca ou página da loja
   ========================================================= */
function linkLabel(u) {
  if (!u) return "Nenhum link (a imagem não é clicável)";
  const m = u.match(/produto\.html\?p=([^&]+)/);
  if (m) { const p = prodBySlug(decodeURIComponent(m[1])); return `Produto: ${p ? p.name : m[1]}`; }
  const q = new URLSearchParams(u.split("?")[1] || "");
  if (/produtos\.html/.test(u)) {
    const parts = [q.get("cat") && (CATS[q.get("cat")] || q.get("cat")), q.get("marca") && `marca ${q.get("marca")}`, q.get("q") && `busca “${q.get("q")}”`, q.get("oferta") && "ofertas", q.get("ordem") === "novidades" && "lançamentos"].filter(Boolean);
    return parts.length ? `Coleção: ${parts.join(" · ")}` : "Todos os produtos";
  }
  return `Endereço: ${u}`;
}
function linkField(name, value, label = "Link ao clicar") {
  return `<div class="linkfield" data-linkfield>
    <span class="label">${label}</span>
    <div class="linkfield__box"><span data-linklabel>${esc(linkLabel(value))}</span>
      <button type="button" class="btn btn--sm" data-link-pick>${ic("link")} ${value ? "Trocar" : "Escolher"}</button>
      <button type="button" class="btn btn--sm btn--ghost" data-link-clear ${value ? "" : "hidden"}>Tirar link</button></div>
    <input type="hidden" name="${name}" value="${esc(value || "")}" />
  </div>`;
}
const qtd = (n) => `${n} produto${n === 1 ? "" : "s"}`;
const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function pickLink(current = "") {
  return new Promise((resolve) => {
    const brands = [...new Set(PRODUCTS.map((p) => p.brand).filter(Boolean))].sort();
    const cats = Object.keys(CATS).filter((c) => PRODUCTS.some((p) => p.cat === c));
    const opt = (url, title, sub = "", img = "") => `<button type="button" class="lpick__item" data-url="${esc(url)}">${img ? `<img src="${esc(absImg(img))}" alt="" />` : `<i>${ic("link")}</i>`}<span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
    let done = false, closeFn = null;
    const finish = (v) => { if (done) return; done = true; resolve(v); closeFn && closeFn(); };
    const { el, close } = modal({
      title: "Para onde a imagem leva?", wide: true,
      body: `
        <div class="lpick__tabs" role="tablist">
          <button type="button" class="is-on" data-tab="prod">Um produto</button>
          <button type="button" data-tab="col">Uma coleção</button>
          <button type="button" data-tab="url">Outro endereço</button>
        </div>
        <div data-pane="prod">
          <input class="input" placeholder="Buscar produto pelo nome…" data-q />
          <div class="lpick__list" data-prods></div>
        </div>
        <div data-pane="col" hidden>
          <p class="hint">Categorias</p><div class="lpick__grid">${cats.map((c) => opt(`produtos.html?cat=${c}`, CATS[c], qtd(PRODUCTS.filter((p) => p.cat === c).length))).join("")}</div>
          <p class="hint">Marcas</p><div class="lpick__grid">${brands.map((b) => opt(`produtos.html?marca=${encodeURIComponent(b)}`, b, qtd(PRODUCTS.filter((p) => p.brand === b).length))).join("")}</div>
          <p class="hint">Especiais</p><div class="lpick__grid">${opt("produtos.html?oferta=1", "Ofertas", "produtos com preço antigo")}${opt("produtos.html?ordem=novidades", "Lançamentos", "mais novos primeiro")}${opt("produtos.html", "Todos os produtos")}${opt("raquete-ideal.html", "Encontre sua raquete", "questionário")}${opt("blog.html", "Blog")}</div>
          <p class="hint">Coleção por palavra do nome (ex.: starlight, 2026, gold)</p>
          <div class="lpick__row"><input class="input" placeholder="Palavra que aparece no nome dos produtos" data-word /><button type="button" class="btn" data-use-word>Usar</button></div>
          <small class="hint" data-wordcount></small>
        </div>
        <div data-pane="url" hidden>
          <p class="hint">Cole um endereço do próprio site (ex.: produtos.html?cat=raquetes) ou de outro site (https://…).</p>
          <div class="lpick__row"><input class="input" value="${esc(current)}" placeholder="https://…" data-addr /><button type="button" class="btn btn--primary" data-use-addr>Usar endereço</button></div>
        </div>`,
      onOpen: (m) => {
        const list = $("[data-prods]", m);
        const draw = (q = "") => {
          const n = fold(q);
          const items = PRODUCTS.filter((p) => !n || fold(p.name + " " + (p.brand || "")).includes(n)).slice(0, 60);
          list.innerHTML = items.map((p) => opt(`produto.html?p=${encodeURIComponent(p.slug)}`, p.name, `${brl(p.price)}${p.active === false ? " · oculto na loja" : ""}`, (p.images || [])[0])).join("") || `<p class="hint">Nenhum produto encontrado.</p>`;
        };
        draw();
        $("[data-q]", m).addEventListener("input", (e) => draw(e.target.value));
        $("[data-word]", m).addEventListener("input", (e) => { const n = fold(e.target.value.trim()); $("[data-wordcount]", m).textContent = n ? `${PRODUCTS.filter((p) => fold(p.name).includes(n)).length} produto(s) com essa palavra` : ""; });
        m.addEventListener("click", (e) => {
          const t = e.target.closest("[data-tab]");
          if (t) { m.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("is-on", b === t)); m.querySelectorAll("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== t.dataset.tab)); return; }
          const it = e.target.closest("[data-url]"); if (it) return finish(it.dataset.url);
          if (e.target.closest("[data-use-word]")) { const w = $("[data-word]", m).value.trim(); if (w) finish(`produtos.html?q=${encodeURIComponent(w)}`); }
          if (e.target.closest("[data-use-addr]")) { const a = $("[data-addr]", m).value.trim(); if (a) finish(a); }
        });
        setTimeout(() => $("[data-q]", m).focus(), 50);
      }
    });
    closeFn = close;
    // fechou sem escolher: mantém como estava
    const obs = new MutationObserver(() => { if (!el.isConnected) { obs.disconnect(); if (!done) { done = true; resolve(null); } } });
    obs.observe(document.body, { childList: true, subtree: true });
  });
}
document.addEventListener("click", async (e) => {
  const f = e.target.closest("[data-linkfield]");
  if (!f) return;
  const input = f.querySelector("input[type=hidden]");
  const set = (v) => { input.value = v; f.querySelector("[data-linklabel]").textContent = linkLabel(v); f.querySelector("[data-link-pick]").innerHTML = `${ic("link")} ${v ? "Trocar" : "Escolher"}`; f.querySelector("[data-link-clear]").hidden = !v; input.dispatchEvent(new Event("change", { bubbles: true })); };
  if (e.target.closest("[data-link-pick]")) { const u = await pickLink(input.value); if (u !== null) set(u); }
  if (e.target.closest("[data-link-clear]")) set("");
});

function listField(name, items = [], schema, { label = "", addLabel = "+ Adicionar", folder = "site" } = {}) {
  const row = (it, i) => `<div class="lrow" data-i="${i}">
    <div class="lrow__fields">${schema.map((f) => field(f, it?.[f.k], folder)).join("")}</div>
    <div class="lrow__tools"><button type="button" data-lup title="Subir">${ic("up")}</button><button type="button" data-ldown title="Descer">${ic("down")}</button><button type="button" data-ldel title="Remover">${ic("x")}</button></div>
  </div>`;
  return `<div class="lfield" data-lfield="${name}" data-schema="${esc(JSON.stringify(schema))}" data-folder="${folder}">
    ${label ? `<span class="label">${label}</span>` : ""}
    <div class="lfield__rows">${items.map(row).join("")}</div>
    <button type="button" class="btn btn--sm" data-ladd>${addLabel}</button>
  </div>`;
}
function field(f, v, folder) {
  const n = `_${f.k}`;
  if (f.type === "image") return `<div class="${f.wide ? "span2" : ""}">${imageField(n, v, f.label, folder, f.size)}</div>`;
  if (f.type === "link") return `<div class="${f.wide !== false ? "span2" : ""}">${linkField(n, v, f.label)}</div>`;
  if (f.type === "textarea") return `<label class="${f.wide !== false ? "span2" : ""}"><span class="label">${f.label}</span><textarea class="input" name="${n}" rows="${f.rows || 3}">${esc(v)}</textarea></label>`;
  if (f.type === "check") return `<label class="check"><input type="checkbox" name="${n}" ${v ? "checked" : ""} /> ${f.label}</label>`;
  return `<label class="${f.wide ? "span2" : ""}"><span class="label">${f.label}</span><input class="input" name="${n}" type="${f.type === "number" ? "number" : "text"}" value="${esc(v)}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ""} /></label>`;
}
document.addEventListener("click", (e) => {
  const l = e.target.closest("[data-lfield]");
  if (!l) return;
  const rows = $(".lfield__rows", l);
  const r = e.target.closest(".lrow");
  if (e.target.closest("[data-ladd]")) {
    const schema = JSON.parse(l.dataset.schema);
    rows.insertAdjacentHTML("beforeend", `<div class="lrow"><div class="lrow__fields">${schema.map((f) => field(f, "", l.dataset.folder)).join("")}</div><div class="lrow__tools"><button type="button" data-lup>${ic("up")}</button><button type="button" data-ldown>${ic("down")}</button><button type="button" data-ldel>${ic("x")}</button></div></div>`);
  }
  if (r && e.target.closest("[data-ldel]")) r.remove();
  if (r && e.target.closest("[data-lup]") && r.previousElementSibling) r.previousElementSibling.before(r);
  if (r && e.target.closest("[data-ldown]") && r.nextElementSibling) r.nextElementSibling.after(r);
});
/** Lê um formulário do painel em objeto (inclui listas e seletores). */
function readForm(root) {
  const out = {};
  const inLf = (el) => el.closest("[data-lfield]") && !el.matches("[data-lfield] > input");
  $$("input[name], textarea[name], select[name]", root).forEach((el) => {
    if (inLf(el) || el.name.startsWith("_")) return;
    if (el.type === "checkbox") { if (el.dataset.multi) { (out[el.name] ||= []); if (el.checked) out[el.name].push(el.value); } else out[el.name] = el.checked; }
    else if (el.type === "radio") { if (el.checked) out[el.name] = el.value; else if (!(el.name in out)) out[el.name] = out[el.name] ?? ""; }
    else if (el.closest("[data-pfield]") && el.type === "hidden") out[el.name] = JSON.parse(el.value || "[]");
    else if (el.type === "number") out[el.name] = el.value === "" ? null : Number(el.value);
    else out[el.name] = el.value;
  });
  $$("[data-lfield]", root).forEach((l) => {
    if (l.parentElement.closest("[data-lfield]")) return;
    const schema = JSON.parse(l.dataset.schema);
    out[l.dataset.lfield] = $$(":scope > .lfield__rows > .lrow", l).map((r) => Object.fromEntries(schema.map((f) => {
      const el = $(`[name="_${f.k}"]`, r);
      return [f.k, !el ? "" : f.type === "check" ? el.checked : f.type === "number" ? (el.value === "" ? null : Number(el.value)) : el.value];
    })));
  });
  return out;
}

/* =========================================================
   GRÁFICOS SVG simples
   ========================================================= */
function smooth(pts) {
  if (pts.length < 2) return pts.map((p) => p.join(",")).join(" ");
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${x1 + (x2 - x0) / 6},${y1 + (y2 - y0) / 6} ${x2 - (x3 - x1) / 6},${y2 - (y3 - y1) / 6} ${x2},${y2}`;
  }
  return d;
}
/** Gráfico de linhas. Desenha no tamanho real do contêiner (não estica). */
function lineChart(series, { h = 240, labels = [], money } = {}) {
  const id = "ch" + uid();
  const draw = () => {
    const box = document.getElementById(id);
    if (!box) return;
    const w = Math.max(320, box.clientWidth);
    const padL = 54, padR = 14, padT = 14, padB = 28;
    const all = series.flatMap((s) => s.data);
    const max = Math.max(1, ...all) * 1.12;
    const n = Math.max(...series.map((s) => s.data.length), 2);
    const x = (i) => padL + (i * (w - padL - padR)) / (n - 1);
    const y = (v) => h - padB - (v / max) * (h - padT - padB);
    const fmt = (v) => (money ? (v >= 1000 ? "R$ " + (v / 1000).toFixed(1).replace(".", ",") + " mil" : "R$ " + Math.round(v)) : num(Math.round(v)));
    const grid = [0, 0.25, 0.5, 0.75, 1].map((k) => `<line x1="${padL}" x2="${w - padR}" y1="${y(max * k)}" y2="${y(max * k)}" class="grid" /><text x="${padL - 8}" y="${y(max * k) + 4}" class="axis" text-anchor="end">${fmt(max * k)}</text>`).join("");
    const paths = series.map((s, si) => {
      const pts = s.data.map((v, i) => [x(i), y(v)]);
      const line = smooth(pts);
      return `<defs><linearGradient id="${id}g${si}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".22"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>
        <path d="${line} L${x(s.data.length - 1)},${h - padB} L${padL},${h - padB} Z" fill="url(#${id}g${si})" />
        <path d="${line}" class="line" style="stroke:${s.color}" />
        ${s.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="9" class="hit"><title>${labels[i] || ""}: ${money ? brl(v) : num(v)} ${s.name || ""}</title></circle>`).join("")}`;
    }).join("");
    const step = Math.max(1, Math.ceil(labels.length / Math.floor(w / 70)));
    const lab = labels.map((l, i) => (i % step === 0 ? `<text x="${x(i)}" y="${h - 8}" class="axis" text-anchor="middle">${l}</text>` : "")).join("");
    box.innerHTML = `<svg class="chart" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${grid}${paths}${lab}</svg>`;
  };
  requestAnimationFrame(draw);
  new ResizeObserver(debounce(draw, 120)).observe(document.documentElement);
  return `<div class="chartbox" id="${id}" style="height:${h}px"></div>`;
}
function bars(rows, { money, key = "k", val = "n" } = {}) {
  const max = Math.max(1, ...rows.map((r) => r[val]));
  return `<div class="bars">${rows.map((r) => `<div class="bars__row"><span title="${esc(r[key])}">${esc(r[key])}</span><i><em style="width:${(r[val] / max) * 100}%"></em></i><b>${money ? brl(r[val]) : num(r[val])}</b></div>`).join("") || `<p class="hint">Sem dados no período.</p>`}</div>`;
}

/* =========================================================
   APP: login + navegação
   ========================================================= */
const ROUTES = {};
const NAV = [
  ["Loja"],
  ["dashboard", "Visão geral", "grid"],
  ["pedidos", "Pedidos", "receipt"],
  ["produtos", "Produtos", "box"],
  ["cupons", "Cupons e ofertas", "tag"],
  ["Site"],
  ["paginas", "Páginas do site", "layout"],
  ["menus", "Menus e FAQ", "menu"],
  ["blog", "Blog", "pen"],
  ["midia", "Biblioteca de mídia", "image"],
  ["medidas", "Medidas e tamanhos", "ruler"],
  ["Clientes"],
  ["crm", "Clientes (CRM)", "users"],
  ["avaliacoes", "Avaliações", "star"],
  ["analytics", "Analytics e mapa de calor", "chart"],
  ["Sistema"],
  ["integracoes", "Integrações", "plug"],
  ["config", "Configurações", "settings"]
];
/* aba "Medidas e tamanhos": tabela de consulta para o lojista */
ROUTES.medidas = async (v) => {
  const groups = [
    ["Topo da página inicial", ["banner", "bannerMob", "heroFoto"]],
    ["Produtos", ["produto"]],
    ["Seções da página inicial", ["colecao", "equip", "marca", "depo", "avatar", "influ"]],
    ["Blog e compartilhamento", ["blogCapa", "blogImg", "og"]]
  ];
  const shape = (z) => {
    if (!z.h) return `<span class="szshape" style="width:56px;height:30px"></span>`;
    const k = 56 / Math.max(z.w, z.h);
    return `<span class="szshape" style="width:${Math.round(z.w * k)}px;height:${Math.round(z.h * k)}px"></span>`;
  };
  v.innerHTML = `
    ${head("Medidas e tamanhos", "O tamanho ideal de cada imagem do site. Seguindo essas medidas, as fotos aparecem nítidas e sem cortes estranhos.")}
    <div class="tipbox">${ic("ruler")}<div><b>Regras de ouro</b>
      <p>1. <b>Use o tamanho indicado</b> (ou maior, na mesma proporção). Foto menor fica borrada; proporção diferente aparece cortada.<br>
      2. <b>Pode enviar a foto grande</b>: o painel otimiza e deixa leve sozinho antes de subir.<br>
      3. <b>Deixe o mais importante no centro</b>: em telas diferentes o site pode cortar um pouco as bordas.<br>
      4. <b>Formatos</b>: JPG ou WebP para fotos; PNG quando precisar de fundo transparente (logos, recortes).<br>
      5. O tamanho também aparece em cada campo de imagem do painel, e o painel avisa se a foto escolhida tiver proporção muito diferente.</p></div></div>
    ${groups.map(([g, keys]) => `
      <section class="card"><h3>${g}</h3>
        <div class="sztable">${keys.map((k) => { const z = SIZES[k]; return `
          <div class="szrow">${shape(z)}<div class="szrow__txt"><b>${esc(z.where)}</b><small>${esc(z.tip)}</small></div><div class="szrow__px">${sizeTxt(k)}</div></div>`; }).join("")}
        </div>
      </section>`).join("")}
    <section class="card"><h3>Dica para o Canva</h3><p class="muted">No Canva, clique em <b>Criar design → Tamanho personalizado</b> e digite a largura e a altura da tabela acima (em pixels). Ao baixar, escolha <b>JPG</b> (ou <b>PNG</b> se tiver fundo transparente).</p></section>`;
};
let ME = null;

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  try { ME = await api("me"); } catch (e) { await sb.auth.signOut(); return renderLogin(e.message); }
  if (!ME.admin) return renderNoAccess();
  renderShell();
  route();
}
function renderLogin(err = "", mode = "login") {
  document.body.className = "is-auth";
  $("#app").innerHTML = `
    <div class="auth">
      <div class="auth__card">
        <img src="/assets/img/logo.svg" alt="Beach Point" class="auth__logo" />
        <h1>Painel da loja</h1>
        <p class="hint">${mode === "login" ? "Entre com seu e-mail de administrador." : "Crie seu acesso. Depois, um administrador libera o painel para você."}</p>
        <form class="form" id="authForm">
          ${mode === "signup" ? `<label><span class="label">Nome</span><input class="input" name="name" required /></label>` : ""}
          <label><span class="label">E-mail</span><input class="input" type="email" name="email" autocomplete="email" required /></label>
          <label><span class="label">Senha</span><input class="input" type="password" name="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" minlength="8" required /></label>
          <button class="btn btn--primary btn--block" type="submit">${mode === "login" ? "Entrar" : "Criar acesso"}</button>
          <p class="form-msg ${err ? "is-err" : ""}">${esc(err)}</p>
        </form>
        <button class="link" id="authSwap">${mode === "login" ? "Primeiro acesso? Criar conta" : "Já tenho conta"}</button>
      </div>
    </div>`;
  $("#authSwap").onclick = () => renderLogin("", mode === "login" ? "signup" : "login");
  $("#authForm").onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const msg = $(".form-msg", e.target);
    msg.className = "form-msg"; msg.textContent = "Aguarde…";
    const r = mode === "login"
      ? await sb.auth.signInWithPassword({ email: d.email, password: d.password })
      : await sb.auth.signUp({ email: d.email, password: d.password, options: { data: { name: d.name }, emailRedirectTo: location.origin + "/admin/" } });
    if (r.error) { msg.className = "form-msg is-err"; msg.textContent = /confirm/i.test(r.error.message) ? "Confirme o e-mail pelo link que enviamos." : r.error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : r.error.message; return; }
    if (mode === "signup" && !r.data.session) { msg.className = "form-msg"; msg.textContent = "Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre."; return; }
    boot();
  };
}
function renderNoAccess() {
  document.body.className = "is-auth";
  $("#app").innerHTML = `
    <div class="auth"><div class="auth__card">
      <img src="/assets/img/logo.svg" alt="" class="auth__logo" />
      <h1>${ME.canClaim ? "Configurar o painel" : "Sem acesso ao painel"}</h1>
      <p class="hint">${ME.canClaim ? `Ainda não existe administrador. Você (<b>${esc(ME.email)}</b>) pode se tornar o dono do painel agora.` : `A conta <b>${esc(ME.email)}</b> ainda não é administradora. Peça para um administrador te adicionar em Configurações.`}</p>
      ${ME.canClaim ? `<button class="btn btn--primary btn--block" id="claim">Tornar-me administrador</button>` : ""}
      <button class="link" id="out">Sair</button>
    </div></div>`;
  $("#out").onclick = async () => { await sb.auth.signOut(); renderLogin(); };
  if ($("#claim")) $("#claim").onclick = () => guard(() => api("claim"), "Pronto! Você é o administrador.").then(boot);
}
function renderShell() {
  document.body.className = "";
  try { localStorage.setItem("bp_no_track", "1"); } catch {} // suas próprias visitas não entram no analytics
  const name = (ME.name || ME.email || "").split(/[ @]/)[0];
  $("#app").innerHTML = `
    <aside class="side" id="side">
      <a class="side__logo" href="#dashboard"><span class="side__mark">BP</span><b>Beach Point</b><small>Painel</small></a>
      <nav class="side__nav">${NAV.map((n) => n.length === 1 ? `<span class="side__group">${n[0]}</span>` : `<a href="#${n[0]}" data-nav="${n[0]}">${ic(n[2])}<span>${n[1]}</span><em data-badge="${n[0]}"></em></a>`).join("")}</nav>
      <div class="side__foot">
        <a class="side__store" href="/" target="_blank">${ic("external")}<span>Ver loja</span></a>
        <div class="side__me"><span class="av">${esc((ME.email || "?")[0].toUpperCase())}</span><div><b>${esc(name)}</b><small>${esc(ME.email)}</small></div><button class="icon" id="logout" title="Sair">${ic("logout")}</button></div>
      </div>
    </aside>
    <main class="main">
      <header class="topbar"><button class="icon burger" id="burger">${ic("menu")}</button><div class="topbar__hi"><b>${greet()}, ${esc(name)}!</b><small>${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</small></div><div class="topbar__act"><button class="btn btn--sm btn--tour" id="tourBtn" title="Aprenda a usar o painel passo a passo">${ic("help")} Tutorial</button><a class="btn btn--sm" href="#produtos/novo">${ic("plus")} Produto</a><a class="btn btn--sm" href="#blog/novo">${ic("pen")} Artigo</a></div></header>
      <div id="view"></div>
    </main>`;
  $("#logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
  $("#burger").onclick = () => $("#side").classList.toggle("is-open");
  badges();
}
const greet = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
async function badges() {
  const [{ count: pend }, { count: rev }] = await Promise.all([
    sb.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid"),
    sb.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending")
  ]);
  const set = (k, n) => { const b = $(`[data-badge="${k}"]`); if (b) b.textContent = n ? n : ""; };
  set("pedidos", pend); set("avaliacoes", rev);
}
async function route() {
  const [key, ...rest] = (location.hash.slice(1) || "dashboard").split("/");
  const r = ROUTES[key] ? key : "dashboard";
  document.body.dataset.route = r + (rest[0] ? "-" + rest[0] : "");
  $$("[data-nav]").forEach((a) => a.classList.toggle("is-on", a.dataset.nav === r));
  $("#side")?.classList.remove("is-open");
  const view = $("#view");
  view.innerHTML = `<div class="loading">Carregando…</div>`;
  try { await loadProducts(); await ROUTES[r](view, rest); }
  catch (e) { console.error(e); view.innerHTML = `<div class="empty"><b>Não foi possível carregar</b><p>${esc(e.message)}</p></div>`; }
  view.scrollTop = 0; window.scrollTo(0, 0);
}
addEventListener("hashchange", () => ME?.admin && route());
const head = (title, sub = "", actions = "") => `<header class="vhead"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div><div class="vhead__act">${actions}</div></header>`;
