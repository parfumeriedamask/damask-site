// Damask Parfumerie: katalog, korpa i narudžbe.
// Parfemi se čitaju iz data/parfemi.json (to mijenjate preko /admin), postavke iz data/postavke.json,
// utisci kupaca iz data/utisci.json.

const KATEGORIJE = { muski: "Muški", zenski: "Ženski", unisex: "Unisex" };
const SEZONE = { proljece: "Proljeće", ljeto: "Ljeto", jesen: "Jesen", zima: "Zima" };
const DOBA = { dan: "Dan", noc: "Noć" };
const SKALA = { blaga: 1, umjerena: 2, jaka: 3, "vrlo jaka": 4 };
const MAX_KOL = 5;
const app = document.getElementById("app");
let PARFEMI = [];
let POSTAVKE = {};
let UTISCI = [];
const filter = { kat: "", dekanti: false, akcija: false, kuca: "", q: "", min: null, max: null, sort: "preporuceno" };

const slugify = (s) =>
  String(s || "").toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const km = (n) => `${Number(n).toLocaleString("bs-BA", { maximumFractionDigits: 2 })} KM`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const telDigits = () => (POSTAVKE.telefon || "").replace(/\D/g, "");
const waLink = (text) => `https://wa.me/${telDigits()}${text ? "?text=" + encodeURIComponent(text) : ""}`;
const viberLink = () => `viber://chat?number=%2B${telDigits()}`;
const ICON_VAN = `<svg viewBox="0 0 32 24" width="30" height="22" aria-hidden="true"><path fill="currentColor" d="M2 4a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v2h4.2a2 2 0 0 1 1.7.9l3.8 5.6c.2.3.3.7.3 1.1V18a2 2 0 0 1-2 2h-1.1a3.5 3.5 0 0 1-6.8 0h-8.2a3.5 3.5 0 0 1-6.8 0H4a2 2 0 0 1-2-2zm19 4v5h6.3l-3.4-5zM8.5 18.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zm15 0a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z"/></svg>`;

// ---------- Cijene: puna cijena, popust na sve parfeme, posebna ponuda ----------
// U adminu se upisuje samo PUNA cijena. Popust (Postavke → Popust na sve parfeme, u %) i
// posebna ponuda (cijena upisana kod parfema) se računaju ovdje; važi niža cijena.
const zaokruzi = (n, dekant) => (dekant ? Math.round(n * 10) / 10 : Math.round(n)); // flakon na cijeli KM, dekant na 0,1 KM
const popustSvi = () => Math.min(90, Math.max(0, Number(POSTAVKE.popust_svi) || 0));
const uPonudi = (p) => !!p.posebna_ponuda && p.na_stanju !== false;
function cijenaOd(puna, p, dekant) {
  puna = Number(puna) || 0;
  if (!puna) return null;
  let c = puna;
  const pct = popustSvi();
  if (pct && (!dekant || POSTAVKE.popust_dekanti !== false)) c = zaokruzi(puna * (1 - pct / 100), dekant);
  if (!dekant && p.posebna_ponuda && Number(p.ponuda_cijena) > 0) c = Math.min(c, Number(p.ponuda_cijena));
  return { cijena: c, stara: c < puna ? puna : null };
}
const najjeftinijiDekant = (p) =>
  [cijenaOd(p.dekant_5ml, p, true), cijenaOd(p.dekant_10ml, p, true)].filter(Boolean).sort((a, b) => a.cijena - b.cijena)[0] || null;
// Cijena koja se prikazuje na kartici i po kojoj se filtrira: flakon, a ako ga nema, najjeftiniji dekant
const flakonCijena = (p) => (p.flakon_rasprodan ? null : cijenaOd(p.cijena, p, false)); // rasprodan flakon = nudimo samo dekante
function glavna(p) {
  const f = flakonCijena(p);
  if (f) return { ...f, samoDekanti: false };
  const d = najjeftinijiDekant(p);
  return d ? { ...d, samoDekanti: true } : null;
}
const glavnaCijena = (p) => (glavna(p) || {}).cijena || 0;

// ---------- Opcije (flakon / dekanti) i dostava ----------
function opcije(p) {
  const o = [];
  const f = flakonCijena(p), d10 = cijenaOd(p.dekant_10ml, p, true), d5 = cijenaOd(p.dekant_5ml, p, true);
  if (f) o.push({ id: "flakon", naziv: `Flakon ${p.flakon_ml || ""} ml`.replace("  ", " "), opis: "Originalno pakovanje", ...f });
  if (d10) o.push({ id: "10", naziv: "Dekant 10 ml", opis: "Pretočeno iz originalnog flakona", ...d10 });
  if (d5) o.push({ id: "5", naziv: "Dekant 5 ml", opis: "Idealno za isprobavanje", ...d5 });
  return o;
}
const imaDekante = (p) => !!(p.dekant_5ml || p.dekant_10ml);
const postarinaIznos = () => Number(POSTAVKE.postarina ?? 12) || 0;
const pragBesplatne = () => Number(POSTAVKE.besplatna_dostava_parfema) || 0; // 0 = isključeno
const brojFlakona = (items) => items.filter((i) => i.opcija === "flakon").reduce((s, i) => s + i.kol, 0);
const postarinaZa = (items) => (pragBesplatne() && brojFlakona(items) >= pragBesplatne() ? 0 : postarinaIznos());
const parfemRijec = (n) => (n % 10 === 1 && n % 100 !== 11 ? "parfem" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "parfema" : "parfema");

function dostavaBar(items) {
  const prag = pragBesplatne();
  if (!prag) return "";
  const ima = Math.min(brojFlakona(items), prag);
  const fali = prag - ima;
  const pct = Math.round((ima / prag) * 100);
  return `<div class="ship ${fali ? "" : "free"}">
    <div class="ship-text">${fali
      ? `Još <b>${fali} ${parfemRijec(fali)}</b> do <b>besplatne dostave!</b>`
      : `<b>Besplatna dostava!</b> Ostvarili ste besplatnu poštarinu.`}</div>
    <div class="ship-track"><div class="ship-fill" style="width:${pct}%"></div>
      <span class="ship-van" style="left:${pct}%">${ICON_VAN}</span>
      ${Array.from({ length: prag + 1 }, (_, i) => `<span class="ship-dot ${i <= ima ? "on" : ""}" style="left:${(i / prag) * 100}%"></span>`).join("")}
    </div>
    <div class="ship-note">Besplatna dostava za ${prag} ili više parfema (flakona) u narudžbi.</div>
  </div>`;
}

// ---------- Akcija: paket dekanata (npr. 3 × 10 ml za 35 KM) ----------
// Uključuje se u Postavkama (paket_aktivan, paket_broj, paket_cijena), a parfemi se označe sa "u_paketu".
function paket() {
  const n = Math.max(2, Number(POSTAVKE.paket_broj) || 3), cijena = Number(POSTAVKE.paket_cijena) || 0;
  if (!POSTAVKE.paket_aktivan || !cijena) return null;
  return { n, cijena, naslov: POSTAVKE.paket_naslov || `${n} dekanta po 10 ml za ${km(cijena)}` };
}
// redovna cijena izabranih dekanata od 10 ml i cijena paketa (nikad skuplja od redovne)
const paketRedovna = (ps) => ps.reduce((s, p) => s + ((cijenaOd(p.dekant_10ml, p, true) || {}).cijena || 0), 0);
const paketCijena = (ps) => Math.min(paket().cijena, paketRedovna(ps));
const uPaketu = (p) => !!(paket() && p.u_paketu && p.na_stanju !== false && Number(p.dekant_10ml) > 0);
const paketParfemi = () => PARFEMI.filter(uPaketu);

// ---------- Akcija: gratis držač uz svaka 3 dekanta od 10 ml ----------
function drzac() {
  if (!POSTAVKE.drzac_aktivan) return null;
  const n = Math.max(1, Number(POSTAVKE.drzac_broj) || 3);
  return { n, naziv: POSTAVKE.drzac_naziv || "Držač za dekante" };
}
const broj10ml = (items) => items.reduce((s, i) => s + (i.paket ? i.kol * i.ps.length : i.opcija === "10" ? i.kol : 0), 0);
const brojDrzaca = (items) => { const d = drzac(); return d ? Math.floor(broj10ml(items) / d.n) : 0; };
function drzacBar(items) {
  const d = drzac();
  if (!d) return "";
  const ima = broj10ml(items), gratis = Math.floor(ima / d.n), fali = d.n - (ima % d.n);
  const dekRijec = (k) => (k === 1 ? "dekant" : "dekanta");
  return `<div class="gift ${gratis ? "on" : ""}">
    <span class="gift-ico" aria-hidden="true">🎁</span>
    <div>${gratis
      ? `<b>Gratis: ${gratis} × ${esc(d.naziv.toLowerCase())}!</b> Dodaje se uz vašu narudžbu.${fali < d.n ? ` <span class="muted">Još ${fali} ${dekRijec(fali)} od 10 ml za sljedeći.</span>` : ""}`
      : `Dodajte još <b>${fali} ${dekRijec(fali)} od 10 ml</b> i dobijate <b>${esc(d.naziv.toLowerCase())} gratis!</b>`}
      <div class="gift-note">Uz svaka ${d.n} dekanta od 10 ml poklanjamo ${esc(d.naziv.toLowerCase())}.</div></div>
  </div>`;
}

// ---------- Korpa (čuva se u pregledniku) ----------
const korpa = {
  get() { try { return JSON.parse(localStorage.getItem("damask-korpa")) || []; } catch { return []; } },
  set(items) { localStorage.setItem("damask-korpa", JSON.stringify(items)); updateCount(); },
  // paket dekanata: isti izbor mirisa se sabira, inače nova stavka
  addPaket(izbor) {
    const items = this.get();
    const kljuc = [...izbor].sort().join("|");
    let ex = items.find((i) => i.paket && [...(i.izbor || [])].sort().join("|") === kljuc);
    if (!ex) { ex = { paket: true, izbor: [...izbor], kol: 0 }; items.push(ex); }
    const prije = ex.kol;
    ex.kol = Math.min(MAX_KOL, ex.kol + 1);
    this.set(items);
    return ex.kol - prije;
  },
  // vraća koliko je stvarno dodano (max MAX_KOL po artiklu)
  add(slug, opcija, kol) {
    const items = this.get();
    let ex = items.find((i) => i.slug === slug && i.opcija === opcija);
    if (!ex) { ex = { slug, opcija, kol: 0 }; items.push(ex); }
    const prije = ex.kol;
    ex.kol = Math.min(MAX_KOL, ex.kol + kol);
    this.set(items);
    return ex.kol - prije;
  },
  // Stavke s trenutnim cijenama; izbacuje one kojih više nema ili nisu na stanju
  // _i = mjesto stavke u spremljenoj korpi (za mijenjanje količine i brisanje)
  detalji() {
    return this.get().map((i, _i) => {
      const kol = Math.min(MAX_KOL, Math.max(1, i.kol | 0));
      if (i.paket) {
        const pk = paket();
        const ps = (i.izbor || []).map((s) => PARFEMI.find((x) => x.slug === s));
        if (!pk || ps.length !== pk.n || ps.some((x) => !x || !uPaketu(x))) return null;
        const c = paketCijena(ps);
        return { ...i, _i, kol, ps, o: { naziv: `Paket ${pk.n} × dekant 10 ml`, cijena: c }, ukupno: c * kol };
      }
      const p = PARFEMI.find((x) => x.slug === i.slug);
      const o = p && p.na_stanju !== false && opcije(p).find((x) => x.id === i.opcija);
      return o ? { ...i, _i, kol, p, o, ukupno: o.cijena * kol } : null;
    }).filter(Boolean);
  },
};
function updateCount() {
  const n = korpa.get().reduce((s, i) => s + i.kol, 0);
  document.querySelectorAll(".cart-count").forEach((el) => { el.textContent = n; });
}

// ---------- Kartica parfema ----------
function cardHTML(p) {
  const g = glavna(p);
  const popust = g && g.stara ? Math.round((1 - g.cijena / g.stara) * 100) : 0;
  const nema = p.na_stanju === false;
  const ponuda = uPonudi(p);
  const dek = najjeftinijiDekant(p);
  return `<a class="card" href="/parfem/${p.slug}">
    ${!nema && (popust || ponuda) ? `<span class="badge">${ponuda ? "Posebna ponuda" : ""}${ponuda && popust ? " " : ""}${popust ? `-${popust}%` : ""}</span>` : ""}
    ${nema ? `<span class="badge out">Nema na stanju</span>` : ""}
    <div class="img"><img src="${esc(p.slika)}" alt="${esc(p.naziv)}" loading="lazy"></div>
    <div class="body">
      <span class="brandname">${esc(p.brend)}</span>
      <h3>${esc(p.naziv)}</h3>
      ${g && !g.samoDekanti && dek ? `<span class="dek"><span class="dug">Dostupno i kao dekant</span><span class="kr">Dekant</span> od ${km(dek.cijena)}</span>` : ""}
      ${g && g.samoDekanti ? `<span class="dek"><span class="sold">Flakon rasprodan</span> · dekanti</span>` : ""}
      ${g ? `<div class="price">${g.samoDekanti ? `<small>od</small> ` : ""}${g.stara ? `<s>${km(g.stara)}</s>` : ""}${km(g.cijena)}</div>` : ""}
    </div>
  </a>`;
}

// ---------- Katalog i filteri ----------
const cijene = () => PARFEMI.map(glavnaCijena).filter(Boolean);
const granice = () => {
  const c = cijene();
  return c.length ? [Math.floor(Math.min(...c) / 5) * 5, Math.ceil(Math.max(...c) / 5) * 5] : [0, 0];
};

// Primijeni sve filtere osim onih navedenih u "bez"
function filtriraj(bez = []) {
  const q = filter.q.trim().toLowerCase();
  const [gMin, gMax] = granice();
  const min = filter.min ?? gMin, max = filter.max ?? gMax;
  return PARFEMI
    .filter((p) => bez.includes("kat") || !filter.kat || p.kategorija === filter.kat)
    .filter((p) => !filter.dekanti || imaDekante(p))
    .filter((p) => !filter.akcija || uPonudi(p))
    .filter((p) => bez.includes("kuca") || !filter.kuca || slugify(p.brend) === filter.kuca)
    .filter((p) => !q || `${p.naziv} ${p.brend}`.toLowerCase().includes(q))
    .filter((p) => bez.includes("cijena") || (glavnaCijena(p) >= min && glavnaCijena(p) <= max));
}

function sortiraj(list) {
  const nema = (p) => (p.na_stanju === false ? 1 : 0);
  const by = {
    preporuceno: (a, b) => nema(a) - nema(b) || uPonudi(b) - uPonudi(a) || (b.istaknut === true) - (a.istaknut === true),
    "cijena-rastuce": (a, b) => nema(a) - nema(b) || glavnaCijena(a) - glavnaCijena(b),
    "cijena-opadajuce": (a, b) => nema(a) - nema(b) || glavnaCijena(b) - glavnaCijena(a),
    naziv: (a, b) => a.naziv.localeCompare(b.naziv, "bs"),
  };
  return [...list].sort(by[filter.sort] || by.preporuceno);
}

const imaFiltera = () => filter.kat || filter.dekanti || filter.akcija || filter.kuca || filter.q || filter.min != null || filter.max != null;

function viewKatalog() {
  const akcije = PARFEMI.filter(uPonudi);
  const pk = paket() && paketParfemi().length >= paket().n ? paket() : null;
  const dz = drzac();
  const [gMin, gMax] = granice();
  const pct = popustSvi();
  app.innerHTML = `
    ${pct ? `<div class="sale-strip">${esc(POSTAVKE.popust_naziv || "Sniženje")}: <b>-${pct}%</b> na sve parfeme${POSTAVKE.popust_dekanti === false ? "" : " i dekante"}</div>` : ""}
    <section class="hero">
      <div class="eyebrow">Orijentalni i nišni mirisi</div>
      <h1>Miris koji ostaje upamćen</h1>
      <p>Originalni flakoni i dekanti od 5 ml i 10 ml. Isprobajte miris prije nego što kupite cijelu bočicu.</p>
      <div class="perks"><span>Dostava u cijeloj BiH</span><span>Plaćanje pouzećem</span><span>Dekanti 5 ml i 10 ml</span>
        ${pragBesplatne() ? `<span>Besplatna dostava za ${pragBesplatne()} parfema</span>` : ""}</div>
    </section>
    ${akcije.length || pk || dz ? `<section class="akcija"><div class="wrap">
      <div class="akcija-head"><div><span class="eyebrow">Ove sedmice</span><h2>${esc(POSTAVKE.ponuda_naslov || "Posebna ponuda")}</h2>
        ${POSTAVKE.ponuda_podnaslov ? `<p>${esc(POSTAVKE.ponuda_podnaslov)}</p>` : ""}</div>
        ${akcije.length ? `<a href="/" class="akcija-all" data-akcija-all>Prikaži u katalogu (${akcije.length}) →</a>` : ""}</div>
      ${pk ? `<a class="paket-banner" href="/paket">
        <span class="pb-tag">Akcija</span>
        <span class="pb-txt"><b>${esc(pk.naslov)}</b><span>Složite svoj paket: izaberite ${pk.n} od ${paketParfemi().length} mirisa po želji</span></span>
        <span class="pb-go">Izaberi mirise →</span></a>` : ""}
      ${dz ? `<a class="paket-banner" href="/dekanti">
        <span class="pb-tag">Poklon</span>
        <span class="pb-txt"><b>${esc(dz.naziv)} gratis uz ${dz.n} dekanta od 10 ml</b><span>Uz svaka ${dz.n} dekanta od 10 ml u narudžbi dobijate ${esc(dz.naziv.toLowerCase())} na poklon</span></span>
        <span class="pb-go">Izaberi dekante →</span></a>` : ""}
      ${akcije.length ? `<div class="akcija-row">${akcije.map(cardHTML).join("")}</div>` : ""}
    </div></section>` : ""}
    <div class="wrap" id="katalog">
      <div class="filters">
        <div class="frow">
          <div class="chips" id="f-chips"></div>
        </div>
        <div class="frow">
          <input class="search" type="search" placeholder="Pretraži parfem ili brend…" value="${esc(filter.q)}" aria-label="Pretraga">
          <label class="sort">Sortiraj
            <select id="f-sort">
              <option value="preporuceno">Preporučeno</option>
              <option value="cijena-rastuce">Cijena: od najniže</option>
              <option value="cijena-opadajuce">Cijena: od najviše</option>
              <option value="naziv">Naziv A–Ž</option>
            </select></label>
        </div>
        ${gMax > gMin ? `<div class="frow price-filter">
          <span class="flabel">Cijena</span>
          <div class="range" id="f-range">
            <div class="range-track"><div class="range-fill"></div></div>
            <input type="range" id="f-min" min="${gMin}" max="${gMax}" step="5" value="${filter.min ?? gMin}" aria-label="Najniža cijena">
            <input type="range" id="f-max" min="${gMin}" max="${gMax}" step="5" value="${filter.max ?? gMax}" aria-label="Najviša cijena">
          </div>
          <span class="range-val" id="f-range-val"></span>
        </div>` : ""}
        <div class="houses"><span class="flabel">Parfemske kuće</span><div class="chips" id="f-kuce"></div></div>
      </div>
      <div class="result-bar"><span id="f-count"></span><button class="linkbtn" id="f-reset" hidden>Poništi filtere ×</button></div>
      <div class="grid" id="grid"></div>
    </div>
    <div id="utisci"></div>
    ${upitHTML()}`;

  app.querySelector("#f-sort").value = filter.sort;
  app.querySelector("#f-sort").onchange = (e) => { filter.sort = e.target.value; osvjezi(); };
  app.querySelector(".search").oninput = (e) => { filter.q = e.target.value; osvjezi(); };
  app.querySelector("#f-reset").onclick = () => {
    Object.assign(filter, { kat: "", dekanti: false, akcija: false, kuca: "", q: "", min: null, max: null });
    if (location.pathname !== "/") history.replaceState(null, "", "/");
    document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "/"));
    viewKatalog();
  };
  const sveAkc = app.querySelector("[data-akcija-all]");
  if (sveAkc) sveAkc.onclick = (e) => { e.preventDefault(); filter.akcija = true; osvjezi(); app.querySelector(".filters").scrollIntoView({ behavior: "smooth" }); };

  // Klizač za cijenu (dva kraja)
  const rMin = app.querySelector("#f-min"), rMax = app.querySelector("#f-max");
  if (rMin) {
    const upd = (e) => {
      let a = +rMin.value, b = +rMax.value;
      if (a > b) { if (e && e.target === rMin) rMin.value = a = b; else rMax.value = b = a; }
      filter.min = a === gMin ? null : a;
      filter.max = b === gMax ? null : b;
      const fill = app.querySelector(".range-fill");
      fill.style.left = `${((a - gMin) / (gMax - gMin)) * 100}%`;
      fill.style.right = `${100 - ((b - gMin) / (gMax - gMin)) * 100}%`;
      app.querySelector("#f-range-val").textContent = `${km(a)} – ${km(b)}`;
    };
    rMin.oninput = rMax.oninput = (e) => { upd(e); osvjezi(); };
    upd();
  }
  osvjezi();
  prikaziUtiske();
  pripremiUpit();
}

// Osvježi čipove, brojke i listu bez ponovnog crtanja klizača
function osvjezi() {
  const kat = [["", "Svi"], ...Object.entries(KATEGORIJE)];
  const akcijeIma = PARFEMI.some(uPonudi);
  const zaKat = filtriraj(["kat"]);
  app.querySelector("#f-chips").innerHTML =
    kat.map(([k, v]) => {
      const n = k ? zaKat.filter((p) => p.kategorija === k).length : zaKat.length;
      return `<button class="chip ${filter.kat === k ? "on" : ""}" data-kat="${k}" ${k && !n && filter.kat !== k ? "disabled" : ""}>${v} <small>${n}</small></button>`;
    }).join("") +
    `<button class="chip ${filter.dekanti ? "on" : ""}" data-dek>Dekanti</button>` +
    (akcijeIma ? `<button class="chip chip-sale ${filter.akcija ? "on" : ""}" data-akc>Posebna ponuda</button>` : "");

  // Kuće: brojke prate ostale filtere; kuće bez rezultata se sakriju
  const zaKuce = filtriraj(["kuca"]);
  const kuce = {};
  PARFEMI.forEach((p) => { if (p.brend) { const k = slugify(p.brend); kuce[k] = kuce[k] || { naziv: p.brend, broj: 0 }; } });
  zaKuce.forEach((p) => { kuce[slugify(p.brend)].broj++; });
  app.querySelector("#f-kuce").innerHTML =
    `<button class="chip ${filter.kuca ? "" : "on"}" data-kuca="">Sve kuće <small>${zaKuce.length}</small></button>` +
    Object.entries(kuce).filter(([k, v]) => v.broj || filter.kuca === k)
      .sort((a, b) => a[1].naziv.localeCompare(b[1].naziv, "bs"))
      .map(([k, v]) => `<button class="chip ${filter.kuca === k ? "on" : ""}" data-kuca="${k}">${esc(v.naziv)} <small>${v.broj}</small></button>`).join("");

  // Klik na već izabrani filter ga poništava
  app.querySelectorAll("[data-kat]").forEach((b) => b.onclick = () => { filter.kat = filter.kat === b.dataset.kat ? "" : b.dataset.kat; osvjezi(); });
  app.querySelector("[data-dek]").onclick = () => {
    filter.dekanti = !filter.dekanti;
    if (!filter.kuca) history.replaceState(null, "", filter.dekanti ? "/dekanti" : "/");
    document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === location.pathname));
    osvjezi();
  };
  const akc = app.querySelector("[data-akc]");
  if (akc) akc.onclick = () => { filter.akcija = !filter.akcija; osvjezi(); };
  app.querySelectorAll("[data-kuca]").forEach((b) => b.onclick = () => {
    filter.kuca = filter.kuca === b.dataset.kuca ? "" : b.dataset.kuca;
    history.replaceState(null, "", filter.kuca ? `/kuca/${filter.kuca}` : "/");
    osvjezi();
  });
  const aktivna = app.querySelector("#f-kuce .chip.on");
  if (aktivna && filter.kuca) aktivna.parentElement.scrollLeft = aktivna.offsetLeft - aktivna.parentElement.offsetLeft - 16;

  const list = sortiraj(filtriraj());
  app.querySelector("#grid").innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<p class="empty">Nema parfema za odabrane filtere.</p>`;
  app.querySelector("#f-count").textContent = `${list.length} ${list.length === 1 ? "parfem" : "parfema"}`;
  app.querySelector("#f-reset").hidden = !imaFiltera();
}

// ---------- Upit / želja za nabavkom parfema (šalje se mejlom) ----------
function upitHTML() {
  return `<section class="upit" id="upit"><div class="wrap">
    <div class="sec-head"><span class="eyebrow">Pišite nam</span><h2>Upit ili želja za parfemom</h2>
      <p>Imate pitanje ili tražite parfem koji nemamo u ponudi? Pošaljite nam poruku, a mi ćemo vam se javiti i pokušati ga nabaviti.</p></div>
    <form class="form upit-form" id="upit-form" novalidate>
      <div class="two">
        <label>Ime*<input name="ime" required maxlength="60" autocomplete="name"></label>
        <label>Telefon ili email*<input name="kontakt" required maxlength="80" placeholder="06x xxx xxx ili ime@gmail.com"></label>
      </div>
      <label>Parfem koji tražite (nije obavezno)<input name="parfem" maxlength="100" placeholder="npr. Lattafa Khamrah, Dior Sauvage…"></label>
      <label>Poruka*<textarea name="poruka" rows="4" required maxlength="1000" placeholder="Vaše pitanje ili želja"></textarea></label>
      <input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off">
      <button class="btn gold" type="submit">Pošalji upit</button>
      <p class="sending" hidden><span class="spin" aria-hidden="true"></span><span>Šaljemo vašu poruku…</span></p>
      <p class="err" hidden></p>
    </form>
  </div></section>`;
}
function pripremiUpit() {
  const f = document.getElementById("upit-form");
  if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    if (d._honey) return;
    const err = f.querySelector(".err"), sending = f.querySelector(".sending"), btn = f.querySelector("button[type=submit]");
    Object.keys(d).forEach((k) => { d[k] = String(d[k]).trim(); });
    const kontaktOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.kontakt) || /^\+?[\d\s/-]{8,}$/.test(d.kontakt);
    const greska = !d.ime ? "Upišite ime." : !kontaktOk ? "Upišite ispravan broj telefona ili email, da vam možemo odgovoriti." : !d.poruka ? "Upišite poruku." : "";
    if (greska) { err.textContent = greska; err.hidden = false; return; }
    err.hidden = true; sending.hidden = false; btn.disabled = true;
    try {
      await posaljiMejl(`Upit sa sajta: ${d.ime}${d.parfem ? `, traži ${d.parfem}` : ""}`, d.kontakt.includes("@") ? d.kontakt : "", {
        Vrsta: "Upit / želja za parfemom",
        Ime: d.ime,
        Kontakt: d.kontakt,
        "Traženi parfem": d.parfem || "-",
        Poruka: d.poruka,
      });
      brojiPosjetu("/upit-poslan");
      f.innerHTML = `<div class="upit-ok"><div class="tick">✓</div><h3>Hvala, ${esc(d.ime.split(" ")[0])}!</h3><p>Poruka je poslana. Javićemo vam se uskoro na <b>${esc(d.kontakt)}</b>.</p></div>`;
    } catch (ex) {
      console.error("Upit nije poslan:", ex);
      sending.hidden = true; btn.disabled = false;
      const txt = `Pozdrav, ja sam ${d.ime}. ${d.parfem ? `Tražim parfem: ${d.parfem}. ` : ""}${d.poruka}`;
      err.innerHTML = `Poruka se nije poslala. Pišite nam direktno <a href="${waLink(txt)}" target="_blank" rel="noopener">preko WhatsAppa</a>.`;
      err.hidden = false;
    }
  };
}

// ---------- Utisci kupaca ----------
function prikaziUtiske() {
  const el = document.getElementById("utisci");
  const u = UTISCI.filter((x) => x.slika || x.tekst);
  if (!el || !u.length) return;
  el.innerHTML = `<section class="reviews"><div class="wrap">
    <div class="sec-head"><span class="eyebrow">Utisci kupaca</span><h2>Šta kažu naši kupci</h2></div>
    <div class="reviews-row">${u.map((x, i) => `<figure class="review">
      ${x.slika ? `<button class="review-img" data-i="${i}" aria-label="Uvećaj"><img src="${esc(x.slika)}" alt="Utisak kupca" loading="lazy"></button>` : ""}
      ${x.tekst ? `<blockquote>${x.ocjena ? `<div class="stars" aria-label="${x.ocjena} od 5">${"★".repeat(x.ocjena)}${"☆".repeat(5 - x.ocjena)}</div>` : ""}“${esc(x.tekst)}”</blockquote>` : ""}
      ${x.ime || x.izvor ? `<figcaption>${esc(x.ime || "")}${x.ime && x.izvor ? " · " : ""}${x.izvor ? `<span>${esc(x.izvor)}</span>` : ""}</figcaption>` : ""}
    </figure>`).join("")}</div>
  </div></section>`;
  el.querySelectorAll(".review-img").forEach((b) => b.onclick = () => lightbox(u[+b.dataset.i].slika));
}
function lightbox(src) {
  const d = document.createElement("div");
  d.className = "lightbox";
  d.innerHTML = `<img src="${esc(src)}" alt=""><button aria-label="Zatvori">×</button>`;
  d.onclick = () => d.remove();
  document.body.appendChild(d);
}

// ---------- Stranica parfema ----------
function profilHTML(p) {
  const sez = lista(p.sezona), doba = lista(p.doba_dana);
  const red = [];
  if (p.mirisna_porodica) red.push(`<div class="prof-row"><span class="prof-k">Mirisna porodica</span><span class="prof-v">${esc(p.mirisna_porodica)}</span></div>`);
  if (sez.length) red.push(`<div class="prof-row"><span class="prof-k">Sezona</span><span class="prof-v tags">${Object.entries(SEZONE).map(([k, v]) => `<span class="tag ${sez.includes(k) ? "on" : ""}">${v}</span>`).join("")}</span></div>`);
  if (doba.length) red.push(`<div class="prof-row"><span class="prof-k">Doba dana</span><span class="prof-v tags">${Object.entries(DOBA).map(([k, v]) => `<span class="tag ${doba.includes(k) ? "on" : ""}">${k === "dan" ? "☀" : "☾"} ${v}</span>`).join("")}</span></div>`);
  if (p.prilike) red.push(`<div class="prof-row"><span class="prof-k">Prilike</span><span class="prof-v">${esc(p.prilike)}</span></div>`);
  const meter = (label, val) => SKALA[val] ? `<div class="prof-row"><span class="prof-k">${label}</span><span class="prof-v meter"><span class="bars">${[1, 2, 3, 4].map((i) => `<i class="${i <= SKALA[val] ? "on" : ""}"></i>`).join("")}</span>${esc(val[0].toUpperCase() + val.slice(1))}</span></div>` : "";
  red.push(meter("Postojanost", p.postojanost), meter("Širenje mirisa", p.sirenje));
  const html = red.filter(Boolean).join("");
  return html ? `<div class="profile"><h3>Profil mirisa</h3>${html}</div>` : "";
}

// ---------- Slični mirisi (preporuka na stranici parfema) ----------
const noteSet = (p) => new Set([p.gornje_note, p.srednje_note, p.bazne_note].join(",").toLowerCase()
  .split(",").map((n) => n.replace(/\(.*?\)/g, "").replace(/\bzrno\b/, "").trim()).filter(Boolean));
const rijeci = (s) => new Set(String(s || "").toLowerCase().split(/\s+/).filter((w) => w.length > 3));
function slicni(p, n = 4) {
  const nA = noteSet(p), fA = rijeci(p.mirisna_porodica), sA = lista(p.sezona), dA = lista(p.doba_dana);
  const presjek = (a, b) => [...a].filter((x) => b.has ? b.has(x) : b.includes(x)).length;
  return PARFEMI.filter((x) => x !== p && x.na_stanju !== false)
    .map((x) => {
      let s = presjek(nA, noteSet(x)) * 3 + presjek(fA, rijeci(x.mirisna_porodica)) * 2
        + presjek(sA, lista(x.sezona)) + presjek(dA, lista(x.doba_dana));
      if (x.kategorija === p.kategorija || x.kategorija === "unisex" || p.kategorija === "unisex") s += 1;
      return { x, s };
    })
    .filter((r) => r.s >= 4)
    .sort((a, b) => b.s - a.s)
    .slice(0, n).map((r) => r.x);
}

function viewParfem(slug) {
  const p = PARFEMI.find((x) => x.slug === slug);
  if (!p) { app.innerHTML = `<div class="page"><h1>Parfem nije pronađen</h1><a class="btn" href="/">Nazad na parfeme</a></div>`; return; }
  const nema = p.na_stanju === false;
  const ops = opcije(p);
  const slike = [p.slika, ...lista(p.dodatne_slike).map((x) => (typeof x === "string" ? x : x && x.slika))].filter(Boolean);
  const notes = [["Gornje note", p.gornje_note], ["Srednje note", p.srednje_note], ["Bazne note", p.bazne_note]].filter(([, v]) => v);
  document.title = `${p.naziv} (${p.brend}) | Parfumerija Damask`;
  app.innerHTML = `<div class="wrap">
    <a class="back" href="/">← Svi parfemi</a>
    <div class="product">
      <div><div class="photo"><img id="main-img" src="${esc(slike[0])}" alt="${esc(p.naziv)}"></div>
        ${slike.length > 1 ? `<div class="thumbs">${slike.map((src, i) => `<button data-src="${esc(src)}" class="${i ? "" : "on"}" aria-label="Slika ${i + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
      <div>
        <div class="meta"><a href="/kuca/${slugify(p.brend)}" title="Svi parfemi kuće ${esc(p.brend)}">${esc(p.brend)}</a> · ${esc(p.vrsta || "")} · ${KATEGORIJE[p.kategorija] || ""}</div>
        <h1>${esc(p.naziv)}</h1>
        ${p.opis ? `<div class="desc">${esc(p.opis).split(/\n\s*\n/).map((x) => `<p>${x}</p>`).join("")}</div>` : ""}
        ${notes.length ? `<div class="notes">${notes.map(([k, v]) => `<div><b>${k}:</b> ${esc(v)}</div>`).join("")}</div>` : ""}
        ${!nema && !flakonCijena(p) && ops.length ? `<p class="sold-flakon">Flakon je trenutno <b>rasprodan</b>, a dostupni su dekanti.</p>` : ""}
        ${nema || !ops.length ? `<p class="err">Ovaj parfem trenutno nije na stanju. Pišite nam pa ćemo vam javiti kad stigne.</p>` : `
        <div class="options">
          ${ops.map((o, i) => `<label class="opt"><span class="t"><input type="radio" name="opt" value="${o.id}" ${i === 0 ? "checked" : ""}>${o.naziv}<small>${o.opis}</small></span>
            <span class="p">${o.stara && o.stara > o.cijena ? `<s class="muted">${km(o.stara)}</s> ` : ""}${km(o.cijena)}</span></label>`).join("")}
        </div>
        <div class="buy">
          <div class="qty"><button data-d="-1" aria-label="Manje">−</button><input id="kol" value="1" inputmode="numeric" aria-label="Količina"><button data-d="1" aria-label="Više">+</button></div>
          <button class="btn" id="add">Dodaj u korpu</button>
        </div>
        <p class="small">Najviše ${MAX_KOL} komada po artiklu.${pragBesplatne() ? ` <b>Besplatna dostava</b> za ${pragBesplatne()} ili više parfema.` : ""}</p>
        ${drzac() && ops.some((o) => o.id === "10") ? `<div class="paket-note"><b>🎁 ${esc(drzac().naziv)} gratis</b><span>Uz svaka ${drzac().n} dekanta od 10 ml u narudžbi (možete kombinovati različite mirise).</span></div>` : ""}
        ${uPaketu(p) ? `<a class="paket-note" href="/paket" data-paket-dodaj="${p.slug}"><b>Akcija: ${esc(paket().naslov)}</b><span>Ovaj miris je u akciji. Složite paket od ${paket().n} mirisa po izboru →</span></a>` : ""}`}
        <div class="msgbtns">Radije porukom?
          <a href="${waLink(`Pozdrav, zanima me parfem ${p.naziv} (${p.brend}).`)}" target="_blank" rel="noopener">WhatsApp</a> ·
          <a href="${viberLink()}">Viber</a>
        </div>
        ${profilHTML(p)}
      </div>
    </div>
    ${(() => { const s = slicni(p); return s.length ? `<section class="similar"><span class="eyebrow">Možda će vam se svidjeti</span><h2>Slični mirisi</h2>
      <div class="grid">${s.map(cardHTML).join("")}</div></section>` : ""; })()}
    </div>`;
  app.querySelectorAll(".thumbs button").forEach((b) => b.onclick = () => {
    app.querySelector("#main-img").src = b.dataset.src;
    app.querySelectorAll(".thumbs button").forEach((x) => x.classList.toggle("on", x === b));
  });
  if (nema) return;
  // klik na akciju sa stranice parfema: taj miris je već izabran u paketu
  const pn = app.querySelector("[data-paket-dodaj]");
  if (pn) pn.onclick = () => { const s = pn.dataset.paketDodaj; if (!paketIzbor.includes(s) && paketIzbor.length < paket().n) paketIzbor.push(s); };
  const kol = app.querySelector("#kol");
  const clamp = (v) => Math.min(MAX_KOL, Math.max(1, parseInt(v) || 1));
  kol.onchange = () => { kol.value = clamp(kol.value); };
  kol.oninput = () => { kol.value = kol.value.replace(/\D/g, "").slice(0, 1); };
  app.querySelectorAll(".qty button").forEach((b) => b.onclick = () => { kol.value = clamp(clamp(kol.value) + +b.dataset.d); });
  app.querySelector("#add").onclick = () => {
    const opt = app.querySelector("input[name=opt]:checked").value;
    const zelim = clamp(kol.value);
    const dodano = korpa.add(p.slug, opt, zelim);
    if (!dodano) toast(`Već imate ${MAX_KOL} komada u korpi (najviše). <a href="/korpa">Korpa →</a>`);
    else if (dodano < zelim) toast(`Dodano ${dodano}. Najviše ${MAX_KOL} komada po artiklu. <a href="/korpa">Korpa →</a>`);
    else toast(`Dodano u korpu <a href="/korpa">Pogledaj korpu →</a>`);
  };
}

// ---------- Akcija: složi svoj paket dekanata ----------
let paketIzbor = [];
let paketKat = "";
let paketUredi = null; // mjesto paketa u korpi koji se uređuje (null = novi paket)
function viewPaket() {
  const pk = paket();
  if (!pk) {
    app.innerHTML = `<div class="page"><h1>Akcija trenutno nije aktivna</h1><p class="muted">Pogledajte naše dekante od 5 ml i 10 ml.</p><a class="btn" href="/dekanti">Dekanti</a></div>`;
    return;
  }
  // /paket?uredi=N → otvori paket iz korpe s istim izborom mirisa
  const u = new URLSearchParams(location.search).get("uredi");
  const stavka = u != null ? korpa.get()[+u] : null;
  if (stavka && stavka.paket) {
    if (paketUredi !== +u) { paketUredi = +u; paketIzbor = [...stavka.izbor]; }
  } else if (paketUredi != null) { paketUredi = null; paketIzbor = []; }
  const svi = paketParfemi();
  paketIzbor = paketIzbor.filter((s) => svi.some((p) => p.slug === s));
  document.title = `${pk.naslov} | Parfumerija Damask`;
  app.innerHTML = `<div class="wrap paket-page">
    <a class="back" href="/">← Svi parfemi</a>
    <section class="paket-hero">
      <span class="eyebrow">Akcija</span>
      <h1>${esc(pk.naslov)}</h1>
      <p>Izaberite <b>${pk.n} mirisa</b> po želji i dobijate ${pk.n} dekanta od 10 ml za samo <b>${km(pk.cijena)}</b>. Klik na sliku otvara opis mirisa.</p>
      ${paketUredi != null ? `<p class="pk-uredi">Uređujete paket iz korpe: zamijenite mirise pa kliknite <b>„Sačuvaj izmjene“</b>.</p>` : ""}
    </section>
    <div class="chips paket-kat"></div>
    <div class="grid paket-grid" id="pk-grid"></div>
  </div>
  <div class="paket-bar" id="pk-bar"></div>`;
  crtajPaket();
}
function crtajPaket() {
  const pk = paket();
  const svi = paketParfemi();
  const lista = svi.filter((p) => !paketKat || p.kategorija === paketKat);
  const pun = paketIzbor.length >= pk.n;
  app.querySelector(".paket-kat").innerHTML = [["", "Svi"], ...Object.entries(KATEGORIJE)]
    .filter(([k]) => !k || svi.some((p) => p.kategorija === k))
    .map(([k, v]) => `<button class="chip ${paketKat === k ? "on" : ""}" data-pk-kat="${k}">${v} <small>${k ? svi.filter((p) => p.kategorija === k).length : svi.length}</small></button>`).join("");
  app.querySelector("#pk-grid").innerHTML = lista.map((p) => {
    const on = paketIzbor.includes(p.slug);
    return `<div class="card pk-card ${on ? "on" : ""}">
      ${on ? `<span class="badge pk-check">✓ Izabrano</span>` : ""}
      <a class="img" href="/parfem/${p.slug}"><img src="${esc(p.slika)}" alt="${esc(p.naziv)}" loading="lazy"></a>
      <div class="body">
        <span class="brandname">${esc(p.brend)}</span>
        <h3>${esc(p.naziv)}</h3>
        <span class="dek">Dekant 10 ml</span>
        <button class="btn ${on ? "ghost" : ""} pk-btn" data-pk="${p.slug}" ${!on && pun ? "disabled" : ""}>${on ? "Ukloni" : "Izaberi"}</button>
      </div>
    </div>`;
  }).join("");
  const izabrani = paketIzbor.map((s) => svi.find((p) => p.slug === s));
  const cijenaPaketa = pun ? paketCijena(izabrani) : pk.cijena;
  app.querySelector("#pk-bar").innerHTML = `<div class="pk-inner">
    <div class="pk-slots">${Array.from({ length: pk.n }, (_, i) => izabrani[i]
      ? `<button class="pk-slot" data-pk="${izabrani[i].slug}" title="Ukloni ${esc(izabrani[i].naziv)}"><img src="${esc(izabrani[i].slika)}" alt="${esc(izabrani[i].naziv)}"><span>×</span></button>`
      : `<span class="pk-slot empty">${i + 1}</span>`).join("")}</div>
    <div class="pk-info"><b>Izabrano ${izabrani.length} od ${pk.n}</b>
      <span>${pun ? `Cijena paketa: <b>${km(cijenaPaketa)}</b>` : `Izaberite još ${pk.n - izabrani.length}`}</span></div>
    ${paketUredi != null ? `<button class="linkbtn pk-cancel" id="pk-cancel">Odustani</button>` : ""}
    <button class="btn gold" id="pk-add" ${pun ? "" : "disabled"}>${paketUredi != null ? "Sačuvaj izmjene" : "Dodaj u korpu"}</button>
  </div>`;

  app.querySelectorAll("[data-pk-kat]").forEach((b) => b.onclick = () => { paketKat = b.dataset.pkKat; crtajPaket(); });
  app.querySelectorAll("[data-pk]").forEach((b) => b.onclick = () => {
    const s = b.dataset.pk;
    if (paketIzbor.includes(s)) paketIzbor = paketIzbor.filter((x) => x !== s);
    else if (paketIzbor.length < pk.n) paketIzbor.push(s);
    crtajPaket();
  });
  const cancel = app.querySelector("#pk-cancel");
  if (cancel) cancel.onclick = () => { paketUredi = null; paketIzbor = []; idiNa("/korpa"); };
  app.querySelector("#pk-add").onclick = () => {
    if (paketIzbor.length !== pk.n) return;
    if (paketUredi != null) {           // izmjena postojećeg paketa u korpi (količina ostaje ista)
      const items = korpa.get();
      if (items[paketUredi] && items[paketUredi].paket) items[paketUredi].izbor = [...paketIzbor];
      korpa.set(items);
      paketUredi = null; paketIzbor = [];
      idiNa("/korpa");
      toast("Paket je izmijenjen.");
      return;
    }
    const dodano = korpa.addPaket(paketIzbor);
    if (!dodano) { toast(`Već imate ${MAX_KOL} ovakva paketa u korpi. <a href="/korpa">Korpa →</a>`); return; }
    paketIzbor = [];
    crtajPaket();
    toast(`Paket je dodan u korpu <a href="/korpa">Pogledaj korpu →</a>`);
  };
}

// ---------- Korpa ----------
// Lično preuzimanje (npr. u Zenici) se uključuje u Postavkama; izbor kupca se pamti zajedno s podacima iz forme
const mjestoPreuzimanja = () => String(POSTAVKE.licno_preuzimanje || "").trim();
function licnoPreuzimanje() {
  if (!mjestoPreuzimanja()) return false;
  try { return (JSON.parse(sessionStorage.getItem("damask-forma")) || {}).nacin === "licno"; } catch { return false; }
}

function viewKorpa() {
  const items = korpa.detalji();
  if (!items.length) {
    app.innerHTML = `<div class="page"><h1>Korpa</h1><p class="muted">Vaša korpa je prazna.</p><a class="btn" href="/">Pogledaj parfeme</a></div>`;
    return;
  }
  const proizvodi = items.reduce((s, i) => s + i.ukupno, 0);
  const licno = licnoPreuzimanje();
  const post = licno ? 0 : postarinaZa(items);
  const total = proizvodi + post;
  const gratis = brojDrzaca(items);
  const imaDek = items.some((i) => i.paket || i.opcija === "10" || i.opcija === "5");
  const mjesto = mjestoPreuzimanja();
  app.innerHTML = `<div class="page"><h1>Korpa</h1>
    ${licno ? "" : dostavaBar(items)}
    ${imaDek ? drzacBar(items) : ""}
    <div class="cart-grid">
    <div>
      ${items.map((i, idx) => `<div class="line">
        ${i.paket
          ? `<a href="/paket?uredi=${i._i}" class="pk-thumbs" title="Uredi paket">${i.ps.map((p) => `<img src="${esc(p.slika)}" alt="${esc(p.naziv)}">`).join("")}</a>
        <div><a class="n" href="/paket?uredi=${i._i}">${esc(i.o.naziv)}</a><div class="v">Akcija · ${km(i.o.cijena)} · <a class="pk-edit" href="/paket?uredi=${i._i}">Uredi paket</a></div>
          <div class="v pk-names">${i.ps.map((p) => `<a href="/parfem/${p.slug}">${esc(p.naziv)}</a>`).join(", ")}</div>`
          : `<a href="/parfem/${i.p.slug}"><img src="${esc(i.p.slika)}" alt="${esc(i.p.naziv)}"></a>
        <div><a class="n" href="/parfem/${i.p.slug}">${esc(i.p.naziv)}</a><div class="v">${esc(i.p.brend)} · ${i.o.naziv} · ${km(i.o.cijena)}</div>`}
          <div class="qty sm"><button data-i="${idx}" data-d="-1" aria-label="Manje" ${i.kol <= 1 ? "disabled" : ""}>−</button><input value="${i.kol}" readonly aria-label="Količina"><button data-i="${idx}" data-d="1" aria-label="Više" ${i.kol >= MAX_KOL ? "disabled" : ""}>+</button></div></div>
        <div class="r"><div>${km(i.ukupno)}</div><button class="rm" data-rm="${idx}">Ukloni</button></div>
      </div>`).join("")}
      <div class="sum"><span>Proizvodi</span><span>${km(proizvodi)}</span></div>
      ${gratis ? `<div class="sum"><span>🎁 Gratis: ${gratis} × ${esc(drzac().naziv)}</span><span><b class="free-tag">0 KM</b></span></div>` : ""}
      <div class="sum"><span>${licno ? `Lično preuzimanje ${esc(mjesto)}` : "Poštarina"}</span><span>${licno ? `<b class="free-tag">0 KM</b>` : post ? km(post) : `<s class="muted">${km(postarinaIznos())}</s> <b class="free-tag">Besplatna</b>`}</span></div>
      <div class="total"><span>Ukupno za plaćanje</span><span>${km(total)}</span></div>
      <p class="small">${esc(POSTAVKE.dostava || "")} Najviše ${MAX_KOL} komada po artiklu.</p>
    </div>
    <div class="box">
      <h2>Podaci za narudžbu</h2>
      <p class="small">Pošaljite narudžbu, a mi vas kontaktiramo da je potvrdimo. ${licno ? "Plaćate prilikom preuzimanja." : "Plaćate pouzećem."}</p>
      <form class="form" id="order" novalidate>
        ${mjesto ? `<fieldset class="nacin"><legend>Način preuzimanja</legend>
          <label class="nacin-opt"><input type="radio" name="nacin" value="dostava" ${licno ? "" : "checked"}><span><b>Dostava na adresu</b><small>Brza pošta, cijela BiH${postarinaZa(items) ? ` · ${km(postarinaZa(items))}` : " · besplatno"}</small></span></label>
          <label class="nacin-opt"><input type="radio" name="nacin" value="licno" ${licno ? "checked" : ""}><span><b>Lično preuzimanje ${esc(mjesto)}</b><small>Bez poštarine · dogovaramo mjesto i vrijeme</small></span></label>
        </fieldset>` : ""}
        <label>Ime i prezime*<input name="ime" required autocomplete="name" maxlength="60" placeholder="npr. Amra Hodžić"></label>
        <label>Broj telefona*<input name="telefon" required type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="06x xxx xxx"></label>
        <label>Email (nije obavezno)<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="80"></label>
        <div class="adr" ${licno ? "hidden" : ""}>
        <label>Adresa*<input name="adresa" required autocomplete="street-address" maxlength="100" placeholder="Ulica i broj"></label>
        <div class="two">
          <label>Grad*<input name="grad" required autocomplete="address-level2" maxlength="40"></label>
          <label>Poštanski broj*<input name="postanski" required inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="71000"></label>
        </div>
        </div>
        <label>Napomena<textarea name="napomena" rows="3" maxlength="500"></textarea></label>
        <input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off">
        <button class="btn gold" type="submit">Pošalji narudžbu · ${km(total)}</button>
        <p class="sending" id="order-sending" hidden><span class="spin" aria-hidden="true"></span><span class="sending-t"></span></p>
        <p class="err" id="order-err" hidden></p>
      </form>
    </div>
  </div></div>`;
  const all = korpa.get();
  const key = (i) => items[i]._i;
  app.querySelectorAll(".qty button").forEach((b) => b.onclick = () => {
    const k = key(+b.dataset.i);
    all[k].kol = Math.min(MAX_KOL, Math.max(1, all[k].kol + +b.dataset.d));
    korpa.set(all); zadrziScroll(viewKorpa);
  });
  app.querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => { all.splice(key(+b.dataset.rm), 1); korpa.set(all); zadrziScroll(viewKorpa); });
  const forma = app.querySelector("#order");
  // podaci iz forme se pamte, pa kupac može otići na stranicu parfema i vratiti se bez ponovnog kucanja
  try { Object.entries(JSON.parse(sessionStorage.getItem("damask-forma")) || {}).forEach(([k, v]) => { if (forma.elements[k] && k !== "_honey") forma.elements[k].value = v; }); } catch {}
  forma.oninput = () => {
    const d = Object.fromEntries(new FormData(forma));
    delete d._honey;
    sessionStorage.setItem("damask-forma", JSON.stringify(d));
  };
  // promjena načina preuzimanja mijenja poštarinu i ukupnu cijenu
  forma.querySelectorAll("[name=nacin]").forEach((r) => r.onchange = () => { forma.oninput(); zadrziScroll(viewKorpa); });
  pripremiProvjeru(forma);
  forma.onsubmit = (e) => {
    e.preventDefault();
    const err = forma.querySelector("#order-err");
    err.hidden = true;
    if (!provjeriFormu(forma, true)) {
      err.textContent = "Narudžba još nije poslana. Ispravite polja označena crvenom bojom.";
      err.hidden = false;
      return;
    }
    posaljiNarudzbu(e, items, proizvodi, post, licno ? mjesto : "", gratis);
  };
}

// ---------- Provjera podataka u formi za narudžbu ----------
const SLOVA = /^[\p{L}][\p{L} .,'’`()/-]*$/u;
const PROVJERE = {
  ime: (v) => (!v ? "Upišite ime i prezime." : !SLOVA.test(v) ? "Ime i prezime smiju sadržavati samo slova." :
    v.split(/\s+/).filter((x) => x.length > 1).length < 2 ? "Upišite i ime i prezime." : ""),
  telefon: (v) => {
    if (!v) return "Upišite broj telefona.";
    return /^\d{8,15}$/.test(v.replace(/\D/g, "")) ? "" : "Upišite ispravan broj telefona, npr. 061 234 567."; // i strani brojevi (dijaspora)
  },
  email: (v) => (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "Email adresa nije ispravna (npr. ime@gmail.com)." : ""),
  adresa: (v) => (v.length < 4 || !/\p{L}/u.test(v) ? "Upišite ulicu i broj." : ""),
  grad: (v) => (!v ? "Upišite grad." : !SLOVA.test(v) || v.length < 2 ? "Naziv grada smije sadržavati samo slova." : ""),
  postanski: (v) => (/^[7-8]\d{4}$/.test(v) ? "" : "Poštanski broj ima 5 cifara, npr. 71000."),
};
// dok kupac kuca: u broj telefona i poštanski broj ne može upisati slova, u ime i grad ne može upisati brojeve
const FILTER = {
  telefon: (v) => v.replace(/[^\d+ /-]/g, ""),
  postanski: (v) => v.replace(/\D/g, "").slice(0, 5),
  ime: (v) => v.replace(/\d/g, ""),
  grad: (v) => v.replace(/\d/g, ""),
};
function poljeGreska(input, poruka) {
  const label = input.closest("label");
  let el = label.querySelector(".field-err");
  if (!el) { el = document.createElement("small"); el.className = "field-err"; label.appendChild(el); }
  el.textContent = poruka;
  input.classList.toggle("invalid", !!poruka);
  input.setAttribute("aria-invalid", poruka ? "true" : "false");
}
function pripremiProvjeru(forma) {
  Object.keys(PROVJERE).forEach((k) => {
    const inp = forma.elements[k];
    inp.addEventListener("input", () => {
      if (FILTER[k]) { const f = FILTER[k](inp.value); if (f !== inp.value) inp.value = f; }
      if (inp.classList.contains("invalid")) poljeGreska(inp, PROVJERE[k](inp.value.trim()));
    });
    inp.addEventListener("blur", () => { if (inp.value.trim()) poljeGreska(inp, PROVJERE[k](inp.value.trim())); });
  });
}
const ADRESA_POLJA = ["adresa", "grad", "postanski"];
function provjeriFormu(forma, fokus) {
  let prvo = null;
  const licno = forma.elements.nacin && forma.elements.nacin.value === "licno";
  Object.entries(PROVJERE).forEach(([k, fn]) => {
    if (licno && ADRESA_POLJA.includes(k)) return;
    const inp = forma.elements[k];
    inp.value = inp.value.trim().replace(/\s{2,}/g, " ");
    const p = fn(inp.value);
    poljeGreska(inp, p);
    if (p && !prvo) prvo = inp;
  });
  if (prvo && fokus) { prvo.focus(); prvo.scrollIntoView({ block: "center", behavior: "smooth" }); }
  return !prvo;
}
function zadrziScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }

// Šalje narudžbu na mejl. Ako je u adminu upisan Web3Forms ključ, koristi Web3Forms (brži), inače FormSubmit.
// Kratak prekid veze ili greška servisa: pokuša još jednom (isti broj narudžbe, pa se eventualni duplikat lako prepozna).
async function posaljiMejl(naslov, replyTo, polja) {
  try {
    return await posaljiMejlJednom(naslov, replyTo, polja);
  } catch (ex) {
    if (ex.name === "AbortError" || /activat/i.test(String(ex.message))) throw ex;
    await new Promise((r) => setTimeout(r, 2000));
    return posaljiMejlJednom(naslov, replyTo, polja);
  }
}
async function posaljiMejlJednom(naslov, replyTo, polja) {
  const ctrl = new AbortController();
  const tajmer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const w3 = (POSTAVKE.web3forms_kljuc || "").trim();
    const res = w3
      ? await fetch("https://api.web3forms.com/submit", {
          method: "POST", signal: ctrl.signal,
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ access_key: w3, subject: naslov, from_name: "Parfumerija Damask sajt", ...(replyTo ? { replyto: replyTo } : {}), ...polja }),
        })
      : await fetch(`https://formsubmit.co/ajax/${POSTAVKE.formsubmit_kljuc || POSTAVKE.email}`, {
          method: "POST", signal: ctrl.signal,
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ _subject: naslov, _template: "table", ...(replyTo ? { _replyto: replyTo } : {}), ...polja }),
        });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || String(json.success) !== "true") throw new Error(json.message || res.status);
  } finally {
    clearTimeout(tajmer);
  }
}

async function posaljiNarudzbu(e, items, proizvodi, post, licno = "", gratis = 0) {
  e.preventDefault();
  const total = proizvodi + post;
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
  const err = form.querySelector("#order-err");
  const d = Object.fromEntries(new FormData(form));
  if (d._honey) return;
  const broj = "D" + Date.now().toString().slice(-6);
  const stavke = items.map((i) => (i.paket
    ? `${i.kol} × AKCIJA ${i.o.naziv} (${i.ps.map((p) => `${p.naziv} – ${p.brend}`).join("; ")}): ${km(i.ukupno)}`
    : `${i.kol} × ${i.p.naziv} (${i.p.brend}), ${i.o.naziv}: ${km(i.ukupno)}`)).join("\n");
  const postTxt = licno ? `Nema (lično preuzimanje ${licno})` : post ? km(post) : "Besplatna";
  const nacinTxt = licno ? `LIČNO PREUZIMANJE ${licno.toUpperCase()}` : "Dostava na adresu (brza pošta)";
  const gratisTxt = gratis ? `${gratis} × ${drzac().naziv}` : "";
  const sending = form.querySelector("#order-sending");
  const sendingT = sending.querySelector(".sending-t");
  btn.disabled = true; btn.textContent = "Šaljem narudžbu…"; err.hidden = true;
  sendingT.textContent = "Šaljemo vašu narudžbu, ovo može potrajati do 15 sekundi. Molimo ne zatvarajte stranicu.";
  sending.hidden = false;
  const sporo = setTimeout(() => { sendingT.textContent = "Još samo malo… servis za narudžbe danas sporije odgovara. Ne zatvarajte stranicu."; }, 12000);
  try {
    await posaljiMejl(`Nova narudžba ${broj}: ${d.ime}, ${km(total)}${licno ? `, lično preuzimanje ${licno}` : ""}`, d.email, {
      "Broj narudžbe": broj,
      "Način preuzimanja": nacinTxt,
      "Ime i prezime": d.ime,
      Telefon: d.telefon,
      Email: d.email || "-",
      Adresa: licno ? "-" : d.adresa,
      Grad: licno ? "-" : `${d.postanski ? d.postanski + " " : ""}${d.grad}`,
      Napomena: d.napomena || "-",
      Proizvodi: stavke,
      ...(gratisTxt ? { "GRATIS (poklon)": gratisTxt } : {}),
      "Proizvodi ukupno": km(proizvodi),
      "Poštarina": postTxt,
      "UKUPNO ZA NAPLATU": km(total),
    });
    clearTimeout(sporo);
    korpa.set([]);
    sessionStorage.removeItem("damask-forma");
    brojiPosjetu("/narudzba-poslana");
    app.innerHTML = `<div class="page done"><div class="tick">✓</div><h1>Hvala, ${esc(d.ime.split(" ")[0])}!</h1>
      <p>Vaša narudžba <b>${broj}</b> je primljena. Uskoro vas zovemo ili pišemo na <b>${esc(d.telefon)}</b> da je potvrdimo${licno ? ` i dogovorimo preuzimanje ${esc(licno)}` : ""}.</p>
      <a class="btn ghost" href="/">Nazad na parfeme</a></div>`;
    window.scrollTo(0, 0);
  } catch (ex) {
    console.error("Narudžba nije poslana:", ex);
    clearTimeout(sporo); sending.hidden = true;
    btn.disabled = false; btn.textContent = "Pokušaj ponovo";
    const txt = `Narudžba ${broj}\n${stavke}${gratisTxt ? `\nGratis: ${gratisTxt}` : ""}\nPoštarina: ${postTxt}\nUkupno: ${km(total)}\n\n${d.ime}, ${d.telefon}\n${licno ? `Lično preuzimanje ${licno}` : `${d.adresa}, ${d.postanski || ""} ${d.grad}`}\n${d.napomena || ""}`;
    const poruka = String(ex.message || ex);
    let razlog = "Narudžba se nije poslala.";
    if (/activat/i.test(poruka)) {
      razlog = `Forma za narudžbe još nije aktivirana. Na ${esc(POSTAVKE.email)} je stigao mejl od FormSubmit-a (provjerite i Spam/Promocije). Kliknite "Activate Form" pa pošaljite narudžbu ponovo.`;
    } else if (/abort|timeout/i.test(poruka)) {
      razlog = "Servis za narudžbe predugo ne odgovara. Moguće je da je narudžba ipak stigla, pa je prije ponovnog slanja najbolje da nam se javite.";
    } else if (/fetch|network/i.test(poruka)) {
      razlog = "Nema veze sa servisom za narudžbe (provjerite internet).";
    } else {
      razlog += ` (${esc(poruka)})`;
    }
    err.innerHTML = `${razlog} <a class="btn wa-narudzba" href="${waLink(txt)}" target="_blank" rel="noopener">Pošalji narudžbu preko WhatsAppa</a>`;
    err.hidden = false;
  }
}

// ---------- Tekstualne stranice ----------
function viewKako() {
  const koraci = [
    ["Izaberite parfem", "Pronađite miris u katalogu i odaberite flakon ili dekant od 5 ml ili 10 ml."],
    ["Dodajte u korpu", "U korpi upišite ime, broj telefona i adresu za dostavu, pa pošaljite narudžbu."],
    ["Potvrda narudžbe", "Kontaktiramo vas telefonom ili porukom da potvrdimo narudžbu i rok isporuke."],
    ["Plaćanje pouzećem", "Paket plaćate kuriru prilikom preuzimanja. Bez kartice i bez avansa."],
  ];
  app.innerHTML = `<div class="page text"><span class="eyebrow">Jednostavno i sigurno</span><h1>Kako naručiti</h1>
    <ol class="steps">${koraci.map(([t, d], i) => `<li><span class="step-n">${String(i + 1).padStart(2, "0")}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join("")}</ol>
    <div class="info-grid">
      <div class="info"><h2>Šta su dekanti?</h2>
        <p>Dekant je manja količina parfema (5 ml ili 10 ml) pretočena iz originalnog flakona u praktičnu bočicu sa sprejom. Savršen je da miris isprobate na koži nekoliko dana ili da ga nosite u torbi.</p></div>
      <div class="info"><h2>Dostava i plaćanje</h2>
        <p>${esc(POSTAVKE.dostava || "")}${pragBesplatne() ? ` Za narudžbe od ${pragBesplatne()} ili više parfema (flakona) dostava je besplatna.` : ""}</p></div>
      <div class="info"><h2>Narudžba porukom</h2>
        <p>Možete nam pisati i direktno na <a href="${waLink()}" target="_blank" rel="noopener">WhatsApp</a> ili <a href="${viberLink()}">Viber</a>: <b>${esc(POSTAVKE.telefon)}</b>.</p></div>
    </div>
  </div>`;
}

// Tekst iz admina: prazan red = novi pasus, **ovako** = podebljano
const tekstHTML = (t) => String(t || "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  .map((x) => `<p>${esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</p>`).join("");

function viewONama() {
  app.innerHTML = `<div class="page text"><h1>O nama</h1><div class="about">${tekstHTML(POSTAVKE.o_nama)}</div>
    <h2>Kontakt</h2>
    <p>WhatsApp / Viber: <a href="${waLink()}" target="_blank" rel="noopener">${esc(POSTAVKE.telefon)}</a><br>
    Email: <a href="mailto:${esc(POSTAVKE.email)}">${esc(POSTAVKE.email)}</a></p></div>`;
}

let toastTimer;
function toast(html) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.innerHTML = html; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
}

// ---------- Statistika (GoatCounter, bez kolačića) ----------
function ucitajStatistiku() {
  const kod = (POSTAVKE.goatcounter || "").trim();
  if (!kod || location.hostname === "localhost") return;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = `https://${kod}.goatcounter.com/count`;
  s.dataset.goatcounterSettings = JSON.stringify({ no_onload: true });
  s.onload = () => brojiPosjetu();
  document.head.appendChild(s);
}
function brojiPosjetu(path) {
  if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path || location.pathname });
}

// ---------- Router (prave adrese: /parfem/..., /korpa ...) ----------
function route() {
  const h = location.pathname.replace(/^\/+|\/+$/g, "");
  document.title = "Parfumerija Damask (Damask Parfumerie) | Orijentalni parfemi i dekanti";
  document.querySelector(".toast")?.classList.remove("show");
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "/" + h.split("/")[0]));
  document.body.classList.toggle("na-korpi", h === "korpa" || h === "paket");
  document.body.classList.toggle("na-paketu", h === "paket");
  document.querySelector(".top").classList.remove("sakrij");
  zatvoriMeni();
  if (h.startsWith("parfem/")) viewParfem(h.slice(7));
  else if (h === "korpa") viewKorpa();
  else if (h === "paket") viewPaket();
  else if (h === "kako-naruciti") viewKako();
  else if (h === "o-nama") viewONama();
  else if (h.startsWith("kuca/")) {
    filter.kuca = h.slice(5); viewKatalog();
    document.querySelector(".filters").scrollIntoView();
    brojiPosjetu();
    return;
  } else if (h === "dekanti") {
    // sve što se može naručiti kao dekant (i parfemi koji imaju i flakon i dekante)
    Object.assign(filter, { kuca: "", dekanti: true });
    document.title = "Dekanti 5 ml i 10 ml | Parfumerija Damask";
    viewKatalog();
    document.querySelector(".filters").scrollIntoView();
    brojiPosjetu();
    return;
  } else { Object.assign(filter, { kuca: "", dekanti: false }); viewKatalog(); }
  window.scrollTo(0, 0);
  brojiPosjetu();
}

function idiNa(url) {
  if (url === location.pathname) return route();
  history.pushState(null, "", url);
  route();
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || a.target === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  const href = a.getAttribute("href");
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/admin") || /\.\w+$/.test(href)) return;
  e.preventDefault();
  idiNa(href);
});
window.addEventListener("popstate", route);

// Padajući meni na mobitelu (dugme ☰)
const menuBtn = document.querySelector(".menu-btn");
function zatvoriMeni() {
  document.querySelector(".top").classList.remove("open");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.setAttribute("aria-label", "Otvori meni");
}
menuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const open = document.querySelector(".top").classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Zatvori meni" : "Otvori meni");
});
document.addEventListener("click", (e) => { if (!e.target.closest(".top")) zatvoriMeni(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") zatvoriMeni(); });

// Na mobitelu se zaglavlje sakrije dok se skrola prema dolje (više mjesta za sadržaj), a vrati kad se skrola gore
let zadnjiY = 0;
window.addEventListener("scroll", () => {
  const y = window.scrollY;
  const top = document.querySelector(".top");
  if (top.classList.contains("open")) return;
  if (window.innerWidth <= 720 && Math.abs(y - zadnjiY) > 6) top.classList.toggle("sakrij", y > zadnjiY && y > 120);
  else if (window.innerWidth > 720) top.classList.remove("sakrij");
  if (Math.abs(y - zadnjiY) > 6) zadnjiY = y;
}, { passive: true });

(async function init() {
  // stari linkovi tipa /#/parfem/... -> /parfem/...
  if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1) || "/");
  try {
    const [p, s, u] = await Promise.all([
      fetch("/data/parfemi.json", { cache: "no-cache" }).then((r) => r.json()),
      fetch("/data/postavke.json", { cache: "no-cache" }).then((r) => r.json()),
      fetch("/data/utisci.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({})),
    ]);
    POSTAVKE = s;
    UTISCI = u.utisci || [];
    PARFEMI = (p.parfemi || []).filter((x) => x.naziv).map((x) => ({ ...x, slug: slugify(`${x.brend || ""} ${x.naziv}`) }));
  } catch (e) {
    app.innerHTML = `<p class="loading">Greška pri učitavanju parfema.</p>`;
    return;
  }
  const ft = document.getElementById("foot-tel");
  ft.textContent = POSTAVKE.telefon; ft.href = waLink();
  const fm = document.getElementById("foot-mail");
  fm.textContent = POSTAVKE.email; fm.href = `mailto:${POSTAVKE.email}`;
  [["soc-ig", "instagram"], ["soc-fb", "facebook"], ["soc-tt", "tiktok"]].forEach(([id, k]) => {
    const el = document.getElementById(id);
    if (POSTAVKE[k]) el.href = POSTAVKE[k]; else el.remove();
  });
  document.getElementById("wa-float").href = waLink("Pozdrav, imam pitanje o parfemima.");
  // izbaci iz korpe stavke kojih više nema (npr. preimenovan parfem ili prodana opcija), pa tek onda broji
  korpa.set(korpa.detalji().map((i) => (i.paket ? { paket: true, izbor: i.izbor, kol: i.kol } : { slug: i.slug, opcija: i.opcija, kol: i.kol })));
  ucitajStatistiku();
  route();
})();
