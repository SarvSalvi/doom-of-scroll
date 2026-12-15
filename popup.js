document.getElementById('ver').textContent = 'v' + chrome.runtime.getManifest().version;
const DEFAULTS = { enabled: true, scrollSecs: 30, siteMin: 10, quietMin: 5, friction: true, sound: true };
const toggles = ['enabled', 'friction', 'sound'];
// Timers are shown as MM:SS. Storage keeps siteMin (minutes) and scrollSecs
// (seconds) so older versions' settings still load.
const timers = { siteTime: { key: 'siteMin', toSecs: (v) => v * 60, fromSecs: (s) => s / 60 }, scrollTime: { key: 'scrollSecs', toSecs: (v) => v, fromSecs: (s) => s }, quietTime: { key: 'quietMin', toSecs: (v) => v * 60, fromSecs: (s) => s / 60, allowShort: true } };
let current = {};

const fmt = (secs) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(Math.round(secs % 60)).padStart(2, '0')}`;
function parse(text) {
  const t = String(text).trim();
  let m = t.match(/^(\d{1,2}):(\d{1,2})$/);
  if (m) { const s = Number(m[2]); return s < 60 ? Number(m[1]) * 60 + s : null; }
  m = t.match(/^(\d{1,2})$/); // a bare number means minutes
  if (m) return Number(m[1]) * 60;
  return null;
}
const valid = (secs, allowShort) => secs !== null && (secs === 0 || allowShort || secs >= 5) && secs <= 99 * 60 + 59;

chrome.storage.local.get(['settings', 'events', 'quietUntil'], (r) => {
  showQuiet(r.quietUntil || 0);
  current = { ...DEFAULTS, ...(r.settings || {}) };
  const old = r.settings || {};
  if (old.scrollSecs === undefined && Number(old.thresholdMin) > 0) current.scrollSecs = Number(old.thresholdMin) * 60; // keep a v0.1 setting
  delete current.testMode; delete current.thresholdMin; // v0.1 settings
  toggles.forEach((k) => {
    const el = document.getElementById(k);
    el.checked = !!current[k];
    el.addEventListener('change', () => { current[k] = el.checked; save(); });
  });
  Object.entries(timers).forEach(([id, t]) => {
    const el = document.getElementById(id);
    el.value = fmt(t.toSecs(Number(current[t.key]) || 0));
    const commit = (final) => {
      const secs = parse(el.value);
      const ok = valid(secs, t.allowShort);
      el.classList.toggle('bad', !ok);
      if (!ok) return;
      current[t.key] = t.fromSecs(secs);
      if (final) el.value = fmt(secs);
      save();
    };
    el.addEventListener('input', () => commit(false));
    el.addEventListener('change', () => commit(true));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); });
  });
  showStats(r.events || []);
  save(); // writes current settings, dropping v0.1 ones
});

function save() {
  const s = {};
  Object.keys(DEFAULTS).forEach((k) => { s[k] = current[k]; });
  chrome.storage.local.set({ settings: s });
}

function showStats(events) {
  const sessions = events.filter((e) => e.breakKind);
  document.getElementById('pauses').textContent = sessions.length;
  document.getElementById('away').textContent = sessions.filter((e) => e.choice === 'step-away' || e.choice === 'one-thing').length;
  document.getElementById('better').textContent = events.filter((e) => e.outcome === 'better').length;
  const byKind = {};
  sessions.filter((e) => e.outcome).forEach((e) => {
    byKind[e.breakKind] = byKind[e.breakKind] || { better: 0, n: 0 };
    byKind[e.breakKind].n += 1;
    if (e.outcome === 'better') byKind[e.breakKind].better += 1;
  });
  const best = Object.entries(byKind).sort((a, b) => b[1].better / b[1].n - a[1].better / a[1].n)[0];
  document.getElementById('best').textContent = best
    ? `The break that helps you most so far: ${best[0]} (${best[1].better} of ${best[1].n} felt better).`
    : 'After a few breaks and check-ins, this shows which kind of break helps you most.';
}

document.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) return;
    chrome.tabs.sendMessage(tabs[0].id, { type: 'triggerNow', kind: b.dataset.k || undefined }, () => {
      if (chrome.runtime.lastError) document.querySelector('main p:last-child').textContent = 'Open a LinkedIn, Instagram or Reddit tab first, then try again.';
      else window.close();
    });
  });
}));

function showQuiet(q) {
  const box = document.getElementById('quiet');
  if (q > Date.now()) {
    box.hidden = false;
    document.getElementById('quietText').textContent = 'Quiet until ' + new Date(q).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } else box.hidden = true;
}
document.getElementById('resume').addEventListener('click', () => {
  chrome.storage.local.set({ quietUntil: 0 }, () => showQuiet(0));
});
