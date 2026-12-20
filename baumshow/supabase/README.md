# Baumkraxler – gemeinsame Sonderzeiten

Der Stand ist zur Einrichtung im Baumshow-Projekt vorbereitet. Die reguläre Gipfeljagd läuft weiter über die vorhandene Funktion. Die separate Tabelle enthält höchstens 72 persönliche Bestwerte für acht Spieler. Es gibt keine Kopplung an die Wochenpunkte.

1. Die Migration auf das bestehende Baumshow-Projekt anwenden. Die Funktion `baumshow_krax_times_v1` darf nur vom Backend aufgerufen werden.
2. Die eigene Edge Function `baumshow-zeiten` mit der beiliegenden Konfiguration bereitstellen. Sie verwendet die in der Laufzeit vorhandenen Supabase-Variablen. Keine Zugangsdaten ins Spiel eintragen.
3. Vom Spielursprung einen GET gegen die neue Funktion prüfen. Die Antwort muss `kind: "krax-zeiten-v1"` und eine Liste `times` enthalten. Keine künstlichen Rekorde in der Gruppe erzeugen.
4. Erst danach in `stern/zeiten.js` den Schalter `sharedTiming` einschalten, die Skriptversion erhöhen und die Spielversion veröffentlichen. Noch offene Bestwerte werden bei einem erneuten Besuch von demselben Gerät übertragen. Testläufe bleiben separat.

Beim 100-m-Sprint zählt die niedrigste Zeit in Hundertstelsekunden nach Glockenbonus. Bei den acht Etappen zählt zuerst die Anzahl der Laternen und dann die niedrigste Zeit. Eine Gesamtzeit gibt es erst bei 24 Laternen.

Das Spiel vertraut wie bisher auf die Spielerauswahl innerhalb der Gruppe. Die Herkunftsprüfung im Browser ist kein Nachweis der Spieleridentität.
