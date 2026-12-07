/* =========================================================
   Popula o Supabase com os produtos e textos atuais do site.
   Uso (uma vez):  node scripts/seed.js
   Não sobrescreve o que já existe (upsert só cria o que falta,
   a não ser com --force).
   ========================================================= */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
require("../api/_lib/env");
const { sb } = require("../api/_lib/supabase");

const force = process.argv.includes("--force");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../data.js"), "utf8"), ctx);
const BP = ctx.window.BP;

(async () => {
  // ---------- produtos ----------
  const rows = Object.entries(BP.products).map(([slug, p], i) => ({
    slug,
    name: p.name,
    brand: p.brand,
    cat: p.cat,
    price: p.price,
    old_price: p.oldPrice || null,
    tag: p.tag || null,
    description: p.desc || null,
    images: [p.img],
    external_url: p.url ? BP.company.shop + p.url : null,
    sort: i,
    relevance: p.contain ? 10 : 0,
    featured: false,
    weight_kg: p.cat === "raquetes" ? 0.8 : p.cat === "raqueteiras" ? 1.5 : 0.4,
    dims: p.cat === "raquetes" ? { h: 6, w: 30, l: 55 } : p.cat === "raqueteiras" ? { h: 20, w: 35, l: 60 } : { h: 8, w: 25, l: 30 }
  }));
  await sb(`/rest/v1/products?on_conflict=slug`, { method: "POST", headers: { Prefer: `resolution=${force ? "merge" : "ignore"}-duplicates` }, body: rows });
  console.log("✓ produtos:", rows.length);

  // ---------- conteúdo ----------
  const content = {
    store: { ...BP.company, pix_discount: BP.PIX_DISCOUNT, installments: BP.INSTALLMENTS, reviews_auto_approve: false, free_shipping_min: 0 },
    announcement: { active: true, text: "USE O CUPOM PRIMEIRACOMPRA E GARANTA DESCONTO!", link: "produtos.html", bg: "#cdfe6d" },
    hero: {
      kicker: "Acompanhe sua Evolução", title1: "JOGUE SEM", title2: "LIMITES",
      text: "A Beach Point é a loja ideal para quem ama beach tennis, oferecendo uma variedade incrível de equipamentos e acessórios para todos os níveis. Desde raquetes de alta qualidade até bolas e roupas especiais, tudo para você aproveitar ao máximo o esporte na praia.",
      button: "Saiba Mais", link: "#kit", image: "assets/img/hero-girl.webp", word: "Beach"
    },
    home: {
      kit1: { title: "MONTE SEU KIT DE BEACH TENNIS", items: BP.rows.kit1 },
      kit2: { title: "MONTE SEU KIT DE BEACH TENNIS", items: BP.rows.kit2 },
      offers: { active: true, title: "OFERTAS DA SEMANA", items: ["heroes-the-bull-2025", "heroes-rebel-2425", "nox-v10", "heroes-starlight-ruby", "nox-fly10"] },
      equip: { title: "Os melhores equipamentos com a máxima qualidade você só encontra na", accent: "BEACH POINT", text: "Na BEACH POINT, você encontra equipamentos de alta qualidade que garantem o melhor desempenho para suas atividades.", cards: BP.equipCards },
      collections: [
        { title: "MASCULINO", text: "Leveza e liberdade para jogar na areia.", image: "assets/img/col-masculino.webp", link: "produtos.html?cat=roupas" },
        { title: "FEMININO", text: "Seu ritmo, seu jogo, seu próximo desafio.", image: "assets/img/col-feminino.webp", link: "produtos.html?cat=roupas" },
        { title: "ACESSÓRIOS", text: "Os detalhes que fazem a diferença no seu jogo.", image: "assets/img/col-acessorios.webp", link: "produtos.html?cat=acessorios" },
        { title: "RAQUETEIRAS", text: "Tudo para o treino, em um só lugar.", image: "assets/img/col-raqueteiras.webp", link: "produtos.html?cat=raqueteiras" }
      ],
      brands: BP.brands,
      testimonials: BP.testimonials,
      influencers: BP.influencers
    },
    categories: BP.categories,
    mega: BP.mega,
    faq: BP.faq,
    seo: { title: "Beach Point | Jogue sem limites", description: "Beach Point: loja especializada em beach tennis." },
    blog: { title: "Blog Beach Point", subtitle: "Dicas, reviews de raquetes e tudo sobre beach tennis.", categories: ["Dicas", "Raquetes", "Treino", "Torneios", "Novidades"] }
  };
  const crows = Object.entries(content).map(([key, value]) => ({ key, value }));
  await sb(`/rest/v1/site_content?on_conflict=key`, { method: "POST", headers: { Prefer: `resolution=${force ? "merge" : "ignore"}-duplicates` }, body: crows });
  console.log("✓ conteúdo:", crows.map((r) => r.key).join(", "));

  // ---------- cupom inicial ----------
  await sb(`/rest/v1/coupons?on_conflict=code`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: [{ code: "PRIMEIRACOMPRA", type: "percent", value: 5, description: "Desconto de primeira compra", active: true }] });
  console.log("✓ cupom PRIMEIRACOMPRA (5%) — ajuste o valor no painel");
})().catch((e) => { console.error(e); process.exit(1); });
