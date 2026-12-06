'use strict';
/* ============================================================
   IMBISS-IMPERIUM – Vermächtnis (Prestige), Erfolge,
   Bewertungen, Personalabteilung, Sound
   ============================================================ */

/* ---------- Vermächtnis (bleibt über Neustarts erhalten) ---------- */
const LEGACY_KEY = 'imbiss-imperium-legacy';
let LEGACY = { stars: 0, eras: 0, best: 0, perks: {}, history: [] };
try { Object.assign(LEGACY, JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}')); } catch (e) { }
function saveLegacy() { try { localStorage.setItem(LEGACY_KEY, JSON.stringify(LEGACY)); } catch (e) { } }
function perk(k) { return (LEGACY.perks && LEGACY.perks[k]) || 0; }

const PERKS = {
  startkapital: { n: 'Startkapital', i: '💰', max: 5, d: l => '+' + fmtMoney(l * 25000) + ' Startgeld' },
  forschung:    { n: 'Forschergeist', i: '🔬', max: 5, d: l => '+' + l * 20 + ' % Forschungstempo' },
  bekanntheit:  { n: 'Legendärer Name', i: '📣', max: 5, d: l => '+' + l * 5 + ' % Start-Bekanntheit, Bekanntheit sinkt langsamer' },
  personal:     { n: 'Guter Ruf als Arbeitgeber', i: '👥', max: 5, d: l => 'Bewerber +' + l * 4 + ' Können' },
  einkauf:      { n: 'Einkaufsnetzwerk', i: '🚛', max: 5, d: l => '−' + l * 3 + ' % Zutatenkosten' },
  charme:       { n: 'Gastgeber-Gen', i: '😊', max: 5, d: l => 'Neue Filialen starten mit +' + l * 3 + ' Ruf' },
  rezepte:      { n: 'Geheimrezepte', i: '📜', max: 1, d: () => '„Hausgemachte Soßen“ von Anfang an erforscht' },
};
const perkCost = (k) => perk(k) + 1;
function legacyStars(v) { return v < 5e6 ? 0 : Math.floor(2 * Math.sqrt(v / 1e6)); }
function applyLegacy() {
  S.cash += perk('startkapital') * 25000;
  for (const c in S.aw.p) S.aw.p[c] += perk('bekanntheit') * 5;
  if (perk('rezepte')) S.research.done.hausgemacht = 1;
  S.era = LEGACY.eras + 1;
  migrate();
}
function prestige() {
  const v = companyValue(), n = legacyStars(v); if (!n) return false;
  LEGACY.stars += n; LEGACY.eras++; LEGACY.best = Math.max(LEGACY.best, v);
  LEGACY.history.unshift({ name: S.company.name, logo: S.company.logo, value: Math.round(v), days: S.day, stars: n }); LEGACY.history = LEGACY.history.slice(0, 10);
  saveLegacy();
  const opt = { name: S.company.name, logo: S.company.logo, color: S.company.color, diff: S.diff };
  newGame(opt); S.speed = 0; save();
  return n;
}

/* ---------- Spielstand-Migration ---------- */
function migrate() {
  S.ach = S.ach || {};
  S.stats = Object.assign({ totalCust: 0, maxDeliv: 0, maxDebt: 0, compBankrupt: 0, awards: 0 }, S.stats);
  if (S.sound === undefined) S.sound = true;
  for (const st of S.stores) { if (!st.reviews) st.reviews = []; if (st.auto === undefined) st.auto = false; }
}

/* ---------- Neue Forschung: Personalabteilung ---------- */
RESEARCH.hr = { n: 'Personalabteilung', i: '🗂️', cost: 40000, days: 14, d: 'Filialen können automatisch Personal nachbesetzen, wenn Gäste abgewiesen werden oder jemand kündigt.' };
RES_KEYS.push('hr');

/* ---------- Erfolge ---------- */
const ACH = [
  { id: 'kunden1k', i: '👥', n: 'Stammkundschaft', d: '1.000 Gäste insgesamt', chk: s => s.stats.totalCust >= 1000 },
  { id: 'kunden100k', i: '🏟️', n: 'Volksküche', d: '100.000 Gäste insgesamt', chk: s => s.stats.totalCust >= 1e5 },
  { id: 'kunden1m', i: '🌍', n: 'Eine Million Mäuler', d: '1 Mio Gäste insgesamt', chk: s => s.stats.totalCust >= 1e6 },
  { id: 'kasse100k', i: '💶', n: 'Sechsstellig', d: '100.000 € auf dem Konto', chk: s => s.cash >= 1e5 },
  { id: 'kasse1m', i: '💰', n: 'Millionär', d: '1 Mio € auf dem Konto', chk: s => s.cash >= 1e6 },
  { id: 'rezepte5', i: '📖', n: 'Rezeptbuch', d: '5 eigene Gerichte erfunden', chk: s => s.stats.created >= 5 },
  { id: 'geschmack70', i: '😋', n: 'Sterneküche', d: 'Ein Gericht mit Geschmack 70+', chk: s => Object.keys(s.cities).some(c => getPS(c).some(p => p.taste >= 70)) },
  { id: 'truck', i: '🚚', n: 'Auf Achse', d: 'Einen Foodtruck besitzen', chk: s => ownStores(s).some(x => x.fmt === 'truck') },
  { id: 'xl', i: '🏛️', n: 'Flaggschiff', d: 'Ein Großrestaurant eröffnen', chk: s => ownStores(s).some(x => x.fmt === 'restaurant') },
  { id: 'drive', i: '🚗', n: 'Durchfahrt bitte', d: 'Ein Drive-in eröffnen', chk: s => ownStores(s).some(x => x.fmt === 'drivein') },
  { id: 'team25', i: '👨‍🍳', n: 'Mittelstand', d: '25 Leute im Team', chk: s => s.staff.length >= 25 },
  { id: 'team100', i: '🏢', n: 'Großarbeitgeber', d: '100 Leute im Team', chk: s => s.staff.length >= 100 },
  { id: 'liefer', i: '🛵', n: 'Lieferkönig', d: '300 Lieferungen an einem Tag', chk: s => s.stats.maxDeliv >= 300 },
  { id: 'monopol', i: '🥇', n: 'Platzhirsch', d: '60 % Marktanteil in einer Stadt (mind. 500 Gäste)', chk: s => CITY_KEYS.some(c => { let me = 0, all = 0; for (const st of s.stores) if (LOCS[st.loc].city === c && st.t) { all += st.t.cust || 0; if (st.owner === 'p') me += st.t.cust || 0; } return me >= 500 && me / all >= 0.6; }) },
  { id: 'pleitegeier', i: '🦅', n: 'Pleitegeier', d: 'Ein Konkurrent geht pleite', chk: s => s.stats.compBankrupt >= 1 },
  { id: 'fritte', i: '🏆', n: 'Goldene Fritte', d: 'Den Branchenpreis gewinnen', chk: s => s.stats.awards >= 1 },
  { id: 'schuldenfrei', i: '🕊️', n: 'Schuldenfrei', d: 'Nach 100.000 € Schulden alles zurückzahlen', chk: s => s.stats.maxDebt >= 1e5 && s.debt < 1 },
  { id: 'forscher', i: '🧠', n: 'Alles erforscht', d: 'Jede Forschung abgeschlossen', chk: s => RES_KEYS.every(k => s.research.done[k] !== undefined) },
  { id: 'franchise10', i: '🤝', n: 'Systemgastronomie', d: '10 Franchise-Läden', chk: s => s.stores.filter(x => x.franchise).length >= 10 },
  { id: 'regal', i: '🛒', n: 'Im Regal', d: 'Alle 4 Supermarkt-Produkte', chk: s => Object.keys(RETAIL).every(k => s.retail[k]) },
  { id: 'jahr1', i: '🎂', n: 'Erster Geburtstag', d: '1 Jahr durchgehalten', chk: s => s.day >= 365 },
  { id: 'jahr5', i: '🎉', n: 'Traditionsbetrieb', d: '5 Jahre durchgehalten', chk: s => s.day >= 365 * 5 },
  { id: 'sterne5', i: '⭐', n: 'Fünf Sterne', d: 'Eine Filiale mit Ruf 90+', chk: s => ownStores(s).some(x => x.rep >= 90) },
  { id: 'schluck', i: '🦈', n: 'Haifisch', d: '3 Konkurrenten übernommen', chk: s => s.stats.takeovers >= 3 },
];
function checkAch() {
  for (const a of ACH) if (!S.ach[a.id] && a.chk(S)) { S.ach[a.id] = S.day; S.cash += 2000; msg(a.i, 'Erfolg: ' + a.n, a.d + ' · +2.000 €', { ach: true }); }
}

/* ---------- Bewertungen ---------- */
const REVIEW_NAMES = ['Kalle', 'Sabine', 'FoodFan92', 'Oma Gerda', 'Tim', 'Jasmin', 'Herr Becker', 'Lena', 'Mo', 'BurgerBoss', 'Studentin Pia', 'Taxifahrer Ali', 'Uwe aus Dortmund', 'Mampfmaus', 'Dr. Frank'];
function makeReview(st) {
  const t = st.t; if (!t || !t.cust) return null; const sat = t.sat; let stars = clamp(Math.round(sat / 20 + rnd(-0.8, 0.8)), 1, 5); const pool = [];
  if (t.lostR > 0.1) pool.push('Ewig angestanden, irgendwann bin ich gegangen.', 'Viel zu voll, die brauchen mehr Personal!');
  if (st.hyg < 45) pool.push('Die Theke war klebrig. Igitt.', 'Hygiene? Fehlanzeige.');
  if (st.hyg > 80) pool.push('Blitzsauber, sogar die Toilette!');
  const ps = getPS(LOCS[st.loc].city).filter(p => p.kind === 'main' && canServeCat(st, p.cat));
  const best = ps.length ? pick(ps) : null;
  if (best) {
    const nm = (S.products.find(p => p.id === best.id) || {}).name || 'Essen';
    if (best.taste >= 60) pool.push(`Die ${nm} sind der Wahnsinn! 🤤`, `Bestes ${nm} der Stadt, ehrlich.`);
    else if (best.taste < 35) pool.push(`${nm} schmeckt nach nichts.`, `Naja, ${nm} war eher Pappe.`);
    else pool.push(`${nm} war okay, nichts Besonderes.`, `Solide ${nm}, kann man essen.`);
    if (best.taste >= 45 && best.taste < 60) pool.push(`${nm} hat geschmeckt!`);
    if (best.price / best.ref > 1.35) pool.push('Lecker, aber echt teuer.', 'Für den Preis erwarte ich mehr.');
    if (best.price / best.ref < 0.85) pool.push('Super Preise! Komme wieder.', 'Günstiger geht’s nicht.');
  }
  if (staffOf(st).some(x => x.traits.includes('freundlich'))) pool.push('Total nettes Personal 😊');
  if (staffOf(st).some(x => x.traits.includes('muerrisch'))) pool.push('Der Typ an der Kasse war echt unfreundlich.');
  if (storeAmb(st) > 45) pool.push('Richtig gemütlich eingerichtet.');
  if (st.fmt === 'truck') pool.push('Cooler Truck, hoffentlich steht der morgen wieder hier!');
  if (!pool.length) pool.push(stars >= 4 ? 'Top, gerne wieder!' : stars <= 2 ? 'Nie wieder.' : 'Ganz okay.');
  const recent = (st.reviews || []).slice(0, 4).map(r => r.t); const fresh = pool.filter(t => !recent.includes(t));
  if (!fresh.length) return null;
  return { d: S.day, n: pick(REVIEW_NAMES), s: stars, t: pick(fresh) };
}

/* ---------- Personalabteilung ---------- */
function autoStaff() {
  let hired = 0;
  for (const st of ownStores()) {
    if (!st.auto) continue; const sf = staffOf(st); const F = FORMATS[st.fmt];
    if (sf.length >= F.maxStaff) continue;
    const c = storeCapacity(st, true);
    let role = null;
    if (c.kitchen <= 0) role = 'koch'; else if (c.counter <= 0) role = 'verkauf';
    else if (st.t && st.t.lostR > 0.1) role = c.kitchen < c.counter ? 'koch' : 'verkauf';
    else if (st.eq.lieferung > 0 && !sf.some(x => x.role === 'fahrer')) role = 'fahrer';
    if (!role || S.cash < 5000) continue;
    const list = (S.cand[role] || []).filter(x => !x.traits.includes('langfinger') || chance(0.5));
    const best = list.sort((a, b) => (b.skill / b.wage) - (a.skill / a.wage))[0]; if (!best) continue;
    S.cash -= 500; hire(best.id, role, st.id); hired++;
  }
  if (hired) msg('🗂️', 'Personalabteilung', hired + ' neue Leute automatisch eingestellt (je 500 € Vermittlung).');
}

/* ---------- Täglich ---------- */
function extrasDaily(day, ctx) {
  migrate();
  for (const st of ownStores()) if (st.t && st.t.cust > 0 && chance(0.3)) { const r = makeReview(st); if (r) { st.reviews.unshift(r); st.reviews.length = Math.min(st.reviews.length, 6); } }
  if (S.research.done.hr && S.day % 3 === 0) autoStaff();
  checkAch();
}

/* ---------- Sound ---------- */
let AC = null;
function sfx(kind) {
  if (!S || !S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const notes = { win: [523, 659, 784, 1047], coin: [988, 1319], bad: [330, 247], click: [660] }[kind] || [660];
    notes.forEach((f, i) => {
      const o = AC.createOscillator(), g = AC.createGain(); o.type = kind === 'bad' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      const t0 = AC.currentTime + i * 0.09; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + 0.25);
    });
  } catch (e) { }
}
// Sound an Nachrichten koppeln
const _onMsg = onMsg;
onMsg = function (m) { _onMsg(m); if (m.mission || m.ach) sfx('win'); else if (/pleite|Insolvenz|durchgefallen|gekündigt|Streik/.test(m.t)) sfx('bad'); };

/* ---------- UI: Vermächtnis ---------- */
function fLegacy() {
  const v = companyValue(), n = legacyStars(v);
  let h = `<h2>👑 Vermächtnis</h2><p class="sub">Verkaufe dein Imperium und starte neu – mit Ruhm-Sternen für dauerhafte Boni. Ab 5 Mio € Firmenwert.</p>`;
  h += `<div class="kpis"><div class="kpi"><small>Ruhm-Sterne</small><b class="mus">⭐ ${LEGACY.stars}</b></div><div class="kpi"><small>Ära</small><b>${S.era || LEGACY.eras + 1}</b></div><div class="kpi"><small>Rekord</small><b>${fmtMoney(LEGACY.best)}</b></div></div>`;
  h += `<div class="card ${n ? 'hl' : ''}"><div class="ttl">🔄 Firma verkaufen & neu starten</div><p class="note">Firmenwert jetzt: <b>${fmtMoney(v)}</b> → du bekämst <b class="mus">⭐ ${n}</b> Ruhm-Sterne.${n ? '' : ' (Noch zu klein – mind. 5 Mio €.)'} Mehr Wert = mehr Sterne (25 Mio → 10, 100 Mio → 20).</p><button class="btn full ${n ? '' : 'dis'}" data-a="prestige">Verkaufen & neue Ära starten</button></div>`;
  h += `<h3>Dauerhafte Boni</h3>`;
  for (const k in PERKS) {
    const P = PERKS[k], l = perk(k), c = perkCost(k);
    h += `<div class="card"><div class="row"><div class="ico">${P.i}</div><div class="grow"><div class="ttl">${P.n} <span class="mut" style="font-size:12px">${'●'.repeat(l)}${'○'.repeat(P.max - l)}</span></div><div class="st" style="white-space:normal">${l ? 'Jetzt: ' + P.d(l) : P.d(1)}</div></div>${l >= P.max ? '<span class="tag g">Max</span>' : `<button class="btn sm ${LEGACY.stars < c ? 'dis' : ''}" data-a="buyPerk" data-k="${k}">⭐ ${c}</button>`}</div></div>`;
  }
  h += `<p class="note">Startkapital, Bekanntheit und Geheimrezepte wirken ab der nächsten Ära, alles andere sofort.</p>`;
  if (LEGACY.history.length) { h += `<h3>Frühere Imperien</h3>`; for (const e of LEGACY.history) h += `<div class="li"><div class="ico">${e.logo}</div><div style="flex:1"><div class="ttl">${esc(e.name)}</div><div class="st">${fmtMoney(e.value)} · ${e.days} Tage · ⭐ ${e.stars}</div></div></div>`; }
  return h;
}
function nAch() {
  const n = ACH.filter(a => S.ach[a.id] !== undefined).length;
  let h = `<h2>🏅 Erfolge <span class="r mut" style="font-size:14px">${n} / ${ACH.length}</span></h2><p class="sub">Jeder Erfolg bringt 2.000 €.</p>`;
  for (const a of ACH) { const d = S.ach[a.id] !== undefined; h += `<div class="li" style="${d ? '' : 'opacity:.45'}"><div class="ico">${d ? a.i : '🔒'}</div><div style="flex:1;min-width:0"><div class="ttl">${a.n}</div><div class="st" style="white-space:normal">${a.d}${d ? ' · ' + dateStr(S.ach[a.id], true) : ''}</div></div>${d ? '<span class="tag g">✓</span>' : ''}</div>`; }
  return h;
}
function reviewsHTML(st) {
  let h = `<h3>⭐ Bewertungen</h3>`;
  if (!st.reviews || !st.reviews.length) return h + `<p class="note">Noch keine Bewertungen.</p>`;
  for (const r of st.reviews) h += `<div class="li"><div class="ico" style="font-size:14px;font-weight:800;color:${r.s >= 4 ? 'var(--grn)' : r.s <= 2 ? 'var(--ket)' : 'var(--mus)'}">${r.s}★</div><div style="flex:1;min-width:0"><div class="ttl" style="white-space:normal;font-weight:600;font-size:13.5px">„${esc(r.t)}“</div><div class="st">${esc(r.n)} · ${dateStr(r.d, true)}</div></div></div>`;
  return h;
}
function autoHTML(st) {
  if (S.research.done.hr === undefined) return '';
  return `<div class="card" style="margin-top:10px"><div class="row"><div class="ico">🗂️</div><div class="grow"><div class="ttl">Automatisch nachbesetzen</div><div class="st" style="white-space:normal">Personalabteilung stellt bei Engpass oder Kündigung selbst ein (500 € je Vermittlung).</div></div><button class="btn sm ${st.auto ? 'grn' : 'sec'}" data-a="autoHR" data-id="${st.id}">${st.auto ? 'An' : 'Aus'}</button></div></div>`;
}

// UI einhängen
const _fSettings = fSettings;
fSettings = function () {
  return _fSettings().replace('<div class="card"><div class="ttl">💾 Spielstand', `<div class="card"><div class="row"><div class="ico">🔊</div><div class="grow"><div class="ttl">Sound</div><div class="st">Töne bei Zielen, Erfolgen & Pannen</div></div><button class="btn sm ${S.sound ? 'grn' : 'sec'}" data-a="sound">${S.sound ? 'An' : 'Aus'}</button></div></div><div class="card"><div class="ttl">💾 Spielstand`);
};
const _sStore = sStore;
sStore = function (id) {
  const h = _sStore(id); const st = storeById(id); if (!st || h === undefined) return h;
  return h.replace('<h3>Ausstattung</h3>', autoHTML(st) + '<h3>Ausstattung</h3>').replace('<div class="sep"></div><button class="btn red full" data-a="sell"', reviewsHTML(st) + '<div class="sep"></div><button class="btn red full" data-a="sell"');
};

Object.assign(A, {
  prestige() {
    const n = legacyStars(companyValue());
    confirmBox('👑', 'Neue Ära starten?', `Du verkaufst ${esc(S.company.name)} und bekommst <b>⭐ ${n} Ruhm-Sterne</b>. Dein Spielstand beginnt von vorn – die Boni bleiben für immer.`, 'Verkaufen!', () => {
      const got = prestige(); if (!got) return; startGame(); UI.tab = 'firm'; UI.firm = 'legacy'; $('#toasts').innerHTML = ''; render(); sfx('win');
      modal(`<div class="mi">👑</div><h2>Ära ${S.era}</h2><p>Du hast <b>⭐ ${got}</b> Ruhm-Sterne bekommen. Kauf dir unter Firma → Vermächtnis dauerhafte Boni – und dann auf ein Neues!</p><button class="btn full" data-a="closeModal">Weiter</button>`);
    });
  },
  buyPerk(d) { const c = perkCost(d.k); if (LEGACY.stars < c || perk(d.k) >= PERKS[d.k].max) return; LEGACY.stars -= c; LEGACY.perks[d.k] = perk(d.k) + 1; saveLegacy(); recalcProducts(); sfx('coin'); toast(PERKS[d.k].i, PERKS[d.k].n + ' verbessert!', PERKS[d.k].d(perk(d.k)), 'good'); render(); },
  autoHR(d) { const st = storeById(+d.id); st.auto = !st.auto; renderSheet(true); },
  sound() { S.sound = !S.sound; if (S.sound) sfx('coin'); render(); },
});
