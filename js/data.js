// Grundlagen aus den Arbeitsbüchern: Emotionskompass, Bedürfnisse, Werte, Auslöser.

export const EMOTIONS = [
  { id: 'freude', label: 'Freude', words: ['Freude', 'Zufriedenheit', 'Stolz', 'Dankbarkeit', 'Verbundenheit'], hint: 'Angenehme Erfahrung, Verbundenheit, Interesse, Erfüllung.' },
  { id: 'ruhe', label: 'Ruhe', words: ['Ruhe', 'Erleichterung', 'Gelassenheit', 'Sicherheit'], hint: 'Weniger Anforderung, Abstand von Belastung, Sicherheit.' },
  { id: 'neugier', label: 'Neugier', words: ['Neugier', 'Interesse', 'Vorfreude'], hint: 'Erkundungswunsch, Entdeckung, ein bedeutsames Thema.' },
  { id: 'angst', label: 'Angst', words: ['Angst', 'Unsicherheit', 'Nervosität', 'Sorge', 'Anspannung'], hint: 'Erwartete Bedrohung, Ungewissheit, Kontrollverlust.' },
  { id: 'scham', label: 'Scham', words: ['Scham', 'Verlegenheit', 'Peinlichkeit', 'Bloßgestellt'], hint: 'Befürchtete Abwertung, eigene Erwartungen, Sichtbarkeit.' },
  { id: 'wut', label: 'Wut', words: ['Wut', 'Gereiztheit', 'Ärger', 'Frust', 'Ungeduld'], hint: 'Frustration, Überforderung, Ungerechtigkeit oder eine Grenze.' },
  { id: 'trauer', label: 'Trauer', words: ['Trauer', 'Enttäuschung', 'Wehmut', 'Niedergeschlagenheit'], hint: 'Verlust, unerfüllter Wunsch, enttäuschte Erwartung.' },
  { id: 'schuld', label: 'Schuld', words: ['Schuld', 'Reue', 'schlechtes Gewissen'], hint: 'Möglicher Konflikt zwischen Verhalten und eigenem Maßstab.' },
  { id: 'neid', label: 'Neid', words: ['Neid', 'Eifersucht'], hint: 'Mögliche Wünsche, sozialer Vergleich, fehlende Gelegenheit.' },
  { id: 'einsamkeit', label: 'Einsamkeit', words: ['Einsamkeit', 'Ausgeschlossen', 'Leere'], hint: 'Wunsch nach Zugehörigkeit oder Verbindung.' },
  { id: 'erschoepfung', label: 'Erschöpfung', words: ['Erschöpfung', 'Müdigkeit', 'Überforderung'], hint: 'Kein Gefühl im engeren Sinn – aber oft mit dabei.' },
  { id: 'unklar', label: 'Weiß ich noch nicht', words: ['Weiß ich noch nicht', 'Diffus'], hint: 'Ein vages Gefühl ist eine gültige Beobachtung.' },
];

const WORD_TO_FAMILY = {};
for (const e of EMOTIONS) for (const w of e.words) WORD_TO_FAMILY[w.toLowerCase()] = e.id;
export function emotionFamily(word) {
  return WORD_TO_FAMILY[String(word).toLowerCase()] || 'eigene';
}
export function familyLabel(id) {
  const e = EMOTIONS.find((x) => x.id === id);
  return e ? e.label : 'Eigene Worte';
}

export const BODY = [
  'Wärme im Gesicht', 'Herzklopfen', 'Schwitzen', 'Anspannung', 'Unruhe', 'Kiefer angespannt',
  'Druck in der Brust', 'Kloß im Hals', 'Leere im Kopf', 'Schwere', 'Zittern', 'Bauchgefühl',
  'Fluchtimpuls', 'Locker / ruhig', 'Müde', 'Nichts Besonderes',
];

export const NEEDS = [
  { id: 'sicherheit', label: 'Sicherheit & Stabilität', items: ['Sicherheit', 'Orientierung', 'Verlässlichkeit', 'Schutz', 'Klarheit'] },
  { id: 'erholung', label: 'Erholung & Wohlbefinden', items: ['Ruhe', 'Pause', 'Schlaf', 'Körperliches Wohlbefinden'] },
  { id: 'beziehung', label: 'Beziehung & Zugehörigkeit', items: ['Nähe', 'Verbundenheit', 'Akzeptanz', 'Unterstützung', 'Zugehörigkeit'] },
  { id: 'selbstbestimmung', label: 'Selbstbestimmung', items: ['Freiraum', 'Eigene Entscheidung', 'Privatsphäre', 'Mitgestaltung', 'Abstand'] },
  { id: 'respekt', label: 'Respekt & Fairness', items: ['Wertschätzung', 'Respekt', 'Fairness', 'Gesehen werden'] },
  { id: 'entwicklung', label: 'Entwicklung & Interesse', items: ['Lernen', 'Kreativität', 'Sinn', 'Freiheit von Leistungsdruck'] },
];
export const NEED_ITEMS = NEEDS.flatMap((n) => n.items);

export const VALUES = [
  'Fairness', 'Verbundenheit', 'Hilfsbereitschaft', 'Offenheit', 'Ehrlichkeit', 'Mut', 'Humor', 'Gelassenheit',
  'Kreativität', 'Neugier', 'Selbstbestimmung', 'Zuverlässigkeit', 'Mitgefühl', 'Respekt', 'Verantwortung', 'Selbstfürsorge',
];

export const CONTEXTS = [
  'Müde', 'Zeitdruck', 'Hunger', 'Viele Anforderungen', 'Wenig Erholung', 'Körperlich unwohl',
  'Ungelöster Konflikt', 'Viele Menschen', 'Fremde Umgebung', 'Vertraute Umgebung', 'Gut ausgeruht', 'Nichts Besonderes',
];

export const ACTIONS = [
  'Rückzug', 'Mich erklärt / gerechtfertigt', 'Blick abgewendet', 'Lob abgewertet', 'Nochmal kontrolliert',
  'Gegrübelt', 'Situation vermieden', 'Gereizt reagiert', 'Still geworden', 'Weitergemacht', 'Nachgefragt',
  '„Danke“ gesagt', 'Pause genommen', 'Etwas angesprochen', 'Um Hilfe gebeten',
];

// Auslöser-Kategorien mit Schlüsselwörtern für den Offline-Assistenten.
export const TRIGGERS = [
  { id: 'lob', label: 'Lob & Anerkennung', keys: ['lob', 'gelobt', 'kompliment', 'anerkenn', 'gut gemacht', 'bedankt', 'dankte', 'stolz auf mich', 'gratul'] },
  { id: 'kritik', label: 'Kritik & Rückmeldung', keys: ['kritik', 'kritisiert', 'rückmeldung', 'feedback', 'beschwer', 'vorwurf', 'korrigiert', 'hingewiesen', 'bemängel', 'meckert'] },
  { id: 'fehler', label: 'Fehler & Versprecher', keys: ['fehler', 'versproch', 'vergessen', 'verwechsel', 'falsch', 'vertan', 'missgeschick', 'verpatz', 'vermasselt', 'nicht gewusst', 'stotter', 'verhaspel'] },
  { id: 'aufmerksamkeit', label: 'Aufmerksamkeit & Gruppe', keys: ['gruppe', 'meeting', 'besprechung', 'vortrag', 'präsent', 'vor allen', 'angeschaut', 'angestarrt', 'blick', 'aufmerksam', 'vorstell', 'runde', 'publikum', 'im mittelpunkt', 'aufgefallen', 'rot geworden', 'erröt'] },
  { id: 'naehe', label: 'Nähe & Beziehung', keys: ['partner', 'freund', 'familie', 'mutter', 'vater', 'eltern', 'geschwister', 'schwester', 'bruder', 'date', 'umarm', 'nähe', 'beziehung'] },
  { id: 'konflikt', label: 'Konflikt & Streit', keys: ['streit', 'konflikt', 'diskussion', 'angeschrien', 'angemotzt', 'laut geworden', 'meinungsverschieden', 'zoff', 'gestritten'] },
  { id: 'leistung', label: 'Arbeit & Leistung', keys: ['arbeit', 'chef', 'job', 'prüfung', 'aufgabe', 'projekt', 'kolleg', 'deadline', 'büro', 'kunde', 'dienst', 'schicht', 'leistung'] },
  { id: 'anforderung', label: 'Bitte & Anforderung', keys: ['bitte', 'gebeten', 'anfrage', 'übernehmen', 'erledigen', 'noch schnell', 'zusätzlich'] },
  { id: 'unklar', label: 'Unklarheit & Warten', keys: ['keine antwort', 'nicht geantwortet', 'warten', 'unklar', 'ungewiss', 'gelesen', 'ignoriert', 'abgesagt', 'unklare'] },
  { id: 'erinnerung', label: 'Erinnerung & Nachdenken', keys: ['erinner', 'früher', 'damals', 'wieder eingefallen', 'nachgedacht', 'nachts', 'im bett', 'jahre her'] },
  { id: 'vergleich', label: 'Vergleich mit anderen', keys: ['vergleich', 'besser als', 'andere können', 'instagram', 'social media', 'die anderen haben', 'erfolgreich'] },
  { id: 'allein', label: 'Alleinsein & Ausgeschlossen', keys: ['allein', 'einsam', 'niemand', 'ausgeschlossen', 'nicht eingeladen', 'übergangen'] },
  { id: 'angenehm', label: 'Angenehmes Erlebnis', keys: ['schön', 'spaziergang', 'gelacht', 'genossen', 'sonne', 'musik', 'urlaub', 'gemütlich', 'entspannt'] },
];
export function triggerLabel(id) {
  const t = TRIGGERS.find((x) => x.id === id);
  return t ? t.label : id;
}

export const STOPP = [
  { k: 'S', title: 'Situation erkennen', text: 'Ich erlebe gerade ein starkes Gefühl. Das Gefühl ist real – aber es ist kein Beweis für meine Befürchtung.' },
  { k: 'T', title: 'Tempo reduzieren', text: 'Kurz innehalten. Normal und angenehm weiteratmen, Schultern sinken lassen, die Füße am Boden spüren. Kein erzwungenes Atmen.', breathe: true },
  { k: 'O', title: 'Objektiv beobachten', text: 'Was ist tatsächlich geschehen? Was deute ich hinein? Ein Blick, ein Lob oder ein Versprecher lassen mehrere Erklärungen zu.' },
  { k: 'P', title: 'Perspektive wechseln', text: 'Würde ich einen Menschen, den ich mag, für genau das so hart beurteilen? Was würde ich ihm sagen?' },
  { k: 'P', title: 'Präsent bleiben', text: 'Aufmerksamkeit zurück zum Gegenüber, zur nächsten Handlung oder zur Umgebung. Eine selbstbestimmte Pause ist erlaubt.' },
];

export const STRESS_AREAS = [
  'Selbstwertgefühl', 'Allgemeines Stressempfinden', 'Freizeit und Unternehmungen', 'Lebensfreude',
  'Partnerschaft', 'Familie und Freundschaften', 'Beruf und Karriere',
];

export const SELF_CHECK = [
  'Ich kann meine Gefühle im Alltag benennen.',
  'Ich kann Gefühle, Gedanken und Tatsachen unterscheiden.',
  'Ich verstehe häufig, was meine emotionalen Reaktionen ausgelöst hat.',
  'Ich nehme auch angenehme Gefühle wahr und kann sie zulassen.',
  'Ich bemerke, wann ich Ruhe, Abstand oder Unterstützung brauche.',
  'Ich kann Bedürfnisse und persönliche Grenzen ausdrücken.',
  'Ich kenne wichtige innere Erwartungen und Regeln.',
  'Ich weiß, welche persönlichen Werte und Wünsche mir wichtig sind.',
  'Ich erkenne wiederkehrende Reaktionen in Beziehungen.',
];

export const KOMPASS_FIELDS = [
  { id: 'gefuehle', label: 'Gefühle, die bei mir häufig auftreten', auto: 'emotions' },
  { id: 'wohl', label: 'Situationen, in denen ich mich wohl oder sicher fühle' },
  { id: 'belastend', label: 'Situationen, die mich häufiger belasten', auto: 'triggers' },
  { id: 'erwartungen', label: 'Innere Erwartungen, die ich bei mir beobachte', auto: 'rules' },
  { id: 'beduerfnisse', label: 'Bedürfnisse und persönliche Grenzen', auto: 'needs' },
  { id: 'werte', label: 'Werte, Wünsche und Interessen unabhängig von Leistung' },
  { id: 'hilfreich', label: 'Hilfreiche Reaktionen und Ressourcen' },
  { id: 'offen', label: 'Offene Fragen' },
  { id: 'unterstuetzung', label: 'Menschen oder Angebote, die mich unterstützen können' },
  { id: 'fairerSatz', label: 'Mein fairer Satz' },
  { id: 'fruehwarn', label: 'Meine Frühwarnzeichen' },
  { id: 'wennGefuehl', label: 'Wenn ich ein schwieriges Gefühl bemerke …' },
  { id: 'wennGruebeln', label: 'Wenn Selbstreflexion in Grübeln übergeht …' },
  { id: 'naechster', label: 'Mein nächster kleiner Schritt' },
];

export const DIFFICULT_DAY_PLAN = [
  ['ich mich stark abwerte', 'eine konkrete, faire Beschreibung der Situation formulieren.'],
  ['ich mich fortlaufend beobachte', 'die Aufmerksamkeit auf das Gegenüber oder meine Umgebung richten.'],
  ['ich wiederholt grüble', 'einmal eine nützliche Erkenntnis notieren und die Situation vorerst abschließen.'],
  ['ich alles kontrollieren möchte', 'bei harmlosen privaten Aufgaben prüfen, ob eine zusätzliche Kontrolle wirklich nötig ist.'],
  ['ich überfordert bin', 'eine Übung vereinfachen, aussetzen, mit einer vertrauten Person sprechen oder Unterstützung suchen.'],
];
