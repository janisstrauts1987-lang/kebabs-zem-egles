// Kopīgie palīgi, sākumlapa un ceļi: bez koda sākums, ar #KODS uzreiz pie pievienošanās
(() => {
  const V = (document.currentScript.src.split('?')[1] || '');
  const $ = (s, r = document) => r.querySelector(s);
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TELI = { lacis: 'Lācis', krupis: 'Krupis', azis: 'Āzis', pavars: 'Pavārs', balkis: 'Baļķis', piparkuka: 'Piparkūka', faraons: 'Faraons', kurmis: 'Kurmis', maja: 'Māja', aita: 'Aita', duelants: 'Duelants', bibliotekare: 'Bibliotekāre', tarps: 'Tārps', klients: 'Klients', profesors: 'Profesors', bandits: 'Bandīts' };
  const TEL = Object.keys(TELI);
  const KRASAS = ['#ffc83d', '#8fd3c6', '#f4a7b9', '#a9d08e', '#9ec5ee', '#f6b26b', '#d5b8ee', '#fff3dc'];
  const ava = (id, i) => { const t = TELI[id] ? id : TEL[0]; return `<span class="ava" style="--bg:${KRASAS[Math.max(0, i ?? TEL.indexOf(t)) % 8]}"><img src="tel/${t}.svg" alt="" draggable="false"></span>`; };
  const ic = (d, x = '') => `<svg class="ic ${x}" viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
  const SYM = {
    a: [
      ic('<path d="M24 3.5l6.3 13.3 14.6 1.8-10.8 10 2.9 14.4L24 35.9 11 43l2.9-14.4-10.8-10 14.6-1.8z"/>', 'sym'),
      ic('<path d="M24 2.5L36 17h-5l9.5 11.5H34L43 41H28.5v5h-9v-5H5l9-12.500H7.500L17 17h-5z"/>', 'sym'),
      ic('<path d="M8 21h32v23H8z"/><path d="M4.500 13.500h39v8.500h-39z"/><path d="M24 13.500V44M24 13.500C20 3.500 9 3 10 9c.6 3.800 8 4.500 14 4.500zM24 13.500c4-10 15-10.500 14-4.500-.6 3.800-8 4.500-14 4.500z"/>', 'sym'),
      ic('<circle cx="24" cy="39.500" r="5"/><path d="M24 5c9 0 12.500 7 12.500 15 0 7.500 2.500 11 6 14.500h-37c3.500-3.500 6-7 6-14.500C11.500 12 15 5 24 5z"/><circle cx="24" cy="5" r="2.500"/>', 'sym'),
    ],
    next: ic('<path d="M12 6l26 18-26 18z" fill="currentColor" stroke="currentColor"/>', 'arr'),
    sound: ic('<path d="M6 18h8l11-9v30l-11-9H6z" fill="currentColor"/><path d="M32 16c4 4 4 12 0 16M37 10c8 7 8 21 0 28"/>', 'ln'),
    mute: ic('<path d="M6 18h8l11-9v30l-11-9H6z" fill="currentColor"/><path d="M32 18l11 12M43 18L32 30"/>', 'ln'),
    full: ic('<path d="M7 18V7h11M30 7h11v11M41 30v11H30M18 41H7V30"/>', 'ln'),
  };
  const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const BALVAS = [1000000, 250000, 100000];                                  // 1., 2. un 3. vieta, eiro
  const eur = (n) => num(n) + '\u00a0€';
  const KEEP = 3 * 864e5;                                                     // spēle un vieta tajā glabājas trīs dienas
  window.APP = { $, el, esc, shuffle, TEL, TELI, KRASAS, ava, SYM, num, BALVAS, eur, KEEP, home };

  const load = (src) => new Promise((ok, no) => { if ($(`script[data-f="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = `${src}?${V}`; s.dataset.f = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
  const role = (r) => { document.documentElement.dataset.role = r; };
  async function host(resume) {
    const b = $('.home'); b?.classList.add('busy');
    try { await Promise.all(['dati.js', 'qr.js', 'snd.js'].map(load)); await load('host.js'); } catch { b?.classList.remove('busy'); const e = $('.err'); if (e) e.textContent = 'Neizdevās ielādēt spēli. Pārbaudi internetu un mēģini vēlreiz.'; return; }
    role('host'); Snd.init(); history.replaceState(null, '', location.pathname + location.search);
    window.HOST.open(resume);
  }
  const read = (k) => { try { const s = JSON.parse(localStorage.getItem(k)); return s && Date.now() - s.at < KEEP ? s : null; } catch { return null; } };
  const games = () => ['kze.vaditajs', 'kze.vaditajs.iepr'].map((k) => [k, read(k)]).filter(([, s]) => s?.pl?.length);      // arī iepriekšējā, ja nejauši sākta jauna
  const mine = () => { try { return sessionStorage.getItem('kze.loma') === 'v'; } catch { return false; } };
  const tidy = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

  function home(msg) {
    role('home'); document.body.dataset.ph = 'home';
    const old = games(), me = read('kze.istaba'), app = $('#app'); app.onclick = null;
    const how = (s) => `${s.qs?.length && s.qi >= 0 ? `${s.per ? `${Math.floor(s.qi / s.per) + 1}. raunds no ${Math.ceil(s.qs.length / s.per)}` : `${s.qi + 1}. jautājums no ${s.qs.length}`}, ` : ''}${s.pl.length} ${s.pl.length % 10 === 1 && s.pl.length % 100 !== 11 ? 'spēlētājs' : 'spēlētāji'}`;
    app.innerHTML = `<section class="home"><div class="brand"><img class="logo" src="img/logo.svg" alt="Kebabs zem egles"><p>Ziemassvētku viktorīna visai kompānijai. Jautājumi uz lielā ekrāna, atbildes telefonā.</p></div>
      <img class="hero" src="img/varonis.svg" alt="Kebaba iesms kā Ziemassvētku egle, meistars ar šķērēm un lācis ar dāvanām">
      <div class="acts"><form class="card" id="kods"><h2>Spēlēt telefonā</h2>${me?.in ? `<button class="btn back" type="button" id="atpakal">Atgriezties spēlē ${esc(me.code)}<small>${esc(me.n)}, tava vieta ir saglabāta</small></button>` : ''}<label for="code">${me?.in ? 'Vai cits spēles kods' : 'Spēles kods no lielā ekrāna'}</label><div class="codein"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="K7M2"><button class="btn${me?.in ? ' light' : ''}">Pievienoties</button></div><p class="err" role="alert">${esc(msg || '')}</p></form>
      <div class="card"><h2>Vadīt spēli</h2><p>Atver uz datora vai televizora, ko redz visi.</p><button class="btn" id="vadit">Sākt jaunu spēli</button>${old.map(([k, s], i) => `<button class="btn light back" ${i ? '' : 'id="turpinat"'} data-old="${k}">Turpināt spēli ${esc(s.code)}<small>${how(s)}</small></button>`).join('')}</div></div></section>`;
    $('#kods').onsubmit = (e) => { e.preventDefault(); const c = tidy($('#code').value); if (c.length < 4) { $('.err').textContent = 'Kodā ir četras zīmes. Tas redzams uz lielā ekrāna.'; return $('#code').focus(); } play(c); };
    $('#code').oninput = (e) => { const c = tidy(e.target.value); if (c !== e.target.value) e.target.value = c; };
    $('#vadit').onclick = () => host(false);
    app.querySelectorAll('[data-old]').forEach((b) => { b.onclick = () => host(b.dataset.old); });
    if (me?.in) $('#atpakal').onclick = () => play(me.code);
  }
  function play(code) { role('player'); window.PLAYER.open(code); }
  const route = () => { const c = tidy(decodeURIComponent(location.hash.slice(1))); if (c.length === 4) return play(c); home(); if (mine() && read('kze.vaditajs')) host('kze.vaditajs'); };      // pārlādēts vadītāja ekrāns atgriežas pats
  addEventListener('DOMContentLoaded', () => {
    route();
    addEventListener('hashchange', () => { if (document.documentElement.dataset.role !== 'host') location.reload(); });
  });
})();
