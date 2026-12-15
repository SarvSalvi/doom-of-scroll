document.getElementById('ver').textContent = 'v' + chrome.runtime.getManifest().version;
const DEFAULTS = { enabled: true, scrollSecs: 30, siteMin: 10, friction: true, sound: true };
const ids = Object.keys(DEFAULTS);

chrome.storage.local.get(['settings', 'events', 'quietUntil'], (r) => {
  showQuiet(r.quietUntil || 0);
  const s = { ...DEFAULTS, ...(r.settings || {}) };
  delete s.testMode; delete s.thresholdMin; // v0.1 settings
  ids.forEach((k) => {
    const el = document.getElementById(k);
    if (el.type === 'checkbox') el.checked = !!s[k]; else el.value = s[k];
    el.addEventListener('change', save);
  });
  showStats(r.events || []);
  save(); // writes current settings, dropping v0.1 ones
});

function save() {
  const s = {};
  ids.forEach((k) => {
    const el = document.getElementById(k);
    s[k] = el.type === 'checkbox' ? el.checked : Number(el.value);
  });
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
