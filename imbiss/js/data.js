'use strict';
/* ============================================================
   IMBISS-IMPERIUM – Spieldaten
   ============================================================ */

const EAT_RATE = 0.07;           // Anteil der Passanten, die "schnell was essen" wollen
const OUTSIDE_U = 0.55;          // Nutzen der Alternative (Bäcker, Supermarkt, Kantine…)

/* ---------- Zielgruppen ---------- */
const SEG = {
  schueler: { n: 'Schüler', i: '🎒', price: 1.7, taste: 0.7, health: 0.05, speed: 0.8, budget: 6.5, amb: 0.2, likes: { klassisch: 0.8, suess: 1.3, trend: 0.7, scharf: 0.3 } },
  studis:   { n: 'Studenten', i: '🎓', price: 1.35, taste: 0.9, health: 0.45, speed: 0.5, budget: 8.5, amb: 0.4, likes: { veggie: 1.1, trend: 1.2, scharf: 0.6, party: 0.4 } },
  arbeiter: { n: 'Arbeiter', i: '👷', price: 1.0, taste: 1.0, health: -0.1, speed: 1.0, budget: 11, amb: 0.2, likes: { fleisch: 1.4, klassisch: 1.0, scharf: 0.4, party: 0.3 } },
  buero:    { n: 'Büroleute', i: '💼', price: 0.7, taste: 1.1, health: 0.9, speed: 1.3, budget: 14, amb: 0.6, likes: { veggie: 0.6, trend: 0.7, premium: 0.3 } },
  familien: { n: 'Familien', i: '👨‍👩‍👧', price: 1.15, taste: 0.9, health: 0.6, speed: 0.4, budget: 10, amb: 1.2, likes: { klassisch: 1.0, suess: 1.0 } },
  touristen:{ n: 'Touristen', i: '📸', price: 0.55, taste: 1.0, health: 0.25, speed: 0.6, budget: 15, amb: 1.0, likes: { klassisch: 1.4, trend: 0.5, premium: 0.3 } },
  gourmets: { n: 'Feinschmecker', i: '🍷', price: 0.3, taste: 1.9, health: 0.6, speed: 0.1, budget: 24, amb: 1.6, likes: { premium: 1.7, trend: 0.8, veggie: 0.3 } },
  nacht:    { n: 'Nachtschwärmer', i: '🌙', price: 0.9, taste: 0.7, health: -0.3, speed: 0.9, budget: 12, amb: 0.3, likes: { fleisch: 1.0, scharf: 1.0, klassisch: 0.8, party: 1.4 } },
};
const SEG_KEYS = Object.keys(SEG);
const TAG_N = { klassisch: 'Klassisch', fleisch: 'Fleisch', veggie: 'Veggie', scharf: 'Scharf', suess: 'Süß', trend: 'Trend', premium: 'Premium', party: 'Party' };

/* ---------- Zutaten-Gruppen (Lieferanten) ---------- */
const GROUPS = {
  gemuese:   { n: 'Kartoffeln & Gemüse', i: '🥔' },
  fleisch:   { n: 'Fleisch & Wurst', i: '🥩' },
  brot:      { n: 'Brot & Backwaren', i: '🥖' },
  getraenke: { n: 'Getränke', i: '🥤' },
  basis:     { n: 'Soßen, Öle & Gewürze', i: '🧂' },
};
const SUPPLIERS = {
  discount: { n: 'Discount-Großhandel', i: '📦', cost: 0.82, taste: -7, img: -0.02, d: 'Billig, aber man schmeckt es.' },
  standard: { n: 'Standard-Großhandel', i: '🚛', cost: 1.0, taste: 0, img: 0, d: 'Solide Ware zum Marktpreis.' },
  regional: { n: 'Regionale Erzeuger', i: '🌾', cost: 1.22, taste: 5, img: 0.02, d: 'Frisch vom Hof um die Ecke. Gutes Image.' },
  premium:  { n: 'Premium-Feinkost', i: '✨', cost: 1.55, taste: 10, img: 0.03, d: 'Beste Qualität für Feinschmecker.' },
};

/* ---------- Kategorien & Baukasten ----------
   o: n=Name c=Kosten(€) t=Geschmack h=Gesundheit s=Tempo tag=[...] res=Forschung no=[Tags entfernen] */
const CATS = {
  pommes: {
    n: 'Pommes', i: '🍟', ref: 3.8, eq: 'fritteuse', kind: 'main', base: { t: 18, h: 25, s: 86 }, tags: ['klassisch'],
    slots: [
      { id: 'kartoffel', n: 'Kartoffel', g: 'gemuese', o: [
        { n: 'Standard-Kartoffel', c: 0.22 }, { n: 'Regional, festkochend', c: 0.38, t: 7 },
        { n: 'Bio-Kartoffel', c: 0.55, t: 9, h: 6, tag: ['premium'] }, { n: 'Süßkartoffel', c: 0.75, t: 10, h: 8, tag: ['trend'], no: ['klassisch'], res: 'suesskartoffel' } ] },
      { id: 'schnitt', n: 'Schnitt', g: 'gemuese', o: [
        { n: 'Klassisch', c: 0 }, { n: 'Dünn & knusprig', c: 0, t: 3, s: 4 }, { n: 'Steakhouse (dick)', c: 0.03, t: 4, s: -5 },
        { n: 'Wedges', c: 0.05, t: 6, s: -8, tag: ['klassisch'] }, { n: 'Waffelpommes', c: 0.08, t: 8, s: -6, tag: ['trend'], res: 'suesskartoffel' } ] },
      { id: 'fett', n: 'Frittierfett', g: 'basis', o: [
        { n: 'Billigfett', c: 0.04, t: -6, h: -8 }, { n: 'Rapsöl', c: 0.09 }, { n: 'Erdnussöl', c: 0.15, t: 4 }, { n: 'Rinderfett', c: 0.14, t: 8, h: -6, tag: ['klassisch'] } ] },
      { id: 'gewuerz', n: 'Würzung', g: 'basis', o: [
        { n: 'Salz', c: 0.01 }, { n: 'Paprikasalz', c: 0.02, t: 2 }, { n: 'Chili-Salz', c: 0.03, t: 3, tag: ['scharf'] },
        { n: 'Rosmarin-Meersalz', c: 0.06, t: 5, tag: ['premium'] }, { n: 'Trüffelsalz', c: 0.45, t: 12, tag: ['premium'], res: 'premium' } ] },
      { id: 'sosse', n: 'Soße', g: 'basis', o: [
        { n: 'Ohne', c: 0, t: -4, h: 2 }, { n: 'Ketchup', c: 0.08, t: 3, tag: ['suess'] }, { n: 'Mayo', c: 0.08, t: 4, h: -3 },
        { n: 'Rot-Weiß', c: 0.15, t: 6, h: -4, tag: ['klassisch'] }, { n: 'Hausgemachte Aioli', c: 0.25, t: 10, res: 'hausgemacht' },
        { n: 'Chili-Cheese', c: 0.35, t: 9, h: -6, tag: ['scharf', 'party'], res: 'hausgemacht' }, { n: 'Trüffelmayo', c: 0.55, t: 15, tag: ['premium'], res: 'premium' } ] },
    ] },
  wurst: {
    n: 'Wurst', i: '🌭', ref: 4.6, eq: 'grill', kind: 'main', base: { t: 22, h: 15, s: 82 }, tags: ['fleisch', 'klassisch'],
    slots: [
      { id: 'wurst', n: 'Wurst', g: 'fleisch', o: [
        { n: 'Schweinebratwurst', c: 0.45 }, { n: 'Rindswurst', c: 0.65, t: 5 }, { n: 'Thüringer Rostbratwurst', c: 0.7, t: 7, tag: ['klassisch'] },
        { n: 'Bio-Bratwurst', c: 1.0, t: 9, h: 4, tag: ['premium'] }, { n: 'Veggie-Wurst', c: 0.8, t: 3, h: 10, tag: ['veggie', 'trend'], no: ['fleisch', 'klassisch'], res: 'veggie' } ] },
      { id: 'sosse', n: 'Soße', g: 'basis', o: [
        { n: 'Curry-Ketchup', c: 0.1, t: 4 }, { n: 'Senf', c: 0.05, t: 2, no: [] }, { n: 'Höllenfeuer-Soße', c: 0.2, t: 6, tag: ['scharf', 'party'] },
        { n: 'Hausgemachte Currysoße', c: 0.25, t: 11, tag: ['klassisch'], res: 'hausgemacht' }, { n: 'Mango-Curry', c: 0.3, t: 8, tag: ['trend'], res: 'hausgemacht' } ] },
      { id: 'beilage', n: 'Beilage', g: 'brot', o: [
        { n: 'Ohne', c: 0, s: 3 }, { n: 'Brötchen', c: 0.15, t: 2 }, { n: 'Kleine Pommes', c: 0.4, t: 6, s: -5 } ] },
      { id: 'topping', n: 'Topping', g: 'basis', o: [
        { n: 'Currypulver', c: 0.02, t: 2 }, { n: 'Röstzwiebeln', c: 0.08, t: 4 }, { n: 'Jalapeños', c: 0.12, t: 4, tag: ['scharf'] },
        { n: 'Blattgold', c: 2.5, t: 3, tag: ['premium', 'trend'], res: 'premium' } ] },
    ] },
  burger: {
    n: 'Burger', i: '🍔', ref: 7.5, eq: 'grill', kind: 'main', res: 'burger', base: { t: 25, h: 18, s: 70 }, tags: ['fleisch'],
    slots: [
      { id: 'broetchen', n: 'Brötchen', g: 'brot', o: [
        { n: 'Standard-Bun', c: 0.2 }, { n: 'Brioche', c: 0.4, t: 6 }, { n: 'Vollkorn', c: 0.3, h: 8 }, { n: 'Laugen-Bun', c: 0.35, t: 5, tag: ['klassisch'] } ] },
      { id: 'patty', n: 'Patty', g: 'fleisch', o: [
        { n: 'Rind (Discount)', c: 0.9 }, { n: 'Rind regional', c: 1.5, t: 8 }, { n: 'Crispy Chicken', c: 1.1, t: 5, h: 3 },
        { n: 'Pulled Pork', c: 1.6, t: 9, tag: ['trend'] }, { n: 'Veggie-Patty', c: 1.2, t: 4, h: 10, tag: ['veggie', 'trend'], no: ['fleisch'], res: 'veggie' },
        { n: 'Wagyu', c: 4.5, t: 18, tag: ['premium'], res: 'premium' } ] },
      { id: 'kaese', n: 'Käse', g: 'basis', o: [
        { n: 'Ohne', c: 0, h: 2 }, { n: 'Scheiblettenkäse', c: 0.12, t: 3 }, { n: 'Cheddar', c: 0.25, t: 6 }, { n: 'Ziegenkäse', c: 0.5, t: 8, tag: ['premium'] } ] },
      { id: 'extras', n: 'Extras', g: 'gemuese', o: [
        { n: 'Salat & Tomate', c: 0.2, t: 2, h: 5 }, { n: 'Bacon', c: 0.45, t: 7, h: -5, tag: ['party'] }, { n: 'Jalapeños', c: 0.15, t: 4, tag: ['scharf'] },
        { n: 'Spiegelei', c: 0.3, t: 5 }, { n: 'Röstzwiebeln', c: 0.1, t: 3, tag: ['klassisch'] } ] },
      { id: 'sosse', n: 'Soße', g: 'basis', o: [
        { n: 'Burgersoße', c: 0.08, t: 3 }, { n: 'BBQ', c: 0.1, t: 5, tag: ['klassisch'] }, { n: 'Hausgemachte Soße', c: 0.25, t: 9, res: 'hausgemacht' },
        { n: 'Trüffelmayo', c: 0.55, t: 14, tag: ['premium'], res: 'premium' } ] },
    ] },
  wrap: {
    n: 'Wraps', i: '🌯', ref: 6.5, eq: 'grill', kind: 'main', res: 'wraps', base: { t: 22, h: 38, s: 78 }, tags: [],
    slots: [
      { id: 'fladen', n: 'Fladen', g: 'brot', o: [
        { n: 'Weizen-Tortilla', c: 0.25 }, { n: 'Vollkorn', c: 0.3, h: 8 }, { n: 'Spinat-Tortilla', c: 0.4, t: 3, h: 3, tag: ['trend'] } ] },
      { id: 'fuellung', n: 'Füllung', g: 'fleisch', o: [
        { n: 'Hähnchen', c: 1.0, t: 6, tag: ['fleisch'] }, { n: 'Falafel', c: 0.8, t: 6, h: 6, tag: ['veggie'] },
        { n: 'Halloumi', c: 1.2, t: 8, tag: ['veggie', 'trend'] }, { n: 'Pulled Beef', c: 1.8, t: 10, tag: ['fleisch', 'party'] } ] },
      { id: 'extras', n: 'Extras', g: 'gemuese', o: [
        { n: 'Salat, Tomate, Gurke', c: 0.25, t: 2, h: 6 }, { n: 'Krautsalat', c: 0.2, t: 3, h: 3 }, { n: 'Jalapeños & Käse', c: 0.35, t: 6, h: -3, tag: ['scharf'] } ] },
      { id: 'sosse', n: 'Soße', g: 'basis', o: [
        { n: 'Knoblauch', c: 0.1, t: 5 }, { n: 'Scharfe Soße', c: 0.1, t: 4, tag: ['scharf'] }, { n: 'Hausgemachte Kräutersoße', c: 0.25, t: 8, h: 2, res: 'hausgemacht' } ] },
    ] },
  salat: {
    n: 'Salate & Bowls', i: '🥗', ref: 6.8, eq: 'kuehltheke', kind: 'main', res: 'salate', base: { t: 16, h: 72, s: 86 }, tags: ['veggie'],
    slots: [
      { id: 'basis', n: 'Basis', g: 'gemuese', o: [
        { n: 'Eisberg', c: 0.4 }, { n: 'Gemischter Salat', c: 0.7, t: 5, h: 5 }, { n: 'Rucola', c: 0.9, t: 7, tag: ['premium'] }, { n: 'Quinoa-Bowl', c: 1.2, t: 8, h: 10, tag: ['trend'] } ] },
      { id: 'topping', n: 'Topping', g: 'fleisch', o: [
        { n: 'Ohne', c: 0, h: 2 }, { n: 'Hähnchenstreifen', c: 0.9, t: 7, h: 3, tag: ['fleisch'], no: ['veggie'] }, { n: 'Feta', c: 0.6, t: 6 },
        { n: 'Falafel', c: 0.7, t: 7, tag: ['trend'] }, { n: 'Avocado', c: 1.1, t: 8, h: 8, tag: ['trend'] } ] },
      { id: 'dressing', n: 'Dressing', g: 'basis', o: [
        { n: 'Joghurt', c: 0.1, t: 3, h: 3 }, { n: 'Balsamico', c: 0.12, t: 4 }, { n: 'Hausgemachtes Dressing', c: 0.3, t: 8, res: 'hausgemacht' } ] },
    ] },
  getraenke: {
    n: 'Getränke', i: '🥤', ref: 2.6, eq: null, kind: 'drink', base: { t: 30, h: 30, s: 98 }, tags: [],
    slots: [
      { id: 'getraenk', n: 'Getränk', g: 'getraenke', o: [
        { n: 'Dosen-Cola', c: 0.35 }, { n: 'Marken-Limo', c: 0.55, t: 6 }, { n: 'Wasser', c: 0.15, t: -5, h: 20 }, { n: 'Eistee', c: 0.4, t: 5, tag: ['suess'] },
        { n: 'Bier', c: 0.6, t: 8, h: -10, tag: ['party'] }, { n: 'Hausgemachte Limo', c: 0.4, t: 12, h: 5, tag: ['trend'], res: 'hausgemacht' } ] },
      { id: 'groesse', n: 'Größe', g: 'getraenke', o: [
        { n: '0,33 l', c: 0 }, { n: '0,5 l', c: 0.2, t: 4 }, { n: '1 l (Familie)', c: 0.45, t: 6, s: -2 } ] },
      { id: 'becher', n: 'Gebinde', g: 'basis', o: [
        { n: 'Plastikbecher', c: 0.03 }, { n: 'Mehrweg mit Pfand', c: 0.06, tag: ['trend'] }, { n: 'Glasflasche', c: 0.1, t: 3, tag: ['premium'] } ] },
    ] },
  dessert: {
    n: 'Desserts', i: '🍦', ref: 3.6, eq: 'kuehltheke', kind: 'dessert', res: 'desserts', base: { t: 25, h: 15, s: 90 }, tags: ['suess'],
    slots: [
      { id: 'art', n: 'Dessert', g: 'basis', o: [
        { n: 'Softeis', c: 0.4 }, { n: 'Belgische Waffel', c: 0.5, t: 5 }, { n: 'Churros', c: 0.45, t: 6, tag: ['trend'] },
        { n: 'Kuchen', c: 0.6, t: 4, tag: ['klassisch'] }, { n: 'Frozen Yogurt', c: 0.6, t: 5, h: 15, tag: ['trend'] } ] },
      { id: 'topping', n: 'Topping', g: 'basis', o: [
        { n: 'Ohne', c: 0 }, { n: 'Schokosoße', c: 0.1, t: 4 }, { n: 'Bunte Streusel', c: 0.06, t: 3 },
        { n: 'Frische Früchte', c: 0.35, t: 6, h: 10 }, { n: 'Karamell-Meersalz', c: 0.3, t: 8, tag: ['premium'] } ] },
    ] },
};
const CAT_KEYS = Object.keys(CATS);

/* ---------- Ausstattung ---------- */
const EQUIP = {
  fritteuse:  { n: 'Fritteuse', i: '🍟', max: 3, cost: [0, 4500, 14000], res: [null, null, 'fritteuse3'], d: 'Nötig für Pommes. Höhere Stufe = schnellere Küche.' },
  grill:      { n: 'Grillstation', i: '🔥', max: 3, cost: [3500, 7500, 16000], d: 'Nötig für Wurst, Burger & Wraps. Stufen beschleunigen die Küche.' },
  kuehltheke: { n: 'Kühltheke', i: '🧊', max: 2, cost: [3000, 8000], res: ['kuehl', null], d: 'Nötig für Salate & Desserts. Senkt den Verderb.' },
  kasse:      { n: 'Kassensystem', i: '🧾', max: 3, cost: [0, 5000, 26000], res: [null, null, 'kasse2'], d: 'Schnellere Theke. Stufe 3: Bestellterminals.' },
  sitz:       { n: 'Sitzplätze', i: '🪑', max: 4, cost: [2500, 6500, 14000, 30000], d: 'Mehr Gemütlichkeit – Familien & Touristen bleiben gern.' },
  deko:       { n: 'Einrichtung', i: '🪴', max: 4, cost: [2000, 5500, 13000, 32000], d: 'Ambiente. Wichtig für Feinschmecker & Familien.' },
  hygiene:    { n: 'Hygiene-Station', i: '🧼', max: 3, cost: [1500, 4500, 10000], res: [null, null, 'hygiene'], d: 'Saubere Küche – besteht Kontrollen, bessere Bewertungen.' },
  klima:      { n: 'Klimaanlage', i: '❄️', max: 1, cost: [6500], d: 'Keine Einbußen bei Hitze – im Gegenteil.' },
  lieferung:  { n: 'Lieferstation', i: '🛵', max: 3, cost: [9000, 16000, 32000], res: ['lieferdienst', null, 'app'], d: 'Lieferdienst! Braucht Fahrer. Regen = viele Bestellungen.' },
};
const EQ_KEYS = Object.keys(EQUIP);

/* ---------- Ladenformate ---------- */
const FORMATS = {
  bude: { n: 'Imbissbude', i: '🛖', cost: 10000, rentMul: 0.5, amb: 6, maxStaff: 4, vis: 1.0, value: 0.6,
    eqMax: { fritteuse: 2, grill: 2, kuehltheke: 1, kasse: 2, sitz: 1, deko: 2, hygiene: 2, klima: 0, lieferung: 1 },
    start: { fritteuse: 1, kasse: 1, grill: 1 }, d: 'Klein, günstig, ideal zum Start. Mit Fritteuse & kleinem Grill.' },
  truck: { n: 'Foodtruck', i: '🚚', cost: 24000, rentFix: 35, amb: 10, maxStaff: 3, vis: 1.3, mobile: true, res: 'foodtruck', value: 0.65,
    eqMax: { fritteuse: 2, grill: 2, kuehltheke: 1, kasse: 2, sitz: 0, deko: 1, hygiene: 2, klima: 0, lieferung: 0 },
    start: { fritteuse: 1, kasse: 1, grill: 1 }, d: 'Fährt dahin, wo was los ist – Stadtfeste, Spiele, Badesee. Leidet unter Regen.' },
  schnell: { n: 'Schnellrestaurant', i: '🏪', cost: 65000, rentMul: 1.4, amb: 20, maxStaff: 10, vis: 1.7, value: 0.65,
    eqMax: { fritteuse: 3, grill: 3, kuehltheke: 2, kasse: 3, sitz: 3, deko: 3, hygiene: 3, klima: 1, lieferung: 3 },
    start: { fritteuse: 1, kasse: 1, grill: 1, sitz: 1 }, d: 'Richtiges Ladenlokal mit Sitzplätzen und viel Kapazität.' },
  restaurant: { n: 'Großrestaurant', i: '🏛️', cost: 180000, rentMul: 2.6, amb: 34, maxStaff: 18, vis: 2.3, res: 'grossgastro', value: 0.7,
    eqMax: { fritteuse: 3, grill: 3, kuehltheke: 2, kasse: 3, sitz: 4, deko: 4, hygiene: 3, klima: 1, lieferung: 3 },
    start: { fritteuse: 2, kasse: 2, grill: 1, sitz: 2, deko: 1, hygiene: 1 }, d: 'Flaggschiff-Filiale. Riesige Kapazität, starkes Ambiente.' },
  drivein: { n: 'Drive-in', i: '🚗', cost: 260000, rentMul: 2.0, amb: 22, maxStaff: 16, vis: 2.0, res: 'drivein', onlyTypes: ['stadtrand', 'industrie'], traffic: 1.8, value: 0.7,
    eqMax: { fritteuse: 3, grill: 3, kuehltheke: 2, kasse: 3, sitz: 2, deko: 3, hygiene: 3, klima: 1, lieferung: 3 },
    start: { fritteuse: 2, kasse: 2, grill: 1, sitz: 1 }, d: 'Autofahrer-Magnet an der Ausfallstraße. Nur am Stadtrand/Industrie.' },
};
const FMT_KEYS = Object.keys(FORMATS);

const HOURS = {
  mittag: { n: 'Nur Mittag', d: '11–15 Uhr', h: 4.5, mul: 0.55, nacht: 0.05, cost: 0.6 },
  normal: { n: 'Normal', d: '11–22 Uhr', h: 11, mul: 1, nacht: 0.6, cost: 1 },
  lang:   { n: 'Lang', d: '10–24 Uhr', h: 14, mul: 1.12, nacht: 1.2, cost: 1.15 },
  nacht:  { n: 'Bis spät nachts', d: '11–4 Uhr', h: 17, mul: 1.15, nacht: 2.6, cost: 1.35 },
};

/* ---------- Standort-Typen ---------- */
const LOCT = {
  bahnhof:  { n: 'Bahnhof', i: '🚉', col: '#6b6f8a', traffic: 7200, rent: 150, slots: 4, mix: { schueler: .12, studis: .12, arbeiter: .18, buero: .24, familien: .06, touristen: .12, gourmets: .04, nacht: .12 }, wk: [1, 1, 1, 1, 1.1, 0.85, 0.75] },
  einkauf:  { n: 'Einkaufsmeile', i: '🛍️', col: '#a06aa8', traffic: 8000, rent: 210, slots: 5, mix: { schueler: .16, studis: .1, arbeiter: .06, buero: .14, familien: .26, touristen: .14, gourmets: .08, nacht: .06 }, wk: [0.85, 0.85, 0.9, 0.95, 1.1, 1.45, 0.3] },
  altstadt: { n: 'Altstadt', i: '⛪', col: '#b58a5a', traffic: 5600, rent: 170, slots: 4, mix: { schueler: .04, studis: .08, arbeiter: .04, buero: .1, familien: .18, touristen: .3, gourmets: .16, nacht: .1 }, wk: [0.8, 0.8, 0.85, 0.9, 1.1, 1.4, 1.3] },
  uni:      { n: 'Uni-Campus', i: '🎓', col: '#4d8cc4', traffic: 4600, rent: 75, slots: 3, mix: { schueler: .02, studis: .66, arbeiter: .04, buero: .12, familien: .02, touristen: .02, gourmets: .04, nacht: .08 }, wk: [1.1, 1.15, 1.15, 1.1, 0.9, 0.3, 0.25], holiday: 0.45 },
  industrie:{ n: 'Industriegebiet', i: '🏭', col: '#7d7468', traffic: 3600, rent: 50, slots: 3, mix: { arbeiter: .72, buero: .12, nacht: .06, studis: .04, schueler: .02, familien: .02, touristen: 0, gourmets: .02 }, wk: [1.1, 1.1, 1.1, 1.1, 1, 0.35, 0.1] },
  buero:    { n: 'Bürogebiet', i: '🏢', col: '#5a8a96', traffic: 5200, rent: 155, slots: 4, mix: { buero: .68, arbeiter: .06, studis: .04, gourmets: .1, familien: .02, touristen: .02, schueler: .02, nacht: .06 }, wk: [1.1, 1.15, 1.15, 1.1, 0.95, 0.2, 0.1] },
  wohn:     { n: 'Wohngebiet', i: '🏘️', col: '#6a9a62', traffic: 3000, rent: 45, slots: 3, mix: { familien: .44, schueler: .24, arbeiter: .1, studis: .06, buero: .06, nacht: .06, touristen: 0, gourmets: .04 }, wk: [0.9, 0.9, 0.9, 0.95, 1.05, 1.2, 1.15] },
  schule:   { n: 'Schulzentrum', i: '🏫', col: '#c9a83c', traffic: 2600, rent: 40, slots: 2, mix: { schueler: .78, familien: .1, buero: .06, arbeiter: .04, studis: .02, touristen: 0, gourmets: 0, nacht: 0 }, wk: [1.15, 1.15, 1.15, 1.15, 1.1, 0.15, 0.1], holiday: 0.12 },
  stadion:  { n: 'Stadion', i: '🏟️', col: '#4f9a7a', traffic: 1300, rent: 65, slots: 3, mix: { arbeiter: .3, nacht: .3, studis: .14, familien: .12, schueler: .08, buero: .04, touristen: .02, gourmets: 0 }, wk: [1, 1, 1, 1, 1, 1.2, 1.1] },
  kiez:     { n: 'Ausgehviertel', i: '🍻', col: '#c45a72', traffic: 4200, rent: 115, slots: 4, mix: { nacht: .52, studis: .24, arbeiter: .06, buero: .06, touristen: .06, gourmets: .06, schueler: 0, familien: 0 }, wk: [0.6, 0.65, 0.75, 0.95, 1.6, 1.9, 0.8] },
  see:      { n: 'Badesee', i: '🏖️', col: '#3f9bb8', traffic: 3200, rent: 85, slots: 3, mix: { familien: .38, touristen: .2, schueler: .16, studis: .14, nacht: .04, arbeiter: .04, buero: .02, gourmets: .02 }, wk: [0.8, 0.8, 0.85, 0.9, 1.05, 1.6, 1.6], summer: true },
  stadtrand:{ n: 'Gewerbegebiet an der B-Straße', i: '🛣️', col: '#8a7f5a', traffic: 4200, rent: 45, slots: 3, mix: { arbeiter: .36, familien: .22, buero: .14, schueler: .06, studis: .06, nacht: .1, touristen: .04, gourmets: .02 }, wk: [1, 1, 1, 1, 1.05, 1.15, 0.7] },
  hafen:    { n: 'Hafenpromenade', i: '⚓', col: '#3d7fa8', traffic: 5200, rent: 130, slots: 4, mix: { touristen: .36, familien: .22, gourmets: .14, studis: .08, nacht: .1, arbeiter: .06, buero: .04, schueler: 0 }, wk: [0.8, 0.8, 0.85, 0.9, 1.1, 1.5, 1.45], summer: true },
  ski:      { n: 'Skigebiet', i: '⛷️', col: '#8fb4d6', traffic: 3400, rent: 95, slots: 3, mix: { touristen: .48, familien: .22, studis: .12, gourmets: .1, nacht: .08, arbeiter: 0, buero: 0, schueler: 0 }, wk: [0.8, 0.8, 0.8, 0.85, 1.1, 1.6, 1.5], winter: true },
};

/* ---------- Städte ----------
   Karte: 4x4-Raster. deco = Zellen ohne Standort (Park, Wasser, Wald) */
const CITIES = {
  neustadt: { n: 'Neustadt', pop: 160000, cost: 0, tMul: 1.0, rMul: 1.0, d: 'Deine Heimatstadt. Bodenständig, gemischtes Publikum.',
    locs: [ ['bahnhof', 'Hauptbahnhof'], ['einkauf', 'Fußgängerzone'], ['altstadt', 'Altstadt'], ['uni', 'Uni-Campus'],
            ['industrie', 'Industriepark Nord'], ['buero', 'Bürostadt West'], ['wohn', 'Siedlung Sonnenhang'], ['schule', 'Schulzentrum'],
            ['stadion', 'Stadion am Fluss'], ['kiez', 'Kneipenviertel'], ['see', 'Badesee'], ['stadtrand', 'Gewerbegebiet B7'] ],
    cells: [4, 9, 5, 2, 0, 7, 12, 13, 15, 6, 11, 8], deco: { 1: 'park', 3: 'wald', 10: 'wasser', 14: 'park' } },
  bergheim: { n: 'Bergheim', pop: 75000, cost: 70000, tMul: 0.85, rMul: 0.85, d: 'Kleine Stadt in den Bergen. Touristen im Sommer UND Winter.',
    locs: [ ['bahnhof', 'Bahnhof Bergheim'], ['altstadt', 'Marktplatz'], ['ski', 'Skigebiet Hohe Alm'], ['see', 'Bergsee'],
            ['wohn', 'Talsiedlung'], ['schule', 'Gymnasium'], ['stadtrand', 'Gewerbe Talstraße'], ['einkauf', 'Kurpromenade'], ['kiez', 'Après-Ski-Gasse'] ],
    cells: [9, 5, 2, 11, 12, 13, 15, 6, 1], deco: { 0: 'wald', 3: 'berg', 4: 'wald', 7: 'berg', 8: 'park', 10: 'wasser', 14: 'wald' } },
  hafenstadt: { n: 'Hafenstadt', pop: 420000, cost: 160000, tMul: 1.35, rMul: 1.3, d: 'Große Hafenstadt mit Kiez, Touristen und viel Industrie.',
    locs: [ ['bahnhof', 'Hafenbahnhof'], ['hafen', 'Hafenpromenade'], ['altstadt', 'Speicherstadt'], ['industrie', 'Werft'],
            ['industrie', 'Containerterminal'], ['kiez', 'Reeperkiez'], ['buero', 'Hafen-City'], ['uni', 'Technische Uni'],
            ['wohn', 'Altona-Süd'], ['schule', 'Schulcampus'], ['einkauf', 'Einkaufszentrum'], ['stadion', 'Arena'], ['stadtrand', 'Autohof A7'] ],
    cells: [5, 13, 9, 12, 14, 10, 6, 2, 1, 0, 4, 3, 7], deco: { 8: 'park', 11: 'wasser', 15: 'wasser' } },
  rheinfurt: { n: 'Rheinfurt', pop: 1150000, cost: 550000, tMul: 1.8, rMul: 1.75, d: 'Die Metropole. Riesige Kundenmengen, harte Konkurrenz, teure Mieten.',
    locs: [ ['bahnhof', 'Zentralbahnhof'], ['einkauf', 'Königsallee'], ['altstadt', 'Altstadt am Rhein'], ['buero', 'Bankenviertel'],
            ['buero', 'Medienhafen'], ['uni', 'Universität'], ['kiez', 'Szeneviertel'], ['industrie', 'Chemiepark'],
            ['wohn', 'Gartenstadt'], ['wohn', 'Neubaugebiet Ost'], ['schule', 'Bildungscampus'], ['stadion', 'Rheinstadion'], ['see', 'Rheinstrand'], ['stadtrand', 'Gewerbering Süd'] ],
    cells: [5, 6, 9, 2, 3, 1, 10, 15, 0, 7, 4, 12, 13, 11], deco: { 8: 'park', 14: 'wasser' } },
};
const CITY_KEYS = Object.keys(CITIES);

/* ---------- Forschung ---------- */
const RESEARCH = {
  hausgemacht:   { n: 'Hausgemachte Soßen', i: '🥫', cost: 7000, days: 8, d: 'Aioli, Currysoße, Limo & Co. selbst gemacht – deutlich besserer Geschmack.' },
  suesskartoffel:{ n: 'Pommes-Spezialitäten', i: '🍠', cost: 6000, days: 7, d: 'Süßkartoffel- und Waffelpommes.' },
  kuehl:         { n: 'Kühlkette', i: '🧊', cost: 5000, days: 6, d: 'Schaltet die Kühltheke frei (für Salate & Desserts).' },
  burger:        { n: 'Burger-Linie', i: '🍔', cost: 14000, days: 12, d: 'Burger ins Sortiment – hoher Preis, hohe Marge.' },
  veggie:        { n: 'Veggie-Linie', i: '🌱', cost: 11000, days: 10, d: 'Veggie-Wurst & Veggie-Patty – Studis & Büroleute lieben es.' },
  salate:        { n: 'Salate & Bowls', i: '🥗', cost: 9000, days: 9, req: ['kuehl'], d: 'Gesunde Hauptgerichte für Büro und Uni.' },
  desserts:      { n: 'Desserts', i: '🍦', cost: 9000, days: 9, req: ['kuehl'], d: 'Eis, Waffeln, Churros – extra Umsatz pro Kunde, Bombe bei Hitze.' },
  foodtruck:     { n: 'Foodtrucks', i: '🚚', cost: 18000, days: 10, d: 'Mobile Küche, die du jeden Tag woanders hinstellen kannst.' },
  wraps:         { n: 'Wraps', i: '🌯', cost: 16000, days: 12, req: ['burger'], d: 'Leichte Hauptgerichte zum Mitnehmen.' },
  hygiene:       { n: 'Hygienekonzept', i: '🧼', cost: 12000, days: 8, d: 'Hygiene-Station Stufe 3, bessere Grundhygiene überall.' },
  fritteuse3:    { n: 'Hochleistungs-Fritteuse', i: '⚡', cost: 20000, days: 12, d: 'Fritteuse Stufe 3.' },
  premium:       { n: 'Premium-Zutaten', i: '💎', cost: 28000, days: 14, req: ['hausgemacht'], d: 'Trüffel, Wagyu, Blattgold. Für Feinschmecker.' },
  akademie:      { n: 'Imbiss-Akademie', i: '🎓', cost: 40000, days: 18, d: 'Schulungen kosten die Hälfte und bringen mehr. +Moral für alle.' },
  socialmedia:   { n: 'Social-Media-Team', i: '📱', cost: 30000, days: 14, d: 'Social-Media- & Influencer-Kampagnen wirken doppelt.' },
  kasse2:        { n: 'Bestellterminals', i: '🖥️', cost: 30000, days: 15, req: ['fritteuse3'], d: 'Kassensystem Stufe 3: Theke deutlich schneller.' },
  lieferdienst:  { n: 'Lieferdienst', i: '🛵', cost: 35000, days: 18, d: 'Lieferstationen & Fahrer. Neue Kundschaft von zu Hause.' },
  grossgastro:   { n: 'Großgastronomie', i: '🏛️', cost: 55000, days: 20, d: 'Schaltet das Großrestaurant frei.' },
  app:           { n: 'Bestell-App', i: '📲', cost: 90000, days: 28, req: ['lieferdienst', 'socialmedia'], d: 'Eigene App: +40 % Lieferungen, mehr junge Kundschaft, Lieferstation Stufe 3.' },
  zentralkueche: { n: 'Zentralküche', i: '🏭', cost: 80000, days: 22, req: ['grossgastro'], d: 'Pro Stadt eine Zentralküche: günstiger, sauberer, gleichbleibend gut.' },
  drivein:       { n: 'Drive-in', i: '🚗', cost: 140000, days: 28, req: ['grossgastro'], d: 'Drive-in-Restaurants an der Ausfallstraße.' },
  produktion:    { n: 'Eigene Produktion', i: '🚜', cost: 180000, days: 30, req: ['zentralkueche'], d: 'Eigener Kartoffelhof, Metzgerei, Bäckerei, Getränkeabfüllung.' },
  supermarkt:    { n: 'Supermarkt-Linie', i: '🛒', cost: 220000, days: 30, req: ['produktion', 'hausgemacht'], d: 'Deine Soßen & TK-Pommes im Supermarktregal – bundesweit.' },
  franchise:     { n: 'Franchise-System', i: '🤝', cost: 260000, days: 35, req: ['zentralkueche'], d: 'Andere eröffnen Läden unter deiner Marke. Du kassierst Gebühren.' },
  boerse:        { n: 'Börsenreife', i: '📈', cost: 400000, days: 30, req: ['franchise'], d: 'Bereitet den Börsengang vor.' },
};
const RES_KEYS = Object.keys(RESEARCH);

/* ---------- Marketing ---------- */
const CAMPAIGNS = {
  flyer:     { n: 'Flyer verteilen', i: '📄', cost: 600, days: 7, gain: 0.55, d: 'Günstig, kleine Wirkung.' },
  plakat:    { n: 'Plakatwerbung', i: '🪧', cost: 3500, days: 14, gain: 0.9, d: 'Solide Sichtbarkeit in der Stadt.' },
  social:    { n: 'Social Media', i: '📱', cost: 6000, days: 14, gain: 1.0, young: true, d: 'Erreicht vor allem junge Leute.' },
  radio:     { n: 'Radiospot', i: '📻', cost: 14000, days: 14, gain: 1.6, d: 'Starke Reichweite in der ganzen Stadt.' },
  influencer:{ n: 'Influencer-Deal', i: '🤳', cost: 16000, days: 7, gain: 2.6, young: true, risky: true, d: 'Riesig – wenn dein Essen gut ist. Sonst peinlich.' },
  sponsoring:{ n: 'Sportverein sponsern', i: '⚽', cost: 22000, days: 60, gain: 0.4, rep: 0.05, d: 'Lange Laufzeit, gutes Image.' },
  rabatt:    { n: 'Rabattaktion −20 %', i: '🏷️', cost: 1500, days: 7, gain: 0.7, discount: 0.8, d: '7 Tage alle Preise −20 %. Lockt Neukunden.' },
  tv:        { n: 'TV-Werbung (bundesweit)', i: '📺', cost: 120000, days: 14, gain: 3.2, national: true, req: 'socialmedia', d: 'Alle Städte gleichzeitig. Für Großkonzerne.' },
};

/* ---------- Eigene Produktion ---------- */
const PRODUCTION = {
  kartoffelhof: { n: 'Kartoffelhof', i: '🥔', cost: 170000, upkeep: 260, g: 'gemuese', mul: 0.68, t: 3, d: 'Kartoffeln & Gemüse 32 % günstiger und frischer.' },
  metzgerei:    { n: 'Metzgerei', i: '🥩', cost: 210000, upkeep: 320, g: 'fleisch', mul: 0.72, t: 3, d: 'Fleisch & Wurst 28 % günstiger.' },
  baeckerei:    { n: 'Großbäckerei', i: '🥖', cost: 110000, upkeep: 180, g: 'brot', mul: 0.7, t: 2, d: 'Brötchen & Fladen 30 % günstiger.' },
  abfuellung:   { n: 'Getränkeabfüllung', i: '🥤', cost: 140000, upkeep: 210, g: 'getraenke', mul: 0.6, t: 2, d: 'Getränke 40 % günstiger.' },
  manufaktur:   { n: 'Soßenmanufaktur', i: '🫙', cost: 120000, upkeep: 190, g: 'basis', mul: 0.75, t: 3, d: 'Soßen, Öle & Gewürze 25 % günstiger.' },
};
const RETAIL = {
  currysosse: { n: 'Currysoße im Glas', i: '🫙', cost: 60000, base: 1.0 },
  tkpommes:   { n: 'TK-Pommes', i: '🍟', cost: 80000, base: 1.25, needs: 'kartoffelhof' },
  burgersosse:{ n: 'Burgersoße', i: '🍔', cost: 60000, base: 0.9, needs: 'manufaktur' },
  limo:       { n: 'Kult-Limo', i: '🥤', cost: 70000, base: 1.1, needs: 'abfuellung' },
};

/* ---------- Konkurrenz ---------- */
const COMPETITORS = {
  brutzel: { n: 'Brutzelbude', i: '🔥', col: '#e0533f', strat: 'billig', q: 30, price: 0.88, cats: ['pommes', 'wurst', 'getraenke'], tags: ['klassisch'], cash: 60000,
    start: { neustadt: [['bahnhof', 'bude'], ['industrie', 'bude'], ['kiez', 'bude']], hafenstadt: [['industrie', 'bude'], ['kiez', 'bude'], ['bahnhof', 'bude']], rheinfurt: [['industrie', 'schnell'], ['bahnhof', 'bude']] } },
  baron:   { n: 'Burger Baron', i: '👑', col: '#e8b030', strat: 'expansion', q: 52, price: 1.05, cats: ['burger', 'pommes', 'getraenke', 'dessert'], tags: ['klassisch', 'suess'], cash: 140000,
    start: { neustadt: [['einkauf', 'schnell']], hafenstadt: [['einkauf', 'schnell'], ['bahnhof', 'schnell']], rheinfurt: [['einkauf', 'restaurant'], ['bahnhof', 'schnell'], ['stadtrand', 'drivein']] } },
  grill:   { n: 'Grillmeister Express', i: '🍖', col: '#9b6ad8', strat: 'normal', q: 55, price: 1.0, cats: ['wurst', 'pommes', 'wrap', 'getraenke'], tags: ['fleisch', 'scharf'], cash: 90000,
    start: { neustadt: [['buero', 'bude'], ['stadion', 'bude']], bergheim: [['altstadt', 'bude']], hafenstadt: [['hafen', 'schnell']], rheinfurt: [['kiez', 'schnell'], ['buero', 'schnell']] } },
  gruen:   { n: 'Grünzeug', i: '🥗', col: '#47b07a', strat: 'gesund', q: 64, price: 1.22, cats: ['salat', 'wrap', 'getraenke', 'dessert'], tags: ['veggie', 'trend'], cash: 70000,
    start: { hafenstadt: [['uni', 'schnell'], ['buero', 'bude']], rheinfurt: [['uni', 'schnell'], ['buero', 'schnell']] }, enterDay: 60 },
  gourmet: { n: 'Le Frit Gourmet', i: '🍷', col: '#4a8fe0', strat: 'premium', q: 80, price: 1.55, cats: ['pommes', 'burger', 'getraenke', 'dessert'], tags: ['premium', 'trend'], cash: 120000,
    start: { bergheim: [['ski', 'schnell']], hafenstadt: [['altstadt', 'schnell']], rheinfurt: [['altstadt', 'restaurant'], ['einkauf', 'schnell']] }, enterDay: 120 },
};

/* ---------- Personal ---------- */
const ROLES = {
  koch:    { n: 'Koch/Köchin', s: 'Küche', i: '👨‍🍳' },
  verkauf: { n: 'Verkauf/Service', s: 'Theke', i: '🧑‍💼' },
  fahrer:  { n: 'Fahrer/in', s: 'Lieferung', i: '🛵', res: 'lieferdienst' },
  leiter:  { n: 'Filialleitung', s: 'Leitung', i: '🧑‍✈️' },
  chef:    { n: 'Inhaber/in (du)', s: 'Alles', i: '⭐' },
};
const TRAITS = {
  fleissig:      { n: 'Fleißig', good: 1, d: '+15 % Tempo' },
  faul:          { n: 'Faul', good: 0, d: '−15 % Tempo' },
  freundlich:    { n: 'Freundlich', good: 1, d: 'Gäste zufriedener' },
  muerrisch:     { n: 'Mürrisch', good: 0, d: 'Gäste unzufriedener' },
  talent:        { n: 'Naturtalent', good: 1, d: 'Lernt doppelt so schnell' },
  perfektionist: { n: 'Perfektionist', good: 1, d: 'Besserer Geschmack, etwas langsamer' },
  unzuverlaessig:{ n: 'Unzuverlässig', good: 0, d: 'Fehlt öfter' },
  langfinger:    { n: 'Langfinger', good: 0, hidden: true, d: 'Greift in die Kasse…' },
  teamplayer:    { n: 'Teamplayer', good: 1, d: 'Hebt die Moral der Kollegen' },
  belastbar:     { n: 'Belastbar', good: 1, d: 'Kein Stress bei Ansturm' },
  sauber:        { n: 'Sauberkeitsfan', good: 1, d: 'Bessere Hygiene' },
};
const FIRST = ['Anna', 'Ben', 'Clara', 'Deniz', 'Emma', 'Finn', 'Greta', 'Hannes', 'Ida', 'Jonas', 'Kemal', 'Lea', 'Mats', 'Nina', 'Ole', 'Paula', 'Quentin', 'Rosa', 'Sven', 'Tilda', 'Uwe', 'Vera', 'Willi', 'Yasemin', 'Zoe', 'Ayşe', 'Bodo', 'Carla', 'Dirk', 'Elif', 'Fritz', 'Gabi', 'Heinz', 'Ilka', 'Jürgen', 'Karin', 'Lukas', 'Mia', 'Niklas', 'Olga', 'Pavel', 'Renate', 'Sami', 'Tom', 'Ulla', 'Malte', 'Svenja', 'Igor', 'Luca', 'Marie'];
const LAST = ['Becker', 'Schulz', 'Wagner', 'Yılmaz', 'Krüger', 'Hoffmann', 'Peters', 'Kowalski', 'Braun', 'Zimmermann', 'Wolf', 'Hartmann', 'Lange', 'Schmitt', 'Kaya', 'Neumann', 'Fuchs', 'Vogel', 'Busch', 'Kühn', 'Haas', 'Brandt', 'Jansen', 'Lorenz', 'Popović', 'Sommer', 'Winter', 'Engel', 'Pohl', 'Dietrich', 'Otto', 'Kraus', 'Graf', 'Roth', 'Frank', 'Schuster', 'Bauer', 'Arnold', 'Petrov', 'Ludwig'];

/* ---------- Wetter ---------- */
const WEATHER = {
  sonne:   { n: 'Sonnig', i: '☀️', traffic: 1.06, see: 1.5, truck: 1.1, deliv: 0.85 },
  wolkig:  { n: 'Bewölkt', i: '⛅', traffic: 1.0, see: 0.9, truck: 1, deliv: 1 },
  regen:   { n: 'Regen', i: '🌧️', traffic: 0.87, see: 0.35, truck: 0.6, deliv: 1.6 },
  gewitter:{ n: 'Gewitter', i: '⛈️', traffic: 0.76, see: 0.2, truck: 0.45, deliv: 1.75 },
  hitze:   { n: 'Hitze', i: '🔥', traffic: 0.94, see: 2.1, truck: 1.0, deliv: 0.9, hot: true },
  schnee:  { n: 'Schnee', i: '🌨️', traffic: 0.84, see: 0.15, truck: 0.55, deliv: 1.8, cold: true },
  frost:   { n: 'Frostig klar', i: '🥶', traffic: 0.95, see: 0.2, truck: 0.8, deliv: 1.2, cold: true },
};
// pro Monat: [Basistemperatur, Wetter-Gewichte]
const CLIMATE = [
  [1, { wolkig: 3, regen: 2, schnee: 3, frost: 3, sonne: 1 }], [3, { wolkig: 3, regen: 2, schnee: 2, frost: 2, sonne: 1 }],
  [7, { wolkig: 3, regen: 3, sonne: 2, schnee: 0.5, frost: 0.5 }], [12, { wolkig: 3, regen: 3, sonne: 3, gewitter: 0.3 }],
  [16, { sonne: 4, wolkig: 3, regen: 2, gewitter: 0.6 }], [20, { sonne: 5, wolkig: 2, regen: 2, gewitter: 1, hitze: 1 }],
  [23, { sonne: 5, wolkig: 2, regen: 1.5, gewitter: 1.2, hitze: 2.5 }], [22, { sonne: 5, wolkig: 2, regen: 1.5, gewitter: 1, hitze: 2 }],
  [17, { sonne: 4, wolkig: 3, regen: 2, gewitter: 0.4 }], [12, { wolkig: 4, regen: 3, sonne: 2 }],
  [6, { wolkig: 4, regen: 4, sonne: 1, frost: 0.5 }], [2, { wolkig: 3, regen: 2, schnee: 2.5, frost: 2.5 }],
];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const WDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/* ---------- Missionen ---------- */
const MISSIONS = [
  { id: 'm1', n: 'Eröffne deine erste Imbissbude', hint: 'Karte → Stadtteil antippen → „Hier eröffnen“', r: 2500, chk: s => ownStores(s).length >= 1 },
  { id: 'm2', n: 'Stelle jemanden ein', hint: 'Team → „Einstellen“', r: 1500, chk: s => s.staff.filter(x => x.role !== 'chef').length >= 1 },
  { id: 'm3', n: 'Erfinde ein eigenes Gericht', hint: 'Menü → „Neues Gericht“', r: 2000, chk: s => s.stats.created >= 1 },
  { id: 'm4', n: 'Bediene 150 Gäste an einem Tag', r: 3000, chk: s => s.stats.maxCust >= 150 },
  { id: 'm5', n: 'Starte deine erste Forschung', hint: 'Firma → Forschung', r: 2500, chk: s => s.research.cur || Object.keys(s.research.done).length > 0 },
  { id: 'm6', n: 'Mach 600 € Gewinn an einem Tag', r: 4000, chk: s => s.stats.maxProfit >= 600 },
  { id: 'm7', n: 'Starte eine Werbekampagne', hint: 'Firma → Marketing', r: 2500, chk: s => s.stats.campaigns >= 1 },
  { id: 'm8', n: 'Besitze 3 Filialen', r: 7000, chk: s => ownStores(s).length >= 3 },
  { id: 'm9', n: 'Erreiche 35 % Bekanntheit in Neustadt', r: 9000, chk: s => (s.aw.p.neustadt || 0) >= 35 },
  { id: 'm10', n: 'Eröffne ein Schnellrestaurant', r: 12000, chk: s => ownStores(s).some(x => x.fmt === 'schnell' || x.fmt === 'restaurant' || x.fmt === 'drivein') },
  { id: 'm11', n: 'Bediene 1.000 Gäste an einem Tag', r: 18000, chk: s => s.stats.maxCust >= 1000 },
  { id: 'm12', n: 'Expandiere in eine zweite Stadt', hint: 'Karte → „＋ Neue Stadt“', r: 25000, chk: s => CITY_KEYS.filter(c => s.cities[c]).length >= 2 },
  { id: 'm13', n: 'Besitze 10 Filialen', r: 40000, chk: s => ownStores(s).length >= 10 },
  { id: 'm14', n: 'Firmenwert: 1 Mio €', r: 50000, chk: s => companyValue(s) >= 1e6 },
  { id: 'm15', n: 'Baue eine eigene Produktion', r: 60000, chk: s => Object.keys(s.prod).length >= 1 },
  { id: 'm16', n: 'Übernimm einen Konkurrenten', hint: 'Zahlen → Markt/Börse', r: 150000, chk: s => s.stats.takeovers >= 1 },
  { id: 'm17', n: 'Sei in allen 4 Städten vertreten', r: 200000, chk: s => CITY_KEYS.every(c => s.cities[c]) },
  { id: 'm18', n: 'Bring deine Firma an die Börse', r: 0, chk: s => s.ipo.done },
  { id: 'm19', n: 'Firmenwert: 25 Mio € – Imbiss-Imperator!', r: 0, chk: s => companyValue(s) >= 25e6 },
];

const LOGOS = ['🍟', '🌭', '🍔', '🔥', '👑', '🥔', '🐷', '🦆', '⭐', '🚀'];
const COLORS = ['#e8453c', '#f0a020', '#2fa86a', '#2f86d8', '#9b4fd8', '#e0559a', '#1fb3b3', '#e8e2d6'];
