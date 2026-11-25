/* =========================================================
   BEACH POINT - dados do site
   Edite aqui produtos, links, depoimentos, FAQ etc.
   ---------------------------------------------------------
   STORE_URL: quando a loja estiver no ar, coloque a URL base
   (ex.: "https://www.sualoja.com.br/produtos"). Com ela preenchida,
   clicar num produto abre a página real: STORE_URL + "/" + slug.
   Vazio = abre a visualização rápida (modal) aqui no site.
   PREÇOS abaixo são PLACEHOLDERS - troque pelos valores reais.
   ========================================================= */
window.BP = {
  STORE_URL: "",

  /* Dados reais da loja (beachpoint.com.br) */
  company: {
    name: "Beach Point",
    legal: "BP SPORTS LTDA",
    cnpj: "54.060.043/0001-91",
    address: "Rua Manoel Carreira Bernardino, 646, 86600-111, Rolândia, PR",
    phone: "(43) 99830-2091",
    whatsapp: "5543998302091",
    email: "beachpointoficial@gmail.com",
    instagram: "https://www.instagram.com/beachpoint.oficial/",
    facebook: "https://www.facebook.com/people/Beach-Point-Londrina/61569292777728/",
    youtube: "https://www.youtube.com/@vinidabeachpoint",
    shop: "https://www.beachpoint.com.br"
  },
  /* Características das raquetes (filtros e "Encontre sua raquete").
     O lojista marca cada raquete no painel > Produtos > Características. */
  ATTRS: {
    nivel:   { label: "Nível", multi: true, opts: { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" } },
    estilo:  { label: "Estilo de jogo", multi: true, opts: { potencia: "Potência", controle: "Controle", agilidade: "Agilidade" } },
    peso:    { label: "Peso", opts: { leve: "Leve (até 330 g)", medio: "Médio (330 a 350 g)", pesado: "Pesado (acima de 350 g)" } },
    dureza:  { label: "Toque / núcleo", opts: { macia: "Macia (mais conforto)", media: "Média", dura: "Dura (mais potência)" } },
    carbono: { label: "Tecnologia", opts: { "3k": "Carbono 3K", "6k": "Carbono 6K", "12k": "Carbono 12K", "18k": "Carbono 18K", "24k": "Carbono 24K", fibra: "Fibra de vidro" } },
    balanco: { label: "Balanço", opts: { cabeca: "Na cabeça", equilibrado: "Equilibrado", cabo: "No cabo" } }
  },
  PIX_DISCOUNT: 0.07,   // desconto aproximado no Pix praticado na loja
  INSTALL_MODE: "value", // value | plain | hide (painel → Configurações → Vendas)
  INSTALLMENTS: 10,     // parcelamento exibido nos produtos

  products: {
    // ======== CATÁLOGO REAL (beachpoint.com.br) - preços conforme o site ========
    "heroes-starlight-2027":   { name: "Raquete HEROE'S Starlight 2027 - Giulia Gasparri & Ninny Valentini", brand: "Heroe's", cat: "raquetes", price: 3649.9, tag: "Pré-venda", img: "assets/catalog/heroes-starlight-2027.webp", url: "/products/pre-venda-raquete-heroes-starlight-2027-mattia-spoto-c-tratamento-copia" },
    "heroes-show-2026":        { name: "Raquete HEROE'S Show 2026 - Sophia Chow", brand: "Heroe's", cat: "raquetes", price: 3649.99, oldPrice: 3699.0, img: "assets/catalog/heroes-show-2026.webp", url: "/products/raquete-heroes-show-2026-sophia-chow" },
    "nox-ng17-2026":           { name: "Raquete NOX NG17 2026 - Nicolas Gianotti", brand: "NOX", cat: "raquetes", price: 2799.99, oldPrice: 3399.99, img: "assets/catalog/nox-ng17-2026.webp", url: "/products/raquete-nox-ng17-2026-nicolas-gianotti" },
    "ama-kronos-2026":         { name: "Raquete AMA SPORT Kronos 2026", brand: "AMA Sport", cat: "raquetes", price: 2699.99, img: "assets/catalog/ama-kronos-2026.webp", url: "/products/raquete-ama-sport-kronos-2026" },
    "ama-athena-ivory":        { name: "Raquete AMA SPORT Athena Ivory - Ed. Limitada", brand: "AMA Sport", cat: "raquetes", price: 2799.99, tag: "Ed. limitada", img: "assets/catalog/ama-athena-ivory.webp", url: "/products/raquete-ama-sport-athena-ivory-ed-limitada" },
    "ama-poison-bee-2026":     { name: "Raquete AMA SPORT Bee True Poison Bee 2026 - Giovanni Cariani", brand: "AMA Sport", cat: "raquetes", price: 2699.99, img: "assets/catalog/ama-poison-bee-2026.webp", url: "/products/raquete-ama-sport-bee-true-poison-bee-2026-giovanni-cariani" },
    "ama-raptor-bee":          { name: "Raquete AMA SPORT Bee True Raptor Bee - Ed. Limitada", brand: "AMA Sport", cat: "raquetes", price: 3319.99, oldPrice: 3599.0, img: "assets/catalog/ama-raptor-bee.webp", url: "/products/raquete-ama-sport-bee-true-raptor-bee-ed-limitada" },
    "heroes-arion":            { name: "Raquete HEROE'S Arion - André Baran", brand: "Heroe's", cat: "raquetes", price: 3649.99, img: "assets/catalog/heroes-arion.webp", url: "/products/raquete-heroes-arion-andre-baran" },
    "heroes-starlight-ruby":   { name: "Raquete HEROE'S Starlight Ruby - Giulia Gasparri & Ninny Valentini", brand: "Heroe's", cat: "raquetes", price: 2999.99, oldPrice: 3649.99, img: "assets/catalog/heroes-starlight-ruby.webp", url: "/products/raquete-heroes-starlight-ruby-giulia-gasparri-ninny-valentini" },
    "heroes-rebel-2026":       { name: "Raquete HEROE'S Rebel 2026 - Mattia Spoto", brand: "Heroe's", cat: "raquetes", price: 2699.99, oldPrice: 3649.99, img: "assets/catalog/heroes-rebel-2026.webp", url: "/products/raquete-heroes-rebel-2026-mattia-spoto" },
    "nox-fly10":               { name: "Raquete NOX Fly10 - Théo Irigaray", brand: "NOX", cat: "raquetes", price: 2499.0, oldPrice: 2999.99, img: "assets/catalog/nox-fly10.webp", url: "/products/raquete-nox-fly10-theo-irigaray" },
    "nox-v10":                 { name: "Raquete NOX V-10 - Vero Casadei", brand: "NOX", cat: "raquetes", price: 2499.99, oldPrice: 3199.99, img: "assets/catalog/nox-v10.webp", url: "/products/raquete-nox-v-10-vero-casadei" },
    "heroes-fierce":           { name: "Raquete HEROE'S Fierce - Michele Cappelletti", brand: "Heroe's", cat: "raquetes", price: 2699.99, oldPrice: 3649.99, img: "assets/catalog/heroes-fierce.webp", url: "/products/raquete-heroes-fierce-michele-cappelletti" },
    "nox-varadero":            { name: "Raquete NOX Varadero", brand: "NOX", cat: "raquetes", price: 2199.99, oldPrice: 2899.99, img: "assets/catalog/nox-varadero.webp", url: "/products/pre-venda-raquete-nox-nova87-elizaveta-kudinova-anastasia-semenova-com-tratamento-copia" },
    "zeiq-light-black":        { name: "Raquete ZEIQ Light Black - Special Edition", brand: "ZEIQ", cat: "raquetes", price: 2399.99, img: "assets/catalog/zeiq-light-black.webp", url: "/products/raquete-zeiq-ligth-black" },
    "kona-aria":               { name: "Raquete KONA Aria by Pininfarina", brand: "Kona", cat: "raquetes", price: 3299.0, img: "assets/catalog/kona-aria.webp", url: "/products/raquete-kona-aria-by-pininfarina" },
    "zeiq-storm":              { name: "Raquete ZEIQ Storm", brand: "ZEIQ", cat: "raquetes", price: 2299.99, img: "assets/catalog/zeiq-storm.webp", url: "/products/raquete-zeiq-storm" },
    "mormaii-vitoria-3":       { name: "Raquete Mormaii Vitória Marchezin III", brand: "Mormaii", cat: "raquetes", price: 2399.99, oldPrice: 2499.99, img: "assets/catalog/mormaii-vitoria-3.webp", url: "/products/pre-venda-raquete-mormaii-vitoria-marchezin-iii" },
    "ama-proteo-2026":         { name: "Raquete AMA SPORT Proteo 2026", brand: "AMA Sport", cat: "raquetes", price: 2699.99, img: "assets/catalog/ama-proteo-2026.webp", url: "/products/raqquete-ama-sport-proteo-2026" },
    "minimalist-monaco":       { name: "Raquete MINIMALIST Mônaco - Isadora Simões", brand: "Minimalist", cat: "raquetes", price: 2499.99, img: "assets/catalog/minimalist-monaco.webp", url: "/products/pre-venda-raquete-minimalist-monaco" },
    "heroes-the-bull-2025":    { name: "Raquete HEROE'S The Bull 2025 - Diego Bollettinari", brand: "Heroe's", cat: "raquetes", price: 2299.99, oldPrice: 3399.99, img: "assets/catalog/heroes-the-bull-2025.webp", url: "/products/raquete-heroes-the-bull-2025-diego-bollettinari" },
    "heroes-rebel-2425":       { name: "Raquete HEROE'S Rebel 2024/25 - Mattia Spoto", brand: "Heroe's", cat: "raquetes", price: 2499.99, oldPrice: 3699.99, img: "assets/catalog/heroes-rebel-2425.webp", url: "/products/raquete-heroes-rebel-2024-25-mattia-spoto" },
    "dropshot-orion-attack":   { name: "Raquete DROPSHOT Orion Attack - Greta Giusti", brand: "Drop Shot", cat: "raquetes", price: 2399.99, oldPrice: 2799.99, img: "assets/catalog/dropshot-orion-attack.webp", url: "/products/raquete-dropshot-orion-attack-greta-giusti" },
    "zeiq-new-light":          { name: "Raquete ZEIQ New Light - Leonardo Branco", brand: "ZEIQ", cat: "raquetes", price: 2399.99, oldPrice: 2499.99, img: "assets/catalog/zeiq-new-light.webp", url: "/products/raquete-zeiq-new-light-leonardo-branco-com-tratamento" },
    "polo-ama-style-bege":     { name: "Camiseta Polo AMA Style - Bege", brand: "AMA Sport", cat: "roupas", price: 259.99, img: "assets/catalog/polo-ama-style-bege.webp", url: "/products/camiseta-polo-ama-style-bege" },
    "camiseta-ama-tech":       { name: "Camiseta AMA SPORT Ama Tech - Degradê", brand: "AMA Sport", cat: "roupas", price: 200.0, img: "assets/catalog/camiseta-ama-tech-degrade.webp", url: "/products/camiseta-ama-tech-degrade" },
    "bermuda-heroes-preta":    { name: "Bermuda HEROE'S - Preta", brand: "Heroe's", cat: "roupas", price: 349.99, oldPrice: 399.99, img: "assets/catalog/bermuda-heroes-preta.webp", url: "/products/bermuda-heroes-preta" },
    "saia-nox-pro":            { name: "Saia NOX Pro - Verde c/ Branco", brand: "NOX", cat: "roupas", price: 562.99, img: "assets/catalog/saia-nox-pro-verde.webp", url: "/products/saia-nox-pro-verde-c-branco" },
    "raqueteira-thunder-gold": { name: "Raqueteira HEROE'S Thunder Starlight Gold", brand: "Heroe's", cat: "raqueteiras", price: 1399.99, img: "assets/catalog/raqueteira-heroes-thunder-gold.webp", url: "/products/raqueteira-heroes-thunder-starlight-gold" },
    "mochila-atlas-gold":      { name: "Mochila HEROE'S Starlight Gold Atlas", brand: "Heroe's", cat: "raqueteiras", price: 1249.99, img: "assets/catalog/mochila-heroes-atlas-gold.webp", url: "/products/mochila-heroes-starlight-gold-atlas" }
  },

  /* Categorias da barra (balão ao passar o mouse) - 3 produtos cada; "todas" mostra mais */
  categories: {
    raquetes:    { label: "Raquetes",    items: ["nox-ng17-2026", "ama-kronos-2026", "heroes-show-2026"] },
    bolas:       { label: "Bolas",       items: [] },
    roupas:      { label: "Roupas",      items: ["polo-ama-style-bege", "saia-nox-pro", "bermuda-heroes-preta"] },
    raqueteiras: { label: "Raqueteiras", items: ["raqueteira-thunder-gold", "mochila-atlas-gold"] },
    acessorios:  { label: "Acessórios",  items: [] },
    kits:        { label: "Kits",        items: [] },
    todas:       { label: "Todas as categorias", items: ["heroes-starlight-2027", "polo-ama-style-bege", "raqueteira-thunder-gold", "nox-fly10", "mochila-atlas-gold", "camiseta-ama-tech"] }
  },

  /* Mega menu da navbar - links: [texto, url] */
  mega: {
    lancamentos: { title: "Lançamentos", tag: "Novo", href: "produtos.html?ordem=novidades", links: [["Raquetes 2026/27", "produtos.html?cat=raquetes&q=2026"], ["Linha Heroe's", "produtos.html?marca=Heroe's"], ["Linha AMA Sport", "produtos.html?marca=AMA Sport"], ["NOX", "produtos.html?marca=NOX"], ["Ver todos os lançamentos", "produtos.html?ordem=novidades"]], items: ["heroes-starlight-2027", "kona-aria", "zeiq-light-black", "mochila-atlas-gold"] },
    raquetes:    { title: "Raquetes", href: "produtos.html?cat=raquetes", links: [["Heroe's", "produtos.html?cat=raquetes&marca=Heroe's"], ["AMA Sport", "produtos.html?cat=raquetes&marca=AMA Sport"], ["NOX", "produtos.html?cat=raquetes&marca=NOX"], ["ZEIQ", "produtos.html?cat=raquetes&marca=ZEIQ"], ["Raquetes em oferta", "produtos.html?cat=raquetes&oferta=1"], ["Ver todas", "produtos.html?cat=raquetes"]], items: ["nox-ng17-2026", "ama-athena-ivory", "heroes-arion", "minimalist-monaco"] },
    acessorios:  { title: "Acessórios", href: "produtos.html?cat=acessorios", links: [["Bonés", "produtos.html?cat=acessorios&q=bone"], ["Bolas", "produtos.html?cat=bolas"], ["Calçados", "produtos.html?cat=acessorios&q=tenis"], ["Kits", "produtos.html?cat=kits"], ["Ver todos", "produtos.html?cat=acessorios"]], items: [] },
    vestuario:   { title: "Vestuário", href: "produtos.html?cat=roupas", links: [["Camisetas e polos", "produtos.html?cat=roupas&q=camiseta"], ["Saias", "produtos.html?cat=roupas&q=saia"], ["Tops", "produtos.html?cat=roupas&q=top"], ["Bermudas e calças", "produtos.html?cat=roupas&q=cal"], ["Ver tudo", "produtos.html?cat=roupas"]], items: ["polo-ama-style-bege", "camiseta-ama-tech", "saia-nox-pro", "bermuda-heroes-preta"] },
    mochilas:    { title: "Mochilas & Raqueteiras", href: "produtos.html?cat=raqueteiras", links: [["Mochilas", "produtos.html?cat=raqueteiras&q=mochila"], ["Raqueteiras", "produtos.html?cat=raqueteiras&q=raqueteira"], ["Linha Heroe's", "produtos.html?cat=raqueteiras&marca=Heroe's"], ["Ver todas", "produtos.html?cat=raqueteiras"]], items: ["raqueteira-thunder-gold", "mochila-atlas-gold"] },
    black:       { title: "Black November", tag: "Ofertas", href: "produtos.html?oferta=1", links: [["Todas as ofertas", "produtos.html?oferta=1"], ["Raquetes em oferta", "produtos.html?cat=raquetes&oferta=1"], ["Roupas em oferta", "produtos.html?cat=roupas&oferta=1"], ["Maiores descontos", "produtos.html?oferta=1&ordem=desconto"]], items: ["heroes-the-bull-2025", "heroes-rebel-2425", "nox-v10", "heroes-starlight-ruby"] }
  },

  /* Vitrines "Monte seu kit" */
  rows: {
    kit1: ["nox-ng17-2026", "raqueteira-thunder-gold", "polo-ama-style-bege", "saia-nox-pro", "mochila-atlas-gold"],
    kit2: ["ama-athena-ivory", "camiseta-ama-tech", "bermuda-heroes-preta", "heroes-rebel-2026", "kona-aria"]
  },

  /* Cards da linha vertical animada (seção "Os melhores equipamentos") */
  equipCards: [
    { img: "assets/img/equip.webp", flip: true, pos: "50% 21%", title: "Beach Point", text: "Beach Point is a dynamic company dedicated to providing exceptional coastal experiences and innovative solutions for beach lovers." },
    { img: "assets/products/p-raquetes4.webp", pos: "50% 60%", title: "Beach Point", text: "Beach Point is a dynamic company dedicated to providing exceptional coastal experiences and innovative solutions for beach lovers." },
    { img: "assets/img/equip.webp", flip: true, pos: "50% 21%", title: "Beach Point", text: "Beach Point is a dynamic company dedicated to providing exceptional coastal experiences and innovative solutions for beach lovers." },
    { img: "assets/products/p-atleta.webp", pos: "50% 25%", title: "Beach Point", text: "Beach Point is a dynamic company dedicated to providing exceptional coastal experiences and innovative solutions for beach lovers." }
  ],

  /* Logos (linha horizontal) */
  brands: [
    { src: "assets/img/logo-dropshot-e16.webp", w: 119, h: 40 },
    { src: "assets/img/logo-dropshot-1.webp",   w: 107, h: 43 },
    { src: "assets/img/logo-zand.webp",         w: 58,  h: 58 },
    { src: "assets/img/logo-ama.webp",          w: 119, h: 40 },
    { src: "assets/img/logo-ama-2.webp",        w: 119, h: 30 },
    { src: "assets/img/logo-dropshot-1.webp",   w: 119, h: 48 },
    { src: "assets/img/logo-dropshot-106.webp", w: 119, h: 40 },
    { src: "assets/img/logo-dropshot-45d.webp", w: 119, h: 40 },
    { src: "assets/img/logo-dropshot-75a.webp", w: 119, h: 40 },
    { src: "assets/img/logo-dropshot-be9.webp", w: 119, h: 40 }
  ],

  /* Depoimentos - PLACEHOLDERS (troque por relatos reais) */
  testimonials: [
    { name: "Alex Johnson",    meta: "32, Miami",            text: "Os treinadores são muito atenciosos. Minha evolução no jogo tem sido incrível.", img: "assets/img/dep-alex.webp", pos: "50% 30%", avatar: "assets/img/avatar-alex.webp" },
    { name: "Próximo jogador", meta: "Relato da comunidade", text: "Uma experiência incrível dentro e fora da quadra.", img: "assets/img/dep-duplas.webp", pos: "50% 25%", avatar: "assets/img/avatar-next.webp", dark: true },
    { name: "Nome do jogador", meta: "Cidade",               text: "Escreva aqui o depoimento do cliente sobre a Beach Point.", img: "assets/img/col-masculino.webp", pos: "40% 25%" },
    { name: "Nome da jogadora", meta: "Cidade",              text: "Escreva aqui o depoimento da cliente sobre a Beach Point.", img: "assets/img/col-feminino.webp", pos: "50% 30%", dark: true },
    { name: "Nome do jogador", meta: "Cidade",               text: "Escreva aqui o depoimento do cliente sobre a Beach Point.", img: "assets/products/p-atleta.webp", pos: "50% 20%" }
  ],

  /* Influenciadores - "Quem inspira o seu jogo" */
  influencers: [
    { name: "Nikola Jokić",   img: "assets/img/inf-jokic.webp",   href: "#" },
    { name: "Noah Lyles",     img: "assets/img/inf-lyles.webp",   href: "#" },
    { name: "Carlin Isles",   img: "assets/img/inf-isles.webp",   href: "#" },
    { name: "Jordan Collins", img: "assets/img/inf-collins.webp", href: "#" }
  ],

  /* FAQ - textos genéricos, ajuste às políticas reais da loja */
  faq: [
    { q: "Como escolher a raquete ideal para o meu nível?", a: "Iniciantes costumam se adaptar melhor a raquetes mais leves e com núcleo macio, que ajudam no conforto e no controle. Jogadores intermediários e avançados podem buscar modelos com mais rigidez para ganhar potência. Se ficar em dúvida, fale com nosso time pelo WhatsApp que a gente te ajuda a escolher." },
    { q: "Vocês entregam para todo o Brasil?", a: "Sim! Atendemos de Londrina para o país inteiro. O prazo e o valor do frete variam conforme o seu CEP e são calculados na finalização da compra. Veja mais em Frete e Entregas." },
    { q: "Posso trocar ou devolver um produto?", a: "Sim. Você tem 7 dias corridos após o recebimento para desistir da compra, e trocas por tamanho ou modelo podem ser solicitadas pelo WhatsApp. O produto deve estar sem sinais de uso e na embalagem original. Confira a página de Trocas e Devoluções." },
    { q: "Quais são as formas de pagamento?", a: "Aceitamos Pix (com desconto) e cartões de crédito Visa, Mastercard, Elo, American Express e Hipercard, em até 10x. O pagamento é processado em ambiente seguro." },
    { q: "Os produtos têm garantia?", a: "Todos os produtos vendidos pela Beach Point são originais e contam com a garantia do fabricante contra defeitos de fabricação." },
    { q: "Vocês montam kits personalizados?", a: "Sim! Na seção Monte seu Kit você combina raquete, bolas, raqueteira e acessórios. Para kits sob medida (equipes, escolinhas, presentes), fale com a gente." }
  ]
};

/* Completa campos derivados (marca, ordem de lançamento, imagem "contain") */
(() => {
  const BRANDS = ["Heroes", "AMA", "Zand", "NOX", "Macaw", "Minimalist", "Monaco", "Drop Shot", "Dryfit"];
  Object.entries(window.BP.products).forEach(([slug, p], i) => {
    p.slug = slug;
    p.order = i;                                    // ordem do catálogo = mais novos primeiro
    p.contain = p.img.includes("/catalog/");        // fotos de estúdio com fundo branco
    if (!p.brand) {
      const b = BRANDS.find((b) => p.name.toLowerCase().includes(b.toLowerCase()));
      p.brand = b === "Heroes" ? "Heroe's" : b === "AMA" ? "AMA Sport" : b === "Monaco" ? "Minimalist" : b === "Dryfit" ? "Beach Point" : b || "Beach Point";
    }
  });
})();
