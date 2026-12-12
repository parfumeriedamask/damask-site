// Pokreće ga Netlify pri svakoj objavi (vidi netlify.toml).
// Za svaki parfem, kuću i stranicu pravi HTML s naslovom, opisom i slikom (kartica pri dijeljenju linka,
// Google rezultati), plus sitemap.xml. Sam sajt i dalje radi iz index.html + app.js.
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const SITE = (process.env.URL || "https://parfumerijadamask.com").replace(/\/$/, "");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const parfemi = (read("data/parfemi.json").parfemi || []).filter((p) => p.naziv);
const postavke = read("data/postavke.json");
const shell = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

const slugify = (s) =>
  String(s || "").toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const abs = (u) => (/^https?:/.test(u) ? u : SITE + (u.startsWith("/") ? u : "/" + u));
const kratko = (s, n = 160) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };

const kanon = (url) => SITE + (url === "/" ? "/" : url + "/");
function stranica({ url, naslov, opis, slika, sirina, visina, tip = "website", jsonld }) {
  const verif = (postavke.google_verifikacija || "").trim();
  const seo = `<!--SEO-->
  <link rel="canonical" href="${kanon(url)}">
  <meta property="og:type" content="${tip}">
  <meta property="og:site_name" content="Parfumerija Damask">
  <meta property="og:locale" content="bs_BA">
  <meta property="og:title" content="${esc(naslov)}">
  <meta property="og:description" content="${esc(opis)}">
  <meta property="og:url" content="${kanon(url)}">
  <meta property="og:image" content="${esc(abs(slika))}">
  ${sirina ? `<meta property="og:image:width" content="${sirina}">\n  <meta property="og:image:height" content="${visina}">` : ""}
  <meta name="twitter:card" content="summary_large_image">
  ${verif ? `<meta name="google-site-verification" content="${esc(verif)}">` : ""}
  ${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
  <!--/SEO-->`;
  return shell
    .replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, seo)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(naslov)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(opis)}">`);
}

function zapisi(url, html) {
  const dir = path.join(ROOT, url);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}

const urls = ["/"];
const OG = { slika: "/slike/og-image.jpg", sirina: 1200, visina: 630 };

// Početna (zamijeni i u samom index.html, zbog Google koda)
fs.writeFileSync(path.join(ROOT, "index.html"), stranica({
  url: "/", naslov: "Parfumerija Damask (Damask Parfumerie) | Orijentalni parfemi i dekanti",
  opis: "Parfumerija Damask – online parfumerija u BiH. Originalni parfemi i dekanti od 5 ml i 10 ml, dostava u cijeloj BiH, plaćanje pouzećem.", ...OG,
  // Google: oba naziva su isti sajt / ista parfumerija
  jsonld: {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "Parfumerija Damask", alternateName: ["Damask Parfumerie", "Damask parfumerija"], url: SITE + "/" },
      {
        "@type": "OnlineStore", name: "Parfumerija Damask", alternateName: "Damask Parfumerie", url: SITE + "/",
        logo: SITE + "/slike/logo.png", image: SITE + OG.slika,
        description: "Online parfumerija u BiH: originalni orijentalni parfemi i dekanti od 5 ml i 10 ml.",
        ...(postavke.telefon ? { telephone: postavke.telefon } : {}),
        ...(postavke.email ? { email: postavke.email } : {}),
        areaServed: { "@type": "Country", name: "Bosna i Hercegovina" },
        sameAs: [postavke.instagram, postavke.facebook, postavke.tiktok].filter(Boolean),
      },
    ],
  },
}));

// Iste cijene kao na sajtu (app.js): puna cijena, popust na sve, posebna ponuda
const zaokruzi = (n, dekant) => (dekant ? Math.round(n * 10) / 10 : Math.round(n));
const popustSvi = Math.min(90, Math.max(0, Number(postavke.popust_svi) || 0));
function cijenaOd(puna, p, dekant) {
  puna = Number(puna) || 0;
  if (!puna) return 0;
  let c = puna;
  if (popustSvi && (!dekant || postavke.popust_dekanti !== false)) c = zaokruzi(puna * (1 - popustSvi / 100), dekant);
  if (!dekant && p.posebna_ponuda && Number(p.ponuda_cijena) > 0) c = Math.min(c, Number(p.ponuda_cijena));
  return c;
}

for (const p of parfemi) {
  const slug = slugify(`${p.brend || ""} ${p.naziv}`);
  const url = `/parfem/${slug}`;
  const fl = p.flakon_rasprodan ? 0 : cijenaOd(p.cijena, p, false), d5 = cijenaOd(p.dekant_5ml, p, true), d10 = cijenaOd(p.dekant_10ml, p, true);
  const najniza = fl || [d5, d10].filter(Boolean).sort((a, b) => a - b)[0] || 0;
  const cijena = fl ? `${fl} KM` : `dekanti od ${najniza} KM`;
  const dek = [d5 && `5 ml ${d5} KM`, d10 && `10 ml ${d10} KM`].filter(Boolean).join(", ");
  const opis = kratko(`${p.naziv} (${p.brend}), ${p.vrsta || "parfem"}.${fl ? ` Flakon ${p.flakon_ml || 100} ml: ${fl} KM.` : ""}${dek ? ` Dekanti: ${dek}.` : ""} ${p.opis || ""}`);
  zapisi(url, stranica({
    url, naslov: `${p.naziv} – ${p.brend} | ${cijena} | Parfumerija Damask`, opis, slika: p.slika, sirina: 1200, visina: 1200, tip: "product",
    jsonld: {
      "@context": "https://schema.org", "@type": "Product", name: `${p.brend} ${p.naziv}`, brand: { "@type": "Brand", name: p.brend },
      image: abs(p.slika), description: kratko(p.opis, 400), url: kanon(url),
      offers: {
        "@type": "Offer", price: najniza, priceCurrency: "BAM", url: kanon(url),
        availability: p.na_stanju === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      },
    },
  }));
  urls.push(url);
}

const kuce = {};
parfemi.forEach((p) => { if (p.brend) (kuce[slugify(p.brend)] ||= { naziv: p.brend, n: 0 }).n++; });
for (const [k, v] of Object.entries(kuce)) {
  const url = `/kuca/${k}`;
  zapisi(url, stranica({ url, naslov: `${v.naziv} parfemi i dekanti | Parfumerija Damask`, opis: `Parfemi kuće ${v.naziv} (${v.n}): originalni flakoni i dekanti od 5 ml i 10 ml. Dostava u cijeloj BiH.`, ...OG }));
  urls.push(url);
}

const ostale = {
  "/dekanti": ["Dekanti 5 ml i 10 ml | Parfumerija Damask", "Dekanti od 5 ml i 10 ml pretočeni iz originalnih flakona. Isprobajte miris prije kupovine cijele bočice. Dostava u cijeloj BiH."],
  "/paket": [`${postavke.paket_naslov || "Paket dekanata"} | Parfumerija Damask`, "Akcija: složite svoj paket dekanata od 10 ml po izboru. Originalni mirisi, dostava u cijeloj BiH, plaćanje pouzećem."],
  "/kako-naruciti": ["Kako naručiti | Parfumerija Damask", "Naručite parfem ili dekant u par koraka. Dostava u cijeloj BiH, plaćanje pouzećem."],
  "/o-nama": ["O nama | Parfumerija Damask", kratko((postavke.o_nama || "Damask Parfumerie, online parfumerija.").replace(/\*\*/g, ""))],
  "/korpa": ["Korpa | Parfumerija Damask", "Vaša korpa."],
};
for (const [url, [naslov, opis]] of Object.entries(ostale)) {
  zapisi(url, stranica({ url, naslov, opis, ...OG }));
  if (url !== "/korpa") urls.push(url);
}

const danas = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${kanon(u)}</loc><lastmod>${danas}</lastmod></url>`).join("\n") + "\n</urlset>\n");

console.log(`Napravljeno: ${urls.length} stranica + sitemap.xml (${SITE})`);
