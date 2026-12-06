# HeRo Sim (Web-Version)

Passwortgeschützte Spielversion für Browser und iPhone (zum Home-Bildschirm hinzufügen).
Das Spiel ist verschlüsselt (AES-256-GCM, Schlüssel per PBKDF2 aus dem Passwort) – ohne Passwort lässt es sich nicht starten.
Der Quellcode liegt nicht hier. Gebaut mit `tools/pages/build-pages.mjs` aus dem Spielprojekt.

## Sternhüpfer (`sternhuepfer/`)

Ein-Finger-Handyspiel: um Planeten kreisen, tippen zum Abspringen, die Mitte treffen für PERFEKT-Combos.
Mit Sternen, Skins, Missionen, Tagesbonus und Zonen. Läuft offline im Browser, Fortschritt im `localStorage`.

## Ölrausch (`oelrausch/`)

Erdöl-Bohrspiel fürs Handy: Bohrer mit dem Finger durch die Erdschichten lenken, Ölblasen anbohren, Felsen und Gas meiden.
Erlös in Werkstatt-Upgrades (Tank, Bohrkopf, Motor, Pumpe, Scheinwerfer) und Pferdekopfpumpen stecken, die auch offline fördern.

## Imbiss-Imperium (`imbiss/`)

Wirtschaftssimulation fürs Handy: von der Pommesbude zum Fast-Food-Konzern. Läuft in Tagen (Pause, ▶, ▶▶, ▶▶▶).
Stadtkarte mit Standorten (Laufkundschaft, Miete, Zielgruppen), Imbissbude/Foodtruck/Schnellrestaurant/Großrestaurant/Drive-in,
Rezept-Baukasten mit Preisfindung, Personal mit Können/Moral/Eigenschaften, Wetter & Jahreszeiten, Ereignisse,
Forschung, Marketing, Lieferanten & eigene Produktion, 4 Städte, KI-Konkurrenz mit Preiskämpfen, Kredite, Franchise,
Supermarkt-Linie, Börse mit Übernahmen und eigenem Börsengang, Prestige-Neustart („Vermächtnis“) mit Dauerboni,
24 Erfolge, Kundenbewertungen, Personalabteilung mit Auto-Einstellung und Sound. Spielstand im `localStorage`, übertragbar per Code.
