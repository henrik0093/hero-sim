'use strict';
/* ============================================================
   IMBISS-IMPERIUM – Oberfläche
   ============================================================ */

const UI = { tab: 'map', city: 'neustadt', firm: 'marketing', nums: 'overview', sheet: null, live: false, overlay: 'none', hireRole: 'koch', hireStore: null, edit: null, pins: {}, menuCity: null };
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = v => Math.round(v) + ' %';
const signMoney = v => (v >= 0 ? '+' : '') + fmtMoney(v);
const stars = r => { const n = Math.round(r / 10) / 2; let s = ''; for (let i = 1; i <= 5; i++) s += n >= i ? '★' : n >= i - 0.5 ? '⯪' : '☆'; return `<span class="stars">${s}</span>`; };
const moodE = m => m >= 75 ? '😄' : m >= 55 ? '🙂' : m >= 35 ? '😐' : m >= 20 ? '😠' : '🤬';
const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
const lbar = (label, v, txt, cls) => `<div class="lbar"><span>${label}</span>${bar(v, cls)}<span>${txt != null ? txt : Math.round(v)}</span></div>`;
const cityName = c => CITIES[c].n;

/* ---------- Haupt-Render ---------- */
function render() {
  if (!S) return;
  renderTop();
  renderView();
  if (UI.sheet && UI.live) renderSheet(true);
}
function renderTop() {
  $('#brand').innerHTML = `<span class="logo" style="background:${S.company.color}">${S.company.logo}</span>${esc(S.company.name)}`;
  const c = $('#cash'); c.textContent = fmtMoney(S.cash); c.classList.toggle('neg', S.cash < 0);
  const y = S.yday; $('#cashSub').innerHTML = y ? `Gestern <b class="${y.profit >= 0 ? 'grn' : 'red'}">${signMoney(y.profit)}</b> · ${fmtNum(y.cust)} Gäste` : 'Noch kein Tag vorbei';
  const w = S.wx[0]; $('#wxIcon').textContent = WEATHER[w.w].i;
  const di = dateInfo(S.day); $('#dateTxt').textContent = `${WDAYS[di.wd]}, ${di.dom}. ${MONTHS[di.month]}`;
  $('#wxTxt').textContent = 'Jahr ' + di.year + ' · ' + w.temp + ' °C';
  const n = S.msgs.filter(m => !m.read).length + S.pending.length; $('#bellN').textContent = n ? (n > 99 ? '99+' : n) : '';
  document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.v === S.speed));
  const m = MISSIONS[S.mission];
  $('#mission').innerHTML = m ? `<div>🎯 <b>${esc(m.n)}</b></div><small>${m.hint ? esc(m.hint) + ' · ' : ''}${m.r ? 'Belohnung ' + fmtMoney(m.r) : ''}</small>` : `<div>👑 <b>Alle Ziele erreicht!</b></div><small>Du bist ein Imbiss-Imperator.</small>`;
  document.querySelectorAll('#nav button').forEach(b => {
    b.classList.toggle('on', b.dataset.t === UI.tab);
    const dot = b.querySelector('i'); const warn = navWarn(b.dataset.t);
    if (warn && !dot) b.insertAdjacentHTML('beforeend', '<i></i>'); if (!warn && dot) dot.remove();
  });
}
function navWarn(t) {
  if (t === 'stores') return ownStores().some(st => storeWarnings(st).some(w => w.r));
  if (t === 'firm') return !S.research.cur && RES_KEYS.some(k => canResearch(k)) && S.day > 3 && S.stats.days > 10;
  return false;
}
function renderView() {
  const v = $('#view'); const top = v.scrollTop;
  const fn = { map: vMap, stores: vStores, menu: vMenu, team: vTeam, firm: vFirm, nums: vNums }[UI.tab];
  v.innerHTML = fn();
  v.scrollTop = top;
}

/* ============================================================
   KARTE
   ============================================================ */
function vMap() {
  if (!S.cities[UI.city]) UI.city = 'neustadt';
  let h = `<div class="chips scroll" style="margin-bottom:10px">`;
  for (const c of CITY_KEYS) {
    if (S.cities[c]) h += `<button class="chip ${UI.city === c ? 'on' : ''}" data-a="city" data-c="${c}">${cityName(c)}</button>`;
    else h += `<button class="chip lock" data-a="cityInfo" data-c="${c}">🔒 ${cityName(c)}</button>`;
  }
  h += `</div>`;
  h += `<div class="mapwrap" id="mapwrap">${mapSVG(UI.city)}</div>`;
  // Legende
  const owners = [...new Set(S.stores.filter(s => LOCS[s.loc].city === UI.city).map(s => s.owner))];
  h += `<div class="legend"><span><i style="background:${S.company.color}"></i>${esc(S.company.name)}</span>`;
  for (const o of owners) if (o !== 'p') h += `<span><i style="background:${COMPETITORS[o].col}"></i>${COMPETITORS[o].n}</span>`;
  h += `<span style="margin-left:auto"><button class="chip ${UI.overlay === 'traffic' ? 'on' : ''}" data-a="overlay" style="padding:4px 9px;font-size:11.5px">👣 Laufkundschaft</button></span></div>`;
  if (!ownStores().length) h += `<div class="hint">👆 <b>Tippe auf einen Stadtteil</b>, um deine erste Imbissbude zu eröffnen. Achte auf Laufkundschaft 👣, Miete und welche Zielgruppen dort unterwegs sind – und wer schon da ist!</div>`;
  const aw = S.aw.p[UI.city] || 0;
  h += `<div class="card"><div class="row"><div class="grow"><div class="ttl">${cityName(UI.city)} <span class="mut" style="font-weight:600">· ${fmtNum(CITIES[UI.city].pop)} Einw.</span></div><div class="st">${esc(CITIES[UI.city].d)}</div></div></div>${lbar('Deine Bekanntheit', aw, pct(aw))}`;
  for (const ck in S.comps) { const cs = S.comps[ck]; if (cs.alive && (cs.aw[UI.city] || 0) > 5) h += lbar(COMPETITORS[ck].i + ' ' + COMPETITORS[ck].n, cs.aw[UI.city], pct(cs.aw[UI.city]), 'b'); }
  h += `</div>`;
  const mine = brandStores().filter(s => LOCS[s.loc].city === UI.city);
  if (mine.length) {
    h += `<h3>Deine Filialen in ${cityName(UI.city)}</h3>`;
    for (const st of mine) h += storeCard(st);
  }
  if (CITY_KEYS.some(c => !S.cities[c])) h += `<button class="btn sec full" data-a="tab" data-t="firm" data-s="expansion">🗺️ Neue Stadt erschließen</button>`;
  return h;
}
function mapLayout(city) {
  // Raster mit 3 Spalten (hochkant fürs Handy). Reihenfolge = ursprüngliche Zellnummer.
  const C = CITIES[city], items = [];
  for (const L of cityLocs(city)) items.push({ cell: L.cell, loc: L.id });
  for (const ci in C.deco) items.push({ cell: +ci, deco: C.deco[ci] });
  items.sort((a, b) => a.cell - b.cell);
  while (items.length % 3) items.push({ cell: 99, deco: 'park' });
  const pos = {}; items.forEach((it, i) => { it.i = i; if (it.loc) pos[it.loc] = i; });
  return { items, pos, rows: items.length / 3 };
}
function mapSVG(city) {
  const C = CITIES[city], cell = 300, gap = 25; UI.pins = {};
  const lay = mapLayout(city); const W = 1000, H = lay.rows * (cell + gap) + gap;
  const pos = i => ({ x: gap + (i % 3) * (cell + gap), y: gap + Math.floor(i / 3) * (cell + gap) });
  UI.mapH = H;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  s += `<rect width="${W}" height="${H}" fill="#30343d"/>`;
  for (let k = 0; k <= lay.rows; k++) { const o = k * (cell + gap) + gap / 2; s += `<line x1="0" y1="${o}" x2="${W}" y2="${o}" stroke="#4a4f5a" stroke-width="3" stroke-dasharray="16 14"/>`; }
  for (let k = 0; k <= 3; k++) { const o = k * (cell + gap) + gap / 2; s += `<line x1="${o}" y1="0" x2="${o}" y2="${H}" stroke="#4a4f5a" stroke-width="3" stroke-dasharray="16 14"/>`; }
  // Deko
  for (const it of lay.items) {
    if (!it.deco) continue; const p = pos(it.i), kind = it.deco, ci = it.cell + '_' + it.i;
    if (kind === 'wasser') { s += `<rect x="${p.x - 8}" y="${p.y - 8}" width="${cell + 16}" height="${cell + 16}" rx="36" fill="#2d6f96"/>`; for (let j = 0; j < 6; j++) s += `<path d="M${p.x + 30} ${p.y + 45 + j * 42} q 25 -14 50 0 t 50 0 t 50 0 t 50 0 t 50 0" stroke="#5fa6cf" stroke-width="5" fill="none" opacity=".6"/>`; }
    else if (kind === 'berg') { s += `<rect x="${p.x}" y="${p.y}" width="${cell}" height="${cell}" rx="26" fill="#4e5560"/><path d="M${p.x + 20} ${p.y + 270} L${p.x + 115} ${p.y + 60} L${p.x + 210} ${p.y + 270}Z" fill="#6b7380"/><path d="M${p.x + 130} ${p.y + 270} L${p.x + 210} ${p.y + 110} L${p.x + 285} ${p.y + 270}Z" fill="#7d8592"/><path d="M${p.x + 92} ${p.y + 112} L${p.x + 115} ${p.y + 60} L${p.x + 138} ${p.y + 112}Z" fill="#e8eef5"/>`; }
    else { const col = kind === 'wald' ? '#2e5a3a' : '#3f7a4c', tr = kind === 'wald' ? '#22472c' : '#2f6a3c'; s += `<rect x="${p.x}" y="${p.y}" width="${cell}" height="${cell}" rx="26" fill="${col}"/>`; for (let j = 0; j < (kind === 'wald' ? 18 : 9); j++) { const tx = p.x + 30 + hash(city + ci + j) * (cell - 60), ty = p.y + 30 + hash(city + ci + j + 'y') * (cell - 60); s += `<circle cx="${tx}" cy="${ty}" r="${kind === 'wald' ? 26 : 20}" fill="${tr}"/>`; } if (kind === 'park') s += `<text x="${p.x + cell / 2}" y="${p.y + cell / 2 + 16}" font-size="46" text-anchor="middle">⛲</text>`; }
  }
  const di = dateInfo(S.day);
  for (const L of cityLocs(city)) {
    const p = pos(lay.pos[L.id]), T = LOCT[L.type];
    s += `<g class="dist" data-a="loc" data-id="${L.id}">`;
    s += `<rect class="base" x="${p.x}" y="${p.y}" width="${cell}" height="${cell}" rx="26" fill="${T.col}"/>`;
    for (let j = 0; j < 7; j++) { const bx = p.x + 18 + hash(L.id + j) * (cell - 90), by = p.y + 90 + hash(L.id + j + 'b') * (cell - 180), bw = 30 + hash(L.id + j + 'w') * 44, bh = 26 + hash(L.id + j + 'h') * 38; s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="rgba(0,0,0,.13)"/>`; }
    if (UI.overlay === 'traffic') { const tm = L.traffic / 9000; s += `<rect x="${p.x}" y="${p.y}" width="${cell}" height="${cell}" rx="20" rx="26" fill="rgba(255,190,60,${clamp(tm * 0.55, 0.05, 0.6)})"/>`; }
    s += `<text x="${p.x + cell / 2}" y="${p.y + 175}" font-size="${UI.overlay === 'traffic' ? 44 : 74}" text-anchor="middle" opacity=".95">${T.i}</text>`;
    if (UI.overlay === 'traffic') s += `<text x="${p.x + cell / 2}" y="${p.y + 222}" font-size="40" font-weight="800" fill="#fff" text-anchor="middle" font-family="Nunito,sans-serif">👣 ${fmtNum(L.traffic)}</text>`;
    s += `<path d="M${p.x} ${p.y + cell - 56} h${cell} v30 a26 26 0 0 1 -26 26 h${-(cell - 52)} a26 26 0 0 1 -26 -26z" fill="rgba(0,0,0,.4)"/>`;
    s += `<text x="${p.x + cell / 2}" y="${p.y + cell - 18}" font-size="${L.name.length > 19 ? 25 : L.name.length > 15 ? 28 : 32}" font-weight="800" fill="#fff" text-anchor="middle" font-family="Nunito,sans-serif">${esc(L.name)}</text>`;
    // Plätze
    const taken = storesAt(L.id).filter(x => !FORMATS[x.fmt].mobile).length;
    for (let j = 0; j < L.slots; j++) s += `<circle cx="${p.x + cell - 22 - j * 24}" cy="${p.y + cell - 76}" r="8" fill="${j < taken ? '#fff' : 'none'}" stroke="#fff" stroke-width="3" opacity=".85"/>`;
    // Pins
    const sts = storesAt(L.id).sort((a, b) => (a.owner === 'p' ? -1 : 0) - (b.owner === 'p' ? -1 : 0));
    sts.forEach((st, j) => {
      const per = sts.length > 4 ? 52 : 68; const px = p.x + 42 + j * per, py = p.y + 44; const mine = st.owner === 'p';
      const col = mine ? S.company.color : COMPETITORS[st.owner].col; const ic = mine ? (FORMATS[st.fmt].mobile ? '🚚' : S.company.logo) : COMPETITORS[st.owner].i;
      if (mine) UI.pins[st.id] = { x: px / W * 100, y: py / H * 100 };
      s += `<circle cx="${px}" cy="${py}" r="${mine ? 33 : 27}" fill="${col}" stroke="${mine ? '#fff' : 'rgba(0,0,0,.45)'}" stroke-width="${mine ? 6 : 3}" ${st.franchise ? 'stroke-dasharray="8 5"' : ''}/>`;
      s += `<text x="${px}" y="${py + (mine ? 12 : 10)}" font-size="${mine ? 34 : 27}" text-anchor="middle">${ic}</text>`;
      if (['restaurant', 'drivein'].includes(st.fmt)) s += `<circle cx="${px + 24}" cy="${py - 24}" r="13" fill="#fff"/><text x="${px + 24}" y="${py - 17}" font-size="15" text-anchor="middle" font-weight="900" fill="#222" font-family="Nunito">${st.fmt === 'drivein' ? 'D' : 'XL'}</text>`;
      else if (st.fmt === 'schnell') s += `<circle cx="${px + 24}" cy="${py - 24}" r="13" fill="#fff"/><text x="${px + 24}" y="${py - 17}" font-size="15" text-anchor="middle" font-weight="900" fill="#222" font-family="Nunito">L</text>`;
    });
    // Ereignis-Badges
    let badge = '';
    for (const e of S.effects) if (e.kind === 'traffic' && e.loc === L.id) badge = e.mul > 1 ? '🎪' : '🚧';
    if (isMatchDay(L.id, S.day) || isMatchDay(L.id, S.day + 1)) badge = '⚽';
    if (badge) s += `<circle cx="${p.x + cell - 34}" cy="${p.y + 36}" r="27" fill="#fff"/><text x="${p.x + cell - 34}" y="${p.y + 47}" font-size="31" text-anchor="middle">${badge}</text>`;
    s += `</g>`;
  }
  s += `</svg>`;
  return s;
}
function floatProfits() {
  if (UI.tab !== 'map') return; const wrap = $('#mapwrap'); if (!wrap) return;
  for (const st of brandStores()) {
    const p = UI.pins[st.id]; if (!p || !st.t) continue;
    const v = st.franchise ? st.t.rev * 0.07 : st.t.profit; if (Math.abs(v) < 1) continue;
    const el = document.createElement('div'); el.className = 'float'; el.style.left = p.x + '%'; el.style.top = p.y + '%';
    el.style.color = v >= 0 ? '#7dffb5' : '#ff8a80'; el.textContent = (v >= 0 ? '+' : '') + fmtMoney(v);
    wrap.appendChild(el); setTimeout(() => el.remove(), 1700);
  }
}

/* ---------- Standort-Sheet ---------- */
function sLoc(id) {
  const L = LOCS[id], T = LOCT[L.type];
  let h = sHead(T.i, esc(L.name), `${T.n} · ${cityName(L.city)}`);
  const free = freeSlots(id);
  const tm = locTrafficMul(id, ctxNow());
  h += `<div class="kpis"><div class="kpi"><small>Laufkundschaft</small><b>👣 ${fmtNum(L.traffic)}</b><i>heute ×${tm.toFixed(2)}</i></div><div class="kpi"><small>Grundmiete</small><b>${fmtMoney(L.rent)}</b><i>pro Tag</i></div><div class="kpi"><small>Freie Plätze</small><b>${free} / ${L.slots}</b></div></div>`;
  const ev = []; for (const e of S.effects) if (e.kind === 'traffic' && e.loc === id) ev.push(e.mul > 1 ? `🎪 Fest/Event: ×${e.mul} (noch ${e.days} T.)` : `🚧 Baustelle: ×${e.mul} (noch ${e.days} T.)`);
  if (isMatchDay(id, S.day)) ev.push('⚽ Heute Heimspiel!'); else if (isMatchDay(id, S.day + 1)) ev.push('⚽ Morgen Heimspiel!');
  if (T.summer) ev.push('☀️ Saisonal: im Sommer voll, im Winter leer');
  if (T.winter) ev.push('❄️ Saisonal: im Winter voll');
  if (T.holiday) ev.push('📅 In den Sommerferien deutlich leerer');
  if (ev.length) h += `<div class="hint">${ev.join('<br>')}</div>`;
  h += `<h3>Wer ist hier unterwegs?</h3>`;
  const mix = Object.entries(T.mix).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  for (const [k, v] of mix) h += lbar(SEG[k].i + ' ' + SEG[k].n, v * 100 / 0.8, pct(v * 100));
  h += `<h3>Hier vertreten</h3>`;
  const sts = storesAt(id);
  if (!sts.length) h += `<p class="note">Noch niemand – freie Bahn!</p>`;
  for (const st of sts) {
    const mine = st.owner === 'p'; const t = st.t || {};
    const nm = mine ? (st.franchise ? '🤝 Franchise: ' : '') + esc(S.company.name) : COMPETITORS[st.owner].n;
    const ic = mine ? S.company.logo : COMPETITORS[st.owner].i;
    h += `<div class="li ${mine && !st.franchise ? 'tap' : ''}" ${mine && !st.franchise ? `data-a="store" data-id="${st.id}"` : ''}><div class="ico" style="background:${mine ? S.company.color : COMPETITORS[st.owner].col}">${ic}</div><div class="grow" style="flex:1;min-width:0"><div class="ttl">${nm}</div><div class="st">${FORMATS[st.fmt].i} ${FORMATS[st.fmt].n} · ${stars(st.rep)}${!mine ? ' · Preise ' + Math.round(S.comps[st.owner].price * 100) + ' %' : ''}</div></div><div style="text-align:right"><div class="big">${fmtNum(t.cust || 0)}</div><div class="st">Gäste gestern</div></div></div>`;
  }
  if (!S.cities[L.city]) { h += `<p class="note">Diese Stadt hast du noch nicht erschlossen.</p>`; return h; }
  // Eröffnen
  const have = sts.some(s => s.owner === 'p' && !FORMATS[s.fmt].mobile);
  h += `<h3>Hier eröffnen</h3>`;
  if (have) h += `<p class="note">Du hast hier schon eine Filiale (eine pro Standort). Foodtrucks dürfen trotzdem herkommen.</p>`;
  h += `<div class="gridbtn">`;
  for (const fk of FMT_KEYS) {
    const F = FORMATS[fk]; let why = '';
    if (F.res && !S.research.done[F.res]) why = '🔒 Forschung: ' + RESEARCH[F.res].n;
    else if (F.onlyTypes && !F.onlyTypes.includes(L.type)) why = 'Nur am Stadtrand / Industrie';
    else if (!F.mobile && have) why = 'Schon vertreten';
    else if (!F.mobile && free <= 0) why = 'Kein Platz frei';
    else if (S.cash < F.cost) why = 'Zu wenig Geld';
    const rent = F.rentFix || L.rent * F.rentMul;
    h += `<button class="fmtcard ${why ? 'dis' : ''}" ${why ? '' : `data-a="open" data-id="${id}" data-f="${fk}"`}><div class="t">${F.i} ${F.n}</div><div class="d">${F.d}</div><div class="c">${fmtMoney(F.cost)}</div><div class="st">Miete ${fmtMoney(rent)}/Tag</div>${why ? `<div class="warn">${why}</div>` : ''}</button>`;
  }
  h += `</div>`;
  const trucks = ownStores().filter(s => FORMATS[s.fmt].mobile && LOCS[s.loc].city === L.city && s.loc !== id);
  if (trucks.length) { h += `<h3>Foodtruck herholen</h3>`; for (const st of trucks) h += `<button class="btn sec full" data-a="truckHere" data-id="${st.id}" data-l="${id}">🚚 Truck aus ${esc(st.name)} hierher (80 €)</button>`; }
  if (S.research.done.franchise && !have && free > 0) h += `<button class="btn grn full" data-a="franchise" data-id="${id}">🤝 Franchise-Lizenz vergeben (+${fmtMoney(franchiseFee(id))})</button>`;
  return h;
}

/* ============================================================
   FILIALEN
   ============================================================ */
function storeWarnings(st) {
  const w = []; const t = st.t || {}; const sf = staffOf(st);
  if (st.franchise) return w;
  if (!sf.length) w.push({ r: 1, t: '❗ Kein Personal – Filiale bleibt zu!' });
  else {
    const c = storeCapacity(st, true);
    if (c.kitchen <= 0) w.push({ r: 1, t: '❗ Niemand in der Küche (Koch oder du)' });
    else if (c.counter <= 0) w.push({ r: 1, t: '❗ Niemand an der Theke (Verkauf oder du)' });
    else if (t.lostR > 0.08) w.push({ r: 1, t: `⚠️ ${fmtNum(t.lost)} Gäste abgewiesen – ${c.kitchen < c.counter ? 'Küche' : 'Theke'} ist der Engpass` });
    if (st.eq.lieferung > 0 && !sf.some(x => x.role === 'fahrer')) w.push({ r: 0, t: '🛵 Lieferstation ohne Fahrer' });
  }
  if (!getPS(LOCS[st.loc].city).some(p => p.kind === 'main' && canServeCat(st, p.cat))) w.push({ r: 1, t: '❗ Kein Hauptgericht verkaufbar (Ausstattung fehlt)' });
  if (st.hyg < 50) w.push({ r: 0, t: '🧼 Hygiene niedrig (' + Math.round(st.hyg) + ')' });
  if (st.closed > 0) w.push({ r: 1, t: '🔒 Geschlossen (noch ' + st.closed + ' T.)' });
  const avgM = sf.filter(x => x.role !== 'chef'); if (avgM.length && avgM.reduce((a, x) => a + x.morale, 0) / avgM.length < 35) w.push({ r: 0, t: '😠 Team unzufrieden' });
  return w;
}
function storeCard(st) {
  const t = st.t || {}; const F = FORMATS[st.fmt]; const L = LOCS[st.loc];
  if (st.franchise) return `<div class="card"><div class="row"><div class="ico" style="background:${S.company.color}33">🤝</div><div class="grow"><div class="ttl">${esc(st.name)}</div><div class="st">Franchise · ${cityName(L.city)} · ${stars(st.rep)}</div></div><div style="text-align:right"><div class="big grn">+${fmtMoney((t.rev || 0) * 0.07)}</div><div class="st">Gebühr gestern</div></div></div></div>`;
  const cap = storeCapacity(st, true).cap; const w = storeWarnings(st);
  return `<div class="card tap" data-a="store" data-id="${st.id}"><div class="row"><div class="ico" style="background:${S.company.color}33">${F.i}</div><div class="grow"><div class="ttl">${esc(st.name)}</div><div class="st">${F.n} · ${cityName(L.city)} · ${stars(st.rep)}</div></div><div style="text-align:right"><div class="big ${t.profit >= 0 ? 'grn' : 'red'}">${t.profit != null ? signMoney(t.profit) : '–'}</div><div class="st">Gewinn gestern</div></div></div>
  <div class="lbar" style="margin-top:8px"><span>👥 ${fmtNum(t.cust || 0)} / ${fmtNum(cap)} Gäste</span>${bar(cap ? (t.cust || 0) / cap * 100 : 0, (t.lostR || 0) > 0.08 ? 'r' : 'g')}<span>${cap ? pct((t.cust || 0) / cap * 100) : '–'}</span></div>
  ${w.map(x => `<div class="warn ${x.r ? 'r' : ''}">${x.t}</div>`).join('')}</div>`;
}
function vStores() {
  const own = ownStores(); let h = `<h2>🏪 Filialen <span class="r mut" style="font-size:14px">${own.length}</span></h2>`;
  if (!own.length) return h + `<div class="empty"><span class="em">🛖</span>Noch keine Filiale.<br>Geh auf die <b>Karte</b> und tippe einen Stadtteil an.</div><button class="btn full" data-a="tab" data-t="map">🗺️ Zur Karte</button>`;
  const y = own.reduce((a, s) => { const t = s.t || {}; a.p += t.profit || 0; a.c += t.cust || 0; a.r += t.rev || 0; return a; }, { p: 0, c: 0, r: 0 });
  h += `<div class="kpis"><div class="kpi"><small>Umsatz gestern</small><b>${fmtMoney(y.r)}</b></div><div class="kpi"><small>Filialgewinn</small><b class="${y.p >= 0 ? 'grn' : 'red'}">${signMoney(y.p)}</b></div><div class="kpi"><small>Gäste</small><b>${fmtNum(y.c)}</b></div></div>`;
  for (const c of CITY_KEYS) {
    const list = brandStores().filter(s => LOCS[s.loc].city === c); if (!list.length) continue;
    h += `<h3>${cityName(c)}</h3>`; for (const st of list) h += storeCard(st);
  }
  return h;
}
function sStore(id) {
  const st = storeById(id); if (!st) return closeSheet();
  const F = FORMATS[st.fmt], L = LOCS[st.loc], t = st.t || {}; const cap = storeCapacity(st, true);
  let h = sHead(F.i, esc(st.name), `${F.n} · ${cityName(L.city)} · ${stars(st.rep)}`);
  h += `<div class="kpis"><div class="kpi"><small>Gäste</small><b>${fmtNum(t.cust || 0)}</b><i>von ${fmtNum(cap.cap)} mögl.</i></div><div class="kpi"><small>Umsatz</small><b>${fmtMoney(t.rev || 0)}</b></div><div class="kpi"><small>Gewinn</small><b class="${(t.profit || 0) >= 0 ? 'grn' : 'red'}">${signMoney(t.profit || 0)}</b></div>
  <div class="kpi"><small>Zufriedenheit</small><b>${Math.round(t.sat || 0)} %</b></div><div class="kpi"><small>Hygiene</small><b class="${st.hyg < 50 ? 'red' : ''}">${Math.round(st.hyg)}</b></div><div class="kpi"><small>${st.eq.lieferung ? 'Lieferungen' : 'Abgewiesen'}</small><b>${fmtNum(st.eq.lieferung ? t.deliv || 0 : t.lost || 0)}</b></div></div>`;
  h += storeWarnings(st).map(x => `<div class="warn ${x.r ? 'r' : ''}">${x.t}</div>`).join('');
  if (st.hist.length > 2) h += `<h3>Gewinn der letzten Tage</h3>` + chartSVG([st.hist.map(x => x.p)], ['#3fbf7f'], { zero: true, h: 90 });
  // Kosten
  h += `<h3>Kosten gestern</h3><table class="pl"><tr><td>Wareneinsatz</td><td>${fmtMoney(t.cogs || 0)}</td></tr><tr><td>Personal</td><td>${fmtMoney(t.wages || 0)}</td></tr><tr><td>Miete</td><td>${fmtMoney(t.rent || 0)}</td></tr><tr><td>Strom, Wasser, Sprit</td><td>${fmtMoney(t.util || 0)}</td></tr></table>`;
  // Kapazität
  h += `<h3>Kapazität <span class="r mut" style="font-size:12px">Gäste pro Tag</span></h3>`;
  const mx = Math.max(cap.kitchen, cap.counter, 1);
  h += lbar('👨‍🍳 Küche', cap.kitchen / mx * 100, fmtNum(cap.kitchen), cap.kitchen < cap.counter ? 'r' : 'g') + lbar('🧾 Theke', cap.counter / mx * 100, fmtNum(cap.counter), cap.counter < cap.kitchen ? 'r' : 'g');
  if (st.eq.lieferung) h += lbar('🛵 Lieferung', 100, fmtNum(cap.deliv), 'b');
  h += `<p class="note">Der kleinere Wert bestimmt, wie viele Gäste ihr schafft. Mehr Personal oder bessere Fritteuse/Grill/Kasse erhöhen ihn.</p>`;
  // Öffnungszeiten
  h += `<h3>Öffnungszeiten</h3><div class="chips">`;
  for (const k in HOURS) h += `<button class="chip ${st.hours === k ? 'on' : ''}" data-a="hours" data-id="${st.id}" data-h="${k}">${HOURS[k].n}<br><small style="font-weight:600">${HOURS[k].d}</small></button>`;
  h += `</div><p class="note">Längere Zeiten = mehr Gäste (nachts vor allem Nachtschwärmer), aber das Personal muss länger arbeiten (Kapazität verteilt sich) und Nebenkosten steigen.</p>`;
  // Gäste
  if (t.segC && Object.keys(t.segC).length) {
    h += `<h3>Wer kommt?</h3>`; const tot = Object.values(t.segC).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(t.segC).sort((a, b) => b[1] - a[1])) h += lbar(SEG[k].i + ' ' + SEG[k].n, v / tot * 100, fmtNum(v));
  }
  // Team
  const sf = staffOf(st);
  h += `<h3>Team <span class="r mut" style="font-size:12px">${sf.length} / ${F.maxStaff}</span></h3>`;
  for (const x of sf) h += staffRow(x);
  if (!sf.length) h += `<p class="note">Niemand eingeteilt!</p>`;
  h += `<div class="btns"><button class="btn sm" data-a="hireFor" data-id="${st.id}">➕ Einstellen</button><button class="btn sec sm" data-a="assignTo" data-id="${st.id}">↪️ Zuweisen</button></div>`;
  // Ausstattung
  h += `<h3>Ausstattung</h3>`;
  for (const k of EQ_KEYS) {
    const E = EQUIP[k], lvl = st.eq[k], max = Math.min(E.max, F.eqMax[k]); if (max <= 0) continue;
    let btn = '';
    if (lvl >= max) btn = `<span class="tag g">Max</span>`;
    else { const res = E.res && E.res[lvl]; if (res && !S.research.done[res]) btn = `<span class="tag">🔒 ${RESEARCH[res].n}</span>`; else btn = `<button class="btn sm ${S.cash < E.cost[lvl] ? 'dis' : ''}" data-a="upg" data-id="${st.id}" data-k="${k}">${lvl ? 'Stufe ' + (lvl + 1) : 'Kaufen'} · ${fmtMoney(E.cost[lvl])}</button>`; }
    h += `<div class="li"><div class="ico">${E.i}</div><div style="flex:1;min-width:0"><div class="ttl">${E.n} <span class="mut" style="font-weight:600;font-size:12px">${'●'.repeat(lvl)}${'○'.repeat(max - lvl)}</span></div><div class="st" style="white-space:normal">${E.d}</div></div>${btn}</div>`;
  }
  // Sortiment
  h += `<h3>Verkauft hier</h3><div>`;
  for (const ps of getPS(L.city)) { const ok = canServeCat(st, ps.cat); h += `<span class="tag ${ok ? 'g' : ''}">${CATS[ps.cat].i} ${esc(S.products.find(p => p.id === ps.id).name)}${ok ? '' : ' – braucht ' + EQUIP[CATS[ps.cat].eq].n}</span>`; }
  h += `</div>`;
  if (F.mobile) {
    h += `<h3>🚚 Standort wechseln <span class="r mut" style="font-size:12px">80 € pro Fahrt</span></h3><div class="chips">`;
    for (const l of cityLocs(L.city)) { const badge = isMatchDay(l.id, S.day + 1) ? '⚽' : S.effects.some(e => e.kind === 'traffic' && e.loc === l.id && e.mul > 1) ? '🎪' : ''; h += `<button class="chip ${l.id === st.loc ? 'on' : ''}" data-a="truckHere" data-id="${st.id}" data-l="${l.id}">${badge}${LOCT[l.type].i} ${esc(l.name)}</button>`; }
    h += `</div>`;
  }
  h += `<div class="sep"></div><button class="btn red full" data-a="sell" data-id="${st.id}">Filiale schließen (+${fmtMoney(st.inv * 0.35)})</button>`;
  return h;
}

/* ============================================================
   MENÜ
   ============================================================ */
function vMenu() {
  const city = UI.menuCity && S.cities[UI.menuCity] ? UI.menuCity : 'neustadt';
  let h = `<h2>🍟 Speisekarte <span class="r mut" style="font-size:14px">${S.products.filter(p => p.active).length} aktiv</span></h2>`;
  h += `<p class="sub">Gilt in allen Filialen. Was eine Filiale verkaufen kann, hängt von ihrer Ausstattung ab (🍟 Fritteuse, 🔥 Grill, 🧊 Kühltheke).</p>`;
  h += `<button class="btn full" data-a="newProd" style="margin:0 0 12px">➕ Neues Gericht erfinden</button>`;
  for (const kind of ['main', 'drink', 'dessert']) {
    const list = S.products.filter(p => CATS[p.cat].kind === kind); if (!list.length) continue;
    h += `<h3>${{ main: '🍽️ Hauptgerichte', drink: '🥤 Getränke', dessert: '🍦 Desserts' }[kind]}</h3>`;
    for (const p of list) {
      const ps = prodStats(p, city); const marg = (p.price - ps.cost) / p.price * 100; const sold = S._sold && S._sold[p.id] || 0;
      h += `<div class="card tap" data-a="editProd" data-id="${p.id}" style="${p.active ? '' : 'opacity:.5'}"><div class="row"><div class="ico">${CATS[p.cat].i}</div><div class="grow"><div class="ttl">${esc(p.name)}</div><div class="st">Geschmack ${Math.round(ps.taste)} · Kosten ${fmtPrice(ps.cost)} · Marge ${Math.round(marg)} %</div></div><div style="text-align:right"><div class="big">${fmtPrice(p.price)}</div><div class="st">${p.active ? fmtNum(sold) + ' verkauft' : 'inaktiv'}</div></div></div></div>`;
    }
  }
  const comps = Object.keys(S.comps).filter(k => S.comps[k].alive && S.stores.some(s => s.owner === k && S.cities[LOCS[s.loc].city]));
  if (comps.length) {
    h += `<h3>🕵️ Konkurrenz-Check</h3>`;
    for (const ck of comps) { const C = COMPETITORS[ck], cs = S.comps[ck]; h += `<div class="li"><div class="ico" style="background:${C.col}">${C.i}</div><div style="flex:1;min-width:0"><div class="ttl">${C.n}</div><div class="st">${C.cats.map(c => CATS[c].i).join(' ')} · Geschmack ~${Math.round(cs.q)} · Preise ${Math.round(cs.price * 100)} %${cs.discount ? ' (Rabatt!)' : ''}</div></div></div>`; }
  }
  return h;
}
function sProduct() {
  const e = UI.edit; const C = CATS[e.cat]; const city = 'neustadt';
  const fake = { cat: e.cat, ch: e.ch, price: e.price, name: e.name };
  const ps = prodStats(fake, city); const raw = prodRaw(fake);
  let h = sHead(C.i, e.id ? 'Gericht bearbeiten' : 'Neues Gericht', 'Stell dir dein Rezept zusammen');
  if (!e.id) {
    h += `<div class="chips scroll" style="margin:6px -14px 4px;padding:0 14px 4px">`;
    for (const ck of CAT_KEYS) { const un = catUnlocked(ck); h += `<button class="chip ${e.cat === ck ? 'on' : ''} ${un ? '' : 'lock'}" data-a="${un ? 'eCat' : 'noop'}" data-c="${ck}">${un ? '' : '🔒'}${CATS[ck].i} ${CATS[ck].n}</button>`; }
    h += `</div>`;
  }
  h += `<div class="fld"><small>Name</small><input id="pName" maxlength="28" value="${esc(e.name)}" placeholder="${esc(C.n)}"></div>`;
  C.slots.forEach((sl, i) => {
    h += `<div class="slot"><small>${sl.n}</small><div class="chips">`;
    sl.o.forEach((o, j) => {
      const un = optUnlocked(o); const parts = []; if (o.t) parts.push((o.t > 0 ? '+' : '') + o.t + ' Geschm.'); if (o.h) parts.push((o.h > 0 ? '+' : '') + o.h + ' Ges.'); if (o.s) parts.push((o.s > 0 ? '+' : '') + o.s + ' Tempo');
      h += `<button class="opt ${e.ch[i] === j ? 'on' : ''} ${un ? '' : 'lock'}" data-a="${un ? 'eOpt' : 'noop'}" data-i="${i}" data-j="${j}">${un ? '' : '🔒 '}${o.n}<small>${o.c ? fmtPrice(o.c) : 'gratis'}${parts.length ? ' · ' + parts.join(' · ') : ''}${!un ? ' · ' + RESEARCH[o.res].n : ''}</small></button>`;
    });
    h += `</div></div>`;
  });
  h += `<h3>Preis</h3><div class="pricebox"><button class="pbtn" data-a="ePrice" data-d="-0.1">−</button><div style="flex:1;text-align:center"><div class="big" id="pPrice">${fmtPrice(e.price)}</div><input type="range" id="pRange" min="${(C.ref * 0.4).toFixed(1)}" max="${(C.ref * 2.8).toFixed(1)}" step="0.1" value="${e.price}"></div><button class="pbtn" data-a="ePrice" data-d="0.1">+</button></div>`;
  h += `<div id="pStats">${productStatsHTML(e, ps, raw)}</div>`;
  h += `<div class="btns"><button class="btn" data-a="eSave">💾 ${e.id ? 'Speichern' : 'Ins Menü aufnehmen'}</button></div>`;
  if (e.id) { const p = S.products.find(x => x.id === e.id); h += `<div class="btns"><button class="btn sec" data-a="eToggle">${p.active ? '⏸ Von der Karte nehmen' : '▶ Wieder anbieten'}</button><button class="btn sec" data-a="eDup">📄 Kopie</button><button class="btn red" data-a="eDel">🗑</button></div>`; }
  return h;
}
function productStatsHTML(e, ps, raw) {
  const C = CATS[e.cat], ctx = ctxNow(); const marg = (e.price - ps.cost) / e.price * 100;
  let h = `<div class="kpis"><div class="kpi"><small>Kosten</small><b>${fmtPrice(ps.cost)}</b></div><div class="kpi"><small>Marge</small><b class="${marg < 40 ? 'red' : 'grn'}">${Math.round(marg)} %</b></div><div class="kpi"><small>Marktpreis</small><b>${fmtPrice(C.ref)}</b></div></div>`;
  h += lbar('😋 Geschmack', ps.taste, Math.round(ps.taste)) + lbar('🥦 Gesundheit', raw.h, Math.round(raw.h), 'g') + lbar('⚡ Tempo', raw.s, Math.round(raw.s), 'b');
  h += `<div style="margin:6px 0">${raw.tags.map(t => `<span class="tag y">${TAG_N[t]}</span>`).join('')}</div>`;
  h += `<h3>Wie kommt's an?</h3><div class="segs">`;
  for (const sg of SEG_KEYS) {
    const u = prodUtil(sg, ps, ps.taste, e.price, ctx) - OUTSIDE_U;
    const f = u > 0.9 ? '😍' : u > 0.4 ? '😋' : u > 0 ? '🙂' : u > -0.4 ? '😐' : u > -0.9 ? '🙁' : '🤢';
    h += `<div class="seg"><span>${f}</span>${SEG[sg].i} ${SEG[sg].n}</div>`;
  }
  h += `</div><p class="note">Zufriedenheit pro Zielgruppe bei diesem Preis. Billiger macht preisbewusste Gruppen (Schüler, Studis) glücklicher, Feinschmecker achten fast nur auf Geschmack.</p>`;
  return h;
}

/* ============================================================
   TEAM
   ============================================================ */
function staffRow(x) {
  const R = ROLES[x.role]; const st = x.store ? storeById(x.store) : null;
  return `<div class="li tap" data-a="staff" data-id="${x.id}"><div class="ico">${R.i}</div><div style="flex:1;min-width:0"><div class="ttl">${esc(x.name)} ${x.absent ? '<span class="tag r">fehlt</span>' : ''}</div><div class="st">${R.s} · Können ${Math.round(x.skill)}${st ? '' : ' · <b class="mus">ohne Filiale</b>'}${x.traits.filter(t => !TRAITS[t].hidden).map(t => ' · ' + TRAITS[t].n).join('')}</div></div><div style="text-align:right"><div>${x.role === 'chef' ? '⭐' : moodE(x.morale)}</div><div class="st">${x.wage ? fmtMoney(x.wage) : '–'}</div></div></div>`;
}
function vTeam() {
  const wages = S.staff.reduce((a, x) => a + x.wage, 0); const emp = S.staff.filter(x => x.role !== 'chef');
  let h = `<h2>👥 Team <span class="r mut" style="font-size:14px">${S.staff.length} Leute</span></h2>`;
  h += `<div class="kpis"><div class="kpi"><small>Löhne / Tag</small><b>${fmtMoney(wages)}</b></div><div class="kpi"><small>Ø Moral</small><b>${emp.length ? moodE(emp.reduce((a, x) => a + x.morale, 0) / emp.length) + ' ' + Math.round(emp.reduce((a, x) => a + x.morale, 0) / emp.length) : '–'}</b></div><div class="kpi"><small>Ø Können</small><b>${emp.length ? Math.round(emp.reduce((a, x) => a + x.skill, 0) / emp.length) : '–'}</b></div></div>`;
  h += `<button class="btn full" data-a="hireFor" data-id="" style="margin:0 0 6px">➕ Personal einstellen</button>`;
  const free = S.staff.filter(x => !x.store);
  if (free.length) { h += `<h3>Ohne Filiale <span class="r mut" style="font-size:12px">kosten trotzdem Lohn</span></h3><div class="card">${free.map(staffRow).join('')}</div>`; }
  for (const st of ownStores()) { const sf = staffOf(st); h += `<h3>${FORMATS[st.fmt].i} ${esc(st.name)} <span class="r mut" style="font-size:12px">${cityName(LOCS[st.loc].city)} · ${sf.length}/${FORMATS[st.fmt].maxStaff}</span></h3><div class="card">${sf.length ? sf.map(staffRow).join('') : '<p class="note">Niemand eingeteilt.</p>'}</div>`; }
  h += `<p class="note">💡 Köche bestimmen Küchentempo und verbessern den Geschmack. Verkauf/Service macht die Theke schneller. Eine Filialleitung bringt +12 % Tempo, bessere Hygiene und Moral. Faire Löhne halten die Leute bei Laune.</p>`;
  return h;
}
function sHire() {
  const role = UI.hireRole; const R = ROLES[role]; const st = UI.hireStore ? storeById(UI.hireStore) : null;
  let h = sHead('➕', 'Personal einstellen', st ? 'für ' + esc(st.name) : 'Neue Leute für dein Team');
  h += `<div class="chips" style="margin:8px 0">`;
  for (const r of ['koch', 'verkauf', 'fahrer', 'leiter']) { const locked = ROLES[r].res && !S.research.done[ROLES[r].res]; h += `<button class="chip ${role === r ? 'on' : ''} ${locked ? 'lock' : ''}" data-a="${locked ? 'noop' : 'hireRole'}" data-r="${r}">${locked ? '🔒' : ''}${ROLES[r].i} ${ROLES[r].s}</button>`; }
  h += `</div>`;
  h += `<p class="note">${{ koch: 'Kocht. Bestimmt Küchentempo und hebt den Geschmack.', verkauf: 'Kasse & Theke. Bestimmt, wie viele Gäste bedient werden.', fahrer: 'Liefert aus. Nur mit Lieferstation sinnvoll.', leiter: 'Leitet eine Filiale: +12 % Tempo, bessere Hygiene, zufriedeneres Team.' }[role]} Neue Bewerbungen jeden Montag.</p>`;
  if (st) { const n = staffOf(st).length; if (n >= FORMATS[st.fmt].maxStaff) h += `<div class="warn r">Diese Filiale ist voll besetzt (${n}/${FORMATS[st.fmt].maxStaff}). Neue Leute landen ohne Filiale.</div>`; }
  const list = S.cand[role] || [];
  if (!list.length) h += `<div class="empty">Keine Bewerbungen mehr. Nächste Woche kommen neue – oder frag den Headhunter.</div>`;
  for (const x of list) {
    const potS = x.pot - x.skill > 25 ? '★★★' : x.pot - x.skill > 14 ? '★★' : '★';
    h += `<div class="card"><div class="row"><div class="ico">${R.i}</div><div class="grow"><div class="ttl">${esc(x.name)}</div><div class="st">Entwicklung ${potS}</div></div><div style="text-align:right"><div class="big">${fmtMoney(x.wage)}</div><div class="st">pro Tag</div></div></div>${lbar('Können', x.skill, Math.round(x.skill))}<div>${x.traits.filter(t => !TRAITS[t].hidden).map(t => `<span class="tag ${TRAITS[t].good ? 'g' : 'r'}" title="${TRAITS[t].d}">${TRAITS[t].n}: ${TRAITS[t].d}</span>`).join('') || '<span class="tag">Unauffällig</span>'}</div><button class="btn full" data-a="hire" data-id="${x.id}">Einstellen${st ? ' → ' + esc(st.name) : ''}</button></div>`;
  }
  h += `<button class="btn sec full ${S.cash < 3000 ? 'dis' : ''}" data-a="headhunter">🎯 Headhunter: 3 Top-Leute suchen (3.000 €)</button>`;
  return h;
}
function sStaff(id) {
  const x = S.staff.find(s => s.id === id); if (!x) return closeSheet();
  const R = ROLES[x.role]; const st = x.store ? storeById(x.store) : null;
  let h = sHead(R.i, esc(x.name), R.n + (st ? ' · ' + esc(st.name) : ' · ohne Filiale'));
  if (x.role === 'chef') h += `<p class="note">Das bist du! Du hilfst in Küche UND Theke mit (je 60 % Tempo), kostest keinen Lohn und kündigst nie. Später kannst du dich aus dem Tagesgeschäft zurückziehen.</p>`;
  h += lbar('Können', x.skill, Math.round(x.skill)) + (x.role !== 'chef' ? lbar('Moral ' + moodE(x.morale), x.morale, Math.round(x.morale), x.morale < 35 ? 'r' : 'g') : '');
  h += `<div style="margin:6px 0">${x.traits.filter(t => !TRAITS[t].hidden).map(t => `<span class="tag ${TRAITS[t].good ? 'g' : 'r'}">${TRAITS[t].n}: ${TRAITS[t].d}</span>`).join('')}</div>`;
  if (x.role !== 'chef') {
    const fw = fairWage(x.skill);
    h += `<div class="kpis"><div class="kpi"><small>Lohn</small><b>${fmtMoney(x.wage)}</b><i>pro Tag</i></div><div class="kpi"><small>Marktüblich</small><b>${fmtMoney(fw)}</b></div><div class="kpi"><small>Dabei seit</small><b>${x.days} T.</b></div></div>`;
    h += `<div class="btns"><button class="btn sec sm" data-a="wage" data-id="${x.id}" data-d="-0.1">Lohn −10 %</button><button class="btn sec sm" data-a="wage" data-id="${x.id}" data-d="0.1">Lohn +10 %</button></div>`;
    const tc = S.research.done.akademie ? 900 : 1800, tg = S.research.done.akademie ? 10 : 6;
    h += `<div class="btns"><button class="btn sm ${S.cash < 250 ? 'dis' : ''}" data-a="bonus" data-id="${x.id}">🎁 Bonus (250 €)</button><button class="btn sm ${S.cash < tc || x.skill >= 99 ? 'dis' : ''}" data-a="train" data-id="${x.id}">📚 Schulung +${tg} (${fmtMoney(tc)})</button></div>`;
  }
  h += `<h3>Einsatzort</h3><div class="chips"><button class="chip ${!x.store ? 'on' : ''}" data-a="assign" data-id="${x.id}" data-s="">Keine Filiale</button>`;
  for (const s of ownStores()) { const full = staffOf(s).length >= FORMATS[s.fmt].maxStaff && x.store !== s.id; h += `<button class="chip ${x.store === s.id ? 'on' : ''} ${full ? 'lock' : ''}" data-a="${full ? 'noop' : 'assign'}" data-id="${x.id}" data-s="${s.id}">${FORMATS[s.fmt].i} ${esc(s.name)}${full ? ' (voll)' : ''}</button>`; }
  h += `</div>`;
  if (x.role !== 'chef') h += `<div class="sep"></div><button class="btn red full" data-a="fire" data-id="${x.id}">Kündigen (Abfindung ${fmtMoney(x.wage * 10)})</button>`;
  return h;
}
function sAssign(storeId) {
  const st = storeById(storeId); let h = sHead('↪️', 'Personal zuweisen', 'nach ' + esc(st.name));
  const list = S.staff.filter(x => x.store !== st.id);
  if (!list.length) h += `<div class="empty">Alle sind schon hier oder du hast niemanden. Stell neue Leute ein!</div>`;
  for (const x of list) { const from = x.store ? storeById(x.store) : null; h += `<div class="li tap" data-a="assign" data-id="${x.id}" data-s="${st.id}" data-back="${st.id}"><div class="ico">${ROLES[x.role].i}</div><div style="flex:1;min-width:0"><div class="ttl">${esc(x.name)}</div><div class="st">${ROLES[x.role].s} · Können ${Math.round(x.skill)} · ${from ? 'aus ' + esc(from.name) : 'ohne Filiale'}</div></div><span class="btn sm">Holen</span></div>`; }
  return h;
}

/* ============================================================
   FIRMA
   ============================================================ */
function vFirm() {
  const tabs = { marketing: '📣 Marketing', research: '🔬 Forschung', supply: '🚛 Lieferkette', expansion: '🗺️ Expansion', bank: '🏦 Bank', stock: '📈 Börse', legacy: '👑 Vermächtnis', settings: '⚙️ Optionen' };
  let h = `<div class="chips scroll" style="margin-bottom:12px">`;
  for (const k in tabs) h += `<button class="chip ${UI.firm === k ? 'on' : ''}" data-a="firm" data-s="${k}">${tabs[k]}</button>`;
  h += `</div>`;
  return h + { marketing: fMarketing, research: fResearch, supply: fSupply, expansion: fExpansion, bank: fBank, stock: fStock, legacy: fLegacy, settings: fSettings }[UI.firm]();
}
function fMarketing() {
  const cities = CITY_KEYS.filter(c => S.cities[c]); if (!S.cities[UI.city]) UI.city = 'neustadt';
  let h = `<h2>📣 Marketing</h2><p class="sub">Bekanntheit entscheidet, ob Leute überhaupt an dich denken. Sie sinkt langsam von selbst – Filialen, zufriedene Gäste und Werbung halten sie oben.</p>`;
  for (const c of cities) h += lbar(cityName(c), S.aw.p[c] || 0, pct(S.aw.p[c] || 0));
  if (S.campaigns.length) { h += `<h3>Laufende Kampagnen</h3>`; for (const cp of S.campaigns) { const C = CAMPAIGNS[cp.type]; h += `<div class="li"><div class="ico">${C.i}</div><div style="flex:1"><div class="ttl">${C.n}</div><div class="st">${cp.city ? cityName(cp.city) : 'Bundesweit'} · noch ${cp.days} Tage</div>${bar((cp.total - cp.days) / cp.total * 100)}</div></div>`; } }
  h += `<h3>Neue Kampagne in</h3><div class="chips" style="margin-bottom:10px">${cities.map(c => `<button class="chip ${UI.city === c ? 'on' : ''}" data-a="cityM" data-c="${c}">${cityName(c)}</button>`).join('')}</div>`;
  for (const k in CAMPAIGNS) {
    const C = CAMPAIGNS[k]; const locked = C.req && !S.research.done[C.req]; const running = S.campaigns.some(c => c.type === k && (c.city === UI.city || C.national));
    h += `<div class="card"><div class="row"><div class="ico">${C.i}</div><div class="grow"><div class="ttl">${C.n}</div><div class="st" style="white-space:normal">${C.d} ${C.days} Tage.${C.young && S.research.done.socialmedia ? ' <b class="grn">×2 durch Social-Media-Team</b>' : ''}</div></div>${locked ? `<span class="tag">🔒 ${RESEARCH[C.req].n}</span>` : running ? '<span class="tag g">läuft</span>' : `<button class="btn sm ${S.cash < C.cost ? 'dis' : ''}" data-a="camp" data-k="${k}">${fmtMoney(C.cost)}</button>`}</div></div>`;
  }
  return h;
}
function fResearch() {
  let h = `<h2>🔬 Forschung & Entwicklung</h2><p class="sub">Neue Gerichte, Zutaten, Ladenformate und Technik. Immer nur ein Projekt gleichzeitig.</p>`;
  const c = S.research.cur;
  if (c) { const R = RESEARCH[c.id]; h += `<div class="card hl"><div class="row"><div class="ico">${R.i}</div><div class="grow"><div class="ttl">${R.n}</div><div class="st">läuft · noch ca. ${Math.ceil(c.left / (1 + S.lab * 0.5))} Tage</div></div></div><div class="prog"><i style="width:${(1 - c.left / R.days) * 100}%"></i></div></div>`; }
  else h += `<div class="hint">Gerade wird nichts erforscht. Wähle ein Projekt!</div>`;
  const labCost = [20000, 60000, 150000][S.lab];
  h += `<div class="card"><div class="row"><div class="ico">🧪</div><div class="grow"><div class="ttl">Testküche Stufe ${S.lab}</div><div class="st">+50 % Forschungstempo pro Stufe · ${S.lab ? fmtMoney(S.lab * 70) + '/Tag Unterhalt' : 'noch keine'}</div></div>${S.lab < 3 ? `<button class="btn sm ${S.cash < labCost ? 'dis' : ''}" data-a="lab">${fmtMoney(labCost)}</button>` : '<span class="tag g">Max</span>'}</div></div>`;
  const avail = RES_KEYS.filter(k => canResearch(k)), locked = RES_KEYS.filter(k => !S.research.done[k] && !canResearch(k)), done = RES_KEYS.filter(k => S.research.done[k]);
  if (avail.length) h += `<h3>Verfügbar</h3>`;
  for (const k of avail) { const R = RESEARCH[k]; h += `<div class="card"><div class="row"><div class="ico">${R.i}</div><div class="grow"><div class="ttl">${R.n}</div><div class="st" style="white-space:normal">${R.d}</div><div class="st">⏱ ${R.days} Tage</div></div><button class="btn sm ${S.cash < R.cost || c ? 'dis' : ''}" data-a="research" data-k="${k}">${fmtMoney(R.cost)}</button></div></div>`; }
  if (locked.length) h += `<h3>Gesperrt</h3>`;
  for (const k of locked) { const R = RESEARCH[k]; h += `<div class="card" style="opacity:.55"><div class="row"><div class="ico">🔒</div><div class="grow"><div class="ttl">${R.n}</div><div class="st" style="white-space:normal">Braucht: ${R.req.map(r => RESEARCH[r].n).join(', ')}</div></div><span class="mut">${fmtMoney(R.cost)}</span></div></div>`; }
  if (done.length) h += `<h3>Erforscht</h3><div>${done.map(k => `<span class="tag g">${RESEARCH[k].i} ${RESEARCH[k].n}</span>`).join('')}</div>`;
  return h;
}
function fSupply() {
  let h = `<h2>🚛 Lieferkette</h2><p class="sub">Wo kaufst du ein? Günstige Ware spart Geld, gute Ware schmeckt besser.</p>`;
  for (const g in GROUPS) {
    h += `<div class="card"><div class="ttl">${GROUPS[g].i} ${GROUPS[g].n}</div><div class="chips" style="margin-top:8px">`;
    for (const sk in SUPPLIERS) { const P = SUPPLIERS[sk]; h += `<button class="chip ${S.suppliers[g] === sk ? 'on' : ''}" data-a="supp" data-g="${g}" data-k="${sk}">${P.i} ${P.n.split('-')[0].split(' ')[0]} <small>${Math.round(P.cost * 100)} % · ${P.taste >= 0 ? '+' : ''}${P.taste}</small></button>`; }
    h += `</div><div class="st" style="margin-top:6px;white-space:normal">${SUPPLIERS[S.suppliers[g]].n}: ${SUPPLIERS[S.suppliers[g]].d}</div></div>`;
  }
  const costE = S.effects.filter(e => e.kind === 'cost'); if (costE.length) h += `<div class="hint">${costE.map(e => `${GROUPS[e.g].i} ${GROUPS[e.g].n}: Preise ×${e.mul} (noch ${e.days} Tage)`).join('<br>')}</div>`;
  h += `<h3>🏭 Zentralküchen</h3>`;
  if (!S.research.done.zentralkueche) h += `<p class="note">🔒 Forschung „Zentralküche“ nötig. Senkt Kosten in einer Stadt um 10 %, verbessert Hygiene & Geschmack.</p>`;
  else for (const c of CITY_KEYS.filter(c => S.cities[c])) h += `<div class="li"><div class="ico">🏭</div><div style="flex:1"><div class="ttl">${cityName(c)}</div><div class="st">−10 % Kosten, +Hygiene, −Verderb · 220 €/Tag</div></div>${S.zk[c] ? '<span class="tag g">Läuft</span>' : `<button class="btn sm ${S.cash < 90000 ? 'dis' : ''}" data-a="zk" data-c="${c}">90.000 €</button>`}</div>`;
  h += `<h3>🚜 Eigene Produktion</h3>`;
  if (!S.research.done.produktion) h += `<p class="note">🔒 Forschung „Eigene Produktion“ nötig.</p>`;
  else for (const k in PRODUCTION) { const P = PRODUCTION[k]; h += `<div class="li"><div class="ico">${P.i}</div><div style="flex:1;min-width:0"><div class="ttl">${P.n}</div><div class="st" style="white-space:normal">${P.d} ${fmtMoney(P.upkeep)}/Tag</div></div>${S.prod[k] ? '<span class="tag g">Läuft</span>' : `<button class="btn sm ${S.cash < P.cost ? 'dis' : ''}" data-a="prod" data-k="${k}">${fmtMoney(P.cost)}</button>`}</div>`; }
  h += `<h3>🛒 Supermarkt-Linie</h3>`;
  if (!S.research.done.supermarkt) h += `<p class="note">🔒 Forschung „Supermarkt-Linie“ nötig. Verkauft deine Produkte bundesweit – je bekannter deine Marke, desto mehr.</p>`;
  else { if (S.yday) h += `<p class="note">Gestern: <b class="grn">${fmtMoney(S.yday.retail)}</b> aus dem Supermarkt.</p>`; for (const k in RETAIL) { const R = RETAIL[k]; const lock = R.needs && !S.prod[R.needs]; h += `<div class="li"><div class="ico">${R.i}</div><div style="flex:1"><div class="ttl">${R.n}</div><div class="st">${lock ? '🔒 braucht ' + PRODUCTION[R.needs].n : 'Bundesweit im Regal'}</div></div>${S.retail[k] ? '<span class="tag g">Im Regal</span>' : `<button class="btn sm ${S.cash < R.cost || lock ? 'dis' : ''}" data-a="retail" data-k="${k}">${fmtMoney(R.cost)}</button>`}</div>`; } }
  return h;
}
function fExpansion() {
  let h = `<h2>🗺️ Expansion</h2><p class="sub">Neue Städte bringen neue Kundschaft – aber auch neue Konkurrenz.</p>`;
  for (const c of CITY_KEYS) {
    const C = CITIES[c]; const n = brandStores().filter(s => LOCS[s.loc].city === c).length;
    const comps = [...new Set(S.stores.filter(s => LOCS[s.loc].city === c && s.owner !== 'p').map(s => s.owner))];
    h += `<div class="card ${S.cities[c] ? '' : 'hl'}"><div class="row"><div class="ico">${S.cities[c] ? '🏙️' : '🔒'}</div><div class="grow"><div class="ttl">${C.n}</div><div class="st">${fmtNum(C.pop)} Einwohner · Mieten ×${C.rMul}</div></div>${S.cities[c] ? `<span class="tag g">${n} Filialen</span>` : `<button class="btn sm ${S.cash < C.cost ? 'dis' : ''}" data-a="unlock" data-c="${c}">${fmtMoney(C.cost)}</button>`}</div><p class="note">${esc(C.d)}</p><div>${comps.map(o => `<span class="tag" style="color:${COMPETITORS[o].col}">${COMPETITORS[o].i} ${COMPETITORS[o].n}</span>`).join('')}</div></div>`;
  }
  h += `<h3>🤝 Franchise</h3>`;
  if (!S.research.done.franchise) h += `<p class="note">🔒 Forschung „Franchise-System“ nötig. Dann kannst du auf der Karte bei freien Standorten Lizenzen vergeben: Einmalgebühr + 7 % vom Umsatz, ohne eigene Kosten. Aber Franchise-Nehmer machen nicht immer alles richtig…</p>`;
  else { const fr = S.stores.filter(s => s.franchise); h += `<p class="note">${fr.length} Franchise-Läden · gestern <b class="grn">${fmtMoney(S.yday ? S.yday.royalty : 0)}</b> Gebühren. Lizenzen vergibst du auf der Karte (Standort antippen).</p>`; for (const st of fr) h += storeCard(st); }
  return h;
}
function fBank() {
  const ml = maxLoan(), rate = loanRate();
  let h = `<h2>🏦 Bank</h2><div class="kpis"><div class="kpi"><small>Schulden</small><b class="${S.debt ? 'red' : ''}">${fmtMoney(S.debt)}</b></div><div class="kpi"><small>Kreditrahmen</small><b>${fmtMoney(ml)}</b></div><div class="kpi"><small>Zins p.a.</small><b>${(rate * 100).toFixed(1).replace('.', ',')} %</b><i>${fmtMoney(S.debt * rate / 365)}/Tag</i></div></div>`;
  h += `<p class="note">Der Kreditrahmen hängt vom Firmenwert ab. Je mehr du ausschöpfst, desto teurer wird's.</p>`;
  h += `<h3>Kredit aufnehmen</h3><div class="btns">${[10000, 50000, 250000, 1000000].map(a => `<button class="btn sm ${S.debt + a > ml ? 'dis' : ''}" data-a="borrow" data-v="${a}">+${fmtMoney(a)}</button>`).join('')}</div>`;
  h += `<h3>Tilgen</h3><div class="btns">${[10000, 50000, 250000].map(a => `<button class="btn sec sm ${S.debt < 1 || S.cash < Math.min(a, S.debt) ? 'dis' : ''}" data-a="repay" data-v="${a}">−${fmtMoney(a)}</button>`).join('')}<button class="btn sec sm ${S.debt < 1 || S.cash < S.debt ? 'dis' : ''}" data-a="repay" data-v="${Math.ceil(S.debt)}">Alles</button></div>`;
  h += `<h3>Quartal</h3><table class="pl"><tr><td>Gewinn bisher</td><td>${fmtMoney(S.quarter.profit)}</td></tr><tr><td>Voraussichtl. Steuern (25 %)</td><td>${fmtMoney(Math.max(0, S.quarter.profit) * 0.25)}</td></tr><tr><td>Nächster Abschluss</td><td>in ${91 - S.day % 91} Tagen</td></tr>${S.investor > 0 ? `<tr><td>Investoren-Anteil am Gewinn</td><td>${Math.round(S.investor * 100)} %</td></tr>` : ''}</table>`;
  return h;
}
function fStock() {
  let h = `<h2>📈 Börse</h2><p class="sub">Kauf Aktien der Konkurrenz. Ab 50 % kannst du die ganze Firma übernehmen – samt Filialen!</p>`;
  for (const ck in S.comps) {
    const cs = S.comps[ck], C = COMPETITORS[ck];
    if (!cs.alive) { h += `<div class="card" style="opacity:.5"><div class="row"><div class="ico" style="background:${C.col}">${C.i}</div><div class="grow"><div class="ttl">${C.n}</div><div class="st">Nicht mehr am Markt</div></div></div></div>`; continue; }
    const sp = sharePrice(ck); const n = S.stores.filter(s => s.owner === ck).length; const hist = cs.hist.slice(-30); const avg = hist.length ? hist.reduce((a, b) => a + b, 0) / hist.length : 0;
    const trCost = sp * 1e6 * Math.min(0.05, 1 - cs.own) * (1 + cs.own * 0.4);
    h += `<div class="card"><div class="row"><div class="ico" style="background:${C.col}">${C.i}</div><div class="grow"><div class="ttl">${C.n}</div><div class="st">${n} Filialen · Gewinn ~${fmtMoney(avg)}/Tag</div></div><div style="text-align:right"><div class="big">${fmtPrice(sp)}</div><div class="st">je Aktie</div></div></div>
    <div class="lbar"><span>Dein Anteil</span>${bar(cs.own * 100, cs.own >= 0.5 ? 'g' : '')}<span>${Math.round(cs.own * 100)} %</span></div>
    <div class="btns"><button class="btn sm ${S.cash < trCost || cs.own >= 1 ? 'dis' : ''}" data-a="buyS" data-k="${ck}">+5 % (${fmtMoney(trCost)})</button><button class="btn sec sm ${cs.own <= 0 ? 'dis' : ''}" data-a="sellS" data-k="${ck}">−5 %</button></div>
    ${cs.own >= 0.5 ? `<button class="btn grn full ${S.cash < takeoverCost(ck) ? 'dis' : ''}" data-a="takeover" data-k="${ck}">🏆 Übernehmen (${fmtMoney(takeoverCost(ck))})</button>` : ''}</div>`;
  }
  h += `<h3>🔔 Eigener Börsengang</h3>`;
  if (S.ipo.done) {
    h += `<div class="kpis"><div class="kpi"><small>Aktienkurs</small><b>${fmtPrice(S.ipo.price)}</b><i>Ausgabe ${fmtPrice(S.ipo.price0)}</i></div><div class="kpi"><small>Streubesitz</small><b>${Math.round(S.ipo.pub * 100)} %</b></div><div class="kpi"><small>Börsenwert</small><b>${fmtMoney(S.ipo.price * 1e6)}</b></div></div>`;
    h += `<p class="note">Aktionäre bekommen jedes Quartal 35 % des Gewinns anteilig als Dividende. Steigende Gewinne machen sie glücklich.</p><button class="btn sec full ${S.ipo.pub <= 0 ? 'dis' : ''}" data-a="buyback">Aktien zurückkaufen (5 %: ${fmtMoney(S.ipo.price * 1e6 * 0.05 * 1.05)})</button>`;
  } else if (!S.research.done.boerse) h += `<p class="note">🔒 Forschung „Börsenreife“ nötig – und ein Firmenwert von mind. 3 Mio €.</p>`;
  else { const v = companyValue(); if (v < 3e6) h += `<p class="note">Firmenwert ${fmtMoney(v)} – du brauchst mind. 3 Mio €.</p>`; else { h += `<p class="note">Verkaufe einen Teil deiner Firma an der Börse. Firmenwert: ${fmtMoney(v)}.</p><div class="btns">${[0.1, 0.25, 0.4].map(p => `<button class="btn sm" data-a="ipo" data-v="${p}">${p * 100} % → ${fmtMoney(v * p * 0.95)}</button>`).join('')}</div>`; } }
  return h;
}
function fSettings() {
  let h = `<h2>⚙️ Optionen</h2>`;
  h += `<div class="card"><div class="fld" style="margin-top:0"><small>Firmenname</small><input id="setName" maxlength="24" value="${esc(S.company.name)}"></div><button class="btn sm" data-a="rename">Umbenennen</button></div>`;
  h += `<div class="card"><div class="ttl">💾 Spielstand</div><p class="note">Wird automatisch auf diesem Gerät gespeichert. Mit dem Code kannst du ihn auf ein anderes Gerät übertragen.</p><div class="btns"><button class="btn sec sm" data-a="export">Code kopieren</button><button class="btn sec sm" data-a="import">Code laden</button></div></div>`;
  h += `<div class="card"><div class="ttl">🆕 Neues Spiel</div><p class="note">Löscht deinen aktuellen Spielstand.</p><button class="btn red sm" data-a="newgame">Neues Spiel starten</button></div>`;
  h += `<p class="note" style="text-align:center">Imbiss-Imperium · Tag ${S.day} · ${S.stats.days} Tage gespielt</p>`;
  return h;
}

/* ============================================================
   ZAHLEN
   ============================================================ */
function vNums() {
  const tabs = { overview: '📊 Übersicht', market: '🥊 Markt', goals: '🎯 Ziele', ach: '🏅 Erfolge', news: '📰 Nachrichten' };
  let h = `<div class="chips scroll" style="margin-bottom:12px">`;
  for (const k in tabs) h += `<button class="chip ${UI.nums === k ? 'on' : ''}" data-a="nums" data-s="${k}">${tabs[k]}</button>`;
  h += `</div>`;
  return h + { overview: nOverview, market: nMarket, goals: nGoals, ach: nAch, news: nNews }[UI.nums]();
}
function nOverview() {
  const y = S.yday || { rev: 0, cogs: 0, wages: 0, rent: 0, util: 0, other: 0, profit: 0, cust: 0, royalty: 0, retail: 0 };
  const v = companyValue(); const h30 = S.hist.slice(-30); const p30 = h30.reduce((a, x) => a + x.profit, 0);
  let h = `<h2>📊 ${esc(S.company.name)}</h2><div class="kpis k2"><div class="kpi"><small>Firmenwert</small><b>${fmtMoney(v)}</b></div><div class="kpi"><small>Gewinn 30 Tage</small><b class="${p30 >= 0 ? 'grn' : 'red'}">${signMoney(p30)}</b></div><div class="kpi"><small>Filialen</small><b>${ownStores().length}${S.stores.some(s => s.franchise) ? ' + ' + S.stores.filter(s => s.franchise).length + ' 🤝' : ''}</b></div><div class="kpi"><small>Mitarbeiter</small><b>${S.staff.length}</b></div></div>`;
  const hist = S.hist.slice(-90);
  if (hist.length > 2) {
    h += `<h3>Umsatz & Gewinn <span class="r mut" style="font-size:12px">letzte ${hist.length} Tage</span></h3>` + chartSVG([hist.map(x => x.rev), hist.map(x => x.profit)], ['#f4b63c', '#3fbf7f'], { zero: true });
    h += `<div class="legend"><span><i style="background:#f4b63c"></i>Umsatz</span><span><i style="background:#3fbf7f"></i>Gewinn</span></div>`;
    h += `<h3>Kontostand & Firmenwert</h3>` + chartSVG([hist.map(x => x.cash), hist.map(x => x.val)], ['#5aa2e6', '#a77ee8'], { zero: true });
    h += `<div class="legend"><span><i style="background:#5aa2e6"></i>Kasse</span><span><i style="background:#a77ee8"></i>Firmenwert</span></div>`;
    h += `<h3>Gäste pro Tag</h3>` + chartSVG([hist.map(x => x.cust)], ['#e8453c'], { h: 80 });
  }
  h += `<h3>Gewinn & Verlust gestern</h3><table class="pl"><tr><td>Umsatz Filialen</td><td>${fmtMoney(y.rev)}</td></tr>${y.royalty ? `<tr><td>Franchise-Gebühren</td><td>${fmtMoney(y.royalty)}</td></tr>` : ''}${y.retail ? `<tr><td>Supermarkt</td><td>${fmtMoney(y.retail)}</td></tr>` : ''}<tr><td>Wareneinsatz</td><td class="red">−${fmtMoney(y.cogs)}</td></tr><tr><td>Personal</td><td class="red">−${fmtMoney(y.wages)}</td></tr><tr><td>Miete</td><td class="red">−${fmtMoney(y.rent)}</td></tr><tr><td>Nebenkosten</td><td class="red">−${fmtMoney(y.util)}</td></tr><tr><td>Verwaltung, Zinsen, Produktion</td><td class="red">−${fmtMoney(y.other)}</td></tr><tr class="sum"><td>Gewinn</td><td class="${y.profit >= 0 ? 'grn' : 'red'}">${signMoney(y.profit)}</td></tr></table>`;
  // Bestseller
  if (S._sold && Object.keys(S._sold).length) {
    h += `<h3>Bestseller gestern</h3>`; const tot = Object.values(S._sold).reduce((a, b) => a + b, 0);
    for (const [id, n] of Object.entries(S._sold).sort((a, b) => b[1] - a[1]).slice(0, 6)) { const p = S.products.find(x => x.id === +id); if (p) h += lbar(CATS[p.cat].i + ' ' + esc(p.name), n / tot * 100, fmtNum(n)); }
  }
  return h;
}
function nMarket() {
  let h = `<h2>🥊 Marktanteile</h2><p class="sub">Wer hat gestern wie viele Gäste bedient?</p>`;
  for (const c of CITY_KEYS.filter(c => S.cities[c])) {
    const by = {}; let tot = 0;
    for (const st of S.stores) { if (LOCS[st.loc].city !== c || !st.t) continue; const o = st.owner; by[o] = (by[o] || 0) + (st.t.cust || 0); tot += st.t.cust || 0; }
    h += `<div class="card"><div class="ttl">${cityName(c)}</div>`;
    if (!tot) h += `<p class="note">Noch keine Daten.</p>`;
    else {
      h += `<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:8px 0">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([o, n]) => `<i style="width:${n / tot * 100}%;background:${o === 'p' ? S.company.color : COMPETITORS[o].col}"></i>`).join('')}</div>`;
      for (const [o, n] of Object.entries(by).sort((a, b) => b[1] - a[1])) h += lbar((o === 'p' ? S.company.logo + ' ' + esc(S.company.name) : COMPETITORS[o].i + ' ' + COMPETITORS[o].n), n / tot * 100, pct(n / tot * 100), o === 'p' ? 'g' : 'b');
    }
    h += `</div>`;
  }
  h += `<h3>Die Konkurrenz</h3>`;
  for (const ck in S.comps) {
    const cs = S.comps[ck], C = COMPETITORS[ck]; if (!cs.alive) continue; const n = S.stores.filter(s => s.owner === ck).length;
    h += `<div class="card"><div class="row"><div class="ico" style="background:${C.col}">${C.i}</div><div class="grow"><div class="ttl">${C.n}</div><div class="st">${{ billig: 'Billig-Strategie', expansion: 'Expandiert aggressiv', normal: 'Solide Mitte', gesund: 'Gesund & trendy', premium: 'Premium' }[C.strat]} · ${n} Filialen</div></div></div><div style="margin-top:6px">${C.cats.map(c => `<span class="tag">${CATS[c].i} ${CATS[c].n}</span>`).join('')}</div>${lbar('Geschmack', cs.q, Math.round(cs.q))}${lbar('Preisniveau', cs.price * 50, pct(cs.price * 100))}</div>`;
  }
  return h;
}
function nGoals() {
  let h = `<h2>🎯 Ziele</h2><p class="sub">Erreiche Ziele für Belohnungen. Das große Ziel: Firmenwert 25 Mio €.</p>`;
  MISSIONS.forEach((m, i) => {
    const done = i < S.mission, cur = i === S.mission;
    h += `<div class="card ${cur ? 'hl' : ''}" style="${i > S.mission ? 'opacity:.45' : ''}"><div class="row"><div class="ico">${done ? '✅' : cur ? '🎯' : '🔒'}</div><div class="grow"><div class="ttl" style="white-space:normal">${esc(m.n)}</div>${cur && m.hint ? `<div class="st">${esc(m.hint)}</div>` : ''}</div>${m.r ? `<span class="${done ? 'mut' : 'mus'} hd">${fmtMoney(m.r)}</span>` : ''}</div></div>`;
  });
  return h;
}
function nNews() {
  let h = `<h2>📰 Nachrichten</h2>`;
  if (!S.msgs.length) return h + `<div class="empty">Noch nichts passiert.</div>`;
  for (const m of S.msgs) { h += `<div class="li"><div class="ico">${m.i}</div><div style="flex:1;min-width:0"><div class="ttl" style="white-space:normal">${esc(m.t)}</div><div class="st" style="white-space:normal">${esc(m.b)}</div><div class="st">${dateStr(m.d, true)}</div></div></div>`; m.read = true; }
  return h;
}
function sInbox() {
  let h = sHead('🔔', 'Nachrichten', '');
  if (S.pending.length) h += `<button class="btn full" data-a="showPending">❗ ${S.pending.length} Entscheidung${S.pending.length > 1 ? 'en' : ''} offen</button>`;
  if (!S.msgs.length) h += `<div class="empty">Keine Nachrichten.</div>`;
  for (const m of S.msgs.slice(0, 60)) { h += `<div class="li" style="${m.read ? 'opacity:.7' : ''}"><div class="ico">${m.i}</div><div style="flex:1;min-width:0"><div class="ttl" style="white-space:normal">${esc(m.t)}</div><div class="st" style="white-space:normal">${esc(m.b)}</div><div class="st">${dateStr(m.d, true)}</div></div></div>`; }
  setTimeout(() => { S.msgs.forEach(m => m.read = true); renderTop(); }, 50);
  return h;
}
function sWeather() {
  let h = sHead(WEATHER[S.wx[0].w].i, 'Wetter', 'Vorhersage für die nächsten Tage');
  S.wx.forEach((w, i) => { h += `<div class="li"><div class="ico">${WEATHER[w.w].i}</div><div style="flex:1"><div class="ttl">${i === 0 ? 'Heute' : dateStr(S.day + i, true) + ' ' + WDAYS[dateInfo(S.day + i).wd]}</div><div class="st">${WEATHER[w.w].n} · ${w.temp} °C</div></div></div>`; });
  h += `<p class="note">☀️ Sonne & Hitze: volle Badeseen, mehr Getränke und Eis. 🌧️ Regen: weniger Laufkundschaft, Foodtrucks leiden – aber Lieferdienste boomen. ❄️ Kälte: Currywurst & Pommes laufen besser.</p>`;
  return h;
}
function sCityInfo(c) {
  const C = CITIES[c]; let h = sHead('🔒', C.n, fmtNum(C.pop) + ' Einwohner');
  h += `<p class="note">${esc(C.d)}</p><p class="note">Standorte: ${C.locs.map(l => LOCT[l[0]].i + ' ' + l[1]).join(', ')}</p>`;
  h += `<button class="btn full ${S.cash < C.cost ? 'dis' : ''}" data-a="unlock" data-c="${c}">Erschließen für ${fmtMoney(C.cost)}</button>`;
  return h;
}

/* ---------- Diagramm ---------- */
function chartSVG(series, colors, o = {}) {
  const W = 600, H = o.h || 130, pad = 4; let mn = Infinity, mx = -Infinity;
  for (const s of series) for (const v of s) { if (v < mn) mn = v; if (v > mx) mx = v; }
  if (o.zero) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  if (mx === mn) { mx += 1; mn -= 1; }
  const n = Math.max(...series.map(s => s.length)); const X = i => pad + i / (n - 1 || 1) * (W - pad * 2), Y = v => pad + (1 - (v - mn) / (mx - mn)) * (H - pad * 2);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H + 16}" preserveAspectRatio="none">`;
  if (mn < 0 && mx > 0) s += `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="rgba(255,255,255,.2)" stroke-dasharray="4 4"/>`;
  series.forEach((ser, k) => {
    const d = ser.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
    if (k === 0) s += `<path d="${d} L${X(ser.length - 1)} ${Y(Math.max(mn, 0))} L${X(0)} ${Y(Math.max(mn, 0))}Z" fill="${colors[k]}" opacity=".12"/>`;
    s += `<path d="${d}" fill="none" stroke="${colors[k]}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  });
  s += `<text x="${W - 2}" y="12" text-anchor="end" font-size="12" fill="#8f95a3" font-family="Nunito">${fmtMoneyShort(mx)}</text><text x="${W - 2}" y="${H + 12}" text-anchor="end" font-size="12" fill="#8f95a3" font-family="Nunito">${fmtMoneyShort(mn)}</text>`;
  return s + `</svg>`;
}
function fmtMoneyShort(v) { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e6 ? (a / 1e6).toFixed(1) + ' Mio' : a >= 1e4 ? Math.round(a / 1000) + 'k' : Math.round(a)); }

/* ============================================================
   Sheets, Modals, Toasts
   ============================================================ */
function sHead(icon, title, sub) { return `<div class="shead"><div class="ico">${icon}</div><div style="flex:1;min-width:0"><h2>${title}</h2>${sub ? `<div class="st" style="white-space:normal">${sub}</div>` : ''}</div><button class="x" data-a="closeSheet">✕</button></div>`; }
function openSheet(kind, arg, live) { UI.sheet = { kind, arg }; UI.live = !!live; $('#sheetWrap').classList.remove('hidden'); renderSheet(); }
function renderSheet(keepScroll) {
  if (!UI.sheet) return; const b = $('#sheetBody'); const top = b.scrollTop; const { kind, arg } = UI.sheet;
  const html = { loc: sLoc, store: sStore, product: sProduct, hire: sHire, staff: sStaff, assign: sAssign, inbox: sInbox, weather: sWeather, cityInfo: sCityInfo }[kind](arg);
  if (html === undefined) return; b.innerHTML = html; if (keepScroll) b.scrollTop = top; else b.scrollTop = 0;
  if (kind === 'product') bindEditor();
}
function closeSheet() { UI.sheet = null; UI.live = false; $('#sheetWrap').classList.add('hidden'); }
function toast(icon, title, body, cls) {
  const box = $('#toasts'); while (box.children.length >= 2) box.firstChild.remove();
  const el = document.createElement('div'); el.className = 'toast ' + (cls || ''); el.innerHTML = `<span>${icon}</span><div><b>${esc(title)}</b>${body ? `<small>${esc(body)}</small>` : ''}</div>`;
  box.appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3000);
}
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="mbox">${html}</div>`; m.classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
function showPending() {
  const p = S.pending[0]; if (!p) return closeModal();
  modal(`<div class="mi">${p.i}</div><h2>${esc(p.t)}</h2><p>${esc(p.b)}</p><div style="margin-top:14px">${p.choices.map((c, k) => `<button class="btn ${k ? 'sec' : ''} full" data-a="choose" data-k="${k}">${esc(c)}</button>`).join('')}</div>`);
}
function confirmBox(icon, title, text, yes, fn) { UI._confirm = fn; modal(`<div class="mi">${icon}</div><h2>${esc(title)}</h2><p>${text}</p><div class="btns"><button class="btn sec" data-a="closeModal">Abbrechen</button><button class="btn red" data-a="confirmYes">${esc(yes)}</button></div>`); }

/* ---------- Produkt-Editor Bindings ---------- */
function bindEditor() {
  const r = $('#pRange'), n = $('#pName');
  if (r) r.oninput = () => { UI.edit.price = Math.round(+r.value * 10) / 10; updEditorStats(); };
  if (n) n.oninput = () => { UI.edit.name = n.value; };
}
function updEditorStats() {
  const e = UI.edit; const fake = { cat: e.cat, ch: e.ch, price: e.price }; $('#pPrice').textContent = fmtPrice(e.price); const r = $('#pRange'); if (r && Math.abs(+r.value - e.price) > 0.01) r.value = e.price;
  $('#pStats').innerHTML = productStatsHTML(e, prodStats(fake, 'neustadt'), prodRaw(fake));
}
function defaultChoice(cat) { return CATS[cat].slots.map(sl => { let j = sl.o.findIndex(o => !o.res && (o.t || 0) >= 0 && o.n !== 'Ohne'); return j < 0 ? 0 : j; }); }
function suggestName(cat, ch) {
  const C = CATS[cat]; const o = C.slots.map((s, i) => s.o[ch[i]]);
  if (cat === 'pommes') return (o[0].n === 'Süßkartoffel' ? 'Süßkartoffel-' : '') + (o[1].n === 'Wedges' ? 'Wedges' : o[1].n === 'Waffelpommes' ? 'Waffelpommes' : 'Pommes') + (o[4].n !== 'Ohne' && o[4].n !== 'Ketchup' ? ' ' + o[4].n.replace('Hausgemachte ', '') : '');
  if (cat === 'wurst') return (o[0].n.includes('Veggie') ? 'Veggie-' : '') + (o[1].n.includes('Curry') || o[1].n.includes('Mango') ? 'Currywurst' : 'Bratwurst') + (o[1].n.includes('Höllen') ? ' Inferno' : '');
  if (cat === 'burger') return o[1].n.includes('Veggie') ? 'Veggie Burger' : o[1].n.includes('Wagyu') ? 'Wagyu Burger' : o[1].n.includes('Chicken') ? 'Chicken Burger' : o[1].n.includes('Pulled') ? 'Pulled Pork Burger' : (o[2].n !== 'Ohne' ? 'Cheeseburger' : 'Hamburger');
  if (cat === 'wrap') return o[1].n + '-Wrap';
  if (cat === 'salat') return o[0].n.includes('Bowl') ? 'Bowl ' + (o[1].n !== 'Ohne' ? o[1].n : 'Classic') : 'Salat ' + (o[1].n !== 'Ohne' ? o[1].n : 'Natur');
  if (cat === 'getraenke') return o[0].n + ' ' + o[1].n;
  if (cat === 'dessert') return o[0].n + (o[1].n !== 'Ohne' ? ' ' + o[1].n : '');
  return C.n;
}
