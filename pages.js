/* =========================================================
   BEACH POINT - páginas internas
   produtos · produto · conta · contato · políticas
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(() => {
  const U = window.BPUI;
  const { $, $$, P, brl, pix, pixFor, instText, off, norm, store, toast, pcard, productHref, CAT_LABEL } = U;
  const BP = window.BP;
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const afterRender = (root) => { U.paintFavs(); U.observeReveals(root); window.BPFX?.tilt(root); window.ScrollTrigger?.refresh(); };

  /* =========================================================
     PRODUTOS - listagem com filtros, busca, ordenação
     ========================================================= */
  if (page === "produtos") {
    const PER = 12;
    const all = Object.values(P);
    const brands = [...new Set(all.map((p) => p.brand))].sort((a, b) => a.localeCompare(b));
    const cats = Object.keys(CAT_LABEL);
    const maxPrice = Math.ceil(Math.max(...all.map((p) => p.price)) / 100) * 100;
    const st = {
      cat: params.get("cat") || "",
      q: params.get("q") || "",
      marca: params.getAll("marca"),
      oferta: params.get("oferta") === "1",
      min: +params.get("min") || 0,
      max: +params.get("max") || 0,
      ordem: params.get("ordem") || "relevancia",
      attr: Object.fromEntries(Object.keys(window.BP.ATTRS || {}).map((k) => [k, params.getAll("a_" + k)]).filter(([, v]) => v.length)),
      shown: PER
    };
    const ATTRS = window.BP.ATTRS || {};
    const hasAttr = (p, k, v) => [].concat(p.attrs?.[k] ?? []).includes(v);

    const SORTS = { relevancia: "Relevância", novidades: "Lançamentos", menor: "Menor preço", maior: "Maior preço", desconto: "Maior desconto", az: "Nome (A–Z)" };
    $("#plSort").innerHTML = Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");

    function filtered() {
      const q = norm(st.q.trim());
      let list = all.filter((p) =>
        (!st.cat || p.cat === st.cat) &&
        (!st.marca.length || st.marca.includes(p.brand)) &&
        (!st.oferta || p.oldPrice) &&
        (!st.min || p.price >= st.min) &&
        (!st.max || p.price <= st.max) &&
        Object.entries(st.attr).every(([k, vals]) => !vals.length || vals.some((v) => hasAttr(p, k, v))) &&
        (!q || q.split(/\s+/).every((w) => norm(`${p.name} ${p.brand} ${CAT_LABEL[p.cat]}`).includes(w)))
      );
      const by = {
        novidades: (a, b) => a.order - b.order,
        menor: (a, b) => a.price - b.price,
        maior: (a, b) => b.price - a.price,
        desconto: (a, b) => off(b) - off(a),
        az: (a, b) => a.name.localeCompare(b.name),
        relevancia: (a, b) => (!!b.featured - !!a.featured) || ((b.relevance || 0) - (a.relevance || 0)) || a.order - b.order
      }[st.ordem] || (() => 0);
      return list.sort(by);
    }
    const countBy = (fn) => all.filter(fn).length;

    function renderFilters() {
      $("#plFilters").innerHTML = `
        <div class="pf__head"><h3>Filtros</h3><button class="x pf__close" data-pf-close aria-label="Fechar filtros">×</button></div>
        <div class="pf__group">
          <h4>Buscar</h4>
          <input class="pf__input" type="search" id="pfQ" placeholder="Nome, marca…" value="${esc(st.q)}" />
        </div>
        <div class="pf__group">
          <h4>Categoria</h4>
          <button class="pf__opt ${!st.cat ? "is-on" : ""}" data-cat="">Todas <em>${all.length}</em></button>
          ${cats.map((c) => `<button class="pf__opt ${st.cat === c ? "is-on" : ""}" data-cat="${c}">${CAT_LABEL[c]} <em>${countBy((p) => p.cat === c)}</em></button>`).join("")}
        </div>
        <div class="pf__group">
          <h4>Marca</h4>
          ${brands.filter((b) => st.marca.includes(b) || countBy((p) => p.brand === b && (!st.cat || p.cat === st.cat))).map((b) => `<label class="pf__check"><input type="checkbox" value="${esc(b)}" ${st.marca.includes(b) ? "checked" : ""} data-brand /> <span>${esc(b)}</span> <em>${countBy((p) => p.brand === b && (!st.cat || p.cat === st.cat))}</em></label>`).join("")}
        </div>
        ${Object.entries(ATTRS).map(([k, a]) => {
          const pool = all.filter((p) => !st.cat || p.cat === st.cat);
          const opts = Object.entries(a.opts).map(([v, l]) => [v, l, pool.filter((p) => hasAttr(p, k, v)).length]).filter(([v, , n]) => n || (st.attr[k] || []).includes(v));
          return opts.length ? `<div class="pf__group"><h4>${a.label}</h4>${opts.map(([v, l, n]) => `<label class="pf__check"><input type="checkbox" data-attr="${k}" value="${v}" ${(st.attr[k] || []).includes(v) ? "checked" : ""} /> <span>${l}</span> <em>${n}</em></label>`).join("")}</div>` : "";
        }).join("")}
        ${!st.cat || st.cat === "raquetes" ? `<a class="pf__finder" href="raquete-ideal.html"><b>Não sabe qual escolher?</b><span>Responda 5 perguntas e encontre a raquete ideal para o seu jogo →</span></a>` : ""}
        <div class="pf__group">
          <h4>Preço</h4>
          <div class="pf__price">
            <label>De<input type="number" min="0" step="50" id="pfMin" placeholder="0" value="${st.min || ""}" /></label>
            <label>Até<input type="number" min="0" step="50" id="pfMax" placeholder="${maxPrice}" value="${st.max || ""}" /></label>
          </div>
        </div>
        <div class="pf__group">
          <label class="pf__switch"><input type="checkbox" id="pfSale" ${st.oferta ? "checked" : ""} /><span></span> Só ofertas</label>
        </div>
        <button class="btn btn--dark btn--block pf__apply" data-pf-close>Ver resultados</button>`;
    }

    function syncURL() {
      // mantém o que não é filtro (utm_*, fbclid etc.)
      const FILTERS = ["cat", "q", "marca", "oferta", "min", "max", "ordem"];
      const u = new URLSearchParams([...new URLSearchParams(location.search)].filter(([k]) => !FILTERS.includes(k) && !k.startsWith("a_")));
      if (st.cat) u.set("cat", st.cat);
      if (st.q) u.set("q", st.q);
      st.marca.forEach((m) => u.append("marca", m));
      if (st.oferta) u.set("oferta", "1");
      if (st.min) u.set("min", st.min);
      if (st.max) u.set("max", st.max);
      if (st.ordem !== "relevancia") u.set("ordem", st.ordem);
      Object.entries(st.attr).forEach(([k, vals]) => vals.forEach((v) => u.append("a_" + k, v)));
      history.replaceState(null, "", "produtos.html" + (u.toString() ? "?" + u : ""));
    }

    function renderTitle(n) {
      const title = st.oferta && !st.cat ? "Ofertas" : st.cat ? CAT_LABEL[st.cat] : st.ordem === "novidades" ? "Lançamentos" : st.q ? `Busca: “${st.q}”` : "Todos os produtos";
      $("#plTitle").textContent = title;
      $("#plCrumb").textContent = title;
      document.title = `${title} | Beach Point`;
      $("#plCount").textContent = `${n} ${n === 1 ? "produto" : "produtos"}`;
      const chips = [
        st.cat && [CAT_LABEL[st.cat], "cat"],
        st.q && [`“${st.q}”`, "q"],
        ...st.marca.map((m) => [m, "marca:" + m]),
        ...Object.entries(st.attr).flatMap(([k, vals]) => vals.map((v) => [ATTRS[k]?.opts[v] || v, `attr:${k}:${v}`])),
        st.oferta && ["Ofertas", "oferta"],
        (st.min || st.max) && [`${brl(st.min || 0)} a ${st.max ? brl(st.max) : "∞"}`, "preco"]
      ].filter(Boolean);
      $("#plChips").innerHTML = chips.map(([l, k]) => `<button class="chip" data-chip="${esc(k)}">${esc(l)} <span>×</span></button>`).join("") + (chips.length > 1 ? `<button class="chip chip--clear" data-chip="all">Limpar tudo</button>` : "");
    }

    function render(keepShown) {
      if (!keepShown) st.shown = PER;
      const list = filtered();
      renderTitle(list.length);
      $("#plSort").value = st.ordem;
      const grid = $("#plGrid");
      grid.innerHTML = list.length
        ? list.slice(0, st.shown).map((p, i) => pcard(p.slug, i)).join("")
        : `<div class="empty"><b>Nenhum produto encontrado</b><p>Tente remover alguns filtros ou buscar outro termo.</p><button class="btn btn--dark" data-chip="all">Limpar filtros</button></div>`;
      $("#plMore").hidden = list.length <= st.shown;
      $("#plMore").textContent = `Carregar mais (${list.length - st.shown})`;
      syncURL();
      afterRender(grid);
    }

    // eventos
    const filters = $("#plFilters");
    filters.addEventListener("click", (e) => {
      const c = e.target.closest("[data-cat]");
      if (c) { st.cat = c.dataset.cat; renderFilters(); render(); }
      if (e.target.closest("[data-pf-close]")) document.body.classList.remove("pf-open");
    });
    filters.addEventListener("change", (e) => {
      if (e.target.matches("[data-brand]")) st.marca = $$("[data-brand]:checked", filters).map((i) => i.value);
      if (e.target.matches("[data-attr]")) { const k = e.target.dataset.attr; st.attr[k] = $$(`[data-attr="${k}"]:checked`, filters).map((i) => i.value); }
      if (e.target.id === "pfSale") st.oferta = e.target.checked;
      if (e.target.id === "pfMin") st.min = Math.max(0, +e.target.value || 0);
      if (e.target.id === "pfMax") st.max = Math.max(0, +e.target.value || 0);
      render();
    });
    let qT;
    filters.addEventListener("input", (e) => { if (e.target.id === "pfQ") { clearTimeout(qT); qT = setTimeout(() => { st.q = e.target.value; render(); }, 220); } });
    $("#plSort").addEventListener("change", (e) => { st.ordem = e.target.value; render(); });
    $("#plMore").addEventListener("click", () => { st.shown += PER; render(true); });
    $("#plToggle").addEventListener("click", () => document.body.classList.add("pf-open"));
    $("#scrim").addEventListener("click", () => document.body.classList.remove("pf-open"));
    addEventListener("keydown", (e) => { if (e.key === "Escape") document.body.classList.remove("pf-open"); });
    document.addEventListener("click", (e) => {
      const ch = e.target.closest("[data-chip]");
      if (!ch) return;
      const k = ch.dataset.chip;
      if (k === "all") Object.assign(st, { cat: "", q: "", marca: [], oferta: false, min: 0, max: 0, attr: {} });
      else if (k === "cat") st.cat = "";
      else if (k === "q") st.q = "";
      else if (k === "oferta") st.oferta = false;
      else if (k === "preco") { st.min = 0; st.max = 0; }
      else if (k.startsWith("marca:")) st.marca = st.marca.filter((m) => m !== k.slice(6));
      else if (k.startsWith("attr:")) { const [, a, v] = k.split(":"); st.attr[a] = (st.attr[a] || []).filter((x) => x !== v); }
      renderFilters(); render();
    });

    renderFilters();
    render();
  }

  /* =========================================================
     PRODUTO - página de detalhe
     ========================================================= */
  if (page === "produto") {
    const slug = params.get("p");
    const p = P[slug];
    // endereço antigo (produto renomeado no painel): vai para o novo
    if (!p) {
      const OLD_SLUGS = { // reserva, caso attrs.old_slugs não esteja preenchido no banco
        "heroes-rebel-2027": "raquete-heroe-s-rebel-gold-2027-mattia-spoto"
      };
      const GONE = { "raqueteira-thunder-gold": "raqueteiras" }; // saiu do catálogo: vai para a lista da categoria
      if (GONE[slug]) { params.delete("p"); params.set("cat", GONE[slug]); location.replace("produtos.html?" + params.toString()); return; }
      const to = Object.values(P).find((x) => (x.attrs?.old_slugs || []).includes(slug))?.slug || OLD_SLUGS[slug];
      if (to) { params.set("p", to); location.replace("produto.html?" + params.toString()); return; }
    }
    const root = $("#pd");
    if (!p) {
      root.innerHTML = `<div class="empty empty--big"><b>Produto não encontrado</b><p>O produto que você procura não está disponível ou mudou de endereço.</p><a class="btn btn--dark" href="produtos.html">Ver todos os produtos</a></div>`;
    } else {
      document.title = `${p.name} | Beach Point`;
      document.querySelector('meta[name="description"]')?.setAttribute("content", `${p.name} por ${brl(p.price)} na Beach Point. ${CAT_LABEL[p.cat]} ${p.brand} com envio para todo o Brasil.`);
      // histórico "vistos recentemente"
      const recent = [slug, ...store.get("bp_recent", []).filter((s) => s !== slug && P[s])].slice(0, 10);
      store.set("bp_recent", recent);

      const o = off(p);
      const shots = [...new Set((p.images || []).filter(Boolean))];
      if (!shots.length) shots.push(p.img);
      const many = shots.length > 1;
      const inst = p.price / BP.INSTALLMENTS;
      // variações (ex.: peso e balance de cada raquete)
      const vlabel = p.variants?.label || "Variação";
      const vitems = (p.variants?.items || []).map((v) => ({ ...v, out: v.stock !== null && v.stock !== undefined && v.stock <= 0 }));
      const hasVar = vitems.length > 0;
      const allOut = hasVar && vitems.every((v) => v.out);
      const varHTML = hasVar ? `
            <fieldset class="pd__var" id="variacao">
              <legend>${esc(vlabel)} <span id="pdVarSel">escolha uma opção</span></legend>
              ${/peso/i.test(vlabel) && /balan/i.test(vlabel) ? `<p class="pd__varhint">Peso em gramas · balance em cm</p>` : ""}
              <div class="pd__varopts" role="radiogroup" aria-label="${esc(vlabel)}">${vitems.map((v, i) => `<button type="button" class="pd__varopt" role="radio" aria-checked="false" data-var="${i}"${v.out ? " disabled" : ""}>${esc(v.name)}${v.out ? "<small>esgotado</small>" : ""}</button>`).join("")}</div>
            </fieldset>` : "";
      const DESC = {
        raquetes: `A ${p.name} é uma escolha de quem leva o beach tennis a sério. Desenvolvida pela ${p.brand} para entregar o equilíbrio entre potência, controle e conforto que o jogo na areia exige. Produto original, com garantia do fabricante. Em dúvida sobre peso, balanço ou dureza? Nossa equipe te ajuda a escolher pelo WhatsApp.`,
        roupas: `Peça ${p.brand} pensada para o jogo na areia: tecido leve, caimento confortável e liberdade de movimento do aquecimento ao último ponto. Dúvidas sobre tamanho? Fale com a gente antes de comprar.`,
        raqueteiras: `${p.name}: espaço e organização para levar raquetes, bolas, roupas e acessórios para o treino ou para o torneio. Acabamento ${p.brand} feito para aguentar sol, areia e rotina intensa.`,
        bolas: `Bolas para beach tennis com pressão e quique ideais para o jogo na areia. Ótimas para treinos e partidas.`,
        acessorios: `Acessório ${p.brand} para completar o seu kit de beach tennis e jogar com mais conforto.`,
        kits: `Kit montado pela Beach Point para você começar ou renovar o seu equipamento com economia.`
      }[p.cat];
      const specs = [...(p.specs || []).filter((s) => s && s.k).map((s) => [s.k, s.v]), ["Marca", p.brand], ["Categoria", CAT_LABEL[p.cat]], ["Condição", "Novo, original"], ["Garantia", "Do fabricante, contra defeitos"], p.tag && ["Disponibilidade", p.tag]].filter(Boolean);
      const wa = `https://wa.me/${BP.company.whatsapp}?text=${encodeURIComponent(`Olá, Beach Point! Tenho interesse no produto: ${p.name} (${brl(p.price)}). ${location.href}`)}`;

      root.innerHTML = `
        <nav class="crumbs" data-intro><a href="index.html">Início</a><span>/</span><a href="produtos.html?cat=${p.cat}">${CAT_LABEL[p.cat]}</a><span>/</span><span>${esc(p.name)}</span></nav>
        <div class="pd">
          <div class="pd__gallery${many ? " has-thumbs" : ""}" data-intro>
            <div class="pd__main${p.contain ? " is-contain" : ""}" id="pdMain">
              <img src="${esc(shots[0])}" alt="${esc(p.name)}" fetchpriority="high" decoding="async" draggable="false" />
              ${o ? `<span class="pcard__badge">-${o}%</span>` : p.tag ? `<span class="pcard__badge pcard__badge--tag">${p.tag}</span>` : ""}
              ${many ? `<button class="pd__arrow pd__arrow--prev" type="button" data-step="-1" aria-label="Foto anterior">‹</button>
              <button class="pd__arrow pd__arrow--next" type="button" data-step="1" aria-label="Próxima foto">›</button>
              <span class="pd__count" aria-live="polite">1 / ${shots.length}</span>` : ""}
            </div>
            ${many ? `<div class="pd__thumbs">${shots.map((s, i) => `<button class="pd__thumb" type="button" data-shot="${i}" aria-label="Ver foto ${i + 1} de ${shots.length}" aria-current="${i === 0}"><img src="${esc(s)}" alt="" width="84" height="84" decoding="async" /></button>`).join("")}</div>` : ""}
          </div>
          <div class="pd__info" data-intro>
            <span class="pd__brand">${esc(p.brand)}</span>
            <h1 class="pd__name">${esc(p.name)}</h1>
            <div class="pd__price">
              ${p.oldPrice ? `<s>${brl(p.oldPrice)}</s>` : ""}
              <strong>${brl(p.price)}</strong>
              ${instText(p.price, true) ? `<span class="pd__inst">${instText(p.price, true)}</span>` : ""}
              <span class="pd__pix">ou <b>${brl(pixFor(p))}</b> no Pix</span>
            </div>
            ${varHTML}
            <div class="pd__buy">
              <div class="qty qty--big"><button type="button" id="qMinus" aria-label="Diminuir">−</button><em id="qVal">1</em><button type="button" id="qPlus" aria-label="Aumentar">+</button></div>
              <button class="btn btn--dark pd__add" id="pdAdd" ${hasVar ? "" : `data-add="${slug}"`} data-qty="1">Adicionar à sacola</button>
              <button class="pd__fav pcard__fav" data-fav="${slug}" aria-label="Favoritar"><svg viewBox="0 0 24 24"><path d="M20.7 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 20.9l8.7-8.6a5.5 5.5 0 0 0 0-7.7z"/></svg></button>
            </div>
            <button class="btn btn--wa btn--block pd__buynow" id="pdBuy" type="button">Comprar agora</button>
            ${p.url ? `<a class="pd__store" href="${/^https?:/.test(p.url) ? p.url : BP.company.shop + p.url}" target="_blank" rel="noopener">Ver na loja oficial ↗</a>` : ""}
            <ul class="pd__perks">
              <li><img src="assets/img/info-entrega.svg" alt="" width="30" height="30" /><div><b>Envio para todo o Brasil</b><span>Frete calculado pelo CEP</span></div></li>
              <li><img src="assets/img/info-trocas.svg" alt="" width="30" height="30" /><div><b>7 dias para desistir</b><span>Troca fácil pelo WhatsApp</span></div></li>
              <li><img src="assets/img/info-ajuda.svg" alt="" width="30" height="30" /><div><b>Atendimento especializado</b><span>Quem entende de beach tennis</span></div></li>
            </ul>
            <div class="pd__tabs">
              <details open><summary>Descrição</summary><div class="pd__desc">${p.description ? p.description : `<p>${DESC}</p>`}</div></details>
              <details><summary>Especificações</summary><dl class="specs">${specs.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl></details>
              <details><summary>Entrega e trocas</summary><p>Enviamos para todo o Brasil. O prazo e o valor são calculados pelo CEP na finalização. Você tem 7 dias corridos após o recebimento para desistir da compra. Veja <a href="entrega.html">Frete e entregas</a> e <a href="trocas.html">Trocas e devoluções</a>.</p></details>
            </div>
          </div>
        </div>`;

      // variação escolhida → chave "slug::variação" na sacola
      let chosen = null;
      const keyOf = () => (hasVar ? (chosen ? `${slug}::${chosen.name}` : null) : slug);
      const needVar = () => {
        const box = $("#variacao");
        box.classList.remove("is-warn"); void box.offsetWidth; box.classList.add("is-warn");
        box.scrollIntoView({ behavior: "smooth", block: "center" });
        U.toast(`Escolha ${vlabel.toLowerCase()}`);
      };
      if (allOut) {
        ["#pdAdd", "#pdBuy"].forEach((id) => { const b = $(id); b.disabled = true; b.textContent = "Esgotado"; });
        $("#pdVarSel").textContent = "todas esgotadas";
      } else if (hasVar) {
        const pick = (i) => {
          chosen = vitems[i];
          root.querySelectorAll(".pd__varopt").forEach((b) => b.setAttribute("aria-checked", String(+b.dataset.var === i)));
          $("#pdVarSel").textContent = chosen.name;
          $("#variacao").classList.remove("is-warn");
          $("#pdAdd").dataset.add = keyOf();
          const price = chosen.price != null ? Number(chosen.price) : p.price;
          root.querySelector(".pd__price strong").textContent = brl(price);
          const px = root.querySelector(".pd__pix b"); if (px) px.textContent = brl(pixFor(p, price));
          const pi = root.querySelector(".pd__inst"); if (pi) pi.innerHTML = instText(price, true);
        };
        $("#variacao").addEventListener("click", (e) => { const b = e.target.closest("[data-var]"); if (b && !b.disabled) pick(+b.dataset.var); });
        $("#pdAdd").addEventListener("click", (e) => { if (!chosen) { e.preventDefault(); e.stopPropagation(); needVar(); } }, true);
        if (vitems.length === 1 && !vitems[0].out) pick(0);
        if (location.hash === "#variacao") setTimeout(needVar, 400);
      }
      // comprar agora: põe na sacola e vai direto para o checkout
      $("#pdBuy").addEventListener("click", () => {
        const k = keyOf();
        if (!k) { needVar(); return; }
        const c = U.getCart(); c[k] = Math.max(c[k] || 0, +$("#pdAdd").dataset.qty || 1);
        store.set("bp_cart", c); location.href = "checkout.html";
      });
      // quantidade
      let qn = 1;
      const setQ = (n) => { qn = Math.max(1, Math.min(10, n)); $("#qVal").textContent = qn; $("#pdAdd").dataset.qty = qn; };
      $("#qMinus").addEventListener("click", () => setQ(qn - 1));
      $("#qPlus").addEventListener("click", () => setQ(qn + 1));

      // zoom na foto ao passar o mouse
      const main = $("#pdMain"), img = $("img", main);
      if (matchMedia("(hover: hover)").matches) {
        main.addEventListener("mousemove", (e) => {
          const r = main.getBoundingClientRect();
          img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
          main.classList.add("is-zoom");
        });
        main.addEventListener("mouseleave", () => main.classList.remove("is-zoom"));
      }

      // toque na foto (celular): abre ampliada; arrastar move, tocar alterna entre ampliada e inteira
      const openZoom = (fx, fy) => {
        const box = document.createElement("div");
        box.className = "pz is-big";
        box.setAttribute("role", "dialog");
        box.setAttribute("aria-modal", "true");
        box.setAttribute("aria-label", "Foto ampliada");
        box.innerHTML = `<div class="pz__view"><img src="${esc(img.currentSrc || img.src)}" alt="${esc(img.alt)}" draggable="false" /></div><button class="x" type="button" aria-label="Fechar">×</button>`;
        const view = $(".pz__view", box), root = document.documentElement, overflow = root.style.overflow;
        const center = (x, y) => { view.scrollLeft = view.scrollWidth * x - view.clientWidth / 2; view.scrollTop = view.scrollHeight * y - view.clientHeight / 2; };
        const close = () => { box.remove(); root.style.overflow = overflow; removeEventListener("keydown", key); };
        const key = (e) => { if (e.key === "Escape") close(); };
        $(".x", box).addEventListener("click", close);
        view.addEventListener("click", (e) => {
          const r = $("img", view).getBoundingClientRect();
          if (box.classList.toggle("is-big")) center((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        });
        addEventListener("keydown", key);
        root.style.overflow = "hidden";
        document.body.appendChild(box);
        center(fx, fy);
        $(".x", box).focus({ preventScroll: true });
      };
      let tap = null;
      main.addEventListener("pointerdown", (e) => { tap = e.pointerType !== "mouse" && e.isPrimary ? [e.clientX, e.clientY] : null; });
      main.addEventListener("click", (e) => {
        const t = tap; tap = null;
        if (!t || e.target.closest("[data-step]") || Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 10) return;
        main.classList.remove("is-zoom");
        const r = main.getBoundingClientRect();
        openZoom((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      });

      // galeria: miniaturas, setas, teclado e deslizar no celular
      if (many) {
        const gallery = main.parentElement, strip = $(".pd__thumbs", gallery);
        let cur = 0, start = null;
        const show = (n) => {
          cur = (n + shots.length) % shots.length;
          main.classList.remove("is-zoom");
          img.src = shots[cur];
          img.alt = `${p.name}, foto ${cur + 1} de ${shots.length}`;
          $(".pd__count", main).textContent = `${cur + 1} / ${shots.length}`;
          [...strip.children].forEach((b, i) => b.setAttribute("aria-current", i === cur));
          const b = strip.children[cur];
          strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
        };
        gallery.addEventListener("click", (e) => {
          const b = e.target.closest("[data-shot], [data-step]");
          if (b) show(b.dataset.shot ? +b.dataset.shot : cur + +b.dataset.step);
        });
        gallery.addEventListener("keydown", (e) => {
          const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (d) { e.preventDefault(); show(cur + d); }
        });
        main.addEventListener("pointerdown", (e) => { start = e.pointerType !== "mouse" && e.isPrimary ? [e.clientX, e.clientY] : null; });
        main.addEventListener("pointercancel", () => (start = null));
        main.addEventListener("pointerup", (e) => {
          if (!start) return;
          const dx = e.clientX - start[0], dy = e.clientY - start[1];
          start = null;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1));
        });
      }

      window.BPTrack?.view(slug);
      // relacionados + vistos recentemente
      const related = Object.values(P).filter((x) => x.slug !== slug && x.cat === p.cat).sort((a, b) => (b.brand === p.brand) - (a.brand === p.brand) || a.order - b.order).slice(0, 5);
      $("#related").innerHTML = related.map((x, i) => pcard(x.slug, i)).join("");
      const seen = recent.filter((s) => s !== slug).slice(0, 5);
      if (seen.length) { $("#recentWrap").hidden = false; $("#recent").innerHTML = seen.map(pcard).join(""); }
      afterRender(document);
    }
  }

  /* =========================================================
     CONTATO - envia pelo WhatsApp ou e-mail
     ========================================================= */
  if (page === "contato") {
    const f = $("#contactForm");
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const m = $(".form__msg", f);
      if ((d.nome || "").trim().length < 2 || !U.validEmail(d.email || "") || (d.msg || "").trim().length < 5) {
        m.textContent = "Preencha nome, e-mail válido e a mensagem."; m.className = "form__msg err"; return;
      }
      const text = `Olá, Beach Point! Sou ${d.nome.trim()} (${d.email.trim()}${d.tel ? ", " + d.tel : ""}).\nAssunto: ${d.assunto}\n\n${d.msg.trim()}`;
      const via = e.submitter?.value || "whatsapp";
      if (via === "email") location.href = `mailto:${BP.company.email}?subject=${encodeURIComponent("[Site] " + d.assunto)}&body=${encodeURIComponent(text)}`;
      else { window.BPTrack?.whatsapp({ name: "contato", value: 0 }); open(`https://wa.me/${BP.company.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener"); }
      m.textContent = "Mensagem pronta! Finalize o envio na janela que abriu."; m.className = "form__msg ok";
    });
  }

  /* =========================================================
     POLÍTICAS - sumário lateral automático + seção ativa
     ========================================================= */
  const toc = $("#toc");
  if (toc) {
    const hs = $$(".prose h2");
    hs.forEach((h, i) => (h.id ||= "s" + (i + 1)));
    toc.innerHTML = `<b>Nesta página</b>` + hs.map((h) => `<a href="#${h.id}">${h.textContent}</a>`).join("");
    const links = $$("a", toc);
    const io = new IntersectionObserver((ens) => ens.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + en.target.id));
    }), { rootMargin: "-20% 0px -70% 0px" });
    hs.forEach((h) => io.observe(h));
  }
});
