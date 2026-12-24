// Vadītāja ekrāns: tas ir spēles „serveris”. Tur glabājas spēlētāji, punkti un spēles gaita.
(() => {
  const { $, el, esc, SYM, ava, shuffle, TEL, KRASAS, num, BALVAS, eur, KEEP } = window.APP;
  const SAVE = 'kze.vaditajs';
  const data = () => (window.KZE_Q ||= JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(window.KZE_DATI), (c) => c.charCodeAt(0)))));
  const vsk = (n, one, many) => (n % 10 === 1 && n % 100 !== 11 ? one : many);
  let H = null, room = null, app, timers = [], raf = 0, wake = null, lastSend = 0, sendT = 0, closeT = 0, holdT = 0, tickT = 0, stopBeat = null, bootAt = 0, sleepy = '';

  const total = () => data().packs.reduce((n, p) => n + p.q.length, 0);
  const PACKS = () => [
    { id: 'labakie', n: '10 labākie ar bildēm', m: 'azis', q: data().best },
    { id: 'mikslis', n: 'Mikslis: 20', m: 'duelants', mix: 20 },
    { id: 'mikslis70', n: 'Mikslis: 70', m: 'faraons', mix: 70, per: 10 },
    { id: 'visi', n: `Visi ${total()} jautājumi`, m: 'profesors', mix: total() },
    ...data().packs,
  ];
  const themeOf = (id) => data().packs.find((p) => p.id === id);
  const pack = () => PACKS().find((p) => p.id === H.pack) || PACKS()[0];

  // Vispirms ņem jautājumus, kas šajā datorā vēl nav spēlēti, lai otrajā spēlē tie neatkārtojas
  const qkey = (q) => { let h = 7; for (const c of q.q) h = (h * 31 + c.charCodeAt(0)) | 0; return h.toString(36); };
  const seen = () => { try { return JSON.parse(localStorage.getItem('kze.bija')) || []; } catch { return []; } };
  function unseen(x) { const s = new Set(seen()); return shuffle(x.q).sort((a, b) => s.has(qkey(a)) - s.has(qkey(b))).map((q) => ({ ...q, t: x.id })); }
  // „Mikslis: 70” ir 7 raundi: katram sava tēma un 10 jautājumi
  const rounds = (per) => data().packs.flatMap((x) => shuffle(unseen(x).slice(0, per)));
  const roundNow = () => (H.per && H.qs[H.qi] ? { i: Math.floor(H.qi / H.per) + 1, n: Math.ceil(H.qs.length / H.per), k: (H.qi % H.per) + 1, th: themeOf(H.qs[H.qi].t) } : null);
  const roundEnds = () => !!H.per && (H.qi + 1) % H.per === 0;
  // Mikslis iet pa apļiem: katrā aplī pa jautājumam no katras tēmas, tāpēc arī agrāk pabeigta spēle ir raiba
  function mix(n) {
    const left = data().packs.map((x) => unseen(x).reverse()), out = [];
    while (out.length < n && left.some((x) => x.length)) {
      const round = shuffle(left.filter((x) => x.length));
      if (round.length > 1 && round[0][0].t === out[out.length - 1]?.t) round.push(round.shift());
      for (const x of round) out.push(x.pop());
    }
    return out.slice(0, n);
  }
  const EVERY = 40;                                                           // garajā spēlē pauze pēc katriem 40 jautājumiem
  const pauses = (n) => Math.max(0, Math.ceil(n / EVERY) - 1);
  const breakDue = () => H.qi >= 0 && (H.qi + 1) % EVERY === 0 && H.qi + 1 < H.qs.length;
  function about() {                                                          // cik jautājumu un cik ilgi, aptuveni
    const p = pack(), n = p.mix || p.q.length, m = (n * (20 + H.time * 0.7)) / 60, r = m < 10 ? Math.round(m) : Math.round(m / 5) * 5, h = Math.floor(r / 60);
    return `${p.per ? `${n / p.per} raundi pa ${p.per} jautājumiem` : `${n} jautājumi`}, ${pauses(n) ? `${pauses(n)} ${vsk(pauses(n), 'pauze', 'pauzes')}, ` : ''}apmēram ${h ? `${h} h${r % 60 ? ` ${r % 60} min` : ''}` : `${r} min`}`;
  }
  function questions() {
    const p = pack();
    const list = p.per ? rounds(p.per) : p.mix ? mix(p.mix) : p.q.map((q) => ({ ...q, t: q.t || p.id }));
    return list.map((q) => {
      if (q.k) return q;
      const order = shuffle([0, 1, 2, 3]);
      return { ...q, a: order.map((i) => q.a[i]), ok: order.indexOf(q.ok), j: order.indexOf(q.j) };
    });
  }

  // ---------- saziņa ----------
  const list = () => [...H.pl.values()];
  const ranked = () => list().sort((a, b) => b.s - a.s || a.ms - b.ms || a.t - b.t);
  function snap() {
    const m = { t: 'st', h: H.id, s: (H.seq = Math.max(H.seq + 1, Date.now())), ph: H.ph, ids: list().filter((p) => !p.man).map((p) => p.id) };
    const q = H.qs[H.qi];
    if (H.ph === 'lobby') m.pl = list().map((p) => [p.id, p.n, p.a]);
    if (H.ph !== 'lobby' && q) Object.assign(m, { qi: H.qi, n: H.qs.length });
    const rd = q && roundNow(); if (rd && H.ph !== 'lobby') m.rd = [rd.i, rd.n, rd.k, H.per, rd.th.n, rd.th.m];
    if (H.ph === 'get') Object.assign(m, { q: q.q, th: themeOf(q.t)?.n, left: Math.max(0, H.until - Date.now()) });
    if (H.ph === 'q') Object.assign(m, { q: q.q, a: q.a, im: q.i || 0, m: themeOf(q.t)?.m, dur: H.dur, left: Math.max(0, H.until - Date.now()), got: [...H.ans.keys()], u: H.run });
    if (H.ph === 'rev' || H.ph === 'top') Object.assign(m, { okt: q.a[q.ok], oki: q.ok, f: q.f });
    if (['rev', 'top', 'pause', 'round', 'end'].includes(H.ph)) {
      m.np = H.pl.size; m.r = {};
      ranked().forEach((p, i) => { if (!p.man && !(p.j === H.qi && ['rev', 'top'].includes(H.ph) && !H.ans.has(p.id))) m.r[p.id] = [p.last.ok, p.last.g, p.s, i + 1, p.st, p.right, p.last.j ? 1 : 0]; });
    }
    if (H.ph === 'end') { m.n = H.qs.length; m.aw = H.aw?.map((x) => [x.id, x.t]) || []; }
    return m;
  }
  function push(now) {
    clearTimeout(sendT);
    const wait = now ? 0 : Math.max(0, 140 - (Date.now() - lastSend));
    sendT = setTimeout(() => { if (!H || !room) return; lastSend = Date.now(); room.send(snap()); }, wait);
  }
  function save() { try { localStorage.setItem(SAVE, JSON.stringify({ ...H, pl: list().map((p) => ({ ...p, z: asleep(p) ? 1 : 0 })), ans: [...H.ans], at: Date.now() })); } catch {} }

  function receive(m) {
    if (!H || typeof m.p !== 'string' || m.p.length > 12) return;
    let p = H.pl.get(m.p);
    if (p && m.t !== 'zz') { p.seen = Date.now(); if (p.z) { p.z = 0; m.w = 1; } }
    if (m.t === 'hi') {
      if (H.ban.includes(m.p)) return void room.send({ t: 'kick', p: m.p });
      const isNew = !p;
      if (isNew) {
        const twin = m.v && !m.x ? lookalike(m.n) : null;
        if (twin) return void room.send({ t: 'who', p: m.p, o: twin.id, n: twin.n, a: twin.a, s: twin.s, b: twin.man ? 1 : 0, g: H.ph === 'lobby' ? 0 : 1 });
        if (H.pl.size >= 120) return;
        p = { id: m.p, n: '', a: '', s: 0, ms: 0, st: 0, best: 0, right: 0, last: { ok: -1, g: 0 }, t: Date.now(), seen: Date.now(), j: ['q', 'rev', 'top'].includes(H.ph) ? H.qi : -1 };
        H.pl.set(p.id, p);
      }
      const back = !!p.man; if (back) p.man = 0;                              // līdz šim bez telefona, tagad ar telefonu
      const a = TEL.includes(m.a) ? m.a : TEL[0], n = uniq(m.n, p.id);
      if (isNew || back || (H.ph === 'lobby' && (p.n !== n || p.a !== a))) { p.n = n; p.a = a; if (isNew) Snd.pop(); drawPlayers(isNew ? p.id : null); save(); m.w = 1; }
      if (m.w) push();
      return presence();
    }
    if (!p) return;
    if (m.t === 'zz') { p.z = Date.now(); return presence(); }
    if (m.t === 'ans' && H.ph === 'q' && m.q === H.qi && (!m.u || m.u === H.run) && [0, 1, 2, 3].includes(m.c) && !H.ans.has(p.id)) {
      const gone = Date.now() - (H.until - H.dur * 1000);
      if (gone > H.dur * 1000 + 1600) return;
      const ms = Math.min(H.dur * 1000, Math.max(Number(m.ms) || 0, gone - 3000, 0));
      H.ans.set(p.id, { c: m.c, ms });
      Snd.blip(H.ans.size); drawAnswered(p); push();
    }
    if (m.t === 'ball' && ['lobby', 'pause', 'end'].includes(H.ph)) snowball(p);
    if (m.t === 'bye' && H.ph === 'lobby') { H.pl.delete(p.id); drawPlayers(); push(); save(); }
    presence();
  }

  // ---------- kurš telefons ir nomodā ----------
  const asleep = (p) => !p.man && (!!p.z || (Date.now() - (p.seen || 0) > 28000 && Date.now() - bootAt > 10000));      // pēc datora pārlādes telefoniem ir 10 s atsaukties
  function presence() {
    if (!H) return;
    const key = list().filter(asleep).map((p) => p.id).join();
    if (key !== sleepy) { sleepy = key; H.ph === 'pause' ? drawPlayers() : drawSleep(); }
    allIn();
  }
  function allIn() {                                                          // jautājums beidzas, kad atbildējuši visi, kuru telefoni ir nomodā
    if (!H || H.ph !== 'q' || H.held) return;
    const full = H.ans.size > 0 && !list().some((p) => !p.man && !H.ans.has(p.id) && !asleep(p));
    if (full && !closeT) closeT = setTimeout(() => { closeT = 0; reveal(); }, 900);
    if (!full && closeT) { clearTimeout(closeT); closeT = 0; }
  }
  // Jauns telefons ar vārdu, kas jau ir spēlē, bet guļ vai spēlē bez telefona: pajautā, vai tas ir tas pats cilvēks
  function lookalike(n) {
    n = clean(n).toLowerCase();
    return list().filter((p) => (p.man || asleep(p)) && [p.n, p.n.replace(/ \d+$/, '')].some((x) => x.toLowerCase() === n)).sort((a, b) => b.s - a.s)[0];
  }
  const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  function uniq(n, id) {
    n = clean(n) || 'Viesis';
    const used = new Set(list().filter((p) => p.id !== id).map((p) => p.n.toLowerCase()));
    if (!used.has(n.toLowerCase())) return n;
    for (let i = 2; ; i++) { const x = `${n.slice(0, 11)} ${i}`; if (!used.has(x.toLowerCase())) return x; }
  }

  // ---------- spēles gaita ----------
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
  const calm = () => { timers.forEach(clearTimeout); timers = []; clearTimeout(closeT); closeT = 0; cancelAnimationFrame(raf); };
  function go(ph) { calm(); if (H.ph !== ph) document.querySelectorAll('.ball,.splat').forEach((x) => { x.remove(); balls = 0; }); H.ph = ph; draw(); push(true); save(); }
  function start() {
    Snd.init();
    H.qs = questions(); H.per = pack().per || 0; H.qi = -1; H.aw = []; H.run = KZE.rnd(5);
    for (const p of H.pl.values()) Object.assign(p, { s: 0, ms: 0, st: 0, best: 0, right: 0, jk: 0, r0: 0, last: { ok: -1, g: 0 } });
    keepAwake(); next();
  }
  function next() {
    if (H.qi + 1 >= H.qs.length) return finish();
    if (H.ph === 'top' && breakDue()) return rest();
    H.qi++; begin();
  }
  // Raunda sākumā vispirms pasaka, par ko tas būs
  function begin() {
    if (!H.per || H.qi % H.per) return ask();
    for (const p of H.pl.values()) p.r0 = p.s;
    Snd.stop(); go('round'); Snd.tada(); autoGo(8000);
  }
  function autoGo(ms) { const f = { rev: board, top: next, round: ask }[H.ph]; if (H.auto && f) later(() => { if (H.auto) f(); }, ms); }
  function rest() { H.restAt = Date.now(); Snd.stop(); go('pause'); Snd.tada(); }        // turpina tikai vadītājs, arī ar autopilotu
  function ask() {
    unhold();
    H.ans = new Map(); H.manOk = [];
    for (const p of H.pl.values()) p.last = { ok: -1, g: 0 };
    const read = Math.min(7000, 3200 + H.qs[H.qi].q.length * 38);
    H.until = Date.now() + read;
    Snd.stop(); go('get'); Snd.whoosh();
    later(openQ, read); if (!room?.up) netChange();
  }
  function openQ() {
    H.dur = H.time; H.until = Date.now() + H.dur * 1000;
    go('q'); Snd.go(); later(Snd.think, 500);
    later(() => { if (Date.now() - H.until > 4000) { bootAt = Date.now(); ask(); } else reveal(); }, H.dur * 1000 + 700);      // ja dators bija aizmidzis, jautājumu uzdod vēlreiz
    clock();
  }
  function reveal() {
    if (H.ph !== 'q') return;
    const q = H.qs[H.qi];
    Snd.stop(); Snd.gong(); later(Snd.tada, 650);
    for (const p of H.pl.values()) {
      if (p.man) { p.last = { ok: 0, g: 0 }; continue; }
      const a = H.ans.get(p.id), joke = a && a.c === q.j; if (joke) p.jk = (p.jk || 0) + 1;
      if (a && a.c === q.ok) {
        p.st++; p.best = Math.max(p.best, p.st); p.right++; p.ms += a.ms;
        const g = Math.round((500 + 500 * (1 - a.ms / (H.dur * 1000))) / 10) * 10 + Math.min(300, (p.st - 1) * 100);
        p.s += g; p.last = { ok: 1, g };
      } else { p.st = 0; p.ms += H.dur * 1000; p.last = { ok: a ? 0 : -1, g: 0, j: joke ? 1 : 0 }; }
    }
    try { localStorage.setItem('kze.bija', JSON.stringify([...seen().filter((k) => k !== qkey(q)), qkey(q)].slice(-130))); } catch {}
    go('rev'); autoGo(11000);
  }
  // Dators palicis bez interneta: neviens nevar atbildēt, tāpēc spēle pagaida un to pašu jautājumu uzdod vēlreiz
  function netChange() {
    drawNet();
    if (!H || !room) return;
    if (room.up) { clearTimeout(holdT); holdT = 0; if (H.held) { bootAt = Date.now(); ask(); } else push(true); return; }
    if (!holdT) holdT = setTimeout(() => { holdT = 0; if (H && room && !room.up && ['get', 'q'].includes(H.ph) && list().some((p) => !p.man)) hold(); }, 1500);
  }
  function hold() {
    H.held = true; calm(); Snd.stop(); $('.hold')?.remove();
    document.body.append(el('<div class="hold card" role="alert"><h2>Internets pazudis</h2><p>Spēle gaida, un neviens neko nezaudē. Kad internets atgriezīsies, šis jautājums sāksies no jauna.</p></div>'));
  }
  function unhold() { H.held = false; $('.hold')?.remove(); }
  const GAIN = 700;
  function manual(id) {
    const p = H.pl.get(id); if (!p || H.ph !== 'rev') return;
    const on = p.last.ok !== 1;
    p.s += on ? GAIN : -GAIN; p.right += on ? 1 : -1; p.last = { ok: on ? 1 : 0, g: on ? GAIN : 0, by: 1 };
    if (on) Snd.pop();
    drawManual(); save(); push();
  }
  function board() {
    if (H.ph !== 'rev') return;
    if (H.qi + 1 >= H.qs.length) return finish();
    go('top'); autoGo(6500);
  }
  function finish() {
    const all = ranked(), aw = [];
    const fast = all.filter((p) => !p.man && p.right >= 3).sort((a, b) => a.ms - b.ms)[0];
    const row = all.filter((p) => p.best >= 3).sort((a, b) => b.best - a.best)[0];
    if (fast) aw.push({ id: fast.id, t: 'Zibens pirksts', d: 'Ātrākais no visiem' });
    if (row) aw.push({ id: row.id, t: 'Nepielūdzamais', d: `${row.best} pareizas pēc kārtas` });
    const joker = all.filter((p) => p.jk >= 2).sort((a, b) => b.jk - a.jk)[0];
    if (joker) aw.push({ id: joker.id, t: 'Jokupēteris', d: `${joker.jk} ${vsk(joker.jk, 'reizi', 'reizes')} noticēja jokam` });
    if (all.length >= 4) aw.push({ id: all.at(-1).id, t: 'Mierinājuma kebabs', d: 'Galvenais ir piedalīties' });
    H.aw = aw;
    Snd.stop(); go('end'); Snd.drums(3.9); if (all[2]) later(Snd.kase, 1300); if (all[1]) later(Snd.kase, 2600); later(() => { Snd.fanfare(); confetti(); }, 4100); later(Snd.kase, 4900); later(Snd.lobby, 9000);
  }
  function advance() {
    Snd.init(); if (H.held) unhold();
    if (H.ph === 'lobby') return H.pl.size ? start() : nudge();
    if (H.ph === 'get') return openQ();
    if (H.ph === 'q') return reveal();
    if (H.ph === 'rev') return board();
    if (H.ph === 'top') return next();
    if (H.ph === 'pause') { H.qi++; return begin(); }
    if (H.ph === 'round') return ask();
    if (H.ph === 'end') return again();
  }
  function again() { H.qs = []; H.qi = -1; H.ans = new Map(); go('lobby'); Snd.stop(); Snd.lobby(); }
  function nudge() { const b = $('.joinbox'); b?.classList.remove('nudge'); void b?.offsetWidth; b?.classList.add('nudge'); }

  // ---------- zīmēšana ----------
  const url = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const nice = () => url().replace(/^https?:\/\//, '').replace(/\/$/, '');
  const link = () => `${url()}${location.search}#${H.code}`;
  function qr(size) {
    const q = window.qrcode(0, 'M'); q.addData(link()); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" ${size ? `style="width:${size}"` : ''} role="img" aria-label="QR kods spēles saitei" shape-rendering="crispEdges"><path fill="#fff" d="M-2-2h${n + 4}v${n + 4}h-${n + 4}z"/><path fill="#2a1b35" d="${d}"/></svg>`;
  }
  const bar = (label) => `<footer class="bar">
    <span class="tag">Kods <b>${H.code}</b></span>
    <button class="ico" data-do="mute" aria-label="Skaņa" title="Skaņa (M)">${H.mute ? SYM.mute : SYM.sound}</button>
    <button class="ico" data-do="full" aria-label="Pilnekrāns" title="Pilnekrāns (F)">${SYM.full}</button>
    <button class="ico ${H.auto ? 'on' : ''}" data-do="auto" aria-pressed="${!!H.auto}" title="Pati iet uz priekšu">Autopilots</button>
    <button class="ico quiet" data-do="quit">Beigt</button>
    <span class="net"></span><button class="btn next" data-do="next">${label} ${SYM.next}</button></footer>`;

  function draw() {
    document.body.dataset.ph = H.ph;
    ({ lobby: drawLobby, round: drawRound, get: drawGet, q: drawQ, rev: drawRev, top: drawTop, pause: drawPause, end: drawEnd })[H.ph]();
    drawNet(); drawSleep();
  }
  function drawNet() {
    const n = $('.net'); if (!n || !room) return;
    n.className = 'net ' + (room.up ? 'ok' : 'bad');
    n.textContent = room.up ? 'Telefoni var pieslēgties' : 'Savienojos ar internetu…';
  }

  function drawLobby() {
    app.innerHTML = `<section class="lobby"><canvas class="snow"></canvas>
      <div class="brand"><img class="logo" src="img/logo.svg" alt="Kebabs zem egles"><img class="hero" src="img/varonis.svg" alt=""></div>
      <div class="joinbox card"><h2>Noskenē un spēlē</h2>${qr()}
        <p>vai telefonā atver<br><b class="url">${esc(nice())}</b><br>un ievadi kodu</p><div class="code" aria-label="Spēles kods">${H.code}</div>
        <button class="btn small light" data-do="copy">Kopēt saiti</button></div>
      <div class="prizes"><h2>Balvas<small>izmaksā Ziemassvētku vecītis</small></h2>${BALVAS.map((b, i) => `<p class="z${i + 1}"><i>${i + 1}.</i>${eur(b)}</p>`).join('')}</div>
      <div class="setup card"><h2>Ko spēlējam?</h2><div class="packs" role="radiogroup" aria-label="Jautājumu tēma">${PACKS().map((p) => `<button role="radio" aria-checked="${p.id === H.pack}" data-pack="${p.id}">${ava(p.m)}<span>${esc(p.n)}</span></button>`).join('')}</div>
        <div class="times" role="radiogroup" aria-label="Laiks atbildei"><span>Laiks atbildei</span>${[15, 20, 30, 45].map((t) => `<button role="radio" aria-checked="${t === H.time}" data-time="${t}">${t} s</button>`).join('')}<span class="about">${about()}</span></div></div>
      <div class="who card"><h2><span class="count"></span></h2><ul class="players"></ul>
        <form class="man"><input id="manname" maxlength="14" placeholder="Bez telefona? Raksti vārdu" aria-label="Spēlētājs bez telefona" autocomplete="off"><button class="btn small light">Pievienot</button></form></div>
      ${bar('Sākt spēli')}</section>`;
    drawPlayers(); snow($('.snow'));
    $('.man').onsubmit = (e) => {
      e.preventDefault(); const i = $('#manname'), n = clean(i.value); if (!n) return i.focus();
      const id = 'm' + KZE.rnd(5);
      H.pl.set(id, { id, man: 1, n: uniq(n, id), a: shuffle(TEL).sort((x, y) => list().some((p) => p.a === x) - list().some((p) => p.a === y))[0], s: 0, ms: 9e6, st: 0, best: 0, right: 0, last: { ok: 0, g: 0 }, t: Date.now() });
      i.value = ''; Snd.init(); Snd.pop(); drawPlayers(id); save(); push();
    };
  }
  function drawPlayers(fresh) {
    const ul = $('.players'); if (!ul) return;
    const rest = H.ph === 'pause', all = rest ? ranked().sort((a, b) => asleep(b) - asleep(a)) : list(); ul.classList.toggle('many', all.length > 10);
    if (!rest) $('.count').textContent = all.length ? `Spēlē ${all.length} ${vsk(all.length, 'dalībnieks', 'dalībnieki')}` : 'Gaidām spēlētājus…';
    ul.innerHTML = all.map((p, i) => `<li data-id="${p.id}" class="${p.id === fresh ? 'fresh' : ''}">${ava(p.a, list().indexOf(p))}<b>${esc(p.n)}</b>${rest ? `<span class="pts">${num(p.s)}</span>` : `<button data-kick="${p.id}" aria-label="Noņemt ${esc(p.n)}">×</button>`}</li>`).join('');
    drawSleep();
    if (fresh) ul.scrollTop = ul.scrollHeight;                              // jaunākais vārds vienmēr redzams
    $('.next')?.classList.toggle('ready', all.length > 0);
  }

  // Raunda pieteikums: numurs, tēma, cik jautājumu un ceļš cauri visiem raundiem
  function drawRound() {
    const r = roundNow(), t = [...Array(r.n)].map((_, i) => themeOf(H.qs[i * H.per].t));
    app.innerHTML = `<section class="round"><canvas class="snow"></canvas><div class="rin"><p class="rnr">${r.i}. raunds no ${r.n}</p>
      <div class="rth"><div class="rays"></div>${ava(r.th.m)}</div><h1>${esc(r.th.n)}</h1><p class="rsub">${esc(r.th.s || '')}</p><p class="rq">${Math.min(H.per, H.qs.length - H.qi)} jautājumi</p><p class="nap"></p>
      <ol class="path">${t.map((x, i) => `<li class="${i + 1 < r.i ? 'was' : i + 1 === r.i ? 'now' : ''}">${ava(x.m)}<span>${esc(x.n)}</span></li>`).join('')}</ol></div>${bar('Sākt raundu')}</section>`;
    snow($('.snow'));
  }
  const count = () => { const r = roundNow(); return r ? `${r.i}. raunds, ${r.k} no ${H.per}` : `${H.qi + 1} no ${H.qs.length}`; };
  const head = (q) => `<header class="qhead"><span class="tag">${count()}</span><h1>${esc(q.q)}</h1><span class="tag th">${esc(themeOf(q.t)?.n || '')}</span></header>`;
  function drawGet() {
    const q = H.qs[H.qi], th = themeOf(q.t);
    app.innerHTML = `<section class="get"><div class="intro">${ava(th?.m || 'azis')}<p class="tag">${roundNow() ? `${roundNow().i}. raunds, ${roundNow().k}. jautājums no ${H.per}` : `${H.qi + 1}. jautājums no ${H.qs.length}`}</p><h1>${esc(q.q)}</h1><p class="theme">${esc(th?.n || '')}</p>
      <div class="load" style="--d:${H.until - Date.now()}ms"><i></i></div></div>${bar('Uzreiz pie atbildēm')}</section>`;
    if (q.i) new Image().src = `img/${q.i}.webp`;
  }
  const pic = (q) => q.i ? `<div class="pic"><img src="img/${q.i}.webp" alt="Bilde jautājumam"></div>` : `<div class="pic"><div class="mascot"><span>?</span>${ava(themeOf(q.t)?.m || 'azis')}<span>?</span></div></div>`;
  function drawQ() {
    const q = H.qs[H.qi];
    app.innerHTML = `<section class="game"><div class="garland"></div>${head(q)}
      <div class="mid">${pic(q)}<aside class="side"><div class="bauble"><b class="sec">${H.dur}</b></div><p class="done"></p><div class="faces"></div><p class="nap"></p></aside></div>
      <div class="answers">${q.a.map((a, i) => `<div class="ans a${i}">${SYM.a[i]}<span>${esc(a)}</span><em></em></div>`).join('')}</div>${bar('Parādīt atbildi')}</section>`;
    garland(); [...H.ans.keys()].forEach((id) => { const p = H.pl.get(id); if (p) drawAnswered(p, 1); }); countDone();
  }
  const countDone = () => { const d = $('.done'); if (d) { const n = list().filter((p) => !p.man && (H.ans.has(p.id) || !asleep(p))).length; d.innerHTML = n ? `<b>${H.ans.size}</b> no ${n} ${n === 1 ? 'atbildēja' : 'atbildējuši'}` : 'Atbildam skaļi!'; } };
  function drawAnswered(p, quiet) {
    countDone(); const f = $('.faces'); if (!f || f.childElementCount > 23) return;
    const e = el(`<span title="${esc(p.n)}">${ava(p.a, list().indexOf(p))}</span>`); if (quiet) e.style.animation = 'none'; f.append(e);
  }
  function garland() {
    const g = $('.garland'); if (!g) return;
    const w = g.clientWidth || 1200, h = g.clientHeight || 70, n = H.dur, kk = Math.min(1.15, w / n / 30, h / 74), sag = Math.max(3, Math.round(w / 260)), pts = [];
    const at = (x) => { const k = (x / w) * sag; return 7 + Math.max(4, h - 13 - 40 * kk) * (1 - (2 * (k - Math.floor(k)) - 1) ** 2); };
    let d = ''; for (let x = -10; x <= w + 10; x += 12) d += `${d ? 'L' : 'M'}${x} ${at(Math.min(w - 0.1, Math.max(0, x))).toFixed(1)}`;
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) * w) / n; pts.push([x, at(x)]); }
    
    g.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="#2a1b35" stroke-width="8"/><path d="${d}" fill="none" stroke="#2f7d56" stroke-width="4"/>${pts.map(([x, y], i) => `<g class="bulb b${i % 4}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${kk.toFixed(2)})"><circle cy="19" r="21" class="gl"/><path d="M0-3C14 6 11 30 0 36C-11 30-14 6 0-3Z" stroke="#2a1b35" stroke-width="4.5"/></g>`).join('')}</svg>`;
  }
  function clock() {
    let last = -1;
    const tick = () => {
      if (!H || H.ph !== 'q') return;
      const left = Math.max(0, H.until - Date.now()), s = Math.ceil(left / 1000);
      if (s !== last) {
        last = s; const b = $('.sec'); if (b) b.textContent = s;
        document.querySelectorAll('.bulb').forEach((x, i) => { x.classList.toggle('off', i >= s); x.classList.toggle('hot', s <= 5 && i < s); });
        $('.bauble')?.classList.toggle('hot', s <= 5);
        if (s <= 5 && s > 0) Snd.tick(s);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    tickT = setInterval(() => { if (!H || H.ph !== 'q') return clearInterval(tickT); if (document.hidden) { const s = Math.ceil(Math.max(0, H.until - Date.now()) / 1000); const b = $('.sec'); if (b) b.textContent = s; } }, 500);
  }
  function drawRev() {
    if (!$('.game .answers')) { drawQ(); $('.garland')?.replaceChildren(); }
    const q = H.qs[H.qi], by = [[], [], [], []];
    for (const [id, a] of H.ans) { const p = H.pl.get(id); if (p) by[a.c].push(p); }
    $('.game').classList.add('shown');
    document.querySelectorAll('.bulb').forEach((x) => x.classList.remove('off', 'hot'));
    document.querySelectorAll('.ans').forEach((x, i) => {
      x.classList.add(i === q.ok ? 'yes' : 'no');
      $('em', x).innerHTML = by[i].slice(0, 7).map((p) => ava(p.a, list().indexOf(p))).join('') + (by[i].length ? `<b>${by[i].length}</b>` : '');
    });
    $('.side').innerHTML = `<div class="fact card"><h2>Vai zināji?</h2><p>${esc(q.f)}</p></div><div class="mans"></div>`;
    $('.next').innerHTML = `${H.qi + 1 >= H.qs.length ? 'Uz pjedestālu' : 'Punktu tabula'} ${SYM.next}`;
    drawManual();
  }
  function drawManual() {
    const m = $('.mans'); if (!m) return;
    const men = list().filter((p) => p.man || p.last.by || (asleep(p) && !H.ans.has(p.id))).slice(0, 12);      // arī tie, kuru telefons izlādējies
    m.innerHTML = men.length ? `<p>Kurš bez telefona uzminēja?</p>${men.map((p) => `<button data-man="${p.id}" aria-pressed="${p.last.ok === 1}">${ava(p.a)}${esc(p.n)}${p.last.ok === 1 ? ' ✓' : ''}</button>`).join('')}` : '';
  }
  function drawTop() {
    const last = H.qi + 2 === H.qs.length, r = roundNow(), over = roundEnds(), top = over ? ranked().sort((a, b) => (b.s - (b.r0 || 0)) - (a.s - (a.r0 || 0)))[0] : null, got = top ? top.s - (top.r0 || 0) : 0;
    const now = ranked(), before = [...now].sort((a, b) => (b.s - b.last.g) - (a.s - a.last.g) || a.t - b.t), show = now.slice(0, 7), max = Math.max(1, now[0]?.s || 1);
    app.innerHTML = `<section class="board"><header><h1>${last ? 'Pirms pēdējā jautājuma' : over ? `Pēc ${r.i}. raunda` : 'Kurš ir priekšā?'}</h1>${got > 0 ? `<p class="rbest">Raunda uzvara: ${ava(top.a, list().indexOf(top))}<span><b>${esc(top.n)}</b>, ${num(got)} punkti</span></p>` : ''}</header><ol>${show.map((p, i) => `<li data-id="${p.id}" style="--from:${Math.max(-7, Math.min(7, before.indexOf(p) - i))};--w:${(p.s / max * 100).toFixed(1)}%;--w0:${((p.s - p.last.g) / max * 100).toFixed(1)}%">
      <i>${i + 1}</i>${ava(p.a, list().indexOf(p))}<span class="line"><b>${esc(p.n)}${p.st >= 3 ? `<span class="hot">${p.st} pēc kārtas</span>` : ''}${last && i < 3 ? `<span class="hot eur">${eur(BALVAS[i])}</span>` : ''}</b><u></u></span><strong data-to="${p.s}" data-from="${p.s - p.last.g}">${num(p.s - p.last.g)}</strong></li>`).join('')}</ol>
      ${now.length > 7 ? `<p class="rest">un vēl ${now.length - 7} ${vsk(now.length - 7, 'spēlētājs', 'spēlētāji')} elpo pakausī</p>` : ''}${bar(breakDue() ? 'Uz pauzi' : over ? `Uz ${r.i + 1}. raundu` : 'Nākamais jautājums')}</section>`;
    const t0 = performance.now() + 500, cells = [...document.querySelectorAll('.board strong')];
    const run = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 900)); cells.forEach((c) => (c.textContent = num(+c.dataset.from + (c.dataset.to - c.dataset.from) * k))); if (k < 1 && H?.ph === 'top') raf = requestAnimationFrame(run); };
    raf = requestAnimationFrame(run);
  }
  // Pauze: kurš ir priekšā, cik palicis un kuri telefoni guļ
  const REST = [['Kebabu pauze!', 'Uzpildi šķīvi un glāzi. Punkti nekur nepazudīs.'], ['Piparkūku pauze!', 'Izstaipi kājas un uzlādē telefonu.'], ['Pēdējā pauze!', 'Pēc tās viss izšķirsies.']];
  function drawPause() {
    const done = H.qi + 1, n = H.qs.length, k = done / EVERY - 1, lastOne = n - done <= EVERY && pauses(n) > 1, [t, d] = lastOne ? REST[2] : REST[k % 2], all = ranked();
    app.innerHTML = `<section class="pause"><canvas class="snow"></canvas>
      <div class="rest-l"><h1>${t}</h1><p>${d}</p><div class="art"><img class="hero" src="img/varonis.svg" alt=""></div>
        <div class="prog" style="--k:${(done / n * 100).toFixed(2)}%"><i></i>${[...Array(H.per ? Math.ceil(n / H.per) - 1 : pauses(n))].map((_, i) => `<u style="left:${((i + 1) * (H.per || EVERY) / n * 100).toFixed(2)}%"></u>`).join('')}</div><p class="left">${H.per ? `Nospēlēti ${done / H.per} raundi no ${n / H.per}. Pēc pauzes: ${esc(themeOf(H.qs[done].t)?.n || '')}` : `Nospēlēti ${done} no ${n}, vēl ${n - done}`}</p></div>
      <div class="rest-r card"><h2>Ja spēle beigtos tagad</h2><ol>${all.slice(0, 3).map((p, i) => `<li class="z${i + 1}"><i>${i + 1}.</i>${ava(p.a, list().indexOf(p))}<span><b>${esc(p.n)}</b><small>${num(p.s)} punkti</small></span><strong>${eur(BALVAS[i])}</strong></li>`).join('')}</ol>
        <p class="long">Pauze ilgst <b class="mmss">0:00</b></p></div>
      <div class="who card"><h2><span class="count"></span></h2><ul class="players"></ul></div>
      ${bar('Turpināt spēli')}</section>`;
    drawPlayers(); clockPause(); snow($('.snow'));
  }
  function clockPause() { const e = $('.mmss'); if (!e) return; const s = Math.max(0, Math.floor((Date.now() - H.restAt) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); e.textContent = h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; }
  // Guļošos telefonus parāda visur, kur redzami vārdi
  function drawSleep() {
    const z = list().filter(asleep), phones = list().filter((p) => !p.man).length;
    document.querySelectorAll('.players li, .board li').forEach((li) => { const p = H.pl.get(li.dataset.id); li.classList.toggle('zz', !!p && asleep(p)); });
    if (H.ph === 'q') countDone();
    const line = $('.nap'); if (line) line.textContent = z.length ? `${z.length === 1 ? 'Telefons guļ' : 'Telefoni guļ'}: ${z.slice(0, 3).map((p) => p.n).join(', ')}${z.length > 3 ? ` un vēl ${z.length - 3}` : ''}` : '';
    if (H.ph === 'pause') $('.count').textContent = !phones ? `Spēlē ${list().length}` : z.length ? `Guļ ${z.length} ${vsk(z.length, 'telefons', 'telefoni')}. Pirms turpināt, atver ${z.length === 1 ? 'to' : 'tos'}!` : 'Visi telefoni ir nomodā!';
    if (H.ph === 'rev') drawManual();
  }
  function drawEnd() {
    const all = ranked(), step = (p, i) => p ? `<div class="step s${i}"><div class="hero">${ava(p.a, list().indexOf(p))}<b>${esc(p.n)}</b><small>${num(p.s)} punkti</small></div><div class="block"><i>${i}</i><p class="prize" data-eur="${BALVAS[i - 1]}">${eur(BALVAS[i - 1])}</p></div></div>` : `<div class="step s${i}"></div>`;
    app.innerHTML = `<section class="end"><canvas class="conf"></canvas><h1>Uzvarētāju pjedestāls</h1>
      <div class="podium">${step(all[1], 2)}${step(all[0], 1)}${step(all[2], 3)}</div>
      <div class="awards">${H.aw.map((x) => { const p = H.pl.get(x.id); return p ? `<div class="card">${ava(p.a, list().indexOf(p))}<p><b>${x.t}</b><span>${esc(p.n)}</span><small>${x.d}</small></p></div>` : ''; }).join('')}</div>
      ${all.length > 3 ? `<ol class="others${all.length > 13 ? ' many' : ''}" start="4">${all.slice(3, 30).map((p, i) => `<li><i>${i + 4}.</i>${ava(p.a, list().indexOf(p))}<b>${esc(p.n)}</b><span>${num(p.s)}</span></li>`).join('')}</ol>` : ''}
      ${bar('Spēlēt vēlreiz')}</section>`;
    if (still()) return;
    const t0 = performance.now(), sums = [...document.querySelectorAll('.prize')].map((e) => ({ e, to: +e.dataset.eur, at: +getComputedStyle(e.parentElement).animationDelay.replace('s', '') * 1000 + 350 }));
    const roll = (t) => { let go = 0; for (const x of sums) { const k = Math.min(1, Math.max(0, (t - t0 - x.at) / 1100)); x.e.textContent = eur(Math.round((x.to * (1 - (1 - k) ** 3)) / 1000) * 1000); if (k < 1) go = 1; } if (go && H?.ph === 'end') requestAnimationFrame(roll); };
    requestAnimationFrame(roll);
  }

  // ---------- svētku efekti ----------
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function snow(c) {
    if (!c || still()) return;
    const x = c.getContext('2d'), fl = [...Array(70)].map(() => ({ x: Math.random(), y: Math.random(), r: 1.4 + Math.random() * 4, v: 0.02 + Math.random() * 0.05, w: Math.random() * 6 }));
    let t = performance.now();
    const f = (n) => {
      if (!c.isConnected) return;
      const dt = Math.min(0.05, (n - t) / 1000); t = n;
      if (c.width !== c.clientWidth || c.height !== c.clientHeight) { c.width = c.clientWidth; c.height = c.clientHeight; }
      x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(255,250,240,.8)';
      for (const s of fl) { s.y += s.v * dt; s.w += dt; if (s.y > 1.02) { s.y = -0.02; s.x = Math.random(); } x.beginPath(); x.arc((s.x + Math.sin(s.w) * 0.008) * c.width, s.y * c.height, s.r, 0, 7); x.fill(); }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  function note(x, b, T) {
    const s = b.s; x.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(T * 2.2 + b.w * 4)));
    x.fillStyle = '#a8e0b4'; x.strokeStyle = '#2a1b35'; x.lineWidth = Math.max(1.5, s * 0.1); x.beginPath(); x.rect(-s, -s * 0.52, s * 2, s * 1.04); x.fill(); x.stroke();
    x.fillStyle = '#2f8a5b'; x.beginPath(); x.arc(0, 0, s * 0.34, 0, 7); x.fill(); x.fillStyle = '#fff3dc'; x.font = `900 ${s * 0.56}px Nunito,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('€', 0, s * 0.04);
  }
  function confetti() {
    const c = $('.conf'); if (!c || still()) return;
    const x = c.getContext('2d'); c.width = c.clientWidth; c.height = c.clientHeight;
    const col = ['#ffc83d', '#2f8a5b', '#3b78c2', '#7a4fb0', '#fff3dc', '#e2475a'];
    const bits = [...Array(240)].map((_, i) => ({ x: c.width * (i % 2 ? 0.1 : 0.9), y: c.height * 0.75, vx: (i % 2 ? 1 : -1) * (0.1 + Math.random() * 0.62) * c.width, vy: -(0.6 + Math.random() * 0.85) * c.height, r: Math.random() * 6, s: 6 + Math.random() * 9, c: col[i % 6], w: Math.random() * 9 }));
    for (let i = 0; i < 70; i++) bits.push({ x: Math.random() * c.width, y: -Math.random() * c.height * 1.3, vx: 0, vy: c.height * 0.2, r: Math.random() * 6, s: c.height * (0.02 + Math.random() * 0.012), w: Math.random() * 3 - 1.5, eur: 1 });
    let t = performance.now(), T = 0;
    const f = (n) => {
      if (!c.isConnected || T > 9) return x.clearRect(0, 0, c.width, c.height);
      const dt = Math.min(0.04, (n - t) / 1000); t = n; T += dt; x.clearRect(0, 0, c.width, c.height);
      for (const b of bits) { b.vy += c.height * 0.95 * dt; b.vx *= 1 - 0.9 * dt; b.vy = Math.min(b.vy, c.height * 0.24); b.x += b.vx * dt + Math.sin(T * 3 + b.w) * 0.6; b.y += b.vy * dt; b.r += b.w * dt; x.save(); x.translate(b.x, b.y); x.rotate(b.r); if (b.eur) note(x, b, T); else { x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); } x.restore(); }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  let balls = 0;
  function snowball(p) {
    if (balls > 24 || (p.ball && Date.now() - p.ball < 220)) return;
    p.ball = Date.now(); balls++;
    const from = document.querySelector(`.players [data-id="${p.id}"]`)?.getBoundingClientRect();
    const W = innerWidth, Ht = innerHeight, x0 = from ? from.left + 20 : Math.random() * W, y0 = from ? from.top : Ht;
    const lob = H.ph === 'lobby', x1 = W * (0.05 + Math.random() * (lob && W > 820 ? 0.62 : 0.9)), y1 = Ht * (0.07 + Math.random() * (lob ? 0.42 : 0.62)), k = 0.6 + Math.random() * 0.55;
    const b = el('<div class="ball"></div>'); document.body.append(b);
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - Ht * 0.22;
    const fly = b.animate([...Array(13)].map((_, i) => { const t = i / 12, u = 1 - t; return { transform: `translate(${u * u * x0 + 2 * u * t * mx + t * t * x1}px,${u * u * y0 + 2 * u * t * my + t * t * y1}px) scale(${0.5 + t * k})` }; }), { duration: still() ? 1 : 560, easing: 'linear' });
    fly.onfinish = () => {
      b.remove(); Snd.splat();
      if (!H || !['lobby', 'pause', 'end'].includes(H.ph)) return void balls--;
      const c = [[0, 0, 30], [22, -15, 17], [-21, -14, 18], [25, 13, 15], [-23, 15, 16], [3, 26, 18], [-2, -27, 15]], d = [...Array(7)].map((_, i) => { const a = i * 0.9 + Math.random() * 0.5, q = 45 + Math.random() * 12; return [Math.cos(a) * q, Math.sin(a) * q, 2.5 + Math.random() * 4]; });
      const s = el(`<div class="splat" style="left:${x1}px;top:${y1}px;--k:${k};--r:${Math.random() * 360}deg"><svg viewBox="-64 -64 128 128"><g fill="#2a1b35">${[...c, ...d].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 3}"/>`).join('')}</g><g fill="#fffdf8">${[...c, ...d].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M-14 6a15 15 0 0 0 26 8M8-16a9 9 0 0 0 14 3" fill="none" stroke="#c9d8ea" stroke-width="5" stroke-linecap="round"/></svg></div>`);
      document.body.append(s); setTimeout(() => { s.remove(); balls--; }, 2600);
    };
  }
  async function keepAwake() { if (document.visibilityState !== 'visible' || (wake && !wake.released)) return; try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; } }

  // ---------- vadība ----------
  function act(what) {
    if (what === 'next') advance();
    if (what === 'mute') { H.mute = !H.mute; Snd.mute(H.mute); document.querySelectorAll('[data-do=mute]').forEach((b) => (b.innerHTML = H.mute ? SYM.mute : SYM.sound)); save(); }
    if (what === 'full') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
    if (what === 'auto') { H.auto = !H.auto; const b = $('[data-do=auto]'); b.classList.toggle('on', H.auto); b.setAttribute('aria-pressed', H.auto); autoGo(5000); save(); }
    if (what === 'copy') { const b = $('[data-do=copy]'); navigator.clipboard?.writeText(link()).then(() => { b.textContent = 'Nokopēts!'; setTimeout(() => (b.textContent = 'Kopēt saiti'), 1800); }).catch(() => { b.textContent = link(); }); }
    if (what === 'quit') {
      if (H.ph !== 'lobby' && H.ph !== 'end') return askStop();
      const b = $('[data-do=quit]');
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tiešām beigt?'; b.classList.add('on'); return void setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Beigt'; b.classList.remove('on'); } }, 3000); }
      quit();
    }
  }
  const played = () => H.qi + (['rev', 'top', 'pause'].includes(H.ph) ? 1 : 0);
  function askStop() {
    $('dialog')?.remove();
    const n = played(), d = el(`<dialog class="stop card" aria-label="Beigt spēli?"><h2>Beigt spēli?</h2><p>Nospēlēt${vsk(n, 's', 'i')} ${n} no ${H.qs.length} jautājumiem.</p>
      ${n ? '<button class="btn" data-stop="win">Rādīt uzvarētājus</button>' : ''}<button class="btn light" data-stop="out">Iziet bez balvām</button><button class="btn light" data-stop="no" autofocus>Spēlēt tālāk</button></dialog>`);
    d.onclick = (e) => {
      const w = e.target === d ? 'no' : e.target.closest('button')?.dataset.stop; if (!w) return;
      d.close(); if (!H || H.ph === 'end' || H.ph === 'lobby') return;
      if (w === 'win') early(); if (w === 'out') quit();
    };
    d.onclose = () => d.remove();
    document.body.append(d); d.showModal();
  }
  function early() {                                                          // sāktais, bet neatklātais jautājums neskaitās
    const n = played(); if (!n) return quit();
    H.qs = H.qs.slice(0, n); H.qi = n - 1; finish();
  }
  function quit() {
    const r = room; calm(); unhold(); stopBeat?.(); clearTimeout(holdT); holdT = 0;
    r?.send({ t: 'st', h: H.id, s: H.seq + Date.now() % 1000 + 1000, ph: 'bye', ids: [] }).finally?.(() => setTimeout(() => r.close(), 600));
    try { localStorage.removeItem(SAVE); sessionStorage.removeItem('kze.loma'); } catch {}
    Snd.stop(); H = room = null; removeEventListener('keydown', keys); wake?.release?.(); window.APP.home();
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b || !H) return;
    Snd.init(); if (H.ph === 'lobby' && !H.mute) Snd.lobby();
    if (b.dataset.do) act(b.dataset.do);
    if (b.dataset.pack) { H.pack = b.dataset.pack; document.querySelectorAll('[data-pack]').forEach((x) => x.setAttribute('aria-checked', x === b)); $('.about').textContent = about(); save(); }
    if (b.dataset.time) { H.time = +b.dataset.time; document.querySelectorAll('[data-time]').forEach((x) => x.setAttribute('aria-checked', x === b)); $('.about').textContent = about(); save(); }
    if (b.dataset.man) manual(b.dataset.man);
    if (b.dataset.kick) { const id = b.dataset.kick; if (H.pl.get(id) && !H.pl.get(id).man) { H.ban.push(id); room?.send({ t: 'kick', p: id }); } H.pl.delete(id); drawPlayers(); save(); push(); }
  }
  function keys(e) {
    if (!H || e.target.closest?.('input') || e.ctrlKey || e.metaKey || e.altKey || $('dialog[open]')) return;
    if ([' ', 'Enter', 'ArrowRight', 'PageDown'].includes(e.key)) { if (e.target.closest?.('button') && e.key !== 'ArrowRight' && e.key !== 'PageDown') return; e.preventDefault(); if (!e.repeat && H.ph !== 'lobby') advance(); }
    if (e.key === 'm' || e.key === 'M') act('mute');
    if (e.key === 'f' || e.key === 'F') act('full');
  }

  const read = (k) => { try { const s = JSON.parse(localStorage.getItem(k)); return s && Date.now() - s.at < KEEP ? s : null; } catch { return null; } };
  // Sitiens reizi sekundē no atsevišķa pavediena: pārlūks to nepalēnina arī tad, ja vadītājs atver citu cilni
  function ticker(f) {
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const t = setInterval(f, 1000); return () => clearInterval(t); }
  }
  async function open(key) {
    app = $('#app');
    const cur = read(SAVE), s = key ? read(key) : null, spare = SAVE + '.iepr';
    try {                                                                     // nejauši sākta jauna spēle iepriekšējo neizdzēš
      if (key === spare) localStorage.removeItem(spare);
      if (key !== SAVE && cur?.pl?.length && cur.ph !== 'end') localStorage.setItem(spare, JSON.stringify(cur));
      sessionStorage.setItem('kze.loma', 'v');
    } catch {}
    const code = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
    H = { id: KZE.rnd(8), code, ph: 'lobby', seq: 0, pack: 'labakie', time: 30, qs: [], qi: -1, ban: [], aw: [], mute: false, auto: false, ...(s || {}), held: false };
    H.pl = new Map((s?.pl || []).map((p) => [p.id, p])); H.ans = new Map(s?.ans || []); bootAt = Date.now(); sleepy = '';
    app.onclick = click; removeEventListener('keydown', keys); addEventListener('keydown', keys);
    if (s && ['get', 'q'].includes(H.ph)) H.ph = 'get'; else draw();
    Snd.mute(H.mute); if (H.ph === 'lobby') Snd.lobby();
    save(); keepAwake();
    room = await KZE.Room.open(H.code, 'host', receive, netChange);
    if (!H) return;
    if (s && H.ph === 'get') ask(); else autoGo(6000);
    let last = Date.now();
    stopBeat?.(); stopBeat = ticker(() => {
      if (!H || !room) return;
      const now = Date.now(); if (now - last > 8000) bootAt = now; last = now;      // dators bija aizmidzis: telefoniem dod laiku atsaukties
      if (now - lastSend > 1800) push(true);
      if (H.ph === 'pause') clockPause();
      presence(); if (H.ph !== 'end') keepAwake();
    });
    drawNet();
  }
  addEventListener('resize', () => { if (H?.ph === 'q') garland(); });
  document.addEventListener('visibilitychange', () => { if (H && document.visibilityState === 'visible') { keepAwake(); push(true); } });
  window.HOST = { open, _peek: () => H, _asleep: () => list().filter(asleep).map((p) => p.n), _room: () => room };
})();
