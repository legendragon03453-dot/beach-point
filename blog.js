/* =========================================================
   BEACH POINT — blog (lista e artigo)
   Artigos criados no painel, montados em blocos:
   texto rico, título, parágrafo, imagem, citação, lista, botão,
   vídeo, divisória, produtos da loja e autor.
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(async () => {
  const U = window.BPUI, BP = window.BP, SB = window.BP_SUPA, R = window.BP_REST;
  const { $, P, pcard } = U;
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (d) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const COLS = "id,slug,title,excerpt,cover,cover_alt,category,author,read_time,published_at,created_at,featured";
  const card = (p, big) => `
    <a class="bcard${big ? " bcard--big" : ""}" href="post.html?slug=${encodeURIComponent(p.slug)}">
      <div class="bcard__img">${p.cover ? `<img src="${esc(p.cover)}" alt="${esc(p.cover_alt || p.title)}" loading="lazy" decoding="async" />` : `<span class="bcard__ph">BP</span>`}</div>
      <div class="bcard__body">
        <span class="bcard__cat">${esc(p.category || "Blog")}</span>
        <h3>${esc(p.title)}</h3>
        ${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ""}
        <small>${fmt(p.published_at || p.created_at)}${p.read_time ? " · " + esc(p.read_time) + " de leitura" : ""}</small>
      </div>
    </a>`;

  /* ---------- lista ---------- */
  if (page === "blog") {
    const root = $("#blogRoot");
    let posts = [];
    try { posts = await R(`posts?select=${COLS}&status=eq.published&hidden=eq.false&order=featured.desc,published_at.desc`); } catch {}
    if (!posts.length) { root.innerHTML = `<div class="empty empty--big"><b>Em breve, artigos novos por aqui</b><p>Estamos preparando conteúdos sobre raquetes, treinos e torneios.</p><a class="btn btn--dark" href="produtos.html">Ver produtos</a></div>`; return; }
    const cats = [...new Set(posts.map((p) => p.category).filter(Boolean))];
    let cat = params.get("cat") || "";
    const draw = () => {
      const list = posts.filter((p) => !cat || p.category === cat);
      const [first, ...rest] = list;
      root.innerHTML = `
        ${cats.length > 1 ? `<div class="pl__chips bchips">${["", ...cats].map((c) => `<button class="chip ${c === cat ? "is-on" : ""}" data-cat="${esc(c)}">${c ? esc(c) : "Todos"}</button>`).join("")}</div>` : ""}
        ${first ? card(first, true) : ""}
        <div class="bgrid">${rest.map((p) => card(p)).join("")}</div>`;
    };
    root.addEventListener("click", (e) => { const c = e.target.closest("[data-cat]"); if (c) { cat = c.dataset.cat; draw(); } });
    draw();
  }

  /* ---------- artigo ---------- */
  if (page === "post") {
    const slug = params.get("slug");
    const root = $("#postRoot");
    let post = null;
    try {
      // pré-visualização do painel antes de publicar (dados ainda não salvos)
      if (params.has("draft")) { try { post = JSON.parse(localStorage.getItem("bp_post_draft")); } catch {} }
      // administradores logados também veem rascunhos (pré-visualização)
      if (!post)
      if (SB && params.has("preview")) { const { data } = await SB.from("posts").select("*").eq("slug", slug).maybeSingle(); post = data; }
      if (!post) post = (await R(`posts?slug=eq.${encodeURIComponent(slug)}&select=*`))[0];
    } catch {}
    if (!post) { root.innerHTML = `<div class="empty empty--big"><b>Artigo não encontrado</b><p>Ele pode ter sido removido ou mudado de endereço.</p><a class="btn btn--dark" href="blog.html">Ver o blog</a></div>`; return; }

    // SEO
    const seo = post.seo || {};
    document.title = `${seo.title || post.title} | Beach Point`;
    const meta = (n, v, prop) => { if (!v) return; let m = document.querySelector(`meta[${prop ? "property" : "name"}="${n}"]`); if (!m) { m = document.createElement("meta"); m.setAttribute(prop ? "property" : "name", n); document.head.appendChild(m); } m.content = v; };
    meta("description", seo.description || post.excerpt);
    meta("og:title", seo.title || post.title, true); meta("og:description", seo.description || post.excerpt, true); meta("og:image", seo.ogImage || post.cover, true);
    if (seo.keywords || seo.keyword) meta("keywords", [seo.keyword, seo.keywords].filter(Boolean).join(", "));
    if (seo.noindex) meta("robots", "noindex");

    const yt = (url) => { const m = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null; };
    const block = (b) => {
      switch (b.type) {
        case "rich": return `<div class="prose-rich">${b.html || ""}</div>`;
        case "heading": return `<h${b.level || 2} style="text-align:${b.align || "left"}">${esc(b.text)}</h${b.level || 2}>`;
        case "paragraph": return `<p style="text-align:${b.align || "left"}">${esc(b.text)}</p>`;
        case "image": return `<figure class="pimg pimg--${b.size || "normal"}"><img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy" decoding="async" />${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
        case "quote": return `<blockquote class="pquote"><p>${esc(b.text)}</p>${b.cite ? `<cite>${esc(b.cite)}</cite>` : ""}</blockquote>`;
        case "list": return `<${b.ordered ? "ol" : "ul"}>${(b.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</${b.ordered ? "ol" : "ul"}>`;
        case "button": return `<p style="text-align:${b.align || "left"}"><a class="btn ${b.style === "ghost" ? "btn--ghost" : "btn--dark"} pbtn" href="${esc(b.url)}">${esc(b.label)}</a></p>`;
        case "video": { const src = yt(b.url); return src ? `<figure class="pvideo"><iframe src="${src}" title="${esc(b.caption || "Vídeo")}" loading="lazy" allowfullscreen allow="accelerometer; encrypted-media; picture-in-picture"></iframe>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>` : ""; }
        case "divider": return `<hr class="pdiv" />`;
        case "products": { const items = (b.items || []).filter((s) => P[s]); return items.length ? `<div class="pprods">${b.title ? `<h3>${esc(b.title)}</h3>` : ""}<div class="products">${items.map(pcard).join("")}</div></div>` : ""; }
        case "author": return `<div class="pauthor">${b.avatar ? `<img src="${esc(b.avatar)}" alt="" />` : ""}<div><b>${esc(b.name)}</b><span>${esc(b.role)}</span></div></div>`;
        default: return "";
      }
    };
    const a = post.author || {};
    const url = location.href.split("#")[0];
    root.innerHTML = `
      ${post.status !== "published" ? `<div class="post__draft">Pré-visualização: este artigo ainda não está publicado.</div>` : ""}
      <nav class="crumbs"><a href="index.html">Início</a><span>/</span><a href="blog.html">Blog</a><span>/</span><span>${esc(post.title)}</span></nav>
      <header class="post__head">
        <span class="bcard__cat">${esc(post.category || "Blog")}</span>
        <h1>${esc(post.title)}</h1>
        ${post.excerpt ? `<p class="post__lead">${esc(post.excerpt)}</p>` : ""}
        <div class="post__meta">
          ${a.name ? `<span class="pauthor pauthor--sm">${a.avatar ? `<img src="${esc(a.avatar)}" alt="" />` : ""}<b>${esc(a.name)}</b>${a.role ? ` · ${esc(a.role)}` : ""}</span>` : ""}
          <span>${fmt(post.published_at || post.created_at)}${post.read_time ? " · " + esc(post.read_time) + " de leitura" : ""}</span>
        </div>
      </header>
      ${post.cover ? `<figure class="post__cover"><img src="${esc(post.cover)}" alt="${esc(post.cover_alt || post.title)}" fetchpriority="high" /></figure>` : ""}
      <div class="post__body prose">${(post.blocks || []).map(block).join("")}</div>
      <div class="post__share">
        <span>Compartilhar</span>
        <a href="https://wa.me/?text=${encodeURIComponent(post.title + " " + url)}" target="_blank" rel="noopener">WhatsApp</a>
        <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">Facebook</a>
        <button type="button" id="copyLink">Copiar link</button>
      </div>`;
    $("#copyLink").addEventListener("click", () => { navigator.clipboard?.writeText(url); U.toast("Link copiado"); });
    U.paintFavs(); window.BPFX?.tilt(root);

    try {
      const more = await R(`posts?select=${COLS}&status=eq.published&hidden=eq.false&slug=neq.${encodeURIComponent(slug)}&order=published_at.desc&limit=3`);
      if (more.length) { $("#postMore").hidden = false; $("#postRelated").innerHTML = more.map((p) => card(p)).join(""); }
    } catch {}
  }
});
