// Offline-Assistent: sortiert Freitext ein und schlägt Antwortmöglichkeiten vor.
// Läuft vollständig auf dem Gerät – es werden keine Texte versendet.
import { TRIGGERS, EMOTIONS, NEEDS, emotionFamily } from './data.js';

const STOP = new Set(('aber auch auch noch dann dass dies diese dieser doch eine einem einen einer eines etwas habe haben hatte hätte heute immer jetzt kann kein keine mich mein meine meinen meiner mit nach nicht noch oder schon sehr sein seine sich sind über und unter viel weil wenn werden wieder wird wurde zum zur war waren wollte ganz gerade einfach eigentlich irgendwie bisschen danach vorher').split(' '));

export function norm(text) {
  return ' ' + String(text || '').toLowerCase().replace(/[„“"'.,!?;:()]/g, ' ').replace(/\s+/g, ' ') + ' ';
}

export function tokens(text) {
  return [...new Set(norm(text).split(' ').filter((w) => w.length >= 4 && !STOP.has(w)))];
}

// --- Auslöser einsortieren -------------------------------------------------
export function suggestTriggers(text, learn = {}) {
  const t = norm(text);
  const score = {};
  for (const tr of TRIGGERS) {
    for (const k of tr.keys) if (t.includes(k)) score[tr.id] = (score[tr.id] || 0) + 2;
  }
  for (const w of tokens(text)) {
    const l = learn[w];
    if (l) for (const [cat, n] of Object.entries(l)) score[cat] = (score[cat] || 0) + Math.min(n, 3);
  }
  return Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
}

// --- Gefühle aus Gedanken/Situation ableiten -------------------------------
const EMO_KEYS = {
  scham: ['dumm', 'lächerlich', 'peinlich', 'blamier', 'inkompetent', 'versag', 'unfähig', 'rot geworden', 'erröt', 'unsichtbar', 'schäm', 'auslachen', 'komisch gewirkt', 'unsouverän'],
  angst: ['angst', 'sorge', 'was wenn', 'befürcht', 'nervös', 'unsicher', 'panik', 'bestimmt schief', 'zu viel', 'schaffe das nicht'],
  wut: ['unfair', 'nervt', 'genervt', 'ärger', 'wütend', 'reicht', 'frech', 'respektlos', 'unverschämt', 'regt mich'],
  schuld: ['hätte', 'schuld', 'tut mir leid', 'meinetwegen', 'enttäuscht habe', 'im stich'],
  trauer: ['schade', 'enttäusch', 'traurig', 'verlor', 'vermisse', 'abgesagt'],
  einsamkeit: ['allein', 'niemand', 'einsam', 'ausgeschlossen', 'keiner'],
  neid: ['neid', 'die anderen haben', 'warum die', 'nur ich nicht'],
  freude: ['schön', 'gefreut', 'gelacht', 'genossen', 'stolz', 'dankbar'],
  ruhe: ['ruhig', 'entspannt', 'erleichtert', 'gelassen'],
  erschoepfung: ['müde', 'erschöpft', 'kaputt', 'keine kraft', 'ausgelaugt'],
};

export function suggestEmotions(text, learn = {}) {
  const t = norm(text);
  const score = {};
  for (const [fam, keys] of Object.entries(EMO_KEYS)) for (const k of keys) if (t.includes(k)) score[fam] = (score[fam] || 0) + 2;
  for (const w of tokens(text)) {
    const l = learn[w];
    if (l) for (const [fam, n] of Object.entries(l)) score[fam] = (score[fam] || 0) + Math.min(n, 3);
  }
  const fams = Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f]) => f);
  return fams.map((f) => EMOTIONS.find((e) => e.id === f)).filter(Boolean).map((e) => e.words[0]);
}

// --- Bedürfnisse vorschlagen ------------------------------------------------
const NEED_BY_EMOTION = {
  scham: ['Akzeptanz', 'Sicherheit', 'Freiheit von Leistungsdruck'],
  angst: ['Sicherheit', 'Orientierung', 'Klarheit'],
  wut: ['Respekt', 'Fairness', 'Ruhe', 'Freiraum'],
  trauer: ['Verbundenheit', 'Unterstützung'],
  einsamkeit: ['Verbundenheit', 'Zugehörigkeit', 'Nähe'],
  schuld: ['Klarheit', 'Akzeptanz'],
  neid: ['Wertschätzung', 'Lernen'],
  erschoepfung: ['Ruhe', 'Pause', 'Schlaf'],
  freude: ['Verbundenheit', 'Sinn'],
  ruhe: ['Ruhe', 'Sicherheit'],
  neugier: ['Lernen', 'Kreativität'],
};
const NEED_BY_CONTEXT = {
  'Müde': ['Ruhe', 'Schlaf'],
  'Zeitdruck': ['Orientierung', 'Pause'],
  'Hunger': ['Körperliches Wohlbefinden'],
  'Viele Anforderungen': ['Ruhe', 'Abstand'],
  'Wenig Erholung': ['Pause', 'Ruhe'],
  'Ungelöster Konflikt': ['Klarheit', 'Respekt'],
  'Viele Menschen': ['Abstand', 'Sicherheit'],
};
export function suggestNeeds(emotions = [], contexts = [], history = {}) {
  const score = {};
  for (const e of emotions) for (const n of NEED_BY_EMOTION[emotionFamily(e)] || []) score[n] = (score[n] || 0) + 2;
  for (const c of contexts) for (const n of NEED_BY_CONTEXT[c] || []) score[n] = (score[n] || 0) + 2;
  for (const [n, c] of Object.entries(history)) if (score[n]) score[n] += Math.min(c, 2);
  return Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n);
}

// --- Deutungen prüfen: Denkmuster erkennen & alternative Deutungen ----------
const PATTERNS = [
  {
    id: 'gedankenlesen',
    label: 'Gedankenlesen',
    re: /(halten|hält|finden|findet|denken|denkt|sehen|sieht|merken|merkt) (mich|mir|das|es)|alle (haben|sehen|merken|denken|fanden|fanden)|die anderen (denken|finden)|was die (wohl )?denken/,
    explain: 'Hier steckt eine Vermutung darüber, was andere denken.',
    alts: ['Ich weiß nicht, was die anderen gedacht haben. Vielleicht waren sie mit sich selbst beschäftigt.', 'Möglich ist auch, dass es kaum jemandem aufgefallen ist.'],
  },
  {
    id: 'etikett',
    label: 'Urteil über die ganze Person',
    re: /ich bin (so |total |echt |einfach |halt )?(ein )?(dumm|peinlich|unfähig|inkompetent|versager|lächerlich|schwach|nichts wert|falsch|zu blöd|blöd|unmöglich|eine katastrophe)/,
    explain: 'Aus einem Moment wird ein Urteil über Dich als Ganzes.',
    alts: ['Ich habe in einem Moment etwas getan, das mir unangenehm war. Das sagt nicht alles über mich.', 'Ich kann etwas falsch machen, ohne als Mensch falsch zu sein.'],
  },
  {
    id: 'haette',
    label: 'Im Nachhinein-Maßstab',
    re: /hätte (ich )?.*(müssen|sollen)|hätte ich (doch|besser|anders)|warum habe ich nicht/,
    explain: 'Im Nachhinein wissen wir mehr als im Moment selbst.',
    alts: ['Ich habe mit dem gehandelt, was ich in dem Moment wusste und konnte.', 'Gibt es einen kleinen nächsten Schritt – oder darf ich es ruhen lassen?'],
  },
  {
    id: 'regel',
    label: 'Strenge innere Regel',
    re: /\b(muss|müsste|musste|darf (nicht|kein|keine|niemals|nie)|immer|niemals|nie)\b/,
    explain: 'Eine Muss-, Immer- oder Nie-Regel. Sie kann schützen – und viel Kraft kosten.',
    alts: null, // wird dynamisch erzeugt
    exercises: [['selbstkompass', 4, 1], ['scham', 5, 1]],
  },
  {
    id: 'vorhersage',
    label: 'Vorhersage',
    re: /(wird|werden) (bestimmt|sicher|garantiert)|das geht (bestimmt )?schief|ich werde (mich )?(bestimmt|sicher)/,
    explain: 'Eine Vorhersage fühlt sich sicher an, ist aber noch keine Tatsache.',
    alts: ['Was wäre realistisch die wahrscheinlichste Folge?', 'Was ist bisher in ähnlichen Situationen tatsächlich passiert?'],
  },
  {
    id: 'katastrophe',
    label: 'Alles-oder-nichts',
    re: /(alles|komplett|total|völlig) (kaputt|ruiniert|vorbei|versaut|vermasselt)|nie wieder|katastroph|immer passiert mir/,
    explain: 'Ein einzelner Moment bekommt sehr viel Gewicht.',
    alts: ['Was ist ein Teil, der nicht gelungen ist – und was lief trotzdem?', 'Wie würde ich das in einer Woche einordnen?'],
  },
  {
    id: 'lobabwerten',
    label: 'Lob abwerten',
    re: /(nur|bloß) (glück|zufall|höflich)|nicht verdient|jetzt (muss|erwarten)|immer so gut|erwartet jetzt/,
    explain: 'Anerkennung wird zur Erwartung oder kleingeredet.',
    alts: ['Vielleicht wollte die Person einfach ihre Anerkennung ausdrücken.', 'Ich darf Lob annehmen, auch wenn ich innerlich unsicher bin.'],
  },
];

export function flexRule(sentence) {
  let s = String(sentence).trim().replace(/[.!]+$/, '');
  if (!s) return '';
  let out = s
    .replace(/\bich muss immer\b/i, 'Ich möchte oft')
    .replace(/\bich muss\b/i, 'Ich möchte')
    .replace(/\bich darf (keine|nie|niemals) /i, (m, w) => (w === 'keine' ? 'Ich möchte möglichst wenig ' : 'Ich möchte möglichst selten '))
    .replace(/\bich darf nicht\b/i, 'Ich möchte möglichst nicht')
    .replace(/\bimmer\b/i, 'oft')
    .replace(/\bniemals\b|\bnie\b/i, 'selten');
  if (out === s) out = 'Mir ist wichtig: ' + s;
  return out + ' – und es darf auch mal anders laufen. Ich bin trotzdem in Ordnung.';
}

function sentenceWith(text, re) {
  const parts = String(text).split(/(?<=[.!?])\s+|\n/);
  return parts.find((p) => re.test(norm(p))) || '';
}

export function analyzeThought(text) {
  const t = norm(text);
  const found = [];
  for (const p of PATTERNS) {
    if (p.re.test(t)) {
      let alts = p.alts;
      let sentence = '';
      if (p.id === 'regel') {
        sentence = sentenceWith(text, p.re).trim();
        alts = [flexRule(sentence || text)];
      }
      found.push({ id: p.id, label: p.label, explain: p.explain, alts, sentence, exercises: p.exercises || [] });
    }
  }
  return found;
}

export const GENERIC_ALTS = [
  'Was würde ich einem guten Freund in derselben Situation sagen?',
  'Was weiß ich sicher – und was vermute ich nur?',
  'Gibt es noch eine andere mögliche Erklärung, auch wenn sie mich nicht ganz überzeugt?',
];

export function patternLabel(id) {
  const p = PATTERNS.find((x) => x.id === id);
  return p ? p.label : id;
}

// --- Lernen aus Korrekturen --------------------------------------------------
export function learnFrom(learn, entry) {
  const situationTokens = tokens([entry.situation, entry.note].join(' '));
  for (const w of situationTokens) {
    for (const cat of entry.triggers || []) {
      learn.triggers[w] = learn.triggers[w] || {};
      learn.triggers[w][cat] = (learn.triggers[w][cat] || 0) + 1;
    }
  }
  const thoughtTokens = tokens([entry.thought, entry.situation, entry.note].join(' '));
  for (const w of thoughtTokens) {
    for (const e of entry.emotions || []) {
      const fam = emotionFamily(e);
      if (fam === 'eigene' || fam === 'unklar') continue;
      learn.emotions[w] = learn.emotions[w] || {};
      learn.emotions[w][fam] = (learn.emotions[w][fam] || 0) + 1;
    }
  }
  // Wörterbuch klein halten
  for (const k of ['triggers', 'emotions']) {
    const keys = Object.keys(learn[k]);
    if (keys.length > 3000) for (const key of keys.slice(0, keys.length - 3000)) delete learn[k][key];
  }
}

// --- Häufigkeiten aus dem Verlauf ------------------------------------------
export function frequencies(entries, field) {
  const c = {};
  for (const e of entries) for (const v of e[field] || []) c[v] = (c[v] || 0) + 1;
  return c;
}

export function rankOptions(base, freq = {}, suggested = []) {
  const set = new Set(suggested);
  const rest = base.filter((x) => !set.has(x));
  rest.sort((a, b) => (freq[b] || 0) - (freq[a] || 0));
  const custom = Object.keys(freq).filter((x) => !base.includes(x) && !set.has(x)).sort((a, b) => freq[b] - freq[a]).slice(0, 6);
  return { suggested: [...set], options: [...rest, ...custom] };
}

export function needFamily(item) {
  const n = NEEDS.find((x) => x.items.includes(item));
  return n ? n.label : 'Eigene';
}
