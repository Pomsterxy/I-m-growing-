// Auswertung: Muster & Auslöser aus den eigenen Einträgen.
import { emotionFamily, familyLabel, triggerLabel } from './data.js';
import { analyzeThought, patternLabel } from './assistant.js';

export function filterByDays(entries, days) {
  if (!days) return entries;
  const since = Date.now() - days * 864e5;
  return entries.filter((e) => new Date(e.created).getTime() >= since);
}

const inc = (o, k, n = 1) => (o[k] = (o[k] || 0) + n);
const sorted = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);

export function dayPart(iso) {
  const h = new Date(iso).getHours();
  if (h < 5) return 'Nacht';
  if (h < 11) return 'Morgen';
  if (h < 17) return 'Tag';
  if (h < 22) return 'Abend';
  return 'Nacht';
}
export const DAY_PARTS = ['Morgen', 'Tag', 'Abend', 'Nacht'];

export function compute(entries) {
  const withEmo = entries.filter((e) => (e.emotions || []).length);
  const fam = {};
  const famIntensity = {};
  for (const e of withEmo) {
    const fams = [...new Set(e.emotions.map(emotionFamily))];
    for (const f of fams) {
      inc(fam, f);
      if (typeof e.intensity === 'number') {
        famIntensity[f] = famIntensity[f] || [];
        famIntensity[f].push(e.intensity);
      }
    }
  }

  // Auslöser × Gefühl
  const trig = {};
  const matrix = {};
  for (const e of entries) {
    for (const t of e.triggers || []) {
      inc(trig, t);
      matrix[t] = matrix[t] || {};
      for (const f of new Set((e.emotions || []).map(emotionFamily))) inc(matrix[t], f);
    }
  }

  // Umstände & Intensität
  const ctx = {};
  const ctxInt = {};
  const allInt = [];
  for (const e of entries) {
    if (typeof e.intensity === 'number') allInt.push(e.intensity);
    for (const c of e.context || []) {
      inc(ctx, c);
      if (typeof e.intensity === 'number') (ctxInt[c] = ctxInt[c] || []).push(e.intensity);
    }
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

  // Tageszeit
  const parts = {};
  for (const e of withEmo) {
    const p = dayPart(e.created);
    parts[p] = parts[p] || { n: 0, fam: {} };
    parts[p].n++;
    for (const f of new Set(e.emotions.map(emotionFamily))) inc(parts[p].fam, f);
  }

  // Denkmuster & Regeln
  const patterns = {};
  const rules = [];
  for (const e of entries) {
    const txt = [e.thought, e.note].filter(Boolean).join('\n');
    if (!txt) continue;
    for (const p of analyzeThought(txt)) {
      inc(patterns, p.id);
      if (p.id === 'regel' && p.sentence) rules.push({ text: p.sentence, date: e.created, id: e.id });
    }
  }

  // Handlungen
  const actions = {};
  for (const e of entries) for (const a of e.actions || []) inc(actions, a);

  // Bedürfnisse & Körper
  const needs = {};
  for (const e of entries) for (const n of e.needs || []) inc(needs, n);
  const body = {};
  for (const e of entries) for (const b of e.body || []) inc(body, b);

  // Ketten
  const chains = entries
    .filter((e) => e.type === 'reflexion' && (e.situation || e.thought))
    .slice(0, 6);

  return {
    total: entries.length,
    withEmo: withEmo.length,
    families: sorted(fam),
    famIntensity: Object.fromEntries(Object.entries(famIntensity).map(([k, v]) => [k, avg(v)])),
    triggers: sorted(trig),
    matrix,
    contexts: sorted(ctx).map(([c, n]) => [c, n, avg(ctxInt[c] || [])]),
    avgIntensity: avg(allInt),
    parts,
    patterns: sorted(patterns),
    rules: rules.slice(0, 8),
    actions: sorted(actions),
    needs: sorted(needs),
    body: sorted(body),
    chains,
  };
}

// Vorsichtig formulierte Beobachtungen – keine Ursachenbehauptungen.
export function observations(stats) {
  const out = [];
  if (stats.withEmo < 3) return out;
  const [topFam, topN] = stats.families[0] || [];
  if (topFam && topN >= 2) out.push(`${familyLabel(topFam)} hast Du am häufigsten notiert (${topN}×).`);
  for (const [t] of stats.triggers.slice(0, 3)) {
    const row = sorted(stats.matrix[t] || {});
    if (row.length && row[0][1] >= 2) out.push(`Bei „${triggerLabel(t)}“ taucht oft ${familyLabel(row[0][0])} auf (${row[0][1]}×). Ein möglicher Zusammenhang – keine feste Ursache.`);
  }
  if (stats.avgIntensity != null) {
    for (const [c, n, a] of stats.contexts) {
      if (n >= 2 && a != null && a - stats.avgIntensity >= 1.5 && c !== 'Nichts Besonderes') {
        out.push(`Wenn „${c}“ dabei war, waren Deine Gefühle im Schnitt stärker (${a.toFixed(1)} statt ${stats.avgIntensity.toFixed(1)}).`);
      }
      if (n >= 2 && a != null && stats.avgIntensity - a >= 1.5) {
        out.push(`Mit „${c}“ waren Deine Gefühle im Schnitt leichter (${a.toFixed(1)} statt ${stats.avgIntensity.toFixed(1)}).`);
      }
    }
  }
  const [pat, pn] = stats.patterns[0] || [];
  if (pat && pn >= 2) out.push(`Das Denkmuster „${patternLabel(pat)}“ kam ${pn}× in Deinen Deutungen vor.`);
  const [act, an] = stats.actions[0] || [];
  if (act && an >= 2) out.push(`Deine häufigste Reaktion: „${act}“ (${an}×). Was sollte sie Dir vielleicht ermöglichen?`);
  return out.slice(0, 6);
}
