// Kleine UI-Helfer
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const nl2br = (s) => esc(s).replace(/\n/g, '<br>');

export function chips(group, options, selected = [], { suggested = [], single = false, custom = false, more = 0 } = {}) {
  const sel = new Set(selected);
  const sug = new Set(suggested);
  const all = [...suggested, ...options.filter((o) => !sug.has(o))];
  // ausgewählte eigene Einträge, die nicht in der Liste stehen
  for (const s of selected) if (!all.includes(s)) all.push(s);
  const visible = more ? all.slice(0, more) : all;
  const hidden = more ? all.slice(more).filter((o) => !sel.has(o)) : [];
  for (const s of selected) if (more && !visible.includes(s) && !hidden.includes(s)) visible.push(s);
  const btn = (o) =>
    `<button type="button" class="chip${sel.has(o) ? ' on' : ''}${sug.has(o) ? ' sug' : ''}" data-chip="${esc(group)}" data-value="${esc(o)}" data-single="${single ? 1 : ''}" aria-pressed="${sel.has(o)}">${sug.has(o) ? '<span class="spark" aria-hidden="true">✦</span>' : ''}${esc(o)}</button>`;
  return `<div class="chips" role="group">${visible.map(btn).join('')}${
    hidden.length ? `<details class="more"><summary>mehr (${hidden.length})</summary><div class="chips">${hidden.map(btn).join('')}</div></details>` : ''
  }${custom ? `<form class="chip-add" data-chip-add="${esc(group)}"><input type="text" placeholder="Eigene Worte …" aria-label="Eigene Worte hinzufügen" maxlength="60"><button type="submit" class="chip add" aria-label="Hinzufügen">+</button></form>` : ''}</div>`;
}

export function scale(group, value) {
  let h = '<div class="scale" role="group" aria-label="Stärke 0 bis 10">';
  for (let i = 0; i <= 10; i++) h += `<button type="button" class="dot${value === i ? ' on' : ''}" data-scale="${group}" data-value="${i}" aria-pressed="${value === i}">${i}</button>`;
  return h + '</div><p class="hint">Optional. Nochmal tippen hebt die Auswahl auf.</p>';
}

export function fmtDate(iso, withTime = true) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
  return withTime ? `${date}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : date;
}

export function toast(msg) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 400);
  }, 2400);
}

export const icon = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  path: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c3 0 3-6 7-6s4-6 7-6"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="7" r="1.6"/></svg>',
  pattern: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V11M10 19V6M15 19v-5M20 19V9"/></svg>',
  compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M15 9l-2 4-4 2 2-4z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h9"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
};
