// Тон і колір – одні на всіх рівнях якості. High рахує їх у постпроцесі, medium і low – просто в матеріалах (CustomToneMapping):
// крива ACES, як у three, навпіл зі збереженням відтінку. Захід лишається золотим, стіна на сонці – кам'яною, розжарена сталь – помаранчевою.
import * as THREE from 'three';

export const TONE = `float grLum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec3 grAces(vec3 c){ const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = A * (c / 0.6); c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(B * c, 0.0, 1.0); }
  vec3 grTone(vec3 c){ float p = max(max(c.r, c.g), max(c.b, 1e-4)), t = mix(grAces(vec3(p)).g, 1.0 - exp(-1.2 * p), smoothstep(0.3, 1.1, p)); return mix(grAces(c), mix(c / p, vec3(1.0), smoothstep(1.3, 10.0, p)) * t, 0.7); }
  /* лінійне світло з експозицією -> готовий колір sRGB */
  vec3 grade(vec3 c){ c = grTone(c); c = mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); float l = grLum(c), leaf = smoothstep(0.0, 0.16, c.g - max(c.r * 0.96, c.b)); c = mix(vec3(l), c, mix(1.07, 0.8, leaf)); return clamp(c * mix(vec3(0.975, 0.995, 1.03), vec3(1.025, 1.0, 0.955), smoothstep(0.05, 0.85, l)), 0.0, 1.0); }`;

const C = THREE.ShaderChunk, OLD = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
if (!C.tonemapping_pars_fragment.includes(OLD)) throw new Error('three змінив tonemapping_pars_fragment');
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(OLD, `${TONE}
  vec3 CustomToneMapping( vec3 color ) { vec3 c = grade( max( color, 0.0 ) * toneMappingExposure ); return mix( pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), c / 12.92, vec3( lessThanEqual( c, vec3( 0.04045 ) ) ) ); }`);

const step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** Експозиція без експонометра: крива за силою сонця, знята з автоекспозиції high у 32 місцях і годинах (розбіжність до 0,15). */
export const openExposure = sun => (sun > 2.24 ? 1.13 - 0.106 * (sun - 2.24) : 1.7 - 0.57 * step(0.3, 2.24, sun));
