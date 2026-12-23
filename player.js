// Telefona ekrāns: vārds, varonis, četras pogas un rezultāts
(() => {
  const { $, esc, SYM, ava, TEL, TELI, num, BALVAS, eur } = window.APP;
  const mem = { get: (k) => { try { return JSON.parse(localStorage.getItem('kze.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kze.' + k, JSON.stringify(v)); } catch {} } };
  const app = () => $('#app');
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
  let P = null, room = null, beat = 0, wake = null;

  function open(code) {
    const me = mem.get('es') || {}, was = mem.get('istaba');
    if (was && was.code === code && Date.now() - was.at < 4 * 3600e3 && was.n) return enter(code, was.n, was.a, was.id);
    form(code, me);
  }
  function form(code, me = {}, msg = '') {
    document.body.dataset.ph = 'join';
    const pick = TEL.includes(me.a) ? me.a : TEL[Math.floor(Math.random() * TEL.length)];
    app().innerHTML = `<section class="join"><img class="logo" src="img/logo.svg" alt="Kebabs zem egles"><form class="card" id="jf"><p class="err" role="alert">${esc(msg)}</p>
      <label for="vards">Tavs vārds</label><input id="vards" maxlength="14" autocomplete="off" enterkeyhint="done" value="${esc(me.n || '')}" placeholder="Vārds vai iesauka">
      <fieldset><legend>Izvēlies savu varoni</legend><div class="tels">${TEL.map((t) => `<label title="${TELI[t]}"><input type="radio" name="tels" value="${t}" ${t === pick ? 'checked' : ''}>${ava(t)}<span class="sr">${TELI[t]}</span></label>`).join('')}</div></fieldset>
      <button class="btn">Pievienoties spēlei ${esc(code)}</button></form></section>`;
    $('#jf').onsubmit = (e) => {
      e.preventDefault();
      const n = $('#vards').value.trim(); if (!n) { $('.err').textContent = 'Ieraksti vārdu, lai draugi zina, kurš uzvar.'; return $('#vards').focus(); }
      const a = $('[name=tels]:checked').value; mem.set('es', { n, a }); enter(code, n, a, KZE.rnd(6));
    };
  }
  async function enter(code, n, a, id) {
    P = { code, n, a, id, seq: 0, hid: null, st: null, in: false, key: '', ans: null, seen: 0, born: Date.now(), hiT: 0 };
    mem.set('istaba', { code, n, a, id, at: Date.now() });
    if (location.hash.slice(1) !== code) history.replaceState(null, '', location.pathname + location.search + '#' + code);
    screen('wait', `${ava(a)}<h1>Pieslēdzos spēlei…</h1><p>Mirklīti, meklēju lielo ekrānu.</p>`);
    try { room = await KZE.Room.open(code, 'player', take, () => { if (P) { P.hiT = 0; tick(); } }); } catch { return screen('wait', '<h1>Šis pārlūks par vecu</h1><p>Pamēģini atvērt saiti pārlūkā Chrome vai Safari.</p>'); }
    clearInterval(beat); beat = setInterval(tick, 1000); awake();
  }
  async function awake() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (P && document.visibilityState === 'visible') { awake(); P.hiT = 0; setTimeout(tick, 400); } });

  function tick() {
    if (!P || !room) return;
    const now = Date.now();
    if (now - P.hiT > (P.in ? 12000 : 1800)) { P.hiT = now; room.send({ t: 'hi', p: P.id, n: P.n, a: P.a }); }
    if (P.ans && !P.ans.ok && P.st?.ph === 'q' && P.st.qi === P.ans.q && now - P.ans.at > 900) { P.ans.at = now; room.send({ t: 'ans', p: P.id, q: P.ans.q, c: P.ans.c, ms: P.ans.ms }); }
    const lost = P.seen ? now - P.seen > 7000 : now - P.born > 9000;
    let o = $('.lost');
    if (lost && !o) {
      o = document.createElement('div'); o.className = 'lost'; o.setAttribute('role', 'status');
      o.innerHTML = P.seen ? '<b>Savienojums pazudis</b><span>Mēģinu pieslēgties no jauna…</span>' : `<b>Neatrodu spēli ${esc(P.code)}</b><span>Pārbaudi kodu un to, vai lielais ekrāns ir atvērts.</span><button class="btn small">Ievadīt citu kodu</button>`;
      document.body.append(o); const b = $('button', o); if (b) b.onclick = () => leave('');
    } else if (!lost && o) o.remove();
    else if (o && P.seen && now - P.seen > 50000 && !$('button', o)) { o.insertAdjacentHTML('beforeend', '<button class="btn small">Uz sākumu</button>'); $('button', o).onclick = () => leave(''); }
  }
  function leave(msg) {
    clearInterval(beat); room?.close(); room = null; P = null; $('.lost')?.remove(); wake?.release?.();
    try { localStorage.removeItem('kze.istaba'); } catch {}
    history.replaceState(null, '', location.pathname + location.search); window.APP.home(msg);
  }

  function take(m) {
    if (!P) return;
    if (m.t === 'kick' && m.p === P.id) return leave('Vadītājs tevi noņēma no spēles. Vari pievienoties vēlreiz ar citu vārdu.');
    if (m.t !== 'st' || !Array.isArray(m.ids)) return;
    if (P.hid !== m.h) { if (P.hid && Date.now() - P.seen < 8000) return; P.hid = m.h; P.seq = 0; }
    if (m.s <= P.seq) return;
    P.seq = m.s; P.seen = Date.now(); P.in = m.ids.includes(P.id); P.st = m;
    if (m.ph !== 'q') { P.ans = null; P.shown = ''; }
    if (P.ans && m.qi === P.ans.q) P.ans.ok = !!m.got?.includes(P.id);      // ja vadītājs pārlādējās, atbilde aiziet vēlreiz
    if (!P.in) { P.hiT = Math.min(P.hiT, Date.now() - 1000); }
    render();
  }
  const screen = (name, html) => { document.body.dataset.ph = 'p'; app().innerHTML = `<section class="p ${name}">${html}</section>`; };
  const RIGHT = ['Pareizi!', 'Tieši tā!', 'Kebabs tev!', 'Ģeniāli!', 'Trāpīts!'], WRONG = ['Šoreiz garām', 'Gandrīz!', 'Ak, nē!', 'Nu, gadās!', 'Nākamreiz!'];

  function render() {
    const m = P.st, r = m.r?.[P.id];
    if (m.ph === 'bye') return leave('Spēle ir beigusies. Paldies, ka spēlēji!');
    const mine = m.pl?.find((p) => p[0] === P.id);
    if (mine) P.n = mine[1];
    const key = [m.ph, m.qi, P.in, m.ph === 'lobby' ? m.pl?.length + P.n : '', r?.join()].join('|');
    if (m.ph === 'q') return question(m, key);
    if (key === P.key) return;
    const was = P.key.split('|')[0]; P.key = key;
    if (m.ph === 'lobby') {
      if (!P.in) return screen('wait', `${ava(P.a)}<h1>Pievienojos…</h1>`);
      if (was === 'lobby' && $('.pball')) { $('.phere').textContent = here(m); return; }
      screen('lob', `<div class="big">${ava(P.a)}</div><h1>${esc(P.n)}, tu esi iekšā!</h1><p>Skaties uz lielo ekrānu, drīz sāksim. <span class="phere">${here(m)}</span></p><p class="tag">Galvenā balva <b class="eur">${eur(BALVAS[0])}</b></p><button class="btn pball">Met sniega piku!</button>`);
      return balls();
    }
    if (m.ph === 'get') { buzz(40); return screen('pget', `<p class="tag">${m.qi + 1}. jautājums no ${m.n}</p><h1>${esc(m.q)}</h1><p>${esc(m.th || '')}</p><div class="load" style="--d:${m.left}ms"><i></i></div>`); }
    if (m.ph === 'rev' || m.ph === 'top') {
      if (!r) return screen('wait', `${ava(P.a)}<h1>Tu esi iekšā!</h1><p>Spēlē no nākamā jautājuma.</p>`);
      const [ok, g, s, rank, streak] = r, cls = ok === 1 ? 'yes' : 'no';
      if (was !== 'rev' && was !== 'top') buzz(ok === 1 ? [50, 60, 50] : 160);
      return screen('res ' + cls, `<div class="big">${ava(P.a)}</div><h1>${ok === 1 ? RIGHT[m.qi % 5] : ok === 0 ? WRONG[m.qi % 5] : 'Laiks beidzās'}</h1>
        ${ok === 1 ? `<p class="gain">+${num(g)}</p>${streak >= 2 ? `<p class="tag">${streak} pareizas pēc kārtas</p>` : ''}` : `<p class="okt">Pareizi bija:<br><b>${esc(m.okt)}</b></p>`}
        <p class="pfact">${esc(m.f)}</p><div class="rank"><span><b>${rank}.</b> vieta no ${m.np}</span><span><b>${num(s)}</b> punkti</span></div>`);
    }
    if (m.ph === 'end') {
      if (!r) return screen('wait', '<h1>Spēle beigusies</h1><p>Pievienojies nākamajai!</p>');
      const show = () => {
        const [, , s, rank, , right] = r, aw = m.aw?.filter((x) => x[0] === P.id) || [];
        screen('fin ' + (rank <= 3 ? 'top' + rank : ''), `<div class="big">${ava(P.a)}</div><h1>${rank === 1 ? 'Tu uzvarēji!' : `Tu esi ${rank}. vietā`}</h1>${rank <= 3 ? `<div class="cheque"><small>Ziemassvētku vecīša banka</small><b>${eur(BALVAS[rank - 1])}</b><span>Saņem ${esc(P.n)}</span></div>` : ''}
          <p class="gain">${num(s)}<small> punkti</small></p><p>Pareizi ${right} no ${m.n}. Spēlēja ${m.np}.</p>${aw.length ? `<div class="aws">${aw.map((x) => `<p class="tag">${esc(x[1])}</p>`).join('')}</div>` : ''}<button class="btn pball">Met sniega piku!</button>`);
        balls(); if (rank <= 3) buzz([80, 60, 80, 60, 200]);
      };
      if (was === 'end' || was === '') return show();
      screen('wait', `${ava(P.a)}<h1>Un uzvar…</h1><p>Skaties uz lielo ekrānu!</p>`);
      setTimeout(() => { if (P?.st?.ph === 'end') show(); }, 4300);
    }
  }
  const here = (m) => { const n = m.pl?.length || 0; return n > 1 ? `Kopā jau ${n}.` : ''; };
  function balls() { const b = $('.pball'); let t = 0; b.onclick = () => { if (Date.now() - t < 240) return; t = Date.now(); buzz(15); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); room?.send({ t: 'ball', p: P.id }); }; }

  function question(m, key) {
    if (P.key !== key || P.shown !== m.qi + '|' + m.h) {
      P.key = key; P.shown = m.qi + '|' + m.h;
      if (!P.ans || P.ans.q !== m.qi || P.ans.h !== m.h || !$('.pq')) {
        if (!P.ans || P.ans.q !== m.qi || P.ans.h !== m.h) P.ans = null;
        const t0 = performance.now() - (m.dur * 1000 - m.left);
        buzz(70);
        screen('pq', `<div class="ptime"><i style="animation-duration:${m.dur}s;animation-delay:-${Math.max(0, m.dur * 1000 - m.left)}ms"></i></div><header><span class="tag">${m.qi + 1} no ${m.n}</span><h1>${esc(m.q)}</h1></header>
          <div class="ppic">${m.im ? `<img src="img/${esc(m.im)}.webp" alt="">` : ava(m.m)}</div>
          <div class="pans">${m.a.map((a, i) => `<button class="ans a${i}" data-c="${i}">${SYM.a[i]}<span>${esc(a)}</span></button>`).join('')}</div><p class="pnote" role="status">Ātrāk atbildēsi, vairāk punktu!</p>`);
        $('.pans').onclick = (e) => {
          const b = e.target.closest('button'); if (!b || P.ans || P.st.ph !== 'q') return;
          P.ans = { q: m.qi, h: m.h, c: +b.dataset.c, ms: Math.round(performance.now() - t0), at: Date.now(), ok: false };
          buzz(25); mark(); room.send({ t: 'ans', p: P.id, q: P.ans.q, c: P.ans.c, ms: P.ans.ms });
        };
      }
    }
    if (P.ans) mark();
  }
  function mark() {
    const s = $('.pq'); if (!s || !P.ans) return;
    s.classList.add('picked'); s.querySelectorAll('.ans').forEach((b, i) => { b.classList.toggle('mine', i === P.ans.c); b.disabled = i !== P.ans.c; });
    $('.pnote').textContent = P.ans.ok ? 'Atbilde ir iekšā! Gaidām pārējos.' : 'Sūtu atbildi…';
  }
  window.PLAYER = { open, _peek: () => P, _room: () => room };
})();
