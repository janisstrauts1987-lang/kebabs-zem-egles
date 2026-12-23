// Savienojums bez sava servera. Ziņas iet reizē caur vairākiem bezmaksas publiskiem MQTT relejiem:
// ja viens nestrādā, spēle turpinās caur pārējiem. Saturs ir šifrēts ar atslēgu no spēles koda.
(() => {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const test = local && new URLSearchParams(location.search).get('relay');
  // Visi pārbaudīti 2026. gada 23. decembrī. Pēdējie divi izmanto parasto tīmekļa portu 443.
  const RELAYS = test ? test.split(',').map((u) => [u]) : [
    ['wss://broker.emqx.io:8084/mqtt'],
    ['wss://broker.hivemq.com:8884/mqtt'],
    ['wss://iot.coreflux.cloud:443/mqtt'],
    ['wss://public.cloud.shiftr.io', 'public', 'public'],      // publiski izziņota izmēģinājumu piekļuve
  ];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const join = (...parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };
  const str = (s) => { const b = enc.encode(s); return join([b.length >> 8, b.length & 255], b); };
  const packet = (head, body) => {
    const len = [];
    let n = body.length;
    do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
    return join([head], len, body);
  };

  // Viens savienojums ar vienu releju (MQTT 3.1.1, QoS 0, caur WebSocket)
  class Relay {
    constructor([url, user, pass], topic, onData, onState) {
      Object.assign(this, { url, user, pass, topic, onData, onState, wait: 700, ready: false, dead: false });
      this.beat = setInterval(() => this.ping(), 12000);
      this.open();
    }
    open() {
      if (this.dead) return;
      clearTimeout(this.retry); clearTimeout(this.guard);
      this.buf = new Uint8Array(0); this.last = Date.now();
      let ws;
      try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.later(); }
      this.ws = ws; ws.binaryType = 'arraybuffer';
      this.guard = setTimeout(() => { if (!this.ready && this.ws === ws) { ws.close(); this.down(ws); } }, 9000);
      ws.onopen = () => ws.send(packet(0x10, join(str('MQTT'), [4, this.user ? 0xc2 : 2, 0, 45], str('kze' + rnd(14)), ...(this.user ? [str(this.user), str(this.pass)] : []))));
      ws.onmessage = (e) => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
      ws.onclose = () => this.down(ws);
      ws.onerror = () => {};
    }
    down(ws) {
      if (this.ws !== ws) return;
      this.ws = null;
      const was = this.ready; this.ready = false;
      clearTimeout(this.guard);
      if (was) this.onState();
      this.later();
    }
    later() {
      if (this.dead) return;
      clearTimeout(this.retry);
      this.retry = setTimeout(() => this.open(), this.wait + Math.random() * 400);
      this.wait = Math.min(this.wait * 1.8, 15000);
    }
    feed(chunk) {
      this.last = Date.now();
      const b = this.buf.length ? join(this.buf, chunk) : chunk;
      let p = 0;
      while (p + 1 < b.length) {
        let n = 0, m = 1, i = p + 1, d = 128;
        while (d & 128) {
          if (i >= b.length) { this.buf = b.slice(p); return; }
          d = b[i++]; n += (d & 127) * m; m *= 128;
        }
        if (i + n > b.length) break;
        this.handle(b[p], b.subarray(i, i + n));
        p = i + n;
      }
      this.buf = b.slice(p);
    }
    handle(head, body) {
      const type = head >> 4;
      if (type === 2) {
        if (body[1] !== 0) return this.ws?.close();
        this.ws.send(packet(0x82, join([0, 1], str(this.topic), [0])));
      } else if (type === 9) {
        if (body[2] === 128) return this.ws?.close();
        this.ready = true; this.wait = 700; clearTimeout(this.guard); this.onState();
      } else if (type === 3) {
        let o = 2 + ((body[0] << 8) | body[1]);
        if (head & 6) o += 2;
        this.onData(body.slice(o));
      }
    }
    ping() {
      if (!this.ready) return;
      if (Date.now() - this.last > 40000) { const ws = this.ws; ws?.close(); return this.down(ws); }
      this.raw(new Uint8Array([0xc0, 0]));
    }
    raw(bytes) {
      if (!this.ready || this.ws?.readyState !== 1) return false;
      try { this.ws.send(bytes); return true; } catch { return false; }
    }
    wake() {
      if (this.ready && this.ws?.readyState === 1) return this.raw(new Uint8Array([0xc0, 0]));
      if (this.ws && this.ws.readyState < 2) return;
      this.wait = 700; this.open();
    }
    close() { this.dead = true; clearInterval(this.beat); clearTimeout(this.retry); clearTimeout(this.guard); const ws = this.ws; this.ws = null; this.ready = false; try { ws?.close(); } catch {} }
  }

  // Spēles istaba: vadītājs klausās spēlētājus, spēlētāji klausās vadītāju
  class Room {
    static async open(code, role, onMsg, onState) {
      const sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
      const room = new Room();
      room.key = await crypto.subtle.importKey('raw', await sha('kebabs zem egles|' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
      const id = [...await sha('istaba|' + code)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
      const [mine, theirs] = role === 'host' ? ['v', 's'] : ['s', 'v'];
      room.out = str(`kze/${id}/${mine}`);
      room.seen = new Set(); room.onMsg = onMsg;
      room.relays = RELAYS.map((u) => new Relay(u, `kze/${id}/${theirs}`, (d) => room.take(d), () => onState?.(room.up)));
      room.wakeUp = () => { if (document.visibilityState === 'visible') room.relays.forEach((r) => r.wake()); };
      document.addEventListener('visibilitychange', room.wakeUp);
      addEventListener('online', room.wakeUp); addEventListener('pageshow', room.wakeUp);
      return room;
    }
    get up() { return this.relays.filter((r) => r.ready).length; }
    get total() { return this.relays.length; }
    async take(bytes) {
      let msg;
      try {
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, this.key, bytes.slice(12));
        msg = JSON.parse(dec.decode(plain));
      } catch { return; }
      if (!msg || typeof msg !== 'object' || this.seen.has(msg.i)) return;
      this.seen.add(msg.i);
      if (this.seen.size > 900) this.seen = new Set([...this.seen].slice(-450));
      this.onMsg(msg);
    }
    async send(msg) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = enc.encode(JSON.stringify({ ...msg, i: rnd(10) }));
      const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, body));
      const p = packet(0x30, join(this.out, iv, data));
      return this.relays.reduce((n, r) => n + (r.raw(p) ? 1 : 0), 0);
    }
    close() {
      document.removeEventListener('visibilitychange', this.wakeUp);
      removeEventListener('online', this.wakeUp); removeEventListener('pageshow', this.wakeUp);
      this.relays.forEach((r) => r.close());
    }
  }
  window.KZE = { Room, rnd };
})();
