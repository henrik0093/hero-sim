'use strict';
/* ============================================================
   IMBISS-IMPERIUM – Ereignisse
   ============================================================ */

function randomOwnStore() { const o = ownStores(); return o.length ? pick(o) : null; }
function ownCities() { return CITY_KEYS.filter(c => S.cities[c]); }
function bestTaste() { let b = 0; for (const c of ownCities()) for (const p of getPS(c)) if (p.kind === 'main') b = Math.max(b, p.taste); return b; }
function ask(ev, i, t, b, choices, data) { S.pending.push({ ev, i, t, b, choices, data: data || {}, d: S.day }); if (typeof onAsk === 'function') onAsk(); }

const EVENTS = {
  stadtfest: {
    w: 6, cond: () => true,
    run() {
      const c = pick(ownCities()); const L = pick(cityLocs(c).filter(l => ['altstadt', 'einkauf', 'see', 'hafen', 'wohn'].includes(l.type)));
      if (!L) return; const days = irnd(2, 4); S.effects.push({ kind: 'traffic', loc: L.id, mul: 2.3, days: days + 1 });
      msg('🎪', 'Stadtfest: ' + L.name, days + ' Tage Fest in ' + L.name + ' (' + CITIES[c].n + ') – mehr als doppelt so viele Leute! Perfekt für Foodtrucks.');
    } },
  konzert: {
    w: 3, cond: () => true,
    run() {
      const c = pick(ownCities()); const L = pick(cityLocs(c).filter(l => ['stadion', 'kiez'].includes(l.type))); if (!L) return;
      S.effects.push({ kind: 'traffic', loc: L.id, mul: 3.5, days: 2 });
      msg('🎸', 'Großes Konzert', 'Morgen steigt ein Konzert bei ' + L.name + ' (' + CITIES[c].n + '). Dreifacher Andrang erwartet!');
    } },
  baustelle: {
    w: 4, cond: () => ownStores().length > 0,
    run() {
      const st = randomOwnStore(); if (!st || FORMATS[st.fmt].mobile) return; const d = irnd(8, 20);
      S.effects.push({ kind: 'traffic', loc: st.loc, mul: 0.6, days: d });
      msg('🚧', 'Baustelle vor ' + st.name, 'Die Stadt reißt ' + d + ' Tage lang die Straße auf. Weniger Laufkundschaft.');
    } },
  kontrolle: {
    w: 6, cond: () => ownStores().length > 0,
    run() {
      const st = randomOwnStore(); if (!st) return;
      if (st.hyg >= 55) { st.rep = Math.min(100, st.rep + 3); msg('✅', 'Lebensmittelkontrolle bestanden', st.name + ' war blitzsauber (Hygiene ' + Math.round(st.hyg) + '). Gute Presse!'); }
      else {
        const fine = Math.round((60 - st.hyg) * 150 + 1000); S.cash -= fine; st.rep = Math.max(0, st.rep - 10);
        const close = st.hyg < 35 ? irnd(2, 4) : 0; st.closed = Math.max(st.closed, close);
        msg('🚨', 'Kontrolle durchgefallen!', st.name + ': Hygiene nur ' + Math.round(st.hyg) + '. Bußgeld ' + fmtMoney(fine) + (close ? ' und ' + close + ' Tage geschlossen!' : '.') + ' Tipp: Hygiene-Station ausbauen, nicht überlasten.');
      }
    } },
  influencer: {
    w: 3, cond: () => ownStores().length > 0 && S.cash > 4000,
    run() {
      const st = randomOwnStore(); const nick = pick(['@FrittenFee', '@BurgerBernd', '@CurryQueen', '@FoodieFranzi', '@ImbissKalle']); const fee = irnd(15, 40) * 100;
      ask('influencer', '🤳', nick + ' will dich testen', nick + ' (82.000 Follower) möchte ' + st.name + ' in einem Video vorstellen und verlangt ' + fmtMoney(fee) + '. Wenn das Essen gut ist, wird das riesig. Wenn nicht…', ['Zahlen (' + fmtMoney(fee) + ')', 'Ablehnen'], { st: st.id, fee, nick });
    },
    choose(d, k) {
      if (k !== 0) return 'Abgelehnt.'; S.cash -= d.fee; const st = storeById(d.st); const c = st ? LOCS[st.loc].city : 'neustadt';
      if (bestTaste() + rnd(-8, 8) >= 45) { S.aw.p[c] = Math.min(100, (S.aw.p[c] || 0) + 7); if (st) st.rep = Math.min(100, st.rep + 6); return d.nick + ' ist begeistert! +7 % Bekanntheit in ' + CITIES[c].n + '.'; }
      S.aw.p[c] = Math.min(100, (S.aw.p[c] || 0) + 2); if (st) st.rep = Math.max(0, st.rep - 8); return d.nick + ' fand es „naja…“. Ein bisschen bekannter, aber der Ruf leidet.';
    } },
  fleischskandal: {
    w: 2, cond: () => S.day > 40,
    run() { S.effects.push({ kind: 'tag', tag: 'fleisch', add: -0.5, days: 18 }, { kind: 'tag', tag: 'veggie', add: 0.3, days: 18 }); msg('🥩', 'Fleischskandal in den Nachrichten', 'Ein Großschlachthof ist in Verruf geraten. 18 Tage lang meiden viele Leute Fleisch – Veggie-Gerichte sind gefragt.'); } },
  veggietrend: {
    w: 2, cond: () => S.day > 60,
    run() { S.effects.push({ kind: 'tag', tag: 'trend', add: 0.25, days: 30 }); msg('📈', 'Neuer Food-Trend', 'Alle reden über „neue Sachen“. 30 Tage lang sind Trend-Gerichte besonders beliebt.'); } },
  kartoffelengpass: {
    w: 3, cond: () => true,
    run() { S.effects.push({ kind: 'cost', g: 'gemuese', mul: 1.5, days: 20 }); msg('🥔', 'Kartoffel-Engpass', 'Missernte! Kartoffeln & Gemüse kosten 20 Tage lang 50 % mehr.' + (S.prod.kartoffelhof ? ' Dein Kartoffelhof federt das etwas ab.' : '')); } },
  fleischbillig: {
    w: 2, cond: () => true,
    run() { S.effects.push({ kind: 'cost', g: 'fleisch', mul: 0.8, days: 20 }); msg('📉', 'Fleischpreise fallen', '20 Tage lang ist Fleisch 20 % günstiger. Gute Zeit für Burger & Wurst.'); } },
  defekt: {
    w: 4, cond: () => ownStores().length > 0,
    run() {
      const st = randomOwnStore(); if (!st) return; const fix = irnd(8, 18) * 100;
      ask('defekt', '🔧', 'Fritteuse kaputt in ' + st.name, 'Die Fritteuse hat den Geist aufgegeben. Ohne Reparatur läuft die Küche 4 Tage nur mit halber Kraft.', ['Sofort reparieren (' + fmtMoney(fix) + ')', 'Warten'], { st: st.id, fix });
    },
    choose(d, k) { const st = storeById(d.st); if (!st) return ''; if (k === 0) { S.cash -= d.fix; return 'Repariert – läuft wieder!'; } S.effects.push({ kind: 'cap', store: st.id, mul: 0.5, days: 4 }); return 'Die Küche läuft 4 Tage auf halber Kraft.'; } },
  hitzewelle: {
    w: 3, cond: () => [5, 6, 7].includes(dateInfo(S.day).month),
    run() { S.effects.push({ kind: 'weather', w: 'hitze', from: S.day + 1, len: 5 }); genWeather(); msg('🔥', 'Hitzewelle angekündigt', '5 Tage über 30 Grad! Getränke, Eis & Salate laufen – heißes Essen weniger. Klimaanlagen lohnen sich.'); } },
  streik: {
    w: 4, cond: () => ownStores().some(st => { const sf = staffOf(st).filter(x => x.role !== 'chef'); return sf.length >= 3 && sf.reduce((a, x) => a + x.morale, 0) / sf.length < 35; }),
    run() {
      const st = ownStores().find(st => { const sf = staffOf(st).filter(x => x.role !== 'chef'); return sf.length >= 3 && sf.reduce((a, x) => a + x.morale, 0) / sf.length < 35; });
      ask('streik', '✊', 'Streik in ' + st.name + '!', 'Das Team ist sauer und legt die Arbeit nieder. Es fordert 12 % mehr Lohn.', ['Lohn +12 % für alle dort', 'Hart bleiben (3 Tage zu)'], { st: st.id });
    },
    choose(d, k) {
      const st = storeById(d.st); if (!st) return '';
      if (k === 0) { for (const x of staffOf(st)) if (x.role !== 'chef') { x.wage = Math.round(x.wage * 1.12); x.morale = Math.min(100, x.morale + 25); } return 'Einigung erzielt. Alle sind zufrieden.'; }
      st.closed = 3; for (const x of staffOf(st)) if (x.role !== 'chef') x.morale = Math.max(0, x.morale - 5); return 'Die Filiale bleibt 3 Tage zu.';
    } },
  konkurrenzaktion: {
    w: 3, cond: () => Object.values(S.comps).some(c => c.alive),
    run() { const ck = pick(Object.keys(S.comps).filter(k => S.comps[k].alive)); S.comps[ck].discount = 14; msg(COMPETITORS[ck].i, COMPETITORS[ck].n + ': Rabattwochen', COMPETITORS[ck].n + ' wirbt 14 Tage mit 15 % Rabatt auf alles.'); } },
  tvbericht: {
    w: 2, cond: () => ownStores().length >= 2,
    run() {
      const c = pick(ownCities()); const sts = brandStores().filter(s => LOCS[s.loc].city === c); if (!sts.length) return; const avg = sts.reduce((a, s) => a + s.rep, 0) / sts.length;
      if (avg >= 55) { S.aw.p[c] = Math.min(100, (S.aw.p[c] || 0) + 5); msg('📺', 'Lokalfernsehen berichtet', 'Ein netter Bericht über ' + S.company.name + ' im Regionalfernsehen: +5 % Bekanntheit in ' + CITIES[c].n + '.'); }
      else { for (const s of sts) s.rep = Math.max(0, s.rep - 4); msg('📺', 'Kritischer TV-Bericht', 'Das Regionalfernsehen berichtet über mäßige Bewertungen deiner Läden in ' + CITIES[c].n + '. Ruf −4.'); }
    } },
  investor: {
    w: 1.5, cond: () => S.investor === 0 && S.day > 20 && S.day < 400,
    run() {
      const amt = Math.round((20000 + companyValue() * 0.12) / 1000) * 1000;
      ask('investor', '💼', 'Business Angel', 'Eine Investorin bietet dir ' + fmtMoney(amt) + ' – sofort. Dafür will sie für immer 6 % von jedem Tagesgewinn.', ['Annehmen', 'Ablehnen'], { amt });
    },
    choose(d, k) { if (k !== 0) { S.investor = -1; return 'Du bleibst unabhängig.'; } S.cash += d.amt; S.investor = 0.06; return fmtMoney(d.amt) + ' sind auf dem Konto. Ab jetzt gehen 6 % vom Gewinn an die Investorin.'; } },
  diebstahl: {
    w: 5, cond: () => S.staff.some(x => x.traits.includes('langfinger') && x.store),
    run() {
      const x = pick(S.staff.filter(x => x.traits.includes('langfinger') && x.store)); const loss = irnd(3, 15) * 100; S.cash -= loss;
      ask('diebstahl', '🕵️', 'Geld fehlt in der Kasse', 'In ' + (storeById(x.store) || {}).name + ' fehlen ' + fmtMoney(loss) + '. Die Kamera zeigt: ' + x.name + ' war es.', ['Fristlos kündigen', 'Abmahnung'], { id: x.id });
    },
    choose(d, k) {
      const x = S.staff.find(s => s.id === d.id); if (!x) return '';
      if (k === 0) { S.staff.splice(S.staff.indexOf(x), 1); return x.name + ' ist raus.'; }
      if (chance(0.5)) x.traits = x.traits.filter(t => t !== 'langfinger'); x.morale -= 15; return 'Abmahnung erteilt. Mal sehen, ob es hilft…';
    } },
  radio: {
    w: 2, cond: () => S.cash > 3000,
    run() { const c = pick(ownCities()); ask('radio', '📻', 'Radio-Gewinnspiel', 'Radio ' + CITIES[c].n + ' sucht einen Sponsor für das Sommer-Gewinnspiel. Kosten 2.500 €, dafür wird dein Laden eine Woche lang ständig erwähnt.', ['Sponsern', 'Nein danke'], { c }); },
    choose(d, k) { if (k !== 0) return ''; S.cash -= 2500; S.aw.p[d.c] = Math.min(100, (S.aw.p[d.c] || 0) + 4); return '+4 % Bekanntheit in ' + CITIES[d.c].n + '.'; } },
  mietsteigerung: {
    w: 2, cond: () => ownStores().some(s => !FORMATS[s.fmt].mobile) && S.day > 90,
    run() { const st = pick(ownStores().filter(s => !FORMATS[s.fmt].mobile)); S.rentMod[st.loc] = (S.rentMod[st.loc] || 1) * 1.15; msg('🏠', 'Mieterhöhung', 'Der Vermieter in ' + st.name + ' erhöht die Miete um 15 % (jetzt ' + fmtMoney(storeRent(st)) + '/Tag).'); } },
  franchiseaerger: {
    w: 3, cond: () => S.stores.some(s => s.franchise),
    run() { const st = pick(S.stores.filter(s => s.franchise)); st.rep = Math.max(0, st.rep - 15); st.hyg = 30; msg('😤', 'Ärger mit Franchise-Nehmer', 'Der Franchise-Laden in ' + st.name + ' spart an allem. Schlechte Bewertungen färben auf deine Marke ab.'); for (const s of brandStores()) if (LOCS[s.loc].city === LOCS[st.loc].city) s.rep = Math.max(0, s.rep - 1.5); } },
  mitarbeiterpreis: {
    w: 2, cond: () => S.staff.length > 3,
    run() { const x = pick(S.staff.filter(x => x.role !== 'chef')); if (!x) return; ask('mitarbeiterpreis', '📨', 'Abwerbeversuch', COMPETITORS[pick(Object.keys(COMPETITORS))].n + ' will ' + x.name + ' (Können ' + Math.round(x.skill) + ') abwerben. Ein Gegenangebot (+20 % Lohn) hält die Person.', ['Gegenangebot (+20 %)', 'Ziehen lassen'], { id: x.id }); },
    choose(d, k) { const x = S.staff.find(s => s.id === d.id); if (!x) return ''; if (k === 0) { x.wage = Math.round(x.wage * 1.2); x.morale = Math.min(100, x.morale + 20); return x.name + ' bleibt.'; } S.staff.splice(S.staff.indexOf(x), 1); return x.name + ' ist gegangen.'; } },
};

function eventsDaily(ctx) {
  // Goldene Fritte (jährlich 15. Oktober)
  const di = ctx.di;
  if (di.month === 9 && di.dom === 15 && ownStores().length) {
    const bt = bestTaste();
    if (bt >= 58) { S.stats.awards = (S.stats.awards || 0) + 1; for (const c of ownCities()) S.aw.p[c] = Math.min(100, (S.aw.p[c] || 0) + 6); S.cash += 10000; msg('🏆', 'Die Goldene Fritte!', 'Dein bestes Gericht (Geschmack ' + Math.round(bt) + ') gewinnt den Branchenpreis „Goldene Fritte“: 10.000 € Preisgeld und +6 % Bekanntheit überall!'); }
    else msg('🏆', 'Goldene Fritte verliehen', 'Leider ging der Preis an jemand anderen. Für eine Chance brauchst du ein Gericht mit Geschmack 58+.');
  }
  // Spieltag-Hinweis
  for (const c of ownCities()) for (const L of cityLocs(c)) if (L.type === 'stadion' && isMatchDay(L.id, S.day + 1) && brandStores().some(s => FORMATS[s.fmt].mobile)) msg('⚽', 'Morgen Heimspiel!', 'Morgen ist Fußball im ' + L.name + ' (' + CITIES[c].n + '). Siebenfacher Andrang – stell einen Foodtruck hin!');
  if (S.day < 5 || !chance(0.16)) return;
  const pool = {}; for (const k in EVENTS) if (EVENTS[k].cond()) pool[k] = EVENTS[k].w;
  if (!Object.keys(pool).length) return;
  EVENTS[wpick(pool)].run();
}
function resolvePending(idx, k) {
  const p = S.pending[idx]; if (!p) return '';
  S.pending.splice(idx, 1);
  const r = EVENTS[p.ev].choose(p.data, k) || '';
  if (r) msg(p.i, p.t, r);
  return r;
}
