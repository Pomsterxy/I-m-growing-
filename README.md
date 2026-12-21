# I'm growing

Eine ruhige Web-App für emotionale Selbstreflexion: Gefühle benennen, Reaktionen reflektieren, Auslöser verstehen.
Sie beruht auf den Arbeitsbüchern *Selbstkompass* und *Scham- und Selbstwerttraining*.

> Ich darf mich verstehen, ohne mich ständig analysieren zu müssen.

## Funktionen

- **Check-in:** ein Gefühl aus dem Emotionskompass wählen, dazu optional Stärke, Körpersignal und eine Notiz. Dauert etwa 30 Sekunden.
- **Reaktion reflektieren:** die 7 Aspekte Situation, Deutung, Gefühl, Körper, Bedürfnis, Umstände und Handlung, am Ende der Abschluss „sicher / vermutet / offen“.
- **STOPP:** eine geführte Akutstrategie mit Atemhilfe und der Option „später reflektieren“.
- **8-Wochen-Programm:** Selbstkompass und Schamtraining, jeweils eine Übung pro Tag, mit Ruhetag, Wochenreflexion und ohne Nachholzwang.
- **Muster & Auslöser:** häufige Gefühle, Auslöser × Gefühl, Umstände, Tageszeit, Denkmuster, Muss-Sätze und Handlungsketten.
- **Wochenrückblick:** Gefühle, Auslöser, Übungen und Erkenntnisse der Woche, eine Wochennotiz und optional Teilen oder Drucken, z. B. für eine Sprechstunde.
- **Mein Selbstkompass:** Werte, Bedürfnisse, Plan für schwierige Tage, Belastungswerte und Bestandsaufnahme.
- **Offline-Assistent:** sortiert Freitext nach Auslöser, Gefühl und Bedürfnis, erkennt Denkmuster, schlägt alternative Deutungen und flexible Regeln vor und lernt aus Korrekturen. Alles läuft auf dem Gerät.

## Datenschutz

Alle Einträge liegen nur im Browser des Geräts (`localStorage`). Es gibt keinen Server, kein Konto, kein Tracking und keine externe KI.
Gesichert wird über **Einstellungen → Exportieren**, das eine JSON-Datei erzeugt.
Im Repository liegen nur die allgemeinen Übungstexte, keine persönlichen Angaben.

## Technik

- Statisches HTML, CSS und JavaScript mit ES-Modulen, ohne Build-Schritt und ohne Abhängigkeiten
- Als PWA installierbar und offline nutzbar (`sw.js`, `manifest.webmanifest`)
- Lokal starten: `python3 -m http.server` und dann http://localhost:8000 öffnen

| Datei | Inhalt |
|---|---|
| `js/app.js` | Ansichten, Routing, Interaktion |
| `js/assistant.js` | Offline-Assistent |
| `js/insights.js` | Auswertung für Muster & Auslöser |
| `js/data.js` | Emotionskompass, Bedürfnisse, Werte, Auslöser, STOPP |
| `js/programs.js` | Die 80 Übungen beider Programme |
| `js/store.js` | Speicherung, Export und Import |

Wenn sich Dateien ändern, muss `CACHE` in `sw.js` hochgezählt werden, damit installierte Apps das Update laden.

## Hinweis

Die App ist ein Angebot zur Selbstreflexion. Sie ist keine Diagnose und keine Therapie und ersetzt keine fachliche Begleitung.
Eine psychotherapeutische Sprechstunde vermittelt die 116 117. Bei akuter Gefahr gilt die 112.
