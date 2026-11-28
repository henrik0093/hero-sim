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

## Ackerwerk (`ackerwerk/`)

Klickbarer Prototyp einer Agrar-Betriebssoftware für Hof Jaßmeier. Eine einzige HTML-Datei ohne Server und ohne Build,
Daten im `localStorage`, Sicherung als JSON exportier- und einspielbar.

Bereiche: Übersicht mit Aufgaben, Plantafel (Ziehen mit der Maus, Abwesenheiten), Aufträge (Kanban, Leistungskatalog,
Kundenrabatt, Fuhren/Wiegescheine, Lieferschein mit Unterschrift), Kunden mit Leistungsnachweis, Schlagkartei (Karte,
Schläge einzeichnen, GeoJSON-Import, Pflanzenschutz-Doku mit Wartezeit und Höchstmenge, Sperrfristprüfung), Ortung (simuliert),
Düngeplanung, Zeiterfassung mit Stundenkonto, Maschinen mit Wartung, Tankbuch und Mängeln, Lager mit Inventur, Rechnungen
mit Storno, Zahlungserinnerung und DATEV-Export, Auswertung mit Deckungsbeitrag und Nährstoffvergleich, Fahrer-App,
globale Suche (Strg+K) und Rückgängig für jede Änderung.
