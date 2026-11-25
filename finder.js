/* =========================================================
   BEACH POINT — "Encontre sua raquete" (inspirado no
   assistente de tênis de corrida da Nike): perguntas em
   etapas e resultado ordenado por compatibilidade.
   ========================================================= */
(window.BP_READY || Promise.resolve()).then(async () => {
  const U = window.BPUI, BP = window.BP, SB = window.BP_SUPA;
  const { $, P, brl, pcard, store } = U;
  const root = $("#finder");
  const A = BP.ATTRS;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const STEPS = [
    { key: "nivel", q: "Há quanto tempo você joga beach tennis?", sub: "Isso define o quanto a raquete precisa te ajudar no controle e no conforto.", opts: [
      ["iniciante", "Estou começando", "Jogo há menos de 1 ano ou ainda estou aprendendo os golpes."],
      ["intermediario", "Já jogo com frequência", "Treino toda semana e quero evoluir o meu jogo."],
      ["avancado", "Sou avançado / compito", "Jogo torneios e busco desempenho máximo."]] },
    { key: "estilo", q: "Como é o seu jogo?", sub: "Pense no golpe que você mais gosta de usar para ganhar o ponto.", opts: [
      ["potencia", "Potência", "Gosto de atacar: smash forte e bolas pesadas."],
      ["controle", "Controle", "Prefiro precisão, colocar a bola onde quero."],
      ["agilidade", "Agilidade", "Jogo na rede, com reflexo e troca rápida."],
      ["", "Ainda não sei", "Quero uma raquete equilibrada para descobrir."]] },
    { key: "peso", q: "Que sensação de peso você prefere?", sub: "Raquetes leves cansam menos o braço; as pesadas dão mais força à bola.", opts: [
      ["leve", "Mais leve", "Manobrável e confortável em jogos longos."],
      ["medio", "Equilíbrio", "Um meio-termo entre força e manobrabilidade."],
      ["pesado", "Mais pesada", "Mais estabilidade e potência nos golpes."]] },
    { key: "braco", q: "Você sente dor ou desconforto no braço?", sub: "Cotovelo e ombro agradecem uma raquete com toque mais macio.", opts: [
      ["sim", "Sim, às vezes", "Vou priorizar conforto e absorção de impacto."],
      ["nao", "Não", "Posso usar raquetes mais duras e reativas."]] },
    { key: "verba", q: "Quanto você quer investir?", sub: "Mostramos primeiro as raquetes dentro do seu orçamento.", opts: [
      ["2000", "Até R$ 2.000", ""], ["3000", "Até R$ 3.000", ""], ["0", "Quero a melhor, sem limite", ""]] }
  ];

  let ans = store.get("bp_finder", {});
  let step = 0;
  const has = (p, k, v) => [].concat(p.attrs?.[k] ?? []).includes(v);
  const known = (p, k) => p.attrs?.[k] != null && [].concat(p.attrs[k]).length > 0;

  function score(p) {
    let s = 0, max = 0;
    const why = [];
    const check = (k, v, w, label) => {
      if (!v) return;
      max += w;
      if (!known(p, k)) { s += w * 0.5; return; } // sem dado: neutro
      if (has(p, k, v)) { s += w; why.push(label); }
    };
    check("nivel", ans.nivel, 3, A.nivel.opts[ans.nivel]);
    check("estilo", ans.estilo, 3, A.estilo.opts[ans.estilo]);
    check("peso", ans.peso, 2, A.peso.opts[ans.peso]?.split(" (")[0] && "Peso " + A.peso.opts[ans.peso].split(" (")[0].toLowerCase());
    if (ans.braco === "sim") { max += 2; if (!known(p, "dureza")) s += 1; else if (has(p, "dureza", "macia") || has(p, "dureza", "media")) { s += 2; why.push("Toque confortável"); } }
    const cap = +ans.verba;
    if (cap) { max += 3; if (p.price <= cap) { s += 3; why.push("Dentro do orçamento"); } else if (p.price <= cap * 1.15) s += 1; }
    if (p.oldPrice) why.push(`${Math.round((1 - p.price / p.oldPrice) * 100)}% off`);
    return { pct: max ? Math.round((s / max) * 100) : 50, why };
  }

  function renderStep() {
    const S = STEPS[step];
    root.innerHTML = `
      <div class="fd">
        <div class="fd__progress"><span style="width:${(step / STEPS.length) * 100}%"></span></div>
        <div class="fd__top"><button class="fd__back" ${step ? "" : "hidden"} data-back>← Voltar</button><span>${step + 1} de ${STEPS.length}</span></div>
        <h2 class="fd__q">${S.q}</h2>
        <p class="fd__sub">${S.sub}</p>
        <div class="fd__opts fd__opts--${S.opts.length}">${S.opts.map(([v, l, d]) => `
          <button class="fd__opt ${ans[S.key] === v && S.key in ans ? "is-on" : ""}" data-v="${v}"><b>${l}</b>${d ? `<span>${d}</span>` : ""}<i>→</i></button>`).join("")}</div>
      </div>`;
  }

  function renderResult() {
    const rackets = Object.values(P).filter((p) => p.cat === "raquetes").map((p) => ({ p, ...score(p) })).sort((a, b) => b.pct - a.pct || b.p.relevance - a.p.relevance);
    const [top, ...rest] = rackets;
    const q = new URLSearchParams({ cat: "raquetes" });
    ["nivel", "estilo", "peso"].forEach((k) => ans[k] && q.append("a_" + k, ans[k]));
    root.innerHTML = `
      <div class="fd fd--result">
        <div class="fd__progress"><span style="width:100%"></span></div>
        <div class="fd__top"><button class="fd__back" data-restart>↺ Refazer</button><span>Seu resultado</span></div>
        <h2 class="fd__q">Sua raquete ideal</h2>
        <p class="fd__sub">${[A.nivel.opts[ans.nivel], A.estilo.opts[ans.estilo], A.peso.opts[ans.peso]?.split(" (")[0], ans.braco === "sim" ? "conforto para o braço" : "", +ans.verba ? "até " + brl(+ans.verba) : ""].filter(Boolean).join(" · ")}</p>
        ${top ? `
        <a class="fd__best" href="produto.html?p=${top.p.slug}">
          <div class="fd__best-img"><img src="${top.p.img}" alt="" /></div>
          <div>
            <span class="fd__match">${top.pct}% compatível</span>
            <span class="pd__brand">${esc(top.p.brand)}</span>
            <h3>${esc(top.p.name)}</h3>
            <div class="fd__why">${top.why.map((w) => `<span>✓ ${esc(w)}</span>`).join("")}</div>
            <p class="fd__price">${top.p.oldPrice ? `<s>${brl(top.p.oldPrice)}</s>` : ""}<b>${brl(top.p.price)}</b></p>
            <span class="btn btn--dark">Ver raquete</span>
          </div>
        </a>` : ""}
        <h3 class="fd__more">Outras que combinam com você</h3>
        <div class="products">${rest.slice(0, 5).map((r) => pcard(r.p.slug)).join("")}</div>
        <div class="pl__more"><a class="btn btn--ghost" href="produtos.html?${q}">Ver todas as compatíveis</a></div>
      </div>`;
    U.paintFavs(); U.observeReveals(root); window.BPFX?.tilt(root);
    store.set("bp_finder", ans);
    // preferências vão para o perfil do cliente (CRM)
    SB?.auth.getSession().then(({ data }) => data.session && SB.auth.updateUser({ data: { racket_prefs: ans } })).catch(() => {});
    document.dispatchEvent(new CustomEvent("bp:quiz", { detail: ans }));
  }

  root.addEventListener("click", (e) => {
    const o = e.target.closest("[data-v]");
    if (o) { ans[STEPS[step].key] = o.dataset.v; step++; step < STEPS.length ? renderStep() : renderResult(); root.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (e.target.closest("[data-back]")) { step = Math.max(0, step - 1); renderStep(); }
    if (e.target.closest("[data-restart]")) { ans = {}; step = 0; renderStep(); }
  });
  ans.verba !== undefined && new URLSearchParams(location.search).has("resultado") ? renderResult() : renderStep();
});
