// Doom of Scroll: one soft, distinct tone per break, so each break is heard as
// well as seen. Shared by the offscreen player and the in-page fallback.
// Everything is quiet (peak gain under 0.1) and short.
self.DOS_TONES = (() => {
  const note = (ctx, out, { f, type = 'sine', at = 0, attack = 0.02, hold = 0, release = 1.2, gain = 0.08 }) => {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + attack + hold + release + 0.05);
    return t + attack + hold + release;
  };
  const TONES = {
    // Sunrise scene: a slow A-major swell (the original sound).
    scene: (ctx, out) => Math.max(...[220, 277.18, 329.63, 440].map((f) => note(ctx, out, { f, attack: 2.5, hold: 0.5, release: 4, gain: 0.03 }))),
    // Instruction: one clear bell, like a mindfulness chime.
    instruction: (ctx, out) => Math.max(
      note(ctx, out, { f: 528, attack: 0.005, release: 3.5, gain: 0.09 }),
      note(ctx, out, { f: 1056, attack: 0.005, release: 2, gain: 0.025 })),
    // Question: two rising notes, like a raised eyebrow.
    question: (ctx, out) => Math.max(
      note(ctx, out, { f: 392, type: 'triangle', release: 0.6, gain: 0.08 }),
      note(ctx, out, { f: 587.33, type: 'triangle', at: 0.28, release: 1.2, gain: 0.08 })),
    // Feeling check: a warm, low, open fifth that settles.
    feeling: (ctx, out) => Math.max(
      note(ctx, out, { f: 146.83, attack: 0.8, hold: 0.4, release: 2.5, gain: 0.07 }),
      note(ctx, out, { f: 220, attack: 0.8, hold: 0.4, release: 2.5, gain: 0.05 })),
    // Humor: a quick, bouncy three-note pluck going up.
    humor: (ctx, out) => Math.max(...[523.25, 659.25, 783.99].map((f, i) => note(ctx, out, { f, type: 'triangle', at: i * 0.11, attack: 0.005, release: 0.35, gain: 0.07 }))),
  };
  return function play(kind) {
    const make = TONES[kind];
    if (!make) return Promise.resolve(false);
    const ctx = new (self.AudioContext || self.webkitAudioContext)();
    return (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()).then(() => {
      if (ctx.state !== 'running') { ctx.close(); return false; }
      const end = make(ctx, ctx.destination);
      setTimeout(() => ctx.close().catch(() => {}), (end - ctx.currentTime + 0.5) * 1000);
      return true;
    });
  };
})();
