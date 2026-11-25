/* =========================================================
   BEACH POINT · PAINEL - tutorial guiado
   Destaca cada parte do painel com uma explicação simples.
   Avançar / Voltar / Pular, teclado (← → Esc) e progresso.
   Abre sozinho no primeiro acesso; depois, pelo botão "Tutorial".
   ========================================================= */
const TOUR_KEY = "bp_tour_done_v1";
const TOUR = [
  { center: true, emoji: "👋", title: "Bem-vindo ao painel da Beach Point!",
    text: "Este tutorial mostra, passo a passo, tudo o que você pode fazer aqui: ver pedidos, cadastrar produtos, trocar banners e fotos do site e muito mais.<br><br>Leva uns 3 minutos. Você pode <b>avançar</b>, <b>voltar</b> ou <b>pular</b> quando quiser, e rever depois pelo botão <b>Tutorial</b> no topo." },
  { route: "dashboard", el: "#side .side__nav", side: true, title: "O menu do painel",
    text: "Tudo fica aqui, separado em quatro grupos: <b>Loja</b> (vendas e produtos), <b>Site</b> (o que aparece para o cliente), <b>Clientes</b> e <b>Sistema</b>.<br>No celular, o menu abre pelo botão ☰ no canto de cima." },
  { route: "dashboard", el: "#dDays", title: "Visão geral",
    text: "A primeira tela resume a loja: faturamento, número de pedidos, ticket médio, produtos mais vendidos e estoque baixo.<br>Use estes botões para escolher o período: <b>Hoje, 7, 30 ou 90 dias</b>." },
  { route: "pedidos", el: "[data-nav=pedidos]", side: true, title: "Pedidos",
    text: "Aqui chegam todas as vendas do site. O número verde ao lado mostra quantos pedidos <b>pagos estão esperando envio</b>." },
  { route: "pedidos", el: "#oQ", title: "Encontrar e atualizar um pedido",
    text: "Busque por número, nome, CPF, telefone ou cidade. <b>Clique no pedido</b> para ver os itens, o endereço e mudar o status (pago → enviado → entregue) e informar o código de rastreio." },
  { route: "produtos", el: ".topbar__act a[href='#produtos/novo']", title: "Cadastrar um produto",
    text: "Clique em <b>+ Produto</b>. A tela mostra o produto do jeito que ele vai aparecer no site: <b>dê dois cliques</b> no nome, no preço ou na foto para editar. Depois ligue <b>Visível na loja</b> e clique em <b>Salvar alterações</b>.<br>Dica: a <b>primeira foto</b> é a que aparece na vitrine." },
  { route: "produtos", el: "#view", title: "Sua lista de produtos",
    text: "Aqui ficam todos os produtos. Clique em um para editar preço, estoque ou fotos. Para colocar em <b>oferta</b>, preencha o “preço antigo”. Para tirar do ar sem apagar, desligue <b>Visível na loja</b>." },
  { route: "cupons", el: "[data-nav=cupons]", side: true, title: "Cupons e ofertas",
    text: "Crie cupons de desconto (ex.: <b>VERAO10</b>) em porcentagem ou valor fixo, com validade e limite de uso. O cliente digita o cupom no checkout." },
  { route: "paginas", el: "#wbTree", title: "Páginas do site",
    text: "Aqui você edita o site. À esquerda ficam as páginas e as <b>seções</b> da página inicial (faixa de aviso, banners, vitrines, depoimentos…). Clique em uma seção para abrir o formulário dela à direita." },
  { route: "paginas", el: ".wb__stage", title: "Edite direto na prévia",
    text: "No meio aparece o site de verdade. <b>Dê dois cliques em um texto</b> para reescrever, ou em uma foto para trocar. Use os ícones de computador, tablet e celular para ver como fica em cada tela." },
  { route: "paginas", el: "[data-sec=hero]", title: "Banner principal: só imagem ou texto 🖼️",
    text: "Em <b>Banner principal</b> você escolhe: <b>Só imagem</b> (sua arte inteira, sem texto nem botão por cima) ou <b>Texto + foto</b>. Em <b>+ Adicionar banner</b>, envie a arte de computador, a de celular ou as duas, e clique em <b>Escolher</b> para dizer para onde ela leva (produto, categoria, marca ou coleção). <b>1 banner</b> fica fixo; <b>2 ou mais</b> viram slides.<br><b>Tamanho ideal:</b> 1840 × 964 px (computador) e 1080 × 1920 px (celular)." },
  { route: "midia", el: "#mUp", title: "Biblioteca de mídia",
    text: "Todas as imagens enviadas ficam guardadas aqui, já otimizadas para o site carregar rápido. Envie várias de uma vez e reaproveite depois em qualquer lugar do painel." },
  { center: true, emoji: "📤", title: "Três jeitos de colocar uma imagem",
    text: "Em qualquer campo de imagem do painel você pode:<br><br>1. <b>Arrastar a foto</b> do computador direto em cima do campo;<br>2. Clicar e escolher <b>Enviar do computador</b> (recomendado);<br>3. <b>Colar o link</b> de uma imagem da internet (https://…).<br><br>Prefira enviar o arquivo: o link de outro site pode sair do ar." },
  { route: "medidas", el: "[data-nav=medidas]", side: true, title: "Medidas e tamanhos 📐",
    text: "Na dúvida sobre o tamanho de uma foto, abra <b>Medidas e tamanhos</b>: tem a medida ideal de cada imagem do site. Cada campo de imagem também mostra o <b>tamanho ideal</b> logo acima, e o painel avisa se a foto escolhida vai aparecer cortada." },
  { route: "menus", el: "[data-nav=menus]", side: true, title: "Menus e FAQ",
    text: "Edite os menus do topo do site (com os produtos em destaque de cada categoria), os balões de categorias e as <b>perguntas frequentes</b>." },
  { route: "blog", el: "[data-nav=blog]", side: true, title: "Blog",
    text: "Escreva artigos com títulos, textos, imagens e vídeos. Bons artigos ajudam a loja a aparecer no Google. Também dá para criar pelo botão <b>Artigo</b> no topo." },
  { route: "crm", el: "[data-nav=crm]", side: true, title: "Clientes (CRM)",
    text: "Veja quem já comprou, quanto gastou e quando foi a última compra. Ótimo para mandar novidades e cupons para quem já é cliente." },
  { route: "avaliacoes", el: "[data-nav=avaliacoes]", side: true, title: "Avaliações",
    text: "As avaliações que os clientes deixam nos produtos chegam aqui primeiro. Você <b>aprova</b> as que devem aparecer no site." },
  { route: "analytics", el: "[data-nav=analytics]", side: true, title: "Analytics e mapa de calor",
    text: "Veja quantas pessoas visitaram o site, de onde vieram, quais páginas mais acessaram e onde mais clicam (mapa de calor)." },
  { route: "config", el: "[data-nav=config]", side: true, title: "Configurações",
    text: "Dados da loja (contatos, redes sociais, CNPJ), desconto no Pix, parcelamento e a lista de <b>administradores</b>, onde você dá acesso ao painel para outra pessoa." },
  { el: ".side__store", side: true, title: "Ver a loja",
    text: "Abre o site em outra aba para você conferir como ficou. Tudo que você salva no painel aparece no site em poucos segundos." },
  { el: "#tourBtn", title: "Precisa rever?",
    text: "Clique em <b>Tutorial</b> sempre que quiser repetir este passo a passo." },
  { center: true, emoji: "🎉", title: "Pronto! Você já sabe usar o painel.",
    text: "Lembre-se: <b>salve</b> depois de cada alteração (botão verde). Se algo der errado, nada se perde: é só voltar e editar de novo.<br><br>Boas vendas!" }
];

const tour = { i: 0, root: null };
const isMobile = () => matchMedia("(max-width: 900px)").matches;

function startTour(at = 0) {
  endTour(false);
  tour.i = at;
  const r = document.createElement("div");
  r.className = "tour";
  r.innerHTML = `<div class="tour__shade"></div><div class="tour__spot"></div>
    <div class="tour__pop" role="dialog" aria-live="polite">
      <div class="tour__bar"><i></i></div>
      <div class="tour__body"></div>
      <div class="tour__foot">
        <button class="link tour__skip" data-t="skip">Pular tutorial</button>
        <div class="tour__nav"><button class="btn btn--sm" data-t="prev">${ic("left")} Voltar</button><button class="btn btn--sm btn--primary" data-t="next">Avançar ${ic("right")}</button></div>
      </div>
    </div>`;
  document.body.appendChild(r);
  tour.root = r;
  r.addEventListener("click", (e) => {
    const b = e.target.closest("[data-t]");
    if (!b) return;
    if (b.dataset.t === "next") go(tour.i + 1);
    if (b.dataset.t === "prev") go(tour.i - 1);
    if (b.dataset.t === "skip") endTour(true);
    if (b.dataset.t === "dot") go(+b.dataset.n);
  });
  document.addEventListener("keydown", tourKey);
  addEventListener("resize", place);
  addEventListener("scroll", place, true);
  requestAnimationFrame(() => r.classList.add("is-on"));
  go(at);
}
function tourKey(e) {
  if (!tour.root) return;
  if (e.key === "ArrowRight") go(tour.i + 1);
  else if (e.key === "ArrowLeft") go(tour.i - 1);
  else if (e.key === "Escape") endTour(true);
}
function endTour(done = true) {
  if (done) { try { localStorage.setItem(TOUR_KEY, "1"); } catch {} }
  document.removeEventListener("keydown", tourKey);
  removeEventListener("resize", place);
  removeEventListener("scroll", place, true);
  $("#side")?.classList.remove("is-open");
  if (tour.root) { const r = tour.root; r.classList.remove("is-on"); setTimeout(() => r.remove(), 250); tour.root = null; }
}
const waitFor = (sel, ms = 4000) => new Promise((res) => {
  const t0 = Date.now();
  const tick = () => { const el = document.querySelector(sel); if (el && el.getBoundingClientRect().width) return res(el); if (Date.now() - t0 > ms) return res(null); setTimeout(tick, 80); };
  tick();
});
async function go(n) {
  if (!tour.root) return;
  if (n >= TOUR.length) return endTour(true);
  if (n < 0) return;
  tour.i = n;
  const s = TOUR[n], r = tour.root;
  // conteúdo
  $(".tour__bar i", r).style.width = ((n + 1) / TOUR.length) * 100 + "%";
  $(".tour__body", r).innerHTML = `
    <span class="tour__step">Passo ${n + 1} de ${TOUR.length}</span>
    ${s.emoji ? `<div class="tour__emoji">${s.emoji}</div>` : ""}
    <h3>${s.title}</h3><p>${s.text}</p>
    <div class="tour__dots">${TOUR.map((_, k) => `<button data-t="dot" data-n="${k}" class="${k === n ? "is-on" : k < n ? "is-done" : ""}" aria-label="Ir para o passo ${k + 1}"></button>`).join("")}</div>`;
  $("[data-t=prev]", r).disabled = n === 0;
  $("[data-t=next]", r).innerHTML = n === 0 ? `Começar ${ic("right")}` : n === TOUR.length - 1 ? `Concluir ${ic("check")}` : `Avançar ${ic("right")}`;
  $(".tour__skip", r).hidden = n === TOUR.length - 1;
  // navegação até a tela do passo
  if (s.route) {
    const cur = (location.hash.slice(1) || "dashboard").split("/")[0];
    if (cur !== s.route || location.hash.includes("/")) location.hash = s.route;
  }
  const side = $("#side");
  if (side) side.classList.toggle("is-open", !!(s.side && isMobile()));
  tour.target = null;
  r.classList.toggle("is-center", !!s.center);
  r.classList.add("is-moving");
  if (!s.center && s.el) {
    const el = await waitFor(s.el);
    if (tour.i !== n || !tour.root) return; // usuário já mudou de passo
    tour.target = el;
    if (!el) r.classList.add("is-center");
    else {
      const b = el.getBoundingClientRect();
      if (b.top < 70 || b.bottom > innerHeight - 20) el.scrollIntoView({ block: "center" });
    }
  }
  place();
  requestAnimationFrame(() => r.classList.remove("is-moving"));
  $("[data-t=next]", r).focus({ preventScroll: true });
}
function place() {
  const r = tour.root;
  if (!r) return;
  const spot = $(".tour__spot", r), pop = $(".tour__pop", r), el = tour.target;
  if (!el || r.classList.contains("is-center")) {
    spot.style.cssText = `left:50%;top:50%;width:0;height:0;`;
    pop.style.left = Math.max(12, (innerWidth - pop.offsetWidth) / 2) + "px";
    pop.style.top = Math.max(12, (innerHeight - pop.offsetHeight) / 2) + "px";
    return;
  }
  const pad = 8, b = el.getBoundingClientRect();
  const x = Math.max(4, b.left - pad), y = Math.max(4, b.top - pad);
  const w = Math.min(innerWidth - 8, b.width + pad * 2), h = Math.min(innerHeight - 8, b.height + pad * 2);
  spot.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
  // balão: à direita, abaixo, acima ou à esquerda (o que couber)
  const pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 16;
  let px, py;
  if (x + w + gap + pw < innerWidth - 12) { px = x + w + gap; py = y; }
  else if (y + h + gap + ph < innerHeight - 12) { px = x; py = y + h + gap; }
  else if (y - gap - ph > 12) { px = x; py = y - gap - ph; }
  else if (x - gap - pw > 12) { px = x - gap - pw; py = y; }
  else { px = (innerWidth - pw) / 2; py = innerHeight - ph - 12; }
  pop.style.left = Math.min(Math.max(12, px), innerWidth - pw - 12) + "px";
  pop.style.top = Math.min(Math.max(12, py), innerHeight - ph - 12) + "px";
}

document.addEventListener("click", (e) => { if (e.target.closest("#tourBtn")) startTour(0); });
/* primeiro acesso: abre sozinho quando o painel terminar de carregar */
(function autoTour() {
  let seen = false;
  try { seen = !!localStorage.getItem(TOUR_KEY); } catch {}
  if (seen || /[?&]notour/.test(location.search)) return;
  const t0 = Date.now();
  const check = () => { if ($("#tourBtn") && $("#view .loading") == null) return setTimeout(() => !tour.root && startTour(0), 600); setTimeout(check, 700); };
  check();
})();
