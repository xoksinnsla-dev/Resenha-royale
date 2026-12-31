// Animações procedurais: andar, correr, pular, agachar, empunhar armas (IK), recuo, recarga, morte, paraquedas e dancinhas.
import { PASSOS } from './danca.js';
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const ss = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);

const UP_LEN = 0.23, LO_LEN = 0.215;
const LT = 0.25, LS = 0.275, HIP = 0.64, ANKLE = 0.115; // coxa, canela, altura do quadril e do tornozelo

function basisQuat(finger, thumb) {
  const f = finger.clone().normalize();
  const t = thumb.clone().addScaledVector(f, -thumb.dot(f)).normalize();
  const n = new THREE.Vector3().crossVectors(f, t);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, t, n));
}
// orientação da mão relativa à arma = alvo * inverso(pose de descanso)
export const handQ = (side, finger, thumb) => basisQuat(finger, thumb)
  .multiply(basisQuat(V(side === 'R' ? -1 : 1, 0, 0), V(0, 0, 1)).invert());

const HOLDS = {
  rifle: {
    pos: V(-0.075, 0.07, 0.185), rot: new THREE.Euler(0, 0, 0), twist: -0.28,
    qR: handQ('R', V(0.42, -0.2, 0.86), V(0.1, 1, 0.15)),
    qL: handQ('L', V(-0.82, 0.08, 0.55), V(0.35, 0.25, 0.9)),
    left: V(0.012, 0.012, 0.19),
  },
  pistol: {
    pos: V(-0.035, 0.12, 0.34), rot: new THREE.Euler(0, 0, 0), twist: -0.08,
    qR: handQ('R', V(0.22, -0.12, 0.96), V(0.05, 1, 0.1)),
    qL: handQ('L', V(-0.55, 0.0, 0.84), V(0.15, 0.9, 0.4)),
    left: V(0.038, -0.028, 0.0),
  },
};
// corpo largo demais para as duas mãos: segura a arma só com a direita, ao lado do corpo
const ONE = {
  rifle: { ...HOLDS.rifle, twist: 0, pos: V(-0.455, 0.09, 0.27) },
  pistol: { ...HOLDS.pistol, twist: 0, pos: V(-0.44, 0.10, 0.36) },
};
const POLE_R = V(-0.6, -0.55, -0.25), POLE_L = V(0.55, -0.75, -0.05);

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _v = V(0, 0, 0), _S = V(0, 0, 0), _T = V(0, 0, 0), _E = V(0, 0, 0), _d = V(0, 0, 0), _p = V(0, 0, 0);

export class Animator {
  constructor(char) {
    this.c = char;
    this.b = char.bones;
    this.one = this.canhoto = char.id === 'choraxx';
    this.holder = new THREE.Object3D();
    this.b.chest.add(this.holder);
    this.rest = {};
    for (const [n, bone] of Object.entries(this.b)) this.rest[n] = bone.position.clone();
    this.phase = Math.random() * 6;
    this.t = Math.random() * 20;
    this.move = 0; this.run = 0; this.crouch = 0; this.air = 0; this.armed = 0;
    this.kick = 0; this.kickRoll = 0; this.hit = 0; this.land = 0; this.wasGround = true;
    this.switchT = 1; this.punchT = 1; this.punchSide = 1;
    this.hipYaw = 0; this.pitch = 0; this.aim = 0;
    this.ax = 0; this.az = 0; this.turn = 0; this.look = 0; this.sway = 0; this.tired = 0; this.br = Math.random() * 6; this.stride = 1; this.gl = 0; this.gr = 0;
  }
  fire(k = 1) {
    this.kick = Math.min(1.7, this.kick * 0.35 + k);
    this.kickRoll = (Math.random() - 0.5) * k;
  }
  punch() { this.punchT = 0; this.punchSide *= -1; }
  hurt() { this.hit = 1; }
  draw() { this.switchT = 0; }

  reset() {
    for (const [n, bone] of Object.entries(this.b)) {
      bone.quaternion.identity();
      bone.position.copy(this.rest[n]);
    }
  }

  // coloca o tornozelo num ponto (à frente z, acima y, medidos a partir do quadril) dobrando o joelho
  leg(S, y, z, pitch, splay = 0) {
    const b = this.b, hx = b.hips.rotation.x;
    const D = clamp(Math.hypot(y, z), 0.07, LT + LS - 0.003);
    const phi = Math.atan2(-z, -y);
    const th = phi - Math.acos(clamp((LT * LT + D * D - LS * LS) / (2 * LT * D), -1, 1));
    const kn = Math.PI - Math.acos(clamp((LT * LT + LS * LS - D * D) / (2 * LT * LS), -1, 1));
    const side = S === 'L' ? 1 : -1;
    b['thigh' + S].rotation.set(th - hx, 0, side * (0.015 + splay));
    b['shin' + S].rotation.set(kn, 0, 0);
    b['foot' + S].rotation.set(clamp(pitch - th - kn, -1.2, 1.2), 0, -side * (0.015 + splay));
  }
  // pé num ponto acima do chão (altura e frente em metros), para as cenas
  foot(S, up, z, pitch = 0, splay = 0) { this.leg(S, ANKLE + up - this.hipY(), z, pitch, splay); }
  hipY() { return HIP + this.b.hips.position.y - this.rest.hips.y; }

  // s: {mode, speed, dirX, dirZ, onGround, vy, crouching, sprint, weapon, aiming, aimPitch, reload, deadTime, emote, emoteTime,
  //     ax, az (aceleração no corpo), feet (giro dos pés), turning, look, yawRate, gl, gr (chão sob cada pé)}
  update(dt, s) {
    this.t += dt;
    this.reset();
    this.one = this.canhoto || !!s.umaMao;
    const b = this.b;
    this.kick *= Math.exp(-dt * 13);
    this.hit *= Math.exp(-dt * 7);
    this.land *= Math.exp(-dt * 7);
    this.switchT = Math.min(1, this.switchT + dt * 3.2);
    this.punchT = Math.min(1, this.punchT + dt * 3.6);

    if (s.mode === 'dead') return this.poseDead(s);
    if (s.mode === 'skydive') return this.poseSkydive(s);
    if (s.mode === 'parachute') return this.poseChute(s);
    if (s.emote) return this.poseEmote(s.emote, s.emoteTime || 0);

    const speed = s.speed || 0;
    this.move = damp(this.move, clamp(speed / 1.4, 0, 1), 11, dt);
    this.run = damp(this.run, ss(speed, 2.6, 5.6), 7, dt);
    this.crouch = damp(this.crouch, s.crouching ? 1 : 0, 11, dt);
    this.air = damp(this.air, s.onGround === false ? 1 : 0, 13, dt);
    if (s.onGround !== false && !this.wasGround) this.land = clamp(-(this.fallV || 0) / 8, 0.35, 1.35);
    if (s.onGround === false) this.fallV = s.vy || 0;
    this.wasGround = s.onGround !== false;
    this.armed = damp(this.armed, s.weapon ? 1 : 0, 14, dt);
    this.pitch = damp(this.pitch, s.aimPitch || 0, 20, dt);
    this.aim = damp(this.aim, s.aiming ? 1 : 0, 14, dt);
    this.ax = damp(this.ax, clamp(s.ax || 0, -14, 14), 7, dt);
    this.az = damp(this.az, clamp(s.az || 0, -16, 16), 7, dt);
    this.turn = damp(this.turn, s.turning ? 1 : 0, 10, dt);
    this.look = damp(this.look, s.look || 0, 8, dt);
    this.sway = damp(this.sway, clamp(s.yawRate || 0, -6, 6), 9, dt);
    // fôlego: quem corre muito respira mais fundo
    this.tired = clamp(this.tired + dt * (speed > 6 ? 0.16 : -0.12), 0, 1);
    this.br += dt * lerp(2.1, 5.2, this.tired);

    // direção do movimento em relação ao corpo
    let ang = speed > 0.2 ? Math.atan2(s.dirX || 0, s.dirZ ?? 1) : 0;
    let back = 1;
    if (Math.abs(ang) > 1.9) { ang = ang - Math.sign(ang) * Math.PI; back = -1; }
    this.hipYaw = damp(this.hipYaw, clamp(ang, -1.1, 1.1) * this.move * (1 - this.air), 10, dt);
    const feetYaw = (s.feet || 0) * (1 - this.move) * (1 - this.air);
    const hipYaw = this.hipYaw + feetYaw;

    const sl = (this.slide = damp(this.slide || 0, s.slide ? 1 : 0, s.slide ? 16 : 9, dt));
    const m = this.move * (1 - this.air) * (1 - sl), r = this.run, cr = this.crouch * (1 - sl);
    // passada proporcional à velocidade: o pé que está no chão não escorrega
    this.stride = clamp(0.62 + speed * 0.22, 0.8, 2.15) * lerp(1, 0.82, cr);
    const travel = lerp(0.48, 0.58, r) * lerp(1, 0.85, cr);
    const duty = clamp(travel / this.stride, 0.24, 0.62);
    this.phase += ((dt * speed) / this.stride) * Math.PI * 2 * back + this.turn * (1 - this.move) * dt * 9;
    const ph = this.phase, uL = (ph / (Math.PI * 2) + 0.75) % 1;
    const legL = Math.cos(((uL + 1) % 1) * Math.PI * 2); // 1 = perna esquerda à frente

    // quadril: sobe e desce com o apoio, desloca para a perna que segura o peso
    const cyc = Math.cos(4 * Math.PI * (uL - duty / 2));
    const br = Math.sin(this.br) * lerp(0.005, 0.013, this.tired) * (1 - m * 0.7);
    const gl = s.gl || 0, gr = s.gr || 0;
    this.gl = damp(this.gl, gl, 14, dt); this.gr = damp(this.gr, gr, 14, dt);
    b.hips.position.y += -0.012 - 0.05 * r * m - 0.02 * m + cyc * m * lerp(0.013, -0.036, r) - 0.2 * cr - 0.13 * this.land + br * 0.5
      - 0.02 * this.turn + clamp(Math.min(this.gl, this.gr), -0.2, 0.02) * (1 - this.air) - 0.03 * this.armed * (1 - m) * (1 - cr);
    if (sl > 0.01) { b.hips.position.y -= 0.42 * sl; b.hips.position.z -= 0.12 * sl; }
    b.hips.position.z += -0.03 * cr;
    b.hips.position.x += Math.cos(2 * Math.PI * (uL - duty / 2)) * 0.02 * m * (1 - r * 0.6);
    b.hips.rotation.set(0.07 * r * m, hipYaw - legL * lerp(0.13, 0.2, r) * m, -Math.cos(2 * Math.PI * (uL - duty / 2)) * 0.05 * m * (1 - r * 0.5));

    // o corpo todo pende na arrancada, na freada e nas curvas
    const tilt = (1 - this.air * 0.7) * (1 - this.armed * 0.45);
    b.root.rotation.set(clamp(this.az * 0.014, -0.16, 0.17) * tilt, 0, clamp(-this.ax * 0.017, -0.2, 0.2) * tilt);

    // pernas: pé apoiado, impulso, joelho sobe e volta para pisar
    const H = this.hipY(), rising = clamp((s.vy || 0) / 5, -1, 1), falling = clamp(-(s.vy || 0) / 9, 0, 1);
    for (const [S, off, side] of [['L', 0, 1], ['R', 0.5, -1]]) {
      const u = (((uL + off) % 1) + 1) % 1;
      const F = travel * lerp(0.42, 0.36, r), Bk = F - travel;
      let z, up, pitch;
      if (u < duty) {
        const q = u / duty;
        z = F - travel * q;
        pitch = -0.32 * (1 - ss(q, 0, 0.22)) * (1 - r * 0.55) + lerp(0.55, 0.85, r) * ss(q, 0.52, 1);
        up = Math.max(0, Math.sin(Math.max(0, pitch))) * 0.13;
      } else {
        const v = (u - duty) / (1 - duty);
        z = lerp(Bk, F, ss(v, 0.02, 0.92)) + Math.sin(v * Math.PI) * 0.05 * r;
        up = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 1.15) * lerp(0.085, 0.27, r) * lerp(1, 0.75, cr) + 0.09 * (1 - ss(v, 0, 0.3)) * lerp(0.6, 1, r);
        pitch = lerp(lerp(0.6, 0.95, r), -0.3 * (1 - r * 0.5), ss(v, 0.1, 0.85));
      }
      // parado: base firme; agachado: um pé à frente e o outro na ponta
      const base = side > 0 ? 0.05 * this.armed + 0.1 * cr : -0.05 * this.armed - 0.13 * cr;
      const heel = side < 0 ? 0.75 * cr : 0;
      const stepUp = this.turn * (1 - m) * Math.max(0, Math.sin(ph * 1 + (side > 0 ? 0 : Math.PI))) * 0.09;
      z = lerp(base, z, m);
      up = lerp(Math.sin(heel) * 0.12 + stepUp, up, m) + (side > 0 ? this.gl : this.gr) * (1 - this.air);
      pitch = lerp(heel, pitch, m);
      this.leg(S, ANKLE + up - H, z, pitch, 0.02 * cr + 0.035 * this.armed * (1 - m));
      if (this.air > 0.01) {
        // no ar: recolhe as pernas ao subir e estica para receber o chão
        const th = side > 0 ? lerp(-1.0, -0.42, falling) - 0.12 * rising : lerp(-0.25, -0.12, falling) - 0.15 * rising;
        const kn = side > 0 ? lerp(1.45, 0.62, falling) : lerp(0.95, 0.42, falling) + 0.15 * rising;
        const T = b['thigh' + S].rotation, N = b['shin' + S].rotation, O = b['foot' + S].rotation;
        T.x = lerp(T.x, th, this.air); N.x = lerp(N.x, kn, this.air); O.x = lerp(O.x, lerp(0.45, -0.1, falling), this.air);
      }
    }

    if (sl > 0.01) { // deslizando: uma perna esticada na frente, a outra dobrada por baixo
      const L = (n, x, y, z) => { const R = b[n].rotation; R.set(lerp(R.x, x, sl), lerp(R.y, y, sl), lerp(R.z, z, sl)); }, tr = Math.sin(this.t * 34) * 0.02;
      L('thighL', -1.42 + tr, 0, 0.1); L('shinL', 0.12, 0, 0); L('footL', -0.25, 0, 0);
      L('thighR', -1.62, 0.25, -0.5); L('shinR', 2.05, 0, 0); L('footR', 0.5, 0, 0);
      b.hips.rotation.x = lerp(b.hips.rotation.x, 0, sl);
    }

    // tronco: contragira em relação ao quadril e absorve o impacto
    const lean = 0.04 * m + 0.2 * r * m + 0.38 * cr - 0.42 * sl + 0.2 * this.land - 0.1 * this.air * clamp((s.vy || 0) / 6, -1, 1);
    const armedK = this.armed;
    const hold = s.weapon ? (this.one ? ONE : HOLDS)[s.weapon.hold] : null;
    const twist = hold ? hold.twist : 0;
    this.leanNow = lean + 0.05 * r * m;
    const counter = legL * lerp(0.2, 0.34, r) * m * (1 - armedK * 0.6);
    b.spine.rotation.set(lean * 0.55 - this.hit * 0.09, -hipYaw * 0.55 + counter * 0.55, -b.hips.rotation.z * 0.7);
    b.chest.rotation.set(lean * 0.45 + br * 2.2 - this.pitch * 0.32 * armedK - this.kick * 0.055 - this.hit * 0.08,
      -hipYaw * 0.45 + counter * 0.6 + twist * armedK,
      this.kickRoll * this.kick * 0.04 - b.hips.rotation.z * 0.3);
    b.neck.rotation.set(-lean * 0.5, -twist * armedK * 0.4 + this.look * 0.4, 0);
    const look = (1 - m) * (1 - armedK) * (1 - Math.min(1, Math.abs(this.look) * 2));
    b.head.rotation.set(-lean * 0.35 - this.pitch * 0.45 + Math.sin(this.t * 0.7) * 0.04 * look - this.kick * 0.03 - this.hit * 0.15 + cyc * 0.02 * r * m,
      -twist * armedK * 0.55 - counter * 0.7 + this.look * 0.6 + Math.sin(this.t * 0.43) * 0.25 * look * ss(Math.sin(this.t * 0.19), 0.2, 0.8),
      Math.sin(this.t * 1.3) * 0.02 * look - b.root.rotation.z * 0.6);

    // braços
    const swing = legL * lerp(0.5, 1.02, r) * m;
    const free = 1 - armedK;
    if (free > 0.001 || this.one) {
      const airUp = this.air;
      for (const [S, side] of [['L', 1], ['R', -1]]) {
        const sw = side * swing;
        const down = lerp(1.24 - 0.1 * r - br * 1.5, lerp(0.75, 0.3, falling), airUp);
        const armRot = new THREE.Euler(sw * 0.9 - 0.25 * cr - 0.2 * airUp, 0, -side * down);
        const elbow = lerp(0.2, 1.3, r * m) + 0.35 * cr + 0.35 * airUp + Math.max(0, -sw) * 0.35 + 0.25 * this.land;
        b['arm' + S].rotation.copy(armRot);
        // cotovelo dobra pra frente
        b['fore' + S].rotation.set(-0.0, side * -elbow * 1.0, 0, 'XYZ');
        _q.setFromAxisAngle(V(1, 0, 0), -elbow);
        _q2.copy(b['arm' + S].quaternion).invert();
        b['fore' + S].quaternion.copy(_q2.clone().multiply(_q).multiply(b['arm' + S].quaternion));
        b['hand' + S].rotation.set(0, side * -0.15, side * 0.08);
      }
      if (this.punchT < 1) this.posePunch();
    }

    // empunhadura com IK
    if (hold && armedK > 0.001) {
      this.placeWeapon(s, hold);
      this.b.chest.updateWorldMatrix(true, false);
      this.holder.updateWorldMatrix(false, false);
      this.holderPoint(_v.set(0, 0, 0), _T);
      const hq = new THREE.Quaternion();
      this.holder.getWorldQuaternion(hq);
      const qr = hq.clone().multiply(hold.qR);
      const tR = _T.clone().addScaledVector(V(-1, 0, 0).applyQuaternion(qr), -0.062);
      this.solveArm('R', tR, POLE_R, qr, armedK);
      if (this.one) return;
      // mão esquerda (com recarga)
      let left = hold.left.clone();
      if (s.weapon.left) left.copy(s.weapon.left);
      if (s.reload != null) {
        const u = s.reload;
        const mag = V(0.02, -0.1, 0.09), belt = V(0.2, -0.28, -0.02);
        const k1 = ss(u, 0.05, 0.25), k2 = ss(u, 0.3, 0.48), k3 = ss(u, 0.55, 0.72), k4 = ss(u, 0.82, 0.98);
        left.lerp(mag, k1).lerp(belt, k2).lerp(mag, k3).lerp(s.weapon.left || hold.left, k4);
      }
      const ql = hq.clone().multiply(hold.qL);
      const tL = this.holderPoint(left, V(0, 0, 0)).addScaledVector(V(1, 0, 0).applyQuaternion(ql), -0.06);
      this.solveArm('L', tL, POLE_L, ql, armedK);
    }
  }

  holderPoint(local, out) { return out.copy(local).applyMatrix4(this.holder.matrixWorld); }

  placeWeapon(s, hold) {
    const h = this.holder;
    const kk = this.kick * (s.weapon.kick || 1);
    const sw = 1 - this.switchT;
    const rl = s.reload != null ? Math.sin(Math.PI * clamp(s.reload * 1.05, 0, 1)) : 0;
    const rls = ss(rl, 0, 0.7);
    const bobX = Math.sin(this.phase) * 0.012 * this.move, bobY = Math.abs(Math.cos(this.phase)) * 0.016 * this.move;
    const lowered = this.run * this.move * (s.sprint ? 1 : 0) * (1 - ss(this.kick, 0, 0.2));
    const pos = hold.pos.clone();
    pos.x += bobX + this.aim * 0.03 - 0.02 * lowered;
    pos.y += bobY - 0.2 * sw + this.aim * 0.05 - 0.06 * lowered;
    pos.z += -0.075 * kk - 0.04 * lowered;
    // gira em torno do peito conforme a mira vertical
    const pitch = -this.pitch * 0.68;
    const pivot = this.one ? V(-0.385, 0.07, 0) : V(-0.04, 0.18, 0);
    pos.sub(pivot).applyAxisAngle(V(1, 0, 0), pitch).add(pivot);
    pos.y += Math.sin(this.br) * 0.004 * (1 - this.aim) - this.land * 0.05;
    h.position.copy(pos);
    // compensa a inclinação do tronco para a arma continuar apontada
    const rx = pitch - (this.leanNow || 0) - 0.2 * kk + 0.55 * rls + 0.95 * sw + 0.5 * lowered + 0.02 * Math.sin(this.t * 1.7);
    const ry = -hold.twist + 0.55 * lowered + 0.25 * rls - this.sway * 0.035 * (1 - this.aim * 0.6);
    const rz = this.kickRoll * this.kick * 0.12 - 0.45 * rls + this.sway * 0.02;
    h.rotation.set(rx, ry, rz, 'YXZ');
  }

  solveArm(side, target, poleOffset, handWorldQ, weight) {
    const arm = this.b['arm' + side], fore = this.b['fore' + side], hand = this.b['hand' + side];
    const chest = this.b.chest;
    arm.updateWorldMatrix(false, false);
    arm.matrixWorld.decompose(_S, _q, _v);
    chest.matrixWorld.decompose(_v, _qi, _p);
    const parentQ = _qi.clone();
    _d.subVectors(target, _S);
    const len = clamp(_d.length(), Math.abs(UP_LEN - LO_LEN) + 0.02, UP_LEN + LO_LEN - 0.002);
    _d.normalize();
    const cosA = clamp((UP_LEN * UP_LEN + len * len - LO_LEN * LO_LEN) / (2 * UP_LEN * len), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    _p.copy(poleOffset).applyQuaternion(this.c.group.quaternion);
    _p.addScaledVector(_d, -_p.dot(_d)).normalize();
    _E.copy(_S).addScaledVector(_d, UP_LEN * cosA).addScaledVector(_p, UP_LEN * sinA);
    const bind = V(side === 'R' ? -1 : 1, 0, 0);
    const up = _E.clone().sub(_S).normalize().applyQuaternion(parentQ.clone().invert());
    const qArm = new THREE.Quaternion().setFromUnitVectors(bind, up);
    const armW = parentQ.clone().multiply(qArm);
    const lo = _S.clone().addScaledVector(_d, len).sub(_E).normalize().applyQuaternion(armW.clone().invert());
    const qFore = new THREE.Quaternion().setFromUnitVectors(bind, lo);
    const foreW = armW.clone().multiply(qFore);
    const qHand = foreW.clone().invert().multiply(handWorldQ);
    if (weight >= 0.999) {
      arm.quaternion.copy(qArm); fore.quaternion.copy(qFore); hand.quaternion.copy(qHand);
    } else {
      arm.quaternion.slerp(qArm, weight); fore.quaternion.slerp(qFore, weight); hand.quaternion.slerp(qHand, weight);
    }
  }

  posePunch() {
    const u = this.punchT;
    const ext = u < 0.35 ? ss(u, 0, 0.35) : 1 - ss(u, 0.35, 1);
    const S = this.punchSide > 0 ? 'R' : 'L';
    const side = S === 'R' ? -1 : 1;
    const arm = this.b['arm' + S], fore = this.b['fore' + S];
    const q = new THREE.Quaternion().setFromUnitVectors(V(side, 0, 0), V(-side * 0.25, -0.1, 1).normalize());
    arm.quaternion.slerp(q, Math.max(ext, 0.35 * (1 - ss(u, 0.6, 1))));
    fore.quaternion.slerp(new THREE.Quaternion(), ext);
    this.b.chest.rotation.y += -side * 0.45 * ext;
  }

  // cai para o lado oposto ao tiro: primeiro os joelhos cedem, depois o corpo tomba e assenta
  poseDead(s) {
    const b = this.b, t = s.deadTime || 0, kind = s.fall || 0;
    const give = ss(t, 0, 0.28), u = clamp((t - 0.12) / 0.62, 0, 1), e = u * u * (1.6 - 0.6 * u);
    const q = t - 0.74, settle = q > 0 ? Math.max(0, Math.sin(q * 13)) * Math.exp(-q * 7) : 0;
    const flop = q > 0 ? Math.exp(-q * 6) : 1;
    const dir = kind === 1 ? 1 : -1, soft = give * (1 - e);
    b.hips.position.y -= 0.17 * soft;
    this.foot('L', 0, 0.06 * soft, 0.2 * soft, 0.12 * e);
    this.foot('R', 0, -0.1 * soft, 0.5 * soft, 0.06 * e);
    if (kind < 2) {
      b.root.rotation.set((Math.PI / 2) * e * dir, 0.12 * e, 0);
      b.root.position.y += (kind ? 0.2 : 0.17) * e + settle * 0.06;
      b.root.position.z += 0.2 * e * dir;
    } else {
      const sd = kind === 2 ? 1 : -1;
      b.root.rotation.set(0.15 * e, 0, (Math.PI / 2) * e * sd * 0.96);
      b.root.position.y += 0.25 * e + settle * 0.05;
      b.root.position.x += -0.15 * e * sd;
      b.thighL.rotation.x -= 0.55 * e; b.shinL.rotation.x += 0.8 * e;
      b.thighR.rotation.x -= 0.2 * e; b.shinR.rotation.x += 0.5 * e;
    }
    // braços e cabeça chegam atrasados, como peso solto
    const late = ss(t, 0.3, 0.95), wild = Math.sin(clamp(t / 0.8, 0, 1) * Math.PI);
    if (kind === 1) {
      b.armL.rotation.set(-1.9 * wild * 0.5, -0.3 * late, lerp(-1.2, 0.55, late)); b.armR.rotation.set(-1.4 * wild * 0.5, 0.2 * late, lerp(1.2, -0.25, late));
      b.foreL.rotation.set(0, -1.1 * late, 0.2); b.foreR.rotation.set(0, 0.7 * late, 0);
      b.head.rotation.set(-0.25 * wild, 0.75 * late, 0);
    } else {
      b.armL.rotation.set(-0.2 * late - 0.9 * wild, 0, lerp(-1.2, -0.25, late)); b.armR.rotation.set(-0.35 * late - 0.7 * wild, 0, lerp(1.2, kind ? 0.75 : 0.05, late));
      b.foreL.rotation.set(0, -0.6 * late - 0.6 * wild, 0); b.foreR.rotation.set(0, 0.8 * late + 0.5 * wild, 0);
      b.head.rotation.set(0.45 * wild - settle * 0.15, 0.55 * late, 0);
    }
    b.spine.rotation.x = 0.35 * soft + 0.1 * flop * wild;
    b.chest.rotation.x = 0.2 * soft;
  }

  poseSkydive(s) {
    const b = this.b, t = this.t;
    const f = Math.sin(t * 11) * 0.05;
    b.root.position.y += 0.6;
    b.root.rotation.set(1.25 + Math.sin(t * 1.7) * 0.06, 0, Math.sin(t * 1.1) * 0.08);
    b.root.position.z += -0.75;
    b.head.rotation.set(-0.75, 0, 0);
    b.neck.rotation.set(-0.3, 0, 0);
    b.armL.rotation.set(0.1, -0.45 + f, 0.35 + f);
    b.armR.rotation.set(0.1, 0.45 - f, -0.35 - f);
    b.foreL.rotation.set(0, -0.7, 0.2);
    b.foreR.rotation.set(0, 0.7, -0.2);
    b.thighL.rotation.set(-0.25 + f, 0, 0.3);
    b.thighR.rotation.set(-0.25 - f, 0, -0.3);
    b.shinL.rotation.set(0.9 + f, 0, 0);
    b.shinR.rotation.set(0.9 - f, 0, 0);
  }

  poseChute(s) {
    const b = this.b, t = this.t;
    const sway = Math.sin(t * 1.6);
    b.hips.rotation.set(0.08, 0, sway * 0.05);
    b.head.rotation.set(0.15, Math.sin(t * 0.6) * 0.3, 0);
    for (const [S, side] of [['L', 1], ['R', -1]]) {
      const q = new THREE.Quaternion().setFromUnitVectors(V(side, 0, 0), V(side * 0.55, 0.82, 0.05).normalize());
      b['arm' + S].quaternion.copy(q);
      b['fore' + S].rotation.set(0, 0, side * 0.55);
      b['thigh' + S].rotation.set(-0.35 + Math.sin(t * 2.3 + side) * 0.14, 0, side * 0.07);
      b['shin' + S].rotation.set(0.55 + Math.sin(t * 2.3 + side + 1) * 0.18, 0, 0);
      b['foot' + S].rotation.set(0.25, 0, 0);
    }
  }

  // dancinhas do lobby e da vitória
  poseEmote(name, t) {
    const b = this.b;
    const set = (bn, x, y = 0, z = 0) => b[bn].rotation.set(x, y, z);
    const aim = (S, x, y, z) => {
      const side = S === 'R' ? -1 : 1;
      b['arm' + S].quaternion.setFromUnitVectors(V(side, 0, 0), V(x * side, y, z).normalize());
    };
    // flexão do antebraço em direção a um vetor do mundo (aproximado)
    const bend = (S, x, y, z) => {
      const side = S === 'R' ? -1 : 1;
      const inv = b['arm' + S].quaternion.clone().invert();
      const d = V(x * side, y, z).normalize().applyQuaternion(inv);
      b['fore' + S].quaternion.setFromUnitVectors(V(side, 0, 0), d);
    };
    const beat = t * Math.PI * 2 * 2.1;
    if (PASSOS[name]) PASSOS[name](b, t, { set, aim, bend, beat });
    else if (name === 'samba') {
      const s1 = Math.sin(beat), s2 = Math.sin(beat * 0.5);
      b.hips.position.y += -0.05 - Math.abs(s1) * 0.035;
      b.hips.position.x += s2 * 0.05;
      set('hips', 0, s2 * 0.3, s1 * 0.13);
      set('spine', 0.08, -s2 * 0.2, -s1 * 0.1);
      set('chest', 0, -s2 * 0.2, -s1 * 0.05);
      set('head', 0, s2 * 0.2, s1 * 0.08);
      for (const [S, side] of [['L', 1], ['R', -1]]) {
        const k = Math.sin(beat * 1 + (side > 0 ? 0 : Math.PI));
        set('thigh' + S, -0.35 - 0.3 * Math.max(0, k), 0, side * 0.06);
        set('shin' + S, 0.65 + 0.45 * Math.max(0, k), 0, 0);
        set('foot' + S, -0.3 - 0.15 * Math.max(0, k), 0, 0);
        aim(S, 0.75, -0.35 + 0.25 * k, 0.3);
        bend(S, 0.1, 0.35 + 0.4 * k, 1);
      }
    } else if (name === 'passinho') {
      const s1 = Math.sin(beat), c2 = Math.cos(beat * 0.5);
      b.hips.position.y += -0.1 + Math.abs(Math.cos(beat)) * 0.05;
      set('hips', 0.06, c2 * 0.45, 0);
      set('spine', 0.18, -c2 * 0.3, 0);
      set('chest', 0.05, -c2 * 0.2, s1 * 0.05);
      set('head', -0.15, c2 * 0.15, s1 * 0.12);
      for (const [S, side] of [['L', 1], ['R', -1]]) {
        const k = side > 0 ? s1 : -s1;
        set('thigh' + S, -0.62 + 0.2 * k, side * 0.3 * Math.sin(beat * 0.5), side * (0.1 + 0.2 * Math.max(0, k)));
        set('shin' + S, 1.15 - 0.3 * k, 0, 0);
        set('foot' + S, -0.5, 0, -side * 0.15 * Math.max(0, k));
        aim(S, 0.35 + 0.3 * k * side, -0.45, 0.75);
        bend(S, -0.75, 0.25 * k, 0.55);
      }
    } else if (name === 'aceno') {
      const w = Math.sin(t * 9);
      b.hips.position.y += Math.sin(t * 3) * 0.008;
      set('chest', 0, 0.06, 0.05);
      set('head', -0.05, -0.12, -0.12);
      aim('R', 0.75, 0.55, 0.15);
      bend('R', 0.05 + w * 0.45, 1, 0.1);
      set('armL', 0, 0, -1.15);
      set('foreL', 0, -0.25, 0);
    } else if (name === 'vitoria') {
      const j = Math.abs(Math.sin(t * 6.5));
      b.root.position.y += j * 0.16;
      set('head', -0.2 + j * 0.1, 0, Math.sin(t * 3.2) * 0.15);
      set('chest', -0.1, Math.sin(t * 3.2) * 0.15, 0);
      for (const [S, side] of [['L', 1], ['R', -1]]) {
        aim(S, 0.55, 0.85 + 0.1 * j, 0.1);
        bend(S, 0.15, 1, 0.1 + 0.3 * (1 - j));
        set('thigh' + S, -0.35 * j, 0, side * 0.12 * j);
        set('shin' + S, 0.85 * j, 0, 0);
      }
    } else if (name === 'dab') {
      const u = ss((t % 2.4) / 0.35, 0, 1) * (1 - ss((t % 2.4), 1.6, 2.2));
      set('chest', 0.15 * u, 0.3 * u, -0.15 * u);
      set('head', 0.45 * u, -0.35 * u, -0.25 * u);
      aim('L', 1, lerp(-0.9, 0.55, u), lerp(0, 0.15, u));
      bend('L', 1, lerp(-0.9, 0.55, u), 0.1);
      aim('R', lerp(1, -0.85, u), lerp(-0.9, 0.3, u), lerp(0, 0.5, u));
      bend('R', lerp(1, -1, u), lerp(-0.9, 0.45, u), lerp(0, 0.25, u));
      set('thighL', 0, 0, 0.12 * u);
      set('thighR', 0, 0, -0.05 * u);
    } else { // pose parado estiloso (braços cruzados)
      b.hips.position.y += Math.sin(t * 2) * 0.006;
      set('hips', 0, 0.08, 0.02);
      set('chest', -0.04 + Math.sin(t * 2) * 0.012, -0.05, 0);
      set('head', 0, Math.sin(t * 0.5) * 0.15, 0.04);
      aim('L', 0.35, -0.75, 0.56);
      bend('L', -1, 0.12, 0.42);
      aim('R', 0.38, -0.72, 0.58);
      bend('R', -1, 0.24, 0.3);
      set('thighL', 0, 0, 0.05);
      set('thighR', 0, 0, -0.05);
    }
  }
}
