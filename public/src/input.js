// Teclado + mouse no PC e botões + joystick no celular (com modo paisagem girado).
export class Input {
  constructor(layer, canvas) {
    this.layer = layer;
    this.canvas = canvas;
    this.enabled = false;
    this.rotated = false;
    this.sens = 1;
    this.keys = new Set();
    this.edges = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.fire = false;
    this.aim = false;
    this.crouch = false;
    this.joy = { x: 0, y: 0 };
    this.pointers = new Map();
    this.touch = matchMedia('(pointer: coarse)').matches;
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.touch) { this.touch = true; document.body.classList.add('touch'); }
    }, true);
    this.locked = false;
    this.hadLock = false;
    this.mouseX = null;
    this.onLockLost = null;
    this.bind();
  }

  press(name) { this.edges.add(name); }
  take(name) { return this.edges.delete(name); }

  reset() {
    this.keys.clear();
    this.edges.clear();
    this.fire = this.aim = this.crouch = this.impulso = this.sobe = this.desce = false;
    this.lookX = this.lookY = 0;
    this.joy.x = this.joy.y = 0;
    this.pointers.clear();
    this.paintJoy(null);
  }

  // coordenadas do jogo (o layout pode estar girado 90° no celular em pé)
  point(e) {
    return this.rotated ? { x: e.clientY, y: window.innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
  }

  lock() {
    if (this.touch || document.pointerLockElement === this.canvas) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch { /* sem captura de mouse: o olhar segue o cursor */ }
  }
  unlock() {
    this.hadLock = false;
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* nada */ }
  }

  bind() {
    const KEYS = { Space: 'jump', KeyR: 'reload', KeyE: 'use', KeyF: 'use', KeyQ: 'heal', KeyH: 'heal', Digit1: 's0', Digit2: 's1', Digit3: 's2', Digit4: 's3', Digit5: 's-1', KeyX: 's-1', KeyM: 'map', Tab: 'map', KeyP: 'pause', Escape: 'pause', KeyB: 'dance', KeyG: 'ability', KeyV: 'wall', KeyT: 'healnext', KeyZ: 'fala', KeyL: 'corda', KeyN: 'mochila', KeyI: 'mochila', Enter: 'launch' };
    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyC') this.crouch = !this.crouch;
      if (KEYS[e.code]) this.press(KEYS[e.code]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fire = this.aim = false; });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.touch) return;
      e.preventDefault();
      const was = document.pointerLockElement === this.canvas;
      this.lock();
      if (e.button === 0) this.fire = true;
      if (e.button === 2) this.aim = true;
      if (!was) this.mouseX = e.clientX;
    });
    addEventListener('mouseup', (e) => {
      if (this.touch) return;
      if (e.button === 0) this.fire = false;
      if (e.button === 2) this.aim = false;
    });
    addEventListener('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || this.touch) return;
      this.lookX += (e.movementX || 0) * 0.0023 * this.sens;
      this.lookY += (e.movementY || 0) * 0.0021 * this.sens;
      this.mouseX = document.pointerLockElement ? null : e.clientX;
    });
    addEventListener('wheel', (e) => { if (this.enabled) this.press(e.deltaY > 0 ? 'next' : 'prev'); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.locked) this.hadLock = true;
      else if (this.hadLock && this.enabled && this.onLockLost) { this.hadLock = false; this.onLockLost(); }
    });

    const down = (e) => {
      if (!this.enabled || e.pointerType === 'mouse' && !this.touch) return;
      this.touch = true;
      e.preventDefault();
      const p = this.point(e);
      const btn = e.target.closest('[data-btn]');
      const W = this.layer.clientWidth;
      let role;
      if (btn) {
        role = btn.dataset.btn;
        btn.classList.add('down');
        if (role === 'fire') this.fire = true;
        else if (role === 'impulso' || role === 'sobe' || role === 'desce') this[role] = true;
        else if (role === 'aim') { this.aim = !this.aim; btn.classList.toggle('on', this.aim); }
        else if (role === 'crouch') { this.crouch = !this.crouch; btn.classList.toggle('on', this.crouch); }
        else this.press(role);
      } else if (p.x < W * 0.44 && ![...this.pointers.values()].some((v) => v.role === 'joy')) role = 'joy';
      else role = 'look';
      const info = { role, x: p.x, y: p.y, ox: p.x, oy: p.y, btn };
      this.pointers.set(e.pointerId, info);
      try { this.layer.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
      if (role === 'joy') this.paintJoy(info);
    };
    const move = (e) => {
      const info = this.pointers.get(e.pointerId);
      if (!info) return;
      e.preventDefault();
      const p = this.point(e);
      if (info.role === 'joy') {
        const R = 56;
        let dx = p.x - info.ox, dy = p.y - info.oy;
        const l = Math.hypot(dx, dy);
        if (l > R * 1.5) { info.ox += (dx / l) * (l - R * 1.5); info.oy += (dy / l) * (l - R * 1.5); dx = p.x - info.ox; dy = p.y - info.oy; }
        const m = Math.hypot(dx, dy);
        const k = m > R ? R / m : 1;
        this.joy.x = (dx * k) / R;
        this.joy.y = (-dy * k) / R;
        info.x = info.ox + dx * k;
        info.y = info.oy + dy * k;
        this.paintJoy(info);
      } else if (info.role === 'look' || info.role === 'fire' || info.role === 'impulso' || info.role === 'sobe' || info.role === 'desce') {
        this.lookX += (p.x - info.x) * 0.0062 * this.sens;
        this.lookY += (p.y - info.y) * 0.0048 * this.sens;
        info.x = p.x;
        info.y = p.y;
      }
    };
    const up = (e) => {
      const info = this.pointers.get(e.pointerId);
      if (!info) return;
      this.pointers.delete(e.pointerId);
      if (info.btn) info.btn.classList.remove('down');
      if (info.role === 'fire') this.fire = false;
      if (info.role === 'impulso' || info.role === 'sobe' || info.role === 'desce') this[info.role] = false;
      if (info.role === 'joy') { this.joy.x = this.joy.y = 0; this.paintJoy(null); }
    };
    this.layer.addEventListener('pointerdown', down);
    this.layer.addEventListener('pointermove', move);
    this.layer.addEventListener('pointerup', up);
    this.layer.addEventListener('pointercancel', up);
  }

  paintJoy(info) {
    const base = document.getElementById('joy');
    if (!base) return;
    const knob = base.firstElementChild;
    if (!info) {
      base.classList.remove('live');
      base.style.left = base.style.top = '';
      knob.style.transform = '';
      return;
    }
    base.classList.add('live');
    base.style.left = info.ox - 62 + 'px';
    base.style.top = info.oy - 62 + 'px';
    knob.style.transform = `translate(${info.x - info.ox}px, ${info.y - info.oy}px)`;
  }

  // vetor de movimento (x = direita, y = frente)
  move() {
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    let sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    if (this.joy.x || this.joy.y) {
      x = this.joy.x;
      y = this.joy.y;
      sprint = Math.hypot(x, y) > 0.93 && y > 0.55;
    }
    return { x, y, sprint };
  }

  // consome o giro acumulado; sem captura do mouse, as bordas da tela continuam girando
  look(dt) {
    let x = this.lookX;
    const y = this.lookY;
    this.lookX = this.lookY = 0;
    if (!this.touch && this.enabled && !this.locked && this.mouseX != null) {
      const u = this.mouseX / window.innerWidth;
      if (u < 0.06) x -= dt * 2.2;
      else if (u > 0.94) x += dt * 2.2;
    }
    return { x, y };
  }
}
