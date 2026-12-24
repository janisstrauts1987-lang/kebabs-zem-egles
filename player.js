// Telefona ekrāns: vārds, varonis, četras pogas un rezultāts.
// Punkti un vieta glabājas lielajā ekrānā, telefons atceras tikai, kurš spēlētājs tas ir. Tāpēc aizmidzis, pārlādēts vai pat nomainīts telefons neko nepazaudē.
(() => {
  const { $, esc, SYM, ava, TEL, TELI, num, BALVAS, eur, KEEP } = window.APP;
  const mem = { get: (k) => { try { return JSON.parse(localStorage.getItem('kze.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kze.' + k, JSON.stringify(v)); } catch {} } };
  const app = () => $('#app');
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
  let P = null, room = null, beat = 0, wake = null;

  function open(code) {
    const me = mem.get('es') || {}, was = mem.get('istaba');
    if (was && was.code === code && Date.now() - was.at < KEEP && was.n) return enter(code, was.n, was.a, was.id, was);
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
  async function enter(code, n, a, id, was) {
    P = { code, n, a, id, seq: 0, hid: null, st: null, in: false, was: !!was?.in, key: '', ans: was?.ans ? { ...was.ans, at: 0, ok: false } : null, seen: 0, born: Date.now(), woke: 0, hiT: 0, checkT: 0, wakeT: 0 };
    keep();
    if (location.hash.slice(1) !== code) history.replaceState(null, '', location.pathname + location.search + '#' + code);
    screen('wait', P.was ? `${ava(a)}<h1>Esi atpakaļ, ${esc(n)}!</h1><p>Atjaunoju tavu vietu spēlē…</p>` : `${ava(a)}<h1>Pieslēdzos spēlei…</h1><p>Mirklīti, meklēju lielo ekrānu.</p>`);
    try { room = await KZE.Room.open(code, 'player', take, () => { if (P) { P.hiT = 0; tick(); } }); } catch { return screen('wait', '<h1>Šis pārlūks par vecu</h1><p>Pamēģini atvērt saiti pārlūkā Chrome vai Safari.</p>'); }
    clearInterval(beat); beat = setInterval(tick, 1000); awake(); reseal();
  }
  // Kas es esmu: to telefons atceras trīs dienas, arī ja lapa aizvērta vai pārlūks to izmetis no atmiņas
  function keep() { P.keptT = Date.now(); mem.set('istaba', { code: P.code, n: P.n, a: P.a, id: P.id, in: P.in || P.was ? 1 : 0, ans: P.ans && { q: P.ans.q, h: P.ans.h, u: P.ans.u, c: P.ans.c, ms: P.ans.ms }, at: P.keptT }); }

  // ---------- miegs un modināšana ----------
  async function awake() {                                                    // kamēr spēlē, ekrāns neaptumšojas; pauzē telefons drīkst gulēt
    if (!P || document.visibilityState !== 'visible' || P.st?.ph === 'pause' || (wake && !wake.released)) return;
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
  }
  async function reseal() { const me = P, r = room; if (!me || !r) return; const p = await r.seal({ t: 'zz', p: me.id }); if (P === me) me.nap = p; }
  function nap() { if (!P) return; P.off = true; if (P.nap && room) { room.fire(P.nap); P.nap = null; } }   // „es aizmiegu”: lielais ekrāns šo telefonu negaidīs
  function woke() { if (!P || !room) return; P.off = false; P.woke = Date.now(); P.hiT = P.checkT = 0; wake = null; awake(); reseal(); tick(); setTimeout(tick, 750); }
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? nap() : woke()));
  addEventListener('pagehide', nap);
  addEventListener('pageshow', (e) => { if (e.persisted) woke(); });

  function tick() {
    if (!P || !room || P.off || document.visibilityState === 'hidden') return;
    const now = Date.now(), old = now - P.seen;
    if (!P.ask && now - P.hiT > (P.in && old < 4000 ? 11000 : 1800)) { P.hiT = now; room.send({ t: 'hi', v: 2, p: P.id, n: P.n, a: P.a, ...(P.force ? { x: 1 } : {}), ...(old > 2600 ? { w: 1 } : {}) }); }
    if (P.ans && !P.ans.ok && P.st?.ph === 'q' && P.st.qi === P.ans.q && now - P.ans.at > 900) { P.ans.at = now; answer(); }
    if (P.seen && old > 3500 && now - P.checkT > 5000) { P.checkT = now; room.wakeUp(); }      // lielais ekrāns klusē: varbūt miris savienojums
    if (now - P.wakeT > 5000) { P.wakeT = now; awake(); }
    if (now - P.keptT > 60000) keep();
    const back = P.woke && P.seen < P.woke && now - P.woke < 9000;
    const lost = back ? now - P.woke > 700 : P.seen ? old > 7000 : now - P.born > 9000, known = P.seen || P.was;
    let o = $('.lost');
    const kind = !lost ? '' : back ? 'b' : known ? 'k' : 'n';
    if (o && o.dataset.k !== kind) { o.remove(); o = null; }
    if (kind && !o) {
      o = document.createElement('div'); o.className = 'lost'; o.dataset.k = kind; o.setAttribute('role', 'status');
      o.innerHTML = kind === 'b' ? '<b>Esi atpakaļ!</b><span>Atjaunoju spēli. Tavi punkti ir saglabāti.</span>'
        : kind === 'k' ? '<b>Gaidu lielo ekrānu…</b><span>Pieslēdzos pats, tiklīdz tas atsaucas. Tava vieta un punkti ir saglabāti.</span>'
          : `<b>Neatrodu spēli ${esc(P.code)}</b><span>Pārbaudi kodu un to, vai lielais ekrāns ir atvērts.</span><button class="btn small">Ievadīt citu kodu</button>`;
      document.body.append(o); const b = $('button', o); if (b) b.onclick = () => leave('');
    }
    if (o && kind === 'k' && now - (P.seen || P.born) > 50000 && !$('button', o)) { o.insertAdjacentHTML('beforeend', '<button class="btn small">Uz sākumu</button>'); $('button', o).onclick = () => leave('', true); }
  }
  function leave(msg, stay) {                                                 // stay: vieta spēlē paliek, sākumlapa piedāvās atgriezties
    if (stay) keep();
    clearInterval(beat); room?.close(); room = null; P = null; $('.lost')?.remove(); wake?.release?.().catch?.(() => {}); wake = null;
    if (!stay) try { localStorage.removeItem('kze.istaba'); } catch {}
    history.replaceState(null, '', location.pathname + location.search); window.APP.home(msg);
  }

  function take(m) {
    if (!P) return;
    if (m.t === 'kick' && m.p === P.id) return leave('Vadītājs tevi noņēma no spēles. Vari pievienoties vēlreiz ar citu vārdu.');
    if (m.t === 'who' && m.p === P.id && !P.in && !P.force) return who(m);
    if (m.t !== 'st' || !Array.isArray(m.ids)) return;
    if (P.hid !== m.h) { if (P.hid && Date.now() - P.seen < 8000) return; P.hid = m.h; P.seq = 0; }
    if (m.s <= P.seq) return;
    const was = P.st?.ph, inn = P.in;
    P.seq = m.s; P.seen = Date.now(); P.in = m.ids.includes(P.id); P.st = m;
    if (P.in && !inn && !P.was) { P.was = true; keep(); }
    if (P.ans && (m.ph !== 'q' || m.qi !== P.ans.q || m.h !== P.ans.h || m.u !== P.ans.u)) { P.ans = null; P.shown = ''; keep(); }
    if (P.ans) P.ans.ok = !!m.got?.includes(P.id);                            // ja vadītājs pārlādējās, atbilde aiziet vēlreiz
    if (!P.in) { P.hiT = Math.min(P.hiT, Date.now() - 1000); }
    else if (m.ph === 'get' && was && was !== 'get') setTimeout(() => { if (P) { P.hiT = 0; tick(); } }, Math.random() * 900);      // „esmu nomodā” pirms katra jautājuma
    if (m.ph === 'pause') { if (wake) { wake.release?.().catch?.(() => {}); wake = null; } } else if (was === 'pause') awake();
    if (!P.ask) render();
  }
  // Tas pats vārds jau ir spēlē, bet tā telefons guļ: varbūt cilvēks atgriezies ar citu telefonu vai pārlūku
  function who(m) {
    if (P.ask) return;
    P.ask = true; P.key = '';
    screen('ask', `<div class="big">${ava(m.a)}</div><h1>Vai tu esi ${esc(m.n)}?</h1><p>${m.g ? `Šajā spēlē jau ir ${esc(m.n)}, ${num(m.s)} punkti, ` : `Spēlē jau ir ${esc(m.n)}, `}${m.b ? 'tikai bez telefona.' : 'bet tas telefons šobrīd guļ.'}</p>
      <button class="btn" id="ja">Jā, tas esmu es</button><button class="btn light" id="ne">Nē, man ir tāds pats vārds</button>`);
    $('#ja').onclick = () => { Object.assign(P, { id: m.o, n: m.n, a: m.a, was: true }); on(`<h1>Esi atpakaļ, ${esc(m.n)}!</h1><p>Atjaunoju tavu vietu spēlē…</p>`); };
    $('#ne').onclick = () => { P.force = true; on('<h1>Pievienojos…</h1>'); };
    const on = (html) => { Object.assign(P, { ask: false, hiT: 0, key: '' }); screen('wait', ava(P.a) + html); keep(); reseal(); tick(); };
  }
  const screen = (name, html) => { document.body.dataset.ph = 'p'; app().innerHTML = `<section class="p ${name}">${html}</section>`; };
  const RIGHT = ['Pareizi!', 'Tieši tā!', 'Kebabs tev!', 'Ģeniāli!', 'Trāpīts!'], WRONG = ['Šoreiz garām', 'Gandrīz!', 'Ak, nē!', 'Nu, gadās!', 'Nākamreiz!'],
    JOKE = ['Tas bija joks!', 'Noticēji jokam!', 'Labs joks, ne?', 'Ha, joks!', 'Uzķēries uz joka!'];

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
    if (m.ph === 'round' && m.rd) {
      buzz([60, 80, 60]);
      return screen('prnd', `<p class="rnr">${m.rd[0]}. raunds no ${m.rd[1]}</p><div class="big">${ava(m.rd[5])}</div><h1>${esc(m.rd[4])}</h1><p class="rq">${m.rd[3]} jautājumi</p>${r && m.qi ? `<div class="rank"><span><b>${r[3]}.</b> vieta no ${m.np}</span><span><b>${num(r[2])}</b> punkti</span></div>` : ''}<p>Gatavojies, tūlīt sāksim!</p>`);
    }
    if (m.ph === 'get') { buzz(40); return screen('pget', `<p class="tag">${m.rd ? `${m.rd[0]}. raunds, ${m.rd[2]}. jautājums no ${m.rd[3]}` : `${m.qi + 1}. jautājums no ${m.n}`}</p><h1>${esc(m.q)}</h1><p>${esc(m.th || '')}</p><div class="load" style="--d:${m.left}ms"><i></i></div>`); }
    if (m.ph === 'rev' || m.ph === 'top') {
      if (!r) return screen('wait', `${ava(P.a)}<h1>Tu esi iekšā!</h1><p>Spēlē no nākamā jautājuma.</p>`);
      const [ok, g, s, rank, streak] = r, cls = ok === 1 ? 'yes' : 'no';
      if (was !== 'rev' && was !== 'top') buzz(ok === 1 ? [50, 60, 50] : 160);
      return screen('res ' + cls, `<div class="big">${ava(P.a)}</div><h1>${ok === 1 ? RIGHT[m.qi % 5] : ok === 0 ? (r[6] ? JOKE : WRONG)[m.qi % 5] : 'Laiks beidzās'}</h1>
        ${ok === 1 ? `<p class="gain">+${num(g)}</p>${streak >= 2 ? `<p class="tag">${streak} pareizas pēc kārtas</p>` : ''}` : `<p class="okt">Pareizi bija:<br><b>${esc(m.okt)}</b></p>`}
        <p class="pfact">${esc(m.f)}</p><div class="rank"><span><b>${rank}.</b> vieta no ${m.np}</span><span><b>${num(s)}</b> punkti</span></div>`);
    }
    if (m.ph === 'pause') {
      screen('brk', `<div class="big">${ava(P.a)}</div><h1>Pauze!</h1><p>${m.rd ? `Nospēlēti ${m.rd[0]} raundi no ${m.rd[1]}.` : `Nospēlēti ${m.qi + 1} no ${m.n} jautājumiem.`}</p>${r ? `<div class="rank"><span><b>${r[3]}.</b> vieta no ${m.np}</span><span><b>${num(r[2])}</b> punkti</span></div>` : ''}
        <p class="safe">Telefonu vari droši aizslēgt. Tava vieta un punkti ir saglabāti. Kad spēle turpināsies, vienkārši atver to.</p><button class="btn pball">Met sniega piku!</button>`);
      buzz([60, 80, 60]); return balls();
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
      if (!P.ans || !$('.pq')) {
        const t0 = performance.now() - (m.dur * 1000 - m.left);
        buzz(70);
        screen('pq', `<div class="ptime"><i style="animation-duration:${m.dur}s;animation-delay:-${Math.max(0, m.dur * 1000 - m.left)}ms"></i></div><header><span class="tag">${m.rd ? `${m.rd[0]}. raunds, ${m.rd[2]} no ${m.rd[3]}` : `${m.qi + 1} no ${m.n}`}</span><h1>${esc(m.q)}</h1></header>
          <div class="ppic">${m.im ? `<img src="img/${esc(m.im)}.webp" alt="">` : ava(m.m)}</div>
          <div class="pans">${m.a.map((a, i) => `<button class="ans a${i}" data-c="${i}">${SYM.a[i]}<span>${esc(a)}</span></button>`).join('')}</div><p class="pnote" role="status">Ātrāk atbildēsi, vairāk punktu!</p>`);
        $('.pans').onclick = (e) => {
          const b = e.target.closest('button'); if (!b || P.ans || P.st.ph !== 'q') return;
          P.ans = { q: m.qi, h: m.h, u: m.u, c: +b.dataset.c, ms: Math.round(performance.now() - t0), at: Date.now(), ok: false };
          buzz(25); mark(); answer(); keep();
        };
      }
    }
    if (P.ans) mark();
  }
  const answer = () => room.send({ t: 'ans', p: P.id, u: P.ans.u, q: P.ans.q, c: P.ans.c, ms: P.ans.ms });
  function mark() {
    const s = $('.pq'); if (!s || !P.ans) return;
    s.classList.add('picked'); s.querySelectorAll('.ans').forEach((b, i) => { b.classList.toggle('mine', i === P.ans.c); b.disabled = i !== P.ans.c; });
    $('.pnote').textContent = P.ans.ok ? 'Atbilde ir iekšā! Gaidām pārējos.' : 'Sūtu atbildi…';
  }
  window.PLAYER = { open, _peek: () => P, _room: () => room };
})();
