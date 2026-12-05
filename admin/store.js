/* =========================================================
   BEACH POINT · PAINEL - loja
   ========================================================= */
const STATUS = { pending: "Aguardando pagamento", paid: "Pago", preparing: "Em separação", shipped: "Enviado", delivered: "Entregue", canceled: "Cancelado", refunded: "Reembolsado" };
const PAID = ["paid", "preparing", "shipped", "delivered"];
const starsSvg = (n) => `<span class="stars-svg" title="${n} de 5">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? "on" : ""}"><path d="${ICONS.star}"/></svg>`).join("")}</span>`;
const pill = (s) => `<span class="pill pill--${s}">${STATUS[s] || s}</span>`;

/* =========================================================
   CUPONS E OFERTAS
   ========================================================= */
ROUTES.cupons = async (v) => {
  const [list, rules] = await Promise.all([sb.from("coupons").select("*").order("created_at", { ascending: false }).then(must), api("coupon_rules").catch(() => ({}))]);
  const ruleOf = (c) => rules[c.code] || {};
  const scope = (c) => { const r = ruleOf(c), n = r.products?.length || 0; return `${n ? (n === 1 ? esc(prodBySlug(r.products[0])?.name || r.products[0]) : n + " produtos") : "Todos os produtos"}${r.first_purchase ? `<br><span class="pill pill--pending">Só 1ª compra</span>` : ""}`; };
  const offers = await content.get("home");
  const TYPE = { percent: "% de desconto", fixed: "R$ de desconto", shipping: "Frete grátis" };
  v.innerHTML = head("Cupons e ofertas", "Cupons valem no checkout: o cliente digita o código e o desconto aparece na hora, item por item. Você escolhe quais produtos o cupom cobre e se é só para a primeira compra. Para colocar um produto em oferta, preencha o \"preço antigo\" dele em Produtos.", `<button class="btn btn--primary" id="cNew">${ic("plus")} Novo cupom</button>`) + `
    <div class="card card--flush"><table class="table"><thead><tr><th>Código</th><th>Desconto</th><th>Vale para</th><th>Pedido mínimo</th><th>Usos</th><th>Validade</th><th>Ativo</th><th></th></tr></thead><tbody>
      ${list.map((c) => `<tr data-c="${esc(c.code)}"><td><b class="code">${esc(c.code)}</b><small>${esc(c.description || "")}</small></td><td>${c.type === "percent" ? c.value + "%" : c.type === "fixed" ? brl(c.value) : "Frete grátis"}</td><td>${scope(c)}</td><td>${c.min_order > 0 ? brl(c.min_order) : "-"}</td><td>${c.uses}${c.max_uses ? " / " + c.max_uses : ""}</td><td>${c.ends_at ? "até " + fdate(c.ends_at) : "sem prazo"}</td><td>${c.active ? `<span class="pill pill--paid">Ativo</span>` : `<span class="pill">Pausado</span>`}</td><td><button class="btn btn--sm" data-ed>Editar</button></td></tr>`).join("") || `<tr><td colspan="8" class="hint">Nenhum cupom.</td></tr>`}
    </tbody></table></div>
    <section class="card"><h3>Seção "Ofertas" da página inicial</h3>
      <form class="form" id="offForm">
        <label class="check"><input type="checkbox" name="active" ${offers.offers?.active ? "checked" : ""} /> Mostrar a seção de ofertas na home</label>
        <label><span class="label">Título</span><input class="input" name="title" value="${esc(offers.offers?.title || "OFERTAS DA SEMANA")}" /></label>
        ${productsField("items", offers.offers?.items || [], "Produtos em oferta (na ordem)")}
        <button class="btn btn--primary" type="submit">Salvar ofertas</button>
      </form>
    </section>`;
  const edit = (c) => modal({
    title: c ? "Editar cupom" : "Novo cupom",
    body: `<form class="form fgrid">
      <label><span class="label">Código</span><input class="input code" name="code" value="${esc(c?.code)}" ${c ? "readonly" : ""} placeholder="EX.: VERAO10" /></label>
      <label><span class="label">Tipo</span><select class="input" name="type">${Object.entries(TYPE).map(([k, l]) => `<option value="${k}" ${c?.type === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label><span class="label">Valor (% ou R$)</span><input class="input" type="number" step="0.01" name="value" value="${c?.value ?? 10}" /></label>
      <label><span class="label">Pedido mínimo (R$)</span><input class="input" type="number" step="0.01" name="min_order" value="${c?.min_order ?? 0}" /></label>
      <label><span class="label">Limite de usos (vazio = ilimitado)</span><input class="input" type="number" name="max_uses" value="${c?.max_uses ?? ""}" /></label>
      <label><span class="label">Começa em</span><input class="input" type="date" name="starts_at" value="${c?.starts_at?.slice(0, 10) || ""}" /></label>
      <label><span class="label">Termina em</span><input class="input" type="date" name="ends_at" value="${c?.ends_at?.slice(0, 10) || ""}" /></label>
      <label class="span2"><span class="label">Descrição interna</span><input class="input" name="description" value="${esc(c?.description)}" /></label>
      <div class="span2">${productsField("products", (c && ruleOf(c).products) || [], "Produtos do cupom (deixe vazio para valer em todos)")}</div>
      <label class="check span2"><input type="checkbox" name="first_purchase" ${c && ruleOf(c).first_purchase ? "checked" : ""} /> Só na primeira compra (quem já comprou na loja não consegue usar)</label>
      <label class="check"><input type="checkbox" name="active" ${c?.active !== false ? "checked" : ""} /> Ativo</label>
    </form>`,
    actions: [...(c ? [{ label: "Excluir", cls: "btn--danger", onClick: async () => { if (!(await confirmDlg("Excluir cupom?", "Ele deixa de funcionar na hora.", "Excluir"))) return false; must(await sb.from("coupons").delete().eq("code", c.code)); await api("coupon_rule_save", { code: c.code, products: [], first_purchase: false }).catch(() => {}); route(); } }] : []), { label: "Cancelar" }, { label: "Salvar", onClick: async (m) => {
      const d = readForm(m);
      const row = { code: (d.code || "").trim().toUpperCase().replace(/\s+/g, ""), type: d.type, value: d.value || 0, min_order: d.min_order || 0, max_uses: d.max_uses, starts_at: d.starts_at || null, ends_at: d.ends_at ? d.ends_at + "T23:59:59-03:00" : null, description: d.description, active: d.active };
      if (!row.code) throw new Error("Defina o código.");
      must(await sb.from("coupons").upsert(row));
      await api("coupon_rule_save", { code: row.code, products: d.products || [], first_purchase: !!d.first_purchase });
      toast("Cupom salvo"); route();
    } }]
  });
  $("#cNew").onclick = () => edit(null);
  $$("[data-ed]", v).forEach((b) => (b.onclick = () => edit(list.find((c) => c.code === b.closest("[data-c]").dataset.c))));
  $("#offForm").onsubmit = (e) => { e.preventDefault(); const d = readForm(e.target); guard(async () => { const h = await content.get("home"); h.offers = { active: d.active, title: d.title, items: d.items }; await content.set("home", h); }, "Ofertas atualizadas na home"); };
};

/* =========================================================
   AVALIAÇÕES
   ========================================================= */
ROUTES.avaliacoes = async (v) => {
  const store = await content.get("store");
  let status = "pending";
  const draw = async () => {
    const list = must(await sb.from("reviews").select("*").eq("status", status).order("created_at", { ascending: false }).limit(200));
    $("#rvList").innerHTML = list.map((r) => {
      const p = prodBySlug(r.product_slug);
      return `<article class="card rvc" data-r="${r.id}">
        <div class="rvc__prod"><img src="${esc(img0(p))}" alt="" /><span>${esc(p?.name || r.product_slug)}</span></div>
        <div class="rvc__head"><b>${esc(r.name)}</b>${starsSvg(r.rating)}${r.verified ? `<span class="tag tag--ok">Compra verificada</span>` : ""}${r.fit ? `<span class="tag">Caimento: ${r.fit}</span>` : ""}<small>${fdate(r.created_at, true)} · ${r.helpful} acharam útil</small></div>
        ${r.title ? `<h4>${esc(r.title)}</h4>` : ""}<p>${esc(r.body)}</p>
        ${r.photos.length ? `<div class="rvc__photos">${r.photos.map((s) => `<a href="${esc(s)}" target="_blank"><img src="${esc(s)}" alt="" /></a>`).join("")}</div>` : ""}
        <label class="form"><span class="label">Resposta da loja (aparece abaixo da avaliação)</span><textarea class="input" rows="2" data-reply>${esc(r.reply)}</textarea></label>
        <div class="btnrow">
          ${status !== "approved" ? `<button class="btn btn--primary btn--sm" data-st="approved">Aprovar</button>` : ""}
          ${status !== "rejected" ? `<button class="btn btn--sm" data-st="rejected">Recusar</button>` : ""}
          <button class="btn btn--sm" data-save-reply>Salvar resposta</button>
          <button class="btn btn--sm btn--danger" data-del>Excluir</button>
        </div>
      </article>`;
    }).join("") || `<div class="empty"><b>Nada por aqui</b><p>${status === "pending" ? "Nenhuma avaliação esperando aprovação." : "Nenhuma avaliação nesta lista."}</p></div>`;
  };
  v.innerHTML = head("Avaliações e comentários", "Clientes avaliam os produtos com nota, texto e fotos. Você aprova, responde ou recusa.") + `
    <div class="toolbar"><div class="tabs"><button data-s="pending" class="is-on">Pendentes</button><button data-s="approved">Publicadas</button><button data-s="rejected">Recusadas</button></div>
      <label class="check"><input type="checkbox" id="autoAp" ${store.reviews_auto_approve ? "checked" : ""} /> Publicar automaticamente (sem revisão)</label></div>
    <div id="rvList" class="rvgrid"></div>`;
  await draw();
  $(".tabs", v).onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; $$(".tabs button", v).forEach((x) => x.classList.toggle("is-on", x === b)); status = b.dataset.s; draw(); };
  $("#autoAp").onchange = (e) => guard(async () => content.set("store", { ...(await content.get("store")), reviews_auto_approve: e.target.checked }), e.target.checked ? "Avaliações serão publicadas na hora" : "Avaliações passam por revisão");
  $("#rvList").onclick = async (e) => {
    const c = e.target.closest("[data-r]"); if (!c) return;
    const id = c.dataset.r;
    const stb = e.target.closest("[data-st]");
    if (stb) return guard(async () => { must(await sb.from("reviews").update({ status: stb.dataset.st, reply: $("[data-reply]", c).value || null }).eq("id", id)); c.remove(); badges(); }, stb.dataset.st === "approved" ? "Avaliação publicada" : "Avaliação recusada");
    if (e.target.closest("[data-save-reply]")) return guard(async () => must(await sb.from("reviews").update({ reply: $("[data-reply]", c).value || null }).eq("id", id)), "Resposta salva");
    if (e.target.closest("[data-del]") && (await confirmDlg("Excluir avaliação?", "Essa ação não pode ser desfeita.", "Excluir"))) guard(async () => { must(await sb.from("reviews").delete().eq("id", id)); c.remove(); badges(); }, "Avaliação excluída");
  };
};

/* =========================================================
   BIBLIOTECA DE MÍDIA
   ========================================================= */
ROUTES.midia = async (v) => {
  const folders = ["geral", "produtos", "blog", "site"];
  let folder = "geral";
  const draw = async () => {
    const files = must(await sb.storage.from("media").list(folder, { limit: 500, sortBy: { column: "created_at", order: "desc" } })).filter((f) => f.id);
    $("#mGrid").innerHTML = files.map((f) => { const url = sb.storage.from("media").getPublicUrl(`${folder}/${f.name}`).data.publicUrl; return `<figure class="mcard"><img src="${esc(url)}" loading="lazy" alt="" /><figcaption><small>${esc(f.name)}</small><span>${Math.round((f.metadata?.size || 0) / 1024)} KB</span><button class="btn btn--sm" data-copy="${esc(url)}">Copiar link</button><button class="icon" data-rm="${esc(f.name)}" title="Excluir">${ic("trash")}</button></figcaption></figure>`; }).join("") || `<p class="hint">Pasta vazia.</p>`;
  };
  v.innerHTML = head("Biblioteca de mídia", "Imagens enviadas pelo painel (otimizadas em WebP).", `<label class="btn btn--primary">${ic("upload")} Enviar imagens<input type="file" accept="image/*" multiple hidden id="mUp" /></label>`) + `
    <div class="tabs">${folders.map((f) => `<button data-f="${f}" class="${f === folder ? "is-on" : ""}">${f}</button>`).join("")}</div>
    <div class="mgrid" id="mGrid"><div class="loading">Carregando…</div></div>`;
  await draw();
  $(".tabs", v).onclick = (e) => { const b = e.target.closest("[data-f]"); if (!b) return; $$(".tabs button", v).forEach((x) => x.classList.toggle("is-on", x === b)); folder = b.dataset.f; draw(); };
  $("#mUp").onchange = (e) => guard(async () => { for (const f of e.target.files) await uploadImage(f, folder); await draw(); }, "Imagens enviadas");
  $("#mGrid").onclick = async (e) => {
    const c = e.target.closest("[data-copy]"); if (c) { navigator.clipboard.writeText(c.dataset.copy); toast("Link copiado"); }
    const r = e.target.closest("[data-rm]");
    if (r && (await confirmDlg("Excluir imagem?", "Se ela estiver em uso no site, vai sumir de lá.", "Excluir"))) guard(async () => { must(await sb.storage.from("media").remove([`${folder}/${r.dataset.rm}`])); draw(); }, "Imagem excluída");
  };
};

/* =========================================================
   INTEGRAÇÕES
   ========================================================= */
ROUTES.integracoes = async (v) => {
  v.innerHTML = head("Integrações", "Conexões da loja com pagamento, frete, ERP e banco de dados.") + `<div class="intg" id="intg"><div class="loading">Verificando conexões…</div></div>`;
  const s = await api("integrations");
  const card = (k, name, desc, extra = "") => `<section class="card icard"><div class="icard__head"><b>${name}</b><span class="dot ${s[k]?.ok ? "dot--ok" : "dot--bad"}">${s[k]?.ok ? "Conectado" : "Pendente"}</span></div><p class="hint">${desc}</p><p class="icard__detail">${esc(s[k]?.detail || "")}</p>${extra}</section>`;
  $("#intg").innerHTML =
    card("supabase", "Supabase", "Banco de dados, logins de clientes, imagens, avaliações e analytics.") +
    card("mercadopago", "Mercado Pago", "Pagamentos com Pix e cartão em até 10x. Os pedidos mudam de status sozinhos quando o pagamento é aprovado.", s.mercadopago?.test ? `<p class="alert">Usando credenciais de <b>teste</b>. Para vender de verdade, troque pelas credenciais de produção (APP_USR da conta real) nas variáveis da Vercel.</p>` : "") +
    card("superfrete", "SuperFrete", "Cotação de frete (PAC, SEDEX e Mini Envios) no checkout, a partir do CEP de origem 86600-111.") +
    card("bling", "Bling (ERP)", "Importa produtos e estoque do Bling e envia os pedidos pagos para lá automaticamente.",
      !s.bling?.configured ? `<p class="alert">Crie um aplicativo no Bling (Central de extensões › Área do integrador) com o link de redirecionamento <code>${location.origin}/api/bling-callback</code> e informe o Client ID e o Client Secret nas variáveis da Vercel.</p>`
      : `<div class="btnrow">${s.bling.ok ? `<button class="btn btn--primary" data-bsync>Importar produtos do Bling</button><button class="btn" data-boff>Desconectar</button>` : `<button class="btn btn--primary" data-bauth>Conectar ao Bling</button>`}</div>${s.bling.last ? `<p class="hint">Última importação: ${fdate(s.bling.last.at, true)} · ${s.bling.last.created} novos, ${s.bling.last.updated} atualizados</p>` : ""}`);
  $("[data-bauth]")?.addEventListener("click", () => guard(() => api("bling_auth")).then((r) => (location.href = r.url)));
  $("[data-bsync]")?.addEventListener("click", (e) => { e.target.disabled = true; e.target.textContent = "Importando…"; guard(() => api("bling_sync")).then((r) => { toast(`Bling: ${r.created} novos (ocultos para revisão), ${r.updated} atualizados`); route(); }).catch(() => route()); });
  $("[data-boff]")?.addEventListener("click", async () => { if (await confirmDlg("Desconectar o Bling?", "Os pedidos deixam de ser enviados automaticamente.", "Desconectar")) guard(() => api("bling_disconnect"), "Bling desconectado").then(route); });
  if (location.search.includes("bling=ok")) { toast("Bling conectado!"); history.replaceState(null, "", location.pathname + location.hash); }
};

/* =========================================================
   CONFIGURAÇÕES
   ========================================================= */
ROUTES.config = async (v) => {
  const [st, seo, admins] = await Promise.all([content.get("store"), content.get("seo"), api("admins")]);
  v.innerHTML = head("Configurações") + `
    <form class="form" id="stForm"><section class="card"><h3>Loja</h3><div class="fgrid">
      <label><span class="label">Nome</span><input class="input" name="name" value="${esc(st.name)}" /></label>
      <label><span class="label">Razão social</span><input class="input" name="legal" value="${esc(st.legal)}" /></label>
      <label><span class="label">CNPJ</span><input class="input" name="cnpj" value="${esc(st.cnpj)}" /></label>
      <label class="span2"><span class="label">Endereço</span><input class="input" name="address" value="${esc(st.address)}" /></label>
      <label><span class="label">Telefone</span><input class="input" name="phone" value="${esc(st.phone)}" /></label>
      <label><span class="label">WhatsApp (só números, com 55)</span><input class="input" name="whatsapp" value="${esc(st.whatsapp)}" /></label>
      <label><span class="label">E-mail</span><input class="input" name="email" value="${esc(st.email)}" /></label>
      <label><span class="label">Instagram</span><input class="input" name="instagram" value="${esc(st.instagram)}" /></label>
      <label><span class="label">Facebook</span><input class="input" name="facebook" value="${esc(st.facebook)}" /></label>
      <label><span class="label">YouTube</span><input class="input" name="youtube" value="${esc(st.youtube)}" /></label>
    </div></section>
    <section class="card"><h3>Vendas</h3><div class="fgrid">
      <label><span class="label">Desconto no Pix (%)</span><input class="input" type="number" step="0.5" name="pix_pct" value="${Math.round((st.pix_discount || 0) * 1000) / 10}" /></label>
      <label><span class="label">Parcelas no cartão (máx.)</span><input class="input" type="number" min="1" max="12" name="installments" value="${st.installments || 10}" /></label>
      <label class="span2"><span class="label">Como mostrar o parcelamento no site</span><select class="input" name="installments_mode">
        ${[["value", "em até 10x de R$ 280,00 (só se for SEM juros)"], ["plain", "em até 10x no cartão (sem valor da parcela)"], ["hide", "Não mostrar parcelamento"]].map(([k, l]) => `<option value="${k}" ${(st.installments_mode || "value") === k ? "selected" : ""}>${l}</option>`).join("")}
      </select><small class="hint">Se o Mercado Pago cobra juros do cliente, não use a primeira opção: o valor da parcela fica diferente do anunciado.</small></label>
      <label><span class="label">Frete grátis acima de (R$, 0 = desligado)</span><input class="input" type="number" step="1" name="free_shipping_min" value="${st.free_shipping_min || 0}" /></label>
    </div><button class="btn btn--primary">Salvar configurações</button></section></form>
    <form class="form" id="seoForm"><section class="card"><h3>SEO da página inicial</h3>
      <label><span class="label">Título no Google (até 60 caracteres)</span><input class="input" name="title" maxlength="70" value="${esc(seo.title)}" /></label>
      <label><span class="label">Descrição no Google (até 160 caracteres)</span><textarea class="input" name="description" rows="2" maxlength="180">${esc(seo.description)}</textarea></label>
      <button class="btn btn--primary">Salvar SEO</button></section></form>
    <section class="card"><h3>Administradores</h3>
      <table class="table"><tbody>${admins.map((a) => `<tr><td><b>${esc(a.email)}</b></td><td>${a.role === "owner" ? "Dono" : "Administrador"}</td><td>${fdate(a.created_at)}</td><td>${a.user_id !== undefined ? `<button class="btn btn--sm btn--danger" data-rmadm="${a.user_id}">Remover</button>` : ""}</td></tr>`).join("")}</tbody></table>
      <form class="toolbar" id="admForm"><input class="input" type="email" name="email" placeholder="E-mail de quem já criou acesso em /admin" required /><button class="btn btn--primary">Adicionar administrador</button></form>
    </section>`;
  $("#stForm").onsubmit = (e) => { e.preventDefault(); const d = readForm(e.target); const { pix_pct, ...rest } = d; guard(async () => content.set("store", { ...(await content.get("store")), ...rest, pix_discount: (pix_pct || 0) / 100 }), "Configurações salvas"); };
  $("#seoForm").onsubmit = (e) => { e.preventDefault(); guard(() => content.set("seo", readForm(e.target)), "SEO salvo"); };
  $("#admForm").onsubmit = (e) => { e.preventDefault(); guard(() => api("admin_add", { email: e.target.email.value }), "Administrador adicionado").then(route); };
  $$("[data-rmadm]", v).forEach((b) => (b.onclick = async () => { if (await confirmDlg("Remover administrador?", "A pessoa perde o acesso ao painel.", "Remover")) guard(() => api("admin_remove", { user_id: b.dataset.rmadm }), "Removido").then(route); }));
};
