// Doom of Scroll: content script for LinkedIn, Instagram and Reddit.
// Watches for steady, fast scrolling; builds gentle friction; then runs the
// break -> (feeling check) -> moment -> choice flow, and checks back later.
(() => {
  // If the extension is reloaded or updated, Chrome leaves the old copy of this
  // script running in open tabs but cuts it off from the extension ("orphaned").
  // An orphan can't save, log or close tabs, so it shuts itself down, and the
  // background script injects a fresh copy.
  let dead = false;
  const alive = () => { try { return !!(chrome.runtime && chrome.runtime.id); } catch (_) { return false; } };
  if (typeof window.__doomOfScroll === 'function' && window.__doomOfScroll()) return;
  window.__doomOfScroll = alive;

  const host = location.hostname;
  const SITE = host.includes('instagram') ? 'instagram' : host.includes('reddit') ? 'reddit' : host.includes('linkedin') ? 'linkedin' : 'test';

  const DEFAULTS = { enabled: true, scrollSecs: 30, siteMin: 10, quietMin: 5, friction: true, sound: true, checkbackGapSec: 600 };
  let settings = { ...DEFAULTS };
  // Every storage and messaging call goes through these guards, so a copy that
  // lost its connection to the extension shuts down quietly instead of throwing.
  const guard = (fn) => { if (!alive()) { shutdown(); return; } try { fn(); } catch (_) { shutdown(); } };
  const store = {
    get: (k, cb) => guard(() => chrome.storage.local.get(k, cb)),
    set: (o) => guard(() => chrome.storage.local.set(o)),
    remove: (k) => guard(() => chrome.storage.local.remove(k)),
  };
  const sendMsg = (m) => guard(() => chrome.runtime.sendMessage(m));
  store.get(['settings', 'quietUntil', 'siteTime'], (r) => {
    settings = { ...DEFAULTS, ...((r && r.settings) || {}) };
    if (r && r.quietUntil) snoozeUntil = Math.max(snoozeUntil, r.quietUntil);
    const st = r && r.siteTime && r.siteTime[SITE];
    if (st && Date.now() - st.last < 5 * 60 * 1000) siteSecs = Math.max(siteSecs, st.secs);
  });
  chrome.storage.onChanged.addListener((ch) => {
    if (ch.settings) settings = { ...DEFAULTS, ...(ch.settings.newValue || {}) };
    if (ch.quietUntil) {
      const q = ch.quietUntil.newValue || 0;
      if (q <= Date.now()) {
        snoozeUntil = 0; // "Resume now" in the popup
      } else {
        // A choice in any tab quiets this one too, including tabs already open.
        snoozeUntil = Math.max(snoozeUntil, q);
        if (!inFlow) { activeSecs = 0; siteSecs = 0; setFriction(1, 0); }
      }
    }
    if (ch.siteTime && ch.siteTime.newValue && ch.siteTime.newValue[SITE]) {
      siteSecs = Math.max(siteSecs, ch.siteTime.newValue[SITE].secs); // another tab on this site
    }
  });

  // ---------- content pools (rotated at random) ----------
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const INSTRUCTIONS = [
    ['Look up.', 'Find something blue.'],
    ['Unclench your jaw.', 'Drop your shoulders.'],
    ['Feel your feet on the floor.', 'Just notice them for a second.'],
    ['Look at the farthest thing you can see.', 'Let your eyes rest there.'],
  ];
  const QUESTIONS = [
    'What were you hoping to find in here?',
    'Is this still fun?',
    'What would future-you want right now?',
    'Who would you rather talk to than read about?',
  ];
  const JOKES = [
    "Your thumb called. It's asking for a lunch break.",
    'The feed will still be here. It has nowhere else to be. You do.',
    'Breaking news: nothing on this feed needs you in the next ten minutes.',
    'Scrolling for something good is like looking for your glasses while wearing them.',
    "If this feed were a fridge, you'd be standing with the door open, hoping new food appears.",
    "Plot twist: the most interesting thing nearby is the room you're in.",
  ];
  const FACTS = [
    'Octopuses have three hearts, and two of them stop beating when they swim.',
    'Botanically, bananas are berries and strawberries are not.',
    'A day on Venus is longer than its year: it spins once every 243 Earth days but circles the Sun in about 225.',
    'Sharks have been around longer than trees.',
    'Wombats are the only animals known to produce cube-shaped droppings.',
  ];
  const FEELINGS = ['Bored', 'Restless', 'Anxious', 'Tired', 'Avoiding something', 'Enjoying this'];
  const BREAK_KINDS = ['scene', 'instruction', 'question', 'feeling', 'humor'];

  // ---------- state ----------
  let activeSecs = 0;          // seconds of steady scrolling
  let siteSecs = 0;            // seconds on this site (focused tab), shared across tabs
  let lastFocusTs = Date.now();
  let lastScrollTs = 0;
  let lastActivityTs = Date.now();
  let snoozeUntil = 0;
  let checkinAt = 0;
  let inFlow = false;
  let frictionFactor = 1;      // 1 = normal, lower = heavier
  let liftedUntil = 0;         // friction lifted by the user
  let session = null;          // the current interruption's log entry
  let testFlow = false;        // started from the popup's "Try a break now"

  const excluded = () => {
    const p = location.pathname;
    if (SITE === 'linkedin') return /^\/(messaging|mynetwork\/invite|jobs\/view|in\/[^/]+\/edit|settings)/.test(p);
    if (SITE === 'instagram') return /^\/(direct|accounts|stories)/.test(p);
    if (SITE === 'reddit') return /^\/(message|chat|settings|submit)/.test(p) || /\/submit/.test(p);
    return false;
  };
  const typing = () => {
    const a = document.activeElement;
    return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  };
  const thresholdSecs = () => {
    if (settings.testMode) return 20;
    if (Number(settings.scrollSecs) === 0) return Infinity; // scrolling trigger off
    if (settings.scrollSecs) return Math.max(5, Number(settings.scrollSecs));
    return Math.max(1, Number(settings.thresholdMin) || 10) * 60; // settings from v0.1
  };
  const siteLimitSecs = () => (Number(settings.siteMin) > 0 ? Number(settings.siteMin) * 60 : Infinity);
  const SITE_NAME = { linkedin: 'LinkedIn', instagram: 'Instagram', reddit: 'Reddit', test: 'this site' }[SITE];
  let lastSiteSave = 0;
  function saveSiteTime(force) {
    const now = Date.now();
    if (!force && now - lastSiteSave < 5000) return;
    lastSiteSave = now;
    store.get(['siteTime'], (r) => {
      const all = (r && r.siteTime) || {};
      all[SITE] = { secs: siteSecs, last: now };
      store.set({ siteTime: all });
    });
  }

  const markScroll = () => { lastScrollTs = Date.now(); lastActivityTs = lastScrollTs; };
  document.addEventListener('scroll', markScroll, { capture: true, passive: true });
  window.addEventListener('touchmove', markScroll, { capture: true, passive: true });

  // Friction: catch wheel events and pass on a shorter scroll.
  const scrollerFor = (el) => {
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 4) return n;
    }
    return document.scrollingElement || document.documentElement;
  };
  window.addEventListener('wheel', (e) => {
    markScroll();
    if (inFlow || frictionFactor >= 0.99 || e.ctrlKey) return;
    if (e.target && e.target.closest && e.target.closest('#dos-host')) return;
    e.preventDefault();
    scrollerFor(e.target).scrollBy({ top: e.deltaY * frictionFactor, left: e.deltaX * frictionFactor });
  }, { capture: true, passive: false });

  // ---------- the clock ----------
  const clock = setInterval(() => {
    if (!alive()) return shutdown();
    const now = Date.now();
    if (!settings.enabled || document.hidden || inFlow) return;
    if (checkinAt && now >= checkinAt) { checkinAt = 0; showCheckinToast(); return; }
    if (now < snoozeUntil || excluded()) { setFriction(1); return; }

    // Time on the site starts counting the moment you switch to this tab and
    // keeps counting while it's the visible tab, whether you're scrolling,
    // reading, clicking or just looking (even with focus in another window).
    if (document.visibilityState === 'visible') {
      if (now - lastFocusTs > 5 * 60 * 1000) siteSecs = 0; // away 5+ minutes: a new visit
      lastFocusTs = now;
      siteSecs += 1; saveSiteTime();
    }

    // Once the feed has started graying, keep counting until the break: pausing
    // mid-fade shouldn't leave the page stuck gray with no break.
    const fading = thresholdSecs() !== Infinity && activeSecs >= thresholdSecs() * 0.7;
    if ((now - lastScrollTs < 4000 || fading) && !typing()) {
      activeSecs += 1;                           // steady scrolling counts
    } else if (now - lastActivityTs > 5 * 60 * 1000) {
      activeSecs = 0;                            // a real pause resets
    } else if (now - lastScrollTs > 60 * 1000) {
      activeSecs = Math.max(0, activeSecs - 2);  // slow reading decays
    }

    const t = thresholdSecs(), ts = siteLimitSecs();
    const ramp = (v, lim) => (lim === Infinity ? 0 : Math.max(0, Math.min(1, (v - lim * 0.7) / (lim * 0.3))));
    const p = Math.max(ramp(activeSecs, t), ramp(siteSecs, ts));
    if (settings.friction && now > liftedUntil && p > 0) setFriction(1 - 0.6 * p, p);
    else setFriction(1, 0);
    if (activeSecs >= t) startFlow(undefined, 'scroll');
    else if (siteSecs >= ts) startFlow(undefined, 'time');
  }, 1000);

  function shutdown() {
    if (dead) return;
    dead = true;
    try { clearInterval(clock); clearTimeout(breathTimer); } catch (_) { /* called before setup finished */ }
    inFlow = true; frictionFactor = 1; // stops the wheel handler from adding friction
    if (grayEl) { grayEl.remove(); grayEl = null; }
    if (hostEl) { hostEl.remove(); hostEl = null; root = null; }
  }

  // ---------- gray-out + friction pill ----------
  let pill = null;
  // Gray wash: a click-through layer that desaturates everything behind it,
  // without touching the site's own layout. Our overlay sits above it in color.
  let grayEl = null;
  function setGray(g) {
    if (g <= 0) { if (grayEl) { grayEl.remove(); grayEl = null; } return; }
    if (!grayEl) {
      grayEl = document.createElement('div');
      grayEl.id = 'dos-gray';
      grayEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483645;transition:backdrop-filter 1s ease,-webkit-backdrop-filter 1s ease';
      document.documentElement.appendChild(grayEl);
    }
    const f = `grayscale(${Math.round(g * 100)}%)`;
    grayEl.style.backdropFilter = f;
    grayEl.style.webkitBackdropFilter = f;
  }
  function setFriction(factor, gray = 0) {
    frictionFactor = factor;
    setGray(gray);
    if (gray > 0.15 && !pill) showPill();
    if (gray === 0 && pill) { pill.remove(); pill = null; if (!inFlow) unmount(); }
  }

  // ---------- overlay (shadow DOM keeps the site's CSS out) ----------
  const CSS = `
    :host{all:initial}
    .wrap{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;font-family:Inter,-apple-system,system-ui,sans-serif;color:#1A1B1F}
    .dim{position:absolute;inset:0;background:rgba(20,22,30,.55);animation:fade .6s ease}
    .card{position:relative;width:min(420px,calc(100vw - 32px));box-sizing:border-box;background:#fff;border-radius:24px;padding:28px 24px 18px;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 50px rgba(0,0,0,.25);animation:rise .4s ease}
    .eyebrow{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#3A4FB8}
    h1{margin:0;font-size:26px;line-height:1.25;font-weight:600}
    p{margin:0;font-size:15px;line-height:1.5;color:#5B5E68}
    .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    button{font:inherit;cursor:pointer}
    .chip{min-height:48px;border:1.5px solid #C9CCD6;border-radius:14px;background:#fff;font-size:15px;font-weight:500;color:#1A1B1F}
    .chip:hover{border-color:#3A4FB8;background:#EEF1FB}
    .primary{min-height:52px;border:0;border-radius:14px;background:#1A1B1F;color:#fff;font-size:16px;font-weight:500}
    .opt{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:14px 16px;border:1.5px solid #C9CCD6;border-radius:16px;background:#fff;text-align:left;color:#1A1B1F}
    .opt:hover{border-color:#3A4FB8}
    .opt b{font-size:16px}.opt span{font-size:13px;color:#5B5E68}
    .link{align-self:center;min-height:44px;border:0;background:none;color:#3A4FB8;font-size:14px}
    .row{display:flex;gap:8px;flex-wrap:wrap}
    .row .chip{flex:1;min-width:80px}
    input{min-height:44px;border:1.5px solid #DEDDD7;border-radius:10px;padding:0 12px;font:inherit;font-size:15px}
    .breath{align-self:center;width:200px;height:200px;border-radius:50%;background:rgba(58,79,184,.12);border:2px solid #3A4FB8;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:600;transition:transform 4s ease-in-out}
    .scene{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#24324a 0%,#4b6a8a 45%,#d9a87a 75%,#2f4a4a 100%);animation:fade 1.2s ease}
    .sun{position:absolute;left:50%;top:52%;width:180px;height:180px;margin-left:-90px;border-radius:50%;background:radial-gradient(circle,#ffe2b0 0%,#f3b27a 60%,rgba(243,178,122,0) 72%);animation:sink 14s ease-in-out forwards}
    .wave{position:absolute;left:-10%;width:120%;height:30%;border-radius:45%;background:rgba(30,60,64,.75);animation:drift 9s ease-in-out infinite alternate}
    .wave.w2{bottom:-12%;background:rgba(20,44,48,.9);animation-duration:12s}
    .wave.w1{bottom:-4%}
    .scene-text{position:absolute;left:0;right:0;bottom:56px;display:flex;flex-direction:column;align-items:center;gap:14px;color:#fff;text-align:center;padding:0 24px}
    .scene-text h1{color:#fff}.scene-text .link{color:#E6EAF5}
    .scene-text .primary{background:#fff;color:#1A1B1F;padding:0 32px}
    @keyframes fade{from{opacity:0}to{opacity:1}}
    @keyframes rise{from{transform:translateY(16px);opacity:0}to{transform:none;opacity:1}}
    @keyframes sink{from{transform:translateY(0)}to{transform:translateY(60px)}}
    @keyframes drift{from{transform:translateX(-3%)}to{transform:translateX(3%)}}
    @media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}
    .pill{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483646;background:#1A1B1F;color:#fff;border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;width:min(360px,calc(100vw - 32px));box-sizing:border-box;font-family:Inter,-apple-system,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)}
    .pill b{font-size:15px}.pill span{font-size:13px;color:#D7D9E0;line-height:1.45}
    .pill .row button{flex:1;min-height:40px;border-radius:12px;border:1.5px solid #3D4152;background:transparent;color:#fff;font-size:13px}
  `;
  let hostEl = null, root = null;
  function mount() {
    if (hostEl) return root;
    hostEl = document.createElement('div');
    hostEl.id = 'dos-host';
    root = hostEl.attachShadow({ mode: 'open' });
    document.documentElement.appendChild(hostEl);
    return root;
  }
  function render(html) {
    const r = mount();
    r.innerHTML = `<style>${CSS}</style>${html}`;
    r.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => act(b.dataset.a, b.dataset.v, b)));
    const first = r.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }
  function unmount() { if (hostEl) { hostEl.remove(); hostEl = null; root = null; } }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const card = (inner) => `<div class="wrap"><div class="dim"></div><div class="card" role="dialog" aria-modal="true">${inner}</div></div>`;
  const backLink = `<button class="link" data-a="back">Back to the feed</button>`;
  const minutes = () => Math.max(1, Math.round(activeSecs / 60));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function usageLine() {
    if (flowReason === 'time') return siteSecs < 90 ? `${plural(siteSecs, 'second')} on ${SITE_NAME}` : `${plural(Math.max(1, Math.round(siteSecs / 60)), 'minute')} on ${SITE_NAME}`;
    return activeSecs < 90 ? `${plural(activeSecs, 'second')} of steady scrolling` : `${plural(minutes(), 'minute')} of steady scrolling`;
  }

  function showPill() {
    const r = mount();
    pill = document.createElement('div');
    pill.className = 'pill';
    pill.innerHTML = `<b>The feed is getting heavier</b><span>Each scroll moves a little less, and the color fades, the longer you keep going.</span><div class="row"><button data-p="break">Take a break</button><button data-p="lift">Lift it for 10 min</button></div>`;
    if (!r.querySelector('style')) { const st = document.createElement('style'); st.textContent = CSS; r.appendChild(st); }
    r.appendChild(pill);
    pill.querySelector('[data-p="break"]').addEventListener('click', () => { pill.remove(); pill = null; startFlow(); });
    pill.querySelector('[data-p="lift"]').addEventListener('click', () => {
      liftedUntil = Date.now() + 10 * 60 * 1000; pill.remove(); pill = null; setFriction(1, 0);
      logEvent({ kind: 'friction-lifted' });
    });
  }

  // ---------- the flow ----------
  let flowReason = 'scroll';
  function startFlow(forcedKind, reason = 'scroll') {
    if (inFlow) return;
    inFlow = true;
    flowReason = reason;
    if (pill) { pill.remove(); pill = null; }
    frictionFactor = 1;
    setGray(1);
    const kind = forcedKind || pick(BREAK_KINDS);
    // A/B: after a non-feeling break, half the time ask the feeling, half go straight to the choice.
    const askFeeling = kind === 'feeling' ? true : Math.random() < 0.5;
    session = { ts: Date.now(), site: SITE, reason, minutes: minutes(), siteMinutes: Math.round(siteSecs / 60), breakKind: kind, askFeeling, feeling: null, moment: null, choice: null };
    showBreak(kind);
  }

  function afterBreak() {
    if (session.breakKind === 'feeling') return; // the feeling screen is already showing
    if (session.askFeeling) showFeeling(); else showChoice();
  }

  function showBreak(kind) {
    if (kind === 'scene') {
      render(`<div class="wrap"><div class="scene" aria-hidden="true"><div class="sun"></div><div class="wave w1"></div><div class="wave w2"></div></div>
        <div class="scene-text"><h1>Just this, for a moment.</h1><button class="primary" data-a="next" disabled>Continue</button>${backLink}</div></div>`);
      playSwell();
      setTimeout(() => { const b = root && root.querySelector('[data-a="next"]'); if (b) b.disabled = false; }, 6000);
    } else if (kind === 'instruction') {
      const [a, b] = pick(INSTRUCTIONS);
      render(card(`<span class="eyebrow">Quick</span><h1>${esc(a)} ${esc(b)}</h1><p>That's it. Three seconds.</p><button class="primary" data-a="next">Done</button>${backLink}`));
    } else if (kind === 'question') {
      render(card(`<span class="eyebrow">One question</span><h1>${esc(pick(QUESTIONS))}</h1><p>Answer it in your head. No need to type.</p><button class="primary" data-a="next">Thought about it</button>${backLink}`));
    } else if (kind === 'humor') {
      render(card(`<span class="eyebrow">A small laugh</span><h1>${esc(pick(JOKES))}</h1><button class="primary" data-a="next">Ha. Okay.</button>${backLink}`));
    } else {
      showFeeling();
    }
  }

  function showFeeling() {
    render(card(`<p style="font-size:13px">${esc(usageLine())}</p><h1>Hey. What's here right now?</h1><p>No judgment. Pick whatever is closest.</p>
      <div class="grid">${FEELINGS.map((f) => `<button class="chip" data-a="feel" data-v="${esc(f)}">${esc(f)}</button>`).join('')}</div>${backLink}`));
  }

  function showMoment(feeling) {
    if (feeling === 'Restless' || feeling === 'Anxious') {
      session.moment = 'breath';
      render(card(`<span class="eyebrow">30 seconds</span><h1>Let's ride this one out together.</h1><p>Notice where the ${feeling.toLowerCase() === 'anxious' ? 'anxiety' : 'restlessness'} sits in your body. You don't have to act on it.</p>
        <div class="breath" id="b">Breathe in</div><p id="r" style="text-align:center;font-size:13px">Round 1 of 3</p><button class="primary" data-a="choice">I'm done, choose what's next</button>${backLink}`));
      runBreath();
    } else if (feeling === 'Bored') {
      session.moment = 'curiosity';
      render(card(`<span class="eyebrow">Worth 30 seconds</span><h1>Bored is fine. Here's something better than the next post.</h1><p style="font-size:18px;color:#1A1B1F;font-weight:500">${esc(pick(FACTS))}</p><button class="primary" data-a="choice">Choose what's next</button>${backLink}`));
    } else if (feeling === 'Tired') {
      session.moment = 'humor';
      render(card(`<span class="eyebrow">Tired thumbs, tired brain</span><h1>${esc(pick(JOKES))}</h1><p>Rest might be what you're actually looking for.</p><button class="primary" data-a="choice">Choose what's next</button>${backLink}`));
    } else {
      showChoice();
    }
  }

  let breathTimer = null;
  function runBreath() {
    let round = 1, inhale = true;
    const step = () => {
      const b = root && root.getElementById('b'), r = root && root.getElementById('r');
      if (!b) return;
      b.style.transitionDuration = inhale ? '4s' : '6s';
      b.style.transform = inhale ? 'scale(1.25)' : 'scale(0.85)';
      b.textContent = inhale ? 'Breathe in' : 'Breathe out';
      if (r) r.textContent = `Round ${round} of 3`;
      const wait = inhale ? 4000 : 6000;
      if (!inhale) round += 1;
      inhale = !inhale;
      if (round <= 3) breathTimer = setTimeout(step, wait);
      else breathTimer = setTimeout(() => { if (b) b.textContent = 'Nicely done'; }, wait);
    };
    breathTimer = setTimeout(step, 300);
  }

  function showChoice() {
    render(card(`<span class="eyebrow">Your call</span><h1>What do you want to do now?</h1><p>Every option is fine. What matters is that you chose it.</p>
      <button class="opt" data-a="close"><b>Step away</b><span>Closes this tab. I'll check in next time.</span></button>
      <div class="opt" style="cursor:default"><b>Do the one thing that matters</b><label for="one" style="font-size:13px;color:#5B5E68">What is it?</label><input id="one" placeholder="e.g. reply to Priya, go for a walk"><button class="link" style="align-self:flex-start" data-a="onething">Go</button></div>
      <div class="opt" style="cursor:default"><b>Keep scrolling, on purpose</b><span>Check in with me in:</span><div class="row"><button class="chip" data-a="keep" data-v="5">5 min</button><button class="chip" data-a="keep" data-v="10">10 min</button><button class="chip" data-a="keep" data-v="0">No check-in</button></div></div>`));
  }

  // "Back to the feed" stays quiet for as long as your shortest trigger.
  // Quiet time after "Step away", "Go" or "No check-in" (popup setting, minutes).
  const afterBreakMin = () => (Number(settings.quietMin) >= 0 ? Number(settings.quietMin) : 5);
  const quietMin = () => Math.max(1, Math.round(Math.min(thresholdSecs(), siteLimitSecs()) / 60)) || 1;
  function endFlow(snoozeMin = 30) {
    if (testFlow) { snoozeMin = 0; testFlow = false; } // a test break never silences the extension
    clearTimeout(breathTimer);
    inFlow = false;
    activeSecs = 0;
    siteSecs = 0; saveSiteTime(true);
    snoozeUntil = snoozeMin > 0 ? Date.now() + snoozeMin * 60 * 1000 : 0;
    if (snoozeMin > 0) store.set({ quietUntil: snoozeUntil }); // shared across tabs and sites
    setGray(0);
    unmount();
  }

  function act(a, v) {
    if (!alive()) return shutdown(); // extension was reloaded mid-break
    if (a === 'next') return afterBreak();
    if (a === 'feel') { session.feeling = v; return showMoment(v); }
    if (a === 'choice') return showChoice();
    if (a === 'back') { session.choice = 'back-to-feed'; logEvent(session); return endFlow(quietMin()); }
    if (a === 'close' || a === 'onething') {
      session.choice = a === 'close' ? 'step-away' : 'one-thing';
      if (a === 'onething') { const i = root.getElementById('one'); session.intent = i ? i.value.slice(0, 120) : ''; }
      logEvent(session);
      store.set({ pendingCheckback: { ts: Date.now(), feeling: session.feeling, choice: session.choice, sessionTs: session.ts } });
      endFlow(afterBreakMin());
      sendMsg({ type: 'closeTab' });
      return;
    }
    if (a === 'keep') {
      const n = Number(v);
      session.choice = n ? `keep-${n}` : 'keep-no-checkin';
      logEvent(session);
      endFlow(n || afterBreakMin());
      if (n) checkinAt = Date.now() + n * 60 * 1000;
    }
  }

  // ---------- check-ins and check-backs ----------
  function toast(inner) {
    render(`<div class="pill" role="dialog">${inner}</div>`);
  }
  function showCheckinToast() {
    inFlow = true;
    toast(`<b>You said a few minutes. Still on purpose?</b><div class="row"><button data-a2="wrap">Wrap up</button><button data-a2="more">5 more</button></div>`);
    root.querySelector('[data-a2="wrap"]').addEventListener('click', () => { logEvent({ kind: 'checkin', answer: 'wrap' }); inFlow = false; unmount(); store.set({ pendingCheckback: { ts: Date.now(), choice: 'wrapped-up' } }); sendMsg({ type: 'closeTab' }); });
    root.querySelector('[data-a2="more"]').addEventListener('click', () => { logEvent({ kind: 'checkin', answer: 'more' }); inFlow = false; unmount(); checkinAt = Date.now() + 5 * 60 * 1000; snoozeUntil = checkinAt; });
  }
  function maybeCheckback() {
    store.get(['pendingCheckback'], (r) => {
      const p = r && r.pendingCheckback;
      const minGap = settings.testMode ? 5 * 1000 : Number(settings.checkbackGapSec || 600) * 1000;
      if (!p || Date.now() - p.ts < minGap || inFlow) return;
      inFlow = true;
      const before = p.feeling ? `Earlier you felt ${p.feeling.toLowerCase()} and chose to step away.` : 'Last time, you chose to step away.';
      toast(`<b>Quick check-in</b><span>${esc(before)} How do you feel now, compared to then?</span><div class="row"><button data-o="better">Better</button><button data-o="same">Same</button><button data-o="worse">Worse</button></div>`);
      root.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
        recordOutcome(p.sessionTs, b.dataset.o);
        store.remove('pendingCheckback');
        inFlow = false; unmount();
      }));
    });
  }
  setTimeout(maybeCheckback, 1500);

  // ---------- logging (stays on this device) ----------
  function logEvent(e) {
    store.get(['events'], (r) => {
      const events = (r && r.events) || [];
      events.push({ ...e, loggedAt: Date.now() });
      store.set({ events: events.slice(-500) });
    });
  }
  function recordOutcome(sessionTs, outcome) {
    store.get(['events'], (r) => {
      const events = (r && r.events) || [];
      const ev = events.find((x) => x.ts === sessionTs);
      if (ev) ev.outcome = outcome; else events.push({ kind: 'outcome', outcome, loggedAt: Date.now() });
      store.set({ events });
    });
  }

  // ---------- gentle sound: a soft chord swell, only if allowed ----------
  function playSwell() {
    if (!settings.sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 2.5);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 7);
      master.connect(ctx.destination);
      [220, 277.18, 329.63, 440].forEach((f) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(master);
        o.start(); o.stop(ctx.currentTime + 7.2);
      });
      setTimeout(() => ctx.close().catch(() => {}), 8000);
    } catch (_) { /* sound is optional */ }
  }

  // ---------- popup controls ----------
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'triggerNow' && !inFlow) {
      snoozeUntil = 0; testFlow = true;
      startFlow(msg.kind, activeSecs >= siteSecs ? 'scroll' : 'time');
      session.test = true;
    }
  });

  // Exposed for automated tests only.
  window.__dosTest = { state: () => ({ activeSecs, frictionFactor, inFlow, snoozeUntil }), start: startFlow };
})();
