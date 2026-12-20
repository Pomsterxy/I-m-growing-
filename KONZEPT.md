# I'm growing – App-Konzept

Eine ruhige Web-App für Selbstreflexion, Gefühle, Auslöser und Bedürfnisse.
Sie beruht auf zwei Arbeitsbüchern: *Selbstkompass* und *Scham- und Selbstwerttraining*.

> Leitgedanke: Ich darf mich verstehen, ohne mich ständig analysieren zu müssen.

## Grundsätze

- **Privat:** Alle Einträge bleiben im Browser des Geräts (localStorage). Es gibt keinen Server und kein Tracking. Zur Sicherung gibt es Export und Import als JSON-Datei.
- **Ruhig:** Keine Streaks, Punkte oder roten Badges und kein Nachholzwang. Jeder Schritt lässt sich überspringen, und „weiß ich nicht“ ist immer eine gültige Antwort.
- **Für das Handy gebaut:** Die App ist eine PWA, lässt sich auf dem Startbildschirm installieren und funktioniert offline.
- **Keine persönlichen Daten im Code:** Startwerte, typische Gedanken und Ziele gibst du beim ersten Start in der App ein.
- **Schutz vor Grübeln:** Die App zeigt einen Ausstiegshinweis und schlägt eine Zeitgrenze von etwa 10 Minuten vor. Sie verweist auf die psychotherapeutische Sprechstunde (116117) und auf den Notruf (112).

## Bereiche

### 1. Check-in (ca. 30 Sekunden)
- Du wählst ein bis zwei Gefühle aus dem **Emotionskompass**, z. B. Freude, Ruhe, Angst, Scham, Wut, Trauer, Schuld, Neid, Einsamkeit oder Neugier. Eigene Worte gehen auch.
- Optional gibst du die Stärke von 0 bis 10 an, ein Körpersignal und eine kurze Notiz.

### 2. STOPP (akut)
- Ein großer Knopf, jederzeit erreichbar.
- Er führt ruhig durch die fünf Schritte S – T – O – P – P, mit einer Atemanimation zum Mitatmen.
- Danach kannst du optional „Später reflektieren“ wählen. Daraus entsteht ein Entwurf für eine Reflexion.

### 3. Reaktion reflektieren (7-Aspekte-Modell)
Die Reflexion geht Schritt für Schritt vor:
1. Situation: so, wie eine Kamera sie aufnehmen würde
2. Gedanke / Deutung, mit einer Frage nach anderen möglichen Deutungen
3. Emotion(en)
4. Körper
5. Bedürfnis / Wert
6. Erfahrung / Kontext, z. B. Müdigkeit, Zeitdruck, Hunger oder Konflikt
7. Handlung: Was wollte ich tun, was habe ich getan, was wäre eine Alternative?

Dazu kommt die Markierung **Beobachtung / Vermutung / offene Frage**.

### 4. Programm (8 Wochen)
- Es gibt zwei Programme: **Selbstkompass** mit 40 Übungen und **Schamtraining**.
- Die App zeigt **eine Übung pro Tag**. Tag 6 ist ein Ruhetag, Tag 7 die Wochenreflexion.
- Eine Übung lässt sich als „ausprobiert“ oder „angepasst bzw. ausgelassen“ markieren. Du kannst eine Woche wiederholen oder pausieren.
- Woche 5 (Biografie) bietet ausdrücklich die Option „auslassen“.

### 5. Muster & Auslöser
- **Häufige Gefühle** über die Zeit
- **Auslöser-Kategorien × Gefühle**, z. B. Lob, Kritik, Aufmerksamkeit, Fehler, Nähe oder Müdigkeit
- **Umstände**, die ein Gefühl leichter oder stärker machen
- **Wiederkehrende Muss-Sätze und Deutungen**
- **Handlungsketten:** Auslöser → Deutung → Gefühl → Handlung → kurzfristig und langfristig
- Optional lassen sich die Belastungswerte (0–10) mit den eigenen Startwerten vergleichen.

### 6. Mein Selbstkompass
Eine persönliche Seite mit Bedürfnissen, Grenzen, Werten, flexiblen Regeln, hilfreichen Übungen, Frühwarnzeichen und einem Plan für schwierige Tage.

## Offline-Assistent (läuft auf dem Gerät, ohne externe KI)
- **Einsortieren:** Freitexte werden anhand von Schlüsselwörtern einer Auslöser-Kategorie, einem Gefühl und einem Bedürfnisbereich zugeordnet. Beispiele: „gelobt“ → Anerkennung, „vergessen“ → Fehler, „muss / immer / nie“ → innere Regel. Du siehst jeden Vorschlag und bestätigst oder korrigierst ihn.
- **Antwortmöglichkeiten:** Zu jedem Schritt schlägt die App passende Optionen als Chips vor. Sie stammen aus dem Emotionskompass, der Bedürfnisliste und dem, was in deinen bisherigen Einträgen am häufigsten vorkam.
- **Alternative Deutungen:** Vorlagen helfen, eine Deutung umzuformulieren. Beispiel: „Ich habe versagt“ → „Ein Teil ist nicht gelungen; ich weiß nicht, wie es bewertet wird.“
- **Muss-Satz-Erkennung:** Die App erkennt Muss-Sätze, schlägt eine flexible Formulierung vor und verweist auf die passende Übung aus Woche 4.
- **Lernen:** Was du korrigierst, merkt sich die App lokal und schlägt es beim nächsten Mal vor.

## Technik
- Statisches HTML, CSS und JavaScript mit ES-Modulen, ohne Build-Schritt; als PWA mit Service Worker
- localStorage als Datenspeicher, Export und Import als JSON
- Gehostet auf GitHub Pages: `https://pomsterxy.github.io/I-m-growing-/`
- Die Übungstexte liegen in `js/programs.js`. Persönliche Daten gehören nicht ins Repo.

## Hinweis
Die App ist ein Angebot zur Selbstreflexion. Sie ist keine Diagnose und keine Therapie und ersetzt keine fachliche Begleitung.
