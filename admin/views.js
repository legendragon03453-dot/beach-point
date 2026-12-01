/* rótulo curto da forma de pagamento (inclui o pagamento dividido em 2) */
function payLabel(p) {
  p = p || {};
  if (p.manual) return (p.label || (typeof PAY_METHODS !== "undefined" && PAY_METHODS[p.method]) || "Outro") + (p.installments > 1 ? ` ${p.installments}x` : "");
  if (p.method === "split") return (p.parts || []).map((x) => (x.method === "pix" ? "Pix" : "Cartão")).join(" + ") || "Dividido";
  return (p.method === "pix" ? "Pix" : "Cartão") + (p.installments > 1 ? ` ${p.installments}x` : "");
}
/* =========================================================
   BEACH POINT · PAINEL - visão geral, pedidos e menus
   Todos os números vêm do banco (pedidos e eventos reais).
   ========================================================= */
function csv(name, rows) {
  const s = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + s], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click();
}
const pctDelta = (cur, prev) => {
  if (!prev && !cur) return `<span class="delta">sem variação</span>`;
  if (!prev) return `<span class="delta delta--up">novo</span>`;
  const d = ((cur - prev) / prev) * 100;
  return `<span class="delta ${d >= 0 ? "delta--up" : "delta--down"}">${d >= 0 ? "+" : ""}${d.toFixed(1).replace(".", ",")}%</span>`;
};
const kpi = (icon, label, value, extra = "") => `<div class="kpi"><span class="kpi__ic">${ic(icon)}</span><div><span>${label}</span><b>${value}</b>${extra}</div></div>`;
const custName = (o) => o.customer?.name || o.customer?.email || "Cliente";

/* =========================================================
   VISÃO GERAL
   ========================================================= */
ROUTES.dashboard = async (v) => {
  let days = +(localStorage.getItem("bp_dash_days") || 30);
  const allOrders = must(await sb.from("orders").select("id,number,status,total,subtotal,discount,shipping,items,created_at,customer,address,payment").order("created_at", { ascending: false }).limit(3000));
  const [revPending, revAll] = await Promise.all([
    sb.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending"),
    sb.from("reviews").select("rating").eq("status", "approved").then(must)
  ]);

  const draw = async () => {
    const now = Date.now(), span = days * 864e5;
    const inP = (o, k) => { const t = new Date(o.created_at).getTime(); return k === 0 ? t >= now - span : t >= now - 2 * span && t < now - span; };
    const cur = allOrders.filter((o) => inP(o, 0)), prev = allOrders.filter((o) => inP(o, 1));
    const paid = (l) => l.filter((o) => PAID.includes(o.status));
    const sum = (l) => l.reduce((a, o) => a + Number(o.total), 0);
    const pc = paid(cur), pp = paid(prev);
    const rev = sum(pc), revP = sum(pp);
    const ticket = pc.length ? rev / pc.length : 0, ticketP = pp.length ? revP / pp.length : 0;
    // clientes novos: primeira compra paga dentro do período
    const firstBuy = {};
    paid(allOrders).slice().reverse().forEach((o) => { const e = (o.customer?.email || "").toLowerCase(); if (e && !firstBuy[e]) firstBuy[e] = new Date(o.created_at).getTime(); });
    const newC = Object.values(firstBuy).filter((t) => t >= now - span).length;
    const newCP = Object.values(firstBuy).filter((t) => t >= now - 2 * span && t < now - span).length;
    const an = await sb.rpc("admin_analytics", { p_days: days }).then(must).catch(() => null);
    const conv = an?.sessions ? (pc.length / an.sessions) * 100 : null;

    // série diária (ou por hora quando "hoje")
    const buckets = days === 1
      ? [...Array(24)].map((_, h) => ({ label: `${String(h).padStart(2, "0")}h`, test: (d) => d.toDateString() === new Date().toDateString() && d.getHours() === h }))
      : [...Array(days)].map((_, i) => { const d = new Date(now - (days - 1 - i) * 864e5); return { label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`, test: (x) => x.toDateString() === d.toDateString() }; });
    const salesSeries = buckets.map((b) => pc.filter((o) => b.test(new Date(o.created_at))).reduce((a, o) => a + Number(o.total), 0));

    // mais vendidos / categorias / estados / pagamento
    const prodAgg = {}, catAgg = {}, ufAgg = {};
    pc.forEach((o) => {
      o.items.forEach((i) => {
        prodAgg[i.slug] ||= { slug: i.slug, name: i.name, image: i.image, qty: 0, total: 0 };
        prodAgg[i.slug].qty += i.qty; prodAgg[i.slug].total += i.qty * i.price;
        const c = CATS[prodBySlug(i.slug)?.cat] || "Outros";
        catAgg[c] = (catAgg[c] || 0) + i.qty * i.price;
      });
      const uf = (o.address?.uf || "?").toUpperCase();
      ufAgg[uf] = (ufAgg[uf] || 0) + Number(o.total);
    });
    const best = Object.values(prodAgg).sort((a, b) => b.qty - a.qty);
    const pix = pc.filter((o) => o.payment?.method === "pix"), card = pc.filter((o) => o.payment?.method !== "pix");
    const statusCount = Object.fromEntries(Object.keys(STATUS).map((s) => [s, allOrders.filter((o) => o.status === s).length]));
    const abandoned = cur.filter((o) => o.status === "pending" && now - new Date(o.created_at) > 3600e3);
    const lowStock = PRODUCTS.filter((p) => p.active && p.stock !== null && p.stock <= 3).sort((a, b) => a.stock - b.stock);
    const avgRating = revAll.length ? revAll.reduce((a, r) => a + r.rating, 0) / revAll.length : 0;
    const top = best[0];
    const topP = top && prodBySlug(top.slug);

    $("#dash").innerHTML = `
      <div class="kpis kpis--6">
        ${kpi("dollar", "Faturamento", brl(rev), pctDelta(rev, revP))}
        ${kpi("receipt", "Pedidos pagos", num(pc.length), pctDelta(pc.length, pp.length))}
        ${kpi("cart", "Ticket médio", brl(ticket), pctDelta(ticket, ticketP))}
        ${kpi("userplus", "Clientes novos", num(newC), pctDelta(newC, newCP))}
        ${kpi("users", "Visitantes", an ? num(an.visitors) : "-", `<span class="delta">${an ? num(an.pageviews) + " páginas vistas" : "sem dados"}</span>`)}
        ${kpi("percent", "Conversão", conv === null ? "-" : conv.toFixed(2).replace(".", ",") + "%", `<span class="delta">pedidos pagos / visitas</span>`)}
      </div>

      <div class="dgrid">
        <section class="card dsales">
          <div class="dsales__head"><div><span class="muted">Relatório de vendas</span><b class="big">${brl(rev)}</b>${pctDelta(rev, revP)} <small class="muted">vs. período anterior</small></div>
            <div class="dsales__side"><span><i class="dot dot--live"></i>${num(an?.online || 0)} online agora</span></div></div>
          ${pc.length ? lineChart([{ data: salesSeries, color: "#428720", name: "em vendas" }], { labels: buckets.map((b) => b.label), money: true, h: 250 }) : `<div class="empty empty--flat"><b>Nenhuma venda paga neste período</b><p>Quando entrar o primeiro pedido pago, o gráfico aparece aqui.</p></div>`}
        </section>
        <section class="card dbest">
          ${top ? `<span class="muted">Mais vendido do período</span>
            <div class="dbest__img"><img src="${esc(absImg(top.image) || img0(topP))}" alt="" /></div>
            <b>${esc(top.name)}</b><small>${num(top.qty)} unidades · ${brl(top.total)}</small>
            ${best.slice(1, 4).map((b) => `<div class="mini"><img src="${esc(absImg(b.image))}" alt="" /><span>${esc(b.name)}</span><em>${b.qty}</em></div>`).join("")}`
          : `<span class="muted">Mais vendido do período</span><div class="empty empty--flat"><b>Sem vendas ainda</b><p>O produto campeão aparece aqui.</p></div>`}
        </section>
      </div>

      <div class="dgrid dgrid--2">
        <section class="card"><h3>Últimos pedidos <a href="#pedidos">ver todos</a></h3>
          ${allOrders.length ? `<table class="table table--click table--compact"><thead><tr><th>Pedido</th><th>Cliente</th><th>Data</th><th>Status</th><th>Total</th></tr></thead><tbody>
            ${allOrders.slice(0, 7).map((o) => `<tr onclick="location.hash='pedidos/${o.id}'"><td><b>#${o.number}</b></td><td><div class="who"><span class="av av--sm">${esc(custName(o)[0].toUpperCase())}</span>${esc(custName(o))}</div></td><td>${fdate(o.created_at, true)}</td><td>${pill(o.status)}</td><td><b>${brl(o.total)}</b></td></tr>`).join("")}
          </tbody></table>` : `<div class="empty empty--flat"><b>Nenhum pedido ainda</b></div>`}
        </section>
        <section class="card"><h3>Pedidos por status <small class="muted">todos os tempos</small></h3>
          <div class="statusbars">${Object.entries(STATUS).map(([k, l]) => `<a href="#pedidos" class="statusbar"><span>${l}</span><i><em class="s-${k}" style="width:${allOrders.length ? (statusCount[k] / allOrders.length) * 100 : 0}%"></em></i><b>${statusCount[k]}</b></a>`).join("")}</div>
        </section>
      </div>

      <div class="dgrid dgrid--3">
        <section class="card"><h3>Forma de pagamento</h3>
          ${pc.length ? `<div class="split"><i style="width:${(pix.length / pc.length) * 100}%"></i></div>
            <div class="split__legend"><div><span class="lg lg--a"></span>Pix<b>${pix.length} · ${brl(sum(pix))}</b></div><div><span class="lg lg--b"></span>Cartão<b>${card.length} · ${brl(sum(card))}</b></div></div>` : `<p class="hint">Sem pedidos pagos no período.</p>`}
        </section>
        <section class="card"><h3>Vendas por estado</h3>${bars(Object.entries(ufAgg).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n).slice(0, 6), { money: true })}</section>
        <section class="card"><h3>Categorias que mais vendem</h3>${bars(Object.entries(catAgg).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n).slice(0, 6), { money: true })}</section>
      </div>

      <div class="dgrid dgrid--3">
        <section class="card"><h3>Checkouts abandonados</h3>
          <b class="big">${num(abandoned.length)}</b><p class="muted">${brl(sum(abandoned))} deixados no caminho neste período</p>
          ${abandoned.length ? `<a class="btn btn--sm" href="#crm">${ic("chat")} Recuperar no CRM</a>` : ""}
        </section>
        <section class="card"><h3>Estoque baixo</h3>
          ${lowStock.length ? lowStock.slice(0, 5).map((p) => `<a class="mini" href="#produtos/editar/${encodeURIComponent(p.slug)}"><img src="${esc(img0(p))}" alt="" /><span>${esc(p.name)}</span><em class="${p.stock === 0 ? "is-zero" : ""}">${p.stock}</em></a>`).join("") : `<p class="hint">Nenhum produto com 3 unidades ou menos (produtos sem controle de estoque não entram).</p>`}
        </section>
        <section class="card"><h3>Avaliações</h3>
          <b class="big">${revAll.length ? avgRating.toFixed(1).replace(".", ",") : "-"}</b>${revAll.length ? starsSvg(Math.round(avgRating)) : ""}
          <p class="muted">${num(revAll.length)} publicadas${revPending.count ? ` · <a class="link" href="#avaliacoes">${revPending.count} esperando aprovação</a>` : ""}</p>
        </section>
      </div>

      ${an ? `<div class="dgrid dgrid--2">
        <section class="card"><h3>Funil de compra <a href="#analytics">analytics</a></h3>
          <div class="funnel funnel--mini">${[["Visitas", an.funnel?.visit], ["Viram produto", an.funnel?.product], ["Sacola", an.funnel?.cart], ["Checkout", an.funnel?.checkout], ["Compraram", an.funnel?.paid]].map(([l, n]) => `<div class="funnel__step"><b>${num(n || 0)}</b><span>${l}</span><i style="width:${an.funnel?.visit ? Math.max(2, ((n || 0) / an.funnel.visit) * 100) : 2}%"></i></div>`).join("")}</div>
        </section>
        <section class="card"><h3>De onde vêm as visitas</h3>${bars((an.refs || []).map((r) => ({ k: r.ref, n: r.visits })).slice(0, 6))}</section>
      </div>` : ""}`;
  };
  v.innerHTML = head("Visão geral", "Números reais da loja, comparados com o período anterior de mesmo tamanho.", `<div class="tabs tabs--inline" id="dDays">${[[1, "Hoje"], [7, "7 dias"], [30, "30 dias"], [90, "90 dias"]].map(([d, l]) => `<button data-d="${d}" class="${d === days ? "is-on" : ""}">${l}</button>`).join("")}</div>`) + `<div id="dash"><div class="loading">Calculando…</div></div>`;
  $("#dDays").onclick = (e) => { const b = e.target.closest("[data-d]"); if (!b) return; days = +b.dataset.d; localStorage.setItem("bp_dash_days", days); $$("#dDays button").forEach((x) => x.classList.toggle("is-on", x === b)); draw(); };
  await draw();
};

/* =========================================================
   PEDIDOS (em linha ou grade) + ficha do cliente
   ========================================================= */
ROUTES.pedidos = async (v, [openId]) => {
  const all = must(await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(1000));
  let st = { status: "", q: "" }, shown = all;
  const tagOf = (o) => `${isManual(o) ? `<span class="otag">manual</span>` : ""}${sellerOf(o) ? `<span class="otag otag--seller">${esc(sellerOf(o).name)}</span>` : ""}`;
  const thumbs = (o) => `<div class="thumbs">${o.items.slice(0, 3).map((i) => `<img src="${esc(absImg(i.image))}" alt="" title="${esc(i.qty + "x " + i.name)}" />`).join("")}${o.items.length > 3 ? `<span>+${o.items.length - 3}</span>` : ""}</div>`;
  const draw = () => {
    const q = slugify(st.q);
    const list = all.filter((o) => (!st.status || o.status === st.status) && (!q || slugify(`${o.number} ${o.customer?.name} ${o.customer?.email} ${o.customer?.cpf} ${o.customer?.phone} ${o.address?.city}`).includes(q)));
    shown = list;
    const mode = viewMode("pedidos");
    $("#oList").className = mode === "grid" ? "ogrid" : "card card--flush";
    $("#oList").innerHTML = !list.length ? `<div class="empty">Nenhum pedido.</div>` : mode === "grid"
      ? list.map((o) => `
        <article class="ocard2" data-o="${o.id}">
          <header><b>#${o.number}</b>${tagOf(o)}${pill(o.status)}</header>
          <button class="who who--btn" data-cust="${esc(o.customer?.email || "")}"><span class="av">${esc(custName(o)[0].toUpperCase())}</span><div><b>${esc(custName(o))}</b><small>${esc(o.customer?.email || "")}</small></div></button>
          <div class="ocard2__info"><span>${ic("chat")}${esc(o.customer?.phone || "-")}</span><span>${ic("pin")}${o.address?.pickup ? "Retirada na loja" : `${esc(o.address?.city || "-")}/${esc(o.address?.uf || "")}`}</span><span>${ic("card")}${payLabel(o.payment)}</span><span>${ic("truck")}${esc(o.shipping_service?.name || "-")}</span></div>
          ${thumbs(o)}
          <footer><small>${fdate(o.created_at, true)}</small><b>${brl(o.total)}</b></footer>
        </article>`).join("")
      : `<table class="table table--click"><thead><tr><th>Pedido</th><th>Cliente</th><th>Contato</th><th>Entrega</th><th>Itens</th><th>Pagamento</th><th>Status</th><th>Total</th></tr></thead><tbody>
        ${list.map((o) => `<tr data-o="${o.id}">
          <td><b>#${o.number}</b>${tagOf(o)}<small>${fdate(o.created_at, true)}</small></td>
          <td><button class="who who--btn" data-cust="${esc(o.customer?.email || "")}"><span class="av av--sm">${esc(custName(o)[0].toUpperCase())}</span><div><b>${esc(custName(o))}</b><small>${esc(o.customer?.email || "")}</small></div></button></td>
          <td>${esc(o.customer?.phone || "-")}<small>CPF ${esc(o.customer?.cpf || "-")}</small></td>
          <td>${o.address?.pickup ? "Retirada" : `${esc(o.address?.city || "-")}/${esc(o.address?.uf || "")}`}<small>${o.address?.pickup ? "na loja" : esc(o.shipping_service?.name || "")}${o.tracking ? " · " + esc(o.tracking) : ""}</small></td>
          <td>${thumbs(o)}</td>
          <td>${payLabel(o.payment)}</td>
          <td>${pill(o.status)}</td><td><b>${brl(o.total)}</b></td></tr>`).join("")}
        </tbody></table>`;
  };
  const counts = Object.fromEntries(Object.keys(STATUS).map((s) => [s, all.filter((o) => o.status === s).length]));
  v.innerHTML = head("Pedidos", `${all.length} pedidos`, `${viewToggle("pedidos")}<button class="btn" id="oPrint" title="Imprime os pedidos da lista atual (filtro e busca)">${ic("file")} Imprimir</button><button class="btn" id="oCsv">${ic("upload")} Exportar CSV</button><button class="btn" id="oLink">${ic("link")} Link de carrinho</button><button class="btn btn--primary" id="oNew">${ic("plus")} Novo pedido</button>`) + `
    <div class="tabs">${[["", `Todos (${all.length})`], ...Object.entries(STATUS).map(([k, l]) => [k, `${l} (${counts[k]})`])].map(([k, l]) => `<button data-s="${k}" class="${k === "" ? "is-on" : ""}">${l}</button>`).join("")}</div>
    <div class="toolbar"><div class="searchbox">${ic("search")}<input class="input" placeholder="Buscar por número, nome, e-mail, CPF, telefone ou cidade" id="oQ" /></div></div>
    <div id="oList"></div>`;
  draw();
  v.addEventListener("viewchange", draw);
  $(".tabs", v).onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; $$(".tabs button", v).forEach((x) => x.classList.toggle("is-on", x === b)); st.status = b.dataset.s; draw(); };
  $("#oQ").oninput = debounce((e) => { st.q = e.target.value; draw(); });
  $("#oList").onclick = async (e) => {
    const c = e.target.closest("[data-cust]");
    if (c) { e.stopPropagation(); return customerPopup(c.dataset.cust); }
    const r = e.target.closest("[data-o]"); if (r) openOrder(all.find((o) => o.id === r.dataset.o), draw);
  };
  $("#oNew").onclick = () => newOrder((id) => { location.hash = "#pedidos/" + id; });
  $("#oLink").onclick = () => cartLink();
  $("#oPrint").onclick = async () => { if (shown.length > 1 && !(await confirmDlg("Imprimir pedidos", `Imprimir os ${shown.length} pedidos da lista atual (um por folha)? Para imprimir só um, abra o pedido e use o botão Imprimir.`, "Imprimir", false))) return; printOrders(shown); };
  $("#oCsv").onclick = () => csv("pedidos.csv", [["Pedido", "Data", "Status", "Cliente", "E-mail", "Telefone", "CPF", "Rua", "Número", "Bairro", "Cidade", "UF", "CEP", "Itens", "Subtotal", "Desconto", "Frete", "Total", "Pagamento", "Cupom", "Rastreio", "Canal", "Vendedor", "Comissão"], ...all.map((o) => [o.number, fdate(o.created_at, true), STATUS[o.status], o.customer?.name, o.customer?.email, o.customer?.phone, o.customer?.cpf, o.address?.street, o.address?.number, o.address?.district, o.address?.city, o.address?.uf, o.address?.cep, o.items.map((i) => `${i.qty}x ${i.name}${i.variant ? ` (${i.variant_label || "Variação"}: ${i.variant})` : ""}`).join(" | "), o.subtotal, o.discount, o.shipping, o.total, payLabel(o.payment), o.coupon, o.tracking, isManual(o) ? "Manual" : "Site", sellerOf(o)?.name || "", sellerOf(o) ? commOf(o) : ""])]);
  if (openId) { const o = all.find((x) => x.id === openId); if (o) openOrder(o, draw); }
};
/** Abre a ficha completa do cliente (mesma do CRM). */
async function customerPopup(email) {
  if (!email) return toast("Pedido sem e-mail do cliente", "err");
  const all = await buildCustomers();
  const c = all.find((x) => x.email === email.toLowerCase());
  if (c) openCustomer(c, () => {});
}
async function openOrder(o, redraw) {
  const c = o.customer || {}, a = o.address || {}, p = o.payment || {};
  await loadSellers().catch(() => (SELLERS = SELLERS || []));
  const sel = sellerOf(o);
  const phone = (c.phone || "").replace(/\D/g, "");
  modal({
    title: `Pedido #${o.number}`, side: true,
    body: `
      <div class="ostat">${pill(o.status)}${isManual(o) ? `<span class="otag">manual · ${esc(c.meta?.by || "")}</span>` : ""}<span>${fdate(o.created_at, true)}</span><span class="ostat__act"><button type="button" class="btn btn--sm" data-edit>${ic("pen")} Editar</button><button type="button" class="btn btn--sm" data-print>${ic("file")} Imprimir</button></span></div>
      ${(c.meta?.edits || []).length ? `<p class="hint">Editado por ${esc(c.meta.edits.at(-1).by)} em ${fdate(c.meta.edits.at(-1).at, true)}${c.meta.edits.length > 1 ? ` (${c.meta.edits.length} edições)` : ""}</p>` : ""}
      <section class="osec"><h4>Itens</h4>${o.items.map((i) => `<div class="oitem"><img src="${esc(absImg(i.image))}" alt="" /><span><b>${esc(i.name)}</b>${i.variant ? `<small class="oitem__var">${esc(i.variant_label || "Variação")}: <b>${esc(i.variant)}</b></small>` : ""}<small>${i.qty} × ${brl(i.price)}</small></span><strong>${brl(i.qty * i.price)}</strong></div>`).join("")}
        <dl class="ototal"><dt>Subtotal</dt><dd>${brl(o.subtotal)}</dd><dt>Descontos${o.coupon ? ` (${esc(o.coupon)})` : ""}</dt><dd>− ${brl(o.discount)}</dd><dt>Frete ${o.shipping_service ? `(${esc(o.shipping_service.name)}${o.shipping_service.days ? `, ${o.shipping_service.days} dias` : ""})` : ""}</dt><dd>${brl(o.shipping)}</dd><dt><b>Total</b></dt><dd><b>${brl(o.total)}</b></dd></dl></section>
      <section class="osec"><h4>Cliente</h4>
        <button class="who who--btn who--card" data-cust="${esc(c.email || "")}"><span class="av">${esc((c.name || "?")[0].toUpperCase())}</span><div><b>${esc(c.name)}</b><small>${[c.email, c.phone, c.cpf ? "CPF " + c.cpf : ""].filter(Boolean).map(esc).join(" · ")}</small></div>${ic("right")}</button>
        <div class="btnrow">${phone ? `<a class="btn btn--sm" target="_blank" href="https://wa.me/55${phone.replace(/^55/, "")}?text=${encodeURIComponent(`Olá ${(c.name || "").split(" ")[0]}! Aqui é da Beach Point, sobre o seu pedido #${o.number}.`)}">${ic("chat")} WhatsApp</a>` : ""}<a class="btn btn--sm" href="mailto:${esc(c.email)}?subject=${encodeURIComponent("Seu pedido Beach Point #" + o.number)}">${ic("mail")} E-mail</a></div></section>
      <section class="osec"><h4>Entrega</h4><p>${a.pickup ? "<b>Retirada na loja</b>" : `${esc(a.street)}, ${esc(a.number)} ${esc(a.complement || "")}<br>${esc(a.district)} · ${esc(a.city)}/${esc(a.uf)} · CEP ${esc(a.cep)}`}</p></section>
      <section class="osec"><h4>Pagamento</h4><p>${p.method === "split"
        ? `Pagamento dividido em 2:<br>${(p.parts || []).map((x) => `${x.n}º · ${x.method === "pix" ? "Pix" : "Cartão"}${x.installments > 1 ? ` em ${x.installments}x` : ""} · <b>${brl(x.amount)}</b> · ${["approved", "authorized"].includes(x.status) ? "✅ aprovado" : x.status === "rejected" ? "❌ recusado" : x.status === "in_process" ? "em análise" : "aguardando"}${x.payment_id ? ` (MP ${esc(x.payment_id)})` : ""}`).join("<br>")}`
        : p.manual && !o.mp_payment_id ? `${esc(payLabel(p))} · lançado no painel<br>${PAID.includes(o.status) ? "Pagamento confirmado" : "Ainda sem pagamento"}`
        : `${p.manual ? esc(payLabel(p)) : p.method === "pix" ? "Pix" : "Cartão de crédito"}${!p.manual && p.installments > 1 ? ` em ${p.installments}x` : ""} · Mercado Pago ${esc(o.mp_payment_id || "")}<br>${p.status ? `Situação no Mercado Pago: <b>${esc(p.status)}</b> (${esc(p.detail || "")})` : "Ainda sem pagamento"}`}</p>
        ${PAID.includes(o.status) || o.status === "refunded" || p.method === "split" ? "" : `<div class="btnrow">${p.link ? `<button type="button" class="btn btn--sm" data-paylink="${esc(p.link)}">${ic("link")} Ver link de pagamento</button>` : ""}<button type="button" class="btn btn--sm" data-newlink="pix">${ic("plus")} Link Pix</button><button type="button" class="btn btn--sm" data-newlink="card">${ic("plus")} Link cartão</button></div>`}</section>
      <section class="osec"><h4>Vendedor</h4>
        <select class="input" name="seller">${sellerOptions(sel?.id || "")}${sel && !(SELLERS || []).some((s) => s.id === sel.id) ? `<option value="${esc(sel.id)}" selected>${esc(sel.name)} (removido)</option>` : ""}</select>
        ${sel ? `<p class="hint">Comissão de ${num(sel.rate)}% sobre ${brl(commBase(o))}: <b>${brl(commOf(o))}</b>${PAID.includes(o.status) ? "" : " (conta quando o pedido estiver pago)"}</p>` : ""}</section>
      <section class="osec form"><h4>Atualizar</h4>
        <label><span class="label">Status</span><select class="input" name="status">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label><span class="label">Código de rastreio</span><input class="input" name="tracking" value="${esc(o.tracking)}" placeholder="Ex.: AA123456789BR" /></label>
        <label><span class="label">Observações internas</span><textarea class="input" name="notes" rows="3">${esc(o.notes)}</textarea></label>
        ${o.bling_id ? `<p class="hint">No Bling: pedido ${esc(o.bling_id)}</p>` : `<button type="button" class="btn btn--sm" data-bling>Enviar para o Bling</button>`}
      </section>`,
    actions: [{ label: "Fechar" }, { label: "Salvar", onClick: async (m) => {
      const d = readForm(m);
      const patch = { status: d.status, tracking: d.tracking || null, notes: d.notes || null };
      const wasPaid = PAID.includes(o.status);
      must(await sb.from("orders").update(patch).eq("id", o.id));
      Object.assign(o, patch);
      if ((d.seller || "") !== (sel?.id || "")) { const r = await api("order_seller", { id: o.id, seller_id: d.seller || null }); o.customer = r.customer; }
      // pedido manual que virou pago agora: baixa o estoque
      if (!wasPaid && PAID.includes(d.status) && isManual(o)) await api("manual_paid", { id: o.id }).catch((e) => toast(e.message, "err"));
      redraw(); badges(); toast("Pedido atualizado");
    } }],
    onOpen: (m, close) => {
      $("[data-edit]", m)?.addEventListener("click", () => { close(); newOrder((u) => { Object.assign(o, u); redraw(); openOrder(o, redraw); }, o); });
      $("[data-bling]", m)?.addEventListener("click", () => guard(() => api("bling_push", { id: o.id }), "Pedido enviado ao Bling"));
      $("[data-cust]", m)?.addEventListener("click", (e) => customerPopup(e.currentTarget.dataset.cust));
      $("[data-print]", m)?.addEventListener("click", () => printOrders([o]));
      const share = (url) => shareLink({ title: `Link de pagamento · Pedido #${o.number}`, url, phone: c.phone, text: `Olá ${(c.name || "").split(" ")[0]}! Segue o link para pagar o seu pedido #${o.number} da Beach Point (${brl(o.total)}):` });
      $("[data-paylink]", m)?.addEventListener("click", (e) => share(e.currentTarget.dataset.paylink));
      $$("[data-newlink]", m).forEach((b) => b.addEventListener("click", () => guard(async () => { const r = await api("order_link", { id: o.id, method: b.dataset.newlink }); o.payment = { ...(o.payment || {}), link: r.url }; share(r.url); })));
    }
  });
}

/* =========================================================
   MENUS E FAQ (grade: clique em um para abrir)
   ========================================================= */
ROUTES.menus = async (v, [open]) => {
  const [mega, cats, faq] = await Promise.all([content.get("mega"), content.get("categories"), content.get("faq", [])]);
  const MEGA_L = { lancamentos: "Lançamentos", raquetes: "Raquetes", acessorios: "Acessórios", vestuario: "Vestuário", mochilas: "Mochilas & Raqueteiras", black: "Black November" };
  const toList = (links) => (links || []).map(([label, url]) => ({ label, url }));
  if (!open) {
    v.innerHTML = head("Menus e FAQ", "Clique em um card para editar.") + `
      <div class="mgrid2">
        ${Object.entries(MEGA_L).map(([k, l]) => `<a class="menucard" href="#menus/${k}">
          <span class="menucard__tag">Menu do topo</span><b>${l}</b>
          <small>${(mega[k]?.links || []).length} links · ${(mega[k]?.items || []).length} produtos</small>
          <div class="thumbs">${(mega[k]?.items || []).slice(0, 4).map((s) => `<img src="${esc(img0(prodBySlug(s)))}" alt="" />`).join("")}</div>
          <ul>${(mega[k]?.links || []).slice(0, 4).map(([t]) => `<li>${esc(t)}</li>`).join("")}</ul></a>`).join("")}
        <a class="menucard menucard--alt" href="#menus/categorias"><span class="menucard__tag">Home</span><b>Balões de categorias</b><small>${Object.keys(cats).length} categorias</small><div class="thumbs">${Object.values(cats).flatMap((c) => c.items || []).slice(0, 4).map((s) => `<img src="${esc(img0(prodBySlug(s)))}" alt="" />`).join("")}</div></a>
        <a class="menucard menucard--alt" href="#menus/faq"><span class="menucard__tag">Home e Contato</span><b>Perguntas frequentes</b><small>${faq.length} perguntas</small><ul>${faq.slice(0, 3).map((f) => `<li>${esc(f.q)}</li>`).join("")}</ul></a>
      </div>`;
    return;
  }
  const back = `<a class="btn" href="#menus">${ic("back")} Todos os menus</a>`;
  if (MEGA_L[open]) {
    v.innerHTML = head(`Menu "${MEGA_L[open]}"`, "Links da coluna verde e produtos em destaque do mega menu.", back) + `
      <form class="form" id="f"><section class="card"><div class="fgrid">
        <label><span class="label">Título no menu aberto</span><input class="input" name="title" value="${esc(mega[open]?.title)}" /></label>
        <label><span class="label">Etiqueta (ex.: Novo)</span><input class="input" name="tag" value="${esc(mega[open]?.tag)}" /></label></div>
        ${listField("links", toList(mega[open]?.links), [{ k: "label", label: "Texto" }, { k: "url", label: "Link", ph: "produtos.html?cat=…" }], { label: "Links", addLabel: "+ Link" })}
        ${productsField("items", mega[open]?.items || [], "Produtos em destaque (até 4)")}
        <div class="btnrow"><button class="btn btn--primary">Salvar menu</button></div></section></form>`;
    $("#f").onsubmit = (e) => { e.preventDefault(); const d = readForm(e.target); guard(() => content.set("mega", { ...mega, [open]: { ...mega[open], title: d.title, tag: d.tag || undefined, links: d.links.filter((x) => x.label).map((x) => [x.label, x.url]), items: d.items } }), "Menu salvo"); };
  } else if (open === "categorias") {
    v.innerHTML = head("Balões de categorias", "Produtos que aparecem quando passam o mouse na barra de categorias da home.", back) + `
      <form class="form" id="f"><section class="card">${Object.entries(cats).map(([k, c]) => `<div class="catrow"><b>${esc(c.label)}</b>${productsField(`cat_${k}`, c.items || [], "")}</div>`).join("")}
      <button class="btn btn--primary">Salvar categorias</button></section></form>`;
    $("#f").onsubmit = (e) => { e.preventDefault(); const d = readForm(e.target); guard(() => content.set("categories", Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, { ...c, items: d[`cat_${k}`] }]))), "Categorias salvas"); };
  } else if (open === "faq") {
    v.innerHTML = head("Perguntas frequentes", "Aparecem na home e na página de contato.", back) + `
      <form class="form" id="f"><section class="card">${listField("faq", faq, [{ k: "q", label: "Pergunta", wide: true }, { k: "a", label: "Resposta", type: "textarea" }], { addLabel: "+ Pergunta" })}
      <button class="btn btn--primary">Salvar perguntas</button></section></form>`;
    $("#f").onsubmit = (e) => { e.preventDefault(); const d = readForm(e.target); guard(() => content.set("faq", d.faq.filter((x) => x.q)), "Perguntas salvas"); };
  }
};
