import * as store from './store.js';
import { PROGRAMS } from './programs.js';
import {
  EMOTIONS, BODY, NEED_ITEMS, NEEDS, VALUES, CONTEXTS, ACTIONS, TRIGGERS, STOPP, STRESS_AREAS, SELF_CHECK,
  KOMPASS_FIELDS, DIFFICULT_DAY_PLAN, triggerLabel, familyLabel, emotionFamily,
} from './data.js';
import * as A from './assistant.js';
import { compute, observations, filterByDays, DAY_PARTS } from './insights.js';
import { esc, nl2br, chips, scale, fmtDate, toast, icon } from './ui.js';

const $main = document.getElementById('main');
const S = () => store.get();

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------
const routes = {
  '': home, heute: home, rueckblick, checkin, reflexion, stopp, programm, muster, kompass, tagebuch, eintrag, einstellungen, willkommen, hilfe,
};

function parseHash() {
  const [path, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  return { path, args: rest.map(decodeURIComponent) };
}

export function go(path) {
  if (location.hash === '#/' + path) render();
  else location.hash = '#/' + path;
}

let currentView = null;
function render() {
  const { path, args } = parseHash();
  if (!S().onboarded && path !== 'willkommen' && path !== 'hilfe' && path !== 'stopp') return go('willkommen');
  if (S().onboarded && path === 'willkommen') return go('heute');
  const view = routes[path] || home;
  currentView = view;
  document.body.dataset.view = path || 'heute';
  $main.innerHTML = view(...args);
  view.after && view.after(...args);
  document.querySelectorAll('.tabbar a').forEach((a) => {
    const target = a.getAttribute('href').replace('#/', '');
    a.classList.toggle('active', target === (path || 'heute') || (target === 'notieren' && (path === 'checkin' || path === 'reflexion')));
    a.setAttribute('aria-current', a.classList.contains('active') ? 'page' : 'false');
  });
  if (!render.keepScroll) window.scrollTo(0, 0);
  render.keepScroll = false;
  const h = $main.querySelector('h1');
  if (h) h.setAttribute('tabindex', '-1');
}
function rerender() {
  render.keepScroll = true;
  render();
}

window.addEventListener('hashchange', render);

// ---------------------------------------------------------------------------
// Event-Delegation
// ---------------------------------------------------------------------------
const actions = {};
document.addEventListener('click', (ev) => {
  const chip = ev.target.closest('[data-chip]');
  if (chip) return onChip(chip);
  const sc = ev.target.closest('[data-scale]');
  if (sc) return onScale(sc);
  const el = ev.target.closest('[data-action]');
  if (el && actions[el.dataset.action]) {
    ev.preventDefault();
    actions[el.dataset.action](el, ev);
  }
});
document.addEventListener('submit', (ev) => {
  const f = ev.target.closest('[data-chip-add]');
  if (f) {
    ev.preventDefault();
    const input = f.querySelector('input');
    const v = input.value.trim();
    if (v) {
      const d = activeDraft();
      const g = f.dataset.chipAdd;
      d[g] = d[g] || [];
      if (!d[g].includes(v)) d[g].push(v);
      saveDraft();
      rerender();
    }
  }
});
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.field) {
    const d = activeDraft();
    d[el.dataset.field] = el.value;
    saveDraft();
    if (el.dataset.live) live[el.dataset.live] && live[el.dataset.live](el.value);
  }
  if (el.dataset.kompass) {
    store.get().kompass[el.dataset.kompass] = el.value;
    debouncedSave();
  }
  if (el.dataset.prognote) {
    const [pid, key] = el.dataset.prognote.split('|');
    const log = S().program[pid].log;
    log[key] = log[key] || {};
    log[key][el.dataset.key || 'note'] = el.value;
    debouncedSave();
  }
  if (el.dataset.review) {
    const [key, f] = el.dataset.review.split('|');
    const r = (S().reviews[key] = S().reviews[key] || {});
    r[f] = el.value;
    debouncedSave();
  }
  if (el.dataset.profile) {
    const [k, i] = el.dataset.profile.split('|');
    if (i !== undefined) S().profile[k][i] = el.value;
    else S().profile[k] = el.value;
    debouncedSave();
  }
});
let saveTimer;
function debouncedSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.save(), 400);
}
const live = {};

// Draft-Verwaltung (für Check-in & Reflexion & Kompass-Chips)
const DRAFT_KEY = 'imgrowing.draft';
let draft = null;
function activeDraft() {
  if (currentView === kompass) return kompassDraft();
  return draft;
}
function saveDraft() {
  if (currentView === kompass) return debouncedSave();
  if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}
function loadDraft(type, id) {
  if (id) {
    const e = S().entries.find((x) => x.id === id);
    if (e) {
      draft = JSON.parse(JSON.stringify(e));
      draft.triggers = (draft.triggers || []).map(triggerLabel);
      if (type === 'reflexion' && e.type !== 'reflexion') {
        draft.type = 'reflexion';
        draft.situation = draft.situation || draft.note || '';
      }
      draft._step = draft._step || 0;
      return draft;
    }
  }
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (d && d.type === type && !d._saved) return (draft = d);
  } catch (e) {}
  draft = { id: store.uid(), type, created: new Date().toISOString(), emotions: [], triggers: [], body: [], needs: [], context: [], actions: [], intensity: null, _step: 0, _start: Date.now() };
  return draft;
}
function clearDraft() {
  sessionStorage.removeItem(DRAFT_KEY);
  draft = null;
}

function onChip(el) {
  const d = activeDraft();
  if (!d) return;
  const g = el.dataset.chip;
  const v = el.dataset.value;
  d[g] = d[g] || [];
  if (el.dataset.single) d[g] = d[g].includes(v) ? [] : [v];
  else if (d[g].includes(v)) d[g] = d[g].filter((x) => x !== v);
  else d[g].push(v);
  saveDraft();
  rerender();
}
function onScale(el) {
  const d = activeDraft();
  const v = Number(el.dataset.value);
  d[el.dataset.scale] = d[el.dataset.scale] === v ? null : v;
  saveDraft();
  rerender();
}

// ---------------------------------------------------------------------------
// Gemeinsame Bausteine
// ---------------------------------------------------------------------------
const header = (title, sub = '', back = '') => `
  <header class="page-head">
    ${back ? `<a class="back" href="#/${back}" aria-label="Zurück">${icon.back}</a>` : ''}
    <div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
  </header>`;

const emotionOptions = () => EMOTIONS.map((e) => e.words[0]);
const allEmotionWords = () => EMOTIONS.flatMap((e) => e.words);

function entryTitle(e) {
  if (e.type === 'stopp') return e.situation ? e.situation : 'STOPP genutzt';
  return e.situation || e.note || (e.emotions || []).join(', ') || 'Eintrag';
}
const TYPE_LABEL = { checkin: 'Check-in', reflexion: 'Reflexion', stopp: 'STOPP' };

function entryCard(e) {
  const emos = (e.emotions || []).slice(0, 3).map((x) => `<span class="tag">${esc(x)}</span>`).join('');
  return `<a class="entry" href="#/eintrag/${e.id}">
    <span class="entry-meta">${TYPE_LABEL[e.type] || ''}${e.draft ? ' · <em>offen</em>' : ''} · ${fmtDate(e.created)}</span>
    <span class="entry-title">${esc(entryTitle(e)).slice(0, 120)}</span>
    ${emos ? `<span class="tags">${emos}${typeof e.intensity === 'number' ? `<span class="tag ghost">Stärke ${e.intensity}</span>` : ''}</span>` : ''}
  </a>`;
}

function didUnitToday() {
  const t = store.today();
  return ['selbstkompass', 'scham'].filter((pid) => Object.values(S().program[pid].log).some((l) => l.date === t && l.status));
}

// ---------------------------------------------------------------------------
// Willkommen
// ---------------------------------------------------------------------------
function willkommen() {
  const p = S().profile;
  return `
  <section class="onboard">
    <div class="hero-leaf">${icon.leaf}</div>
    <h1>Willkommen bei I'm growing</h1>
    <p class="lead">Ein ruhiger Ort, um Gefühle wahrzunehmen, Reaktionen zu verstehen und Auslöser zu entdecken.</p>
    <blockquote>Ich darf mich verstehen, ohne mich ständig analysieren zu müssen.</blockquote>
    <div class="card">
      <h2>Deine Daten bleiben bei Dir</h2>
      <p>Alles, was Du schreibst, wird nur auf diesem Gerät gespeichert. Es gibt kein Konto, keinen Server und keine KI im Internet. Der Assistent arbeitet direkt auf Deinem Gerät.</p>
      <p class="hint">Sichere Deine Einträge ab und zu über <strong>Einstellungen → Exportieren</strong>.</p>
    </div>
    <div class="card">
      <h2>So ist die App gedacht</h2>
      <ul class="calm-list">
        <li>5–10 Minuten am Tag reichen. Pausen sind erlaubt, es gibt keinen Nachholzwang.</li>
        <li>„Weiß ich nicht“ ist immer eine gültige Antwort. Jeder Schritt lässt sich überspringen.</li>
        <li>Keine Punkte, keine Serien. Das hier ist kein Leistungsprojekt.</li>
        <li>Die App ersetzt keine fachliche Begleitung. Hilfe findest Du jederzeit unter <a href="#/hilfe">Hilfe</a>.</li>
      </ul>
    </div>
    <label class="field">Wie möchtest Du angesprochen werden? <span class="opt">(optional)</span>
      <input type="text" data-profile="name" value="${esc(p.name)}" maxlength="40" autocomplete="nickname">
    </label>
    <button class="btn primary wide" data-action="finishOnboarding">Los geht's</button>
    <p class="hint center">Startwerte, Ziele und Dein Programm kannst Du später im Kompass und unter Programm festlegen.</p>
  </section>`;
}
actions.finishOnboarding = () => {
  store.update((s) => (s.onboarded = true));
  store.requestPersistence();
  go('heute');
};

// ---------------------------------------------------------------------------
// Heute
// ---------------------------------------------------------------------------
function home() {
  const s = S();
  const name = s.profile.name ? `, ${esc(s.profile.name)}` : '';
  const h = new Date().getHours();
  const greet = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  const open = s.entries.filter((e) => e.draft);
  const recent = s.entries.filter((e) => !e.draft).slice(0, 3);
  const obs = observations(compute(filterByDays(s.entries, 30)));
  return `
  <section>
    <p class="eyebrow">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1>${greet}${name}.</h1>
    <p class="lead">Was ist gerade da?</p>
    <div class="quick">
      <a class="quick-btn" href="#/checkin"><strong>Check-in</strong><span>Gefühl benennen · 30 Sek.</span></a>
      <a class="quick-btn" href="#/reflexion"><strong>Reaktion reflektieren</strong><span>Situation verstehen · 5 Min.</span></a>
    </div>
    ${open.length ? `<div class="card soft"><h2>Später reflektieren</h2>${open.map((e) => `
      <div class="row between"><span>${fmtDate(e.created)}${e.note ? ' · ' + esc(e.note).slice(0, 60) : ''}</span>
      <span class="row gap"><a class="btn small" href="#/reflexion/${e.id}">Jetzt</a><button class="btn small ghost" data-action="dropDraft" data-id="${e.id}">Verwerfen</button></span></div>`).join('')}</div>` : ''}
    ${reviewCard()}
    ${todayCard()}
    ${obs.length ? `<div class="card"><h2>Eine Beobachtung</h2><p>${esc(obs[Math.floor(Date.now() / 864e5) % obs.length])}</p><a class="link" href="#/muster">Zu Muster & Auslösern →</a></div>` : ''}
    <div class="section-head"><h2>Zuletzt</h2>${s.entries.length ? '<a class="link" href="#/tagebuch">Alle Einträge →</a>' : ''}</div>
    ${recent.length ? recent.map(entryCard).join('') : '<p class="empty">Noch keine Einträge. Ein kurzer Check-in ist ein guter Anfang.</p>'}
  </section>`;
}
actions.dropDraft = (el) => {
  if (confirm('Diesen offenen Eintrag verwerfen?')) {
    store.deleteEntry(el.dataset.id);
    rerender();
  }
};

function todayCard() {
  const s = S();
  const pid = s.program.active;
  if (!pid) {
    return `<div class="card"><h2>8-Wochen-Programm</h2><p>Eine kleine Übung am Tag, mit Ruhetag und ohne Nachholzwang.</p><a class="btn" href="#/programm">Programm wählen</a></div>`;
  }
  const prog = PROGRAMS[pid];
  const st = s.program[pid];
  if (st.finished) return `<div class="card"><h2>${esc(prog.name)}</h2><p>Du hast die acht Wochen durchlaufen. Wiederhole gern einzelne Übungen, die Dir gutgetan haben.</p><a class="btn" href="#/programm">Zum Programm</a></div>`;
  if (st.paused) return `<div class="card"><h2>${esc(prog.name)}</h2><p>Pausiert. Das ist völlig in Ordnung.</p><button class="btn" data-action="resume" data-pid="${pid}">Weitermachen</button></div>`;
  const { w, d } = st.pos;
  const week = prog.weeks[w - 1];
  const day = week.days[d - 1];
  const done = didUnitToday();
  if (done.length) {
    return `<div class="card soft"><p class="eyebrow">${esc(prog.name)}</p><h2>Für heute ist es genug.</h2><p>Morgen wartet: Woche ${w}, Tag ${d} – ${esc(day.title)}.</p><a class="link" href="#/programm/${pid}/${w}/${d}">Trotzdem ansehen</a></div>`;
  }
  return `<a class="card today" href="#/programm/${pid}/${w}/${d}">
    <p class="eyebrow">Heute · ${esc(prog.name)} · Woche ${w}, Tag ${d}</p>
    <h2>${esc(day.title)}</h2>
    <p>${esc(d === 6 ? 'Ruhetag – nichts nachholen.' : day.how.slice(0, 140) + (day.how.length > 140 ? ' …' : ''))}</p>
    <span class="link">Zur Übung →</span>
  </a>`;
}
actions.resume = (el) => {
  store.update((s) => (s.program[el.dataset.pid].paused = false));
  rerender();
};

// ---------------------------------------------------------------------------
// Check-in
// ---------------------------------------------------------------------------
function checkin(id) {
  const d = draft && draft.type === 'checkin' && (!id || draft.id === id) ? draft : loadDraft('checkin', id);
  const s = S();
  const freq = A.frequencies(s.entries, 'emotions');
  const sug = d.note ? A.suggestEmotions(d.note, s.learn.emotions) : [];
  const { options } = A.rankOptions(emotionOptions(), freq, []);
  const showAll = d._allEmo;
  const trigSug = d.note ? A.suggestTriggers(d.note, s.learn.triggers) : [];
  return `
  ${header('Check-in', 'Was ist gerade am ehesten da? Ein oder zwei Worte genügen.', 'heute')}
  <section class="form">
    <h2 class="label">Gefühl</h2>
    ${chips('emotions', showAll ? allEmotionWords() : options, d.emotions, { suggested: sug.filter((x) => !d.emotions.includes(x)), custom: true })}
    <button class="link small" data-action="toggleAllEmo">${showAll ? 'Weniger Begriffe' : 'Genauere Begriffe zeigen'}</button>
    <h2 class="label">Wie stark? <span class="opt">optional</span></h2>
    ${scale('intensity', d.intensity)}
    <h2 class="label">Körper <span class="opt">optional</span></h2>
    ${chips('body', BODY, d.body, { more: 8 })}
    <label class="field"><span class="label">Was ist los? <span class="opt">optional</span></span>
      <textarea data-field="note" data-live="checkinNote" rows="3" placeholder="z. B. Nach dem Meeting, jemand hat mich gelobt …">${esc(d.note || '')}</textarea>
    </label>
    <div id="assist">${checkinAssist(d, sug, trigSug)}</div>
    <div class="actions sticky">
      <button class="btn primary" data-action="saveCheckin">Speichern</button>
      <a class="btn ghost" href="#/reflexion" data-action="checkinToReflect">Genauer reflektieren</a>
    </div>
    <p class="hint center">„Ich muss nicht alles über dieses Gefühl wissen, um gut mit mir umzugehen.“</p>
  </section>`;
}
function checkinAssist(d, sug, trigSug) {
  if (!trigSug.length && !sug.length) return '';
  return `<div class="assist"><p class="assist-title">✦ Vorschlag des Assistenten</p>
    ${trigSug.length ? `<p class="small">Möglicher Auslöser – tippe zum Übernehmen:</p>${chips('triggers', [], d.triggers, { suggested: trigSug.map(triggerLabel).filter((x) => !d.triggers.includes(x)) })}` : ''}
    ${sug.length ? '<p class="small">Passende Gefühlswörter sind oben mit ✦ markiert.</p>' : ''}</div>`;
}
live.checkinNote = debounce(() => {
  const d = draft;
  const s = S();
  const sug = A.suggestEmotions(d.note, s.learn.emotions);
  const trigSug = A.suggestTriggers(d.note, s.learn.triggers);
  const el = document.getElementById('assist');
  if (el) el.innerHTML = checkinAssist(d, sug, trigSug);
}, 500);
actions.toggleAllEmo = () => {
  draft._allEmo = !draft._allEmo;
  rerender();
};
actions.saveCheckin = () => {
  const d = draft;
  if (!d.emotions.length && !d.note && d.intensity == null) return toast('Wähle ein Gefühl oder schreib eine kurze Notiz.');
  if (d.note && !d.triggers.length) d.triggers = A.suggestTriggers(d.note, S().learn.triggers).slice(0, 1);
  finalizeEntry(d);
  toast('Gespeichert. Danke, dass Du hingeschaut hast.');
  go('heute');
};
actions.checkinToReflect = () => {
  const d = draft;
  d.type = 'reflexion';
  d.situation = d.situation || d.note || '';
  d._step = 0;
  saveDraft();
  go('reflexion');
};

function finalizeEntry(d) {
  const clean = { ...d };
  for (const k of Object.keys(clean)) if (k.startsWith('_')) delete clean[k];
  delete clean.draft;
  normalizeTriggers(clean);
  store.update((s) => A.learnFrom(s.learn, clean));
  store.upsertEntry(clean);
  clearDraft();
}

// ---------------------------------------------------------------------------
// Reflexion (7-Aspekte-Modell)
// ---------------------------------------------------------------------------
const STEPS = [
  { id: 'situation', title: 'Situation', q: 'Was ist konkret geschehen?', help: 'Beschreibe es so, wie eine Kamera es aufnehmen würde – ohne Bewertung und ohne Vermutungen über andere.' },
  { id: 'deutung', title: 'Gedanke / Deutung', q: 'Welche Bedeutung habe ich der Situation gegeben?', help: 'Was ging Dir durch den Kopf? „Ich deutete es so, dass …“' },
  { id: 'emotion', title: 'Gefühl', q: 'Welches Gefühl oder welche Mischung bemerke ich?', help: 'Mehrere Gefühle dürfen nebeneinander bestehen.' },
  { id: 'koerper', title: 'Körper', q: 'Was nehme ich kurz im Körper wahr?', help: 'Kurz bemerken, nicht suchen. Körpersignale sind mehrdeutig.' },
  { id: 'beduerfnis', title: 'Bedürfnis / Wert', q: 'Was könnte mir wichtig gewesen sein?', help: 'Ein Bedürfnis anzuerkennen heißt nicht, dass es sofort erfüllt werden muss.' },
  { id: 'kontext', title: 'Umstände & Erfahrung', q: 'Welche Umstände spielten mit? Kenne ich die Reaktion?', help: 'Höchstens zwei plausible Einflüsse – als Möglichkeiten, nicht als Ursache.' },
  { id: 'handlung', title: 'Handlung', q: 'Was tat ich – und was wäre eine Alternative?', help: 'Es geht nicht darum, die Reaktion zu verurteilen.' },
  { id: 'abschluss', title: 'Abschluss', q: 'Was weiß ich, was vermute ich, was lasse ich offen?', help: 'Ein kleiner Schritt oder etwas bewusst offen lassen – beides ist ein guter Abschluss.' },
];

function reflexion(id) {
  const d = draft && draft.type === 'reflexion' && (!id || draft.id === id) ? draft : loadDraft('reflexion', id);
  d._start = d._start || Date.now();
  const step = Math.min(d._step || 0, STEPS.length - 1);
  const st = STEPS[step];
  const mins = Math.floor((Date.now() - d._start) / 60000);
  const limit = S().settings.reflectLimitMin || 10;
  return `
  ${header('Reaktion reflektieren', `Schritt ${step + 1} von ${STEPS.length} · ${st.title}`, 'heute')}
  <nav class="steps" aria-label="Schritte">${STEPS.map((x, i) => `<button class="step${i === step ? ' on' : ''}${i < step ? ' done' : ''}" data-action="gotoStep" data-step="${i}" aria-label="${x.title}" title="${x.title}"></button>`).join('')}</nav>
  ${(d.situation || d.thought || d.emotions.length) && !S().entries.some((e) => e.id === d.id) ? '<button class="link small" data-action="discardDraft">Neu beginnen</button>' : ''}
  ${mins >= limit ? `<div class="notice">Du bist seit ${mins} Minuten dabei. Hilft es noch – oder dreht es sich im Kreis? Du darfst jetzt abschließen. Eine vollständige Erklärung brauchst Du nicht.</div>` : ''}
  <section class="form">
    <h2 class="q">${st.q}</h2>
    <p class="hint">${st.help}</p>
    ${stepBody(st.id, d)}
    <div class="actions sticky">
      ${step > 0 ? '<button class="btn ghost" data-action="prevStep">Zurück</button>' : ''}
      ${step < STEPS.length - 1
        ? `<button class="btn primary" data-action="nextStep">Weiter</button><button class="btn ghost" data-action="nextStep" data-skip="1">Überspringen</button>`
        : '<button class="btn primary" data-action="saveReflexion">Speichern</button>'}
    </div>
    ${step < STEPS.length - 1 ? '<button class="link small center-block" data-action="saveReflexion">Hier beenden & speichern</button>' : ''}
  </section>`;
}

function stepBody(id, d) {
  const s = S();
  const ent = s.entries;
  switch (id) {
    case 'situation': {
      const sug = A.suggestTriggers(d.situation || d.note || '', s.learn.triggers);
      return `<textarea data-field="situation" data-live="situation" rows="4" placeholder="z. B. Beim Essen fragte jemand nach meiner Meinung.">${esc(d.situation || '')}</textarea>
        <h3 class="label">Art des Auslösers <span class="opt">Der Assistent schlägt vor (✦), Du entscheidest</span></h3>
        <div id="trig">${chips('triggers', TRIGGERS.map((t) => t.label), d.triggers || [], { suggested: sug.map(triggerLabel).filter((x) => !(d.triggers || []).includes(x)), more: 6 })}</div>`;
    }
    case 'deutung':
      return `<textarea data-field="thought" data-live="thought" rows="3" placeholder="z. B. Ich dachte, alle halten mich für unsicher.">${esc(d.thought || '')}</textarea>
        <div id="analysis">${thoughtAssist(d.thought)}</div>
        <label class="field"><span class="label">Eine andere mögliche Deutung <span class="opt">optional</span></span>
          <textarea data-field="altThought" rows="2" placeholder="Muss nicht überzeugend sein – nur möglich.">${esc(d.altThought || '')}</textarea></label>`;
    case 'emotion': {
      const sug = A.suggestEmotions([d.thought, d.situation].join(' '), s.learn.emotions).filter((x) => !d.emotions.includes(x));
      const { options } = A.rankOptions(d._allEmo ? allEmotionWords() : emotionOptions(), A.frequencies(ent, 'emotions'), []);
      return `${chips('emotions', options, d.emotions, { suggested: sug, custom: true })}
        <button class="link small" data-action="toggleAllEmo">${d._allEmo ? 'Weniger Begriffe' : 'Genauere Begriffe zeigen'}</button>
        <h3 class="label">Wie stark? <span class="opt">optional</span></h3>${scale('intensity', d.intensity)}
        ${emotionHints(d.emotions)}`;
    }
    case 'koerper':
      return chips('body', A.rankOptions(BODY, A.frequencies(ent, 'body')).options, d.body, { custom: true, more: 10 });
    case 'beduerfnis': {
      const sug = A.suggestNeeds(d.emotions, d.context, A.frequencies(ent, 'needs')).filter((x) => !d.needs.includes(x));
      return `${sug.length ? '<p class="small">✦ Vorschläge passend zu Deinen Gefühlen:</p>' : ''}
        ${chips('needs', [], d.needs, { suggested: sug })}
        ${NEEDS.map((n) => `<details class="need-group"><summary>${n.label}</summary>${chips('needs', n.items, d.needs.filter((x) => n.items.includes(x)), {})}</details>`).join('')}
        ${chips('needs', [], d.needs.filter((x) => !NEED_ITEMS.includes(x)), { custom: true })}`;
    }
    case 'kontext':
      return `${chips('context', A.rankOptions(CONTEXTS, A.frequencies(ent, 'context')).options, d.context, { custom: true, more: 8 })}
        <label class="field"><span class="label">Kenne ich die Reaktion aus anderen Situationen? <span class="opt">optional</span></span>
        <textarea data-field="experience" rows="2" placeholder="Nur bekannte Erinnerungen – nichts rekonstruieren.">${esc(d.experience || '')}</textarea></label>
        ${similarEntries(d)}`;
    case 'handlung':
      return `<h3 class="label">Was habe ich getan?</h3>
        ${chips('actions', A.rankOptions(ACTIONS, A.frequencies(ent, 'actions')).options, d.actions, { custom: true, more: 9 })}
        <label class="field"><span class="label">Was hat es kurzfristig bewirkt – und längerfristig? <span class="opt">optional</span></span>
        <textarea data-field="effect" rows="2" placeholder="z. B. kurz etwas Sicherheit, später mehr Grübeln.">${esc(d.effect || '')}</textarea></label>
        <label class="field"><span class="label">Was wäre eine Alternative? <span class="opt">optional</span></span>
        <textarea data-field="actionAlt" rows="2" placeholder="Eine kleine, sichere Möglichkeit für das nächste Mal.">${esc(d.actionAlt || '')}</textarea></label>
        ${actionIdeas(d)}`;
    case 'abschluss':
      return `<label class="field"><span class="label">Das weiß ich sicher</span><textarea data-field="known" rows="2">${esc(d.known || '')}</textarea></label>
        <label class="field"><span class="label">Das vermute ich</span><textarea data-field="guess" rows="2">${esc(d.guess || '')}</textarea></label>
        <label class="field"><span class="label">Das lasse ich offen</span><textarea data-field="open" rows="2">${esc(d.open || '')}</textarea></label>
        <label class="field"><span class="label">Eine Erkenntnis oder ein nächster kleiner Schritt <span class="opt">optional</span></span><textarea data-field="insight" rows="2">${esc(d.insight || '')}</textarea></label>
        ${summary(d)}`;
  }
  return '';
}

function emotionHints(list) {
  const fams = [...new Set(list.map(emotionFamily))].filter((f) => f !== 'eigene');
  if (!fams.length) return '';
  return `<div class="assist"><p class="assist-title">Emotionskompass – mögliche Zusammenhänge, keine festen Bedeutungen</p>${fams
    .map((f) => {
      const e = EMOTIONS.find((x) => x.id === f);
      return `<p class="small"><strong>${e.label}:</strong> ${e.hint}</p>`;
    })
    .join('')}</div>`;
}

function thoughtAssist(text) {
  if (!text || text.trim().length < 6) return '';
  const found = A.analyzeThought(text);
  const items = found.length
    ? found.map((p) => `<div class="pattern"><p><strong>${p.label}.</strong> ${p.explain}</p>
        ${(p.alts || []).map((a) => `<button class="alt" data-action="useAlt" data-text="${esc(a)}">✦ ${esc(a)}</button>`).join('')}
        ${p.exercises.length ? `<p class="small">Passende Übung: ${p.exercises.map(([pid, w, dd]) => `<a href="#/programm/${pid}/${w}/${dd}">${PROGRAMS[pid].name} W${w}·T${dd}</a>`).join(' · ')}</p>` : ''}</div>`).join('')
    : `<p class="small">Fragen, die helfen können:</p>${A.GENERIC_ALTS.map((a) => `<p class="small">· ${a}</p>`).join('')}`;
  return `<div class="assist"><p class="assist-title">✦ Assistent</p>${items}</div>`;
}
live.thought = debounce((v) => {
  const el = document.getElementById('analysis');
  if (el) el.innerHTML = thoughtAssist(v);
}, 500);
live.situation = debounce((v) => {
  const el = document.getElementById('trig');
  if (!el) return;
  const sel = draft.triggers || [];
  const sug = A.suggestTriggers(v, S().learn.triggers).map(triggerLabel).filter((x) => !sel.includes(x));
  el.innerHTML = chips('triggers', TRIGGERS.map((t) => t.label), sel, { suggested: sug, more: 6 });
}, 500);
actions.useAlt = (el) => {
  const t = el.dataset.text;
  if (t.endsWith('?')) return toast('Eine Frage zum Nachdenken – keine Antwort nötig.');
  draft.altThought = draft.altThought ? draft.altThought + '\n' + t : t;
  saveDraft();
  rerender();
};

function similarEntries(d) {
  const trig = (d.triggers || []).map((t) => (TRIGGERS.find((x) => x.label === t || x.id === t) || { id: t }).id);
  if (!trig.length) return '';
  const sim = S().entries.filter((e) => e.id !== d.id && (e.triggers || []).some((t) => trig.includes(t))).slice(0, 3);
  if (!sim.length) return '';
  return `<div class="assist"><p class="assist-title">✦ Ähnliche Situationen aus Deinen Einträgen</p>${sim
    .map((e) => `<p class="small">${fmtDate(e.created, false)}: ${esc(entryTitle(e)).slice(0, 80)}${e.emotions?.length ? ' – ' + esc(e.emotions.join(', ')) : ''}</p>`)
    .join('')}</div>`;
}

function actionIdeas(d) {
  const ideas = [];
  const a = d.actions || [];
  const fams = (d.emotions || []).map(emotionFamily);
  if (a.includes('Lob abgewertet')) ideas.push('Beim nächsten Lob einfach „Danke, das freut mich“ sagen.');
  if (a.includes('Nochmal kontrolliert')) ideas.push('Einmal angemessen prüfen und die Unsicherheit offenlassen.');
  if (a.includes('Gegrübelt')) ideas.push('Abschluss in drei Sätzen: Was ist passiert? Gibt es einen nächsten Schritt? Was tue ich jetzt, das mir wichtig ist?');
  if (a.includes('Mich erklärt / gerechtfertigt')) ideas.push('Erst einmal zuhören oder freundlich um Bedenkzeit bitten.');
  if (a.includes('Rückzug') || a.includes('Situation vermieden')) ideas.push('Einen kleinen, sicheren Schritt wählen – oder bewusst eine selbstbestimmte Pause.');
  if (a.includes('Gereizt reagiert')) ideas.push('Kurz innehalten und prüfen, ob ich eine Pause brauche.');
  if (fams.includes('scham')) ideas.push('Aufmerksamkeit zurück zum Gegenüber oder zur Umgebung lenken.');
  if (!ideas.length) return '';
  return `<div class="assist"><p class="assist-title">✦ Mögliche Alternativen</p>${[...new Set(ideas)].slice(0, 3).map((i) => `<button class="alt" data-action="useAction" data-text="${esc(i)}">${esc(i)}</button>`).join('')}</div>`;
}
actions.useAction = (el) => {
  draft.actionAlt = el.dataset.text;
  saveDraft();
  rerender();
};

function summary(d) {
  const parts = [
    ['Situation', d.situation], ['Auslöser', (d.triggers || []).map(triggerLabel).join(', ')], ['Deutung', d.thought],
    ['Gefühl', [d.emotions?.join(', '), typeof d.intensity === 'number' ? `(${d.intensity}/10)` : ''].join(' ').trim()],
    ['Körper', d.body?.join(', ')], ['Bedürfnis', d.needs?.join(', ')], ['Umstände', d.context?.join(', ')], ['Handlung', d.actions?.join(', ')],
  ].filter(([, v]) => v);
  if (!parts.length) return '';
  return `<div class="chain"><p class="assist-title">Deine Kette</p>${parts.map(([k, v]) => `<div class="chain-row"><span>${k}</span><p>${esc(v)}</p></div>`).join('')}</div>`;
}

actions.discardDraft = () => {
  if (!confirm('Den angefangenen Eintrag verwerfen?')) return;
  clearDraft();
  render();
};
actions.gotoStep = (el) => {
  draft._step = Number(el.dataset.step);
  saveDraft();
  render();
};
actions.nextStep = () => {
  draft._step = Math.min((draft._step || 0) + 1, STEPS.length - 1);
  saveDraft();
  render();
};
actions.prevStep = () => {
  draft._step = Math.max((draft._step || 0) - 1, 0);
  saveDraft();
  render();
};
actions.saveReflexion = () => {
  const d = draft;
  if (!d.situation && !d.thought && !d.emotions.length && !d.note) return toast('Noch ist nichts eingetragen.');
  if ((d.situation || d.note) && !d.triggers.length) d.triggers = A.suggestTriggers([d.situation, d.note].join(' '), S().learn.triggers).slice(0, 1);
  d.type = 'reflexion';
  finalizeEntry(d);
  toast('Gespeichert. Du darfst es jetzt ruhen lassen.');
  go('heute');
};
function normalizeTriggers(d) {
  d.triggers = [...new Set((d.triggers || []).map((t) => (TRIGGERS.find((x) => x.label === t || x.id === t) || { id: t }).id))];
}

// ---------------------------------------------------------------------------
// STOPP
// ---------------------------------------------------------------------------
let stoppStep = 0;
function stopp(step) {
  stoppStep = step !== undefined ? Number(step) : 0;
  if (stoppStep >= STOPP.length) {
    return `<section class="stopp done">
      <h1>Gut gemacht, dass Du innegehalten hast.</h1>
      <p class="lead">„Ich schäme mich gerade. Ich kann kurz innehalten. Was weiß ich wirklich? Ich darf mir zugestehen, ein Mensch zu sein.“</p>
      <div class="stack">
        <button class="btn primary" data-action="stoppLater">Später reflektieren</button>
        <a class="btn" href="#/checkin">Kurz einchecken</a>
        <a class="btn ghost" href="#/heute">Einfach schließen</a>
      </div>
      ${helpBox(true)}
    </section>`;
  }
  const st = STOPP[stoppStep];
  return `<section class="stopp" aria-live="polite">
    <p class="eyebrow">STOPP · ${stoppStep + 1} von ${STOPP.length}</p>
    <div class="stopp-letters" aria-hidden="true">${STOPP.map((x, i) => `<span class="${i === stoppStep ? 'on' : i < stoppStep ? 'done' : ''}">${x.k}</span>`).join('')}</div>
    <h1>${st.title}</h1>
    ${st.breathe ? '<div class="breathe" aria-hidden="true"><span></span></div><p class="hint center">Mitatmen, wenn es angenehm ist – sonst einfach normal weiter.</p>' : ''}
    <p class="lead">${st.text}</p>
    <div class="actions">
      <a class="btn primary" href="#/stopp/${stoppStep + 1}">${stoppStep === STOPP.length - 1 ? 'Fertig' : 'Weiter'}</a>
      <a class="btn ghost" href="#/stopp/${STOPP.length}">Das reicht schon</a>
    </div>
    <p class="hint center">Du musst nicht alle fünf Schritte machen. Einer kann schon reichen.</p>
  </section>`;
}
actions.stoppLater = () => {
  const note = prompt('Ein Stichwort, damit Du es später wiederfindest (optional):') || '';
  store.upsertEntry({ id: store.uid(), type: 'stopp', draft: true, created: new Date().toISOString(), note, situation: note, emotions: [], triggers: [], body: [], needs: [], context: [], actions: [], intensity: null });
  toast('Notiert. Es wartet auf der Startseite auf Dich.');
  go('heute');
};

function helpBox(compact = false) {
  return `<div class="help ${compact ? 'compact' : ''}">
    <p><strong>Wenn es zu viel wird:</strong> Pausiere die Reflexion und hol Dir Unterstützung.</p>
    <p><a href="tel:116117">116 117</a> – Termin für eine psychotherapeutische Sprechstunde (ohne Überweisung).</p>
    <p><a href="tel:08001110111">0800 111 0 111</a> – Telefonseelsorge, rund um die Uhr, kostenfrei.</p>
    <p><a href="tel:112">112</a> – bei akuter Gefahr.</p>
  </div>`;
}

// ---------------------------------------------------------------------------
// Programm
// ---------------------------------------------------------------------------
const STATUS_LABEL = { done: 'ausprobiert', adapted: 'angepasst / ausgelassen', rest: 'Ruhetag', repeat: 'wiederholt', reflected: 'reflektiert', skipped: 'ausgelassen' };

function programm(pid, w, d) {
  if (pid && w && d) return programDay(pid, Number(w), Number(d));
  const s = S();
  const active = s.program.active;
  const show = pid || active;
  if (!show) {
    return `${header('Programm', 'Acht Wochen als flexibler Rahmen – keine Erfolgsfrist.')}
    <section>
      ${Object.values(PROGRAMS).map((p) => `<div class="card">
        <h2>${esc(p.name)}</h2><p>${esc(p.short)}</p><blockquote>${esc(p.motto)}</blockquote>
        <button class="btn primary" data-action="startProgram" data-pid="${p.id}">Damit beginnen</button>
      </div>`).join('')}
      <p class="hint">Du kannst später jederzeit wechseln oder beide abwechselnd nutzen. Die App schlägt Dir trotzdem nur eine Einheit pro Tag vor.</p>
    </section>`;
  }
  const p = PROGRAMS[show];
  const st = s.program[show];
  return `${header('Programm', esc(p.name))}
  <div class="segmented" role="tablist">${Object.values(PROGRAMS).map((x) => `<a role="tab" class="${x.id === show ? 'on' : ''}" href="#/programm/${x.id}" aria-selected="${x.id === show}">${x.id === 'scham' ? 'Scham & Selbstwert' : x.name}</a>`).join('')}</div>
  <section>
    ${show !== active ? `<div class="card soft"><p>Aktiv ist gerade ${active ? esc(PROGRAMS[active].name) : 'kein Programm'}.</p><button class="btn" data-action="startProgram" data-pid="${show}">Dieses als aktives Programm wählen</button></div>` : ''}
    ${st.paused ? `<div class="card soft"><p>Pausiert.</p><button class="btn" data-action="resume" data-pid="${show}">Weitermachen</button></div>` : ''}
    <blockquote>${esc(p.motto)}</blockquote>
    ${p.weeks.map((wk) => weekBlock(p, st, wk)).join('')}
    <div class="row gap wrap">
      ${!st.paused ? `<button class="btn ghost small" data-action="pauseProgram" data-pid="${show}">Programm pausieren</button>` : ''}
      <button class="btn ghost small" data-action="restartProgram" data-pid="${show}">Von vorn beginnen</button>
    </div>
  </section>`;
}

function weekBlock(p, st, wk) {
  const isCur = st.pos.w === wk.week && !st.finished;
  const doneCount = wk.days.filter((d) => st.log[`${wk.week}-${d.day}`]?.status).length;
  const optional = p.optionalWeeks.includes(wk.week);
  return `<details class="week${isCur ? ' current' : ''}" ${isCur ? 'open' : ''}>
    <summary><span class="wnum">${wk.week}</span><span class="wtitle"><strong>${esc(wk.title)}</strong><small>${doneCount}/7${optional ? ' · freiwillig' : ''}</small></span></summary>
    <p class="small">${esc(wk.goal)}</p>
    <p class="motto">„${esc(wk.motto)}“</p>
    <ol class="days">${wk.days.map((d) => {
      const log = st.log[`${wk.week}-${d.day}`];
      const cur = isCur && st.pos.d === d.day;
      return `<li><a href="#/programm/${p.id}/${wk.week}/${d.day}" class="${cur ? 'cur' : ''}">
        <span class="dstat ${log?.status ? 'done' : ''}" aria-hidden="true">${log?.status ? '✓' : d.day}</span>
        <span>${esc(d.title)}${log?.status ? `<small> · ${STATUS_LABEL[log.status] || ''}</small>` : ''}${cur ? '<small class="now"> · heute</small>' : ''}</span></a></li>`;
    }).join('')}</ol>
    ${optional && isCur ? `<button class="btn ghost small" data-action="skipWeek" data-pid="${p.id}" data-w="${wk.week}">Diese Woche auslassen</button>` : ''}
  </details>`;
}

function programDay(pid, w, dnum) {
  const p = PROGRAMS[pid];
  const wk = p.weeks[w - 1];
  const day = wk?.days[dnum - 1];
  if (!day) return home();
  const st = S().program[pid];
  const key = `${w}-${dnum}`;
  const log = st.log[key] || {};
  const isPos = st.pos.w === w && st.pos.d === dnum && !st.finished;
  const other = didUnitToday().filter((x) => x !== pid);
  const optional = p.optionalWeeks.includes(w);
  const prev = dnum > 1 ? `${w}/${dnum - 1}` : w > 1 ? `${w - 1}/7` : '';
  const next = dnum < 7 ? `${w}/${dnum + 1}` : w < 8 ? `${w + 1}/1` : '';
  let body;
  if (dnum === 6) {
    body = `<p class="lead">${esc(day.how)}</p>
      <div class="actions"><button class="btn primary" data-action="markDay" data-status="rest" data-pid="${pid}" data-key="${key}">Ruhetag genommen</button>
      <button class="btn" data-action="markDay" data-status="repeat" data-pid="${pid}" data-key="${key}">Eine Übung wiederholt</button></div>`;
  } else if (dnum === 7) {
    body = `<p class="lead">${esc(day.how)}</p>
      <p class="hint">Höchstens fünf bis zehn Minuten. Eine Erkenntnis, eine offene Frage oder ein nächster Schritt genügt.</p>
      <label class="field"><span class="label">${pid === 'scham' ? 'Das hat mir geholfen' : 'Meine Erkenntnis'}</span><textarea data-prognote="${pid}|${key}" data-key="insight" rows="3">${esc(log.insight || '')}</textarea></label>
      <label class="field"><span class="label">Das möchte ich anpassen</span><textarea data-prognote="${pid}|${key}" data-key="adjust" rows="2">${esc(log.adjust || '')}</textarea></label>
      <label class="field"><span class="label">Hat die Reflexion geholfen oder zusätzlichen Druck erzeugt? <span class="opt">optional</span></span><textarea data-prognote="${pid}|${key}" data-key="pressure" rows="2">${esc(log.pressure || '')}</textarea></label>
      <h3 class="label">Wie geht es weiter?</h3>
      <div class="stack">
        <button class="btn primary" data-action="weekChoice" data-choice="next" data-pid="${pid}" data-w="${w}">In meinem Tempo weitergehen</button>
        <button class="btn" data-action="weekChoice" data-choice="repeat" data-pid="${pid}" data-w="${w}">Diese Woche wiederholen</button>
        <button class="btn ghost" data-action="weekChoice" data-choice="pause" data-pid="${pid}" data-w="${w}">Pausieren oder Unterstützung holen</button>
      </div>`;
  } else {
    body = `<div class="exercise"><h3 class="label">Durchführung</h3><p>${esc(day.how)}</p></div>
      <div class="example"><h3 class="label">Beispiel</h3><p>${esc(day.example)}</p></div>
      <div class="question"><h3 class="label">Reflexion</h3><p>${esc(day.question)}</p></div>
      <label class="field"><span class="label">Meine Notiz <span class="opt">optional</span></span><textarea data-prognote="${pid}|${key}" rows="4" placeholder="Ein, zwei Sätze genügen.">${esc(log.note || '')}</textarea></label>
      <div class="actions"><button class="btn primary" data-action="markDay" data-status="done" data-pid="${pid}" data-key="${key}">Ausprobiert</button>
      <button class="btn" data-action="markDay" data-status="adapted" data-pid="${pid}" data-key="${key}">Angepasst oder ausgelassen</button></div>`;
  }
  return `${header(esc(day.title), `${esc(p.name)} · Woche ${w} · Tag ${dnum}`, `programm/${pid}`)}
  <section>
    ${other.length && isPos && !log.status ? `<div class="notice">Du hast heute schon eine Einheit im ${esc(PROGRAMS[other[0]].name)} gemacht. Eine pro Tag reicht – diese kann bis morgen warten.</div>` : ''}
    ${optional ? `<div class="notice">Diese Woche ist freiwillig. Nutze nur bekannte, wenig belastende Erinnerungen. Du darfst sie auslassen oder stattdessen stärkende Erfahrungen und Ressourcen betrachten. Tiefgreifende Themen gehören in professionelle Begleitung.</div>` : ''}
    ${dnum === 1 ? `<p class="small"><strong>Ziel der Woche:</strong> ${esc(wk.goal)}</p><p class="motto">„${esc(wk.motto)}“</p>` : ''}
    ${log.status ? `<p class="status-pill">✓ ${STATUS_LABEL[log.status]} am ${new Date(log.date).toLocaleDateString('de-DE')}</p>` : ''}
    ${body}
    <nav class="pager">${prev ? `<a href="#/programm/${pid}/${prev}">← vorherige</a>` : '<span></span>'}${next ? `<a href="#/programm/${pid}/${next}">nächste →</a>` : '<span></span>'}</nav>
  </section>`;
}

function advance(pid, key) {
  const st = S().program[pid];
  const [w, d] = key.split('-').map(Number);
  if (st.pos.w !== w || st.pos.d !== d) return;
  if (d < 7) st.pos = { w, d: d + 1 };
  else if (w < 8) st.pos = { w: w + 1, d: 1 };
  else st.finished = true;
}
actions.markDay = (el) => {
  const { pid, key, status } = el.dataset;
  store.update((s) => {
    const log = s.program[pid].log;
    log[key] = { ...(log[key] || {}), status, date: store.today() };
    advance(pid, key);
    if (!s.program.active) s.program.active = pid;
  });
  toast(status === 'adapted' ? 'Anpassen ist ausdrücklich erlaubt.' : 'Notiert.');
  go(`programm/${pid}`);
};
actions.weekChoice = (el) => {
  const { pid, choice } = el.dataset;
  const w = Number(el.dataset.w);
  store.update((s) => {
    const st = s.program[pid];
    const key = `${w}-7`;
    st.log[key] = { ...(st.log[key] || {}), status: 'reflected', date: store.today(), choice };
    if (st.pos.w === w) {
      if (choice === 'repeat') st.pos = { w, d: 1 };
      else if (w < 8) st.pos = { w: w + 1, d: 1 };
      else st.finished = true;
    }
    if (choice === 'pause') st.paused = true;
  });
  if (choice === 'pause') return go('hilfe');
  go(`programm/${pid}`);
};
actions.startProgram = (el) => {
  store.update((s) => {
    s.program.active = el.dataset.pid;
    s.program[el.dataset.pid].paused = false;
  });
  go(`programm/${el.dataset.pid}`);
};
actions.pauseProgram = (el) => {
  store.update((s) => (s.program[el.dataset.pid].paused = true));
  rerender();
};
actions.restartProgram = (el) => {
  if (!confirm('Programm von vorn beginnen? Deine Notizen bleiben erhalten.')) return;
  store.update((s) => {
    const st = s.program[el.dataset.pid];
    st.pos = { w: 1, d: 1 };
    st.finished = false;
    st.paused = false;
  });
  rerender();
};
actions.skipWeek = (el) => {
  const w = Number(el.dataset.w);
  store.update((s) => {
    const st = s.program[el.dataset.pid];
    for (let d = 1; d <= 7; d++) st.log[`${w}-${d}`] = { ...(st.log[`${w}-${d}`] || {}), status: st.log[`${w}-${d}`]?.status || 'skipped', date: store.today() };
    st.pos = { w: w + 1, d: 1 };
  });
  toast('Ausgelassen. Das ist eine gute, selbstbestimmte Entscheidung.');
  rerender();
};

// ---------------------------------------------------------------------------
// Muster & Auslöser
// ---------------------------------------------------------------------------
let musterDays = 30;
function muster() {
  const s = S();
  const entries = filterByDays(s.entries.filter((e) => !e.draft), musterDays);
  const st = compute(entries);
  const filter = `<div class="segmented" role="tablist" aria-label="Zeitraum">${[[7, '7 Tage'], [30, '30 Tage'], [0, 'Alles']]
    .map(([d, l]) => `<button role="tab" class="${musterDays === d ? 'on' : ''}" aria-selected="${musterDays === d}" data-action="musterDays" data-days="${d}">${l}</button>`).join('')}</div>`;
  if (st.withEmo < 3) {
    return `${header('Muster & Auslöser', 'Was sich in Deinen Einträgen zeigt.')}${filter}
      <section><a class="link" href="#/rueckblick">Zum Wochenrückblick →</a><p class="empty">Ab etwa drei Einträgen mit Gefühlen zeigen sich hier erste Muster. Bisher: ${st.withEmo} im gewählten Zeitraum.</p>
      <p class="hint">Alle Auswertungen sind Beobachtungen und mögliche Zusammenhänge – keine Ursachen und keine Diagnose.</p></section>`;
  }
  const obs = observations(st);
  const maxF = st.families[0][1];
  const topFams = st.families.slice(0, 4).map(([f]) => f);
  const maxCell = Math.max(1, ...st.triggers.flatMap(([t]) => topFams.map((f) => st.matrix[t]?.[f] || 0)));
  const shade = (n) => (n ? Math.min(5, Math.ceil((n / maxCell) * 5)) : 0);

  return `${header('Muster & Auslöser', `${st.total} Einträge · mögliche Zusammenhänge, keine Ursachen`)}${filter}
  <section>
    <a class="card soft row between review-link" href="#/rueckblick"><span><strong>Wochenrückblick</strong><br><span class="small">Deine Woche auf einen Blick</span></span><span aria-hidden="true">→</span></a>
    ${obs.length ? `<div class="card"><h2>Beobachtungen</h2><ul class="calm-list">${obs.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}

    <div class="card"><h2>Häufige Gefühle</h2>
      <div class="bars">${st.families.slice(0, 8).map(([f, n]) => `
        <div class="bar-row" title="${familyLabel(f)}: ${n}× notiert${st.famIntensity[f] != null ? `, Ø Stärke ${st.famIntensity[f].toFixed(1)}` : ''}">
          <span class="bar-label">${familyLabel(f)}</span>
          <span class="bar-track"><span class="bar" style="width:${(n / maxF) * 100}%"></span></span>
          <span class="bar-val">${n}${st.famIntensity[f] != null ? `<small> · Ø ${st.famIntensity[f].toFixed(1)}</small>` : ''}</span>
        </div>`).join('')}</div>
    </div>

    ${st.triggers.length ? `<div class="card"><h2>Auslöser × Gefühl</h2><p class="small">Wie oft ein Gefühl bei einer Art von Auslöser notiert wurde. Dunkler = häufiger.</p>
      <div class="table-wrap"><table class="heat">
        <thead><tr><th scope="col">Auslöser</th>${topFams.map((f) => `<th scope="col">${familyLabel(f)}</th>`).join('')}</tr></thead>
        <tbody>${st.triggers.slice(0, 8).map(([t, n]) => `<tr><th scope="row">${triggerLabel(t)} <small>(${n})</small></th>${topFams
          .map((f) => {
            const c = st.matrix[t]?.[f] || 0;
            return `<td class="h${shade(c)}" title="${triggerLabel(t)} → ${familyLabel(f)}: ${c}×">${c || '·'}</td>`;
          }).join('')}</tr>`).join('')}</tbody>
      </table></div></div>` : ''}

    ${st.contexts.length ? `<div class="card"><h2>Umstände</h2><p class="small">Wie oft ein Umstand dabei war und wie stark Deine Gefühle dann im Schnitt waren${st.avgIntensity != null ? ` (insgesamt Ø ${st.avgIntensity.toFixed(1)})` : ''}. Dunkler = deutlich stärker als Dein Durchschnitt.</p>
      <div class="bars">${st.contexts.slice(0, 8).map(([c, n, a]) => `
        <div class="bar-row" title="${esc(c)}: ${n}×${a != null ? `, Ø Stärke ${a.toFixed(1)}` : ''}">
          <span class="bar-label">${esc(c)}</span>
          <span class="bar-track"><span class="bar ${a != null && st.avgIntensity != null && a > st.avgIntensity + 1 ? 'strong' : ''}" style="width:${a != null ? a * 10 : 0}%"></span></span>
          <span class="bar-val">${a != null ? 'Ø ' + a.toFixed(1) : '–'}<small> · ${n}×</small></span>
        </div>`).join('')}</div></div>` : ''}

    <div class="card"><h2>Tageszeit</h2>
      <div class="parts">${DAY_PARTS.map((p) => {
        const d = st.parts[p];
        const top = d ? Object.entries(d.fam).sort((a, b) => b[1] - a[1])[0] : null;
        return `<div class="part" title="${p}: ${d ? d.n : 0} Einträge"><span class="pn">${d ? d.n : 0}</span><span class="pl">${p}</span><span class="pt">${top ? familyLabel(top[0]) : '–'}</span></div>`;
      }).join('')}</div></div>

    ${st.patterns.length ? `<div class="card"><h2>Denkmuster in Deinen Deutungen</h2>
      <div class="bars">${st.patterns.map(([p, n]) => `<div class="bar-row"><span class="bar-label">${A.patternLabel(p)}</span><span class="bar-track"><span class="bar" style="width:${(n / st.patterns[0][1]) * 100}%"></span></span><span class="bar-val">${n}</span></div>`).join('')}</div>
      ${st.rules.length ? `<h3 class="label">Muss-Sätze, die Du notiert hast</h3>${st.rules.map((r) => `<div class="rule"><p>„${esc(r.text)}“</p><p class="small">✦ Flexibler: ${esc(A.flexRule(r.text))}</p></div>`).join('')}
      <p class="small">Passende Übung: <a href="#/programm/selbstkompass/4/1">Selbstkompass W4 – Einen Muss-Satz erkennen</a></p>` : ''}
    </div>` : ''}

    ${st.actions.length ? `<div class="card"><h2>Reaktionen</h2><div class="tags">${st.actions.slice(0, 8).map(([a, n]) => `<span class="tag">${esc(a)} · ${n}</span>`).join('')}</div></div>` : ''}
    ${st.needs.length ? `<div class="card"><h2>Bedürfnisse, die auftauchen</h2><div class="tags">${st.needs.slice(0, 10).map(([a, n]) => `<span class="tag">${esc(a)} · ${n}</span>`).join('')}</div></div>` : ''}

    ${st.chains.length ? `<div class="card"><h2>Handlungsketten</h2>${st.chains.map((e) => `<a class="chain-line" href="#/eintrag/${e.id}">
      ${[triggerLabel((e.triggers || [])[0] || '') || '', e.thought, (e.emotions || []).join(', '), (e.actions || []).join(', ')].filter(Boolean).map((x) => `<span>${esc(x).slice(0, 60)}</span>`).join('<i aria-hidden="true">→</i>')}
    </a>`).join('')}</div>` : ''}

    ${stressTable()}
  </section>`;
}
actions.musterDays = (el) => {
  musterDays = Number(el.dataset.days);
  rerender();
};

function stressTable() {
  const s = S();
  const start = s.profile.stressStart || {};
  const last = s.stressChecks[s.stressChecks.length - 1];
  if (!Object.keys(start).length && !last) return '';
  return `<div class="card"><h2>Belastung (0–10)</h2><p class="small">Persönliche Einschätzung, keine Messung. Ein gleicher oder höherer Wert heißt nicht, dass Du versagt hast.</p>
    <table class="plain"><thead><tr><th scope="col">Bereich</th><th scope="col">Start</th><th scope="col">Zuletzt${last ? ` <small>(${new Date(last.date).toLocaleDateString('de-DE')})</small>` : ''}</th></tr></thead>
    <tbody>${STRESS_AREAS.map((a) => `<tr><th scope="row">${a}</th><td>${start[a] ?? '–'}</td><td>${last?.values[a] ?? '–'}</td></tr>`).join('')}</tbody></table>
    <a class="link" href="#/kompass">Neu einschätzen →</a></div>`;
}

// ---------------------------------------------------------------------------
// Kompass
// ---------------------------------------------------------------------------
function kompassDraft() {
  const k = S().kompass;
  k.werteChips = k.werteChips || [];
  return k;
}
function kompass() {
  const s = S();
  const k = kompassDraft();
  const p = s.profile;
  const check = stressDraft;
  return `${header('Mein Selbstkompass', 'Eine vorläufige Landkarte. Sie darf sich ändern.')}
  <section>
    <blockquote>Ich kann mich kennenlernen, ohne meine Persönlichkeit endgültig erklären zu müssen.</blockquote>

    <div class="card"><h2>Meine Fragen</h2><p class="small">Welche zwei oder drei Fragen möchte ich klären? Wenn Dir keine einfällt, ist das auch in Ordnung.</p>
      ${[0, 1, 2].map((i) => `<input type="text" class="input" data-profile="goals|${i}" value="${esc(p.goals[i] || '')}" placeholder="${['z. B. Was steckt hinter meiner Gereiztheit?', 'z. B. Was brauche ich, wenn ich mich zurückziehen möchte?', ''][i]}">`).join('')}
    </div>

    <div class="card"><h2>Meine Werte</h2><p class="small">Richtungen, keine Bewertung Deines Wertes.</p>
      ${chips('werteChips', VALUES, k.werteChips, { custom: true })}
    </div>

    ${KOMPASS_FIELDS.map((f) => `<label class="field card"><span class="label">${f.label}</span>
      <textarea data-kompass="${f.id}" rows="2">${esc(k[f.id] || '')}</textarea>
      ${f.auto ? `<button class="link small" data-action="kompassAuto" data-field="${f.id}" data-auto="${f.auto}">✦ Aus meinen Einträgen vorschlagen</button>` : ''}
    </label>`).join('')}

    <div class="card"><h2>Plan für schwierige Tage</h2><table class="plain"><thead><tr><th scope="col">Wenn …</th><th scope="col">dann kann ich …</th></tr></thead>
      <tbody>${DIFFICULT_DAY_PLAN.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
      <label class="field"><span class="label">Mein eigener Wenn-dann-Plan</span><textarea data-kompass="wennDann" rows="2" placeholder="Wenn …, dann …">${esc(k.wennDann || '')}</textarea></label>
    </div>

    <div class="card"><h2>Belastung einschätzen <span class="opt">optional</span></h2>
      <p class="small">0 = keine Belastung, 10 = sehr hohe Belastung. Lass weg, was Druck macht.</p>
      ${STRESS_AREAS.map((a) => `<div class="stress-row"><span>${a}</span><select data-stress="${esc(a)}" aria-label="${esc(a)}"><option value="">–</option>${Array.from({ length: 11 }, (_, i) => `<option ${check[a] === i ? 'selected' : ''}>${i}</option>`).join('')}</select>${p.stressStart[a] != null ? `<small>Start: ${p.stressStart[a]}</small>` : ''}</div>`).join('')}
      <div class="row gap wrap"><button class="btn" data-action="saveStress">${Object.keys(p.stressStart).length ? 'Heutige Einschätzung speichern' : 'Als Startwerte speichern'}</button></div>
    </div>

    <div class="card"><h2>Freiwillige Bestandsaufnahme</h2><p class="small">Markiere nur, was tatsächlich passt. Unklares bleibt offen.</p>
      ${SELF_CHECK.map((q, i) => `<label class="check"><input type="checkbox" data-selfcheck="1" data-i="${i}" ${p.selfCheck[i] ? 'checked' : ''}> ${q}</label>`).join('')}
    </div>
  </section>`;
}
let stressDraft = {};
kompass.after = () => {
  document.querySelectorAll('[data-stress]').forEach((el) =>
    el.addEventListener('change', () => {
      if (el.value === '') delete stressDraft[el.dataset.stress];
      else stressDraft[el.dataset.stress] = Number(el.value);
    }),
  );
};
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.matches('[data-selfcheck]')) {
    store.update((s) => (s.profile.selfCheck[el.dataset.i] = el.checked));
  }
});
actions.saveStress = () => {
  const s = S();
  const vals = { ...stressDraft };
  if (!Object.keys(vals).length) return toast('Noch keine Werte gewählt – das ist auch in Ordnung.');
  store.update((st) => {
    if (!Object.keys(st.profile.stressStart).length) st.profile.stressStart = vals;
    else st.stressChecks.push({ date: new Date().toISOString(), values: vals });
  });
  stressDraft = {};
  toast('Gespeichert.');
  rerender();
};
actions.kompassAuto = (el) => {
  const s = S();
  const st = compute(s.entries.filter((e) => !e.draft));
  let txt = '';
  if (el.dataset.auto === 'emotions') txt = st.families.slice(0, 4).map(([f]) => familyLabel(f)).join(', ');
  if (el.dataset.auto === 'triggers') txt = st.triggers.slice(0, 4).map(([t]) => triggerLabel(t)).join(', ');
  if (el.dataset.auto === 'needs') txt = st.needs.slice(0, 5).map(([n]) => n).join(', ');
  if (el.dataset.auto === 'rules') txt = [...new Set(st.rules.map((r) => r.text))].slice(0, 3).join('\n');
  if (!txt) return toast('Dafür gibt es noch zu wenige Einträge.');
  const k = s.kompass;
  k[el.dataset.field] = k[el.dataset.field] ? k[el.dataset.field] + '\n' + txt : txt;
  store.save();
  rerender();
};

// ---------------------------------------------------------------------------
// Tagebuch & Eintrag
// ---------------------------------------------------------------------------
let journalFilter = '';
let journalQuery = '';
function tagebuch() {
  const s = S();
  let list = s.entries;
  if (journalFilter) list = list.filter((e) => e.type === journalFilter);
  if (journalQuery) {
    const q = journalQuery.toLowerCase();
    list = list.filter((e) => JSON.stringify(e).toLowerCase().includes(q));
  }
  return `${header('Tagebuch', `${s.entries.length} Einträge`, 'heute')}
  <div class="segmented">${[['', 'Alle'], ['checkin', 'Check-ins'], ['reflexion', 'Reflexionen'], ['stopp', 'STOPP']]
    .map(([v, l]) => `<button class="${journalFilter === v ? 'on' : ''}" data-action="journalFilter" data-v="${v}">${l}</button>`).join('')}</div>
  <section>
    <input type="search" class="input" id="jq" placeholder="Suchen …" value="${esc(journalQuery)}" aria-label="Einträge durchsuchen">
    <div id="jlist">${list.map(entryCard).join('') || '<p class="empty">Keine Einträge gefunden.</p>'}</div>
  </section>`;
}
tagebuch.after = () => {
  const el = document.getElementById('jq');
  el.addEventListener('input', debounce(() => {
    journalQuery = el.value;
    let list = S().entries;
    if (journalFilter) list = list.filter((e) => e.type === journalFilter);
    const q = journalQuery.toLowerCase();
    if (q) list = list.filter((e) => JSON.stringify(e).toLowerCase().includes(q));
    document.getElementById('jlist').innerHTML = list.map(entryCard).join('') || '<p class="empty">Keine Einträge gefunden.</p>';
  }, 250));
};
actions.journalFilter = (el) => {
  journalFilter = el.dataset.v;
  rerender();
};

function eintrag(id) {
  const e = S().entries.find((x) => x.id === id);
  if (!e) return `${header('Nicht gefunden', '', 'tagebuch')}<p class="empty">Dieser Eintrag existiert nicht mehr.</p>`;
  const rows = [
    ['Situation', e.situation], ['Notiz', e.type !== 'stopp' && e.note !== e.situation ? e.note : ''], ['Auslöser', (e.triggers || []).map(triggerLabel).join(', ')],
    ['Deutung', e.thought], ['Andere mögliche Deutung', e.altThought],
    ['Gefühl', [(e.emotions || []).join(', '), typeof e.intensity === 'number' ? `· Stärke ${e.intensity}/10` : ''].join(' ').trim()],
    ['Körper', (e.body || []).join(', ')], ['Bedürfnis / Wert', (e.needs || []).join(', ')], ['Umstände', (e.context || []).join(', ')],
    ['Erfahrung', e.experience], ['Handlung', (e.actions || []).join(', ')], ['Wirkung', e.effect], ['Alternative', e.actionAlt],
    ['Weiß ich sicher', e.known], ['Vermute ich', e.guess], ['Lasse ich offen', e.open], ['Erkenntnis', e.insight],
  ].filter(([, v]) => v);
  return `${header(TYPE_LABEL[e.type] || 'Eintrag', fmtDate(e.created), 'tagebuch')}
  <section>
    <dl class="detail">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${nl2br(v)}</dd>`).join('')}</dl>
    <div class="actions">
      ${e.type === 'checkin' ? `<a class="btn" href="#/checkin/${e.id}">Bearbeiten</a>` : ''}
      <a class="btn ${e.type === 'checkin' ? 'ghost' : ''}" href="#/reflexion/${e.id}">${e.type === 'reflexion' ? 'Bearbeiten' : 'Genauer reflektieren'}</a>
      <button class="btn ghost danger" data-action="deleteEntry" data-id="${e.id}">Löschen</button>
    </div>
  </section>`;
}
actions.deleteEntry = (el) => {
  if (!confirm('Diesen Eintrag löschen?')) return;
  store.deleteEntry(el.dataset.id);
  toast('Gelöscht.');
  go('tagebuch');
};

// ---------------------------------------------------------------------------
// Einstellungen & Hilfe
// ---------------------------------------------------------------------------
function einstellungen() {
  const s = S();
  return `${header('Einstellungen', '', 'heute')}
  <section>
    <label class="field card"><span class="label">Name</span><input type="text" class="input" data-profile="name" value="${esc(s.profile.name)}" maxlength="40"></label>
    <div class="card"><h2>Darstellung</h2>
      <div class="segmented">${[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([v, l]) => `<button class="${s.settings.theme === v ? 'on' : ''}" data-action="theme" data-v="${v}">${l}</button>`).join('')}</div>
    </div>
    <div class="card"><h2>Schutz vor Grübeln</h2><p class="small">Nach wie vielen Minuten soll die Reflexion sanft auf einen Abschluss hinweisen?</p>
      <div class="segmented">${[5, 10, 15].map((m) => `<button class="${s.settings.reflectLimitMin === m ? 'on' : ''}" data-action="limit" data-v="${m}">${m} Min.</button>`).join('')}</div>
    </div>
    <div class="card"><h2>Meine Daten</h2>
      <p class="small">Alles liegt nur auf diesem Gerät (${s.entries.length} Einträge). Wenn Du den Browser-Speicher löschst oder das Gerät wechselst, brauchst Du eine Sicherung.</p>
      <div class="stack">
        <button class="btn" data-action="export">Exportieren (Sicherungsdatei)</button>
        <label class="btn ghost file">Sicherung importieren<input type="file" accept="application/json,.json" id="importFile" hidden></label>
        <button class="btn ghost danger" data-action="reset">Alle Daten löschen</button>
      </div>
    </div>
    <div class="card"><h2>Über die App</h2>
      <p class="small">I'm growing beruht auf den Arbeitsbüchern „Selbstkompass“ und „Scham- und Selbstwerttraining“. Fachliche Bezüge: WHO „Doing What Matters in Times of Stress“, NHS Thought record, Centre for Clinical Interventions, NICE CG159.</p>
      <p class="small">Die App ist ein Angebot zur Selbstreflexion. Sie stellt keine Diagnose, ist keine Therapie und kein klinisch geprüftes Programm.</p>
      <a class="link" href="#/hilfe">Hilfe & Unterstützung →</a>
    </div>
  </section>`;
}
einstellungen.after = () => {
  const f = document.getElementById('importFile');
  f.addEventListener('change', async () => {
    if (!f.files[0]) return;
    if (!confirm('Die Sicherung ersetzt alle aktuellen Daten auf diesem Gerät. Fortfahren?')) return;
    try {
      await store.importData(f.files[0]);
      applyTheme();
      toast('Sicherung importiert.');
      rerender();
    } catch (e) {
      alert('Import fehlgeschlagen: ' + e.message);
    }
  });
};
actions.export = () => store.exportData();
actions.reset = () => {
  if (!confirm('Wirklich alle Einträge, Notizen und Einstellungen auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen.')) return;
  if (!confirm('Letzte Rückfrage: Hast Du eine Sicherung exportiert, falls Du sie noch brauchst?')) return;
  store.resetAll();
  clearDraft();
  go('willkommen');
};
actions.theme = (el) => {
  store.update((s) => (s.settings.theme = el.dataset.v));
  applyTheme();
  rerender();
};
actions.limit = (el) => {
  store.update((s) => (s.settings.reflectLimitMin = Number(el.dataset.v)));
  rerender();
};

function hilfe() {
  return `${header('Hilfe & Unterstützung', '', 'heute')}
  <section>
    ${helpBox()}
    <div class="card"><h2>Ausstiegsregel</h2>
      <p>Wenn Du merkst, dass Du Dich abwertest, immer wieder dieselbe Frage stellst oder eine Übung Dich stärker belastet: pausiere. Notiere einen neutralen Satz und wende Dich einer konkreten Tätigkeit zu. Du brauchst keine vollständige Erklärung.</p>
    </div>
    <div class="card"><h2>Reflexion oder Grübeln?</h2>
      <table class="plain"><thead><tr><th scope="col">Hilfreiche Reflexion</th><th scope="col">Gedankenschleife</th></tr></thead><tbody>
      <tr><td>Begrenzt, auf eine Frage gerichtet</td><td>Wiederholt dieselben Fragen</td></tr>
      <tr><td>Trennt Beobachtung, Vermutung, offene Frage</td><td>Sucht absolute Sicherheit</td></tr>
      <tr><td>Führt zu einem kleinen Schritt oder lässt bewusst offen</td><td>Verstärkt Vorwürfe</td></tr>
      </tbody></table>
    </div>
    <div class="card"><h2>Kurze Orientierung bei starken Gefühlen</h2>
      <p>Bemerke das Gefühl, ohne es sofort lösen zu müssen. Atme normal weiter, spüre die Füße am Boden oder einen äußeren Sinneseindruck. Wähle eine einfache, sichere nächste Handlung.</p>
      <a class="btn" href="#/stopp">STOPP öffnen</a>
    </div>
    <p class="hint">Eine psychotherapeutische Sprechstunde kann ohne Überweisung vereinbart werden. Du kannst Deine Notizen dort als freiwillige Gesprächsgrundlage nutzen.</p>
  </section>`;
}

// ---------------------------------------------------------------------------
// Wochenrückblick
// ---------------------------------------------------------------------------
function weekStart(offset = 0, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - offset * 7);
  return d;
}
function weekData(offset) {
  const start = weekStart(offset);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const key = store.today(start);
  const endKey = store.today(end);
  const entries = S().entries.filter((e) => !e.draft && new Date(e.created) >= start && new Date(e.created) < end);
  const exercises = [];
  for (const pid of ['selbstkompass', 'scham']) {
    for (const [k, log] of Object.entries(S().program[pid].log)) {
      if (!log.status || !log.date || log.date < key || log.date >= endKey) continue;
      const [w, d] = k.split('-').map(Number);
      const day = PROGRAMS[pid].weeks[w - 1]?.days[d - 1];
      if (day) exercises.push({ pid, w, d, title: day.title, ...log });
    }
  }
  exercises.sort((a, b) => a.date.localeCompare(b.date));
  const stress = S().stressChecks.filter((c) => new Date(c.date) >= start && new Date(c.date) < end);
  return { start, end, key, entries, exercises, stress };
}
function weekRange(start) {
  const last = new Date(start);
  last.setDate(last.getDate() + 6);
  const f = (d, o) => d.toLocaleDateString('de-DE', o);
  return start.getMonth() === last.getMonth()
    ? `${f(start, { day: 'numeric' })}.–${f(last, { day: 'numeric', month: 'long' })}`
    : `${f(start, { day: 'numeric', month: 'short' })} – ${f(last, { day: 'numeric', month: 'short' })}`;
}

function reviewCard() {
  const dow = new Date().getDay(); // 0 = Sonntag, 1 = Montag
  if (dow !== 0 && dow !== 1) return '';
  const offset = dow === 1 ? 1 : 0;
  const wd = weekData(offset);
  if (!wd.entries.length && !wd.exercises.length) return '';
  const r = S().reviews[wd.key];
  if (r && Object.values(r).some(Boolean)) return '';
  return `<a class="card today" href="#/rueckblick/${offset}">
    <p class="eyebrow">Wochenrückblick · ${weekRange(wd.start)}</p>
    <h2>Deine Woche auf einen Blick</h2>
    <p>${wd.entries.length} Einträge${wd.exercises.length ? ` und ${wd.exercises.length} Übungen` : ''}. Schau in Ruhe zurück – fünf Minuten genügen.</p>
    <span class="link">Ansehen →</span>
  </a>`;
}

const REVIEW_QUESTIONS = [
  ['gelernt', 'Was habe ich diese Woche über mich gelernt?'],
  ['angenehm', 'Was war angenehm oder hat mir gutgetan?'],
  ['druck', 'Hat die Reflexion geholfen – oder eher Druck gemacht?'],
  ['mitnehmen', 'Was nehme ich mit in die nächste Woche?'],
  ['offen', 'Was darf offen bleiben?'],
];
const PLEASANT = ['freude', 'ruhe', 'neugier'];

function rueckblick(offsetArg) {
  const offset = Math.max(0, Number(offsetArg) || 0);
  const wd = weekData(offset);
  const st = compute(wd.entries);
  const obs = observations(st);
  const note = S().reviews[wd.key] || {};
  const by = (t) => wd.entries.filter((e) => e.type === t).length;
  const pleasant = wd.entries.filter((e) => (e.emotions || []).some((x) => PLEASANT.includes(emotionFamily(x))));
  const insights = wd.entries.filter((e) => e.insight || e.open || e.known);
  const exNotes = wd.exercises.filter((x) => x.note || x.insight || x.adjust);
  const prev = compute(weekData(offset + 1).entries);
  const empty = !wd.entries.length && !wd.exercises.length;
  const title = offset === 0 ? 'Diese Woche' : offset === 1 ? 'Letzte Woche' : `Vor ${offset} Wochen`;

  const nav = `<nav class="pager no-print">
    <a href="#/rueckblick/${offset + 1}">← frühere Woche</a>
    ${offset > 0 ? `<a href="#/rueckblick/${offset - 1}">${offset === 1 ? 'diese Woche' : 'spätere Woche'} →</a>` : '<span></span>'}
  </nav>`;

  if (empty) {
    return `${header('Wochenrückblick', `${title} · ${weekRange(wd.start)}`, 'muster')}${nav}
    <section><p class="empty">In dieser Woche gibt es keine Einträge. Auch das ist in Ordnung – Pausen gehören dazu.</p>${reviewNotes(wd.key, note)}</section>`;
  }
  const maxF = st.families.length ? st.families[0][1] : 1;
  return `${header('Wochenrückblick', `${title} · ${weekRange(wd.start)}`, 'muster')}${nav}
  <section class="review">
    <div class="tiles">
      ${[['Check-ins', by('checkin')], ['Reflexionen', by('reflexion')], ['STOPP', by('stopp')], ['Übungen', wd.exercises.length]]
        .map(([l, n]) => `<div class="tile"><span class="pn">${n}</span><span class="pl">${l}</span></div>`).join('')}
    </div>
    <p class="hint">Keine Bilanz, keine Bewertung – nur ein Blick darauf, was da war.</p>

    ${st.families.length ? `<div class="card"><h2>Gefühle der Woche</h2>
      <div class="bars">${st.families.slice(0, 6).map(([f, n]) => {
        const before = (prev.families.find(([pf]) => pf === f) || [, 0])[1];
        return `<div class="bar-row" title="${familyLabel(f)}: ${n}× diese Woche, ${before}× in der Woche davor">
          <span class="bar-label">${familyLabel(f)}</span>
          <span class="bar-track"><span class="bar" style="width:${(n / maxF) * 100}%"></span></span>
          <span class="bar-val">${n}<small> · Vorwoche ${before}</small></span></div>`;
      }).join('')}</div>
      ${st.avgIntensity != null ? `<p class="small">Durchschnittliche Stärke: ${st.avgIntensity.toFixed(1)}${prev.avgIntensity != null ? ` (Vorwoche ${prev.avgIntensity.toFixed(1)})` : ''}.</p>` : ''}
    </div>` : ''}

    ${pleasant.length ? `<div class="card soft"><h2>Angenehme Momente</h2>${pleasant.slice(0, 5).map((e) => `<p class="small">· ${esc(e.emotions.join(', '))}${entryTitle(e) !== e.emotions.join(', ') ? ' – ' + esc(entryTitle(e)).slice(0, 90) : ''}</p>`).join('')}</div>` : ''}

    ${st.triggers.length || st.contexts.length ? `<div class="card"><h2>Auslöser & Umstände</h2>
      ${st.triggers.length ? `<div class="tags">${st.triggers.slice(0, 6).map(([t, n]) => `<span class="tag">${triggerLabel(t)} · ${n}</span>`).join('')}</div>` : ''}
      ${st.contexts.length ? `<div class="tags" style="margin-top:8px">${st.contexts.slice(0, 6).map(([c, n]) => `<span class="tag ghost">${esc(c)} · ${n}</span>`).join('')}</div>` : ''}
    </div>` : ''}

    ${obs.length ? `<div class="card"><h2>Beobachtungen</h2><ul class="calm-list">${obs.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}

    ${st.rules.length ? `<div class="card"><h2>Muss-Sätze dieser Woche</h2>${st.rules.map((r) => `<div class="rule"><p>„${esc(r.text)}“</p><p class="small">✦ Flexibler: ${esc(A.flexRule(r.text))}</p></div>`).join('')}</div>` : ''}

    ${wd.exercises.length ? `<div class="card"><h2>Übungen</h2>${wd.exercises.map((x) => `
      <a class="chain-line" href="#/programm/${x.pid}/${x.w}/${x.d}"><span>${esc(x.title)}</span><small class="small">${esc(PROGRAMS[x.pid].name)} · W${x.w} · ${STATUS_LABEL[x.status] || ''}</small></a>`).join('')}
      ${exNotes.map((x) => `<p class="small"><strong>${esc(x.title)}:</strong> ${esc([x.note, x.insight, x.adjust].filter(Boolean).join(' · '))}</p>`).join('')}
    </div>` : ''}

    ${insights.length ? `<div class="card"><h2>Erkenntnisse & offene Fragen</h2>${insights.map((e) => `
      ${e.insight ? `<p class="small">· ${esc(e.insight)}</p>` : ''}
      ${e.known ? `<p class="small">· Sicher: ${esc(e.known)}</p>` : ''}
      ${e.open ? `<p class="small">· Offen: ${esc(e.open)}</p>` : ''}`).join('')}</div>` : ''}

    ${wd.stress.length ? `<div class="card"><h2>Belastung</h2><p class="small">Deine Einschätzung vom ${new Date(wd.stress[wd.stress.length - 1].date).toLocaleDateString('de-DE')}: ${Object.entries(wd.stress[wd.stress.length - 1].values).map(([a, v]) => `${esc(a)} ${v}`).join(' · ')}</p></div>` : ''}

    ${reviewNotes(wd.key, note)}

    <div class="card no-print"><h2>Teilen oder mitnehmen</h2>
      <p class="small">Zum Beispiel als Grundlage für ein Gespräch in einer Sprechstunde. Du entscheidest, was Du teilst.</p>
      <label class="check"><input type="checkbox" id="shareSituations"> Situationen und Deutungen einbeziehen</label>
      <label class="check"><input type="checkbox" id="shareNotes" checked> Meine Wochennotiz einbeziehen</label>
      <div class="stack" style="margin-top:12px">
        <button class="btn" data-action="shareReview" data-offset="${offset}">Als Text teilen oder kopieren</button>
        <button class="btn ghost" data-action="printReview">Drucken / als PDF sichern</button>
      </div>
    </div>
  </section>`;
}

function reviewNotes(key, note) {
  return `<div class="card"><h2>Meine Wochennotiz <span class="opt">optional</span></h2>
    <p class="small">Höchstens fünf bis zehn Minuten. Ein Stichwort pro Frage reicht – leere Felder sind in Ordnung.</p>
    ${REVIEW_QUESTIONS.map(([f, q]) => `<label class="field"><span class="label">${q}</span><textarea data-review="${key}|${f}" rows="2">${esc(note[f] || '')}</textarea></label>`).join('')}
  </div>`;
}

function reviewText(offset, withSituations, withNotes) {
  const wd = weekData(offset);
  const st = compute(wd.entries);
  const note = S().reviews[wd.key] || {};
  const L = [`Wochenrückblick ${weekRange(wd.start)} ${wd.start.getFullYear()}`, ''];
  L.push(`Einträge: ${wd.entries.length} · Übungen: ${wd.exercises.length}`);
  if (st.families.length) L.push('', 'Gefühle: ' + st.families.map(([f, n]) => `${familyLabel(f)} (${n}×)`).join(', '));
  if (st.avgIntensity != null) L.push(`Durchschnittliche Stärke: ${st.avgIntensity.toFixed(1)}/10`);
  if (st.triggers.length) L.push('Auslöser: ' + st.triggers.map(([t, n]) => `${triggerLabel(t)} (${n}×)`).join(', '));
  if (st.contexts.length) L.push('Umstände: ' + st.contexts.map(([c, n]) => `${c} (${n}×)`).join(', '));
  if (st.needs.length) L.push('Bedürfnisse: ' + st.needs.map(([c]) => c).join(', '));
  if (st.actions.length) L.push('Reaktionen: ' + st.actions.map(([a, n]) => `${a} (${n}×)`).join(', '));
  const obs = observations(st);
  if (obs.length) L.push('', 'Beobachtungen:', ...obs.map((o) => '- ' + o));
  if (st.rules.length) L.push('', 'Muss-Sätze:', ...st.rules.map((r) => `- „${r.text}“`));
  if (wd.exercises.length) L.push('', 'Übungen:', ...wd.exercises.map((x) => `- ${x.title} (${PROGRAMS[x.pid].name}, Woche ${x.w}, ${STATUS_LABEL[x.status] || ''})`));
  if (withSituations) {
    const refl = wd.entries.filter((e) => e.situation || e.thought);
    if (refl.length) {
      L.push('', 'Situationen:');
      for (const e of refl) {
        L.push(`- ${fmtDate(e.created)}: ${e.situation || ''}`);
        if (e.thought) L.push(`  Deutung: ${e.thought}`);
        if (e.emotions?.length) L.push(`  Gefühl: ${e.emotions.join(', ')}${typeof e.intensity === 'number' ? ` (${e.intensity}/10)` : ''}`);
        if (e.actions?.length) L.push(`  Reaktion: ${e.actions.join(', ')}`);
      }
    }
  }
  if (withNotes) {
    const qs = REVIEW_QUESTIONS.filter(([f]) => note[f]);
    if (qs.length) L.push('', 'Meine Wochennotiz:', ...qs.map(([f, q]) => `${q}\n  ${note[f]}`));
  }
  L.push('', 'Persönliche Selbstbeobachtung, keine Diagnose.');
  return L.join('\n');
}
actions.shareReview = async (el) => {
  const text = reviewText(Number(el.dataset.offset), document.getElementById('shareSituations').checked, document.getElementById('shareNotes').checked);
  try {
    if (navigator.share) return await navigator.share({ title: 'Wochenrückblick', text });
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('In die Zwischenablage kopiert.');
  } catch (e) {
    prompt('Zum Kopieren:', text);
  }
};
actions.printReview = () => window.print();

// Notieren: Auswahl
routes.notieren = () => `${header('Notieren', 'Was passt gerade?')}
  <section class="stack">
    <a class="quick-btn" href="#/checkin"><strong>Check-in</strong><span>Ein Gefühl benennen · ca. 30 Sekunden</span></a>
    <a class="quick-btn" href="#/reflexion"><strong>Reaktion reflektieren</strong><span>Situation, Deutung, Gefühl, Bedürfnis, Handlung · ca. 5 Minuten</span></a>
    <a class="quick-btn stopp-link" href="#/stopp"><strong>STOPP</strong><span>Wenn gerade ein starkes Gefühl da ist</span></a>
  </section>`;

// ---------------------------------------------------------------------------
function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

function applyTheme() {
  const t = S().settings.theme;
  document.documentElement.dataset.theme = t === 'auto' ? '' : t;
}


applyTheme();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
