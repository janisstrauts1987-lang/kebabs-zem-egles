// Skaņas rodas uz vietas pārlūkā. Melodijas ir senas un brīvi lietojamas: „Jingle Bells” (1857) un „Deck the Halls”.
window.Snd = (() => {
  let ctx, out, music, muted = false, loop = null;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const init = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.85; out.connect(comp).connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.42; music.connect(out);
    return true;
  };
  const tone = (f, t, d, v = 0.2, type = 'triangle', to = out, slide) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(to); o.start(t); o.stop(t + d + 0.05);
  };
  const bell = (m, t, d, v = 0.2, to = out) => { tone(hz(m), t, d, v, 'sine', to); tone(hz(m) * 2.76, t, d * 0.4, v * 0.32, 'sine', to); tone(hz(m) * 5.4, t, d * 0.16, v * 0.14, 'sine', to); };
  let hiss;
  const noise = (t, d, v, freq = 6000, type = 'highpass', to = out) => {
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const a = hiss.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss; s.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + d + 0.02);
  };
  // melodijas: [nots, sitieni]
  const E = 64, F = 65, G = 67, C = 60, D = 62;
  const JB = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4], [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2],
    [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4], [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [G, 1], [G, 1], [F, 1], [D, 1], [C, 4]];
  const JBc = [48, 48, 48, 48, 53, 48, 50, 55, 48, 48, 48, 48, 53, 48, 55, 48];
  const A1 = [[67, 1.5], [65, 0.5], [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [60, 1], [62, 0.5], [64, 0.5], [65, 0.5], [62, 0.5], [64, 1.5], [62, 0.5], [60, 1], [59, 1], [60, 2]];
  const DH = [...A1, ...A1, [62, 1.5], [64, 0.5], [65, 1], [62, 1], [64, 1.5], [65, 0.5], [67, 1], [62, 1], [64, 0.5], [66, 0.5], [67, 1], [69, 0.5], [71, 0.5], [72, 1], [71, 1], [69, 1], [67, 2],
    [67, 1.5], [65, 0.5], [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [60, 1], [69, 0.5], [69, 0.5], [69, 0.5], [69, 0.5], [67, 1.5], [65, 0.5], [64, 1], [62, 1], [60, 2]];
  const DHc = [48, 48, 55, 48, 48, 48, 55, 48, 55, 48, 55, 55, 48, 48, 53, 48];
  const TUNES = [[JB, JBc, 0.29], [DH, DHc, 0.33]];

  const stop = () => { if (loop) { clearTimeout(loop.timer); const g = loop.g; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12); setTimeout(() => g.disconnect(), 900); loop = null; } };
  const start = (kind, plan) => {
    if (!init() || loop?.kind === kind) return;
    stop();
    const g = ctx.createGain(); g.connect(music);
    const me = loop = { kind, g };
    const run = (t) => {
      if (loop !== me) return;
      const end = plan(t, g);
      me.timer = setTimeout(() => run(end), Math.max(50, (end - ctx.currentTime - 0.25) * 1000));
    };
    run(ctx.currentTime + 0.08);
  };
  let which = 0;
  const lobby = () => start('lobby', (t, g) => {
    const [tune, bass, beat] = TUNES[which++ % TUNES.length];
    let q = t;
    for (const [m, b] of tune) { bell(m + 12, q, Math.max(0.5, b * beat * 1.6), 0.2, g); tone(hz(m), q, b * beat * 0.9, 0.07, 'triangle', g); q += b * beat; }
    const bars = Math.round((q - t) / beat / 4);
    for (let i = 0; i < bars; i++) {
      const r = bass[i % bass.length], s = t + i * 4 * beat;
      [0, 7, 12, 7].forEach((x, k) => tone(hz(r - 12 + x), s + k * beat, beat * 0.8, 0.16, 'triangle', g));
      for (let k = 0; k < 8; k++) noise(s + k * beat / 2, 0.05, k % 2 ? 0.02 : 0.05, 7500, 'highpass', g);
    }
    return q + beat * 4;
  });
  const think = () => start('think', (t, g) => {
    const beat = 0.27, roots = [45, 45, 41, 43];
    roots.forEach((r, b) => {
      const s = t + b * 8 * beat;
      for (let k = 0; k < 8; k++) {
        tone(hz(r - 12 + (k % 4 === 3 ? 12 : 0)), s + k * beat, beat * 0.7, 0.17, 'triangle', g);
        noise(s + k * beat, 0.03, k % 2 ? 0.05 : 0.02, 8000, 'highpass', g);
        const m = r + 24 + [0, 3, 7, 12, 10, 7, 3, 7][k] + (r === 41 || r === 43 ? (k % 4 === 1 || k === 6 ? 1 : 0) : 0);
        tone(hz(m), s + k * beat, 0.22, 0.075, 'square', g);
      }
    });
    return t + 32 * beat;
  });
  const fx = (f) => (...a) => { if (init()) f(ctx.currentTime + 0.01, ...a); };
  return {
    init, lobby, think, stop: () => ctx && stop(),
    mute(m) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.03); },
    pop: fx((t) => { tone(420, t, 0.16, 0.25, 'sine', out, 940); }),
    splat: fx((t) => { noise(t, 0.16, 0.35, 900, 'lowpass'); tone(170, t, 0.12, 0.2, 'sine', out, 70); }),
    blip: fx((t, n = 0) => bell(76 + Math.min(n, 12), t, 0.28, 0.13)),
    go: fx((t) => { [67, 72, 76].forEach((m, i) => bell(m, t + i * 0.07, 0.5, 0.18)); noise(t, 0.3, 0.05, 5000); }),
    tick: fx((t, left) => { tone(left <= 1 ? 1250 : 900, t, 0.08, 0.22, 'square'); }),
    gong: fx((t) => { [55, 55.4, 62.3, 71.7].forEach((m, i) => tone(hz(m), t, 1.5 - i * 0.25, 0.2 - i * 0.035, 'sine')); noise(t, 0.25, 0.08, 3000); }),
    tada: fx((t) => { [[60, 0], [64, 0.1], [67, 0.2], [72, 0.32], [76, 0.32], [79, 0.32]].forEach(([m, d]) => bell(m, t + d, d > 0.3 ? 1.1 : 0.35, 0.18)); }),
    kase: fx((t) => { noise(t, 0.05, 0.22, 2600, 'bandpass'); noise(t + 0.07, 0.04, 0.16, 3800, 'bandpass'); [95, 99].forEach((m) => { bell(m, t + 0.11, 0.9, 0.11); bell(m, t + 0.19, 1.1, 0.13); }); }),
    whoosh: fx((t) => noise(t, 0.35, 0.12, 1500, 'bandpass')),
    drums: fx((t, d = 2) => { for (let q = 0; q < d; q += 0.055) noise(t + q, 0.07, 0.05 + 0.16 * (q / d), 1800, 'bandpass'); }),
    fanfare: fx((t) => {
      noise(t, 1.4, 0.2, 5500);
      [[60, 0, 0.22], [60, 0.18, 0.12], [60, 0.3, 0.12], [64, 0.42, 0.3], [67, 0.66, 0.3], [72, 0.9, 1.4]].forEach(([m, d, l]) => [0, 4, 7].forEach((x) => tone(hz(m + x), t + d, l, 0.11, 'sawtooth')));
      [72, 76, 79, 84].forEach((m, i) => bell(m + 12, t + 1 + i * 0.09, 1.2, 0.12));
    }),
  };
})();
