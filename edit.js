/* =========================================================
   BEACH POINT - modo edição visual (usado pelo painel)
   Carregado só com ?edit=1 dentro do editor de páginas.
   - clique seleciona um texto, imagem ou seção
   - dois cliques edita o texto ali mesmo / troca a imagem
   - tudo é avisado ao painel via postMessage
   ========================================================= */
(() => {
  const parentWin = window.parent;
  if (parentWin === window) return;
  const send = (msg) => parentWin.postMessage({ bp: true, ...msg }, location.origin);
  document.documentElement.classList.add("is-editing");

  const css = document.createElement("style");
  css.textContent = `
    .is-editing [data-cms], .is-editing [data-cms-src] { cursor: pointer; outline: 1px dashed transparent; outline-offset: 3px; transition: outline-color .15s; }
    .is-editing [data-cms]:hover, .is-editing [data-cms-src]:hover { outline-color: #67cd36; }
    .is-editing [data-section] { position: relative; }
    .is-editing [data-section]:hover::after { content: attr(data-section-label); position: absolute; left: 12px; top: 12px; z-index: 50; background: #16200f; color: #cdfe6d; font: 700 11px Montserrat, sans-serif; padding: 4px 10px; border-radius: 99px; pointer-events: none; text-transform: uppercase; letter-spacing: .06em; }
    .is-editing .bp-sel { outline: 2px solid #428720 !important; outline-offset: 3px; }
    .is-editing .bp-sec-sel { box-shadow: inset 0 0 0 3px #67cd36; }
    .is-editing [contenteditable="true"] { outline: 2px solid #67cd36 !important; background: rgba(205,254,109,.18); cursor: text; }
    .is-editing .announce[hidden] { display: block !important; opacity: .5; }
    .is-editing #offers[hidden] { display: block !important; opacity: .5; }
    .bp-flash { animation: bpFlash 1.2s ease; }
    @keyframes bpFlash { 0%, 60% { box-shadow: inset 0 0 0 4px #67cd36; } 100% { box-shadow: none; } }`;
  document.head.appendChild(css);

  const LABELS = { faixa: "Faixa de aviso", hero: "Banner principal", categorias: "Categorias", kit1: "Vitrine 1", info: "Benefícios", ofertas: "Ofertas", colecoes: "Coleções", equip: "Equipamentos", kit2: "Vitrine 2", marcas: "Marcas", depoimentos: "Depoimentos", influenciadores: "Influenciadores", faq: "Perguntas frequentes", rodape: "Rodapé" };
  document.querySelectorAll("[data-section]").forEach((s) => s.setAttribute("data-section-label", LABELS[s.dataset.section] || s.dataset.section));

  let sel = null;
  const clear = () => { document.querySelectorAll(".bp-sel, .bp-sec-sel").forEach((e) => e.classList.remove("bp-sel", "bp-sec-sel")); };
  function describe(el) {
    const sec = el.closest("[data-section]")?.dataset.section || null;
    if (el.dataset.cmsSrc) return { kind: "image", path: el.dataset.cmsSrc, value: el.getAttribute("src"), section: sec };
    const link = el.closest("[data-cms-href]");
    return { kind: "text", path: el.dataset.cms, value: el.textContent.trim(), href: link?.getAttribute("href"), hrefPath: link?.dataset.cmsHref, section: sec };
  }

  // nada navega no modo edição
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a, button, input, select, textarea, label");
    if (a && !e.target.closest("[contenteditable=true]")) e.preventDefault();
    const el = e.target.closest("[data-cms], [data-cms-src]");
    const secEl = e.target.closest("[data-section]");
    clear();
    if (el) { sel = el; el.classList.add("bp-sel"); send({ type: "select", ...describe(el) }); }
    else if (secEl) { sel = null; secEl.classList.add("bp-sec-sel"); send({ type: "section", section: secEl.dataset.section }); }
  }, true);
  document.addEventListener("submit", (e) => e.preventDefault(), true);

  document.addEventListener("dblclick", (e) => {
    const img = e.target.closest("[data-cms-src]");
    if (img) { send({ type: "pickImage", path: img.dataset.cmsSrc }); return; }
    const el = e.target.closest("[data-cms]");
    if (!el) { const s = e.target.closest("[data-section]"); if (s) send({ type: "openSection", section: s.dataset.section }); return; }
    e.preventDefault();
    el.contentEditable = "true";
    el.focus();
    const r = document.createRange(); r.selectNodeContents(el);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, true);
  document.addEventListener("input", (e) => {
    const el = e.target.closest?.("[data-cms][contenteditable=true]");
    if (el) send({ type: "change", path: el.dataset.cms, value: el.textContent });
  });
  document.addEventListener("focusout", (e) => {
    const el = e.target.closest?.("[data-cms][contenteditable=true]");
    if (!el) return;
    el.removeAttribute("contenteditable");
    send({ type: "change", path: el.dataset.cms, value: el.textContent.trim() });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.isContentEditable && !e.shiftKey) { e.preventDefault(); e.target.blur(); } });

  // comandos do painel
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data?.bp) return;
    const d = e.data;
    if (d.type === "scroll") {
      const s = document.querySelector(`[data-section="${d.section}"]`);
      if (s) { s.scrollIntoView({ behavior: "smooth", block: "start" }); s.classList.remove("bp-flash"); void s.offsetWidth; s.classList.add("bp-flash"); }
    }
    if (d.type === "setText") document.querySelectorAll(`[data-cms="${d.path}"]`).forEach((el) => (el.textContent = d.value));
    if (d.type === "setImage") document.querySelectorAll(`[data-cms-src="${d.path}"]`).forEach((el) => (el.src = d.value));
    if (d.type === "setHref") document.querySelectorAll(`[data-cms-href="${d.path}"]`).forEach((el) => el.setAttribute("href", d.value));
  });
  send({ type: "ready", sections: [...document.querySelectorAll("[data-section]")].map((s) => s.dataset.section), height: document.documentElement.scrollHeight });
})();
