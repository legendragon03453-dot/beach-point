/* =========================================================
   BEACH POINT · PAINEL - páginas do site (editor visual)
   Pastas das páginas e seções à esquerda, prévia real no meio
   (dois cliques edita) e ferramentas da seleção à direita.
   ========================================================= */
const SITE_PAGES = [
  { id: "home", label: "Página inicial", url: "/", sections: [
    ["faixa", "Faixa de aviso"], ["hero", "Banner principal"], ["categorias", "Categorias"], ["kit1", "Vitrine 1"], ["info", "Benefícios"],
    ["ofertas", "Ofertas"], ["colecoes", "Coleções"], ["equip", "Equipamentos"], ["kit2", "Vitrine 2"], ["marcas", "Marcas"],
    ["depoimentos", "Depoimentos"], ["influenciadores", "Influenciadores"], ["faq", "Perguntas frequentes"], ["rodape", "Rodapé"]] },
  { id: "blog", label: "Blog", url: "/blog.html", sections: [["faixa", "Faixa de aviso"], ["rodape", "Rodapé"]] },
  { id: "loja", label: "Loja", children: [["Produtos", "/produtos.html"], ["Encontre sua raquete", "/raquete-ideal.html"], ["Checkout", "/checkout.html"]] },
  { id: "inst", label: "Institucional", children: [["Sobre nós", "/sobre.html"], ["Contato", "/contato.html"], ["Termos de uso", "/termos.html"], ["Privacidade", "/privacidade.html"], ["Trocas", "/trocas.html"], ["Frete e entregas", "/entrega.html"]] }
];
const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) { const ks = p.split("."); let cur = o; ks.slice(0, -1).forEach((k, i) => { if (cur[k] == null || typeof cur[k] !== "object") cur[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; cur = cur[k]; }); cur[ks.at(-1)] = v; }

/* formulário de cada seção (o que não dá para editar clicando no texto) */
async function sectionForm(sec) {
  const [hero, ann, home, cats, faq, footer, banners] = await Promise.all([content.get("hero"), content.get("announcement"), content.get("home"), content.get("categories"), content.get("faq", []), content.get("footer"), content.get("banners")]);
  const heroSlides = Array.isArray(hero.slides) ? hero.slides : [...(hero.banner ? [{ image: hero.banner, mobile: hero.bannerMobile, link: hero.bannerLink, alt: hero.bannerAlt }] : []), ...(banners.items || [])];
  const F = {
    faixa: { key: "announcement", html: `<label class="check"><input type="checkbox" name="active" ${ann.active ? "checked" : ""} /> Mostrar a faixa</label><label><span class="label">Texto</span><input class="input" name="text" value="${esc(ann.text)}" /></label><label><span class="label">Link</span><input class="input" name="link" value="${esc(ann.link)}" /></label><label><span class="label">Cor de fundo</span><input class="input" type="color" name="bg" value="${esc(ann.bg || "#66cc33")}" /></label>`, save: (d) => content.set("announcement", { ...ann, ...d }) },
    hero: { html: `
      <div class="modepick" role="radiogroup" aria-label="Tipo do banner principal">
        <label><input type="radio" name="mode" value="image" ${hero.mode === "image" ? "checked" : ""} /><span><b>Só imagem</b><small>Sua arte inteira, sem textos nem botão por cima. Clicou, abre o produto ou coleção.</small></span></label>
        <label><input type="radio" name="mode" value="text" ${hero.mode !== "image" ? "checked" : ""} /><span><b>Texto + foto</b><small>Título, texto e botão escritos pelo site, com uma foto recortada ao lado.</small></span></label>
      </div>
      <div data-modepane="image" ${hero.mode === "image" ? "" : "hidden"}>
        <div class="tipbox">${ic("image")}<div><b>Banner só com imagem</b><p>Envie a arte pronta (com o texto que quiser já dentro da imagem). O site mostra a imagem inteira, sem nada por cima, e ela vira um link.</p><p><b>1 banner</b> fica fixo. <b>2 ou mais</b> viram slides que passam sozinhos.</p></div></div>
      </div>
      <div data-modepane="text" ${hero.mode === "image" ? "hidden" : ""}>
        <label><span class="label">Frase pequena</span><input class="input" name="kicker" value="${esc(hero.kicker)}" /></label><label><span class="label">Título (linha 1)</span><input class="input" name="title1" value="${esc(hero.title1)}" /></label><label><span class="label">Título (linha 2, em verde)</span><input class="input" name="title2" value="${esc(hero.title2)}" /></label><label><span class="label">Texto</span><textarea class="input" name="text" rows="4">${esc(hero.text)}</textarea></label><label><span class="label">Texto do botão</span><input class="input" name="button" value="${esc(hero.button)}" /></label>${linkField("link", hero.link, "Link do botão")}<label><span class="label">Palavra animada ao fundo</span><input class="input" name="word" value="${esc(hero.word || "Beach")}" /></label><p class="warnbox">⚠️ A foto abaixo aparece <b>ao lado do texto</b>, recortada (PNG sem fundo). Tem uma <b>arte pronta de banner</b>? Escolha <b>Só imagem</b> lá em cima.</p>${imageField("image", hero.image, "Foto recortada (PNG com fundo transparente)", "site", "heroFoto")}
      </div>
      <div class="slidesbox">
        <h4 class="slidesbox__title" data-slides-title>${hero.mode === "image" ? "Seus banners" : "Banners extras (opcional)"}</h4>
        <p class="hint" data-slides-hint>${hero.mode === "image" ? "" : "Passam em slides depois do banner com texto. Deixe vazio para ter só o banner com texto."}</p>
        <div class="tipbox tipbox--sm">${ic("ruler")}<div><p>Em cada banner você pode colocar a imagem de <b>computador</b>, a de <b>celular</b> ou as duas:</p><p>• Só computador: no celular aparece essa mesma arte, inteira.<br>• Só celular: o banner aparece <b>apenas no celular</b>.<br>• As duas: cada aparelho mostra a sua.</p></div></div>
        ${listField("slides", heroSlides, [{ k: "image", label: "Imagem para computador", type: "image", size: "banner" }, { k: "mobile", label: "Imagem para celular", type: "image", size: "bannerMob" }, { k: "link", label: "Ao clicar, leva para", type: "link" }, { k: "alt", label: "Descrição da imagem (Google e acessibilidade)", wide: true }, { k: "hidden", label: "Pausar este banner (não aparece no site)", type: "check" }], { addLabel: "+ Adicionar banner", folder: "banners" })}
        <label><span class="label">Tempo de cada slide (segundos)</span><input class="input" type="number" min="3" max="20" name="interval" value="${esc(hero.interval || banners.interval || 6)}" /></label>
      </div>`, save: (d) => {
        const slides = (d.slides || []).filter((x) => x.image || x.mobile);
        if (d.mode === "image" && !slides.length) throw new Error("Adicione pelo menos um banner com imagem (de computador ou de celular), ou escolha “Texto + foto”.");
        const { banner, bannerMobile, bannerLink, bannerAlt, ...rest } = hero; // formato antigo (1 banner só) vira a lista
        return content.set("hero", { ...rest, ...d, slides, interval: Math.min(20, Math.max(3, Number(d.interval) || 6)) });
      } },
    banners: { html: `<div class="tipbox">${ic("image")}<div><b>Como funciona</b><p>Cada banner vira um slide no topo da página inicial, passando sozinho a cada poucos segundos. <b>Prefira enviar a imagem do computador</b> (botão “Enviar imagem” → “Enviar do computador”, ou arraste a foto em cima do quadro). Também dá para colar o link de uma imagem.</p><p><b>Tamanho ideal:</b> computador 1840 × 964 px (deitado) · celular 1080 × 1920 px (formato Stories, em pé). A imagem de celular é opcional, mas recomendada: sem ela, a do computador aparece cortada nas laterais.</p></div></div>
      <label class="check"><input type="checkbox" name="keepMain" ${banners.keepMain !== false ? "checked" : ""} /> Manter o banner principal como primeiro slide</label>
      <label><span class="label">Tempo de cada slide (segundos)</span><input class="input" type="number" min="3" max="20" name="interval" value="${esc(banners.interval || 6)}" /></label>
      ${listField("items", banners.items || [], [{ k: "image", label: "Imagem para computador", type: "image", size: "banner" }, { k: "mobile", label: "Imagem para celular (opcional)", type: "image", size: "bannerMob" }, { k: "link", label: "Ao clicar, leva para", type: "link" }, { k: "alt", label: "Descrição da imagem (acessibilidade e Google)", wide: true }, { k: "hidden", label: "Pausar este banner (não aparece no site)", type: "check" }], { label: "Banners", addLabel: "+ Adicionar banner", folder: "banners" })}`,
      save: (d) => content.set("banners", { keepMain: d.keepMain, interval: Math.min(20, Math.max(3, Number(d.interval) || 6)), items: d.items.filter((x) => x.image) }) },
    categorias: { html: Object.entries(cats).map(([k, c]) => `<div class="catrow catrow--stack"><b>${esc(c.label)}</b>${productsField(`cat_${k}`, c.items || [], "")}</div>`).join(""), save: (d) => content.set("categories", Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, { ...c, items: d[`cat_${k}`] }]))) },
    kit1: { html: `<label><span class="label">Título</span><input class="input" name="title" value="${esc(home.kit1?.title)}" /></label>${productsField("items", home.kit1?.items || [], "Produtos")}`, save: (d) => content.set("home", { ...home, kit1: { title: d.title, items: d.items } }) },
    kit2: { html: `<label><span class="label">Título</span><input class="input" name="title" value="${esc(home.kit2?.title)}" /></label>${productsField("items", home.kit2?.items || [], "Produtos")}`, save: (d) => content.set("home", { ...home, kit2: { title: d.title, items: d.items } }) },
    info: { html: listField("info", home.info?.length ? home.info : [{ title: "Entrega para sua região", text: "Envio para todo o Brasil" }, { title: "Trocas e devoluções", text: "7 dias para desistir da compra" }, { title: "Seu kit para a areia", text: "Raquetes, bolas e acessórios" }, { title: "Precisa de ajuda?", text: "Fale com a Beach Point" }], [{ k: "title", label: "Título" }, { k: "text", label: "Texto" }]), save: (d) => content.set("home", { ...home, info: d.info.slice(0, 4) }) },
    ofertas: { html: `<label class="check"><input type="checkbox" name="active" ${home.offers?.active ? "checked" : ""} /> Mostrar a seção</label><label><span class="label">Título</span><input class="input" name="title" value="${esc(home.offers?.title)}" /></label>${productsField("items", home.offers?.items || [], "Produtos")}`, save: (d) => content.set("home", { ...home, offers: { active: d.active, title: d.title, items: d.items } }) },
    colecoes: { html: listField("collections", home.collections || [], [{ k: "title", label: "Título" }, { k: "link", label: "Ao clicar, leva para", type: "link" }, { k: "text", label: "Texto", type: "textarea" }, { k: "image", label: "Foto", type: "image", size: "colecao" }]), save: (d) => content.set("home", { ...home, collections: d.collections }) },
    equip: { html: `<label><span class="label">Título</span><input class="input" name="title" value="${esc(home.equip?.title)}" /></label><label><span class="label">Destaque do título</span><input class="input" name="accent" value="${esc(home.equip?.accent)}" /></label><label><span class="label">Texto</span><textarea class="input" name="text" rows="3">${esc(home.equip?.text)}</textarea></label>${listField("cards", home.equip?.cards || [], [{ k: "title", label: "Título" }, { k: "text", label: "Texto", type: "textarea" }, { k: "img", label: "Foto", type: "image", size: "equip" }, { k: "flip", label: "Espelhar foto", type: "check" }], { label: "Cards da coluna animada" })}`, save: (d) => content.set("home", { ...home, equip: { title: d.title, accent: d.accent, text: d.text, cards: d.cards.map((c) => ({ ...c, pos: "50% 30%" })) } }) },
    marcas: { html: listField("brands", home.brands || [], [{ k: "src", label: "Logo", type: "image", size: "marca" }, { k: "w", label: "Largura (px)", type: "number" }, { k: "h", label: "Altura (px)", type: "number" }]), save: (d) => content.set("home", { ...home, brands: d.brands }) },
    depoimentos: { html: listField("testimonials", home.testimonials || [], [{ k: "name", label: "Nome" }, { k: "meta", label: "Idade / cidade" }, { k: "text", label: "Depoimento", type: "textarea" }, { k: "img", label: "Foto grande", type: "image", size: "depo" }, { k: "avatar", label: "Foto pequena", type: "image", size: "avatar" }, { k: "dark", label: "Fundo escuro", type: "check" }]), save: (d) => content.set("home", { ...home, testimonials: d.testimonials }) },
    influenciadores: { html: listField("influencers", home.influencers || [], [{ k: "name", label: "Nome" }, { k: "href", label: "Ao clicar, leva para", type: "link" }, { k: "img", label: "Foto", type: "image", size: "influ" }]), save: (d) => content.set("home", { ...home, influencers: d.influencers }) },
    faq: { html: listField("faq", faq, [{ k: "q", label: "Pergunta", wide: true }, { k: "a", label: "Resposta", type: "textarea" }], { addLabel: "+ Pergunta" }), save: (d) => content.set("faq", d.faq.filter((x) => x.q)) },
    rodape: { html: `<label><span class="label">Texto sobre a loja</span><textarea class="input" name="about" rows="3">${esc(footer.about || "")}</textarea></label><label><span class="label">Título da newsletter</span><input class="input" name="newsTitle" value="${esc(footer.newsTitle || "")}" /></label><label><span class="label">Texto da newsletter</span><textarea class="input" name="newsText" rows="2">${esc(footer.newsText || "")}</textarea></label><p class="hint">Contatos, redes e CNPJ ficam em Configurações.</p>`, save: (d) => content.set("footer", { ...footer, ...d }) }
  };
  return F[sec];
}

ROUTES.paginas = async (v) => {
  let page = SITE_PAGES[0], url = page.url, device = "desktop";
  const pending = new Map(); // caminho → texto (edições feitas na prévia)
  let selected = null;
  v.innerHTML = `
    <div class="wb">
      <aside class="wb__tree">
        <div class="wb__head"><b>Páginas</b><small>Clique para abrir. Dois cliques num texto da prévia para editar.</small></div>
        <nav id="wbTree">${SITE_PAGES.map((p) => `
          <div class="tree__folder ${p.id === "home" ? "is-open" : ""}" data-folder="${p.id}">
            <button class="tree__row" data-page="${p.id}">${ic("down", "tree__caret")}${ic("folder")}<span>${p.label}</span></button>
            <div class="tree__kids">${(p.sections || []).map(([s, l]) => `<button class="tree__row tree__row--sub" data-sec="${s}" data-of="${p.id}">${ic("layout")}<span>${l}</span></button>`).join("")}
              ${(p.children || []).map(([l, u]) => `<button class="tree__row tree__row--sub" data-url="${u}">${ic("file")}<span>${l}</span></button>`).join("")}</div>
          </div>`).join("")}</nav>
      </aside>
      <section class="wb__stage">
        <div class="wb__bar">
          <b id="wbTitle">Página inicial</b>
          <div class="seg-toggle" id="wbDev"><button data-d="desktop" class="is-on" title="Computador">${ic("desktop")}</button><button data-d="tablet" title="Tablet">${ic("tablet")}</button><button data-d="mobile" title="Celular">${ic("mobile")}</button></div>
          <button class="icon" id="wbReload" title="Recarregar prévia">${ic("refresh")}</button>
          <a class="btn btn--sm" id="wbOpen" target="_blank" href="/">${ic("external")} Ver no site</a>
          <span class="wb__dirty" id="wbDirty"></span>
          <button class="btn btn--primary btn--sm" id="wbSave">${ic("check")} Salvar alterações</button>
        </div>
        <div class="wb__canvas"><div class="wb__device wb__device--desktop" id="wbDevice"><iframe id="wbFrame" title="Prévia da página"></iframe></div></div>
      </section>
      <aside class="wb__panel" id="wbPanel"></aside>
    </div>`;
  const frame = $("#wbFrame"), panel = $("#wbPanel");
  const load = () => { frame.src = `${url}${url.includes("?") ? "&" : "?"}edit=1&fresh=1&t=${Date.now()}`; $("#wbOpen").href = url; };
  const post = (m) => frame.contentWindow?.postMessage({ bp: true, ...m }, location.origin);
  const updDirty = () => { $("#wbDirty").textContent = pending.size ? `${pending.size} alteração(ões) não salva(s)` : ""; };
  const emptyPanel = () => {
    panel.innerHTML = `<div class="wb__head"><b>Ferramentas</b></div><div class="wb__empty">${ic("pen")}<p><b>Selecione algo na prévia.</b><br>Um clique seleciona um texto, foto ou seção. Dois cliques edita o texto ali mesmo. Fotos e listas (produtos, depoimentos, coleções…) abrem aqui.</p></div>`;
  };
  emptyPanel();
  load();

  async function openSection(sec) {
    const f = await sectionForm(sec);
    const label = SITE_PAGES[0].sections.find((s) => s[0] === sec)?.[1] || sec;
    if (!f) { panel.innerHTML = `<div class="wb__head"><b>${label}</b></div><p class="hint">Esta parte é editada clicando nos textos da prévia.</p>`; return; }
    panel.innerHTML = `<div class="wb__head"><b>${label}</b><small>Seção da página</small></div><form class="form wb__form" id="wbSec">${f.html}<button class="btn btn--primary btn--block">${ic("check")} Salvar seção</button></form>`;
    $("#wbSec").onsubmit = (e) => { e.preventDefault(); const d = readForm(e.target); guard(async () => { await f.save(d); load(); }, "Seção salva"); };
  }
  function showSelection(d) {
    selected = d;
    if (d.kind === "image") {
      panel.innerHTML = `<div class="wb__head"><b>Imagem</b><small>${esc(d.path)}</small></div><div class="wb__imgprev"><img src="${esc(absImg(d.value))}" alt="" /></div><button class="btn btn--primary btn--block" id="wbImg">${ic("image")} Trocar imagem</button>${d.section ? `<button class="btn btn--block" id="wbSecBtn">${ic("layout")} Editar a seção inteira</button>` : ""}`;
      $("#wbImg").onclick = () => pickAndSet(d.path);
    } else {
      panel.innerHTML = `<div class="wb__head"><b>Texto</b><small>${esc(d.path)}</small></div>
        <form class="form" id="wbTxt"><label><span class="label">Conteúdo</span><textarea class="input" rows="5" name="v">${esc(pending.get(d.path) ?? d.value)}</textarea></label>
        ${d.hrefPath ? `<label><span class="label">Link</span><input class="input" name="href" value="${esc(pending.get(d.hrefPath) ?? d.href ?? "")}" /></label>` : ""}</form>
        <p class="hint">Dica: dê dois cliques no texto da prévia para escrever direto nele.</p>
        ${d.section ? `<button class="btn btn--block" id="wbSecBtn">${ic("layout")} Editar a seção inteira</button>` : ""}`;
      const f = $("#wbTxt");
      f.v.oninput = () => { pending.set(d.path, f.v.value); post({ type: "setText", path: d.path, value: f.v.value }); updDirty(); };
      if (f.href) f.href.oninput = () => { pending.set(d.hrefPath, f.href.value); post({ type: "setHref", path: d.hrefPath, value: f.href.value }); updDirty(); };
    }
    $("#wbSecBtn")?.addEventListener("click", () => openSection(d.section));
  }
  async function pickAndSet(path) {
    const u = await pickImage({ folder: "site" });
    if (!u) return;
    pending.set(path, u); post({ type: "setImage", path, value: u }); updDirty();
    if (selected?.path === path) { selected.value = u; showSelection(selected); }
  }

  const onMsg = (e) => {
    if (e.origin !== location.origin || !e.data?.bp || e.source !== frame.contentWindow) return;
    const d = e.data;
    if (d.type === "select") showSelection(d);
    if (d.type === "section" || d.type === "openSection") openSection(d.section);
    if (d.type === "change") { pending.set(d.path, d.value); updDirty(); if (selected?.path === d.path) { const t = $("#wbTxt textarea"); if (t && document.activeElement !== t) t.value = d.value; } }
    if (d.type === "pickImage") pickAndSet(d.path);
  };
  addEventListener("message", onMsg);
  const off = () => { removeEventListener("message", onMsg); removeEventListener("hashchange", off); };
  addEventListener("hashchange", off);

  $("#wbTree").onclick = (e) => {
    const r = e.target.closest(".tree__row"); if (!r) return;
    if (r.dataset.page) {
      const p = SITE_PAGES.find((x) => x.id === r.dataset.page);
      r.parentElement.classList.toggle("is-open");
      if (p.url && p.url !== url) { page = p; url = p.url; $("#wbTitle").textContent = p.label; load(); emptyPanel(); }
    }
    if (r.dataset.sec) {
      const p = SITE_PAGES.find((x) => x.id === r.dataset.of);
      if (p.url !== url) { page = p; url = p.url; $("#wbTitle").textContent = p.label; load(); frame.addEventListener("load", () => setTimeout(() => post({ type: "scroll", section: r.dataset.sec }), 600), { once: true }); }
      else post({ type: "scroll", section: r.dataset.sec });
      $$(".tree__row").forEach((x) => x.classList.toggle("is-on", x === r));
      openSection(r.dataset.sec);
    }
    if (r.dataset.url) {
      url = r.dataset.url; $("#wbTitle").textContent = r.textContent.trim(); load();
      $$(".tree__row").forEach((x) => x.classList.toggle("is-on", x === r));
      panel.innerHTML = `<div class="wb__head"><b>${esc(r.textContent.trim())}</b></div><p class="hint">Os textos desta página são fixos. Produtos, preços, fotos e menus que aparecem nela são editados nas outras áreas do painel.</p>`;
    }
  };
  // mostra a página na largura real do aparelho, reduzida para caber
  const WIDTHS = { desktop: 1440, tablet: 820, mobile: 390 };
  const fit = () => {
    const canvas = $(".wb__canvas"), dev = $("#wbDevice"); if (!canvas || !dev) return;
    const w = WIDTHS[device], availW = canvas.clientWidth - 36, availH = canvas.clientHeight - 36;
    const k = Math.min(1, availW / w);
    dev.style.width = w * k + "px"; dev.style.height = availH + "px";
    frame.style.width = w + "px"; frame.style.height = availH / k + "px";
    frame.style.transform = `scale(${k})`; frame.style.transformOrigin = "0 0";
  };
  new ResizeObserver(fit).observe($(".wb__canvas"));
  $("#wbDev").onclick = (e) => { const b = e.target.closest("[data-d]"); if (!b) return; device = b.dataset.d; $$("#wbDev button").forEach((x) => x.classList.toggle("is-on", x === b)); fit(); };
  $("#wbReload").onclick = load;
  $("#wbSave").onclick = () => {
    if (!pending.size) return toast("Nada para salvar");
    guard(async () => {
      const byKey = {};
      for (const [p, val] of pending) { const [key, ...rest] = p.split("."); (byKey[key] ||= []).push([rest.join("."), val]); }
      for (const [key, list] of Object.entries(byKey)) {
        const obj = await content.get(key);
        list.forEach(([p, val]) => setPath(obj, p, val));
        await content.set(key, obj);
      }
      pending.clear(); updDirty();
    }, "Alterações salvas. Já estão no site.");
  };
};

/* banner principal: mostra só os campos do tipo escolhido */
document.addEventListener("change", (e) => {
  if (e.target.name !== "mode" || !e.target.closest(".modepick")) return;
  const form = e.target.closest("form") || document;
  form.querySelectorAll("[data-modepane]").forEach((p) => (p.hidden = p.dataset.modepane !== e.target.value));
  const t = form.querySelector("[data-slides-title]"), hnt = form.querySelector("[data-slides-hint]");
  if (t) t.textContent = e.target.value === "image" ? "Seus banners" : "Banners extras (opcional)";
  if (hnt) hnt.textContent = e.target.value === "image" ? "" : "Passam em slides depois do banner com texto. Deixe vazio para ter só o banner com texto.";
});
