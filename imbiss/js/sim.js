'use strict';
/* ============================================================
   IMBISS-IMPERIUM – Simulation
   ============================================================ */

let S = null;
const SAVE_KEY = 'imbiss-imperium-v1';

/* ---------- Helfer ---------- */
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;
function wpick(obj) { let t = 0; for (const k in obj) t += obj[k]; let r = Math.random() * t; for (const k in obj) { r -= obj[k]; if (r <= 0) return k; } return Object.keys(obj)[0]; }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
const fmtMoney = (v, dec) => {
  const neg = v < 0; v = Math.abs(v); let s;
  if (v >= 1e9) s = (v / 1e9).toFixed(2).replace('.', ',') + ' Mrd';
  else if (v >= 1e6) s = (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace('.', ',') + ' Mio';
  else s = (dec ? v.toFixed(2) : Math.round(v).toString()).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '−' : '') + s + ' €';
};
const fmtNum = v => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const fmtPrice = v => v.toFixed(2).replace('.', ',') + ' €';

/* ---------- Standorte (statisch) ---------- */
const LOCS = {};
(function buildLocs() {
  for (const ck of CITY_KEYS) {
    const c = CITIES[ck];
    c.locs.forEach(([type, name], i) => {
      const id = ck + '-' + i, t = LOCT[type], v = 0.85 + hash(id) * 0.3;
      LOCS[id] = { id, city: ck, type, name, cell: c.cells[i], traffic: Math.round(t.traffic * c.tMul * v / 10) * 10, rent: Math.round(t.rent * c.rMul * (0.9 + hash(id + 'r') * 0.2)), slots: t.slots };
    });
  }
})();
const cityLocs = c => Object.values(LOCS).filter(l => l.city === c);

/* ---------- Datum ---------- */
function dateInfo(day) {
  const abs = day + 59; // Start: 1. März
  const year = 1 + Math.floor(abs / 365); let doy = abs % 365, m = 0;
  while (doy >= MDAYS[m]) { doy -= MDAYS[m]; m++; }
  return { year, month: m, dom: doy + 1, wd: day % 7, doy: abs % 365 };
}
const dateStr = (day, short) => { const d = dateInfo(day); return short ? `${d.dom}.${d.month + 1}.` : `${WDAYS[d.wd]}, ${d.dom}. ${MONTHS[d.month]} · Jahr ${d.year}`; };
const isSummerHoliday = di => di.doy >= 190 && di.doy <= 232;
const isXmasTime = di => di.month === 11 && di.dom <= 23;

/* ---------- Spielstand ---------- */
function newGame(opt) {
  S = {
    v: 1, nextId: 1, day: 0, speed: 1,
    company: { name: opt.name || 'Frittenwerk', logo: opt.logo || '🍟', color: opt.color || COLORS[0] },
    diff: opt.diff || 'normal',
    cash: { leicht: 60000, normal: 30000, schwer: 15000 }[opt.diff || 'normal'],
    debt: 0, negDays: 0, over: false,
    cities: { neustadt: true },
    aw: { p: { neustadt: 8 } },
    stores: [], staff: [], cand: {}, candDay: -99,
    products: [], suppliers: { gemuese: 'standard', fleisch: 'standard', brot: 'standard', getraenke: 'standard', basis: 'standard' },
    research: { done: {}, cur: null }, lab: 0,
    campaigns: [], effects: [], msgs: [], pending: [],
    mission: 0, prod: {}, zk: {}, retail: {},
    comps: {}, hist: [], yday: null, wx: [], rentMod: {},
    ipo: { done: false, pub: 0, price: 0, price0: 0, hist: [] },
    stats: { maxCust: 0, maxProfit: 0, created: 0, campaigns: 0, takeovers: 0, totalRev: 0, days: 0 },
    quarter: { profit: 0, start: 0 }, investor: 0, lastPriceWar: {}, _sold: {}, _royalty: 0,
  };
  // Startprodukte
  addProduct('pommes', [0, 0, 1, 0, 3], 3.8, 'Pommes Rot-Weiß');
  addProduct('wurst', [0, 0, 0, 0], 4.5, 'Currywurst');
  addProduct('getraenke', [0, 0, 0], 2.5, 'Cola');
  S.stats.created = 0;
  // Inhaber
  S.staff.push({ id: uid(), name: 'Du', role: 'chef', skill: 45, pot: 85, wage: 0, morale: 100, traits: [pick(['fleissig', 'freundlich', 'talent'])], store: null, days: 0 });
  // Konkurrenz
  for (const ck in COMPETITORS) {
    const c = COMPETITORS[ck];
    S.comps[ck] = { id: ck, cash: c.cash, price: c.price, q: c.q, alive: true, own: 0, sent: 1, aw: {}, off: irnd(0, 14), hist: [], lastProfit: 0 };
    for (const city of CITY_KEYS) {
      const list = (c.start[city] || []);
      S.comps[ck].aw[city] = list.length ? 22 + list.length * 7 + rnd(0, 8) : 2;
      for (const [type, fmt] of list) {
        const loc = cityLocs(city).find(l => l.type === type && !S.stores.some(s => s.loc === l.id && s.owner === ck));
        if (loc) addStore(ck, loc.id, fmt, true);
      }
    }
  }
  genWeather(); refreshCandidates(true);
  msg('🎉', 'Willkommen, ' + S.company.name + '!', 'Du hast ' + fmtMoney(S.cash) + ' Startkapital und einen Traum: das größte Imbiss-Imperium des Landes. Fang klein an – mit einer Imbissbude in Neustadt. Tipp: Tippe auf der Karte auf einen Stadtteil.');
  recalcProducts();
  if (typeof applyLegacy === 'function') applyLegacy();
  return S;
}
function uid() { return S.nextId++; }
function msg(i, t, b, extra) { S.msgs.unshift(Object.assign({ d: S.day, i, t, b, read: false }, extra || {})); if (S.msgs.length > 120) S.msgs.length = 120; if (typeof onMsg === 'function') onMsg(S.msgs[0]); }

/* ---------- Produkte ---------- */
function addProduct(cat, ch, price, name) {
  const p = { id: uid(), cat, ch: ch.slice(), price, name: name || CATS[cat].n, active: true };
  S.products.push(p); S.stats.created++; recalcProducts(); return p;
}
function optUnlocked(o) { return !o.res || S.research.done[o.res]; }
function catUnlocked(c) { return !CATS[c].res || S.research.done[CATS[c].res]; }
function prodRaw(p) {
  const c = CATS[p.cat]; let cost = 0.12, t = c.base.t, h = c.base.h, sp = c.base.s; const tags = new Set(c.tags), gc = {};
  c.slots.forEach((sl, i) => {
    const o = sl.o[p.ch[i]] || sl.o[0];
    cost += o.c; gc[sl.g] = (gc[sl.g] || 0) + o.c; t += o.t || 0; h += o.h || 0; sp += o.s || 0;
    (o.no || []).forEach(x => tags.delete(x)); (o.tag || []).forEach(x => tags.add(x));
  });
  return { cost, t, h: clamp(h, 0, 100), s: clamp(sp, 0, 100), tags: [...tags], gc };
}
function groupCostMul(g, city) {
  let m = SUPPLIERS[S.suppliers[g]].cost * (1 - perk('einkauf') * 0.03);
  for (const pk in S.prod) if (PRODUCTION[pk].g === g) m *= PRODUCTION[pk].mul;
  if (city && S.zk[city]) m *= 0.9;
  for (const e of S.effects) if (e.kind === 'cost' && e.g === g) m *= e.mul;
  return m;
}
function groupTaste(g) {
  let t = SUPPLIERS[S.suppliers[g]].taste;
  for (const pk in S.prod) if (PRODUCTION[pk].g === g) t += PRODUCTION[pk].t;
  return t;
}
// berechnet effektive Werte (ohne filialspezifische Boni)
function prodStats(p, city) {
  const r = prodRaw(p); let cost = 0.12, tb = 0, tw = 0;
  for (const g in r.gc) { cost += r.gc[g] * groupCostMul(g, city); tb += groupTaste(g) * (r.gc[g] + 0.05); tw += r.gc[g] + 0.05; }
  const taste = r.t + (tw ? tb / tw : 0) + (city && S.zk[city] ? 2 : 0);
  return { cat: p.cat, cost, rawCost: r.cost, taste, h: r.h, s: r.s, tags: r.tags, price: p.price, ref: CATS[p.cat].ref, kind: CATS[p.cat].kind, id: p.id };
}
let PS = {}; // Cache je Stadt
function recalcProducts() { PS = {}; }
function getPS(city) {
  if (!PS[city]) PS[city] = S.products.filter(p => p.active).map(p => prodStats(p, city));
  return PS[city];
}

/* ---------- Nutzenmodell ---------- */
function ctxNow() {
  const di = dateInfo(S.day), w = S.wx[0] || { w: 'wolkig', temp: 12 };
  const ctx = { di, w: w.w, temp: w.temp, W: WEATHER[w.w], catMod: {}, tagMod: {}, attD: 0, attS: 0 };
  if (ctx.W.hot || w.temp >= 27) { Object.assign(ctx.catMod, { salat: 0.25, wurst: -0.2, pommes: -0.08, wrap: 0.1 }); ctx.attD = 0.22; ctx.attS = 0.2; }
  else if (ctx.W.cold || w.temp <= 4) { Object.assign(ctx.catMod, { wurst: 0.22, pommes: 0.1, salat: -0.25 }); ctx.attD = -0.05; ctx.attS = -0.1; }
  else if (w.temp >= 21) { ctx.attD = 0.1; ctx.attS = 0.08; }
  for (const e of S.effects) if (e.kind === 'tag') ctx.tagMod[e.tag] = (ctx.tagMod[e.tag] || 0) + e.add;
  return ctx;
}
function prodUtil(seg, ps, taste, price, ctx) {
  const g = SEG[seg];
  let u = g.taste * (taste / 100) * 2.4 + g.health * ((ps.h - 40) / 100) * 1.3 + g.speed * ((ps.s - 75) / 100) * 1.2;
  for (const tg of ps.tags) u += (g.likes[tg] || 0) * 0.32 + (ctx.tagMod[tg] || 0);
  u += ctx.catMod[ps.cat] || 0;
  u -= g.price * 2.2 * (price / ps.ref - 1);
  if (price > g.budget) u -= (price - g.budget) / g.budget * 4 * g.price;
  return u;
}
function logsum(arr, k = 1.3) { if (!arr.length) return -9; let m = -1e9; for (const x of arr) if (x > m) m = x; let s = 0; for (const x of arr) s += Math.exp(k * (x - m)); return m + Math.log(s) / k; }

/* ---------- Filialen ---------- */
function addStore(owner, loc, fmt, silent, extra) {
  const F = FORMATS[fmt];
  const st = Object.assign({ id: uid(), owner, loc, fmt, eq: {}, hours: 'normal', rep: owner === 'p' ? 50 + perk('charme') * 3 : 45 + (S.comps[owner] ? S.comps[owner].q * 0.2 : 0), hyg: 70, closed: 0, built: S.day, hist: [], t: null, name: LOCS[loc].name, inv: F.cost, franchise: false }, extra || {});
  for (const k of EQ_KEYS) st.eq[k] = F.start[k] || 0;
  S.stores.push(st);
  return st;
}
const ownStores = s => (s || S).stores.filter(x => x.owner === 'p' && !x.franchise);
const brandStores = () => S.stores.filter(x => x.owner === 'p');
const storesAt = loc => S.stores.filter(x => x.loc === loc);
const storeById = id => S.stores.find(x => x.id === id);
const staffOf = st => S.staff.filter(x => x.store === st.id);
function freeSlots(loc) { return LOCS[loc].slots - storesAt(loc).filter(s => FORMATS[s.fmt].mobile !== true).length; }
function storeRent(st) { const F = FORMATS[st.fmt]; if (F.rentFix) return F.rentFix; return LOCS[st.loc].rent * F.rentMul * (S.rentMod[st.loc] || 1); }
function storeUtilities(st) { const base = { bude: 12, truck: 28, schnell: 55, restaurant: 140, drivein: 120 }[st.fmt]; let e = 0; for (const k in st.eq) e += st.eq[k]; return (base + e * 5) * HOURS[st.hours].cost; }
function storeAmb(st) { return FORMATS[st.fmt].amb + st.eq.deko * 8 + st.eq.sitz * 5; }
function canServeCat(st, cat) { const e = CATS[cat].eq; return !e || st.eq[e] > 0; }

function staffRate(x, role) {
  let r = role === 'koch' ? 10 + x.skill * 0.12 : role === 'verkauf' ? 12 + x.skill * 0.14 : role === 'fahrer' ? 2.6 + x.skill * 0.012 : 0;
  if (x.traits.includes('fleissig')) r *= 1.15;
  if (x.traits.includes('faul')) r *= 0.85;
  if (x.traits.includes('perfektionist')) r *= 0.93;
  return r;
}
function storeCapacity(st, ignoreAbsence) {
  if (st.owner !== 'p' || st.franchise) return { kitchen: 0, counter: 0, cap: compCap(st), deliv: 0 };
  const H = HOURS[st.hours].h; let k = 0, c = 0, d = 0, lead = false;
  for (const x of staffOf(st)) {
    if (!ignoreAbsence && x.absent) continue;
    if (x.role === 'koch') k += staffRate(x, 'koch');
    else if (x.role === 'verkauf') c += staffRate(x, 'verkauf');
    else if (x.role === 'fahrer') d += staffRate(x, 'fahrer');
    else if (x.role === 'chef') { k += staffRate(x, 'koch') * 0.6; c += staffRate(x, 'verkauf') * 0.6; }
    else if (x.role === 'leiter') { lead = true; k += 2; c += 3; }
  }
  const km = 1 + 0.2 * Math.max(0, st.eq.fritteuse - 1) + 0.14 * Math.max(0, st.eq.grill - 1) + (st.eq.grill > 0 && st.eq.fritteuse > 0 ? 0.08 : 0);
  const cm = 1 + 0.25 * Math.max(0, st.eq.kasse - 1) + (st.eq.kasse >= 3 ? 0.2 : 0);
  const lm = lead ? 1.12 : 1;
  let capMul = 1; for (const e of S.effects) if (e.kind === 'cap' && e.store === st.id) capMul *= e.mul;
  const kitchen = k * H * km * lm * capMul, counter = c * H * cm * lm * capMul;
  return { kitchen, counter, cap: Math.min(kitchen, counter), deliv: d * H * (S.research.done.app ? 1.15 : 1), lead };
}
function compCap(st) { return { bude: 230, truck: 200, schnell: 950, restaurant: 1900, drivein: 1700 }[st.fmt] * (st.franchise ? 0.8 : 1); }

/* ---------- Konkurrenz-Produkte ---------- */
function compProducts(ck) {
  const C = COMPETITORS[ck], cs = S.comps[ck];
  return C.cats.map((cat, i) => {
    const c = CATS[cat], tags = [...new Set([...c.tags, ...C.tags.filter(t => !(t === 'fleisch' && cat === 'salat'))])];
    if (tags.includes('veggie') && cat !== 'salat') { const j = tags.indexOf('fleisch'); if (j >= 0) tags.splice(j, 1); }
    return { cat, cost: c.ref * 0.3, taste: cs.q + (hash(ck + cat) - 0.5) * 10, h: c.base.h + (C.strat === 'gesund' ? 15 : 0), s: c.base.s, tags, price: c.ref * cs.price * (cs.discount ? 0.85 : 1), ref: c.ref, kind: c.kind };
  });
}

/* ---------- Tagesablauf ---------- */
function locTrafficMul(loc, ctx) {
  const L = LOCS[loc], T = LOCT[L.type]; let m = T.wk[ctx.di.wd];
  if (T.holiday && isSummerHoliday(ctx.di)) m *= T.holiday;
  if (T.summer) { const sm = [0.35, 0.35, 0.5, 0.7, 0.95, 1.3, 1.5, 1.5, 1.05, 0.7, 0.45, 0.4][ctx.di.month]; m *= sm * ctx.W.see / 1.0; }
  else m *= ctx.W.traffic;
  if (T.winter) m *= [1.7, 1.7, 1.3, 0.7, 0.35, 0.6, 0.8, 0.8, 0.5, 0.4, 0.6, 1.5][ctx.di.month];
  if ((L.type === 'altstadt' || L.type === 'einkauf') && isXmasTime(ctx.di)) m *= 1.35;
  if (L.type === 'stadion' && ctx.di.wd === 5 && (Math.floor(S.day / 7) + hash(L.city) * 10 | 0) % 2 === 0 && ![6, 7].includes(ctx.di.month)) m *= 7;
  for (const e of S.effects) if (e.kind === 'traffic' && (e.loc === loc || (e.ltype === L.type && (!e.city || e.city === L.city)))) m *= e.mul;
  return m;
}
function isMatchDay(loc, day) { const L = LOCS[loc]; const di = dateInfo(day); return L.type === 'stadion' && di.wd === 5 && (Math.floor(day / 7) + hash(L.city) * 10 | 0) % 2 === 0 && ![6, 7].includes(di.month); }

function storeUtilityFor(st, ctx) {
  // gibt pro Segment {U, mains:[{ps,price,u}], drinks, desserts}
  const L = LOCS[st.loc]; const res = {};
  let list, tasteBonus = 0, priceMul = 1;
  if (st.owner === 'p') {
    list = getPS(L.city).filter(ps => canServeCat(st, ps.cat));
    const ks = staffOf(st).filter(x => x.role === 'koch' || x.role === 'chef');
    if (ks.length) { const avg = ks.reduce((a, x) => a + x.skill + (x.traits.includes('perfektionist') ? 12 : 0), 0) / ks.length; tasteBonus = (avg - 50) * 0.15; }
    if (st.franchise) tasteBonus -= 6;
    if (S.campaigns.some(c => c.type === 'rabatt' && c.city === L.city)) priceMul = 0.8;
  } else list = compProducts(st.owner);
  const amb = storeAmb(st), rep = st.rep;
  const waitPen = st.t && st.t.lostR > 0.05 ? -0.6 * Math.min(1, st.t.lostR * 2) : 0;
  for (const seg of SEG_KEYS) {
    const g = SEG[seg]; const mains = [], drinks = [], desserts = [];
    for (const ps of list) {
      const price = ps.price * priceMul, u = prodUtil(seg, ps, ps.taste + tasteBonus, price, ctx);
      const o = { ps, price, u };
      if (ps.kind === 'main') mains.push(o); else if (ps.kind === 'drink') drinks.push(o); else desserts.push(o);
    }
    if (!mains.length) { res[seg] = null; continue; }
    let U = logsum(mains.map(m => m.u)) + 0.9 * (rep - 50) / 50 + g.amb * (amb - 15) / 100 * 1.2 + waitPen;
    if (drinks.length) U += 0.08; if (desserts.length) U += 0.05;
    if (st.fmt === 'drivein') U += g.speed * 0.15;
    if (st.hyg < 40) U -= 0.3;
    res[seg] = { U, mains, drinks, desserts };
  }
  return res;
}

function awFactor(owner, city) { const a = owner === 'p' ? (S.aw.p[city] || 0) : (S.comps[owner].aw[city] || 0); return 0.4 + 0.6 * a / 100; }

function simulateDay() {
  if (S.over) return;
  S.day++; S.stats.days++;
  advanceWeather();
  const ctx = ctxNow();
  // Effekte runterzählen
  S.effects = S.effects.filter(e => e.days === undefined ? (e.from + e.len > S.day) : --e.days > 0);
  S._sold = {}; S._royalty = S._royalty || 0;
  recalcProducts();
  staffDaily(ctx);
  const day = { rev: 0, cogs: 0, wages: 0, rent: 0, util: 0, other: 0, cust: 0, lost: 0, deliv: 0, royalty: 0, retail: 0, profit: 0 };
  // ---- Nachfrage pro Standort ----
  const byLoc = {};
  for (const st of S.stores) { st.t = st.t || null; (byLoc[st.loc] = byLoc[st.loc] || []).push(st); }
  const newT = {};
  for (const loc in byLoc) {
    const L = LOCS[loc], T = LOCT[L.type]; const list = byLoc[loc].filter(st => st.closed <= 0 && (st.owner !== 'p' || st.franchise || staffOf(st).some(x => !x.absent && x.role !== 'fahrer')));
    const tm = locTrafficMul(loc, ctx), pot0 = L.traffic * EAT_RATE * tm;
    const util = list.map(st => storeUtilityFor(st, ctx));
    for (let i = 0; i < list.length; i++) newT[list[i].id] = { dem: 0, segD: {}, util: util[i] };
    for (const seg of SEG_KEYS) {
      const pot = pot0 * (T.mix[seg] || 0); if (pot <= 0) continue;
      let W = Math.exp(OUTSIDE_U); const ws = [];
      for (let i = 0; i < list.length; i++) {
        const u = util[i][seg]; if (!u) { ws.push(0); continue; }
        const st = list[i]; const w = Math.exp(u.U) * awFactor(st.owner, L.city); ws.push(w); W += w;
      }
      for (let i = 0; i < list.length; i++) {
        if (!ws[i]) continue; const st = list[i], H = HOURS[st.hours];
        let d = pot * ws[i] / W * (seg === 'nacht' ? H.nacht : H.mul);
        if (FORMATS[st.fmt].mobile) d *= ctx.W.truck;
        if (st.fmt === 'drivein') d *= 1.6;
        if (st.eq.klima && (ctx.W.hot || ctx.temp >= 27)) d *= 1.12;
        newT[st.id].segD[seg] = d; newT[st.id].dem += d;
      }
    }
    // Überlauf: Wer bei vollen Läden nicht drankommt, geht teils zum Nachbarn
    const caps = list.map(st => storeCapacity(st).cap);
    let over = 0, room = 0;
    list.forEach((st, i) => { const t = newT[st.id]; if (t.dem > caps[i]) over += (t.dem - caps[i]) * 0.6; else room += caps[i] - t.dem; });
    if (over > 0 && room > 0) {
      const f = Math.min(1, room / over);
      list.forEach((st, i) => { const t = newT[st.id]; if (t.dem < caps[i]) { const add = over * f * (caps[i] - t.dem) / room; const k = add / Math.max(1e-6, t.dem); for (const sg in t.segD) t.segD[sg] *= 1 + k; if (!t.dem) { for (const sg of SEG_KEYS) if (T.mix[sg] && t.util[sg]) t.segD[sg] = add * T.mix[sg]; } t.dem += add; } });
    }
  }
  // ---- Verkauf & Kosten pro Filiale ----
  for (const st of S.stores) {
    const t = newT[st.id];
    const F = FORMATS[st.fmt], L = LOCS[st.loc];
    const rec = { cust: 0, lost: 0, rev: 0, cogs: 0, wages: 0, rent: 0, util: 0, profit: 0, deliv: 0, sat: st.t ? st.t.sat : 60, lostR: 0, closed: !t, segC: {} };
    if (st.closed > 0) st.closed--;
    if (t) {
      const capI = storeCapacity(st); const cap = capI.cap;
      const served = Math.min(t.dem, cap), ratio = t.dem > 0 ? served / t.dem : 0;
      rec.cust = served; rec.lost = Math.max(0, t.dem - served); rec.lostR = t.dem > 0 ? rec.lost / t.dem : 0;
      let rev = 0, cogs = 0, satAcc = 0, satW = 0;
      for (const seg in t.segD) {
        const n = t.segD[seg] * ratio; if (n <= 0) continue; rec.segC[seg] = n;
        const u = t.util[seg]; const ws = u.mains.map(m => Math.exp(1.3 * m.u)); const W = ws.reduce((a, b) => a + b, 0);
        let mp = 0, mc = 0; u.mains.forEach((m, i) => { const f = ws[i] / W; mp += f * m.price; mc += f * m.ps.cost; if (st.owner === 'p') S._sold[m.ps.id] = (S._sold[m.ps.id] || 0) + n * f; });
        rev += n * mp; cogs += n * mc;
        if (u.drinks.length) {
          const best = Math.max(...u.drinks.map(x => x.u)); const att = clamp(0.3 + 0.12 * best + ctx.attD, 0.05, 0.85);
          const dw = u.drinks.map(x => Math.exp(1.3 * x.u)), DW = dw.reduce((a, b) => a + b, 0);
          u.drinks.forEach((x, i) => { const q = n * att * dw[i] / DW; rev += q * x.price; cogs += q * x.ps.cost; if (st.owner === 'p') S._sold[x.ps.id] = (S._sold[x.ps.id] || 0) + q; });
        }
        if (u.desserts.length) {
          const best = Math.max(...u.desserts.map(x => x.u)); const att = clamp(0.1 + 0.08 * best + ctx.attS, 0.02, 0.5);
          const dw = u.desserts.map(x => Math.exp(1.3 * x.u)), DW = dw.reduce((a, b) => a + b, 0);
          u.desserts.forEach((x, i) => { const q = n * att * dw[i] / DW; rev += q * x.price; cogs += q * x.ps.cost; if (st.owner === 'p') S._sold[x.ps.id] = (S._sold[x.ps.id] || 0) + q; });
        }
        satAcc += n * (u.U - 0.9 * (st.rep - 50) / 50); satW += n;
      }
      // Lieferdienst
      if (st.owner === 'p' && !st.franchise && st.eq.lieferung > 0 && capI.deliv > 0) {
        const nDel = brandStores().filter(x => LOCS[x.loc].city === L.city && x.eq.lieferung > 0).length;
        const C = CITIES[L.city]; const aw = S.aw.p[L.city] || 0;
        const q = satW ? clamp(Math.exp((satAcc / satW) - 1), 0.3, 2.2) : 0.6;
        let pot = C.pop / 100000 * 30 * (aw / 100 + 0.1) * ctx.W.deliv * q * [0, 1, 1.5, 2][st.eq.lieferung] * (S.research.done.app ? 1.4 : 1) * (0.8 + st.rep / 250) / Math.sqrt(nDel);
        if (ctx.di.wd >= 5) pot *= 1.2;
        const del = Math.min(pot, capI.deliv); rec.deliv = del;
        const avgT = rec.cust > 0 ? rev / rec.cust : 6, avgC = rec.cust > 0 ? cogs / rec.cust : 2;
        rev += del * (avgT * 1.6 + 2.5); cogs += del * (avgC * 1.6 + 0.4);
      }
      // Verderb
      let waste = 0.1 - 0.03 * st.eq.kuehltheke - (st.hyg > 70 ? 0.02 : 0) - (S.zk[L.city] ? 0.03 : 0); waste = Math.max(0.02, waste);
      cogs *= 1 + waste;
      rec.rev = rev; rec.cogs = cogs;
      // Zufriedenheit
      if (satW) {
        let sat = 50 + 28 * Math.tanh((satAcc / satW) - 0.7) + (st.hyg - 60) * 0.25 - rec.lostR * 40;
        if (st.owner === 'p' && !st.franchise) {
          const sf = staffOf(st); for (const x of sf) { if (x.traits.includes('freundlich')) sat += 4 / Math.max(1, sf.length / 2); if (x.traits.includes('muerrisch')) sat -= 5 / Math.max(1, sf.length / 2); }
          if (capI.lead) sat += 4;
        }
        rec.sat = clamp(sat, 0, 100);
        st.rep = clamp(st.rep * 0.96 + rec.sat * 0.04, 0, 100);
      }
    }
    // Kosten
    if (st.owner === 'p' && !st.franchise) {
      rec.rent = storeRent(st); rec.util = storeUtilities(st);
      rec.wages = staffOf(st).reduce((a, x) => a + x.wage, 0);
      // Hygiene
      const sf = staffOf(st); let hT = 52 + st.eq.hygiene * 12 + (S.research.done.hygiene ? 6 : 0) + (S.zk[L.city] ? 6 : 0) + (sf.some(x => x.role === 'leiter') ? 8 : 0) - rec.lostR * 25 + (sf.some(x => x.traits.includes('sauber')) ? 8 : 0);
      st.hyg = clamp(st.hyg + (hT - st.hyg) * 0.1, 0, 100);
    } else if (st.owner !== 'p') {
      rec.rent = storeRent(st) * 0.9; rec.wages = { bude: 190, truck: 190, schnell: 640, restaurant: 1300, drivein: 1150 }[st.fmt]; rec.util = storeUtilities(st);
    } else { // Franchise
      S._royalty += rec.rev * 0.07;
    }
    rec.profit = rec.rev - rec.cogs - rec.rent - rec.util - rec.wages;
    st.t = rec;
    st.hist.push({ r: Math.round(rec.rev), p: Math.round(rec.profit), c: Math.round(rec.cust) }); if (st.hist.length > 60) st.hist.shift();
    if (st.owner === 'p' && !st.franchise) {
      day.rev += rec.rev; day.cogs += rec.cogs; day.rent += rec.rent; day.util += rec.util; day.wages += rec.wages; day.cust += rec.cust; day.lost += rec.lost; day.deliv += rec.deliv;
    } else if (st.owner !== 'p') {
      const cs = S.comps[st.owner]; if (cs) cs._p = (cs._p || 0) + rec.profit;
    }
  }
  // Unzugewiesenes Personal
  day.wages += S.staff.filter(x => !x.store).reduce((a, x) => a + x.wage, 0);
  // Firmenkosten
  const n = ownStores().length;
  const admin = n > 2 ? Math.round(9 * Math.pow(n - 2, 1.25)) : 0;
  let other = admin + S.lab * 70;
  for (const pk in S.prod) other += PRODUCTION[pk].upkeep;
  for (const c in S.zk) other += 220;
  const interest = S.debt * loanRate() / 365;
  other += interest;
  day.royalty = S._royalty; S._royalty = 0;
  // Supermarkt
  let reach = 0; for (const c of CITY_KEYS) reach += CITIES[c].pop * (S.aw.p[c] || 0) / 100;
  for (const r in S.retail) day.retail += reach * 0.0035 * RETAIL[r].base;
  day.other = other;
  day.profit = day.rev + day.royalty + day.retail - day.cogs - day.rent - day.util - day.wages - other;
  // Investor
  if (S.investor > 0 && day.profit > 0) { const cut = day.profit * S.investor; day.other += cut; day.profit -= cut; }
  S.cash += day.profit;
  S.quarter.profit += day.profit;
  S.stats.totalRev += day.rev;
  S.stats.maxCust = Math.max(S.stats.maxCust, day.cust);
  S.stats.totalCust = (S.stats.totalCust || 0) + day.cust; S.stats.maxDeliv = Math.max(S.stats.maxDeliv || 0, day.deliv); S.stats.maxDebt = Math.max(S.stats.maxDebt || 0, S.debt);
  S.stats.maxProfit = Math.max(S.stats.maxProfit, day.profit);
  // Konkurrenz
  compDaily(ctx);
  // Bekanntheit
  awarenessDaily();
  // Kampagnen
  campaignsDaily();
  // Forschung
  researchDaily();
  // Quartal
  if (S.day % 91 === 0) quarterEnd();
  // Kandidaten
  if (S.day - S.candDay >= 7) refreshCandidates();
  // Ereignisse
  eventsDaily(ctx);
  // Bankrott-Prüfung
  if (S.cash < 0) {
    const room = maxLoan() - S.debt;
    if (room > 0) { const need = Math.min(room, -S.cash + 2000); S.debt += need; S.cash += need; if (!S._dispoMsg || S.day - S._dispoMsg > 20) { msg('🏦', 'Dispokredit genutzt', 'Dein Konto war im Minus – die Bank hat ' + fmtMoney(need) + ' automatisch geliehen. Behalte die Schulden im Blick!'); S._dispoMsg = S.day; } }
  }
  if (S.cash < 0) { S.negDays++; if (S.negDays === 1) msg('⚠️', 'Konto im Minus!', 'Die Bank gibt dir keinen Kredit mehr. Wenn du in 21 Tagen nicht wieder im Plus bist, ist die Firma pleite. Schließe Verlust-Filialen, verkaufe Aktien oder senke Kosten!'); if (S.negDays >= 21) { S.over = true; msg('💀', 'Insolvenz', 'Die Firma ist pleite.'); } }
  else S.negDays = 0;
  // Historie
  const val = companyValue();
  S.hist.push({ d: S.day, rev: Math.round(day.rev + day.royalty + day.retail), profit: Math.round(day.profit), cash: Math.round(S.cash), cust: Math.round(day.cust), val: Math.round(val) });
  if (S.hist.length > 730) S.hist.shift();
  S.yday = day;
  // Aktienkurs
  if (S.ipo.done) { S.ipo.price = val / 1e6 * S.ipo.sent; S.ipo.sent = clamp(S.ipo.sent + (1 - S.ipo.sent) * 0.05 + rnd(-0.02, 0.02), 0.6, 1.5); }
  if (typeof extrasDaily === 'function') extrasDaily(day, ctx);
  checkMissions();
}

/* ---------- Personal ---------- */
function fairWage(skill) { return 55 + skill * 1.1; }
function genCandidate(role, hh) {
  const skill = Math.min(95, Math.round((hh ? rnd(55, 88) : Math.pow(Math.random(), 1.3) * 50 + 18) + perk('personal') * 4));
  const traits = []; const pool = Object.keys(TRAITS);
  const nT = chance(0.35) ? 0 : chance(0.7) ? 1 : 2;
  while (traits.length < nT) {
    const t = pick(pool); if (traits.includes(t)) continue;
    if ((t === 'fleissig' && traits.includes('faul')) || (t === 'faul' && traits.includes('fleissig')) || (t === 'freundlich' && traits.includes('muerrisch')) || (t === 'muerrisch' && traits.includes('freundlich'))) continue;
    if (t === 'langfinger' && chance(0.6)) continue;
    traits.push(t);
  }
  const wage = Math.round(fairWage(skill) * rnd(0.92, 1.15) * (hh ? 1.1 : 1));
  return { id: uid(), name: pick(FIRST) + ' ' + pick(LAST), role, skill, pot: Math.min(100, skill + irnd(5, 40)), wage, morale: 70, traits, store: null, days: 0 };
}
function refreshCandidates(force) {
  S.cand = {};
  for (const r of ['koch', 'verkauf', 'fahrer', 'leiter']) { S.cand[r] = []; for (let i = 0; i < 4; i++) S.cand[r].push(genCandidate(r)); }
  S.candDay = S.day;
}
function hire(cid, role, storeId) {
  const i = S.cand[role].findIndex(x => x.id === cid); if (i < 0) return false;
  const x = S.cand[role].splice(i, 1)[0]; x.store = storeId || null; S.staff.push(x); checkMissions(); return x;
}
function staffDaily(ctx) {
  const leaders = {}, team = {};
  for (const x of S.staff) if (x.store) { if (x.role === 'leiter') leaders[x.store] = 1; if (x.traits.includes('teamplayer')) team[x.store] = (team[x.store] || 0) + 1; }
  for (const x of [...S.staff]) {
    x.days++;
    x.absent = false;
    if (x.role === 'chef') { if (x.store) x.skill = Math.min(x.pot, x.skill + 0.03); continue; }
    if (chance(x.traits.includes('unzuverlaessig') ? 0.07 : 0.012)) x.absent = true;
    const st = x.store ? storeById(x.store) : null;
    const stress = st && st.t && !x.traits.includes('belastbar') ? Math.min(1, st.t.lostR * 2.2) : 0;
    const target = 62 + (x.wage / fairWage(x.skill) - 1) * 120 + (leaders[x.store] && x.role !== 'leiter' ? 8 : 0) + (team[x.store] || 0) * 5 + (S.research.done.akademie ? 6 : 0) - stress * 28 + (x.boost || 0);
    x.morale = clamp(x.morale + (target - x.morale) * 0.06 + rnd(-1.5, 1.5), 0, 100);
    if (x.boost) x.boost = Math.max(0, x.boost - 0.5);
    if (st) x.skill = Math.min(x.pot, x.skill + (x.traits.includes('talent') ? 0.07 : 0.028) * (1.2 - x.skill / 100));
    if (x.morale < 22 && chance(0.05)) {
      S.staff.splice(S.staff.indexOf(x), 1);
      msg('🚪', x.name + ' hat gekündigt', 'Die Stimmung war zu schlecht (Moral ' + Math.round(x.morale) + '). ' + (st ? 'Filiale ' + st.name + ' ist jetzt unterbesetzt.' : ''));
    }
  }
}

/* ---------- Bekanntheit ---------- */
function awarenessDaily() {
  const pres = {};
  for (const st of S.stores) {
    const L = LOCS[st.loc]; const k = st.owner + '|' + L.city;
    const g = (L.traffic / 5000) * 0.1 * FORMATS[st.fmt].vis * (st.t && !st.t.closed ? 1 : 0.3);
    pres[k] = (pres[k] || 0) + g;
    if (st.t && st.t.cust) pres[k] += st.t.cust * 0.00035 * (st.t.sat - 45) / 50 / (CITIES[L.city].pop / 160000);
  }
  for (const c of CITY_KEYS) {
    let a = S.aw.p[c] || 0;
    a = a * (0.995 + perk('bekanntheit') * 0.0006) + (pres['p|' + c] || 0) * (1 - a / 100);
    S.aw.p[c] = clamp(a, 0, 100);
    for (const ck in S.comps) {
      const cs = S.comps[ck]; if (!cs.alive) continue;
      let b = cs.aw[c] || 0;
      b = b * 0.995 + ((pres[ck + '|' + c] || 0) + (b > 5 ? 0.1 : 0)) * (1 - b / 100);
      cs.aw[c] = clamp(b, 0, 95);
    }
  }
}

/* ---------- Marketing ---------- */
function startCampaign(type, city) {
  const C = CAMPAIGNS[type]; if (S.cash < C.cost) return false;
  S.cash -= C.cost; S.campaigns.push({ type, city: C.national ? null : city, days: C.days, total: C.days }); S.stats.campaigns++;
  if (C.risky) {
    const best = Math.max(0, ...getPS(city || 'neustadt').filter(p => p.kind === 'main').map(p => p.taste));
    S.campaigns[S.campaigns.length - 1].ok = best >= 48;
  }
  checkMissions(); return true;
}
function campaignsDaily() {
  for (const cp of S.campaigns) {
    const C = CAMPAIGNS[cp.type]; let g = C.gain * (C.young && S.research.done.socialmedia ? 2 : 1);
    if (C.risky && !cp.ok) g = -0.4;
    for (const c of (cp.city ? [cp.city] : CITY_KEYS.filter(x => S.cities[x]))) {
      const a = S.aw.p[c] || 0; S.aw.p[c] = clamp(a + g * (g > 0 ? (1 - a / 105) : 1), 0, 100);
      if (C.rep) for (const st of brandStores()) if (LOCS[st.loc].city === c) st.rep = Math.min(100, st.rep + C.rep);
      if (C.risky && !cp.ok) for (const st of brandStores()) if (LOCS[st.loc].city === c) st.rep = Math.max(0, st.rep - 0.3);
    }
    cp.days--;
    if (cp.days <= 0 && C.risky) msg(cp.ok ? '🤳' : '😬', 'Influencer-Kampagne beendet', cp.ok ? 'Die Videos gingen viral – alle wollen dein Essen probieren!' : 'Der Influencer fand dein Essen „mittelmäßig“. Das hat eher geschadet. Verbessere deine Rezepte (Geschmack ≥ 48)!');
  }
  S.campaigns = S.campaigns.filter(c => c.days > 0);
}

/* ---------- Forschung ---------- */
function canResearch(k) { const R = RESEARCH[k]; return !S.research.done[k] && (!R.req || R.req.every(r => S.research.done[r])); }
function startResearch(k) {
  const R = RESEARCH[k]; if (S.research.cur || !canResearch(k) || S.cash < R.cost) return false;
  S.cash -= R.cost; S.research.cur = { id: k, left: R.days }; checkMissions(); return true;
}
function researchDaily() {
  const c = S.research.cur; if (!c) return;
  c.left -= (1 + S.lab * 0.5) * (1 + perk('forschung') * 0.2);
  if (c.left <= 0) {
    S.research.done[c.id] = S.day; S.research.cur = null; const R = RESEARCH[c.id];
    msg(R.i, 'Forschung fertig: ' + R.n, R.d);
    recalcProducts();
  }
}

/* ---------- Finanzen ---------- */
function companyValue(s) {
  s = s || S; if (!s) return 0;
  let v = s.cash - s.debt;
  for (const st of s.stores) if (st.owner === 'p' && !st.franchise) v += st.inv * FORMATS[st.fmt].value;
  for (const pk in s.prod) v += PRODUCTION[pk].cost * 0.6;
  for (const c in s.zk) v += 50000;
  const h = s.hist.slice(-60); const avg = h.length ? h.reduce((a, x) => a + x.profit, 0) / h.length : 0;
  v += Math.max(0, avg) * 365 * 1.3;
  for (const c of CITY_KEYS) v += CITIES[c].pop * (s.aw.p[c] || 0) / 100 * 0.15;
  for (const ck in s.comps) { const cs = s.comps[ck]; if (cs.alive && cs.own > 0) v += cs.own * compValue(ck, s); }
  if (s.franchise) v += 0;
  return v;
}
function maxLoan() { return Math.max(30000, companyValue() * 0.5 + S.debt * 0.5); }
function loanRate() { const r = S.debt / Math.max(1, maxLoan()); return 0.05 + 0.09 * clamp(r, 0, 1); }
function borrow(a) { a = Math.min(a, maxLoan() - S.debt); if (a <= 0) return false; S.debt += a; S.cash += a; return true; }
function repay(a) { a = Math.min(a, S.debt, S.cash); if (a <= 0) return false; S.debt -= a; S.cash -= a; return true; }
function quarterEnd() {
  const p = S.quarter.profit; let tax = 0, div = 0;
  if (p > 0) { tax = p * 0.25; S.cash -= tax; }
  if (S.ipo.done && p > 0) { div = p * 0.35 * S.ipo.pub; S.cash -= div; S.ipo.sent *= p > (S.quarter.last || 0) ? 1.08 : 0.92; }
  msg('🧾', 'Quartalsabschluss', 'Gewinn im Quartal: ' + fmtMoney(p) + (tax ? '. Steuern (25 %): ' + fmtMoney(tax) : '. Keine Steuern fällig.') + (div ? ' Dividende an Aktionäre: ' + fmtMoney(div) + '.' : ''));
  S.quarter.last = p; S.quarter.profit = 0;
}

/* ---------- Konkurrenz-KI ---------- */
function compValue(ck, s) {
  s = s || S; const cs = s.comps[ck]; if (!cs.alive) return 0;
  let v = cs.cash; for (const st of s.stores) if (st.owner === ck) v += FORMATS[st.fmt].cost * 0.7;
  const h = cs.hist.slice(-60); const avg = h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0;
  v += Math.max(0, avg) * 365 * 1.2; for (const c of CITY_KEYS) v += CITIES[c].pop * (cs.aw[c] || 0) / 100 * 0.12;
  return Math.max(v, 20000);
}
function sharePrice(ck) { return compValue(ck) / 1e6 * S.comps[ck].sent; }
function compDaily(ctx) {
  for (const ck in S.comps) {
    const cs = S.comps[ck], C = COMPETITORS[ck]; if (!cs.alive) { cs._p = 0; continue; }
    const p = (cs._p || 0) - 60; cs._p = 0; cs.cash += p; cs.hist.push(Math.round(p)); if (cs.hist.length > 60) cs.hist.shift();
    cs.sent = clamp(cs.sent + (1 - cs.sent) * 0.04 + rnd(-0.025, 0.025), 0.55, 1.6);
    if (cs.discount) cs.discount--;
    // Reiche Konkurrenten schütten aus und machen Werbung
    if (cs.cash > 600000) { const ex = (cs.cash - 600000) * 0.012; cs.cash -= ex; for (const c of CITY_KEYS) if ((cs.aw[c] || 0) > 5) cs.aw[c] = Math.min(90, cs.aw[c] + ex / 400000); }
    // Preis erholt sich
    cs.price += (C.price - cs.price) * 0.01;
    const mine = S.stores.filter(s => s.owner === ck);
    // Pleite?
    if (cs.cash < -60000 || (mine.length === 0 && cs.cash < 20000)) {
      cs.alive = false; S.stores = S.stores.filter(s => s.owner !== ck); S.stats.compBankrupt = (S.stats.compBankrupt || 0) + 1;
      msg('💥', C.n + ' ist pleite!', 'Alle Filialen von ' + C.n + ' schließen. Die Standorte sind frei.' + (cs.own > 0 ? ' Deine Aktien sind leider wertlos.' : ''));
      continue;
    }
    if ((S.day + cs.off) % 15 !== 0) continue;
    // Preiskampf-Reaktion
    for (const st of mine) {
      const rival = S.stores.find(x => x.loc === st.loc && x.owner === 'p');
      if (!rival) continue;
      const myAvg = avgPriceIndex(LOCS[st.loc].city);
      if (myAvg < cs.price * 0.9 && st.t && st.hist.slice(-15).reduce((a, h) => a + h.p, 0) < 0 && cs.price > C.price * 0.78) {
        cs.price *= 0.95;
        if (!S.lastPriceWar[ck] || S.day - S.lastPriceWar[ck] > 60) { S.lastPriceWar[ck] = S.day; msg(C.i, 'Preiskampf!', C.n + ' senkt die Preise, um gegen dich zu bestehen (jetzt ' + Math.round(cs.price * 100) + ' % vom Marktpreis).'); }
        break;
      }
    }
    // Qualität steigt langsam
    if (S.day % 60 === cs.off * 2 % 60 && cs.cash > 50000) cs.q = Math.min(C.q + 9, cs.q + 1);
    // Schließen
    for (const st of mine) {
      if (st.hist.length >= 30 && mine.length > 1) {
        const avg = st.hist.slice(-30).reduce((a, h) => a + h.p, 0) / 30;
        if (avg < -40) { S.stores.splice(S.stores.indexOf(st), 1); if (S.cities[LOCS[st.loc].city]) msg(C.i, C.n + ' schließt eine Filiale', 'Die Filiale „' + LOCS[st.loc].name + '“ hat sich nicht gelohnt. Ein Platz ist frei geworden.'); break; }
      }
    }
    // Expansion
    const fmt = chooseCompFormat(ck, cs);
    const cost = FORMATS[fmt].cost;
    const avgP = cs.hist.slice(-30).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(30, cs.hist.length));
    if (cs.cash > cost * 1.7 && (avgP > 0 || cs.cash > cost * 4)) {
      const cities = CITY_KEYS.filter(c => (S.day >= (C.enterDay || 0)) || (C.start[c] || []).length);
      const loc = bestCompLocation(ck, cities, fmt);
      if (!loc) {
        // Kein Platz frei: eine Bude zum Schnellrestaurant ausbauen
        const up = mine.find(st => st.fmt === 'bude' && st.hist.length > 20 && st.hist.slice(-20).reduce((a, h) => a + h.p, 0) > 0);
        if (up && cs.cash > 150000) { up.fmt = 'schnell'; cs.cash -= 70000; if (S.cities[LOCS[up.loc].city]) msg(COMPETITORS[ck].i, COMPETITORS[ck].n + ' baut aus', 'Die Bude in ' + LOCS[up.loc].name + ' wird zum Schnellrestaurant.'); }
      }
      if (loc) {
        cs.cash -= cost; addStore(ck, loc.id, fmt, true);
        if (S.cities[loc.city]) msg(C.i, C.n + ' eröffnet neu', C.n + ' eröffnet ein' + (fmt === 'bude' ? 'e ' : ' ') + FORMATS[fmt].n + ' in ' + loc.name + ' (' + CITIES[loc.city].n + ').');
      }
    }
  }
}
function chooseCompFormat(ck, cs) {
  const strat = COMPETITORS[ck].strat;
  if (strat === 'billig') return cs.cash > 300000 ? 'schnell' : 'bude';
  if (strat === 'expansion') return cs.cash > 900000 && chance(0.3) ? 'drivein' : cs.cash > 500000 && chance(0.4) ? 'restaurant' : 'schnell';
  if (strat === 'premium') return cs.cash > 600000 && chance(0.4) ? 'restaurant' : 'schnell';
  return cs.cash > 200000 ? 'schnell' : 'bude';
}
function bestCompLocation(ck, cities, fmt) {
  const C = COMPETITORS[ck]; let best = null, bs = 0;
  for (const c of cities) for (const L of cityLocs(c)) {
    if (freeSlots(L.id) <= 0) continue;
    if (S.stores.some(s => s.loc === L.id && s.owner === ck)) continue;
    if (FORMATS[fmt].onlyTypes && !FORMATS[fmt].onlyTypes.includes(L.type)) continue;
    let fit = 0; const mix = LOCT[L.type].mix;
    for (const seg in mix) { const g = SEG[seg]; let f = 0.5; for (const t of C.tags) f += (g.likes[t] || 0) * 0.3; if (C.strat === 'premium') f += g.taste - g.price; if (C.strat === 'billig') f += g.price * 0.5; if (C.strat === 'gesund') f += g.health; fit += mix[seg] * f; }
    const comp = storesAt(L.id).length;
    const sc = L.traffic * fit / (1 + comp * 0.8) * (0.7 + Math.random() * 0.6) / Math.sqrt(L.rent);
    if (sc > bs) { bs = sc; best = L; }
  }
  return best;
}
function avgPriceIndex(city) {
  const ps = getPS(city).filter(p => p.kind === 'main'); if (!ps.length) return 1;
  return ps.reduce((a, p) => a + p.price / p.ref, 0) / ps.length * (S.campaigns.some(c => c.type === 'rabatt' && c.city === city) ? 0.8 : 1);
}
function buyShares(ck) {
  const cs = S.comps[ck]; if (!cs.alive || cs.own >= 1) return false;
  const tr = Math.min(0.05, 1 - cs.own); const cost = sharePrice(ck) * 1e6 * tr * (1 + cs.own * 0.4);
  if (S.cash < cost) return false; S.cash -= cost; cs.own = Math.round((cs.own + tr) * 100) / 100; cs.sent *= 1.02; return true;
}
function sellShares(ck) {
  const cs = S.comps[ck]; if (cs.own <= 0) return false;
  const tr = Math.min(0.05, cs.own); S.cash += sharePrice(ck) * 1e6 * tr * 0.97; cs.own = Math.round((cs.own - tr) * 100) / 100; cs.sent *= 0.985; return true;
}
function takeoverCost(ck) { const cs = S.comps[ck]; return sharePrice(ck) * 1e6 * (1 - cs.own) * 1.25; }
function takeover(ck) {
  const cs = S.comps[ck], C = COMPETITORS[ck]; if (cs.own < 0.5 || !cs.alive) return false;
  const cost = takeoverCost(ck); if (S.cash < cost) return false;
  S.cash -= cost; S.cash += Math.max(0, cs.cash) * 0.5;
  let n = 0;
  for (const st of S.stores.filter(s => s.owner === ck)) {
    const L = LOCS[st.loc];
    if (S.stores.some(x => x.loc === st.loc && x.owner === 'p')) { S.stores.splice(S.stores.indexOf(st), 1); continue; }
    st.owner = 'p'; st.rep = 50; st.hist = []; st.inv = FORMATS[st.fmt].cost; n++;
    if (!S.cities[L.city]) S.cities[L.city] = true;
    const need = { bude: [1, 1], truck: [1, 1], schnell: [2, 2], restaurant: [4, 3], drivein: [3, 3] }[st.fmt];
    for (let i = 0; i < need[0]; i++) { const x = genCandidate('koch'); x.store = st.id; S.staff.push(x); }
    for (let i = 0; i < need[1]; i++) { const x = genCandidate('verkauf'); x.store = st.id; S.staff.push(x); }
  }
  for (const c of CITY_KEYS) S.aw.p[c] = Math.max(S.aw.p[c] || 0, (cs.aw[c] || 0) * 0.8);
  cs.alive = false; cs.own = 0; S.stats.takeovers++;
  msg('🏆', 'Übernahme: ' + C.n, 'Du hast ' + C.n + ' geschluckt! ' + n + ' Filialen tragen jetzt dein Logo. Das Personal wurde übernommen.');
  checkMissions(); return true;
}

/* ---------- Börsengang ---------- */
function ipo(pct) {
  if (S.ipo.done || !S.research.done.boerse) return false;
  const v = companyValue(); S.cash += v * pct * 0.95; S.ipo = { done: true, pub: pct, price: v / 1e6, price0: v / 1e6, sent: 1, hist: [] };
  msg('🔔', 'Börsengang!', 'Die Glocke läutet: ' + S.company.name + ' ist an der Börse. ' + Math.round(pct * 100) + ' % der Aktien wurden für ' + fmtMoney(v * pct * 0.95) + ' verkauft. Ab jetzt wollen Aktionäre jedes Quartal eine Dividende.');
  checkMissions(); return true;
}
function buyback() { if (!S.ipo.done || S.ipo.pub <= 0) return false; const tr = Math.min(0.05, S.ipo.pub); const c = S.ipo.price * 1e6 * tr * 1.05; if (S.cash < c) return false; S.cash -= c; S.ipo.pub = Math.round((S.ipo.pub - tr) * 100) / 100; return true; }

/* ---------- Missionen ---------- */
function checkMissions() {
  let guard = 0;
  while (S.mission < MISSIONS.length && guard++ < 20) {
    const m = MISSIONS[S.mission];
    if (!m.chk(S)) break;
    S.cash += m.r; S.mission++;
    msg('🎯', 'Ziel erreicht: ' + m.n, m.r ? 'Belohnung: ' + fmtMoney(m.r) : 'Unglaublich!', { mission: true });
  }
}

/* ---------- Wetter ---------- */
function genOneWeather(day) {
  const di = dateInfo(day); const [t0, wts] = CLIMATE[di.month];
  for (const e of S.effects) if (e.kind === 'weather' && e.from <= day && day < e.from + e.len) return { w: e.w, temp: Math.round(e.w === 'hitze' ? rnd(30, 36) : t0) };
  const w = wpick(wts); let temp = t0 + rnd(-4, 4);
  if (w === 'hitze') temp = rnd(29, 35); if (w === 'sonne') temp += 2; if (w === 'regen' || w === 'gewitter') temp -= 2; if (w === 'schnee') temp = Math.min(temp, rnd(-4, 1)); if (w === 'frost') temp = Math.min(temp, rnd(-8, 0));
  return { w, temp: Math.round(temp) };
}
function genWeather() { S.wx = []; for (let i = 0; i < 4; i++) S.wx.push(genOneWeather(S.day + i)); }
function advanceWeather() { S.wx.shift(); S.wx.push(genOneWeather(S.day + 3)); }

/* ---------- Aktionen Filialen ---------- */
function openStore(locId, fmt) {
  const F = FORMATS[fmt], L = LOCS[locId];
  if (F.res && !S.research.done[F.res]) return 'Erst erforschen.';
  if (F.onlyTypes && !F.onlyTypes.includes(L.type)) return 'Hier nicht möglich.';
  if (!F.mobile && freeSlots(locId) <= 0) return 'Kein Platz mehr frei.';
  if (S.stores.some(s => s.loc === locId && s.owner === 'p' && !FORMATS[s.fmt].mobile) && !F.mobile) return 'Du hast hier schon eine Filiale.';
  if (S.cash < F.cost) return 'Zu wenig Geld.';
  S.cash -= F.cost;
  const st = addStore('p', locId, fmt);
  // Erste Filiale: Inhaber übernimmt
  const chef = S.staff.find(x => x.role === 'chef'); if (chef && !chef.store) chef.store = st.id;
  checkMissions(); return st;
}
function upgradeEq(st, k) {
  const E = EQUIP[k], lvl = st.eq[k]; const max = Math.min(E.max, FORMATS[st.fmt].eqMax[k]);
  if (lvl >= max) return 'Maximum.';
  const res = E.res && E.res[lvl]; if (res && !S.research.done[res]) return 'Forschung nötig: ' + RESEARCH[res].n;
  const c = E.cost[lvl]; if (S.cash < c) return 'Zu wenig Geld.';
  S.cash -= c; st.eq[k]++; st.inv += c; return true;
}
function sellStore(st) {
  const val = st.inv * 0.35; S.cash += val;
  for (const x of staffOf(st)) x.store = null;
  S.stores.splice(S.stores.indexOf(st), 1); return val;
}
function moveTruck(st, locId) { if (!FORMATS[st.fmt].mobile || st.loc === locId) return false; if (S.cash < 80) return false; S.cash -= 80; st.loc = locId; st.name = LOCS[locId].name; return true; }
function unlockCity(c) { const C = CITIES[c]; if (S.cities[c] || S.cash < C.cost) return false; S.cash -= C.cost; S.cities[c] = true; S.aw.p[c] = Math.max(S.aw.p[c] || 0, 3); msg('🗺️', 'Willkommen in ' + C.n + '!', C.d + ' Du kannst jetzt hier Filialen eröffnen.'); checkMissions(); return true; }
function buildProd(k) { const P = PRODUCTION[k]; if (S.prod[k] || !S.research.done.produktion || S.cash < P.cost) return false; S.cash -= P.cost; S.prod[k] = S.day; recalcProducts(); checkMissions(); return true; }
function buildZK(c) { if (S.zk[c] || !S.research.done.zentralkueche || S.cash < 90000) return false; S.cash -= 90000; S.zk[c] = S.day; recalcProducts(); return true; }
function launchRetail(k) { const R = RETAIL[k]; if (S.retail[k] || !S.research.done.supermarkt || S.cash < R.cost) return false; if (R.needs && !S.prod[R.needs]) return false; S.cash -= R.cost; S.retail[k] = S.day; return true; }
function grantFranchise(locId) {
  if (!S.research.done.franchise) return 'Forschung fehlt.';
  if (freeSlots(locId) <= 0 || S.stores.some(s => s.loc === locId && s.owner === 'p')) return 'Kein Platz.';
  const L = LOCS[locId]; const aw = S.aw.p[L.city] || 0; if (aw < 20) return 'Marke in dieser Stadt zu unbekannt (min. 20 %).';
  const fee = Math.round(15000 + aw * 400);
  S.cash += fee; addStore('p', locId, 'schnell', true, { franchise: true, rep: 52 });
  msg('🤝', 'Franchise vergeben', 'Ein Franchise-Nehmer eröffnet in ' + L.name + ' und zahlt ' + fmtMoney(fee) + ' Eintrittsgebühr. Du bekommst 7 % vom Umsatz.');
  return true;
}
function franchiseFee(locId) { const aw = S.aw.p[LOCS[locId].city] || 0; return Math.round(15000 + aw * 400); }

/* ---------- Speichern ---------- */
function save() { if (!S) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function load() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; S = JSON.parse(raw); S._sold = {}; S._royalty = 0; if (typeof migrate === 'function') migrate(); recalcProducts(); return S; } catch (e) { return null; }
}
function exportSave() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
function importSave(str) { try { const o = JSON.parse(decodeURIComponent(escape(atob(str.trim())))); if (!o || !o.company) return false; S = o; S._sold = {}; S._royalty = 0; if (typeof migrate === 'function') migrate(); recalcProducts(); save(); return true; } catch (e) { return false; } }
