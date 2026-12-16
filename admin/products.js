/* =========================================================
   BEACH POINT · PAINEL - produtos
   Lista (linha/grade) e editor em página própria:
   - Visual: prévia igual à página do produto; dois cliques edita
   - Layout V2: formulário à esquerda + prévia ao vivo à direita
   ========================================================= */
ROUTES.produtos = async (v, [sub, slugArg]) => {
  if (sub === "editar" || sub === "novo") return productEditor(v, sub === "novo" ? null : decodeURIComponent(slugArg || ""));
  await loadProducts(true);
  let st = { cat: "", q: "", show: "all" };
  const draw = () => {
    const q = slugify(st.q);
    const list = PRODUCTS.filter((p) => (!st.cat || p.cat === st.cat) && (!q || slugify(`${p.name} ${p.brand} ${p.slug}`).includes(q)) && (st.show === "all" || (st.show === "on" ? p.active : st.show === "off" ? !p.active : st.show === "sale" ? p.old_price : p.featured)));
    $("#pCount").textContent = `${list.length} de ${PRODUCTS.length}`;
    const box = $("#pList");
    if (viewMode("produtos") === "grid") {
      box.className = "pgrid";
      box.innerHTML = list.map((p) => `
        <article class="pcard2 ${p.active ? "" : "is-off"}" data-p="${esc(p.slug)}">
          <a class="pcard2__img" href="#produtos/editar/${encodeURIComponent(p.slug)}"><img src="${esc(img0(p))}" alt="" loading="lazy" />${p.featured ? `<span class="pcard2__feat">${ic("star")} Destaque</span>` : ""}${p.old_price ? `<span class="pcard2__off">-${Math.round((1 - p.price / p.old_price) * 100)}%</span>` : ""}</a>
          <div class="pcard2__body"><small>${esc(p.brand || "")} · ${CATS[p.cat] || p.cat}</small><b>${esc(p.name)}</b>
            <div class="pcard2__price">${p.old_price ? `<s>${brl(p.old_price)}</s>` : ""}<strong>${brl(p.price)}</strong></div>
            <div class="pcard2__meta"><span>Estoque: ${p.stock ?? "sem controle"}</span><span>Relevância ${p.relevance}</span></div>
            <div class="pcard2__act"><label class="switch" title="Visível na loja"><input type="checkbox" data-active ${p.active ? "checked" : ""} /><span></span></label><button class="icon ${p.featured ? "is-star" : ""}" data-feat title="Destaque">${ic("star")}</button><a class="btn btn--sm btn--primary" href="#produtos/editar/${encodeURIComponent(p.slug)}">Editar</a><button class="icon" data-more title="Mais">${ic("dots")}</button></div>
          </div>
        </article>`).join("") || `<div class="empty">Nenhum produto.</div>`;
    } else {
      box.className = "card card--flush";
      box.innerHTML = `<table class="table"><thead><tr><th></th><th>Produto</th><th>Preço</th><th>Estoque</th><th>Relevância</th><th>Destaque</th><th>Visível</th><th></th></tr></thead><tbody>
        ${list.map((p) => `<tr data-p="${esc(p.slug)}" class="${p.active ? "" : "is-off"}">
          <td><img class="thumb" src="${esc(img0(p))}" alt="" /></td>
          <td><b>${esc(p.name)}</b><small>${esc(p.brand || "")} · ${CATS[p.cat] || p.cat}${p.tag ? ` · ${esc(p.tag)}` : ""}</small></td>
          <td>${p.old_price ? `<s>${brl(p.old_price)}</s>` : ""}<b>${brl(p.price)}</b></td>
          <td>${p.stock ?? "-"}</td>
          <td><div class="rel"><button data-rel="-1" title="Menos relevante">${ic("minus")}</button><span>${p.relevance}</span><button data-rel="1" title="Mais relevante">${ic("plus")}</button></div></td>
          <td><button class="icon ${p.featured ? "is-star" : ""}" data-feat title="Destaque (aparece primeiro)">${ic("star")}</button></td>
          <td><label class="switch"><input type="checkbox" data-active ${p.active ? "checked" : ""} /><span></span></label></td>
          <td class="nowrap"><a class="btn btn--sm" href="#produtos/editar/${encodeURIComponent(p.slug)}">Editar</a><button class="icon" data-more title="Mais">${ic("dots")}</button></td>
        </tr>`).join("") || `<tr><td colspan="8" class="hint">Nenhum produto.</td></tr>`}</tbody></table>`;
    }
  };
  v.innerHTML = head("Produtos", "Relevância maior e destaque aparecem primeiro na loja.", `${viewToggle("produtos")}<a class="btn btn--primary" href="#produtos/novo">${ic("plus")} Novo produto</a>`) + `
    <div class="toolbar">
      <div class="searchbox">${ic("search")}<input class="input" placeholder="Buscar produto" id="pQ" /></div>
      <select class="input" id="pCat"><option value="">Todas as categorias</option>${Object.entries(CATS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>
      <select class="input" id="pShow"><option value="all">Todos</option><option value="on">Visíveis</option><option value="off">Ocultos</option><option value="sale">Em oferta</option><option value="feat">Destaques</option></select>
      <span class="hint" id="pCount"></span>
    </div>
    <div id="pList"></div>`;
  draw();
  v.addEventListener("viewchange", draw);
  $("#pQ").oninput = debounce((e) => { st.q = e.target.value; draw(); });
  $("#pCat").onchange = (e) => { st.cat = e.target.value; draw(); };
  $("#pShow").onchange = (e) => { st.show = e.target.value; draw(); };
  const patch = async (p, data) => { must(await sb.from("products").update(data).eq("id", p.id)); Object.assign(p, data); draw(); };
  $("#pList").onclick = async (e) => {
    const tr = e.target.closest("[data-p]"); if (!tr) return;
    const p = prodBySlug(tr.dataset.p);
    const rel = e.target.closest("[data-rel]");
    if (rel) return guard(() => patch(p, { relevance: p.relevance + +rel.dataset.rel * 5 }));
    if (e.target.closest("[data-feat]")) return guard(() => patch(p, { featured: !p.featured }), p.featured ? "Destaque removido" : "Produto em destaque");
    if (e.target.closest("[data-more]")) {
      modal({ title: esc(p.name), body: `<div class="menu"><a class="btn btn--block" target="_blank" href="/produto.html?p=${encodeURIComponent(p.slug)}">${ic("external")} Ver na loja</a><button class="btn btn--block" data-dup>${ic("copy")} Duplicar</button><button class="btn btn--block btn--danger" data-del>${ic("trash")} Excluir</button></div>`, onOpen: (m, close) => {
        $("[data-dup]", m).onclick = async () => { close(); const name = await askText("Duplicar produto", "Nome do produto novo (o endereço do link sai desse nome)", p.name + " (cópia)"); if (!name) return; guard(async () => { const { id, created_at, updated_at, ...rest } = p; let slug = slugify(name) || p.slug + "-copia"; while (prodBySlug(slug)) slug += "-2"; const attrs = { ...(rest.attrs || {}) }; delete attrs.old_slugs; must(await sb.from("products").insert({ ...rest, attrs, slug, name, active: false })); await loadProducts(true); location.hash = `produtos/editar/${encodeURIComponent(slug)}`; }, "Produto duplicado (oculto até você ativar)"); };
        $("[data-del]", m).onclick = async () => { if (await confirmDlg("Excluir produto?", `"${esc(p.name)}" sai da loja definitivamente. Para só esconder, desligue "Visível".`, "Excluir")) guard(async () => { must(await sb.from("products").delete().eq("id", p.id)); await loadProducts(true); draw(); close(); }, "Produto excluído"); };
      } });
    }
  };
  $("#pList").onchange = (e) => { if (e.target.matches("[data-active]")) { const p = prodBySlug(e.target.closest("[data-p]").dataset.p); guard(() => patch(p, { active: e.target.checked }), e.target.checked ? "Produto visível na loja" : "Produto oculto"); } };
};

/* =========================================================
   EDITOR DE PRODUTO (página própria)
   ========================================================= */
const blankProduct = () => ({ name: "Novo produto", slug: "", brand: "", cat: "raquetes", price: 0, old_price: null, tag: "", description: "<p>Descreva o produto aqui.</p>", images: [], specs: [], attrs: {}, stock: null, active: false, featured: false, relevance: 0, weight_kg: 0.5, dims: { h: 10, w: 30, l: 60 }, external_url: "", bling_id: "" });
const parseMoney = (t) => { const n = parseFloat(String(t).replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(n) ? Math.round(n * 100) / 100 : null; };

async function productEditor(v, slug) {
  await loadProducts();
  const orig = slug ? prodBySlug(slug) : null;
  if (slug && !orig) { v.innerHTML = `<div class="empty"><b>Produto não encontrado</b><a class="btn" href="#produtos">Voltar</a></div>`; return; }
  const draft = clone(orig || blankProduct());
  draft.images ||= []; draft.specs ||= []; draft.attrs ||= {}; draft.dims ||= { h: 10, w: 30, l: 60 };
  const store = await content.get("store");
  let layout = localStorage.getItem("bp_pe_layout") || "v1";
  let dirty = false;
  // preço no Pix próprio do produto (vazio = usa o % padrão da loja)
  const setPix = (n) => { const a = { ...(draft.attrs || {}) }; if (n > 0) a.pix_price = Math.round(n * 100) / 100; else delete a.pix_price; draft.attrs = a; };
  const setDirty = (d = true) => { dirty = d; $("#peDirty").textContent = d ? "Alterações não salvas" : "Tudo salvo"; $("#peDirty").classList.toggle("is-dirty", d); };

  v.innerHTML = `
    <div class="pe">
      <header class="pe__bar">
        <a class="btn" href="#produtos">${ic("back")} Produtos</a>
        <div class="pe__title"><b id="peName">${esc(draft.name)}</b><small>${orig ? (orig.active ? "Visível na loja" : "Oculto") : "Novo produto"}</small></div>
        <div class="seg-toggle seg-toggle--text" id="peLayout"><button data-l="v1" class="${layout === "v1" ? "is-on" : ""}">${ic("eye")} Visual</button><button data-l="v2" class="${layout === "v2" ? "is-on" : ""}">${ic("columns")} Layout V2</button></div>
        ${orig ? `<a class="btn" target="_blank" href="/produto.html?p=${encodeURIComponent(orig.slug)}">${ic("external")} Ver na loja</a>` : ""}
      </header>
      <div id="peBody"></div>
      <footer class="pe__save"><span id="peDirty">Tudo salvo</span><a class="btn" href="#produtos">Cancelar</a><button class="btn btn--primary" id="peSave">${ic("check")} Salvar alterações</button></footer>
    </div>`;

  /* ---------- prévia (mesmo HTML/CSS da página do produto) ---------- */
  const pixPct = Number(store.pix_discount) || 0.07, inst = Number(store.installments) || 18;
  const fmtBRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  function previewBody() {
    const d = draft, img = d.images[0];
    const off = d.old_price && d.old_price > d.price ? Math.round((1 - d.price / d.old_price) * 100) : 0;
    return `<main><section class="wrap section pd-wrap">
      <nav class="crumbs"><a>Início</a><span>/</span><a data-f="cat" title="Dois cliques para trocar a categoria">${CATS[d.cat] || d.cat}</a><span>/</span><span>${esc(d.name)}</span></nav>
      <div class="pd">
        <div class="pd__gallery">
          <div class="pd__main is-contain" data-f="image" title="Dois cliques para trocar a foto">
            ${img ? `<img src="${esc(absImg(img))}" alt="" />` : `<div class="pv-noimg">Dois cliques para adicionar a foto</div>`}
            ${off ? `<span class="pcard__badge">-${off}%</span>` : `<span class="pcard__badge pcard__badge--tag ${d.tag ? "" : "pv-ghost"}" data-f="tag">${esc(d.tag || "+ selo")}</span>`}
          </div>
          <div class="pv-thumbs" data-count="${d.images.length} ${d.images.length === 1 ? "foto" : "fotos"} · clique numa miniatura para torná-la a principal">${d.images.map((s, i) => `<div class="pv-thumb ${i === 0 ? "is-main" : ""}" data-thumb="${i}"><img src="${esc(absImg(s))}" alt="" /><button data-rmimg="${i}" title="Remover">×</button></div>`).join("")}<button class="pv-thumb pv-add" data-addimg title="Adicionar fotos">+</button></div>
        </div>
        <div class="pd__info">
          <span class="pd__brand" data-f="brand">${esc(d.brand || "+ marca")}</span>
          <h1 class="pd__name" data-f="name">${esc(d.name)}</h1>
          <div class="pd__price">
            <s data-f="old_price" class="${d.old_price ? "" : "pv-ghost"}">${d.old_price ? fmtBRL(d.old_price) : "+ preço antigo (oferta)"}</s>
            <strong data-f="price">${fmtBRL(d.price)}</strong>
            ${store.installments_mode === "hide" || inst < 2 ? "" : store.installments_mode === "plain" ? `<span>em até <b>${inst}x</b> no cartão</span>` : `<span>em até <b>${inst}x de ${fmtBRL(d.price / inst)}</b></span>`}
            <span class="pd__pix" data-f="pix_price" title="Dois cliques para definir o preço no Pix">ou <b>${fmtBRL(d.attrs?.pix_price > 0 ? d.attrs.pix_price : d.price * (1 - pixPct))}</b> no Pix${d.attrs?.pix_price > 0 ? "" : ` <small class="pv-ghost">(${Math.round(pixPct * 100)}% padrão)</small>`}</span>
          </div>
          <div class="pd__buy"><div class="qty qty--big"><button>−</button><em>1</em><button>+</button></div><button class="btn btn--dark pd__add">Adicionar à sacola</button></div>
          <button class="btn btn--wa btn--block">Comprar agora</button>
          <ul class="pd__perks"><li><img src="assets/img/info-entrega.svg" alt="" width="30" height="30" /><div><b>Envio para todo o Brasil</b><span>Frete calculado pelo CEP</span></div></li><li><img src="assets/img/info-trocas.svg" alt="" width="30" height="30" /><div><b>7 dias para desistir</b><span>Troca fácil</span></div></li></ul>
          <div class="pd__tabs">
            <details open><summary>Descrição</summary><div class="pd__desc" data-f="description" data-rich>${d.description || "<p>+ descrição</p>"}</div></details>
            <details open><summary>Especificações</summary><dl class="specs">${d.specs.map((s, i) => `<dt data-spec="${i}.k">${esc(s.k)}</dt><dd data-spec="${i}.v">${esc(s.v)}<button class="pv-x" data-rmspec="${i}">×</button></dd>`).join("")}<dt class="pv-ghost" data-addspec>+ adicionar linha</dt><dd></dd></dl></details>
          </div>
        </div>
      </div></section></main>`;
  }
  let frame = null;
  function mountPreview(host) {
    host.innerHTML = `<div class="pv"><div class="pv__hint">${ic("pen")} Dê <b>dois cliques</b> em qualquer texto, preço ou foto para editar.</div><iframe class="pv__frame" title="Prévia do produto"></iframe></div>`;
    frame = $("iframe", host);
    const css = `<base href="/"><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="pages.css"><link rel="stylesheet" href="store.css">
      <style>body{padding-bottom:40px} [data-f],[data-spec]{cursor:pointer;outline:1px dashed transparent;outline-offset:3px;transition:outline-color .15s}
      [data-f]:hover,[data-spec]:hover{outline-color:#67cd36} [contenteditable=true]{outline:2px solid #67cd36!important;background:rgba(205,254,109,.18);cursor:text}
      .pv-ghost{opacity:.45;font-style:italic} .pv-noimg{display:grid;place-items:center;height:100%;color:#888;font:600 16px Montserrat}
      .pv-thumbs{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap} .pv-thumb{position:relative;width:74px;height:74px;border-radius:12px;border:1px solid #e8ebe5;background:#fff;overflow:hidden;cursor:pointer}
      .pv-thumb img{width:100%;height:100%;object-fit:contain} .pv-thumb.is-main{border:2px solid #67cd36} .pv-thumb button{position:absolute;right:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;border:1px solid #ddd;font-size:13px;line-height:1}
      .pv-add{display:grid;place-items:center;font-size:28px;color:#428720} .pv-x{margin-left:8px;color:#c00;font-size:14px} .pd__gallery{position:static}
      .pd{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:32px!important} .pd__main{aspect-ratio:1!important;max-height:480px;margin-inline:auto}
      .pv-thumbs:before{content:attr(data-count);flex-basis:100%;font:600 13px Montserrat;color:#5e6472}</style>`;
    frame.srcdoc = `<!doctype html><html class="js"><head><meta charset="utf-8">${css}</head><body data-page="produto">${previewBody()}</body></html>`;
    frame.onload = () => { wireFrame(); fitFrame(); };
  }
  const fitFrame = () => { if (frame?.contentDocument) frame.style.height = Math.max(700, frame.contentDocument.documentElement.scrollHeight) + "px"; };
  function refresh() {
    if (!frame?.contentDocument?.body) return;
    frame.contentDocument.body.innerHTML = previewBody();
    $("#peName").textContent = draft.name;
    setTimeout(fitFrame, 50);
  }
  function wireFrame() {
    const doc = frame.contentDocument;
    doc.addEventListener("click", (e) => {
      if (e.target.closest("a,button") && !e.target.closest("[data-addimg],[data-rmimg],[data-rmspec]")) e.preventDefault();
      const rm = e.target.closest("[data-rmimg]");
      if (rm) { draft.images.splice(+rm.dataset.rmimg, 1); setDirty(); refresh(); syncForm(); return; }
      const th = e.target.closest("[data-thumb]");
      if (th && +th.dataset.thumb > 0) { const [x] = draft.images.splice(+th.dataset.thumb, 1); draft.images.unshift(x); setDirty(); refresh(); syncForm(); return; }
      if (e.target.closest("[data-addimg]")) return addImages();
      const rs = e.target.closest("[data-rmspec]");
      if (rs) { draft.specs.splice(+rs.dataset.rmspec, 1); setDirty(); refresh(); syncForm(); return; }
      if (e.target.closest("[data-addspec]")) { draft.specs.push({ k: "Item", v: "Valor" }); setDirty(); refresh(); syncForm(); }
    });
    doc.addEventListener("dblclick", async (e) => {
      const f = e.target.closest("[data-f], [data-spec]");
      if (!f) return;
      e.preventDefault();
      const key = f.dataset.f;
      if (key === "image") return addImages(true);
      if (key === "cat") {
        const c = await askSelect("Categoria", CATS, draft.cat);
        if (c) { draft.cat = c; setDirty(); refresh(); syncForm(); }
        return;
      }
      f.contentEditable = "true"; f.focus();
      if (key !== "description") { const r = doc.createRange(); r.selectNodeContents(f); const s = doc.getSelection(); s.removeAllRanges(); s.addRange(r); }
      f.addEventListener("blur", () => {
        f.removeAttribute("contenteditable");
        const txt = f.textContent.trim();
        if (f.dataset.spec) { const [i, k] = f.dataset.spec.split("."); draft.specs[+i][k] = txt.replace(/×$/, "").trim(); }
        else if (key === "price") { const n = parseMoney(txt); if (n !== null) draft.price = n; }
        else if (key === "old_price") { const n = parseMoney(txt); draft.old_price = n && n > 0 ? n : null; }
        else if (key === "pix_price") { const n = parseMoney(txt.replace(/\(.*\)/, "")); setPix(n); }
        else if (key === "description") draft.description = sanitize(f.innerHTML);
        else if (key === "tag") draft.tag = /^\+ selo$/.test(txt) ? "" : txt;
        else if (key === "brand") draft.brand = /^\+ marca$/.test(txt) ? "" : txt;
        else draft[key] = txt;
        setDirty(); refresh(); syncForm();
      }, { once: true });
    });
    doc.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && e.target.isContentEditable && e.target.dataset.f !== "description") { e.preventDefault(); e.target.blur(); } });
  }
  async function addImages(replaceMain) {
    const urls = await pickImage({ folder: "produtos", multiple: !replaceMain, size: "produto" });
    if (!urls) return;
    if (replaceMain) { if (draft.images.length) draft.images[0] = urls; else draft.images.push(urls); }
    else draft.images.push(...urls);
    setDirty(); refresh(); syncForm();
  }

  // variações: só linhas com nome; preço/estoque vazios = null (usa o do produto / sem controle)
  const cleanVariants = (v) => {
    const num = (x) => (x === "" || x === null || x === undefined || Number.isNaN(Number(x)) ? null : Number(x));
    const old = Object.fromEntries((orig?.variants?.items || []).filter((x) => x.sid).map((x) => [x.name, x.sid]));
    const items = (v?.items || []).map((x) => { const name = String(x.name || "").trim(); const sid = x.sid || old[name]; return { name, price: num(x.price), stock: num(x.stock), ...(sid ? { sid: String(sid) } : {}) }; }).filter((x) => x.name);
    const seen = new Set();
    for (const x of items) { if (seen.has(x.name)) throw new Error(`A opção "${x.name}" está repetida nas variações.`); seen.add(x.name); }
    return items.length ? { label: (v.label || "").trim() || "Variação", items } : null;
  };
  // editor de variações (usado no formulário completo e no modal do modo rápido)
  const VAR_PRESETS = ["Peso e Balance", "Tamanho", "Cor", "Tratamento"];
  const varsUI = (v) => `
    <div class="fgrid"><label class="span2"><span class="label">Tipo de variação (o que o cliente escolhe)</span><input class="input" name="variants_label" value="${esc(v?.label || "")}" placeholder="Peso e Balance, Tamanho, Cor…" /></label></div>
    <div class="chips" style="margin:-2px 0 12px">${VAR_PRESETS.map((p) => `<button type="button" class="btn btn--sm" data-vpreset="${esc(p)}">${esc(p)}</button>`).join("")}</div>
    <span class="label">Opções disponíveis</span>
    ${listField("variants_items", v?.items || [], [{ k: "name", label: "Opção (ex.: 318 - 25.2)" }, { k: "price", label: "Preço (vazio = o do produto)", type: "number" }, { k: "stock", label: "Estoque (vazio = sem controle · 0 = esgotada)", type: "number" }], { addLabel: "+ Adicionar opção" })}
    <details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Colar várias opções de uma vez</summary>
      <p class="hint">Uma opção por linha. Se quiser, coloque preço e estoque depois de ponto e vírgula:<br><code>318 - 25.2</code> &nbsp;ou&nbsp; <code>318 - 25.2; 2699.99; 1</code></p>
      <textarea class="input" data-vbulktext rows="5" placeholder="316 - 25.3&#10;317 - 24.3&#10;318 - 25.2"></textarea>
      <button type="button" class="btn btn--sm" data-vbulk style="margin-top:8px">${ic("plus")} Adicionar estas opções</button>
    </details>`;
  // presets e "colar várias": preenche o próprio editor (o salvar lê os campos)
  function wireVars(root) {
    root.addEventListener("click", (e) => {
      const p = e.target.closest("[data-vpreset]");
      if (p) { const i = $('[name="variants_label"]', root); i.value = p.dataset.vpreset; i.dispatchEvent(new Event("input", { bubbles: true })); return; }
      if (!e.target.closest("[data-vbulk]")) return;
      const ta = $("[data-vbulktext]", root), lf = $('[data-lfield="variants_items"]', root);
      const have = new Set($$('[name="_name"]', lf).map((x) => x.value.trim()));
      const toNum = (s) => { s = (s || "").trim().replace(/\s/g, ""); if (!s) return ""; if (s.includes(",") && !s.includes(".")) s = s.replace(",", "."); else s = s.replace(/,/g, ""); return Number.isNaN(Number(s)) ? "" : String(Number(s)); };
      let n = 0;
      ta.value.split(/\r?\n/).forEach((line) => {
        const [name, price, stock] = line.split(/;|\t/).map((x) => x.trim());
        if (!name || have.has(name)) return;
        have.add(name);
        $("[data-ladd]", lf).click();
        const r = $$(":scope > .lfield__rows > .lrow", lf).pop();
        $('[name="_name"]', r).value = name;
        $('[name="_price"]', r).value = toNum(price);
        $('[name="_stock"]', r).value = toNum(stock);
        n++;
      });
      ta.value = "";
      toast(n ? `${n} opção(ões) adicionada(s)` : "Nenhuma opção nova (linhas vazias ou repetidas)");
    });
  }
  /* ---------- formulário (Layout V2) ---------- */
  const attrsUI = () => Object.entries(ATTRS).map(([k, a]) => `
    <div class="attr"><span class="label">${a.label}</span><div class="chips">${Object.entries(a.opts).map(([val, l]) => `<label class="chipcheck"><input type="${a.multi ? "checkbox" : "radio"}" name="attr_${k}" value="${val}" data-multi="${a.multi ? 1 : ""}" ${[].concat(draft.attrs?.[k] ?? []).includes(val) ? "checked" : ""} /><span>${l}</span></label>`).join("")}${a.multi ? "" : `<label class="chipcheck"><input type="radio" name="attr_${k}" value="" ${!draft.attrs?.[k] ? "checked" : ""} /><span>Nenhum</span></label>`}</div></div>`).join("");
  const formHTML = () => `<form class="form pform" id="peForm">
      <section class="card"><h3>Informações</h3><div class="fgrid">
        <label class="span2"><span class="label">Nome</span><input class="input" name="name" value="${esc(draft.name)}" /></label>
        <label><span class="label">Marca</span><input class="input" name="brand" value="${esc(draft.brand)}" list="brands" /></label>
        <label><span class="label">Categoria</span><select class="input" name="cat">${Object.entries(CATS).map(([k, l]) => `<option value="${k}" ${draft.cat === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label><span class="label">Preço (R$)</span><input class="input" type="number" step="0.01" name="price" value="${draft.price}" /></label>
        <label><span class="label">Preço antigo (oferta)</span><input class="input" type="number" step="0.01" name="old_price" value="${draft.old_price ?? ""}" /></label>
        <label><span class="label">Preço no Pix (vazio = ${Math.round(pixPct * 100)}% de desconto padrão)</span><input class="input" type="number" step="0.01" name="pix_price" value="${draft.attrs?.pix_price ?? ""}" placeholder="ex.: 2499.90" /></label>
        <label><span class="label">Selo</span><input class="input" name="tag" value="${esc(draft.tag)}" placeholder="Pré-venda, Lançamento…" /></label>
        <label><span class="label">Estoque (vazio = sem controle)</span><input class="input" type="number" name="stock" value="${draft.stock ?? ""}" /></label>
      </div><datalist id="brands">${[...new Set(PRODUCTS.map((x) => x.brand).filter(Boolean))].map((b) => `<option value="${esc(b)}">`).join("")}</datalist></section>
      <section class="card"><h3>Fotos</h3>${sizeChip("produto")}<p class="hint">A primeira é a capa. Clique em uma foto na prévia para torná-la capa.</p>
        <div class="gallery">${draft.images.map((src, i) => `<div class="gal__item" data-i="${i}"><img src="${esc(absImg(src))}" alt="" /><div><button type="button" data-gl>${ic("left")}</button><button type="button" data-gr>${ic("right")}</button><button type="button" data-gx>${ic("x")}</button></div></div>`).join("")}</div>
        <button type="button" class="btn" data-gadd>${ic("plus")} Adicionar fotos</button></section>
      <section class="card"><h3>Variações</h3><p class="hint">Ex.: o peso e o balance de cada raquete, ou os tamanhos de uma roupa. Com variações, o cliente precisa escolher uma antes de comprar. Deixe sem nenhuma opção se o produto não tiver.</p>
        ${varsUI(draft.variants)}</section>
      <section class="card"><h3>Descrição</h3>${rte("description", draft.description || "")}</section>
      <section class="card"><h3>Ficha técnica</h3>${listField("specs", draft.specs, [{ k: "k", label: "Item (ex.: Peso)" }, { k: "v", label: "Valor (ex.: 340 g)" }], { addLabel: "+ Linha" })}</section>
      <section class="card"><h3>Características (filtros e "Encontre sua raquete")</h3>${attrsUI()}</section>
      <section class="card"><h3>Visibilidade</h3><div class="fgrid">
        <label class="check"><input type="checkbox" name="active" ${draft.active ? "checked" : ""} /> Visível na loja</label>
        <label class="check"><input type="checkbox" name="featured" ${draft.featured ? "checked" : ""} /> Destaque (primeiro da lista)</label>
        <label><span class="label">Relevância</span><input class="input" type="number" name="relevance" value="${draft.relevance}" /></label>
        <label class="span2"><span class="label">Endereço do produto (aparece no link)</span><div class="slugrow"><span class="slugrow__pre">beachpoint.com.br/produto.html?p=</span><input class="input" name="slug" value="${esc(draft.slug)}" placeholder="gerado pelo nome" />${orig ? `<button type="button" class="btn btn--sm" data-slugname title="Gerar o endereço a partir do nome do produto">Usar o nome</button><button type="button" class="btn btn--sm" data-copylink>${ic("copy")} Copiar link</button>` : ""}</div><small class="hint">Só letras, números e hífen. Se mudar, os links antigos continuam funcionando (vão para o novo endereço). Ao mandar o link no WhatsApp aparece a foto, o nome e o preço.</small></label>
      </div></section>
      <section class="card"><h3>Frete e integração</h3><div class="fgrid">
        <label><span class="label">Peso (kg)</span><input class="input" type="number" step="0.01" name="weight_kg" value="${draft.weight_kg}" /></label>
        <label><span class="label">Altura (cm)</span><input class="input" type="number" name="dim_h" value="${draft.dims.h}" /></label>
        <label><span class="label">Largura (cm)</span><input class="input" type="number" name="dim_w" value="${draft.dims.w}" /></label>
        <label><span class="label">Comprimento (cm)</span><input class="input" type="number" name="dim_l" value="${draft.dims.l}" /></label>
        <label class="span2"><span class="label">Link externo (opcional)</span><input class="input" name="external_url" value="${esc(draft.external_url)}" /></label>
        <label><span class="label">ID no Bling</span><input class="input" name="bling_id" value="${esc(draft.bling_id)}" /></label>
        <label><span class="label">ID na Shopify (catálogo do Meta)</span><input class="input" name="shopify_id" value="${esc(draft.shopify_id || "")}" /></label>
      </div></section>
    </form>`;
  function readIntoDraft() {
    const f = $("#peForm"); if (!f) return;
    const d = readForm(f);
    Object.assign(draft, {
      name: d.name, brand: d.brand, cat: d.cat, price: d.price || 0, old_price: d.old_price || null, tag: d.tag, stock: d.stock,
      description: d.description, specs: (d.specs || []).filter((s) => s.k), active: d.active, featured: d.featured, relevance: d.relevance || 0,
      slug: d.slug, weight_kg: d.weight_kg || 0.5, dims: { h: d.dim_h || 10, w: d.dim_w || 30, l: d.dim_l || 60 }, external_url: d.external_url, bling_id: d.bling_id, shopify_id: d.shopify_id
    });
    setPix(Number(d.pix_price) || 0);
    draft.images = $$(".gallery .gal__item", f).map((x) => draft.images[+x.dataset.i]).filter(Boolean);
    draft.variants = { label: (d.variants_label || "").trim(), items: d.variants_items || [] };
    const attrs = draft.attrs?.pix_price > 0 ? { pix_price: draft.attrs.pix_price } : {};
    Object.entries(ATTRS).forEach(([k, a]) => { const val = d["attr_" + k]; if (a.multi ? val?.length : val) attrs[k] = val; });
    draft.attrs = attrs;
  }
  let syncing = false;
  function syncForm() { if (layout !== "v2" || syncing) return; const host = $("#peFormHost"); if (host) { host.innerHTML = formHTML(); wireForm(); } }
  function wireForm() {
    const f = $("#peForm");
    const onEdit = debounce(() => { syncing = true; readIntoDraft(); setDirty(); refresh(); syncing = false; }, 250);
    f.addEventListener("input", onEdit); f.addEventListener("change", onEdit);
    wireVars(f);
    f.addEventListener("click", async (e) => {
      if (e.target.closest("[data-slugname]")) { f.slug.value = slugify(f.name.value); f.slug.dispatchEvent(new Event("input", { bubbles: true })); return; }
      if (e.target.closest("[data-copylink]")) return copyProductLink(f.slug.value);
      if (e.target.closest("[data-gadd]")) return addImages();
      const it = e.target.closest(".gal__item"); if (!it) return;
      const i = +it.dataset.i;
      if (e.target.closest("[data-gx]")) draft.images.splice(i, 1);
      if (e.target.closest("[data-gl]") && i > 0) [draft.images[i - 1], draft.images[i]] = [draft.images[i], draft.images[i - 1]];
      if (e.target.closest("[data-gr]") && i < draft.images.length - 1) [draft.images[i + 1], draft.images[i]] = [draft.images[i], draft.images[i + 1]];
      setDirty(); refresh(); syncForm();
    });
    // os botões do editor de texto/listas também mudam o conteúdo
    f.addEventListener("click", (e) => { if (e.target.closest(".rte-bar, [data-ladd], [data-ldel], [data-lup], [data-ldown], [data-vbulk], [data-vpreset]")) setTimeout(onEdit, 30); });
  }

  function copyProductLink(cur) {
    if (!orig) return toast("Salve o produto primeiro.", "err");
    if (slugify(cur || "") !== orig.slug) return toast("Você mudou o endereço: salve o produto antes de copiar o link novo.", "warn");
    const u = `${location.origin}/produto.html?p=${encodeURIComponent(orig.slug)}`;
    navigator.clipboard.writeText(u).then(() => toast("Link copiado: " + u), () => askText("Copie o link", "Link do produto", u));
  }

  /* ---------- layouts ---------- */
  function render() {
    const body = $("#peBody");
    if (layout === "v2") {
      body.className = "pe__v2";
      body.innerHTML = `<div class="pe__form" id="peFormHost">${formHTML()}</div><div class="pe__preview" id="pePrev"></div>`;
      wireForm();
      mountPreview($("#pePrev"));
    } else {
      body.className = "pe__v1";
      body.innerHTML = `
        <div class="pe__quick">
          <label class="switch-l"><label class="switch"><input type="checkbox" data-q="active" ${draft.active ? "checked" : ""} /><span></span></label> Visível na loja</label>
          <label class="switch-l"><label class="switch"><input type="checkbox" data-q="featured" ${draft.featured ? "checked" : ""} /><span></span></label> Destaque</label>
          <label class="qfield">Estoque <input class="input" type="number" data-q="stock" value="${draft.stock ?? ""}" placeholder="sem controle" /></label>
          <label class="qfield">Relevância <input class="input" type="number" data-q="relevance" value="${draft.relevance}" /></label>
          <label class="qfield" title="Deixe vazio para usar o desconto padrão do Pix">Preço no Pix <input class="input" type="number" step="0.01" data-q="pix_price" value="${draft.attrs?.pix_price ?? ""}" placeholder="${Math.round(pixPct * 100)}% padrão" /></label>
          <button class="btn btn--sm" data-qmodal="vars">${ic("tag")} Variações${draft.variants?.items?.length ? ` (${draft.variants.items.length})` : ""}</button>
          <button class="btn btn--sm" data-qmodal="attrs">${ic("tag")} Características</button>
          <button class="btn btn--sm" data-qmodal="ship">${ic("truck")} Frete e integração</button>
          <button class="btn btn--sm" data-qmodal="link">${ic("link")} Endereço e link</button>
        </div>
        <div id="pePrev"></div>`;
      mountPreview($("#pePrev"));
      $(".pe__quick").addEventListener("change", (e) => {
        const k = e.target.dataset.q; if (!k) return;
        if (k === "pix_price") { setPix(Number(e.target.value) || 0); setDirty(); refresh(); return; }
        draft[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value === "" ? (k === "stock" ? null : 0) : Number(e.target.value);
        setDirty();
      });
      $(".pe__quick").addEventListener("click", (e) => {
        const q = e.target.closest("[data-qmodal]"); if (!q) return;
        if (q.dataset.qmodal === "link") return modal({ title: "Endereço e link do produto",
          body: `<form class="form"><label><span class="label">Endereço (aparece no link)</span><div class="slugrow"><span class="slugrow__pre">beachpoint.com.br/produto.html?p=</span><input class="input" name="slug" value="${esc(draft.slug || "")}" placeholder="gerado pelo nome" /></div></label>
            <p class="hint">Só letras, números e hífen. Se mudar, os links antigos continuam funcionando (vão para o novo endereço). Ao mandar o link no WhatsApp aparece a foto, o nome e o preço.</p>
            <div class="btnrow"><button type="button" class="btn btn--sm" data-slugname>Usar o nome do produto</button>${orig ? `<button type="button" class="btn btn--sm" data-copylink>${ic("copy")} Copiar link</button>` : ""}</div></form>`,
          onOpen: (m) => {
            $("[data-slugname]", m).onclick = () => { $('[name="slug"]', m).value = slugify(draft.name || ""); };
            $("[data-copylink]", m)?.addEventListener("click", () => copyProductLink($('[name="slug"]', m).value));
          },
          actions: [{ label: "Cancelar" }, { label: "Aplicar", onClick: (m) => { const v = slugify($('[name="slug"]', m).value); if (!v) throw new Error("Informe o endereço."); if (v !== draft.slug) { draft.slug = v; setDirty(); toast("Clique em Salvar para trocar o endereço.", "warn"); } } }] });
        if (q.dataset.qmodal === "vars") return modal({ title: "Variações", wide: true, body: `<form class="form"><p class="hint">Ex.: o peso e o balance de cada raquete, ou os tamanhos de uma roupa. Com variações, o cliente precisa escolher uma antes de comprar. Remova todas as opções se o produto não tiver.</p>${varsUI(draft.variants)}</form>`, onOpen: (m) => wireVars(m), actions: [{ label: "Cancelar" }, { label: "Aplicar", onClick: (m) => { const d = readForm(m); const v = { label: (d.variants_label || "").trim(), items: d.variants_items || [] }; cleanVariants(v); draft.variants = v; setDirty(); q.innerHTML = `${ic("tag")} Variações${v.items.filter((x) => String(x.name || "").trim()).length ? ` (${v.items.filter((x) => String(x.name || "").trim()).length})` : ""}`; refresh?.(); } }] });
        if (q.dataset.qmodal === "attrs") modal({ title: "Características", body: `<form class="form">${attrsUI()}</form>`, actions: [{ label: "Cancelar" }, { label: "Aplicar", onClick: (m) => { const d = readForm(m); const attrs = draft.attrs?.pix_price > 0 ? { pix_price: draft.attrs.pix_price } : {}; Object.entries(ATTRS).forEach(([k, a]) => { const val = d["attr_" + k]; if (a.multi ? val?.length : val) attrs[k] = val; }); draft.attrs = attrs; setDirty(); } }] });
        else modal({ title: "Frete e integração", body: `<form class="form fgrid"><label><span class="label">Peso (kg)</span><input class="input" type="number" step="0.01" name="weight_kg" value="${draft.weight_kg}" /></label><label><span class="label">Altura (cm)</span><input class="input" type="number" name="h" value="${draft.dims.h}" /></label><label><span class="label">Largura (cm)</span><input class="input" type="number" name="w" value="${draft.dims.w}" /></label><label><span class="label">Comprimento (cm)</span><input class="input" type="number" name="l" value="${draft.dims.l}" /></label><label class="span2"><span class="label">Link externo</span><input class="input" name="external_url" value="${esc(draft.external_url)}" /></label><label><span class="label">ID no Bling</span><input class="input" name="bling_id" value="${esc(draft.bling_id)}" /></label></form>`, actions: [{ label: "Cancelar" }, { label: "Aplicar", onClick: (m) => { const d = readForm(m); Object.assign(draft, { weight_kg: d.weight_kg || 0.5, dims: { h: d.h || 10, w: d.w || 30, l: d.l || 60 }, external_url: d.external_url, bling_id: d.bling_id }); setDirty(); } }] });
      });
    }
  }
  $("#peLayout").onclick = (e) => { const b = e.target.closest("[data-l]"); if (!b) return; if (layout === "v2") readIntoDraft(); layout = b.dataset.l; localStorage.setItem("bp_pe_layout", layout); $$("#peLayout button").forEach((x) => x.classList.toggle("is-on", x === b)); render(); };
  render();

  /* ---------- salvar ---------- */
  $("#peSave").onclick = () => guard(async () => {
    if (layout === "v2") readIntoDraft();
    if (!draft.name?.trim()) throw new Error("Dê um nome ao produto.");
    if (draft.old_price && draft.old_price <= draft.price) throw new Error("O preço antigo precisa ser maior que o preço atual.");
    if (draft.attrs?.pix_price && draft.attrs.pix_price >= draft.price) throw new Error("O preço no Pix precisa ser menor que o preço normal (ou deixe vazio para usar o desconto padrão).");
    const row = {
      name: draft.name.trim(), brand: (draft.brand || "").trim(), cat: draft.cat, tag: draft.tag || null, price: draft.price || 0, old_price: draft.old_price || null,
      stock: draft.stock === "" ? null : draft.stock, relevance: draft.relevance || 0, active: !!draft.active, featured: !!draft.featured, description: draft.description || null,
      specs: (draft.specs || []).filter((s) => s.k), attrs: { ...(draft.attrs || {}), ...(orig?.attrs?.old_slugs ? { old_slugs: orig.attrs.old_slugs } : {}) }, images: draft.images, weight_kg: draft.weight_kg || 0.5, dims: draft.dims,
      external_url: draft.external_url || null, bling_id: draft.bling_id || null, shopify_id: (draft.shopify_id || "").trim() || null, variants: cleanVariants(draft.variants)
    };
    if (orig) {
      must(await sb.from("products").update(row).eq("id", orig.id));
      const want = slugify(draft.slug || "");
      if (want && want !== orig.slug) {
        const r = await api("product_rename", { from: orig.slug, to: want });
        content.cache = {};
        await loadProducts(true);
        setDirty(false);
        location.hash = `produtos/editar/${encodeURIComponent(r.slug)}`;
        return;
      }
    } else {
      row.slug = slugify(draft.slug || draft.name); if (prodBySlug(row.slug)) row.slug += "-" + uid().slice(0, 4);
      row.sort = Math.max(0, ...PRODUCTS.map((x) => x.sort)) + 1;
      must(await sb.from("products").insert(row));
      await loadProducts(true);
      setDirty(false);
      location.hash = `produtos/editar/${encodeURIComponent(row.slug)}`;
      return;
    }
    await loadProducts(true);
    setDirty(false);
  }, "Produto salvo. Já está na loja.");
  addEventListener("beforeunload", (e) => { if (dirty && location.hash.startsWith("#produtos/")) e.preventDefault(); });
}
const askSelect = (title, options, value) => new Promise((res) => {
  modal({ title, body: `<label class="form"><select class="input" data-sel>${Object.entries(options).map(([k, l]) => `<option value="${k}" ${k === value ? "selected" : ""}>${l}</option>`).join("")}</select></label>`,
    actions: [{ label: "Cancelar", onClick: () => res(null) }, { label: "OK", onClick: (m) => res($("[data-sel]", m).value) }] });
});
