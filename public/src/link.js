// Conexões de uma partida. As duas têm a mesma cara: now(), owners, others, sendState, sendEvents e close.
const SOLTOS = new Set(['s', 'j', 'n', 'b']); // só enfeite: podem se perder

// ---------------------------------------------------------------- servidor do jogo (site publicado)
export class ServidorLink {
  juiz = true; // quem decide o fim do 4x4 é o servidor
  constructor(url, eu, vagas) {
    Object.assign(this, { url, eu, vagas, seq: 0, base: performance.now(), pings: [], fila: [], pend: [], others: 0, owners: null, aberto: true, tent: 0, caidoEm: 0 });
    this.pronto = new Promise((ok) => { this.ok = ok; });
    this.abre();
    this.timer = setInterval(() => this.ping(), 3000);
  }
  now() { return (performance.now() - this.base) / 1000; }
  ping() { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ p: performance.now() })); }

  abre() {
    const ws = this.ws = new WebSocket(`${this.url}&v=${this.seq}`);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 120); };
    ws.onmessage = (e) => (typeof e.data === 'string' ? this.texto(JSON.parse(e.data)) : this.bytes(new Uint8Array(e.data)));
    ws.onclose = (e) => { if (this.aberto && this.ws === ws) this.caiu(e); };
  }

  // queda de internet: tenta voltar por 10 segundos; depois continua só com bots
  caiu(e) {
    this.caidoEm ||= performance.now();
    if (!this.owners || e.code === 4001 || performance.now() - this.caidoEm > 10000) return this.sozinho();
    if (++this.tent === 1) this.onAviso?.('Internet oscilou: reconectando…', '#ffd1d1');
    setTimeout(() => { if (this.aberto) this.abre(); }, Math.min(1500, 250 * this.tent));
  }
  sozinho() {
    if (this.perdido) return;
    this.perdido = true;
    this.others = 0;
    clearInterval(this.timer);
    this.owners = Array(this.vagas).fill(this.eu);
    this.ok(!!this.onOwners);
    this.onOwners?.(this.owners);
    this.onAviso?.('Conexão perdida: a partida segue com bots e não conta pontos', '#ffd1d1');
  }

  texto(m) {
    if (m.p != null) {
      const agora = performance.now(), rtt = agora - m.p;
      this.pings.push({ rtt, base: agora - rtt / 2 - m.s * 1000 });
      if (this.pings.length > 10) this.pings.shift();
      const melhor = this.pings.reduce((a, b) => (b.rtt < a.rtt ? b : a));
      this.ms = Math.round(melhor.rtt);
      // acerta o relógio de uma vez no começo e depois só de mansinho
      const erro = melhor.base - this.base;
      this.base += Math.abs(erro) > 400 || this.pings.length < 4 ? erro : erro * 0.2;
      return;
    }
    if (m.q) this.seq = m.q;
    if (m.n != null) this.others = m.n;
    if (m.o) {
      this.owners = m.o;
      if (m.t != null) { this.base = performance.now() - m.t * 1000; this.tent = 0; this.caidoEm = 0; this.pings.length = 0; if (this.fila.length) { const f = this.fila; this.fila = []; this.sendEvents(f); } }
      this.ok(true);
      this.onOwners?.(m.o);
    }
    if (m.pl) this.onPlacar?.(m.pl);
    if (m.f) { this.nulo = !!m.nulo; this.onFim?.(m.f); }
    if (m.r) { this.resultado = m.r; this.onResultado?.(m.r); }
    if (m.e) { if (this.onEvents) this.onEvents(m.e); else this.pend.push(...m.e); }
  }
  // vários aparelhos podem vir num pacote só
  bytes(u) {
    if (!this.onState) return;
    if (u[0] === 1) return this.onState(u);
    for (let o = 1; o + 2 <= u.length;) { const n = u[o] | (u[o + 1] << 8); this.onState(u.subarray(o + 2, o + 2 + n)); o += 2 + n; }
  }
  pega() { const p = this.pend; this.pend = []; if (p.length) this.onEvents?.(p); }

  sendState(b) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(b); }
  sendEvents(list) {
    if (this.perdido) return;
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ e: list }));
    else { this.fila.push(...list.filter((x) => !SOLTOS.has(x[0]))); if (this.fila.length > 400) this.fila.splice(0, 100); }
  }
  close() {
    if (!this.aberto) return;
    this.aberto = false;
    clearInterval(this.timer);
    try { if (this.ws.readyState === 1) this.ws.send('{"x":1}'); this.ws.close(1000); } catch { /* já fechou */ }
  }
}

// ---------------------------------------------------------------- sala ao vivo do Claude (jogo aberto no app)
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
const de64 = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };

// Na sala cada aparelho só mostra um "estado" e o último vale; por isso os eventos dos últimos segundos vão juntos, numerados.
export class SalaLink {
  // canal: { presence(estado), onPeers(fn com [{ sameTab, d }]), leave() }
  constructor(canal, eu, elenco, espera = 0) {
    Object.assign(this, { canal, eu, elenco, base: performance.now() + espera * 1000, nasceu: performance.now(), anel: [], n: 0, visto: new Map(), ultimo: new Map(), some: new Map(), pend: [], others: 0, aberto: true });
    this.gente = elenco.map((e, i) => (e.h ? i : -1)).filter((i) => i >= 0);
    this.presentes = new Set([eu]);
    this.recalcula();
    this.pronto = Promise.resolve(true);
    canal.presence({ i: eu, b: '', e: [] });
    this.solta = canal.onPeers((l) => this.peers(l));
    this.timer = setInterval(() => this.vigia(), 1000);
  }
  now() { return (performance.now() - this.base) / 1000; }
  get idade() { return (performance.now() - this.nasceu) / 1000; }

  peers(lista) {
    const agora = performance.now();
    for (const p of lista) {
      const d = p.d;
      if (!d || p.sameTab || d.i === this.eu || !this.gente.includes(d.i)) continue;
      const marca = d.b + '|' + (d.e?.length ? d.e[d.e.length - 1][0] : '') + '|' + (d.z || 0);
      if (this.ultimo.get(d.i) !== marca) { this.ultimo.set(d.i, marca); this.some.set(d.i, agora); }
      else continue;
      if (!this.presentes.has(d.i)) { this.presentes.add(d.i); this.recalcula(); }
      const antes = this.visto.get(d.i) ?? 0, novos = (d.e || []).filter((x) => x[0] > antes);
      if (novos.length) {
        this.visto.set(d.i, novos[novos.length - 1][0]);
        const ev = novos.map((x) => x[1]);
        if (this.onEvents) this.onEvents(ev); else this.pend.push(...ev);
      }
      if (d.b && this.onState) try { this.onState(de64(d.b)); } catch { /* pacote ruim */ }
    }
  }
  // quem parou de falar por 5 segundos perde o lugar para um bot
  vigia() {
    const agora = performance.now();
    let mudou = false;
    for (const i of [...this.presentes]) if (i !== this.eu && agora - (this.some.get(i) ?? this.nasceu) > 5000) { this.presentes.delete(i); mudou = true; }
    if (mudou) this.recalcula();
  }
  recalcula() {
    const dono = this.gente.find((i) => this.presentes.has(i)) ?? this.eu;
    this.owners = this.elenco.map((e, i) => (e.h && this.presentes.has(i) ? i : dono));
    // no começo ninguém falou ainda: cada pessoa continua dona de si por alguns segundos
    if (this.idade < 8) for (const i of this.gente) this.owners[i] = i;
    this.others = this.idade < 8 ? this.gente.length - 1 : this.presentes.size - 1;
    this.onOwners?.(this.owners);
    if (this.idade < 8 && !this.confere) this.confere = setTimeout(() => this.recalcula(), 8200 - this.idade * 1000);
  }
  pega() { const p = this.pend; this.pend = []; if (p.length) this.onEvents(p); }

  envia(b) {
    const agora = this.now();
    this.anel = this.anel.filter((x) => agora - x[2] < 3);
    while (this.anel.length && JSON.stringify(this.anel).length > 1900) { const i = this.anel.findIndex((x) => SOLTOS.has(x[1][0])); this.anel.splice(i < 0 ? 0 : i, 1); }
    if (b) this.b = b64(b);
    this.canal.presence({ i: this.eu, b: this.b || '', e: this.anel.map((x) => [x[0], x[1]]), z: this.z || 0 });
  }
  vivo() { if (this.aberto) { this.z = (this.z || 0) + 1; this.b = ''; this.envia(); } }
  sendState(b) { if (this.aberto) this.envia(b); }
  sendEvents(list) {
    if (!this.aberto) return;
    if (list.some((e) => e[0] === 'b')) this.anel = this.anel.filter((x) => x[1][0] !== 'b'); // do chefão só o último estado interessa
    for (const ev of list) this.anel.push([++this.n, ev, this.now()]);
    this.envia();
  }
  close() {
    if (!this.aberto) return;
    this.aberto = false;
    clearInterval(this.timer); clearTimeout(this.confere);
    this.solta?.();
    this.canal.leave();
  }
}
