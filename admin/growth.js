/* =========================================================
   BEACH POINT · PAINEL - blog, CRM e analytics
   ========================================================= */

/* =========================================================
   CRM - clientes (inspirado no programa de membros da Nike:
   perfil, preferências, histórico, segmentos e recomendação)
   ========================================================= */
const SEGMENTS = {
  vip: ["VIP", "Gastou R$ 3.000+ ou fez 3+ pedidos"],
  recorrente: ["Recorrente", "2 ou mais compras"],
  novo: ["Novo cliente", "1 compra"],
  abandonou: ["Checkout abandonado", "Começou a pagar e não concluiu"],
  lead: ["Lead", "Conta ou newsletter, sem compra"],
  inativo: ["Inativo", "Última compra há mais de 120 dias"]
};
async function buildCustomers() {
  const [orders, subs, crm, users] = await Promise.all([
    sb.from("orders").select("id,number,status,total,items,created_at,customer,address,user_id").order("created_at").then(must),
    sb.from("subscribers").select("*").then(must),
    sb.from("crm").select("*").then(must),
    api("customers").catch(() => [])
  ]);
  const map = new Map();
  const get = (email) => { const k = (email || "").toLowerCase().trim(); if (!k) return null; if (!map.has(k)) map.set(k, { email: k, name: "", phone: "", orders: [], paid: [], spent: 0, sources: new Set(), tags: [], notes: "", stage: "", prefs: {} }); return map.get(k); };
  users.forEach((u) => { const c = get(u.email); if (!c) return; c.name ||= u.name; c.phone ||= u.phone; c.account = u; c.sources.add("Conta"); c.since = u.created_at; });
  subs.forEach((s) => { const c = get(s.email); if (!c) return; c.sources.add("Newsletter"); c.since ||= s.created_at; });
  orders.forEach((o) => { const c = get(o.customer?.email); if (!c) return; c.name = o.customer.name || c.name; c.phone = o.customer.phone || c.phone; c.city = `${o.address?.city || ""}/${o.address?.uf || ""}`; c.orders.push(o); if (PAID.includes(o.status)) { c.paid.push(o); c.spent += Number(o.total); } c.sources.add("Pedido"); c.since ||= o.created_at; });
  crm.forEach((r) => { const c = get(r.email); if (!c) return; c.tags = r.tags || []; c.notes = r.notes || ""; c.stage = r.stage; c.prefs = r.prefs || {}; c.name ||= r.name; c.phone ||= r.phone; });
  const now = Date.now();
  return [...map.values()].map((c) => {
    const last = c.paid.at(-1);
    c.last = last?.created_at;
    c.abandoned = c.orders.filter((o) => o.status === "pending" && now - new Date(o.created_at) > 3600e3 && !c.paid.some((p) => new Date(p.created_at) > new Date(o.created_at)));
    c.segment = c.paid.length && now - new Date(last.created_at) > 120 * 864e5 ? "inativo" : c.spent >= 3000 || c.paid.length >= 3 ? "vip" : c.paid.length >= 2 ? "recorrente" : c.paid.length === 1 ? "novo" : c.abandoned.length ? "abandonou" : "lead";
    c.racketPrefs = c.account ? null : null;
    return c;
  }).sort((a, b) => b.spent - a.spent || new Date(b.since || 0) - new Date(a.since || 0));
}
ROUTES.crm = async (v, [openEmail]) => {
  const all = await buildCustomers();
  let seg = "", q = "", tag = "";
  const tags = [...new Set(all.flatMap((c) => c.tags))];
  const draw = () => {
    const k = slugify(q);
    const list = all.filter((c) => (!seg || c.segment === seg) && (!tag || c.tags.includes(tag)) && (!k || slugify(`${c.name} ${c.email} ${c.phone} ${c.city}`).includes(k)));
    $("#cTable").innerHTML = list.map((c) => `
      <tr data-e="${esc(c.email)}">
        <td><div class="who"><span class="av">${esc((c.name || c.email)[0].toUpperCase())}</span><div><b>${esc(c.name || "Sem nome")}</b><small>${esc(c.email)}</small></div></div></td>
        <td><span class="seg seg--${c.segment}">${SEGMENTS[c.segment][0]}</span>${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</td>
        <td>${c.paid.length}</td><td><b>${brl(c.spent)}</b></td><td>${c.last ? ago(c.last) + " atrás" : "-"}</td><td>${esc(c.city || "-")}</td><td>${[...c.sources].join(", ")}</td>
      </tr>`).join("") || `<tr><td colspan="7" class="hint">Nenhum cliente neste filtro.</td></tr>`;
    $("#cCount").textContent = `${list.length} contatos`;
  };
  const sum = (s) => all.filter((c) => c.segment === s).length;
  const ltv = all.filter((c) => c.paid.length).reduce((a, c) => a + c.spent, 0) / Math.max(1, all.filter((c) => c.paid.length).length);
  v.innerHTML = head("Clientes (CRM)", "Todo contato da loja em um só lugar: contas, compradores, newsletter e checkouts abandonados.", `<button class="btn" id="cCsv">Exportar CSV</button>`) + `
    <div class="kpis">
      <div class="kpi"><span>Contatos</span><b>${num(all.length)}</b><small>${all.filter((c) => c.account).length} com conta</small></div>
      <div class="kpi"><span>Compradores</span><b>${num(all.filter((c) => c.paid.length).length)}</b><small>${num(sum("recorrente") + sum("vip"))} compraram 2+ vezes</small></div>
      <div class="kpi"><span>Valor médio por cliente</span><b>${brl(ltv)}</b><small>LTV dos compradores</small></div>
      <div class="kpi kpi--warn"><span>Checkouts abandonados</span><b>${num(sum("abandonou"))}</b><small>recupere pelo WhatsApp</small></div>
    </div>
    <div class="segs">${[["", "Todos", all.length], ...Object.entries(SEGMENTS).map(([k, [l]]) => [k, l, sum(k)])].map(([k, l, n]) => `<button data-seg="${k}" class="${k === "" ? "is-on" : ""}"><b>${n}</b><span>${l}</span></button>`).join("")}</div>
    <div class="toolbar"><input class="input" placeholder="Buscar nome, e-mail, telefone, cidade" id="cQ" />${tags.length ? `<select class="input" id="cTag"><option value="">Todas as etiquetas</option>${tags.map((t) => `<option>${esc(t)}</option>`).join("")}</select>` : ""}<span class="hint" id="cCount"></span></div>
    <div class="card card--flush"><table class="table table--click"><thead><tr><th>Cliente</th><th>Segmento</th><th>Compras</th><th>Total gasto</th><th>Última compra</th><th>Cidade</th><th>Origem</th></tr></thead><tbody id="cTable"></tbody></table></div>`;
  draw();
  $(".segs", v).onclick = (e) => { const b = e.target.closest("[data-seg]"); if (!b) return; $$(".segs button", v).forEach((x) => x.classList.toggle("is-on", x === b)); seg = b.dataset.seg; draw(); };
  $("#cQ").oninput = debounce((e) => { q = e.target.value; draw(); });
  $("#cTag")?.addEventListener("change", (e) => { tag = e.target.value; draw(); });
  $("#cTable").onclick = (e) => { const r = e.target.closest("[data-e]"); if (r) openCustomer(all.find((c) => c.email === r.dataset.e), draw); };
  $("#cCsv").onclick = () => csv("clientes.csv", [["Nome", "E-mail", "Telefone", "Cidade", "Segmento", "Etiquetas", "Compras", "Total gasto", "Última compra", "Origem"], ...all.map((c) => [c.name, c.email, c.phone, c.city, SEGMENTS[c.segment][0], c.tags.join(", "), c.paid.length, c.spent.toFixed(2).replace(".", ","), c.last ? fdate(c.last) : "", [...c.sources].join(", ")])]);
  if (openEmail) { const c = all.find((x) => x.email === decodeURIComponent(openEmail).toLowerCase()); if (c) openCustomer(c, draw); }
};
function recommend(c) {
  const prefs = c.account?.racket_prefs || c.prefs?.racket || {};
  const bought = new Set(c.orders.flatMap((o) => o.items.map((i) => i.slug)));
  const cats = new Set(c.orders.flatMap((o) => o.items.map((i) => prodBySlug(i.slug)?.cat)).filter(Boolean));
  return PRODUCTS.filter((p) => p.active && !bought.has(p.slug)).map((p) => {
    let s = p.relevance / 10 + (p.featured ? 2 : 0);
    if (cats.has(p.cat)) s += 3;
    ["nivel", "estilo", "peso"].forEach((k) => { if (prefs[k] && [].concat(p.attrs?.[k] ?? []).includes(prefs[k])) s += 4; });
    if (cats.has("raquetes") && ["raqueteiras", "bolas", "acessorios"].includes(p.cat)) s += 2; // complementos
    return { p, s };
  }).sort((a, b) => b.s - a.s).slice(0, 4).map((x) => x.p);
}
function openCustomer(c, redraw) {
  const phone = (c.phone || "").replace(/\D/g, "");
  const wa = (text) => `https://wa.me/55${phone.replace(/^55/, "")}?text=${encodeURIComponent(text)}`;
  const first = (c.name || "").split(" ")[0];
  const recs = recommend(c);
  const ab = c.abandoned[0];
  const timeline = [
    ...c.orders.map((o) => ({ at: o.created_at, html: `<a href="#pedidos/${o.id}">Pedido #${o.number}</a> ${pill(o.status)} <b>${brl(o.total)}</b><small>${o.items.map((i) => `${i.qty}x ${esc(i.name)}${i.variant ? ` (${esc(i.variant)})` : ""}`).join(", ")}</small>` })),
    ...(c.account ? [{ at: c.account.created_at, html: "Criou conta na loja" }] : []),
    ...(c.sources.has("Newsletter") ? [{ at: c.since, html: "Entrou na newsletter" }] : [])
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
  modal({
    title: esc(c.name || c.email), side: true,
    body: `
      <div class="cprof"><span class="av av--big">${esc((c.name || c.email)[0].toUpperCase())}</span><div><b>${esc(c.name || "Sem nome")}</b><small>${esc(c.email)}${c.phone ? " · " + esc(c.phone) : ""}</small><span class="seg seg--${c.segment}">${SEGMENTS[c.segment][0]}</span></div></div>
      <div class="kpis kpis--mini"><div class="kpi"><span>Compras</span><b>${c.paid.length}</b></div><div class="kpi"><span>Total gasto</span><b>${brl(c.spent)}</b></div><div class="kpi"><span>Ticket médio</span><b>${brl(c.paid.length ? c.spent / c.paid.length : 0)}</b></div><div class="kpi"><span>Cliente desde</span><b>${c.since ? fdate(c.since) : "-"}</b></div></div>
      <div class="btnrow">
        ${phone ? `<a class="btn btn--primary btn--sm" target="_blank" href="${wa(`Olá ${first}! Aqui é da Beach Point.`)}">WhatsApp</a>` : ""}
        ${phone && ab ? `<a class="btn btn--sm btn--warn" target="_blank" href="${wa(`Olá ${first}! Vi que você começou um pedido na Beach Point (${ab.items.map((i) => i.name).join(", ")}). Posso te ajudar a finalizar? Se quiser, te mando um cupom especial.`)}">Recuperar checkout</a>` : ""}
        <a class="btn btn--sm" href="mailto:${esc(c.email)}">E-mail</a>
      </div>
      ${(c.account?.racket_prefs) ? `<section class="osec"><h4>Preferências (Encontre sua raquete)</h4><p>${Object.entries(c.account.racket_prefs).map(([k, v2]) => `<span class="tag">${esc(ATTRS[k]?.opts?.[v2] || v2)}</span>`).join(" ")}</p></section>` : ""}
      <section class="osec"><h4>Recomendado para ${esc(first || "este cliente")}</h4><div class="recs">${recs.map((p) => `<a href="/produto.html?p=${encodeURIComponent(p.slug)}" target="_blank"><img src="${esc(img0(p))}" alt="" /><small>${esc(p.name)}</small><b>${brl(p.price)}</b></a>`).join("")}</div></section>
      <section class="osec form"><h4>Anotações do time</h4>
        <label><span class="label">Etapa</span><select class="input" name="stage">${["lead", "contato feito", "negociando", "cliente", "fiel", "perdido"].map((s) => `<option ${c.stage === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label><span class="label">Etiquetas (separadas por vírgula)</span><input class="input" name="tags" value="${esc(c.tags.join(", "))}" placeholder="ex.: atleta, Londrina, canhoto" /></label>
        <label><span class="label">Notas</span><textarea class="input" name="notes" rows="4" placeholder="Preferências, tamanho, conversa no WhatsApp…">${esc(c.notes)}</textarea></label>
      </section>
      <section class="osec"><h4>Histórico</h4><div class="timeline">${timeline.map((t) => `<div><time>${fdate(t.at, true)}</time><div>${t.html}</div></div>`).join("") || `<p class="hint">Sem eventos.</p>`}</div></section>`,
    actions: [{ label: "Fechar" }, { label: "Salvar anotações", onClick: async (m) => {
      const d = readForm(m);
      const row = { email: c.email, name: c.name, phone: c.phone, stage: d.stage, tags: d.tags.split(",").map((s) => s.trim()).filter(Boolean), notes: d.notes, updated_at: new Date().toISOString() };
      must(await sb.from("crm").upsert(row));
      Object.assign(c, { stage: row.stage, tags: row.tags, notes: row.notes }); redraw(); toast("Cliente atualizado");
    } }]
  });
}

/* =========================================================
   ANALYTICS + MAPA DE CALOR
   ========================================================= */
ROUTES.analytics = async (v) => {
  let days = 30;
  const draw = async () => {
    const a = must(await sb.rpc("admin_analytics", { p_days: days }));
    const labels = (a.daily || []).map((d) => d.day.slice(8) + "/" + d.day.slice(5, 7));
    const f = a.funnel || {};
    const step = (n, of) => (of ? Math.round((n / of) * 100) : 0);
    const scrollTotal = (a.scroll || []).reduce((s, x) => s + x.n, 0);
    const reach = [25, 50, 75, 100].map((d) => ({ k: `${d}% da página`, n: (a.scroll || []).filter((x) => x.depth >= d).reduce((s, x) => s + x.n, 0) }));
    $("#anBody").innerHTML = `
      <div class="kpis">
        <div class="kpi"><span>Visitantes únicos</span><b>${num(a.visitors)}</b><small>${num(a.sessions)} visitas</small></div>
        <div class="kpi"><span>Páginas vistas</span><b>${num(a.pageviews)}</b><small>${a.sessions ? (a.pageviews / a.sessions).toFixed(1) : 0} por visita</small></div>
        <div class="kpi"><span>Tempo médio</span><b>${Math.floor(a.avg_time / 60)}m ${a.avg_time % 60}s</b><small>por visita</small></div>
        <div class="kpi"><span>Rejeição</span><b>${a.bounce}%</b><small>saíram na 1ª página</small></div>
        <div class="kpi kpi--live"><span>Online agora</span><b>${num(a.online)}</b><small>últimos 5 min</small></div>
      </div>
      <section class="card"><h3>Visitantes e páginas vistas</h3>${(a.daily || []).length ? lineChart([{ data: (a.daily || []).map((d) => d.views), color: "#9bd86b", name: "páginas vistas" }, { data: (a.daily || []).map((d) => d.visitors), color: "#428720", name: "visitantes" }], { labels, h: 260 }) + `<p class="legend"><i style="background:#428720"></i>Visitantes <i style="background:#9bd86b"></i>Páginas vistas</p>` : `<div class="empty empty--flat"><b>Sem visitas registradas neste período</b><p>O gráfico aparece assim que o site receber visitas. Suas próprias visitas (com o painel aberto neste navegador) não são contadas.</p></div>`}</section>
      <section class="card"><h3>Funil de compra</h3><div class="funnel">
        ${[["Visitaram o site", f.visit], ["Viram um produto", f.product], ["Adicionaram à sacola", f.cart], ["Abriram o checkout", f.checkout], ["Compraram", f.paid]].map(([l, n], i, arr) => `<div class="funnel__step"><b>${num(n || 0)}</b><span>${l}</span><i style="width:${step(n, f.visit) || 1}%"></i>${i ? `<small>${step(n, arr[i - 1][1])}% da etapa anterior</small>` : ""}</div>`).join("")}
      </div></section>
      <div class="grid2">
        <section class="card"><h3>Páginas mais vistas</h3>${bars((a.pages || []).map((p) => ({ k: p.path, n: p.views })))}</section>
        <section class="card"><h3>De onde vêm as visitas</h3>${bars((a.refs || []).map((r) => ({ k: r.ref, n: r.visits })))}</section>
      </div>
      <section class="card"><h3>Produtos: visualizações, cliques e sacola</h3>
        <table class="table"><thead><tr><th>Produto</th><th>Viram a página</th><th>Clicaram</th><th>Puseram na sacola</th><th>Taxa de sacola</th></tr></thead><tbody>
        ${(a.products || []).map((p) => `<tr><td><div class="who"><img class="thumb" src="${esc(img0(prodBySlug(p.slug)))}" alt="" /><b>${esc(prodBySlug(p.slug)?.name || p.slug)}</b></div></td><td>${num(p.views)}</td><td>${num(p.clicks)}</td><td>${num(p.carts)}</td><td>${p.views ? Math.round((p.carts / p.views) * 100) : 0}%</td></tr>`).join("") || `<tr><td colspan="5" class="hint">Sem dados ainda.</td></tr>`}
        </tbody></table></section>
      <div class="grid3">
        <section class="card"><h3>Dispositivos</h3>${bars((a.devices || []).map((x) => ({ k: { desktop: "Computador", mobile: "Celular", tablet: "Tablet" }[x.k] || x.k, n: x.n })))}</section>
        <section class="card"><h3>Navegadores</h3>${bars(a.browsers || [])}</section>
        <section class="card"><h3>Cidades</h3>${bars(a.cities || [])}</section>
      </div>
      <div class="grid3">
        <section class="card"><h3>Até onde rolam a página</h3>${bars(reach)}<p class="hint">De ${num(scrollTotal)} leituras de página.</p></section>
        <section class="card"><h3>Páginas onde saem do site</h3>${bars((a.exits || []).map((x) => ({ k: x.path, n: x.n })))}</section>
        <section class="card"><h3>O que buscam na loja</h3>${bars((a.searches || []).map((x) => ({ k: x.q, n: x.n })))}</section>
      </div>`;
  };
  const pages = ["/", "/produtos.html", "/produto.html", "/raquete-ideal.html", "/checkout.html", "/sobre.html", "/blog.html", "/contato.html"];
  v.innerHTML = head("Analytics e mapa de calor", "Dados do próprio site, anônimos (sem nome, e-mail ou IP).", `<button class="btn" id="anClear">${ic("trash")} Zerar dados</button><select class="input" id="anDays"><option value="1">Hoje</option><option value="7">7 dias</option><option value="30" selected>30 dias</option><option value="90">90 dias</option></select>`) + `
    <div id="anBody"><div class="loading">Calculando…</div></div>
    <section class="card heat">
      <h3>Mapa de calor</h3>
      <div class="toolbar">
        <select class="input" id="hPage">${pages.map((p) => `<option>${p}</option>`).join("")}</select>
        <select class="input" id="hDev"><option value="desktop">Computador</option><option value="mobile">Celular</option></select>
        <div class="tabs tabs--sm" id="hMode"><button data-m="clicks" class="is-on">Cliques</button><button data-m="moves">Movimento do mouse</button><button data-m="scroll">Rolagem</button><button data-m="attention">Atenção (onde param)</button></div>
        <span class="hint" id="hInfo"></span>
      </div>
      <div class="heat__stage" id="hStage"><iframe id="hFrame" title="Página" scrolling="no"></iframe><canvas id="hCanvas"></canvas></div>
    </section>`;
  $("#anDays").onchange = (e) => { days = +e.target.value; draw(); heat(); };
  $("#anClear").onclick = async () => {
    if (!(await confirmDlg("Zerar todos os dados de analytics?", "Apaga visitas, cliques e mapa de calor registrados até agora (por exemplo, os acessos de teste). Pedidos e clientes não são afetados.", "Zerar"))) return;
    guard(async () => { must(await sb.from("events").delete().gte("id", 0)); await draw(); heat(); }, "Dados de analytics zerados");
  };
  await draw();

  let mode = "clicks", data = null;
  const frame = $("#hFrame"), canvas = $("#hCanvas"), stage = $("#hStage");
  async function heat() {
    const path = $("#hPage").value, dev = $("#hDev").value;
    const w = dev === "mobile" ? 390 : 1440;
    $("#hInfo").textContent = "Carregando…";
    data = must(await sb.rpc("admin_heatmap", { p_path: path, p_days: days, p_device: dev }));
    const scale = Math.min(1, (stage.clientWidth || 900) / w);
    frame.style.width = w + "px";
    frame.style.transform = `scale(${scale})`;
    frame.onload = () => {
      setTimeout(() => {
        const doc = frame.contentDocument;
        const h = Math.min(doc.documentElement.scrollHeight, 16000);
        frame.style.height = h + "px";
        stage.style.height = h * scale + "px";
        canvas.width = w; canvas.height = h;
        canvas.style.width = w * scale + "px"; canvas.style.height = h * scale + "px";
        paint(w, h);
      }, 1800);
    };
    frame.src = (path === "/produto.html" ? `${path}?p=${encodeURIComponent(PRODUCTS.find((p) => p.active)?.slug || "")}&heatmap=1` : `${path}?heatmap=1`);
  }
  function paint(w, h) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    $("#hInfo").textContent = `${num(data.sessions)} visitas · ${num(data.clicks.length)} cliques`;
    if (mode === "clicks" || mode === "moves") {
      const pts = data[mode];
      if (!pts.length) { $("#hInfo").textContent += " · ainda sem dados nesta página"; return; }
      // acumula intensidade em tons de cinza e depois colore
      const r = mode === "clicks" ? 34 : 46;
      pts.forEach(([x, y]) => {
        const g = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
        g.addColorStop(0, "rgba(0,0,0,.22)"); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(x * w - r, y * h - r, r * 2, r * 2);
      });
      const img = ctx.getImageData(0, 0, w, h), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3] / 255;
        if (!a) continue;
        const t = Math.min(1, a * 1.6);
        const [R, G, B] = t < .33 ? [0, 120 + t * 400, 255] : t < .66 ? [(t - .33) * 770, 255, 255 - (t - .33) * 770] : [255, 255 - (t - .66) * 750, 0];
        d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = Math.min(220, 60 + t * 200);
      }
      ctx.putImageData(img, 0, 0);
    }
    if (mode === "scroll") {
      const total = data.scroll.reduce((s, x) => s + x.n, 0) || 1;
      [25, 50, 75, 100].forEach((d, i) => {
        const reached = data.scroll.filter((x) => x.depth >= d).reduce((s, x) => s + x.n, 0) / total;
        const y0 = (i * h) / 4;
        ctx.fillStyle = `hsla(${reached * 120}, 85%, 50%, .28)`;
        ctx.fillRect(0, y0, w, h / 4);
        ctx.fillStyle = "#111"; ctx.font = "bold 28px Montserrat, sans-serif";
        ctx.fillText(`${Math.round(reached * 100)}% chegam até aqui`, 24, y0 + h / 4 - 24);
      });
    }
    if (mode === "attention") {
      const max = Math.max(1, ...data.attention.map((x) => x.secs));
      data.attention.forEach((x) => {
        const y0 = (x.band / 20) * h;
        ctx.fillStyle = `rgba(229, 72, 77, ${(x.secs / max) * 0.55})`;
        ctx.fillRect(0, y0, w, h / 20);
        if (x.secs / max > 0.5) { ctx.fillStyle = "#111"; ctx.font = "bold 22px Montserrat, sans-serif"; ctx.fillText(`${Math.round(x.secs / 60)} min medidos aqui`, w - 300, y0 + h / 40 + 8); }
      });
      if (!data.attention.length) $("#hInfo").textContent += " · ainda sem dados de atenção";
    }
  }
  $("#hPage").onchange = heat; $("#hDev").onchange = heat;
  $("#hMode").onclick = (e) => { const b = e.target.closest("[data-m]"); if (!b) return; $$("#hMode button").forEach((x) => x.classList.toggle("is-on", x === b)); mode = b.dataset.m; if (data && canvas.width) paint(canvas.width, canvas.height); };
  heat();
};

/* inicia */
boot();
