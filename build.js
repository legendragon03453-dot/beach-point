/* =========================================================
   BEACH POINT - gerador das páginas (sem dependências)
   Uso:  node build.js
   ---------------------------------------------------------
   Monta cada página de src/pages/*.html com o cabeçalho,
   rodapé e overlays de src/partials/, e grava o HTML final
   na raiz do site (index.html, produtos.html, …).
   Cabeçalho de cada página (comentário no topo):
     title / description / page / preload / css / js
   CSS e JS recebem ?v=<hash> para cache longo e seguro.
   ========================================================= */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const ver = (p) => crypto.createHash("md5").update(fs.readFileSync(path.join(ROOT, p))).digest("hex").slice(0, 8);
const asset = (p) => `${p}?v=${ver(p)}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const header = read("src/partials/header.html");
const footer = read("src/partials/footer.html");
const overlays = read("src/partials/overlays.html");

const LOADER = `
  <div class="loader" id="loader" aria-hidden="true">
    <div class="loader__inner">
      <img src="assets/img/logo.svg" alt="" class="loader__logo" width="200" height="59" />
      <div class="loader__bar"><span id="loaderBar"></span></div>
      <span class="loader__count" id="loaderCount">0</span>
    </div>
  </div>
  <script>try{if(sessionStorage.getItem("bp_seen")){document.documentElement.classList.add("no-loader");document.getElementById("loader").remove()}}catch(e){}</script>
`;

// Rastreamento (PDF "BeachPoint-Rastreamento-Site", 22/11/2026): Pixel do Meta + GA4
const META_PIXEL = "1389448392342708";
const GA4 = "G-PY78CB26G7";
const GTM = "GTM-MPPRWRX8"; // Google Tag Manager (24/11/2026)
const GTM_NOSCRIPT = `  <!-- Google Tag Manager (noscript) -->
  <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
`;
const TRACKING = `  <!-- Google Tag Manager -->
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM}');</script>
  <!-- End Google Tag Manager -->
  <!-- Meta Pixel -->
  <script>
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', '${META_PIXEL}');
  fbq('track', 'PageView');
  </script>
  <noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${META_PIXEL}&ev=PageView&noscript=1" alt="" /></noscript>
  <!-- End Meta Pixel -->
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA4}"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4}');</script>
`;

const pages = fs.readdirSync(path.join(ROOT, "src/pages")).filter((f) => f.endsWith(".html"));
for (const file of pages) {
  const src = read(`src/pages/${file}`);
  const m = src.match(/^<!--([\s\S]*?)-->\s*/);
  const meta = {};
  if (m) m[1].split("\n").forEach((l) => { const i = l.indexOf(":"); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  const body = m ? src.slice(m[0].length) : src;
  const page = meta.page || path.basename(file, ".html");
  const home = page === "home";
  const css = ["styles.css", ...(meta.css ? meta.css.split(",").map((s) => s.trim()) : home ? [] : ["pages.css", "store.css"])];
  const js = ["data.js", "cms.js", "pixels.js", "main.js", ...(meta.js ? meta.js.split(",").map((s) => s.trim()) : home ? [] : ["pages.js"]), "animations.js", "track.js"];
  const SUPA = meta.supabase ? '  <script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>\n' : "";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
${page === "notfound" ? '  <base href="/" />\n' : ""}
  <title>${esc(meta.title || "Beach Point")}</title>
  <meta name="description" content="${esc(meta.description || "Beach Point, loja especializada em beach tennis.")}" />
  <meta name="theme-color" content="#090c14" />
  <meta property="og:title" content="${esc(meta.title || "Beach Point")}" />
  <meta property="og:description" content="${esc(meta.description || "")}" />
  <meta property="og:type" content="website" />
  <link rel="preload" href="assets/fonts/montserrat-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="assets/fonts/michroma-latin.woff2" as="font" type="font/woff2" crossorigin />
${meta.preload ? `  <link rel="preload" href="${meta.preload}" as="image" fetchpriority="high" />\n` : ""}  <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin />
  <link rel="preconnect" href="https://wovxeaabxplfljswwmss.supabase.co" crossorigin />
${css.map((c) => `  <link rel="stylesheet" href="${asset(c)}" />`).join("\n")}
  <link rel="icon" href="assets/img/logo.svg" />
  <script>document.documentElement.classList.add("js");</script>
${page === "notfound" ? "" : TRACKING}</head>
<body data-page="${page}">
${page === "notfound" ? "" : GTM_NOSCRIPT}${home ? LOADER : ""}
${header}
  <main id="top">
${body.trimEnd()}
  </main>

${footer}
${overlays}
  <script defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
  <script defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
${SUPA}${js.map((s) => `  <script defer src="${asset(s)}"></script>`).join("\n")}
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, file), html);
  console.log("✓", file);
}
