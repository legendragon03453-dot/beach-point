/* =========================================================
   BEACH POINT — conta do cliente, checkout e status do pedido
   (Supabase Auth + funções do servidor em /api)
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(async () => {
  const U = window.BPUI, BP = window.BP, SB = window.BP_SUPA;
  const { $, $$, P, brl, store, toast, pcard } = U;
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const post = async (url, body, token) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Algo deu errado. Tente de novo.");
    return d;
  };
  const session = SB ? (await SB.auth.getSession()).data.session : null;
  const user = session?.user || null;
  const STATUS = { pending: ["Aguardando pagamento", "wait"], paid: ["Pagamento aprovado", "ok"], preparing: ["Em separação", "ok"], shipped: ["Enviado", "ok"], delivered: ["Entregue", "ok"], canceled: ["Cancelado", "bad"], refunded: ["Reembolsado", "bad"] };
  const badge = (s) => `<span class="status status--${(STATUS[s] || ["", "wait"])[1]}">${(STATUS[s] || [s])[0]}</span>`;
  const fmtDate = (d) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  const msg = (form, text, ok) => { const m = $(".form__msg", form); if (m) { m.textContent = text; m.className = "form__msg " + (ok ? "ok" : "err"); } };
  const cepMask = (v) => { v = v.replace(/\D/g, "").slice(0, 8); return v.length > 5 ? v.slice(0, 5) + "-" + v.slice(5) : v; };
  const cpfMask = (v) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  async function viaCep(form) {
    const v = form.cep.value.replace(/\D/g, "");
    if (v.length !== 8) return false;
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${v}/json/`)).json();
      if (r.erro) { msg(form, "CEP não encontrado."); return false; }
      form.street.value = r.logradouro || form.street.value; form.district.value = r.bairro || form.district.value; form.city.value = r.localidade || ""; form.uf.value = r.uf || "";
      (form.street.value ? form.number : form.street).focus();
      return true;
    } catch { return true; }
  }

  /* =========================================================
     MINHA CONTA
     ========================================================= */
  if (page === "conta") {
    const root = $("#account");
    if (!SB) { root.innerHTML = `<div class="empty"><b>Conta indisponível no momento</b></div>`; return; }

    function renderAuth(tab = "entrar") {
      root.innerHTML = `
        <div class="auth">
          <div class="auth__side">
            <span class="pill">Minha conta</span>
            <h2>Seu jogo, <span class="hl">seu histórico.</span></h2>
            <ul><li>Acompanhe pedidos e entregas</li><li>Salve seus favoritos</li><li>Avalie os produtos que comprou</li><li>Checkout mais rápido com endereço salvo</li></ul>
            <p class="auth__coupon">Primeira compra? Use o cupom <b>PRIMEIRACOMPRA</b> e garanta desconto.</p>
          </div>
          <div class="auth__card">
            <div class="auth__tabs" role="tablist">
              <button role="tab" class="${tab === "entrar" ? "is-on" : ""}" data-tab="entrar">Entrar</button>
              <button role="tab" class="${tab === "cadastrar" ? "is-on" : ""}" data-tab="cadastrar">Criar conta</button>
            </div>
            ${tab === "entrar" ? `
            <form class="form" id="loginForm" novalidate>
              <label>E-mail<input type="email" name="email" autocomplete="email" required /></label>
              <label>Senha<input type="password" name="senha" autocomplete="current-password" required /></label>
              <button class="link" type="button" data-tab="recuperar">Esqueci minha senha</button>
              <button class="btn btn--dark btn--block" type="submit">Entrar</button>
              <small class="form__msg" role="status"></small>
            </form>` : tab === "recuperar" ? `
            <form class="form" id="resetForm" novalidate>
              <p class="muted">Digite seu e-mail e enviaremos um link para criar uma nova senha.</p>
              <label>E-mail<input type="email" name="email" autocomplete="email" required /></label>
              <button class="btn btn--dark btn--block" type="submit">Enviar link</button>
              <button class="link" type="button" data-tab="entrar">Voltar para o login</button>
              <small class="form__msg" role="status"></small>
            </form>` : tab === "nova-senha" ? `
            <form class="form" id="newPassForm" novalidate>
              <label>Nova senha<input type="password" name="senha" autocomplete="new-password" minlength="8" required /></label>
              <button class="btn btn--dark btn--block" type="submit">Salvar nova senha</button>
              <small class="form__msg" role="status"></small>
            </form>` : `
            <form class="form" id="signupForm" novalidate>
              <label>Nome completo<input type="text" name="nome" autocomplete="name" required /></label>
              <label>E-mail<input type="email" name="email" autocomplete="email" required /></label>
              <label>Celular / WhatsApp<input type="tel" name="tel" autocomplete="tel" placeholder="(43) 90000-0000" /></label>
              <label>CPF <small class="muted">(opcional: mostra pedidos que você já fez)</small><input name="cpf" inputmode="numeric" placeholder="000.000.000-00" /></label>
              <label>Senha (mín. 8 caracteres)<input type="password" name="senha" autocomplete="new-password" minlength="8" required /></label>
              <label class="check"><input type="checkbox" name="news" checked /> Quero receber novidades e ofertas</label>
              <label class="check"><input type="checkbox" name="termos" required /> Li e aceito os <a href="termos.html">Termos de uso</a> e a <a href="privacidade.html">Política de privacidade</a></label>
              <button class="btn btn--dark btn--block" type="submit">Criar conta</button>
              <small class="form__msg" role="status"></small>
            </form>`}
          </div>
        </div>`;
    }

    async function renderPanel(sec = "visao") {
      const { data: { user: u } } = await SB.auth.getUser();
      if (!u) return renderAuth();
      const meta = u.user_metadata || {};
      const name = meta.name || u.email.split("@")[0];
      const favs = U.getFavs().filter((s) => P[s]);
      let orders = [], hidden = 0;
      if (sec === "pedidos" || sec === "visao") {
        const tok = (await SB.auth.getSession()).data.session?.access_token;
        try { ({ orders = [], hidden = 0 } = await post("/api/account", { action: "orders" }, tok)); }
        catch { const r = await SB.from("orders").select("id,number,status,total,items,created_at,tracking,shipping_service").order("created_at", { ascending: false }); orders = r.data || []; }
      }
      const hiddenTip = hidden ? `<div class="banner-mini"><div><b>Encontramos ${hidden} pedido(s) com o seu e-mail</b><span>Informe o CPF usado na compra em Meus dados para eles aparecerem aqui.</span></div><button class="btn btn--lime" data-sec="dados">Informar CPF</button></div>` : "";
      const addr = meta.address || {};
      const nav = [["visao", "Visão geral"], ["pedidos", "Pedidos"], ["favoritos", `Favoritos (${favs.length})`], ["enderecos", "Endereço"], ["dados", "Meus dados"]];
      const orderCard = (o) => `
        <a class="ocard" href="pedido.html?id=${o.id}">
          <div class="ocard__imgs">${o.items.slice(0, 3).map((i) => `<img src="${esc(i.image || "assets/img/logo.svg")}" alt="" loading="lazy" />`).join("")}</div>
          <div><b>Pedido #${o.number}</b><span>${fmtDate(o.created_at)} · ${o.items.reduce((a, i) => a + i.qty, 0)} item(ns)</span></div>
          <div class="ocard__end">${badge(o.status)}<strong>${brl(Number(o.total))}</strong></div>
        </a>`;
      const body = {
        visao: `
          <h2>Olá, ${esc(name.split(" ")[0])}! 👋</h2>
          <p class="muted">Aqui você acompanha seus pedidos, favoritos e dados.</p>${hiddenTip}
          <div class="stats">
            <a href="#pedidos" data-sec="pedidos"><b>${orders.length}</b><span>Pedidos</span></a>
            <a href="#favoritos" data-sec="favoritos"><b>${favs.length}</b><span>Favoritos</span></a>
            <a href="#sacola" data-open-cart><b>${Object.values(U.getCart()).reduce((a, b) => a + b, 0)}</b><span>Itens na sacola</span></a>
          </div>
          ${orders[0] ? `<h3 class="panel__sub">Último pedido</h3>${orderCard(orders[0])}` : `<div class="banner-mini"><div><b>Cupom de primeira compra</b><span>Use PRIMEIRACOMPRA no checkout.</span></div><a class="btn btn--lime" href="produtos.html">Ir às compras</a></div>`}`,
        pedidos: `<h2>Pedidos</h2>${hiddenTip}${orders.length ? `<div class="olist">${orders.map(orderCard).join("")}</div>` : `<div class="empty"><b>Você ainda não tem pedidos</b><p>Quando fizer uma compra, ela aparece aqui com o status da entrega.</p><a class="btn btn--dark" href="produtos.html">Explorar produtos</a></div>`}`,
        favoritos: `<h2>Favoritos</h2>${favs.length ? `<div class="pl__grid pl__grid--3">${favs.map(pcard).join("")}</div>` : `<div class="empty"><b>Nenhum favorito ainda</b><p>Toque no coração dos produtos para salvar aqui.</p><a class="btn btn--dark" href="produtos.html">Ver produtos</a></div>`}`,
        enderecos: `
          <h2>Endereço de entrega</h2>
          <form class="form form--grid" id="addrForm" novalidate>
            <label>CEP<input name="cep" inputmode="numeric" maxlength="9" value="${esc(addr.cep)}" required /></label>
            <label class="span2">Rua<input name="street" value="${esc(addr.street)}" required /></label>
            <label>Número<input name="number" value="${esc(addr.number)}" required /></label>
            <label>Complemento<input name="complement" value="${esc(addr.complement)}" /></label>
            <label>Bairro<input name="district" value="${esc(addr.district)}" required /></label>
            <label>Cidade<input name="city" value="${esc(addr.city)}" required /></label>
            <label>UF<input name="uf" maxlength="2" value="${esc(addr.uf)}" required /></label>
            <button class="btn btn--dark span3" type="submit">Salvar endereço</button>
            <small class="form__msg span3" role="status"></small>
          </form>`,
        dados: `
          <h2>Meus dados</h2>
          <form class="form form--grid" id="dataForm" novalidate>
            <label class="span2">Nome completo<input name="nome" value="${esc(meta.name)}" required /></label>
            <label>Celular<input name="tel" value="${esc(meta.phone)}" /></label>
            <label class="span2">E-mail<input type="email" value="${esc(u.email)}" disabled /></label>
            <label>CPF<input name="cpf" value="${esc(meta.cpf)}" /></label>
            <button class="btn btn--dark span3" type="submit">Salvar alterações</button>
            <small class="form__msg span3" role="status"></small>
          </form>
          <h3 class="panel__sub">Trocar senha</h3>
          <form class="form form--grid" id="newPassForm" novalidate>
            <label class="span2">Nova senha<input type="password" name="senha" autocomplete="new-password" minlength="8" /></label>
            <button class="btn btn--ghost" type="submit">Trocar senha</button>
            <small class="form__msg span3" role="status"></small>
          </form>`
      }[sec];
      root.innerHTML = `
        <div class="panel">
          <aside class="panel__nav">
            <div class="panel__user"><span>${esc(name.trim()[0] || "B").toUpperCase()}</span><div><b>${esc(name)}</b><small>${esc(u.email)}</small></div></div>
            ${nav.map(([k, l]) => `<button class="${k === sec ? "is-on" : ""}" data-sec="${k}">${l}</button>`).join("")}
            <button class="panel__out" id="logout">Sair</button>
          </aside>
          <section class="panel__body">${body}</section>
        </div>`;
      U.paintFavs(); U.observeReveals(root); window.BPFX?.tilt(root);
    }

    root.addEventListener("click", async (e) => {
      const tab = e.target.closest("[data-tab]");
      if (tab) renderAuth(tab.dataset.tab);
      const sec = e.target.closest("[data-sec]");
      if (sec) { e.preventDefault(); renderPanel(sec.dataset.sec); history.replaceState(null, "", "#" + sec.dataset.sec); }
      if (e.target.closest("[data-open-cart]")) { e.preventDefault(); $("#openCart").click(); }
      if (e.target.id === "logout") { await SB.auth.signOut(); toast("Você saiu da sua conta"); renderAuth(); }
    });
    root.addEventListener("input", (e) => {
      if (e.target.name === "cep") { e.target.value = cepMask(e.target.value); if (e.target.value.length === 9) viaCep(e.target.form); }
      if (e.target.name === "cpf") e.target.value = cpfMask(e.target.value);
    });
    root.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, d = Object.fromEntries(new FormData(f)), btn = $("button[type=submit]", f);
      btn.disabled = true;
      try {
        if (f.id === "loginForm") {
          let { error } = await SB.auth.signInWithPassword({ email: d.email.trim(), password: d.senha });
          if (error && /confirm/i.test(error.message)) {
            // conta criada antes, quando o e-mail de confirmação não chegava: ativa e entra
            await post("/api/account", { action: "activate", email: d.email.trim(), password: d.senha });
            ({ error } = await SB.auth.signInWithPassword({ email: d.email.trim(), password: d.senha }));
          }
          if (error) throw new Error("E-mail ou senha incorretos.");
          toast("Bem-vindo de volta!"); renderPanel();
        }
        if (f.id === "signupForm") {
          if ((d.nome || "").trim().length < 3) throw new Error("Digite seu nome completo.");
          if (!U.validEmail(d.email || "")) throw new Error("Digite um e-mail válido.");
          if ((d.senha || "").length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
          if (!d.termos) throw new Error("Você precisa aceitar os termos para continuar.");
          if (d.cpf && d.cpf.replace(/\D/g, "").length !== 11) throw new Error("CPF incompleto (ou deixe em branco).");
          await post("/api/account", { action: "signup", name: d.nome.trim(), email: d.email.trim(), phone: d.tel || "", cpf: d.cpf || "", password: d.senha });
          const { data, error } = await SB.auth.signInWithPassword({ email: d.email.trim(), password: d.senha });
          if (error) throw new Error("Conta criada, mas não conseguimos entrar. Tente fazer login.");
          if (d.news) fetch(`${BP_SB.url}/rest/v1/subscribers`, { method: "POST", headers: { apikey: BP_SB.key, Authorization: `Bearer ${BP_SB.key}`, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ email: d.email.trim().toLowerCase() }) }).catch(() => {});
          if (data.session) { toast("Conta criada! 🎾"); renderPanel(); }
          else { msg(f, "Conta criada! Enviamos um link de confirmação para o seu e-mail.", true); f.reset(); }
        }
        if (f.id === "resetForm") {
          const { error } = await SB.auth.resetPasswordForEmail(d.email.trim(), { redirectTo: location.origin + "/conta.html#nova-senha" });
          if (error) throw new Error(error.message);
          msg(f, "Se o e-mail tiver conta, você vai receber o link em instantes. Não chegou? Veja o spam ou chame a gente no WhatsApp (43) 99830-2091.", true);
        }
        if (f.id === "newPassForm") {
          if ((d.senha || "").length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
          const { error } = await SB.auth.updateUser({ password: d.senha });
          if (error) throw new Error(error.message);
          msg(f, "Senha alterada.", true); f.reset();
          if (location.hash === "#nova-senha") setTimeout(() => renderPanel(), 900);
        }
        if (f.id === "dataForm") {
          const { error } = await SB.auth.updateUser({ data: { name: d.nome.trim(), phone: d.tel, cpf: d.cpf } });
          if (error) throw new Error(error.message);
          msg(f, "Dados atualizados.", true);
        }
        if (f.id === "addrForm") {
          if (!/^\d{5}-?\d{3}$/.test(d.cep || "") || !d.street || !d.number || !d.city) throw new Error("Preencha CEP, rua, número e cidade.");
          const { error } = await SB.auth.updateUser({ data: { address: d } });
          if (error) throw new Error(error.message);
          msg(f, "Endereço salvo. Ele já vem preenchido no checkout.", true);
        }
      } catch (err) { msg(f, err.message); }
      finally { btn.disabled = false; }
    });

    SB.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") renderAuth("nova-senha"); });
    const h = location.hash.slice(1);
    if (h === "nova-senha") renderAuth("nova-senha");
    else user ? renderPanel(["pedidos", "favoritos", "enderecos", "dados"].includes(h) ? h : "visao") : renderAuth(h === "cadastrar" ? "cadastrar" : "entrar");
  }

  /* =========================================================
     CHECKOUT
     ========================================================= */
  if (page === "checkout") {
    const f = $("#coForm");
    // itens da sacola com variação ("slug::variação"); L guarda nome/preço/foto de cada um
    const L = {};
    const cartItems = () => U.cartEntries().map(([l, qty]) => { L[l.key] = l; return { slug: l.slug, variant: l.variant || undefined, qty, key: l.key }; });
    if (!cartItems().length) { $("#checkoutRoot").innerHTML = `<div class="empty empty--big"><b>Sua sacola está vazia</b><p>Adicione produtos para finalizar a compra.</p><a class="btn btn--dark" href="produtos.html">Ver produtos</a></div>`; return; }
    const st = { ship: null, options: [], coupon: null, method: "pix", a1: null };
    window.BPTrack?.checkout(cartItems());
    const money = (v) => Number(String(v || "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
    const r2 = (n) => Math.round(n * 100) / 100;
    // pagamento dividido: mesma conta do servidor (api/checkout.js)
    function splitParts(goods, ship) {
      const full = r2(goods + ship), share = full > 0 ? goods / full : 0;
      if (st.a1 === null || st.a1 >= full) st.a1 = r2(full / 2);
      const ms = [f.m1.value, f.m2.value];
      const rate = U.pixRateCart(U.cartEntries());
      return [st.a1, r2(full - st.a1)].map((base, i) => { const off = ms[i] === "pix" ? r2(base * share * rate) : 0; return { n: i + 1, method: ms[i], base, off, amount: r2(base - off) }; });
    }

    // pré-preenche com a conta
    if (user) {
      const m = user.user_metadata || {}, a = m.address || {};
      f.name.value = m.name || ""; f.email.value = user.email; f.phone.value = m.phone || ""; f.cpf.value = m.cpf || "";
      ["cep", "street", "number", "complement", "district", "city", "uf"].forEach((k) => { if (a[k]) f[k].value = a[k]; });
      $("#coLogin").hidden = true;
    }

    function summary() {
      const items = cartItems();
      const sub = items.reduce((a, i) => a + L[i.key].price * i.qty, 0);
      const coupon = st.coupon?.discount || 0;
      const ship = st.ship ? st.ship.price : null;
      const split = st.method === "split";
      const parts = split && ship !== null ? splitParts(Math.max(0, sub - coupon), ship) : null;
      const pixOff = parts ? parts[0].off + parts[1].off : st.method === "pix" ? r2((sub - coupon) * U.pixRateCart(U.cartEntries())) : 0;
      const total = Math.max(0, sub - coupon - pixOff) + (ship || 0);
      const label = (m) => (m === "pix" ? "Pix" : "cartão");
      $("#coSplit").hidden = !split;
      if (split) {
        if (parts && document.activeElement !== f.a1) f.a1.value = parts[0].base.toFixed(2).replace(".", ",");
        $("#coSplitRest").textContent = parts ? brl(parts[1].base) : "-";
        $("#coSplitInfo").innerHTML = parts
          ? `Você paga o 1º agora (${brl(parts[0].amount)} no ${label(parts[0].method)}) e, ao voltar, o 2º (${brl(parts[1].amount)} no ${label(parts[1].method)}) na página do pedido. O pedido é confirmado quando os dois forem aprovados.${pixOff ? ` A parte no Pix já tem o desconto do Pix.` : ""}`
          : "Informe o CEP para calcular o frete e dividir o valor.";
      }
      $("#coPay").textContent = split ? "Pagar 1º pagamento" : "Pagar com Mercado Pago";
      // desconto do cupom em cada item (o servidor manda quanto saiu de cada linha)
      const offOf = (i) => (st.coupon?.lines || []).find((x) => x.slug === i.slug && (x.variant || "") === (i.variant || ""))?.off || 0;
      $("#coItems").innerHTML = items.map((i) => {
        const full = L[i.key].price * i.qty, off = offOf(i);
        return `
        <div class="coitem"><img src="${L[i.key].img}" alt="" /><span class="coitem__q">${i.qty}</span>
          <div><b>${esc(L[i.key].name)}</b>${L[i.key].label ? `<small class="coitem__var">${esc(L[i.key].label)}</small>` : ""}<small>${off ? `<s>${brl(L[i.key].price)}</s> ${brl((full - off) / i.qty)}` : brl(L[i.key].price)}</small>${off ? `<small class="coitem__cp">Cupom ${esc(st.coupon.code)} − ${brl(off)}</small>` : ""}</div><strong>${off ? `<s class="coitem__old">${brl(full)}</s>${brl(full - off)}` : brl(full)}</strong></div>`;
      }).join("");
      $("#coTotals").innerHTML = `
        <div><span>Subtotal</span><span>${brl(sub)}</span></div>
        ${coupon ? `<div class="is-off"><span>Cupom ${esc(st.coupon.code)}</span><span>− ${brl(coupon)}</span></div>` : ""}
        ${pixOff ? `<div class="is-off"><span>Desconto Pix</span><span>− ${brl(pixOff)}</span></div>` : ""}
        <div><span>Frete</span><span>${ship === null ? "Informe o CEP" : ship === 0 ? "Grátis" : brl(ship)}</span></div>
        <div class="co__total"><span>Total</span><strong>${brl(total)}</strong></div>
        ${st.method === "card" && U.instText(total) ? `<small class="muted">${U.instText(total)}${BP.INSTALL_MODE === "value" ? " no cartão" : ""}</small>` : ""}
        ${parts ? parts.map((p) => `<div class="co__part"><span>${p.n}º pagamento · ${p.method === "pix" ? "Pix" : "Cartão"}</span><span>${brl(p.amount)}${p.method === "card" && BP.INSTALL_MODE !== "hide" && BP.INSTALLMENTS > 1 ? `<small> até ${BP.INSTALLMENTS}x</small>` : ""}</span></div>`).join("") : ""}`;
      { const pr = U.pixRateCart(U.cartEntries()), pct = Math.round(pr * 100); $("#payPix small").textContent = pct > 0 ? `${pct}% de desconto, aprovação na hora` : "Aprovação na hora"; }
      $("#payCard small").textContent = BP.INSTALL_MODE !== "hide" && BP.INSTALLMENTS > 1 ? `em até ${BP.INSTALLMENTS}x` : "";
    }

    let shipT;
    async function loadShipping() {
      const cep = f.cep.value.replace(/\D/g, "");
      if (cep.length !== 8) return;
      $("#coShip").innerHTML = `<p class="muted">Calculando frete…</p>`;
      try {
        const d = await post("/api/shipping", { cep, items: cartItems() });
        st.options = d.options;
        st.ship = st.coupon?.freeShipping ? { ...d.options[0], price: 0 } : d.options[0];
        $("#coShip").innerHTML = d.options.map((o, i) => `
          <label class="ship"><input type="radio" name="ship" value="${o.id}" ${i === 0 ? "checked" : ""} />
            <span><b>${esc(o.name)}</b><small>${esc(o.company || "")} · até ${o.days} dia(s) útil(eis)</small></span>
            <strong>${st.coupon?.freeShipping || o.free || o.price === 0 ? "Grátis" : brl(o.price)}</strong></label>`).join("") || `<p class="muted">Sem opções de frete para esse CEP.</p>`;
      } catch (e) { $("#coShip").innerHTML = `<p class="form__msg err">${esc(e.message)}</p>`; st.ship = null; }
      summary();
    }
    f.addEventListener("input", (e) => {
      if (e.target.name === "cep") { e.target.value = cepMask(e.target.value); if (e.target.value.length === 9) { viaCep(f); clearTimeout(shipT); shipT = setTimeout(loadShipping, 200); } }
      if (e.target.name === "cpf") e.target.value = cpfMask(e.target.value);
      if (e.target.name === "a1") { e.target.value = e.target.value.replace(/[^\d,.]/g, ""); st.a1 = money(e.target.value); summary(); }
    });
    f.a1.addEventListener("blur", () => summary());
    f.addEventListener("change", (e) => {
      if (e.target.name === "ship") { const o = st.options.find((x) => String(x.id) === e.target.value); st.ship = st.coupon?.freeShipping ? { ...o, price: 0 } : o; summary(); }
      if (e.target.name === "method") { st.method = e.target.value; summary(); }
      if (e.target.name === "m1" || e.target.name === "m2") summary();
    });
    $("#coCouponBtn").addEventListener("click", async () => {
      const code = $("#coCoupon").value.trim();
      const m = $("#coCouponMsg");
      if (!code) return;
      try {
        st.coupon = await post("/api/coupon", { code, items: cartItems(), email: f.email.value.trim(), cpf: f.cpf.value }, session?.access_token);
        const n = st.coupon.lines?.length || 0, all = n >= cartItems().length;
        m.textContent = st.coupon.freeShipping ? "Cupom aplicado: frete grátis!" : `Cupom aplicado: − ${brl(st.coupon.discount)}${all ? "" : ` (vale para ${n === 1 ? "1 item" : n + " itens"} da sacola)`}`; m.className = "form__msg ok";
        if (st.coupon.freeShipping && st.ship) st.ship = { ...st.ship, price: 0 };
        if (st.coupon.freeShipping) loadShipping();
      } catch (e) { st.coupon = null; m.textContent = e.message; m.className = "form__msg err"; }
      summary();
    });
    // cupom de primeira compra depende do e-mail/CPF: confere de novo quando eles mudam
    ["email", "cpf"].forEach((k) => f[k].addEventListener("change", () => {
      if ($("#coCoupon").value.trim() && (st.coupon?.first_purchase || !st.coupon)) $("#coCouponBtn").click();
    }));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const btn = $("#coPay");
      const m = $("#coMsg");
      if (!st.ship) { m.textContent = "Informe o CEP para calcular o frete."; m.className = "form__msg err"; return; }
      let split;
      if (st.method === "split") {
        const sub = cartItems().reduce((a, i) => a + L[i.key].price * i.qty, 0);
        const parts = splitParts(Math.max(0, sub - (st.coupon?.discount || 0)), st.ship.price);
        if (parts[0].base < 5 || parts[1].base < 5) { m.textContent = "Cada pagamento precisa ter pelo menos R$ 5,00."; m.className = "form__msg err"; f.a1.focus(); return; }
        split = { amount: parts[0].base, methods: [parts[0].method, parts[1].method] };
      }
      const body = {
        items: cartItems(), method: st.method, split, coupon: st.coupon?.code, shippingId: st.ship.id,
        customer: { name: d.name, email: d.email, phone: d.phone, cpf: d.cpf },
        // vendedor do link de carrinho (vale 30 dias)
        seller: (() => { const v = store.get("bp_seller", null); return v && v.code && Date.now() - v.t < 30 * 864e5 ? v.code : undefined; })(),
        address: { cep: d.cep, street: d.street, number: d.number, complement: d.complement, district: d.district, city: d.city, uf: d.uf }
      };
      // voltou do Mercado Pago sem mudar nada? reabre o mesmo pagamento (não cria outro pedido)
      const sig = JSON.stringify(body), pend = store.get("bp_pending", null);
      // AddPaymentInfo no clique (valor = total mostrado no resumo)
      {
        const sub = cartItems().reduce((a, i) => a + L[i.key].price * i.qty, 0), cp = st.coupon?.discount || 0;
        const parts = st.method === "split" ? splitParts(Math.max(0, sub - cp), st.ship.price) : null;
        const off = parts ? parts[0].off + parts[1].off : st.method === "pix" ? r2((sub - cp) * U.pixRateCart(U.cartEntries())) : 0;
        const pt = (m) => (m === "pix" ? "pix" : "cartao");
        window.BPTrack?.payment({ lines: cartItems(), value: r2(Math.max(0, sub - cp - off) + st.ship.price), payment_type: parts ? parts.map((x) => pt(x.method)).join("+") : pt(st.method) });
      }
      if (pend && pend.sig === sig && Date.now() - pend.t < 30 * 60 * 1000) { location.href = pend.url; return; }
      // origem (UTM) e ids do Meta vão junto, fora da assinatura acima
      try { body.tracking = window.BPTrack?.context(); } catch (_) {}
      btn.disabled = true; btn.textContent = "Abrindo pagamento…";
      try {
        const r = await post("/api/checkout", body, session?.access_token);
        store.set("bp_last_order", r.order);
        try { localStorage.removeItem("bp_coupon"); } catch (_) {}
        store.set("bp_pending", { sig, url: r.url, order: r.order, t: Date.now() });
        location.href = r.url;
      } catch (err) { m.textContent = err.message; m.className = "form__msg err"; btn.disabled = false; summary(); }
    });
    summary();
    if (f.cep.value) loadShipping();
    // cupom que veio no link de carrinho: já aplica
    { const cp = store.get("bp_coupon", null); if (cp && !st.coupon) { $("#coCoupon").value = cp; $("#coCouponBtn").click(); } }
    // botão "voltar" do navegador saindo do Mercado Pago: a página volta do cache com o botão travado
    addEventListener("pageshow", (e) => { if (e.persisted) { $("#coPay").disabled = false; summary(); } });
  }

  /* =========================================================
     STATUS DO PEDIDO (volta do Mercado Pago)
     ========================================================= */
  if (page === "pedido") {
    const id = params.get("id");
    const root = $("#orderRoot");
    try {
      const o = await (await fetch(`/api/order?id=${encodeURIComponent(id)}${params.get("payment_id") ? "&payment_id=" + encodeURIComponent(params.get("payment_id")) : ""}`)).json();
      if (o.error) throw new Error(o.error);
      const ok = ["paid", "preparing", "shipped", "delivered"].includes(o.status);
      // pagamento dividido em 2: mostra cada parte e o botão da que falta
      const parts = o.payment?.method === "split" ? o.payment.parts || [] : null;
      const paidPart = (p) => ["approved", "authorized"].includes(p.status);
      const next = parts && !ok && o.status === "pending" ? parts.find((p) => !paidPart(p) && p.status !== "in_process") : null;
      const partLbl = (p) => paidPart(p) ? `<b class="ok">Aprovado</b>` : p.status === "in_process" ? "Em análise" : p.status === "rejected" ? `<b class="err">Recusado - tente de novo</b>` : "Aguardando";
      const partsHtml = parts ? `
          <div class="order__parts">
            <h3>Pagamento dividido</h3>
            ${parts.map((p) => `<div class="order__part ${paidPart(p) ? "is-ok" : ""}"><span>${p.n}º pagamento · ${p.method === "pix" ? "Pix" : "Cartão"}</span><strong>${brl(+p.amount)}</strong><small>${partLbl(p)}</small></div>`).join("")}
            ${next?.url ? `<a class="btn btn--dark btn--block" href="${esc(next.url)}">Pagar o ${next.n}º pagamento (${brl(+next.amount)})</a>` : ""}
          </div>` : "";
      if (ok || o.status === "pending") { store.set("bp_cart", {}); localStorage.removeItem("bp_cart"); }
      if (ok) localStorage.removeItem("bp_pending");
      if (ok) window.BPTrack?.purchase(o);
      root.innerHTML = `
        <div class="order">
          <div class="order__head order__head--${ok ? "ok" : o.status === "pending" ? "wait" : "bad"}">
            <span class="order__icon">${ok ? "✓" : o.status === "pending" ? "⏳" : "!"}</span>
            <div>
              <h1>${ok ? `Pedido confirmado${o.first_name ? ", " + esc(o.first_name) : ""}!` : next ? `Falta o ${next.n}º pagamento` : o.status === "pending" ? "Aguardando o pagamento" : "Pagamento não aprovado"}</h1>
              <p>Pedido <b>#${o.number}</b> · ${fmtDate(o.created_at)} · ${badge(o.status)}</p>
              <p class="muted">${ok ? "Você vai receber as atualizações por e-mail. Obrigado por comprar na Beach Point!" : next ? "Falta pouco: conclua o pagamento abaixo para confirmar a compra." : o.status === "pending" ? "Assim que o pagamento for confirmado, atualizamos o seu pedido. Pagou com Pix? Pode levar alguns segundos." : "Você pode tentar de novo ou falar com a gente pelo WhatsApp."}</p>
            </div>
          </div>
          ${partsHtml}
          ${o.tracking ? `<div class="order__track">Código de rastreio: <b>${esc(o.tracking)}</b> <a href="https://rastreamento.correios.com.br/app/index.php" target="_blank" rel="noopener">Rastrear ↗</a></div>` : ""}
          <div class="order__grid">
            <div class="order__items">${o.items.map((i) => `<div class="coitem"><img src="${esc(i.image || "assets/img/logo.svg")}" alt="" /><span class="coitem__q">${i.qty}</span><div><b>${esc(i.name)}</b>${i.variant ? `<small class="coitem__var">${esc((i.variant_label || "Variação") + ": " + i.variant)}</small>` : ""}<small>${brl(i.price)}</small></div><strong>${brl(i.price * i.qty)}</strong></div>`).join("")}</div>
            <div class="co__totals">
              <div><span>Subtotal</span><span>${brl(+o.subtotal)}</span></div>
              ${+o.discount ? `<div class="is-off"><span>Descontos</span><span>− ${brl(+o.discount)}</span></div>` : ""}
              <div><span>Frete ${o.shipping_service ? "(" + esc(o.shipping_service.name) + ")" : ""}</span><span>${+o.shipping ? brl(+o.shipping) : "Grátis"}</span></div>
              <div class="co__total"><span>Total</span><strong>${brl(+o.total)}</strong></div>
            </div>
          </div>
          <div class="order__btns">
            ${user ? `<a class="btn btn--dark" href="conta.html#pedidos">Ver meus pedidos</a>` : `<a class="btn btn--dark" href="conta.html#cadastrar">Criar conta para acompanhar</a>`}
            <a class="btn btn--ghost" href="https://wa.me/${BP.company.whatsapp}?text=${encodeURIComponent("Olá! Sobre o meu pedido #" + o.number)}" target="_blank" rel="noopener">Falar no WhatsApp</a>
          </div>
        </div>`;
      // atualiza sozinho enquanto espera a confirmação (mas não enquanto o cliente precisa clicar para pagar a outra parte)
      if (o.status === "pending" && !next) setTimeout(() => location.reload(), 15000);
    } catch (e) {
      root.innerHTML = `<div class="empty empty--big"><b>Não encontramos esse pedido</b><p>${esc(e.message)}</p><a class="btn btn--dark" href="index.html">Voltar ao início</a></div>`;
    }
  }
});
