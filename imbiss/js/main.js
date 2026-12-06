'use strict';
/* ============================================================
   IMBISS-IMPERIUM – Steuerung & Spielschleife
   ============================================================ */

const DAY_MS = [0, 2400, 1100, 420];
let acc = 0, lastT = 0, prevSpeed = 1;

function onMsg(m) {
  if (!document.getElementById('app') || $('#app').classList.contains('hidden')) return;
  const good = m.mission || m.ach || /fertig|bestanden|erreicht|Übernahme|Goldene|Willkommen in/.test(m.t);
  const bad = /pleite|Insolvenz|durchgefallen|gekündigt|Minus|Streik|Kritisch|Preiskampf/.test(m.t);
  if (S && S.speed >= 3 && !good && !bad) return; // bei Vollgas nur Wichtiges
  toast(m.i, m.t, m.b, good ? 'good' : bad ? 'bad' : '');
}
function onAsk() { }

function setSpeed(v) { S.speed = v; if (v > 0) prevSpeed = v; renderTop(); }
function tick(t) {
  const dt = Math.min(250, t - (lastT || t)); lastT = t;
  if (S && !S.over && S.speed > 0 && !$('#app').classList.contains('hidden') && $('#modal').classList.contains('hidden')) {
    acc += dt; const len = DAY_MS[S.speed];
    if (acc >= len) { acc = 0; nextDay(); }
    $('#dayBar').style.width = (acc / len * 100) + '%';
  }
  requestAnimationFrame(tick);
}
function nextDay() {
  simulateDay(); render(); floatProfits(); save();
  if (S.over) { gameOver(); return; }
  if (S.pending.length) { showPending(); }
}
function gameOver() {
  S.speed = 0; save();
  modal(`<div class="mi">💀</div><h2>Insolvenz!</h2><p>${esc(S.company.name)} ist pleite. Du hast ${S.stats.days} Tage durchgehalten und insgesamt ${fmtMoney(S.stats.totalRev)} Umsatz gemacht.</p><button class="btn full" data-a="newgame2">Neues Spiel</button>`);
}

/* ---------- Aktionen ---------- */
const A = {
  noop() { },
  tab(d) { UI.tab = d.t; if (d.s) { if (d.t === 'firm') UI.firm = d.s; if (d.t === 'nums') UI.nums = d.s; } closeSheet(); $('#view').scrollTop = 0; render(); },
  firm(d) { UI.firm = d.s; $('#view').scrollTop = 0; render(); },
  nums(d) { UI.nums = d.s; $('#view').scrollTop = 0; render(); },
  speed(d) { setSpeed(+d.v); },
  weather() { openSheet('weather'); },
  inbox() { openSheet('inbox'); },
  city(d) { UI.city = d.c; render(); },
  cityM(d) { UI.city = d.c; render(); },
  cityInfo(d) { openSheet('cityInfo', d.c); },
  overlay() { UI.overlay = UI.overlay === 'traffic' ? 'none' : 'traffic'; render(); },
  loc(d) { openSheet('loc', d.id, true); },
  open(d) {
    const F = FORMATS[d.f];
    confirmBox(F.i, F.n + ' eröffnen?', `In <b>${esc(LOCS[d.id].name)}</b> für <b>${fmtMoney(F.cost)}</b>. Danach brauchst du Personal!`, 'Eröffnen', () => {
      const r = openStore(d.id, d.f);
      if (typeof r === 'string') return toast('⚠️', r);
      toast('🎉', F.n + ' eröffnet!', 'Teile jetzt Personal ein.', 'good');
      if (staffOf(r).length === 0) { UI.hireStore = r.id; openSheet('store', r.id, true); } else openSheet('store', r.id, true);
      render();
    });
  },
  truckHere(d) { const st = storeById(+d.id); if (moveTruck(st, d.l)) { toast('🚚', 'Truck fährt nach ' + LOCS[d.l].name); render(); renderSheet(true); } },
  franchise(d) { const r = grantFranchise(d.id); if (r !== true) toast('⚠️', r); render(); renderSheet(true); },
  store(d) { openSheet('store', +d.id, true); },
  hours(d) { storeById(+d.id).hours = d.h; renderSheet(true); },
  hireFor(d) { UI.hireStore = d.id ? +d.id : null; openSheet('hire'); },
  assignTo(d) { openSheet('assign', +d.id); },
  upg(d) { const st = storeById(+d.id); const r = upgradeEq(st, d.k); if (r !== true) toast('⚠️', r); else toast(EQUIP[d.k].i, EQUIP[d.k].n + ' ausgebaut!', '', 'good'); render(); renderSheet(true); },
  sell(d) { const st = storeById(+d.id); confirmBox('🏚️', 'Filiale schließen?', `${esc(st.name)} wird aufgegeben. Du bekommst ${fmtMoney(st.inv * 0.35)} für die Einrichtung. Das Personal bleibt ohne Filiale im Team.`, 'Schließen', () => { sellStore(st); closeSheet(); render(); }); },
  newProd() { const cat = 'pommes'; UI.edit = { id: null, cat, ch: defaultChoice(cat), price: CATS[cat].ref, name: '' }; UI.edit.name = suggestName(cat, UI.edit.ch); openSheet('product'); },
  editProd(d) { const p = S.products.find(x => x.id === +d.id); UI.edit = { id: p.id, cat: p.cat, ch: p.ch.slice(), price: p.price, name: p.name }; openSheet('product'); },
  eCat(d) { const auto = !UI.edit.name || UI.edit.name === suggestName(UI.edit.cat, UI.edit.ch); UI.edit.cat = d.c; UI.edit.ch = defaultChoice(d.c); UI.edit.price = CATS[d.c].ref; if (auto) UI.edit.name = suggestName(d.c, UI.edit.ch); renderSheet(true); },
  eOpt(d) { const auto = !UI.edit.name || UI.edit.name === suggestName(UI.edit.cat, UI.edit.ch); UI.edit.ch[+d.i] = +d.j; if (auto) UI.edit.name = suggestName(UI.edit.cat, UI.edit.ch); renderSheet(true); },
  ePrice(d) { UI.edit.price = Math.max(0.5, Math.round((UI.edit.price + +d.d) * 10) / 10); updEditorStats(); },
  eSave() {
    const e = UI.edit; const name = (e.name || '').trim() || suggestName(e.cat, e.ch);
    if (e.id) { const p = S.products.find(x => x.id === e.id); Object.assign(p, { cat: e.cat, ch: e.ch.slice(), price: e.price, name }); recalcProducts(); toast(CATS[e.cat].i, 'Gespeichert', name, 'good'); }
    else {
      if (S.products.length >= 18) return toast('⚠️', 'Speisekarte voll', 'Maximal 18 Gerichte. Lösche erst eins.');
      addProduct(e.cat, e.ch, e.price, name); checkMissions(); toast(CATS[e.cat].i, 'Neu im Menü!', name, 'good');
      const anyCan = ownStores().some(st => canServeCat(st, e.cat)); if (ownStores().length && !anyCan && CATS[e.cat].eq) toast('ℹ️', 'Ausstattung fehlt', 'Keine Filiale hat eine ' + EQUIP[CATS[e.cat].eq].n + '. Kauf sie in der Filiale.');
    }
    closeSheet(); render();
  },
  eToggle() { const p = S.products.find(x => x.id === UI.edit.id); p.active = !p.active; recalcProducts(); closeSheet(); render(); },
  eDup() { const e = UI.edit; UI.edit = { id: null, cat: e.cat, ch: e.ch.slice(), price: e.price, name: e.name + ' 2' }; renderSheet(); },
  eDel() { const id = UI.edit.id; confirmBox('🗑', 'Gericht löschen?', 'Es verschwindet von der Speisekarte.', 'Löschen', () => { S.products = S.products.filter(p => p.id !== id); recalcProducts(); closeSheet(); render(); }); },
  staff(d) { openSheet('staff', +d.id, true); },
  hireRole(d) { UI.hireRole = d.r; renderSheet(); },
  hire(d) {
    let target = UI.hireStore; if (target) { const st = storeById(target); if (!st || staffOf(st).length >= FORMATS[st.fmt].maxStaff) target = null; }
    const x = hire(+d.id, UI.hireRole, target); if (x) toast(ROLES[x.role].i, x.name + ' eingestellt!', target ? 'Arbeitet in ' + storeById(target).name : 'Noch ohne Filiale – im Team zuweisen.', 'good');
    renderSheet(true); render();
  },
  headhunter() { if (S.cash < 3000) return; S.cash -= 3000; S.cand[UI.hireRole] = [0, 1, 2].map(() => genCandidate(UI.hireRole, true)).concat(S.cand[UI.hireRole] || []).slice(0, 6); renderSheet(); render(); },
  wage(d) { const x = S.staff.find(s => s.id === +d.id); x.wage = Math.max(30, Math.round(x.wage * (1 + +d.d))); if (+d.d < 0) x.morale = Math.max(0, x.morale - 12); renderSheet(true); render(); },
  bonus(d) { const x = S.staff.find(s => s.id === +d.id); if (S.cash < 250) return; S.cash -= 250; x.morale = Math.min(100, x.morale + 12); x.boost = 10; toast('🎁', x.name + ' freut sich!', '', 'good'); renderSheet(true); render(); },
  train(d) { const x = S.staff.find(s => s.id === +d.id); const c = S.research.done.akademie ? 900 : 1800, g = S.research.done.akademie ? 10 : 6; if (S.cash < c) return; S.cash -= c; x.skill = Math.min(100, x.skill + g); x.pot = Math.max(x.pot, x.skill); x.morale = Math.min(100, x.morale + 4); x.wage = Math.round(x.wage * 1.03); toast('📚', x.name + ' geschult', 'Können jetzt ' + Math.round(x.skill), 'good'); renderSheet(true); render(); },
  assign(d) { const x = S.staff.find(s => s.id === +d.id); x.store = d.s ? +d.s : null; if (d.back) openSheet('store', +d.back, true); else renderSheet(true); render(); },
  fire(d) { const x = S.staff.find(s => s.id === +d.id); confirmBox('👋', x.name + ' kündigen?', 'Abfindung: ' + fmtMoney(x.wage * 10) + '. Die Stimmung im Team sinkt etwas.', 'Kündigen', () => { S.cash -= x.wage * 10; for (const o of S.staff) if (o.store === x.store && o !== x) o.morale = Math.max(0, o.morale - 6); S.staff.splice(S.staff.indexOf(x), 1); closeSheet(); render(); }); },
  camp(d) { if (startCampaign(d.k, UI.city)) toast(CAMPAIGNS[d.k].i, CAMPAIGNS[d.k].n + ' gestartet', '', 'good'); render(); },
  lab() { const c = [20000, 60000, 150000][S.lab]; if (S.cash < c || S.lab >= 3) return; S.cash -= c; S.lab++; toast('🧪', 'Testküche ausgebaut', 'Forschung jetzt ' + (100 + S.lab * 50) + ' % schnell', 'good'); render(); },
  research(d) { if (startResearch(d.k)) toast(RESEARCH[d.k].i, 'Forschung gestartet', RESEARCH[d.k].n, 'good'); render(); },
  supp(d) { S.suppliers[d.g] = d.k; recalcProducts(); render(); },
  zk(d) { if (buildZK(d.c)) toast('🏭', 'Zentralküche in ' + cityName(d.c), '', 'good'); render(); },
  prod(d) { if (buildProd(d.k)) toast(PRODUCTION[d.k].i, PRODUCTION[d.k].n + ' gebaut!', '', 'good'); render(); },
  retail(d) { if (launchRetail(d.k)) toast(RETAIL[d.k].i, RETAIL[d.k].n + ' im Regal!', '', 'good'); render(); },
  unlock(d) { if (unlockCity(d.c)) { UI.city = d.c; UI.tab = 'map'; closeSheet(); } render(); },
  borrow(d) { if (borrow(+d.v)) toast('🏦', 'Kredit erhalten', fmtMoney(+d.v)); render(); },
  repay(d) { if (repay(+d.v)) toast('🏦', 'Getilgt', ''); render(); },
  buyS(d) { if (buyShares(d.k)) toast('📈', 'Aktien gekauft', COMPETITORS[d.k].n + ': ' + Math.round(S.comps[d.k].own * 100) + ' %'); render(); },
  sellS(d) { if (sellShares(d.k)) toast('📉', 'Aktien verkauft', ''); render(); },
  takeover(d) { const C = COMPETITORS[d.k]; confirmBox('🏆', C.n + ' übernehmen?', `Kosten: <b>${fmtMoney(takeoverCost(d.k))}</b>. Alle Filialen werden deine.`, 'Übernehmen!', () => { takeover(d.k); render(); }); },
  buyback() { if (buyback()) toast('📈', 'Aktien zurückgekauft', ''); render(); },
  ipo(d) { confirmBox('🔔', 'Börsengang?', `Du verkaufst ${+d.v * 100} % deiner Firma. Danach wollen Aktionäre Dividenden.`, 'Ab an die Börse!', () => { ipo(+d.v); render(); }); },
  rename() { const v = $('#setName').value.trim(); if (v) { S.company.name = v; save(); render(); toast('✏️', 'Umbenannt', v); } },
  export() { const code = exportSave(); if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => toast('📋', 'Code kopiert', 'Auf dem anderen Gerät unter „Code laden“ einfügen.'), () => prompt('Spielstand-Code:', code)); else prompt('Spielstand-Code:', code); },
  import() { const c = prompt('Spielstand-Code einfügen:'); if (c) { if (importSave(c)) { toast('💾', 'Spielstand geladen', ''); render(); } else toast('⚠️', 'Ungültiger Code'); } },
  newgame() { confirmBox('🆕', 'Wirklich neu anfangen?', 'Dein aktueller Spielstand wird gelöscht.', 'Neues Spiel', () => { localStorage.removeItem(SAVE_KEY); closeModal(); showStart(); }); },
  newgame2() { localStorage.removeItem(SAVE_KEY); closeModal(); showStart(); },
  showPending() { closeSheet(); showPending(); },
  choose(d) { const r = resolvePending(0, +d.k); closeModal(); if (S.pending.length) showPending(); render(); },
  closeSheet() { closeSheet(); render(); },
  closeModal() { closeModal(); },
  confirmYes() { const f = UI._confirm; UI._confirm = null; closeModal(); if (f) f(); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a],[data-stop]'); if (!el || el.dataset.stop) return;
  const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
});

/* ---------- Startbildschirm ---------- */
const NG = { name: '', logo: '🍟', color: COLORS[0], diff: 'normal' };
function showStart() {
  $('#app').classList.add('hidden'); const has = !!localStorage.getItem(SAVE_KEY);
  const el = $('#start'); el.classList.remove('hidden');
  let h = `<div class="sbox"><div class="title"><div class="em">🍟🌭🍔</div><h1>Imbiss-Imperium</h1><p>Von der Pommesbude zum Fast-Food-Konzern</p></div>`;
  if (has) h += `<button class="btn full" data-a="sContinue" style="font-size:17px;padding:15px">▶ Weiterspielen</button><div class="sep" style="margin:20px 0"></div><h3>Oder neu starten</h3>`;
  h += `<div class="fld"><small>Name deiner Firma</small><input id="ngName" maxlength="24" placeholder="z. B. Frittenwerk" value="${esc(NG.name)}"></div>`;
  h += `<div class="fld"><small>Logo</small><div class="pickrow">${LOGOS.map(l => `<button class="pk ${NG.logo === l ? 'on' : ''}" data-a="sLogo" data-v="${l}">${l}</button>`).join('')}</div></div>`;
  h += `<div class="fld"><small>Markenfarbe</small><div class="pickrow">${COLORS.map(c => `<button class="pk col ${NG.color === c ? 'on' : ''}" style="background:${c}" data-a="sCol" data-v="${c}"></button>`).join('')}</div></div>`;
  h += `<div class="fld"><small>Schwierigkeit</small><div class="chips">${[['leicht', 'Leicht · 60.000 €'], ['normal', 'Normal · 30.000 €'], ['schwer', 'Schwer · 15.000 €']].map(([k, n]) => `<button class="chip ${NG.diff === k ? 'on' : ''}" data-a="sDiff" data-v="${k}">${n}</button>`).join('')}</div></div>`;
  h += `<button class="btn full ${has ? 'sec' : ''}" data-a="sNew" style="font-size:17px;padding:15px;margin-top:18px">🚀 Neues Spiel starten</button>`;
  h += `<p class="note" style="text-align:center;margin-top:18px">Eröffne Buden, Foodtrucks & Restaurants · erfinde Rezepte · stell Personal ein · forsche · expandiere in neue Städte · schluck die Konkurrenz an der Börse.</p></div>`;
  el.innerHTML = h;
  const inp = $('#ngName'); if (inp) inp.oninput = () => NG.name = inp.value;
}
Object.assign(A, {
  sLogo(d) { NG.logo = d.v; showStart(); },
  sCol(d) { NG.color = d.v; showStart(); },
  sDiff(d) { NG.diff = d.v; showStart(); },
  sNew() {
    const name = (NG.name || '').trim() || 'Frittenwerk';
    newGame({ name, logo: NG.logo, color: NG.color, diff: NG.diff }); S.speed = 0; save(); startGame();
    modal(`<div class="mi">${NG.logo}</div><h2>Willkommen, ${esc(name)}!</h2><p style="text-align:left">Du startest mit <b>${fmtMoney(S.cash)}</b> in Neustadt. So geht's los:</p>
    <p style="text-align:left;margin-top:8px">🗺️ <b>Karte:</b> Tippe einen Stadtteil an und eröffne eine Imbissbude. Achte auf Laufkundschaft, Miete und Zielgruppen.<br>
    ⭐ <b>Du arbeitest selbst mit</b> – für mehr Gäste brauchst du Köche (Küche) und Verkauf (Theke).<br>
    🍟 <b>Menü:</b> Erfinde bessere Rezepte und finde den richtigen Preis.<br>
    🔬 <b>Firma:</b> Forschen, werben, Lieferanten wählen, neue Städte.<br>
    ▶ <b>Zeit:</b> Oben läuft die Zeit – pausieren und vorspulen jederzeit.</p>
    <button class="btn full" data-a="closeModal">Los geht's!</button>`);
  },
  sContinue() { if (load()) { if (S.speed === 0) S.speed = 1; startGame(); } else toast('⚠️', 'Spielstand defekt'); },
});
function startGame() {
  $('#start').classList.add('hidden'); $('#app').classList.remove('hidden');
  UI.tab = 'map'; UI.city = 'neustadt'; render();
  if (S.pending.length) showPending();
  if (S.over) gameOver();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
showStart();
requestAnimationFrame(tick);
