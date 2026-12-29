// Ondas que os jogadores fazem na água: um conjunto só para o mar e a fonte.
import * as THREE from 'three';

const N = 12;
export const ONDAS = { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 99, 0)) }; // x, z, idade, força
let prox = 0;
export function onda(x, z, forca = 1) { ONDAS.value[prox].set(x, z, 0, forca); prox = (prox + 1) % N; }
export function mexeOndas(dt) { for (const o of ONDAS.value) if (o.w > 0) { o.z += dt; if (o.z > 4.5) o.w = 0; } }
// anéis que se abrem: devolve a inclinação (xy) e a espuma (z)
export const GLSL_ONDAS = `uniform vec4 ondas[${N}];
  vec3 mexida(vec2 p){ vec3 s = vec3(0.0);
    for (int i = 0; i < ${N}; i++) { vec4 o = ondas[i]; if (o.w <= 0.0) continue; vec2 d = p - o.xy; float l = length(d); if (l > 9.0) continue; float q = l - o.z * 1.55, w = exp(-abs(q) * 2.4) * exp(-o.z * 1.15) * o.w;
      s.xy += d / max(l, 0.06) * cos(q * 8.5) * w; s.z += (smoothstep(0.3, 0.0, abs(q)) * exp(-o.z * 1.5) + smoothstep(0.55, 0.1, l) * exp(-o.z * 3.0)) * o.w * 0.8; }
    return s; }`;

