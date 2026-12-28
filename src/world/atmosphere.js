// Атмосфера: однократне розсіяння Релея й Мі + озон. Один розрахунок для неба (GLSL) і для кольорів сонця, туману й заповнення (JS).
// Чистий модуль: без THREE і DOM.
const R0 = 6360, R1 = 6420, HR = 8, HM = 1.3, BR = [0.0058, 0.0135, 0.0331], BO = [0.00065, 0.00188, 0.000085], G = 0.76;
export const LAT = 49.3 * Math.PI / 180, DECL = 10 * Math.PI / 180;       // Лівобережжя, кінець серпня
/** Напрямок на сонце о цій годині (літній час); x – схід, z – південь */
export function sunDir(hours, out = [0, 0, 0]) {
  const H = (hours - 12.75) * Math.PI / 12, y = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  out[0] = -Math.cos(DECL) * Math.sin(H); out[1] = y; out[2] = Math.sin(LAT) * Math.cos(DECL) * Math.cos(H) - Math.cos(LAT) * Math.sin(DECL); return out;
}
const hit = (y, mu, R) => { const b = y * mu, c = y * y - R * R, d = b * b - c; return d < 0 ? -1 : -b + Math.sqrt(d); };
function depth(y, mu, haze, n = 8) {                       // оптична товща вздовж променя; null – у тіні Землі
  const g = y * mu, d = g * g - (y * y - R0 * R0); if (mu < 0 && d > 0) return null;
  const L = hit(y, mu, R1), ds = L / n; let r = 0, m = 0, o = 0;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) * ds, h = Math.sqrt(y * y + t * t + 2 * y * t * mu) - R0; r += Math.exp(-h / HR) * ds; m += Math.exp(-h / HM) * ds; o += Math.max(0, 1 - Math.abs(h - 25) / 15) * ds; }
  return [0, 1, 2].map(k => BR[k] * r + haze * 1.1 * m + BO[k] * o);
}
/** Пропускання до сонця з висоти alt (км) */
export function sunColor(sy, haze, alt = 0) { const d = depth(R0 + 0.02 + alt, sy, haze, 16); return d ? d.map(v => Math.exp(-v)) : [0, 0, 0]; }
/** Яскравість неба в напрямку (dx,dy,dz) */
export function skyRadiance(dx, dy, dz, s, haze, n = 20) {
  const y0 = R0 + 0.05, L = hit(y0, Math.max(dy, 0.004), R1), mu = dx * s[0] + dy * s[1] + dz * s[2], out = [0, 0, 0]; let tr = 0, tm = 0, to = 0, prev = 0; dy = Math.max(dy, 0.004);
  const pr = 3 / (16 * Math.PI) * (1 + mu * mu), pm = 3 / (8 * Math.PI) * (1 - G * G) * (1 + mu * mu) / ((2 + G * G) * (1 + G * G - 2 * G * mu) ** 1.5);
  for (let i = 0; i < n; i++) {
    const e = ((i + 1) / n) ** 2 * L, ds = e - prev, t = (e + prev) / 2; prev = e;
    const y = Math.sqrt(y0 * y0 + t * t + 2 * y0 * t * dy), h = y - R0, dr = Math.exp(-h / HR) * ds, dm = Math.exp(-h / HM) * ds; tr += dr; tm += dm; to += Math.max(0, 1 - Math.abs(h - 25) / 15) * ds;
    const d = depth(y, (y0 * s[1] + t * mu) / y, haze, 6);
    for (let k = 0; k < 3; k++) { const a = Math.exp(-(BR[k] * tr + haze * 1.1 * tm + BO[k] * to)), v = d ? Math.exp(-d[k]) : 0; out[k] += a * (v * (dr * BR[k] * pr + dm * haze * pm) + MS * ambient(s[1]) * (dr * BR[k] + dm * haze)); }
  }
  return out.map(v => v * SUN_E);
}
export const SUN_E = 14, MS = 0.028;                       // енергія сонця й частка багатократного розсіяння
const ambient = sy => { const t = Math.min(1, Math.max(0, (sy + 0.12) / 0.3)); return t * t * (3 - 2 * t); };
export const ATMO_GLSL = `
const float R0=${R0}., R1=${R1}., HR=${HR}., HM=${HM}; const vec3 BR=vec3(${BR}), BO=vec3(${BO});
float hitS(float y,float mu,float R){float b=y*mu,d=b*b-(y*y-R*R);return d<0.?-1.:-b+sqrt(d);}
bool depthS(float y,float mu,float haze,out vec3 od){float g=y*mu,d=g*g-(y*y-R0*R0);od=vec3(0);if(mu<0.&&d>0.)return false;float L=hitS(y,mu,R1),ds=L/6.;vec3 s=vec3(0);
 for(int i=0;i<6;i++){float t=(float(i)+.5)*ds,h=sqrt(y*y+t*t+2.*y*t*mu)-R0;s+=vec3(exp(-h/HR),exp(-h/HM),max(0.,1.-abs(h-25.)/15.))*ds;}od=BR*s.x+haze*1.1*s.y+BO*s.z;return true;}
vec3 atmosphere(vec3 dir,vec3 sd,float haze){float dy=max(dir.y,.004),y0=R0+.05,L=hitS(y0,dy,R1),mu=dot(dir,sd),prev=0.;vec3 acc=vec3(0),o=vec3(0);
 float pr=.0596831*(1.+mu*mu),g2=${(G * G).toFixed(4)},pm=.1193662*(1.-g2)*(1.+mu*mu)/((2.+g2)*pow(1.+g2-${(2 * G).toFixed(2)}*mu,1.5)),am=smoothstep(0.,1.,clamp((sd.y+.12)/.3,0.,1.))*${MS};
 for(int i=0;i<20;i++){float e=float(i+1)/20.;e*=e*L;float ds=e-prev,t=(e+prev)*.5;prev=e;float y=sqrt(y0*y0+t*t+2.*y0*t*dy),h=y-R0,dr=exp(-h/HR)*ds,dm=exp(-h/HM)*ds;o+=vec3(dr,dm,max(0.,1.-abs(h-25.)/15.)*ds);
  vec3 od,a=exp(-(BR*o.x+haze*1.1*o.y+BO*o.z)),v=depthS(y,(y0*sd.y+t*mu)/y,haze,od)?exp(-od):vec3(0);acc+=a*(v*(dr*BR*pr+dm*haze*pm)+am*(dr*BR+dm*haze));}
 return acc*${SUN_E}.;}`;
