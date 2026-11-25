/* =========================================================
   BEACH POINT · PAINEL - blog
   Lista de artigos + estúdio de blocos em página própria.
   "Publicar" mostra antes a prévia de como vai ficar no site.
   ========================================================= */
const BLOCKS = {
  rich: { label: "Texto", icon: "para" },
  heading: { label: "Título", icon: "heading" },
  image: { label: "Imagem", icon: "image" },
  quote: { label: "Citação", icon: "quote" },
  list: { label: "Lista", icon: "list" },
  button: { label: "Botão", icon: "button" },
  video: { label: "Vídeo (YouTube)", icon: "video" },
  products: { label: "Produtos da loja", icon: "box" },
  author: { label: "Autor", icon: "user" },
  divider: { label: "Divisória", icon: "hr" }
};
const newBlock = (type) => ({ id: uid(), type, ...{ rich: { html: "" }, heading: { text: "", level: 2, align: "left" }, image: { src: "", alt: "", caption: "", size: "normal" }, quote: { text: "", cite: "" }, list: { items: [""], ordered: false }, button: { label: "Ver produtos", url: "produtos.html", align: "left", style: "primary" }, video: { url: "", caption: "" }, products: { title: "", items: [] }, author: { name: "", role: "", avatar: "" }, divider: {} }[type] });

ROUTES.blog = async (v, [sub, id]) => {
  const cfg = await content.get("blog");
  if (sub === "novo") return studioPage(v, null, cfg);
  if (sub === "editar") {
    const post = must(await sb.from("posts").select("*").eq("id", id).maybeSingle());
    if (!post) { v.innerHTML = `<div class="empty"><b>Artigo não encontrado</b><a class="btn" href="#blog">Voltar</a></div>`; return; }
    return studioPage(v, post, cfg);
  }
  const posts = must(await sb.from("posts").select("id,slug,title,excerpt,cover,category,status,hidden,featured,read_time,updated_at,published_at").order("updated_at", { ascending: false }));
  let filter = "all", q = "";
  const draw = () => {
    const k = slugify(q);
    const list = posts.filter((p) => (filter === "all" || (filter === "draft" ? p.status === "draft" : filter === "published" ? p.status === "published" && !p.hidden : filter === "hidden" ? p.hidden : p.featured)) && (!k || slugify(p.title).includes(k)));
    $("#bList").innerHTML = list.map((p) => `
      <article class="bpost ${p.hidden ? "is-off" : ""}" data-id="${p.id}">
        <a class="bpost__img" href="#blog/editar/${p.id}">${p.cover ? `<img src="${esc(absImg(p.cover))}" alt="" />` : `<span>BP</span>`}${p.featured ? `<i class="bpost__feat">${ic("star")} Destaque</i>` : ""}</a>
        <div class="bpost__body">
          <div class="bpost__tags"><span class="pill pill--${p.status === "published" ? "paid" : "pending"}">${p.status === "published" ? "Publicado" : "Rascunho"}</span>${p.hidden ? `<span class="pill">Oculto</span>` : ""}<small>${esc(p.category || "")}</small></div>
          <h3>${esc(p.title)}</h3><p>${esc(p.excerpt || "")}</p>
          <small>Atualizado ${fdate(p.updated_at, true)}${p.read_time ? " · " + esc(p.read_time) : ""}</small>
          <div class="btnrow"><a class="btn btn--sm btn--primary" href="#blog/editar/${p.id}">${ic("pen")} Editar</a><a class="btn btn--sm" target="_blank" href="/post.html?slug=${encodeURIComponent(p.slug)}&preview=1">${ic("external")} Ver</a><button class="btn btn--sm" data-feat>${p.featured ? "Tirar destaque" : "Destacar"}</button><button class="btn btn--sm" data-hide>${p.hidden ? "Mostrar" : "Ocultar"}</button><button class="icon" data-del title="Excluir">${ic("trash")}</button></div>
        </div>
      </article>`).join("") || `<div class="empty"><b>Nenhum artigo aqui</b><p>Crie o primeiro artigo do blog da Beach Point.</p></div>`;
  };
  v.innerHTML = head("Blog", "Artigos montados em blocos, com SEO e prévia antes de publicar.", `<button class="btn" id="bCfg">${ic("settings")} Configurar blog</button><a class="btn btn--primary" href="#blog/novo">${ic("plus")} Novo artigo</a>`) + `
    <div class="toolbar"><div class="tabs">${[["all", "Todos"], ["published", "Publicados"], ["draft", "Rascunhos"], ["featured", "Destaque"], ["hidden", "Ocultos"]].map(([k, l]) => `<button data-f="${k}" class="${k === "all" ? "is-on" : ""}">${l}</button>`).join("")}</div><div class="searchbox">${ic("search")}<input class="input" placeholder="Buscar artigo…" id="bQ" /></div></div>
    <div class="bposts" id="bList"></div>`;
  draw();
  $(".tabs", v).onclick = (e) => { const b = e.target.closest("[data-f]"); if (!b) return; $$(".tabs button", v).forEach((x) => x.classList.toggle("is-on", x === b)); filter = b.dataset.f; draw(); };
  $("#bQ").oninput = debounce((e) => { q = e.target.value; draw(); });
  $("#bCfg").onclick = () => modal({
    title: "Configurar blog",
    body: `<form class="form"><label><span class="label">Título da página</span><input class="input" name="title" value="${esc(cfg.title)}" /></label><label><span class="label">Subtítulo</span><input class="input" name="subtitle" value="${esc(cfg.subtitle)}" /></label><label><span class="label">Categorias (separadas por vírgula)</span><input class="input" name="cats" value="${esc((cfg.categories || []).join(", "))}" /></label></form>`,
    actions: [{ label: "Cancelar" }, { label: "Salvar", onClick: async (m) => { const d = readForm(m); await content.set("blog", { title: d.title, subtitle: d.subtitle, categories: d.cats.split(",").map((s) => s.trim()).filter(Boolean) }); toast("Blog configurado"); route(); } }]
  });
  $("#bList").onclick = async (e) => {
    const c = e.target.closest("[data-id]"); if (!c) return;
    const p = posts.find((x) => x.id === c.dataset.id);
    const upd = async (patch, msg) => guard(async () => { must(await sb.from("posts").update(patch).eq("id", p.id)); Object.assign(p, patch); draw(); }, msg);
    if (e.target.closest("[data-hide]")) upd({ hidden: !p.hidden }, p.hidden ? "Artigo visível" : "Artigo oculto");
    if (e.target.closest("[data-feat]")) { if (!p.featured) must(await sb.from("posts").update({ featured: false }).neq("id", p.id)); posts.forEach((x) => x !== p && (x.featured = false)); upd({ featured: !p.featured }, "Destaque atualizado"); }
    if (e.target.closest("[data-del]") && (await confirmDlg("Excluir artigo?", `"${esc(p.title)}" será apagado definitivamente.`, "Excluir"))) guard(async () => { must(await sb.from("posts").delete().eq("id", p.id)); posts.splice(posts.indexOf(p), 1); draw(); }, "Artigo excluído");
  };
};

function blockEditor(b) {
  const B = BLOCKS[b.type];
  let inner = "";
  switch (b.type) {
    case "rich": inner = rte(`b_${b.id}_html`, b.html); break;
    case "heading": inner = `<div class="fgrid"><input class="input span2 big" data-k="text" value="${esc(b.text)}" placeholder="Título da seção" /><select class="input" data-k="level">${[2, 3, 4].map((l) => `<option value="${l}" ${+b.level === l ? "selected" : ""}>H${l}</option>`).join("")}</select><select class="input" data-k="align">${["left", "center"].map((a) => `<option value="${a}" ${b.align === a ? "selected" : ""}>${a === "left" ? "Esquerda" : "Centro"}</option>`).join("")}</select></div>`; break;
    case "image": inner = `<div class="fgrid">${imageField(`b_${b.id}_src`, b.src, "Imagem", "blog", "blogImg")}<div><label><span class="label">Texto alternativo (SEO)</span><input class="input" data-k="alt" value="${esc(b.alt)}" /></label><label><span class="label">Legenda</span><input class="input" data-k="caption" value="${esc(b.caption)}" /></label><label><span class="label">Tamanho</span><select class="input" data-k="size">${[["normal", "Normal"], ["wide", "Larga"], ["full", "Tela cheia"]].map(([k, l]) => `<option value="${k}" ${b.size === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></div></div>`; break;
    case "quote": inner = `<textarea class="input big" data-k="text" rows="2" placeholder="Citação">${esc(b.text)}</textarea><input class="input" data-k="cite" value="${esc(b.cite)}" placeholder="Quem disse (opcional)" />`; break;
    case "list": inner = `<textarea class="input" data-k="items" rows="4" placeholder="Um item por linha">${esc((b.items || []).join("\n"))}</textarea><label class="check"><input type="checkbox" data-k="ordered" ${b.ordered ? "checked" : ""} /> Numerada</label>`; break;
    case "button": inner = `<div class="fgrid"><input class="input" data-k="label" value="${esc(b.label)}" placeholder="Texto do botão" /><input class="input" data-k="url" value="${esc(b.url)}" placeholder="Link" /><select class="input" data-k="style"><option value="primary" ${b.style !== "ghost" ? "selected" : ""}>Cheio</option><option value="ghost" ${b.style === "ghost" ? "selected" : ""}>Contorno</option></select><select class="input" data-k="align"><option value="left">Esquerda</option><option value="center" ${b.align === "center" ? "selected" : ""}>Centro</option></select></div>`; break;
    case "video": inner = `<input class="input" data-k="url" value="${esc(b.url)}" placeholder="Link do YouTube" /><input class="input" data-k="caption" value="${esc(b.caption)}" placeholder="Legenda (opcional)" />`; break;
    case "products": inner = `<input class="input" data-k="title" value="${esc(b.title)}" placeholder="Título (ex.: Raquetes citadas)" />${productsField(`b_${b.id}_items`, b.items || [], "")}`; break;
    case "author": inner = `<div class="fgrid">${imageField(`b_${b.id}_avatar`, b.avatar, "Foto", "blog", "avatar")}<div><input class="input" data-k="name" value="${esc(b.name)}" placeholder="Nome" /><input class="input" data-k="role" value="${esc(b.role)}" placeholder="Cargo / quem é" /></div></div>`; break;
    case "divider": inner = `<hr />`; break;
  }
  return `<div class="blk" data-bid="${b.id}" data-type="${b.type}"><div class="blk__bar"><span>${ic(B.icon)} ${B.label}</span><button type="button" data-bup title="Subir">${ic("up")}</button><button type="button" data-bdown title="Descer">${ic("down")}</button><button type="button" data-bdel title="Remover">${ic("x")}</button></div><div class="blk__body">${inner}</div><div class="blk__add"><button type="button" data-addafter>${ic("plus")} bloco</button></div></div>`;
}
function readBlocks(root) {
  return $$(".blk", root).map((el) => {
    const b = { id: el.dataset.bid, type: el.dataset.type };
    $$("[data-k]", el).forEach((i) => { b[i.dataset.k] = i.type === "checkbox" ? i.checked : i.dataset.k === "items" ? i.value.split("\n").map((s) => s.trim()).filter(Boolean) : i.dataset.k === "level" ? +i.value : i.value; });
    const rich = $(`[name="b_${b.id}_html"]`, el); if (rich) b.html = rich.value;
    ["src", "avatar"].forEach((k) => { const i = $(`[name="b_${b.id}_${k}"]`, el); if (i) b[k] = i.value; });
    const pi = $(`[name="b_${b.id}_items"]`, el); if (pi) b.items = JSON.parse(pi.value || "[]");
    return b;
  });
}
const textOf = (blocks) => blocks.map((b) => b.type === "rich" ? new DOMParser().parseFromString(b.html || "", "text/html").body.textContent : [b.text, b.caption, ...(b.items || [])].filter((x) => typeof x === "string").join(" ")).join(" ");

function studioPage(v, post, cfg) {
  const isNew = !post;
  post = post || { title: "", slug: "", excerpt: "", cover: "", cover_alt: "", category: cfg.categories?.[0] || "", author: {}, blocks: [newBlock("rich")], seo: {}, status: "draft" };
  const seo = post.seo || {};
  v.innerHTML = `
    <div class="studio-page">
      <header class="pe__bar">
        <a class="btn" href="#blog">${ic("back")} Blog</a>
        <div class="pe__title"><b>${isNew ? "Novo artigo" : "Editar artigo"}</b><small>${post.status === "published" ? "Publicado" : "Rascunho"}</small></div>
        <button class="btn" id="stDraft">Salvar rascunho</button>
        <button class="btn btn--primary" id="stPub">${ic("eye")} Pré-visualizar e publicar</button>
      </header>
      <div class="studio" id="studio">
        <div class="studio__main">
          <input class="input studio__title" name="title" value="${esc(post.title)}" placeholder="Título do artigo" />
          <textarea class="input studio__excerpt" name="excerpt" rows="2" placeholder="Resumo (aparece nos cards e no Google)">${esc(post.excerpt)}</textarea>
          <div class="studio__blocks" id="blocks">${(post.blocks || []).map(blockEditor).join("")}</div>
          <div class="studio__addbar"><span class="label">Adicionar bloco</span>${Object.entries(BLOCKS).map(([k, b]) => `<button type="button" class="btn btn--sm" data-add="${k}">${ic(b.icon)} ${b.label}</button>`).join("")}</div>
        </div>
        <aside class="studio__side">
          <div class="tabs tabs--sm"><button type="button" class="is-on" data-st="1">Artigo</button><button type="button" data-st="2">SEO</button></div>
          <div data-stab="1" class="form">
            <label><span class="label">Endereço</span><input class="input" name="slug" value="${esc(post.slug)}" placeholder="gerado pelo título" /></label>
            <label><span class="label">Categoria</span><select class="input" name="category">${[...new Set([...(cfg.categories || []), post.category].filter(Boolean))].map((c) => `<option ${c === post.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
            ${imageField("cover", post.cover, "Capa", "blog", "blogCapa")}
            <label><span class="label">Texto alternativo da capa</span><input class="input" name="cover_alt" value="${esc(post.cover_alt)}" /></label>
            <label><span class="label">Autor</span><input class="input" name="a_name" value="${esc(post.author?.name)}" placeholder="Nome" /></label>
            <label><span class="label">Cargo do autor</span><input class="input" name="a_role" value="${esc(post.author?.role)}" /></label>
            ${imageField("a_avatar", post.author?.avatar, "Foto do autor", "blog", "avatar")}
          </div>
          <div data-stab="2" class="form" hidden>
            <label><span class="label">Palavra-chave principal</span><input class="input" name="keyword" value="${esc(seo.keyword)}" placeholder="ex.: raquete de beach tennis" /></label>
            <label><span class="label">Outras palavras-chave</span><input class="input" name="keywords" value="${esc(seo.keywords)}" /></label>
            <label><span class="label">Título no Google <em data-cnt="seo_title">0/60</em></span><input class="input" name="seo_title" value="${esc(seo.title)}" /></label>
            <label><span class="label">Descrição no Google <em data-cnt="seo_description">0/160</em></span><textarea class="input" name="seo_description" rows="3">${esc(seo.description)}</textarea></label>
            ${imageField("og", seo.ogImage, "Imagem ao compartilhar (opcional)", "blog", "og")}
            <label class="check"><input type="checkbox" name="noindex" ${seo.noindex ? "checked" : ""} /> Não mostrar no Google</label>
            <div class="seo" id="seoCheck"></div>
          </div>
        </aside>
      </div>
    </div>`;
  const m = $("#studio");
  const blocksEl = $("#blocks", m);
  $(".tabs", m).onclick = (e) => { const b = e.target.closest("[data-st]"); if (!b) return; $$(".studio__side .tabs button", m).forEach((x) => x.classList.toggle("is-on", x === b)); $$("[data-stab]", m).forEach((t) => (t.hidden = t.dataset.stab !== b.dataset.st)); seoCheck(); };
  $(".studio__addbar", m).onclick = (e) => { const b = e.target.closest("[data-add]"); if (b) { blocksEl.insertAdjacentHTML("beforeend", blockEditor(newBlock(b.dataset.add))); blocksEl.lastElementChild.scrollIntoView({ behavior: "smooth", block: "center" }); } };
  blocksEl.onclick = (e) => {
    const blk = e.target.closest(".blk"); if (!blk) return;
    if (e.target.closest("[data-bdel]")) blk.remove();
    if (e.target.closest("[data-bup]") && blk.previousElementSibling) blk.previousElementSibling.before(blk);
    if (e.target.closest("[data-bdown]") && blk.nextElementSibling) blk.nextElementSibling.after(blk);
    if (e.target.closest("[data-addafter]")) {
      $$(".blk__menu").forEach((x) => x.remove());
      const menu = document.createElement("div");
      menu.className = "blk__menu";
      menu.innerHTML = Object.entries(BLOCKS).map(([k, b]) => `<button type="button" data-k="${k}">${ic(b.icon)} ${b.label}</button>`).join("");
      $(".blk__add", blk).appendChild(menu);
      menu.onclick = (ev) => { const k = ev.target.closest("[data-k]")?.dataset.k; if (k) { blk.insertAdjacentHTML("afterend", blockEditor(newBlock(k))); menu.remove(); } };
    }
  };
  const title = $("[name=title]", m), slug = $("[name=slug]", m);
  title.addEventListener("input", () => { if (isNew || !post.slug) slug.value = slugify(title.value); });
  m.addEventListener("input", debounce(seoCheck, 300));

  function collect(status) {
    const d = readForm(m);
    const blocks = readBlocks(m);
    const words = textOf(blocks).split(/\s+/).filter(Boolean).length;
    return {
      title: (d.title || "").trim(), slug: slugify(d.slug || d.title || "artigo"), excerpt: d.excerpt, category: d.category, cover: d.cover || null, cover_alt: d.cover_alt,
      author: d.a_name ? { name: d.a_name, role: d.a_role, avatar: d.a_avatar } : null, blocks,
      seo: Object.fromEntries(Object.entries({ keyword: d.keyword, keywords: d.keywords, title: d.seo_title, description: d.seo_description, ogImage: d.og, noindex: d.noindex || undefined }).filter(([, x]) => x)),
      read_time: `${Math.max(1, Math.round(words / 200))} min`, status
    };
  }
  function seoCheck() {
    const d = readForm(m);
    const kw = slugify(d.keyword || "").replace(/-/g, " ");
    const has = (s) => kw && slugify(s || "").replace(/-/g, " ").includes(kw);
    const blocks = readBlocks(m);
    const words = textOf(blocks).split(/\s+/).filter(Boolean).length;
    const headings = blocks.filter((b) => b.type === "heading").map((b) => b.text).join(" ") + " " + blocks.filter((b) => b.type === "rich").map((b) => (b.html.match(/<h[1-5][^>]*>(.*?)<\/h[1-5]>/g) || []).join(" ")).join(" ");
    const mt = d.seo_title || d.title, md = d.seo_description || d.excerpt;
    const checks = [
      [!!kw, "Palavra-chave principal definida"], [has(mt), "Palavra-chave no título do Google"], [has(md), "Palavra-chave na descrição"],
      [has(d.slug), "Palavra-chave no endereço"], [has(d.excerpt + " " + textOf(blocks.slice(0, 1))), "Palavra-chave no começo do texto"],
      [has(headings.replace(/<[^>]+>/g, " ")), "Palavra-chave em algum subtítulo"],
      [mt.length >= 30 && mt.length <= 60, `Título no Google entre 30 e 60 caracteres (${mt.length})`],
      [md.length >= 80 && md.length <= 160, `Descrição entre 80 e 160 caracteres (${md.length})`],
      [!!(d.cover && d.cover_alt), "Capa com texto alternativo"], [words >= 300, `Texto com 300+ palavras (${words})`]
    ];
    const score = Math.round((checks.filter((c) => c[0]).length / checks.length) * 100);
    $("#seoCheck", m).innerHTML = `<div class="seo__score seo__score--${score >= 80 ? "ok" : score >= 50 ? "mid" : "bad"}"><b>${score}</b><span>Nota de SEO</span></div>${checks.map(([ok, l]) => `<div class="seo__item ${ok ? "is-ok" : ""}">${ic(ok ? "check" : "minus")} ${l}</div>`).join("")}`;
    $$("[data-cnt]", m).forEach((c) => { const val = $(`[name="${c.dataset.cnt}"]`, m).value.length; c.textContent = `${val}/${c.dataset.cnt === "seo_title" ? 60 : 160}`; });
  }
  seoCheck();

  async function save(status) {
    const row = collect(status);
    if (!row.title) throw new Error("Dê um título ao artigo.");
    if (status === "published" && post.status !== "published") row.published_at = new Date().toISOString();
    if (post.id) must(await sb.from("posts").update(row).eq("id", post.id));
    else { const r = must(await sb.from("posts").insert(row).select().single()); post.id = r.id; }
    Object.assign(post, row);
  }
  $("#stDraft").onclick = () => guard(() => save("draft"), "Rascunho salvo").then(() => { if (isNew) location.hash = `blog/editar/${post.id}`; });
  $("#stPub").onclick = () => {
    const row = collect("draft");
    if (!row.title) return toast("Dê um título ao artigo.", "err");
    try { localStorage.setItem("bp_post_draft", JSON.stringify({ ...row, created_at: new Date().toISOString() })); } catch {}
    modal({
      title: "Prévia do artigo", wide: true,
      body: `<p class="hint">É assim que o artigo vai aparecer no site. Confira e publique.</p><div class="pubprev"><iframe src="/post.html?slug=${encodeURIComponent(row.slug)}&draft=1&t=${Date.now()}" title="Prévia"></iframe></div>`,
      actions: [{ label: "Voltar e editar" }, { label: "Publicar agora", onClick: async () => { await save("published"); toast("Artigo publicado! Já está no blog."); location.hash = "blog"; } }]
    });
  };
}
