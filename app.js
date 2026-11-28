// Damask Parfumerie: katalog, korpa i narudžbe.
// Parfemi se čitaju iz data/parfemi.json (to mijenjate preko /admin), postavke iz data/postavke.json.

const KATEGORIJE = { muski: "Muški", zenski: "Ženski", unisex: "Unisex" };
const app = document.getElementById("app");
let PARFEMI = [];
let POSTAVKE = {};
let filter = { kat: "sve", dekanti: false, q: "", kuca: "", akcija: false };

const slugify = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const km = (n) => `${Number(n).toLocaleString("bs-BA", { maximumFractionDigits: 2 })} KM`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const telDigits = () => (POSTAVKE.telefon || "").replace(/\D/g, "");
const waLink = (text) => `https://wa.me/${telDigits()}${text ? "?text=" + encodeURIComponent(text) : ""}`;
const viberLink = () => `viber://chat?number=%2B${telDigits()}`;

// ---------- Opcije (flakon / dekanti) ----------
function opcije(p) {
  const o = [];
  if (p.cijena) o.push({ id: "flakon", naziv: `Flakon ${p.flakon_ml || ""} ml`.replace("  ", " "), opis: "Originalno pakovanje", cijena: p.cijena, stara: p.stara_cijena });
  if (p.dekant_10ml) o.push({ id: "10", naziv: "Dekant 10 ml", opis: "Pretočeno iz originalnog flakona", cijena: p.dekant_10ml });
  if (p.dekant_5ml) o.push({ id: "5", naziv: "Dekant 5 ml", opis: "Idealno za isprobavanje", cijena: p.dekant_5ml });
  return o;
}
const postarina = () => Number(POSTAVKE.postarina ?? 12) || 0;
const imaDekante = (p) => !!(p.dekant_5ml || p.dekant_10ml);

// ---------- Korpa (čuva se u pregledniku) ----------
const korpa = {
  get() { try { return JSON.parse(localStorage.getItem("damask-korpa")) || []; } catch { return []; } },
  set(items) { localStorage.setItem("damask-korpa", JSON.stringify(items)); updateCount(); },
  add(slug, opcija, kol) {
    const items = this.get();
    const ex = items.find((i) => i.slug === slug && i.opcija === opcija);
    if (ex) ex.kol += kol; else items.push({ slug, opcija, kol });
    this.set(items);
  },
  // Stavke s trenutnim cijenama; izbacuje one kojih više nema ili nisu na stanju
  detalji() {
    return this.get().map((i) => {
      const p = PARFEMI.find((x) => x.slug === i.slug);
      const o = p && p.na_stanju !== false && opcije(p).find((x) => x.id === i.opcija);
      return o ? { ...i, p, o, ukupno: o.cijena * i.kol } : null;
    }).filter(Boolean);
  },
};
function updateCount() {
  document.getElementById("cart-count").textContent = korpa.get().reduce((s, i) => s + i.kol, 0);
}

// ---------- Prikazi ----------
function cardHTML(p) {
  const popust = p.stara_cijena && p.stara_cijena > p.cijena ? Math.round((1 - p.cijena / p.stara_cijena) * 100) : 0;
  const nema = p.na_stanju === false;
  return `<a class="card" href="#/parfem/${p.slug}">
    ${!nema && (popust || p.na_akciji) ? `<span class="badge">${p.na_akciji ? "Akcija" : ""}${p.na_akciji && popust ? " " : ""}${popust ? `-${popust}%` : ""}</span>` : ""}
    ${nema ? `<span class="badge out">Nema na stanju</span>` : ""}
    <div class="img"><img src="${esc(p.slika)}" alt="${esc(p.naziv)}" loading="lazy"></div>
    <div class="body">
      <span class="brandname">${esc(p.brend)}</span>
      <h3>${esc(p.naziv)}</h3>
      ${imaDekante(p) ? `<span class="dek">Dostupno i kao dekant od ${km(Math.min(...[p.dekant_5ml, p.dekant_10ml].filter(Boolean)))}</span>` : ""}
      <div class="price">${popust ? `<s>${km(p.stara_cijena)}</s>` : ""}${km(p.cijena)}</div>
    </div>
  </a>`;
}

function viewKatalog() {
  const chips = [["sve", "Svi"], ...Object.entries(KATEGORIJE)]
    .map(([k, v]) => `<button class="chip ${filter.kat === k ? "on" : ""}" data-kat="${k}">${v}</button>`).join("");
  const kuce = {};
  PARFEMI.forEach((p) => { if (p.brend) { const k = slugify(p.brend); kuce[k] = kuce[k] || { naziv: p.brend, broj: 0 }; kuce[k].broj++; } });
  const kuceChips = Object.entries(kuce).sort((a, b) => a[1].naziv.localeCompare(b[1].naziv, "bs"))
    .map(([k, v]) => `<button class="chip ${filter.kuca === k ? "on" : ""}" data-kuca="${k}">${esc(v.naziv)} <small>${v.broj}</small></button>`).join("");
  const akcije = PARFEMI.filter((p) => p.na_akciji && p.na_stanju !== false);
  app.innerHTML = `
    <section class="hero">
      <div class="eyebrow">Orijentalni i nišni mirisi</div>
      <h1>Miris koji ostaje upamćen</h1>
      <p>Originalni flakoni i dekanti od 5 ml i 10 ml. Isprobajte miris prije nego što kupite cijelu bočicu.</p>
      <div class="perks"><span>Dostava u cijeloj BiH</span><span>Plaćanje pouzećem</span><span>Dekanti 5 ml i 10 ml</span></div>
    </section>
    ${akcije.length ? `<section class="akcija"><div class="wrap">
      <div class="akcija-head"><div><span class="eyebrow">Sniženje</span><h2>${esc(POSTAVKE.akcija_naslov || "Akcija")}</h2>
        ${POSTAVKE.akcija_podnaslov ? `<p>${esc(POSTAVKE.akcija_podnaslov)}</p>` : ""}</div>
        <a href="#/" class="akcija-all" data-akcija-all>Sve akcije (${akcije.length}) →</a></div>
      <div class="akcija-row">${akcije.map(cardHTML).join("")}</div>
    </div></section>` : ""}
    <div class="wrap">
      <div class="filters">
        <div class="chips">${chips}
          <button class="chip ${filter.dekanti ? "on" : ""}" data-dek="1">Samo dekanti</button>
          ${akcije.length ? `<button class="chip chip-sale ${filter.akcija ? "on" : ""}" data-akc="1">Akcija</button>` : ""}
        </div>
        <input class="search" type="search" placeholder="Pretraži parfem ili brend…" value="${esc(filter.q)}">
        <div class="houses"><span class="houses-label">Parfemske kuće</span>
          <div class="chips"><button class="chip ${filter.kuca ? "" : "on"}" data-kuca="">Sve kuće</button>${kuceChips}</div>
        </div>
      </div>
      <div class="grid" id="grid"></div>
    </div>`;
  renderGrid();
  app.querySelectorAll("[data-kat]").forEach((b) => b.onclick = () => { filter.kat = b.dataset.kat; viewKatalog(); });
  app.querySelectorAll("[data-kuca]").forEach((b) => b.onclick = () => {
    filter.kuca = filter.kuca === b.dataset.kuca ? "" : b.dataset.kuca;
    history.replaceState(null, "", filter.kuca ? `#/kuca/${filter.kuca}` : "#/");
    viewKatalog();
  });
  const aktivna = app.querySelector(".houses .chip.on");
  if (aktivna && filter.kuca) aktivna.parentElement.scrollLeft = aktivna.offsetLeft - aktivna.parentElement.offsetLeft - 16;
  const akc = app.querySelector("[data-akc]");
  if (akc) akc.onclick = () => { filter.akcija = !filter.akcija; viewKatalog(); };
  const sveAkc = app.querySelector("[data-akcija-all]");
  if (sveAkc) sveAkc.onclick = (e) => { e.preventDefault(); filter.akcija = true; viewKatalog(); app.querySelector(".filters").scrollIntoView({ behavior: "smooth" }); };
  app.querySelector("[data-dek]").onclick = () => { filter.dekanti = !filter.dekanti; viewKatalog(); };
  app.querySelector(".search").oninput = (e) => { filter.q = e.target.value; renderGrid(); };
}

function renderGrid() {
  const q = filter.q.trim().toLowerCase();
  const list = PARFEMI
    .filter((p) => filter.kat === "sve" || p.kategorija === filter.kat)
    .filter((p) => !filter.dekanti || imaDekante(p))
    .filter((p) => !filter.akcija || p.na_akciji)
    .filter((p) => !filter.kuca || slugify(p.brend || "") === filter.kuca)
    .filter((p) => !q || `${p.naziv} ${p.brend}`.toLowerCase().includes(q))
    .sort((a, b) => (a.na_stanju === false) - (b.na_stanju === false) || (b.na_akciji === true) - (a.na_akciji === true) || (b.istaknut === true) - (a.istaknut === true));
  document.getElementById("grid").innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<p class="empty">Nema parfema za odabrani filter.</p>`;
}

function viewParfem(slug) {
  const p = PARFEMI.find((x) => x.slug === slug);
  if (!p) { app.innerHTML = `<div class="page"><h1>Parfem nije pronađen</h1><a class="btn" href="#/">Nazad na parfeme</a></div>`; return; }
  const nema = p.na_stanju === false;
  const ops = opcije(p);
  const slike = [p.slika, ...(p.dodatne_slike || []).map((x) => (typeof x === "string" ? x : x && x.slika))].filter(Boolean);
  const notes = [["Gornje note", p.gornje_note], ["Srednje note", p.srednje_note], ["Bazne note", p.bazne_note]].filter(([, v]) => v);
  document.title = `${p.naziv} (${p.brend}) | Damask Parfumerie`;
  app.innerHTML = `<div class="wrap">
    <a class="back" href="#/">← Svi parfemi</a>
    <div class="product">
      <div><div class="photo"><img id="main-img" src="${esc(slike[0])}" alt="${esc(p.naziv)}"></div>
        ${slike.length > 1 ? `<div class="thumbs">${slike.map((src, i) => `<button data-src="${esc(src)}" class="${i ? "" : "on"}" aria-label="Slika ${i + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
      <div>
        <div class="meta"><a href="#/kuca/${slugify(p.brend || "")}" title="Svi parfemi kuće ${esc(p.brend)}">${esc(p.brend)}</a> · ${esc(p.vrsta || "")} · ${KATEGORIJE[p.kategorija] || ""}</div>
        <h1>${esc(p.naziv)}</h1>
        ${p.opis ? `<p class="desc">${esc(p.opis)}</p>` : ""}
        ${notes.length ? `<div class="notes">${notes.map(([k, v]) => `<div><b>${k}:</b> ${esc(v)}</div>`).join("")}</div>` : ""}
        ${nema ? `<p class="err">Ovaj parfem trenutno nije na stanju. Pišite nam pa ćemo vam javiti kad stigne.</p>` : `
        <div class="options">
          ${ops.map((o, i) => `<label class="opt"><span class="t"><input type="radio" name="opt" value="${o.id}" ${i === 0 ? "checked" : ""}>${o.naziv}<small>${o.opis}</small></span>
            <span class="p">${o.stara && o.stara > o.cijena ? `<s class="muted">${km(o.stara)}</s> ` : ""}${km(o.cijena)}</span></label>`).join("")}
        </div>
        <div class="buy">
          <div class="qty"><button data-d="-1" aria-label="Manje">−</button><input id="kol" value="1" inputmode="numeric" aria-label="Količina"><button data-d="1" aria-label="Više">+</button></div>
          <button class="btn" id="add">Dodaj u korpu</button>
        </div>`}
        <div class="msgbtns">Radije porukom?
          <a href="${waLink(`Pozdrav, zanima me parfem ${p.naziv} (${p.brend}).`)}" target="_blank" rel="noopener">WhatsApp</a> ·
          <a href="${viberLink()}">Viber</a>
        </div>
      </div>
    </div></div>`;
  app.querySelectorAll(".thumbs button").forEach((b) => b.onclick = () => {
    app.querySelector("#main-img").src = b.dataset.src;
    app.querySelectorAll(".thumbs button").forEach((x) => x.classList.toggle("on", x === b));
  });
  if (nema) return;
  const kol = app.querySelector("#kol");
  app.querySelectorAll(".qty button").forEach((b) => b.onclick = () => { kol.value = Math.max(1, (parseInt(kol.value) || 1) + +b.dataset.d); });
  app.querySelector("#add").onclick = () => {
    const opt = app.querySelector("input[name=opt]:checked").value;
    korpa.add(p.slug, opt, Math.max(1, parseInt(kol.value) || 1));
    toast(`Dodano u korpu <a href="#/korpa">Pogledaj korpu →</a>`);
  };
}

function viewKorpa() {
  const items = korpa.detalji();
  const proizvodi = items.reduce((s, i) => s + i.ukupno, 0);
  const total = proizvodi + postarina();
  if (!items.length) {
    app.innerHTML = `<div class="page"><h1>Korpa</h1><p class="muted">Vaša korpa je prazna.</p><a class="btn" href="#/">Pogledaj parfeme</a></div>`;
    return;
  }
  app.innerHTML = `<div class="page"><h1>Korpa</h1><div class="cart-grid">
    <div>
      ${items.map((i, idx) => `<div class="line">
        <img src="${esc(i.p.slika)}" alt="">
        <div><div class="n">${esc(i.p.naziv)}</div><div class="v">${esc(i.p.brend)} · ${i.o.naziv} · ${km(i.o.cijena)}</div>
          <div class="qty" style="margin-top:6px;width:max-content"><button data-i="${idx}" data-d="-1">−</button><input value="${i.kol}" readonly><button data-i="${idx}" data-d="1">+</button></div></div>
        <div class="r"><div>${km(i.ukupno)}</div><button class="rm" data-rm="${idx}">Ukloni</button></div>
      </div>`).join("")}
      <div class="sum"><span>Proizvodi</span><span>${km(proizvodi)}</span></div>
      <div class="sum"><span>Poštarina</span><span>${km(postarina())}</span></div>
      <div class="total"><span>Ukupno za plaćanje</span><span>${km(total)}</span></div>
      <p class="small">${esc(POSTAVKE.dostava || "")}</p>
    </div>
    <div class="box">
      <h2>Podaci za dostavu</h2>
      <p class="small">Pošaljite narudžbu, a mi vas kontaktiramo da je potvrdimo. Plaćate pouzećem.</p>
      <form class="form" id="order">
        <label>Ime i prezime*<input name="ime" required autocomplete="name"></label>
        <label>Broj telefona*<input name="telefon" required type="tel" autocomplete="tel" placeholder="06x xxx xxx"></label>
        <label>Email (nije obavezno)<input name="email" type="email" autocomplete="email"></label>
        <label>Adresa*<input name="adresa" required autocomplete="street-address"></label>
        <div class="two">
          <label>Grad*<input name="grad" required autocomplete="address-level2"></label>
          <label>Poštanski broj<input name="postanski" autocomplete="postal-code"></label>
        </div>
        <label>Napomena<textarea name="napomena" rows="3"></textarea></label>
        <input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off">
        <button class="btn gold" type="submit">Pošalji narudžbu · ${km(total)}</button>
        <p class="err" id="order-err" hidden></p>
      </form>
    </div>
  </div></div>`;
  const all = korpa.get();
  const key = (i) => all.findIndex((x) => x.slug === items[i].slug && x.opcija === items[i].opcija);
  app.querySelectorAll(".qty button").forEach((b) => b.onclick = () => {
    const k = key(+b.dataset.i); all[k].kol = Math.max(1, all[k].kol + +b.dataset.d); korpa.set(all); viewKorpa();
  });
  app.querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => { all.splice(key(+b.dataset.rm), 1); korpa.set(all); viewKorpa(); });
  app.querySelector("#order").onsubmit = (e) => posaljiNarudzbu(e, items, total);
}

async function posaljiNarudzbu(e, items, total) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
  const err = form.querySelector("#order-err");
  const d = Object.fromEntries(new FormData(form));
  if (d._honey) return;
  const broj = "D" + Date.now().toString().slice(-6);
  const stavke = items.map((i) => `${i.kol} × ${i.p.naziv} (${i.p.brend}), ${i.o.naziv}: ${km(i.ukupno)}`).join("\n");
  btn.disabled = true; btn.textContent = "Šaljem…"; err.hidden = true;
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${POSTAVKE.formsubmit_kljuc || POSTAVKE.email}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: `Nova narudžba ${broj}: ${d.ime}, ${km(total)}`,
        _template: "table",
        ...(d.email ? { _replyto: d.email } : {}),
        "Broj narudžbe": broj,
        "Ime i prezime": d.ime,
        Telefon: d.telefon,
        Email: d.email || "-",
        Adresa: d.adresa,
        Grad: `${d.postanski ? d.postanski + " " : ""}${d.grad}`,
        Napomena: d.napomena || "-",
        Proizvodi: stavke,
        "Proizvodi ukupno": km(total - postarina()),
        "Poštarina": km(postarina()),
        "UKUPNO ZA NAPLATU": km(total),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || String(json.success) !== "true") throw new Error(json.message || res.status);
    korpa.set([]);
    app.innerHTML = `<div class="page done"><div class="tick">✓</div><h1>Hvala, ${esc(d.ime.split(" ")[0])}!</h1>
      <p>Vaša narudžba <b>${broj}</b> je primljena. Uskoro vas zovemo ili pišemo na <b>${esc(d.telefon)}</b> da je potvrdimo.</p>
      <a class="btn ghost" href="#/">Nazad na parfeme</a></div>`;
  } catch (ex) {
    console.error("Narudžba nije poslana:", ex);
    btn.disabled = false; btn.textContent = "Pokušaj ponovo";
    const txt = `Narudžba ${broj}\n${stavke}\nPoštarina: ${km(postarina())}\nUkupno: ${km(total)}\n\n${d.ime}, ${d.telefon}\n${d.adresa}, ${d.postanski || ""} ${d.grad}\n${d.napomena || ""}`;
    const poruka = String(ex.message || ex);
    let razlog = "Narudžba se nije poslala.";
    if (/activat/i.test(poruka)) {
      razlog = `Forma za narudžbe još nije aktivirana. Na ${esc(POSTAVKE.email)} je stigao mejl od FormSubmit-a (provjerite i Spam/Promocije). Kliknite "Activate Form" pa pošaljite narudžbu ponovo.`;
    } else if (location.protocol === "file:") {
      razlog = "Sajt je otvoren direktno iz fajla. Pokrenite ga preko pokreni.bat pa pokušajte ponovo.";
    } else if (/fetch|network/i.test(poruka)) {
      razlog = "Nema veze sa servisom za narudžbe (provjerite internet).";
    } else {
      razlog += ` (${esc(poruka)})`;
    }
    err.innerHTML = `${razlog} Narudžbu možete poslati i <a href="${waLink(txt)}" target="_blank" rel="noopener">preko WhatsAppa</a>.`;
    err.hidden = false;
  }
}

function viewKako() {
  app.innerHTML = `<div class="page text"><h1>Kako naručiti</h1>
    <ol class="steps">
      <li><b>Izaberite parfem</b> i odaberite flakon ili dekant od 5 ml ili 10 ml.</li>
      <li><b>Dodajte u korpu</b> i upišite podatke za dostavu.</li>
      <li><b>Mi vas kontaktiramo</b> telefonom ili porukom da potvrdimo narudžbu.</li>
      <li><b>Platite pouzećem</b> kada vam kurir donese paket.</li>
    </ol>
    <h2>Šta su dekanti?</h2>
    <p>Dekant je manja količina parfema (5 ml ili 10 ml) pretočena iz originalnog flakona u praktičnu bočicu sa sprejom. Savršen je da miris isprobate na koži nekoliko dana ili da ga nosite u torbi.</p>
    <h2>Dostava i plaćanje</h2>
    <p>${esc(POSTAVKE.dostava || "")}</p>
    <h2>Narudžba porukom</h2>
    <p>Možete nam pisati i direktno na <a href="${waLink()}" target="_blank" rel="noopener">WhatsApp</a> ili <a href="${viberLink()}">Viber</a>: <b>${esc(POSTAVKE.telefon)}</b>.</p>
  </div>`;
}

function viewONama() {
  app.innerHTML = `<div class="page text"><h1>O nama</h1><p>${esc(POSTAVKE.o_nama || "")}</p>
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

// ---------- Router ----------
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  document.title = "Damask Parfumerie | Orijentalni parfemi i dekanti";
  document.querySelector(".toast")?.classList.remove("show");
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#/" + h.split("/")[0]));
  if (h.startsWith("parfem/")) viewParfem(h.slice(7));
  else if (h === "korpa") viewKorpa();
  else if (h === "kako-naruciti") viewKako();
  else if (h === "o-nama") viewONama();
  else if (h.startsWith("kuca/")) {
    filter.kuca = h.slice(5); viewKatalog();
    document.querySelector(".filters").scrollIntoView();
    return;
  } else { filter.kuca = ""; viewKatalog(); }
  window.scrollTo(0, 0);
}

(async function init() {
  try {
    const [p, s] = await Promise.all([
      fetch("/data/parfemi.json", { cache: "no-cache" }).then((r) => r.json()),
      fetch("/data/postavke.json", { cache: "no-cache" }).then((r) => r.json()),
    ]);
    POSTAVKE = s;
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
  updateCount();
  window.addEventListener("hashchange", route);
  route();
})();
