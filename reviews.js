/* =========================================================
   BEACH POINT — avaliações e comentários dos produtos
   Resumo com nota média, distribuição, caimento, fotos dos
   clientes, filtros, "útil", resposta da loja e envio com fotos.
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(async () => {
  const U = window.BPUI, SB = window.BP_SUPA, R = window.BP_REST;
  const { $, $$, P, toast } = U;
  const slug = new URLSearchParams(location.search).get("p");
  const root = $("#reviews");
  if (!root || !P[slug]) return;
  const p = P[slug];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const stars = (n, cls = "") => `<span class="stars ${cls}" style="--r:${(n / 5) * 100}%" aria-label="${n} de 5 estrelas">★★★★★</span>`;
  const mask = (name) => { const n = (name || "Cliente").trim().split(" ")[0]; return n.length <= 2 ? n + "***" : n[0] + "***" + n[n.length - 1]; };
  const fmt = (d) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const FIT = { pequeno: "Pequeno", verdadeiro: "Verdadeiro ao tamanho", grande: "Grande" };
  const isApparel = p.cat === "roupas";
  const voter = (() => { try { return localStorage.getItem("bp_vid") || "v" + Math.random(); } catch { return "v" + Math.random(); } })();
  const voted = (() => { try { return new Set(JSON.parse(localStorage.getItem("bp_voted") || "[]")); } catch { return new Set(); } })();

  let all = [];
  try { all = await R(`reviews?product_slug=eq.${encodeURIComponent(slug)}&status=eq.approved&select=id,name,rating,title,body,fit,photos,verified,helpful,reply,created_at&order=helpful.desc,created_at.desc`); } catch {}
  const st = { filter: "all", sort: "top", shown: 6 };

  // estrelas ao lado do nome do produto
  const avg = all.length ? all.reduce((a, r) => a + r.rating, 0) / all.length : 0;
  const head = $(".pd__brand");
  if (head) head.insertAdjacentHTML("afterend", `<a class="pd__rating" href="#reviews">${stars(avg)} <b>${all.length ? avg.toFixed(1) : ""}</b> <span>${all.length ? `(${all.length} avaliações)` : "Seja o primeiro a avaliar"}</span></a>`);

  function render() {
    const dist = [5, 4, 3, 2, 1].map((n) => all.filter((r) => r.rating === n).length);
    const fits = Object.keys(FIT).map((k) => all.filter((r) => r.fit === k).length);
    const fitTotal = fits.reduce((a, b) => a + b, 0);
    const photos = all.flatMap((r) => r.photos.map((src) => ({ src, id: r.id })));
    let list = all.filter((r) => st.filter === "all" || (st.filter === "photos" ? r.photos.length : r.rating === +st.filter));
    list = list.slice().sort({
      top: (a, b) => b.helpful - a.helpful || new Date(b.created_at) - new Date(a.created_at),
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      high: (a, b) => b.rating - a.rating,
      low: (a, b) => a.rating - b.rating
    }[st.sort]);

    root.innerHTML = `
      <div class="rv__head">
        <h2 class="h-section">AVALIAÇÕES (${all.length})</h2>
        <button class="btn btn--dark rv__write" id="rvWrite">Escrever avaliação</button>
      </div>
      ${all.length ? `
      <div class="rv__summary">
        <div class="rv__score"><b>${avg.toFixed(1)}</b>${stars(avg, "stars--big")}<span>${all.length} avaliações</span></div>
        <div class="rv__dist">${dist.map((n, i) => `<button class="rv__bar" data-f="${5 - i}"><span>${5 - i} ★</span><i><em style="width:${all.length ? (n / all.length) * 100 : 0}%"></em></i><small>${n}</small></button>`).join("")}</div>
        ${isApparel && fitTotal ? `<div class="rv__fit"><b>Caimento</b>${Object.entries(FIT).map(([k, l], i) => `<div><span>${l}</span><i><em style="width:${(fits[i] / fitTotal) * 100}%"></em></i><small>${Math.round((fits[i] / fitTotal) * 100)}%</small></div>`).join("")}</div>` : ""}
      </div>
      ${photos.length ? `<div class="rv__photos">${photos.slice(0, 12).map((ph, i) => `<button class="rv__ph" data-photo="${i}"><img src="${esc(ph.src)}" alt="Foto de cliente" loading="lazy" /></button>`).join("")}</div>` : ""}
      <div class="rv__tools">
        <div class="rv__chips">
          ${[["all", `Todas (${all.length})`], ["photos", `Com fotos (${all.filter((r) => r.photos.length).length})`], ...[5, 4, 3, 2, 1].map((n) => [String(n), `${n} ★ (${dist[5 - n]})`])].map(([k, l]) => `<button class="chip ${st.filter === k ? "is-on" : ""}" data-f="${k}">${l}</button>`).join("")}
        </div>
        <label class="pl__sort">Ordenar <select id="rvSort"><option value="top">Mais úteis</option><option value="new">Mais recentes</option><option value="high">Maior nota</option><option value="low">Menor nota</option></select></label>
      </div>
      <div class="rv__list">${list.slice(0, st.shown).map((r) => `
        <article class="rv">
          <div class="rv__top"><b>${esc(mask(r.name))}</b>${stars(r.rating)}<time>${fmt(r.created_at)}</time></div>
          <div class="rv__meta">${r.verified ? `<span class="rv__ok">✓ Compra verificada</span>` : ""}${r.fit ? `<span>Caimento: <b>${FIT[r.fit]}</b></span>` : ""}</div>
          ${r.title ? `<h4>${esc(r.title)}</h4>` : ""}
          <p>${esc(r.body)}</p>
          ${r.photos.length ? `<div class="rv__imgs">${r.photos.map((src) => `<button data-src="${esc(src)}"><img src="${esc(src)}" alt="Foto da avaliação" loading="lazy" /></button>`).join("")}</div>` : ""}
          ${r.reply ? `<div class="rv__reply"><b>Resposta da Beach Point</b><p>${esc(r.reply)}</p></div>` : ""}
          <button class="rv__help ${voted.has(r.id) ? "is-on" : ""}" data-help="${r.id}">👍 Útil (<span>${r.helpful}</span>)</button>
        </article>`).join("") || `<p class="muted">Nenhuma avaliação nesse filtro.</p>`}</div>
      ${list.length > st.shown ? `<div class="pl__more"><button class="btn btn--ghost" id="rvMore">Ver mais avaliações</button></div>` : ""}`
      : `<div class="empty"><b>Ainda não há avaliações</b><p>Comprou esse produto? Conte para os outros jogadores o que achou.</p></div>`}`;
    const sel = $("#rvSort"); if (sel) sel.value = st.sort;
  }

  // ---------- visualizador de fotos ----------
  function lightbox(src) {
    const box = document.createElement("div");
    box.className = "lb";
    box.innerHTML = `<img src="${esc(src)}" alt="" /><button class="x" aria-label="Fechar">×</button>`;
    box.addEventListener("click", () => box.remove());
    document.body.appendChild(box);
  }

  // ---------- formulário ----------
  async function openForm() {
    const session = SB ? (await SB.auth.getSession()).data.session : null;
    const box = document.createElement("div");
    box.className = "rvm";
    if (!session) {
      box.innerHTML = `<div class="rvm__card"><button class="x" data-x aria-label="Fechar">×</button><h3>Entre para avaliar</h3><p class="muted">Para manter as avaliações confiáveis, pedimos que você entre na sua conta.</p><a class="btn btn--dark btn--block" href="conta.html">Entrar ou criar conta</a></div>`;
    } else {
      box.innerHTML = `
        <form class="rvm__card form" novalidate>
          <button type="button" class="x" data-x aria-label="Fechar">×</button>
          <h3>Avaliar produto</h3>
          <div class="rvm__prod"><img src="${p.img}" alt="" /><span>${esc(p.name)}</span></div>
          <div class="rvm__stars" role="radiogroup" aria-label="Nota">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} estrelas">★</button>`).join("")}</div>
          ${isApparel ? `<div class="rvm__fit"><span>Caimento</span>${Object.entries(FIT).map(([k, l]) => `<label><input type="radio" name="fit" value="${k}" /> ${l}</label>`).join("")}</div>` : ""}
          <label>Título (opcional)<input name="title" maxlength="80" /></label>
          <label>Sua avaliação<textarea name="body" rows="4" maxlength="1500" required placeholder="O que achou? Conte sobre qualidade, conforto, desempenho…"></textarea></label>
          <label>Fotos (até 4)<input type="file" name="photos" accept="image/*" multiple /></label>
          <div class="rvm__thumbs"></div>
          <button class="btn btn--dark btn--block" type="submit">Enviar avaliação</button>
          <small class="form__msg" role="status"></small>
        </form>`;
    }
    document.body.appendChild(box);
    const close = () => box.remove();
    box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-x]")) close(); });
    const f = $("form", box);
    if (!f) return;
    let rating = 0, files = [];
    $$("[data-star]", f).forEach((b) => b.addEventListener("click", () => { rating = +b.dataset.star; $$("[data-star]", f).forEach((x) => x.classList.toggle("is-on", +x.dataset.star <= rating)); }));
    f.photos.addEventListener("change", () => {
      files = [...f.photos.files].slice(0, 4);
      $(".rvm__thumbs", f).innerHTML = files.map((fl) => `<img src="${URL.createObjectURL(fl)}" alt="" />`).join("");
    });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const m = $(".form__msg", f), btn = $("button[type=submit]", f);
      const body = f.body.value.trim();
      if (!rating) { m.textContent = "Escolha uma nota de 1 a 5 estrelas."; m.className = "form__msg err"; return; }
      if (body.length < 10) { m.textContent = "Escreva pelo menos 10 caracteres."; m.className = "form__msg err"; return; }
      btn.disabled = true; btn.textContent = "Enviando…";
      try {
        const uid = session.user.id;
        const urls = [];
        for (const fl of files) {
          const blob = await shrink(fl);
          const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
          const { error } = await SB.storage.from("reviews").upload(path, blob, { contentType: "image/webp" });
          if (error) throw error;
          urls.push(SB.storage.from("reviews").getPublicUrl(path).data.publicUrl);
        }
        const meta = session.user.user_metadata || {};
        const { data, error } = await SB.from("reviews").insert({ product_slug: slug, user_id: uid, name: meta.name || session.user.email.split("@")[0], rating, title: f.title.value.trim() || null, body, fit: f.fit?.value || null, photos: urls }).select("status").single();
        if (error) throw error;
        close();
        toast(data?.status === "approved" ? "Avaliação publicada. Obrigado!" : "Recebemos sua avaliação! Ela aparece após a revisão.");
      } catch (err) { m.textContent = "Não foi possível enviar: " + (err.message || err); m.className = "form__msg err"; btn.disabled = false; btn.textContent = "Enviar avaliação"; }
    });
  }
  // reduz a foto antes de enviar (máx. 1400px, WebP)
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1400 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? res(b) : rej(new Error("imagem inválida"))), "image/webp", 0.82);
      };
      img.onerror = () => rej(new Error("imagem inválida"));
      img.src = URL.createObjectURL(file);
    });
  }

  root.addEventListener("click", async (e) => {
    const f = e.target.closest("[data-f]");
    if (f) { st.filter = f.dataset.f; st.shown = 6; render(); return; }
    if (e.target.closest("#rvWrite")) return openForm();
    if (e.target.closest("#rvMore")) { st.shown += 6; render(); return; }
    const ph = e.target.closest("[data-photo]");
    if (ph) return lightbox($("img", ph).src);
    const img = e.target.closest("[data-src]");
    if (img) return lightbox(img.dataset.src);
    const h = e.target.closest("[data-help]");
    if (h && !voted.has(h.dataset.help)) {
      voted.add(h.dataset.help);
      try { localStorage.setItem("bp_voted", JSON.stringify([...voted])); } catch {}
      h.classList.add("is-on");
      const span = $("span", h); span.textContent = +span.textContent + 1;
      fetch(`${BP_SB.url}/rest/v1/rpc/vote_review`, { method: "POST", headers: { apikey: BP_SB.key, Authorization: `Bearer ${BP_SB.key}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_review: h.dataset.help, p_voter: voter }) }).catch(() => {});
      const r = all.find((x) => x.id === h.dataset.help); if (r) r.helpful++;
    }
  });
  root.addEventListener("change", (e) => { if (e.target.id === "rvSort") { st.sort = e.target.value; render(); } });
  render();
});
