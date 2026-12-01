/* =========================================================
   BEACH POINT · PAINEL - vendas no balcão/WhatsApp
   Pedido manual, link de carrinho pronto, vendedores
   (comissão) e impressão de pedidos.
   ========================================================= */
const PAY_METHODS = { pix: "Pix", card: "Cartão", cash: "Dinheiro", transfer: "Transferência", link_pix: "Link Pix (Mercado Pago)", link_card: "Link cartão (Mercado Pago)", other: "Outro" };
const isManual = (o) => o?.customer?.meta?.channel === "manual";
const sellerOf = (o) => o?.customer?.meta?.seller || null;
const commBase = (o) => Math.max(0, Number(o.subtotal) - Number(o.discount || 0)); // comissão sobre os produtos (sem frete)
const commOf = (o) => { const s = sellerOf(o); return s ? Math.round(commBase(o) * (Number(s.rate) || 0)) / 100 : 0; };

let SELLERS = null;
async function loadSellers(force) {
  if (!SELLERS || force) SELLERS = await api("sellers");
  return SELLERS;
}
const sellerOptions = (cur, { all } = {}) => `<option value="">Sem vendedor</option>${(SELLERS || []).filter((s) => all || s.active !== false || s.id === cur).map((s) => `<option value="${esc(s.id)}" ${s.id === cur ? "selected" : ""}>${esc(s.name)} (${num(s.rate)}%)</option>`).join("")}`;
const money = (v) => Number(String(v ?? "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
const money2 = (v) => Number(v || 0).toFixed(2).replace(".", ",");
const varsOf = (p) => p?.variants?.items || [];
const linePrice = (p, variant) => { const v = varsOf(p).find((x) => x.name === variant); return v && v.price != null ? Number(v.price) : Number(p?.price || 0); };

/* busca de produto com variação (usada no pedido manual e no link de carrinho) */
function productSearch(box, onPick) {
  box.innerHTML = `<div class="searchbox">${ic("search")}<input class="input" placeholder="Buscar produto para adicionar (nome, marca…)" data-ps /></div><div class="pspick" data-pr hidden></div>`;
  const inp = $("[data-ps]", box), res = $("[data-pr]", box);
  const draw = () => {
    const k = slugify(inp.value);
    if (!k) { res.hidden = true; return; }
    const list = PRODUCTS.filter((p) => slugify(`${p.name} ${p.brand || ""} ${p.cat}`).includes(k)).slice(0, 12);
    res.hidden = false;
    res.innerHTML = list.length ? list.map((p) => `<div class="pspick__row"><img src="${esc(img0(p))}" alt="" /><span><b>${esc(p.name)}</b><small>${brl(p.price)}${p.active ? "" : " · oculto no site"}${p.stock != null ? ` · estoque ${p.stock}` : ""}</small></span>
      ${varsOf(p).length ? `<select class="input" data-v="${esc(p.slug)}">${varsOf(p).map((v) => `<option value="${esc(v.name)}">${esc(v.name)}${v.stock != null ? ` (${v.stock})` : ""}</option>`).join("")}</select>` : ""}
      <button type="button" class="btn btn--sm btn--primary" data-add="${esc(p.slug)}">${ic("plus")} Adicionar</button></div>`).join("") : `<p class="muted pspick__none">Nenhum produto encontrado.</p>`;
  };
  inp.addEventListener("input", debounce(draw, 120));
  res.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]"); if (!b) return;
    const sel = $(`[data-v="${CSS.escape(b.dataset.add)}"]`, res);
    onPick(b.dataset.add, sel ? sel.value : "");
    inp.value = ""; res.hidden = true; inp.focus();
  });
}

/* =========================================================
   PEDIDO MANUAL
   ========================================================= */
/* novo pedido manual, ou edição de um pedido existente (edit = pedido).
   Pedido manual não pago: edita tudo. Pago / do site: só cliente, entrega, vendedor e observações. */
async function newOrder(done, edit) {
  await loadSellers();
  const customers = await buildCustomers().catch(() => []);
  const full = !edit || (isManual(edit) && !PAID.includes(edit.status) && edit.status !== "refunded");
  const st = { lines: edit ? edit.items.map((i) => ({ slug: i.slug, variant: i.variant || "", qty: i.qty, price: Number(i.price), list: Number(i.list_price ?? i.price) })) : [] };
  const sel0 = edit ? sellerOf(edit) : null;
  modal({
    title: edit ? `Editar pedido #${edit.number}` : "Novo pedido manual", wide: true,
    body: `<form class="form mo${full ? "" : " mo--locked"}" data-mo onsubmit="return false">
      ${edit && !full ? `<div class="tipbox mo__lock">${ic("alert")}<div><b>Valores travados</b><p>${isManual(edit) ? "Esse pedido já foi pago" : "Esse pedido veio do site e foi pago pelo Mercado Pago"}: dá para corrigir cliente, endereço, forma de envio, vendedor e observações. Produtos, preços, desconto e frete não mudam (o valor já foi cobrado). Para trocar produtos, cancele e crie um pedido novo.</p></div></div>` : ""}
      <div class="mo__main">
        <section class="card"><h3>Produtos</h3><div data-psearch></div><div class="molines" data-lines></div></section>
        <section class="card"><h3>Cliente</h3>
          <div class="fgrid">
            <label class="span2"><span class="label">Nome</span><input class="input" name="c_name" list="moCust" autocomplete="off" required placeholder="Digite para buscar um cliente que já comprou" /></label>
            <label><span class="label">WhatsApp / telefone</span><input class="input" name="c_phone" inputmode="tel" /></label>
            <label><span class="label">E-mail</span><input class="input" type="email" name="c_email" /></label>
            <label><span class="label">CPF</span><input class="input" name="c_cpf" inputmode="numeric" /></label>
          </div>
          <datalist id="moCust">${customers.slice(0, 500).map((c) => `<option value="${esc(c.name || c.email)}">${esc(c.email)}${c.phone ? " · " + esc(c.phone) : ""}</option>`).join("")}</datalist>
        </section>
        <section class="card"><h3>Entrega</h3>
          <label class="check"><input type="checkbox" name="pickup" /> <span>Retirada na loja (sem endereço e sem frete)</span></label>
          <div class="fgrid" data-addr>
            <label><span class="label">CEP</span><input class="input" name="cep" inputmode="numeric" maxlength="9" /></label>
            <label><span class="label">Rua</span><input class="input" name="street" /></label>
            <label><span class="label">Número</span><input class="input" name="number" /></label>
            <label><span class="label">Complemento</span><input class="input" name="complement" /></label>
            <label><span class="label">Bairro</span><input class="input" name="district" /></label>
            <label><span class="label">Cidade</span><input class="input" name="city" /></label>
            <label><span class="label">UF</span><input class="input" name="uf" maxlength="2" /></label>
            <label><span class="label">Forma de envio</span><input class="input" name="ship_name" placeholder="Ex.: PAC, motoboy, frete combinado" /></label>
            <label><span class="label">Valor do frete cobrado (R$)</span><input class="input" name="ship_price" inputmode="decimal" placeholder="0,00" /></label>
            <div class="span2 btnrow"><button type="button" class="btn btn--sm" data-quote>${ic("truck")} Cotar na SuperFrete</button><span class="hint" data-quotes></span></div>
          </div>
        </section>
      </div>
      <aside class="mo__side">
        <section class="card"><h3>Resumo</h3>
          <dl class="ototal" data-sum></dl>
          <label><span class="label">Desconto (R$)</span><input class="input" name="discount" inputmode="decimal" placeholder="0,00" /></label>
        </section>
        <section class="card"><h3>Pagamento</h3>
          <label><span class="label">Forma de pagamento</span><select class="input" name="pay">${Object.entries(PAY_METHODS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
          <label data-inst><span class="label">Parcelas</span><input class="input" type="number" name="installments" min="1" max="12" value="1" /></label>
          <div class="seg" data-paidwrap>
            <label><input type="radio" name="paid" value="1" checked /> <span>Já pago</span></label>
            <label><input type="radio" name="paid" value="0" /> <span>Aguardando pagamento</span></label>
          </div>
          <p class="hint" data-payhint></p>
        </section>
        <section class="card"><h3>Vendedor</h3>
          <select class="input" name="seller">${sellerOptions(sel0?.id || "")}${sel0 && !(SELLERS || []).some((x) => x.id === sel0.id) ? `<option value="${esc(sel0.id)}" selected>${esc(sel0.name)} (removido)</option>` : ""}</select>
          ${SELLERS.length ? "" : `<p class="hint">Cadastre vendedores em <a class="link" href="#vendedores">Vendedores</a>.</p>`}
        </section>
        <section class="card"><h3>Observações</h3><textarea class="input" name="notes" rows="3" placeholder="Visível só no painel e na impressão"></textarea></section>
      </aside>
    </form>`,
    actions: [{ label: "Cancelar" }, { label: edit ? "Salvar alterações" : "Criar pedido", onClick: async (m) => {
      const f = $("[data-mo]", m), d = readForm(f);
      if (!st.lines.length) throw new Error("Adicione pelo menos um produto.");
      const body = {
        items: st.lines.map((l) => ({ slug: l.slug, variant: l.variant || undefined, qty: l.qty, price: l.price })),
        customer: { name: d.c_name, email: d.c_email, phone: d.c_phone, cpf: d.c_cpf },
        pickup: d.pickup,
        address: { cep: d.cep, street: d.street, number: d.number, complement: d.complement, district: d.district, city: d.city, uf: d.uf },
        shipping: { price: d.pickup ? 0 : money(d.ship_price), name: d.ship_name, days: st.quoteDays || null, cost: st.quoteCost ?? null },
        discount: money(d.discount),
        pay: { method: d.pay, installments: d.installments },
        paid: d.paid === "1",
        seller_id: d.seller || null,
        notes: d.notes
      };
      if (edit) {
        const r = await api("order_edit", { id: edit.id, ...body });
        toast(`Pedido #${edit.number} atualizado`);
        if (r.url) shareLink({ title: `Novo link de pagamento · Pedido #${edit.number}`, url: r.url, phone: d.c_phone, text: `Olá ${(d.c_name || "").split(" ")[0]}! Atualizamos o seu pedido #${edit.number} da Beach Point. Segue o link para pagar o valor certo (${brl(r.order.total)}):` });
        badges(); done?.(r.order);
        return;
      }
      const r = await api("manual_order", body);
      toast(`Pedido #${r.number} criado`);
      if (r.url) shareLink({ title: `Link de pagamento · Pedido #${r.number}`, url: r.url, phone: d.c_phone, text: `Olá ${(d.c_name || "").split(" ")[0]}! Segue o link para pagar o seu pedido #${r.number} da Beach Point (${brl(r.total)}):` });
      badges(); done?.(r.id);
    } }],
    onOpen: (m) => {
      const f = $("[data-mo]", m);
      const draw = () => {
        $("[data-lines]", m).innerHTML = !st.lines.length ? `<p class="muted molines__empty">Nenhum produto ainda. Busque acima para adicionar.</p>` : st.lines.map((l, i) => {
          const p = prodBySlug(l.slug);
          return `<div class="moline" data-i="${i}"><img src="${esc(img0(p))}" alt="" /><span><b>${esc(p?.name || l.slug)}</b>${l.variant ? `<small>${esc(p?.variants?.label || "Variação")}: ${esc(l.variant)}</small>` : ""}${l.price !== l.list ? `<small class="moline__was">Preço da loja: ${brl(l.list)}</small>` : ""}</span>
            <label><span class="label">Qtd.</span><input class="input" type="number" min="1" value="${l.qty}" data-qty /></label>
            <label><span class="label">Valor un. (R$)</span><input class="input" inputmode="decimal" value="${money2(l.price)}" data-price /></label>
            <strong>${brl(l.qty * l.price)}</strong><button type="button" class="icon" data-rm title="Remover">${ic("trash")}</button></div>`;
        }).join("");
        sum();
      };
      const sum = () => {
        const d = readForm(f);
        const sub = st.lines.reduce((a, l) => a + l.qty * l.price, 0);
        const disc = Math.min(sub, money(d.discount));
        const ship = d.pickup ? 0 : money(d.ship_price);
        $("[data-sum]", m).innerHTML = `<dt>Subtotal</dt><dd>${brl(sub)}</dd><dt>Desconto</dt><dd>− ${brl(disc)}</dd><dt>Frete</dt><dd>${d.pickup ? "Retirada" : brl(ship)}</dd><dt><b>Total</b></dt><dd><b>${brl(sub - disc + ship)}</b></dd>`;
        const link = String(d.pay).startsWith("link_");
        $("[data-paidwrap]", m).hidden = link;
        $("[data-inst]", m).hidden = d.pay !== "card";
        $("[data-payhint]", m).textContent = link ? "O pedido fica aguardando pagamento e o sistema gera um link do Mercado Pago para mandar ao cliente. Quando ele pagar, o pedido vira Pago sozinho e o estoque baixa. Precisa do e-mail do cliente." : d.paid === "1" ? "O pedido entra como Pago e o estoque baixa na hora." : "O pedido entra como Aguardando pagamento. Ao mudar para Pago, o estoque baixa.";
        $("[data-addr]", m).classList.toggle("is-off", !!d.pickup);
      };
      productSearch($("[data-psearch]", m), (slug, variant) => {
        const p = prodBySlug(slug);
        const ex = st.lines.find((l) => l.slug === slug && (l.variant || "") === (variant || ""));
        if (ex) ex.qty++;
        else { const price = linePrice(p, variant); st.lines.push({ slug, variant, qty: 1, price, list: price }); }
        draw();
      });
      $("[data-lines]", m).addEventListener("input", (e) => {
        const row = e.target.closest("[data-i]"); if (!row) return;
        const l = st.lines[+row.dataset.i];
        if (e.target.matches("[data-qty]")) l.qty = Math.max(1, parseInt(e.target.value, 10) || 1);
        if (e.target.matches("[data-price]")) l.price = Math.max(0, money(e.target.value));
        $("strong", row).textContent = brl(l.qty * l.price);
        sum();
      });
      $("[data-lines]", m).addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { st.lines.splice(+b.closest("[data-i]").dataset.i, 1); draw(); } });
      f.addEventListener("input", (e) => {
        if (e.target.name === "c_name") {
          const c = customers.find((x) => (x.name || x.email) === e.target.value);
          if (c) {
            f.c_email.value = c.email || ""; f.c_phone.value = c.phone || "";
            const last = c.orders.at(-1), a = last?.address || {}, cc = last?.customer || {};
            if (cc.cpf) f.c_cpf.value = cc.cpf;
            if (!a.pickup) ["cep", "street", "number", "complement", "district", "city", "uf"].forEach((k) => { if (a[k]) f[k].value = a[k]; });
          }
        }
        if (e.target.name === "cep") {
          const cep = e.target.value.replace(/\D/g, "").slice(0, 8);
          e.target.value = cep.length > 5 ? cep.slice(0, 5) + "-" + cep.slice(5) : cep;
          if (cep.length === 8) fetch(`https://viacep.com.br/ws/${cep}/json/`).then((r) => r.json()).then((a) => { if (a.erro) return; if (a.logradouro) f.street.value = a.logradouro; if (a.bairro) f.district.value = a.bairro; f.city.value = a.localidade || ""; f.uf.value = a.uf || ""; f.number.focus(); }).catch(() => {});
        }
        sum();
      });
      f.addEventListener("change", sum);
      $("[data-quote]", m).addEventListener("click", async () => {
        const out = $("[data-quotes]", m);
        if (!st.lines.length) return toast("Adicione os produtos antes de cotar", "err");
        out.textContent = "Cotando…";
        try {
          const r = await fetch("/api/shipping", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cep: f.cep.value, items: st.lines.map((l) => ({ slug: l.slug, variant: l.variant || undefined, qty: l.qty })) }) });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || "Falha na cotação");
          out.innerHTML = d.options.map((o, i) => `<button type="button" class="chipbtn" data-q="${i}">${esc(o.name)} · ${brl(o.price)} · ${o.days} d</button>`).join(" ") || "Sem opções para esse CEP.";
          out.onclick = (e) => { const b = e.target.closest("[data-q]"); if (!b) return; const o = d.options[+b.dataset.q]; f.ship_name.value = o.name; f.ship_price.value = money2(o.price); st.quoteDays = o.days; st.quoteCost = o.price; sum(); };
        } catch (e) { out.textContent = e.message; }
      });
      if (edit) {
        const c = edit.customer || {}, a = edit.address || {}, p = edit.payment || {};
        f.c_name.value = c.name || ""; f.c_email.value = c.email || ""; f.c_phone.value = c.phone || ""; f.c_cpf.value = c.cpf || "";
        f.pickup.checked = !!a.pickup;
        ["cep", "street", "number", "complement", "district", "city", "uf"].forEach((k) => { f[k].value = a[k] || ""; });
        f.ship_name.value = a.pickup ? "" : edit.shipping_service?.name || "";
        f.ship_price.value = money2(edit.shipping);
        f.discount.value = Number(edit.discount) ? money2(edit.discount) : "";
        f.pay.value = PAY_METHODS[p.method] ? p.method : p.method === "split" ? "other" : "other";
        f.installments.value = p.installments || 1;
        $$('[name="paid"]', f).forEach((r) => { r.checked = r.value === (PAID.includes(edit.status) ? "1" : "0"); });
        f.notes.value = edit.notes || "";
        st.quoteDays = edit.shipping_service?.days || null; st.quoteCost = edit.shipping_service?.cost ?? null;
        if (!full) {
          $("[data-psearch]", m).hidden = true;
          ["discount", "ship_price", "pay", "installments"].forEach((k) => (f[k].disabled = true));
          $$('[name="paid"]', f).forEach((r) => (r.disabled = true));
          $("[data-quote]", m).hidden = true;
        }
      }
      draw();
      if (!full) { $$("[data-lines] input", m).forEach((i) => (i.disabled = true)); $$("[data-lines] [data-rm]", m).forEach((b) => (b.hidden = true)); }
      setTimeout(() => (full ? $("[data-ps]", m) : f.c_name).focus(), 80);
    }
  });
}

/* janela com link para copiar / mandar no WhatsApp */
function shareLink({ title, url, phone = "", text = "" }) {
  const p = String(phone || "").replace(/\D/g, "");
  modal({
    title,
    body: `<div class="form"><label><span class="label">Link</span><input class="input" value="${esc(url)}" readonly data-url /></label>
      <label><span class="label">WhatsApp do cliente</span><input class="input" value="${esc(p)}" inputmode="tel" data-phone placeholder="DDD + número" /></label></div>`,
    actions: [{ label: "Fechar" }, { label: `${ic("copy")} Copiar`, cls: "", onClick: async (m) => { await navigator.clipboard.writeText($("[data-url]", m).value).catch(() => { $("[data-url]", m).select(); document.execCommand("copy"); }); toast("Link copiado"); return false; } },
      { label: `${ic("chat")} Enviar no WhatsApp`, onClick: (m) => {
        const ph = $("[data-phone]", m).value.replace(/\D/g, "").replace(/^55/, "");
        const msg = `${text}\n${$("[data-url]", m).value}`;
        open(ph ? `https://wa.me/55${ph}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
        return false;
      } }]
  });
}

/* =========================================================
   LINK DE CARRINHO PRONTO
   ========================================================= */
async function cartLink() {
  await loadSellers();
  const st = { lines: [] };
  modal({
    title: "Link de carrinho pronto", wide: true,
    body: `<div class="form">
      <div class="tipbox">${ic("link")}<div><b>Monte a sacola e mande o link.</b><p>Quando o cliente abre, a sacola já vem preenchida na tela de pagamento (com o cupom aplicado, se tiver). Ele só coloca CEP e dados e paga pelo Mercado Pago. Se escolher um vendedor, a venda fica registrada no nome dele para a comissão.</p></div></div>
      <div data-psearch></div><div class="molines" data-lines></div>
      <div class="fgrid">
        <label><span class="label">Cupom (opcional)</span><input class="input" data-coupon placeholder="Ex.: PRIMEIRACOMPRA" /></label>
        <label><span class="label">Vendedor (opcional)</span><select class="input" data-seller>${sellerOptions("")}</select></label>
      </div>
      <label><span class="label">Link gerado</span><input class="input" readonly data-url placeholder="Adicione produtos para gerar o link" /></label>
      <p class="hint" data-warn></p>
    </div>`,
    actions: [{ label: "Fechar" }, { label: `${ic("copy")} Copiar link`, cls: "", onClick: async (m) => { const u = $("[data-url]", m).value; if (!u) throw new Error("Adicione produtos."); await navigator.clipboard.writeText(u).catch(() => {}); toast("Link copiado"); return false; } },
      { label: `${ic("chat")} Enviar no WhatsApp`, onClick: (m) => { const u = $("[data-url]", m).value; if (!u) throw new Error("Adicione produtos."); shareLink({ title: "Enviar link de carrinho", url: u, text: "Olá! Separei os produtos para você na Beach Point. É só abrir o link, colocar o CEP e finalizar:" }); return false; } }],
    onOpen: (m) => {
      const build = () => {
        const sel = SELLERS.find((s) => s.id === $("[data-seller]", m).value);
        const coupon = $("[data-coupon]", m).value.trim().toUpperCase();
        const warn = [];
        if (sel && !sel.code) warn.push(`${sel.name} não tem código de vendedor: cadastre um código em Vendedores para a comissão ser registrada.`);
        const hidden = st.lines.filter((l) => !prodBySlug(l.slug)?.active).map((l) => prodBySlug(l.slug)?.name);
        if (hidden.length) warn.push(`Oculto no site (não entra na sacola do cliente): ${hidden.join(", ")}.`);
        $("[data-warn]", m).textContent = warn.join(" ");
        if (!st.lines.length) { $("[data-url]", m).value = ""; return; }
        const sacola = st.lines.map((l) => `${encodeURIComponent(l.variant ? `${l.slug}::${l.variant}` : l.slug)}:${l.qty}`).join(",");
        $("[data-url]", m).value = `${location.origin}/checkout.html?sacola=${sacola}${coupon ? `&cupom=${encodeURIComponent(coupon)}` : ""}${sel?.code ? `&vendedor=${encodeURIComponent(sel.code)}` : ""}`;
      };
      const draw = () => {
        $("[data-lines]", m).innerHTML = st.lines.map((l, i) => {
          const p = prodBySlug(l.slug);
          return `<div class="moline moline--short" data-i="${i}"><img src="${esc(img0(p))}" alt="" /><span><b>${esc(p?.name || l.slug)}</b>${l.variant ? `<small>${esc(p?.variants?.label || "Variação")}: ${esc(l.variant)}</small>` : ""}<small>${brl(linePrice(p, l.variant))}</small></span>
            <label><span class="label">Qtd.</span><input class="input" type="number" min="1" max="20" value="${l.qty}" data-qty /></label><button type="button" class="icon" data-rm title="Remover">${ic("trash")}</button></div>`;
        }).join("");
        build();
      };
      productSearch($("[data-psearch]", m), (slug, variant) => {
        const ex = st.lines.find((l) => l.slug === slug && l.variant === variant);
        if (ex) ex.qty++; else st.lines.push({ slug, variant, qty: 1 });
        draw();
      });
      $("[data-lines]", m).addEventListener("input", (e) => { const r = e.target.closest("[data-i]"); if (r && e.target.matches("[data-qty]")) { st.lines[+r.dataset.i].qty = Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)); build(); } });
      $("[data-lines]", m).addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { st.lines.splice(+b.closest("[data-i]").dataset.i, 1); draw(); } });
      $("[data-coupon]", m).addEventListener("input", build);
      $("[data-seller]", m).addEventListener("change", build);
      draw();
      setTimeout(() => $("[data-ps]", m).focus(), 80);
    }
  });
}

/* =========================================================
   IMPRESSÃO (um pedido por folha A4)
   ========================================================= */
function printOrders(list) {
  if (!list.length) return toast("Nenhum pedido para imprimir", "err");
  const st = (window.BP && BP.company) || {};
  const sheet = (o) => {
    const c = o.customer || {}, a = o.address || {}, p = o.payment || {}, s = sellerOf(o);
    return `<section class="sheet">
      <header><div><img src="/assets/img/logo.svg" alt="" /><small>${esc(st.legal || "")}${st.cnpj ? " · CNPJ " + esc(st.cnpj) : ""}<br>${esc(st.address || "")}<br>${esc(st.phone || "")} · ${esc(st.email || "")}</small></div>
        <div class="r"><h1>Pedido #${o.number}</h1><p>${fdate(o.created_at, true)}</p><p><b>${esc(STATUS[o.status] || o.status)}</b>${isManual(o) ? " · venda manual" : " · site"}</p></div></header>
      <div class="cols">
        <div><h2>Cliente</h2><p><b>${esc(c.name || "")}</b><br>${c.cpf ? "CPF " + esc(c.cpf) + "<br>" : ""}${esc(c.phone || "")}${c.email ? "<br>" + esc(c.email) : ""}</p></div>
        <div><h2>Entrega</h2><p>${a.pickup ? "<b>Retirada na loja</b>" : `${esc(a.street || "")}, ${esc(a.number || "")} ${esc(a.complement || "")}<br>${esc(a.district || "")} · ${esc(a.city || "")}/${esc(a.uf || "")}<br>CEP ${esc(a.cep || "")}<br>${esc(o.shipping_service?.name || "")}`}${o.tracking ? `<br>Rastreio: <b>${esc(o.tracking)}</b>` : ""}</p></div>
      </div>
      <table><thead><tr><th></th><th>Produto</th><th>Qtd.</th><th>Valor un.</th><th>Total</th></tr></thead><tbody>
        ${o.items.map((i) => `<tr><td class="ck">☐</td><td><b>${esc(i.name)}</b>${i.variant ? `<br><small>${esc(i.variant_label || "Variação")}: ${esc(i.variant)}</small>` : ""}<br><small>Cód. ${esc(i.slug)}</small></td><td>${i.qty}</td><td>${brl(i.price)}</td><td>${brl(i.qty * i.price)}</td></tr>`).join("")}
      </tbody></table>
      <div class="cols">
        <div><h2>Pagamento</h2><p>${esc(payLabel(p))}${p.status ? ` · ${["approved", "authorized"].includes(p.status) ? "aprovado" : esc(p.status)}` : ""}${o.mp_payment_id ? `<br>Mercado Pago ${esc(o.mp_payment_id)}` : ""}</p>${s ? `<h2>Vendedor</h2><p>${esc(s.name)}</p>` : ""}${o.notes ? `<h2>Observações</h2><p>${esc(o.notes).replace(/\n/g, "<br>")}</p>` : ""}</div>
        <dl><dt>Subtotal</dt><dd>${brl(o.subtotal)}</dd><dt>Descontos${o.coupon ? ` (${esc(o.coupon)})` : ""}</dt><dd>− ${brl(o.discount)}</dd><dt>Frete</dt><dd>${brl(o.shipping)}</dd><dt class="t">Total</dt><dd class="t">${brl(o.total)}</dd></dl>
      </div>
      <footer>Separado por: ____________________ &nbsp; Conferido por: ____________________ &nbsp; Data: ___/___/_____</footer>
    </section>`;
  };
  const w = open("", "_blank");
  if (!w) return toast("O navegador bloqueou a janela de impressão. Libere pop-ups para o painel.", "err");
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${list.length === 1 ? `Pedido #${list[0].number}` : `${list.length} pedidos`} | Beach Point</title><style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; } body { margin: 0; font: 12px/1.45 Montserrat, Arial, sans-serif; color: #111; }
    .sheet { page-break-after: always; padding: 4mm 0; } .sheet:last-child { page-break-after: auto; }
    header { display: flex; justify-content: space-between; gap: 20px; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 14px; }
    header img { display: block; height: 34px; margin-bottom: 6px; } header small { color: #555; font-size: 10px; } .r { text-align: right; }
    h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #666; margin: 10px 0 4px; } p { margin: 0; }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; } th { text-align: left; font-size: 10px; text-transform: uppercase; color: #666; border-bottom: 1px solid #111; padding: 6px 4px; }
    td { border-bottom: 1px solid #ddd; padding: 7px 4px; vertical-align: top; } td small { color: #666; } td.ck { width: 18px; font-size: 15px; }
    th:nth-child(n+3), td:nth-child(n+3) { text-align: right; white-space: nowrap; }
    dl { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; margin: 10px 0 0; align-self: start; } dd { margin: 0; text-align: right; } .t { font-weight: 700; font-size: 15px; border-top: 1px solid #111; padding-top: 6px; }
    footer { margin-top: 26px; font-size: 10px; color: #555; }
  </style></head><body>${list.map(sheet).join("")}<script>window.onload=()=>{setTimeout(()=>print(),300)}<\/script></body></html>`);
  w.document.close();
}

/* =========================================================
   VENDEDORES + COMISSÃO
   ========================================================= */
ROUTES.vendedores = async (v) => {
  const [sellers, orders] = await Promise.all([loadSellers(true), sb.from("orders").select("id,number,status,subtotal,discount,shipping,total,created_at,customer").order("created_at", { ascending: false }).limit(5000).then(must)]);
  const now = new Date();
  const PERIODS = {
    mes: ["Este mês", new Date(now.getFullYear(), now.getMonth(), 1), null],
    passado: ["Mês passado", new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 1)],
    d30: ["Últimos 30 dias", new Date(Date.now() - 30 * 864e5), null],
    tudo: ["Tudo", new Date(0), null]
  };
  let per = "mes";
  const draw = () => {
    const [, from, to] = PERIODS[per];
    const inPer = orders.filter((o) => sellerOf(o) && PAID.includes(o.status) && new Date(o.created_at) >= from && (!to || new Date(o.created_at) < to));
    const by = (id) => inPer.filter((o) => sellerOf(o).id === id);
    const known = new Set(sellers.map((s) => s.id));
    const gone = [...new Map(inPer.filter((o) => !known.has(sellerOf(o).id)).map((o) => [sellerOf(o).id, { ...sellerOf(o), removed: true }])).values()];
    const rows = [...sellers, ...gone].map((s) => { const os = by(s.id); return { s, os, sales: os.reduce((a, o) => a + Number(o.total), 0), base: os.reduce((a, o) => a + commBase(o), 0), comm: os.reduce((a, o) => a + commOf(o), 0) }; });
    const tot = rows.reduce((a, r) => ({ n: a.n + r.os.length, sales: a.sales + r.sales, comm: a.comm + r.comm }), { n: 0, sales: 0, comm: 0 });
    $("#sBody").innerHTML = `
      <div class="kpis">${kpi("receipt", "Vendas com vendedor", num(tot.n))}${kpi("dollar", "Faturado", brl(tot.sales))}${kpi("percent", "Comissões a pagar", brl(tot.comm))}</div>
      <section class="card card--flush">${!rows.length ? `<div class="empty"><b>Nenhum vendedor cadastrado</b><p>Cadastre quem vende pelo WhatsApp ou na loja para controlar as comissões.</p></div>` : `
        <table class="table table--click"><thead><tr><th>Vendedor</th><th>Código do link</th><th>Comissão</th><th>Pedidos pagos</th><th>Faturado</th><th>Base (produtos − desc.)</th><th>Comissão</th><th></th></tr></thead><tbody>
        ${rows.map((r) => `<tr data-sid="${esc(r.s.id)}"><td><b>${esc(r.s.name)}</b><small>${r.s.removed ? "removido" : r.s.active === false ? "inativo" : esc(r.s.phone || r.s.email || "")}</small></td><td>${r.s.code ? `<code>${esc(r.s.code)}</code>` : "-"}</td><td>${num(r.s.rate)}%</td><td>${r.os.length}</td><td>${brl(r.sales)}</td><td>${brl(r.base)}</td><td><b>${brl(r.comm)}</b></td><td>${r.s.removed ? "" : `<button class="btn btn--sm" data-edit="${esc(r.s.id)}">Editar</button>`}</td></tr>`).join("")}
        </tbody></table>`}</section>
      <p class="hint">Conta só pedidos <b>pagos</b> (Pago, Em separação, Enviado, Entregue). A comissão é sobre os produtos com desconto, <b>sem o frete</b>, com o % que o vendedor tinha no dia da venda. Clique no vendedor para ver os pedidos.</p>`;
    $("#sBody").onclick = (e) => {
      const ed = e.target.closest("[data-edit]");
      if (ed) { e.stopPropagation(); return editSeller(sellers.find((s) => s.id === ed.dataset.edit)); }
      const r = e.target.closest("[data-sid]"); if (!r) return;
      const row = rows.find((x) => x.s.id === r.dataset.sid);
      modal({ title: `${esc(row.s.name)} · ${PERIODS[per][0]}`, wide: true,
        body: !row.os.length ? `<div class="empty">Nenhum pedido pago no período.</div>` : `<table class="table"><thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Total</th><th>Base</th><th>%</th><th>Comissão</th></tr></thead><tbody>${row.os.map((o) => `<tr><td><a class="link" href="#pedidos/${o.id}">#${o.number}</a></td><td>${fdate(o.created_at)}</td><td>${esc(custName(o))}</td><td>${brl(o.total)}</td><td>${brl(commBase(o))}</td><td>${num(sellerOf(o).rate)}%</td><td><b>${brl(commOf(o))}</b></td></tr>`).join("")}</tbody></table>`,
        actions: [{ label: "Exportar CSV", cls: "", onClick: () => { csv(`comissao-${slugify(row.s.name)}.csv`, [["Pedido", "Data", "Cliente", "Total", "Base", "%", "Comissão"], ...row.os.map((o) => [o.number, fdate(o.created_at), custName(o), o.total, commBase(o), sellerOf(o).rate, commOf(o)])]); return false; } }, { label: "Fechar" }] });
    };
  };
  const editSeller = (s = {}) => modal({
    title: s.id ? "Editar vendedor" : "Novo vendedor",
    body: `<form class="form" data-sf onsubmit="return false"><div class="fgrid">
      <label class="span2"><span class="label">Nome</span><input class="input" name="name" value="${esc(s.name)}" required /></label>
      <label><span class="label">Comissão (%)</span><input class="input" type="number" step="0.5" min="0" max="100" name="rate" value="${s.rate ?? 5}" /></label>
      <label><span class="label">Código do link (sem espaço)</span><input class="input" name="code" value="${esc(s.code || "")}" placeholder="Ex.: JOAO" /></label>
      <label><span class="label">WhatsApp</span><input class="input" name="phone" value="${esc(s.phone || "")}" /></label>
      <label><span class="label">E-mail</span><input class="input" name="email" value="${esc(s.email || "")}" /></label>
      <label class="check span2"><input type="checkbox" name="active" ${s.active === false ? "" : "checked"} /> <span>Ativo (aparece na hora de lançar pedido)</span></label>
    </div><p class="hint">O código vai no link de carrinho (…&vendedor=JOAO): quem comprar por ele fica registrado como venda desse vendedor.</p></form>`,
    actions: [
      ...(s.id ? [{ label: "Excluir", cls: "btn--danger", onClick: async () => { if (!(await confirmDlg("Excluir vendedor?", "Os pedidos que ele já vendeu continuam com o nome dele.", "Excluir"))) return false; await api("seller_remove", { id: s.id }); toast("Vendedor excluído"); route(); } }] : []),
      { label: "Cancelar" },
      { label: "Salvar", onClick: async (m) => { const d = readForm($("[data-sf]", m)); await api("seller_save", { seller: { ...d, id: s.id } }); toast("Vendedor salvo"); route(); } }
    ]
  });
  v.innerHTML = head("Vendedores", "Cadastro de quem vende e comissão sobre os pedidos pagos.", `<button class="btn btn--primary" id="sNew">${ic("userplus")} Novo vendedor</button>`) + `
    <div class="tabs">${Object.entries(PERIODS).map(([k, [l]]) => `<button data-p="${k}" class="${k === per ? "is-on" : ""}">${l}</button>`).join("")}</div>
    <div id="sBody"></div>`;
  $(".tabs", v).onclick = (e) => { const b = e.target.closest("[data-p]"); if (!b) return; per = b.dataset.p; $$(".tabs button", v).forEach((x) => x.classList.toggle("is-on", x === b)); draw(); };
  $("#sNew").onclick = () => editSeller();
  draw();
};
