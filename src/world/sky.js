// Небо: розсіяння, об'ємні хмари (марш променем у текстуру частинами, дрібними плитками за годинником), зорі, місяць, карта оточення.
import * as THREE from 'three';
import { ATMO_GLSL, skyRadiance, sunColor, sunDir } from './atmosphere.js';
import { AIR, Pass, TILE_NOISE, U, onlyOwnMaterial } from './shared.js';
import { clamp, lerp, smoothstep } from './noise.js';

// Обидва знімки зсунуто туди, куди хмари відніс вітер від моменту знімка (uSkyOff: A – xy, B – zw): хмари пливуть рівно, а перехід не двоїть країв
const SKY_SAMPLE = `uniform sampler2D uSkyA,uSkyB; uniform float uSkyMix; uniform vec4 uSkyOff;
vec2 skyUV(vec3 d,vec2 o){float y=clamp(d.y,0.,1.);d.xz+=o*y;return vec2(atan(d.x,-d.z)/6.2831853,sqrt(clamp(atan(y,length(d.xz))/1.5707963,0.,1.)));}
vec4 skyLut(vec3 d){return mix(textureLod(uSkyA,skyUV(d,uSkyOff.xy),0.),textureLod(uSkyB,skyUV(d,uSkyOff.zw),0.),uSkyMix);}`;

export function createSky({ scene, renderer, quality }) {
  const pass = new Pass(renderer), hi = quality.id === 'high', lo = quality.id === 'low', W = hi ? 3072 : lo ? 1536 : 2048, H = W / 4, TX = hi ? 12 : 16, TY = hi ? 4 : 6, TILES = TX * TY;
  // high – плитка за кадр, як і було. Low і medium: знімок хмар оновлюється за PERIOD секунд, а поки міняється погода чи світло – за RUSH; за кадр не більше MOST плиток (стільки ж роботи, як 1/48 знімка)
  const PERIOD = 4, RUSH = 0.8, MOST = Math.max(1, Math.round(TILES / 48)), CLOUD_H = 1.5;
  // 3D-шум для хмар: R – клубки, G – великі маси, B – дрібна ерозія
  const n3 = new THREE.WebGL3DRenderTarget(64, 64, 64, { depthBuffer: false }); n3.texture.wrapS = n3.texture.wrapT = n3.texture.wrapR = THREE.RepeatWrapping; n3.texture.minFilter = n3.texture.magFilter = THREE.LinearFilter;
  const nm = pass.mat(`uniform float z;${TILE_NOISE}void main(){vec3 p=vec3(vUv,z);float w=fw3(p*4.,4.,3),q=fb3(p*4.,4.,4)*1.2+.5;gl_FragColor=vec4(clamp(mix(q,w,.55)*1.15-.05,0.,1.),clamp(fb3(p*3.,3.,3)*1.5+.5,0.,1.),fw3(p*9.,9.,2),1.);}`, { z: { value: 0 } });
  for (let i = 0; i < 64; i++) { nm.uniforms.z.value = (i + 0.5) / 64; pass.run(nm, n3, i); } nm.dispose();
  // карта покриття: її ж бачать тіні хмар на землі
  const cov = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false }); cov.texture.wrapS = cov.texture.wrapT = THREE.RepeatWrapping;
  const COVER = `uniform float uCov; float cover(vec2 k){vec2 q=k/9.;float a=texture(uN3,vec3(q,.13)).g*.62+texture(uN3,vec3(q*3.,.61)).r*.38;return clamp((a-1.+uCov)/.42,0.,1.);}`;
  const cm = pass.mat(`uniform sampler3D uN3;${COVER}void main(){gl_FragColor=vec4(vec3(cover(vUv*9.)),1.);}`, { uN3: { value: n3.texture }, uCov: { value: 0.5 } });
  U.uCloudMap.value = cov.texture;

  const rt = [0, 1, 2].map(() => { const t = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.wrapS = THREE.RepeatWrapping; t.texture.minFilter = THREE.LinearFilter; return t; });
  const bake = pass.mat(`uniform sampler3D uN3; uniform vec3 uS,uL,uNightCol,uCSun,uCAmb,uTint; uniform float uHaze,uExpo,uDark,uJit; uniform vec2 uOff;${ATMO_GLSL}${COVER}
   const float B0=1.25,B1=2.75;
   float dens(vec3 p,float c){float h=(p.y-B0)/(B1-B0);if(h<0.||h>1.)return 0.;float top=mix(.22,1.,c);float pr=smoothstep(0.,.07,h)*(1.-smoothstep(top*.45,top,h));float b=c*pr;if(b<=.01)return 0.;
    float n=texture(uN3,p*vec3(.42,.5,.42)).r,e=texture(uN3,p*vec3(1.7,1.9,1.7)+vec3(.3)).b;float d=b-(1.-n)*.62;d-=(1.-e)*.13*(1.-d);return smoothstep(0.,.42,d);}
   float hg(float m,float g){return (1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.0795775;}
   void main(){float az=vUv.x*6.2831853,el=vUv.y*vUv.y*1.5707963;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
    vec3 sky=atmosphere(d,uS,uHaze)*uTint*uExpo+uNightCol*(1.+.9*exp(-d.y*5.));float mu=dot(d,uL);sky=mix(sky,vec3(dot(sky,vec3(.33)))*vec3(.92,.98,1.06),uDark*.85)*(1.-uDark*.35);
    float T=1.;vec3 L=vec3(0);
    if(d.y>.012){float t0=B0/d.y,t1=min(B1/d.y,t0+14.);float N=mix(${lo ? 40 : 64}.,${lo ? 26 : 40}.,smoothstep(.1,.7,d.y)),ds=(t1-t0)/N,t=t0+ds*(.35+.3*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
     float ph=mix(hg(mu,.72),hg(mu,-.18),.42)*6.;float dist=0.;
     for(float i=0.;i<N;i++){vec3 p=d*t;vec3 q=vec3(p.x+uOff.x,p.y,p.z+uOff.y);float c=cover(q.xz),a=dens(q,c);
      if(a>.004){float od=0.;vec3 l=q;float st=.07;for(int j=0;j<5;j++){l+=uL*st;od+=dens(l,cover(l.xz))*st;st*=1.7;}
       float hgt=(p.y-B0)/(B1-B0),be=exp(-od*17.),ms=exp(-od*4.2)*.42,pw=1.-exp(-a*7.);vec3 s=uCSun*(be*ph+ms)*mix(.75,1.,pw)+uCAmb*(.42+.75*hgt);
       float x=exp(-a*ds*15.);L+=T*(1.-x)*s;dist+=T*(1.-x)*t;T*=x;if(T<.02)break;}
      t+=ds;}
     float A=1.-T;if(A>.001){dist/=A;float hz=1.-exp(-dist*dist/420.);L=mix(L,sky*A,hz);}
     // перисті: тонкий високий шар
     vec2 k=d.xz/d.y*7.5+uOff*1.6;float ci=texture(uN3,vec3(k*vec2(.021,.055),.4)).g*.7+texture(uN3,vec3(k*vec2(.09,.21),.8)).r*.45;ci=smoothstep(.62,1.02,ci+uCov*.12)*smoothstep(.03,.28,d.y)*.5*(1.-uDark);
     sky=mix(sky,uCSun*(.33+.5*hg(mu,.8))+uCAmb*.5,ci);T*=1.-ci*.55;}
    gl_FragColor=vec4(sky*(d.y>.012?(1.-(1.-T)):1.)+L,T);
    // T для зір і диска сонця; sky вже помножено на прозорість хмар
   }`, { uN3: { value: n3.texture }, uCov: cm.uniforms.uCov, uS: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector3() }, uNightCol: { value: new THREE.Color() }, uCSun: { value: new THREE.Color() }, uCAmb: { value: new THREE.Color() }, uTint: { value: new THREE.Color(1, 1, 1) }, uHaze: { value: 0.012 }, uExpo: { value: 1 }, uDark: { value: 0 }, uJit: { value: 0 }, uOff: { value: new THREE.Vector2() } });

  const S = { uSkyA: { value: rt[0].texture }, uSkyB: { value: rt[1].texture }, uSkyMix: { value: 0 }, uSkyOff: { value: new THREE.Vector4(0, 0, 0, 0) } };
  // light() пише в want, bake бере звідти: у спокої – раз на знімок, тож між плитками немає швів; поки погода чи світло міняються – щокадру й просто в показаний знімок, інакше небо відставало б
  const want = Object.fromEntries(Object.entries(bake.uniforms).filter(([k]) => k !== 'uN3' && k !== 'uCov').map(([k, u]) => [k, { value: u.value?.clone?.() ?? u.value }])), shotAt = rt.map(() => new THREE.Vector2());
  const cover = { value: 0.5 }, paint = () => { for (const k in want) { if (k === 'uOff') continue; const v = want[k].value; if (v?.copy) bake.uniforms[k].value.copy(v); else bake.uniforms[k].value = v; } cm.uniforms.uCov.value = cover.value; };
  const take = () => { paint(); bake.uniforms.uOff.value.copy(want.uOff.value); shotAt[back].copy(want.uOff.value); mark(); };
  /** Чи помітно (на 2 %) змінилися погода чи світло від останнього mark() */
  const seen = { dark: 0, sun: new THREE.Color(), amb: new THREE.Color() }, mark = () => { seen.dark = want.uDark.value; seen.sun.copy(want.uCSun.value); seen.amb.copy(want.uCAmb.value); };
  const far = (p, q) => Math.abs(p.r - q.r) + Math.abs(p.g - q.g) + Math.abs(p.b - q.b) > 0.02 * (q.r + q.g + q.b + 1e-3), stale = () => Math.abs(want.uDark.value - seen.dark) > 0.02 || far(want.uCSun.value, seen.sun) || far(want.uCAmb.value, seen.amb);
  const dome = onlyOwnMaterial(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: { ...U, ...S, uMoon: { value: new THREE.Vector3(-0.4, 0.55, 0.5).normalize() }, uDisc: { value: 1 }, uStars: { value: 0 }, uPM: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD; uniform vec3 uMoon,uSunCol; uniform float uDisc,uStars,uTime,uPM,uSnow;${AIR}${SKY_SAMPLE}
     float hs(vec3 p){p=fract(p*vec3(443.897,441.423,437.195));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
     vec3 softD(vec3 d,float u,float v){float el=asin(clamp(d.y,.0005,1.)),c=max(length(d.xz),1e-4),q=sqrt(el/1.5707963)+v/${H}.;el=clamp(q*q*1.5707963,.0005,1.57);float a=u*6.2831853/${W}.,x=d.x/c,z=d.z/c;return vec3((x*cos(a)-z*sin(a))*cos(el),sin(el),(x*sin(a)+z*cos(a))*cos(el));}
     void main(){vec3 d=normalize(vD);vec4 s=${lo ? `(skyLut(softD(d,-.75,-.4))+skyLut(softD(d,.4,-.75))+skyLut(softD(d,.75,.4))+skyLut(softD(d,-.4,.75)))*.25` : 'skyLut(vec3(d.x,max(d.y,.0005),d.z))'};vec3 c=s.rgb;
      float mu=dot(d,uSunDir);if(uPM<.5){c+=uSunCol*uDisc*s.a*(smoothstep(.99996,.99999,mu)*26.+pow(max(mu,0.),1800.)*1.6);
      if(uStars>.01&&d.y>0.){vec3 g=d*150.,i=floor(g),f=fract(g)-.5;float h=hs(i);float st=smoothstep(.09,.0,length(f+(vec3(hs(i+3.),hs(i+7.),hs(i+11.))-.5)*.6))*step(.976,h);c+=vec3(.85,.92,1.1)*st*(.25+pow(hs(i+5.),4.)*1.6)*uStars*s.a*(.75+.25*sin(uTime*3.+h*900.))*smoothstep(.02,.25,d.y);
       float m=dot(d,uMoon);float disc=smoothstep(.99989,.99993,m);c+=(disc*vec3(1.5,1.45,1.3)*(.75+.25*hs(floor(d*420.)))+pow(max(m,0.),900.)*vec3(.12,.14,.18)+pow(max(m,0.),30.)*vec3(.012,.016,.024))*uStars*s.a;}}
      float hz=smoothstep(.075,-.005,d.y);c=mix(c,airlight(normalize(vec3(d.x,max(d.y,0.),d.z))),hz*hz);
      // у тумані небо біле, а сонце – блідий диск, на який можна дивитися
      if(uVeil.z>0.){float k=1.-exp(-1.5*uVeil.z/max(d.y,.012));vec3 w=veilCol(d);c=mix(c,w,k);if(uPM<.5)c+=w*.75*k*uDisc*smoothstep(.99987,.99992,mu);}
      if(uPM>.5&&d.y<0.)c=mix(c,uFogCol*mix(vec3(.34,.33,.22),vec3(.72,.76,.82),uSnow),smoothstep(0.,-.18,d.y));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      if(uVeil.z>0.)gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;      // рівне біле небо без смуг
     }` })));
  dome.frustumCulled = false; dome.renderOrder = hi ? -10 : 10; scene.add(dome);

  const pm = new THREE.PMREMGenerator(renderer), pscene = new THREE.Scene(), pdome = new THREE.Mesh(dome.geometry, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: dome.material.vertexShader, fragmentShader: dome.material.fragmentShader, uniforms: { ...dome.material.uniforms, uPM: { value: 1 } } })); pdome.frustumCulled = false; pscene.add(pdome);
  let env = null, tile = 0, acc = 0, back = 2, mixT = 1, haste = false, left = 0, first = true, envDirty = false, envT = 0, hours = 15, rain = 0;
  const s = [0, 1, 0], st = { sunI: 0, sunCol: new THREE.Color(), el: 0, expo: 1, light: new THREE.Vector3() }, off = want.uOff.value, _a = new THREE.Color();
  function shift() { if (hi) return; const a = rt.findIndex(t => t.texture === S.uSkyA.value), b = rt.findIndex(t => t.texture === S.uSkyB.value); S.uSkyOff.value.set(off.x - shotAt[a].x, off.y - shotAt[a].y, off.x - shotAt[b].x, off.y - shotAt[b].y).divideScalar(CLOUD_H); }
  function envUpdate() { const old = env; env = pm.fromScene(pscene, 0, 0.1, 10); scene.environment = env.texture; old?.dispose(); envDirty = false; envT = 0; }
  function tileRun(i, t = rt[back]) {
    const x = i % TX, y = i / TX | 0, w = Math.ceil(W / TX), h = Math.ceil(H / TY); t.scissorTest = true; t.scissor.set(x * w, y * h, Math.min(w, W - x * w), Math.min(h, H - y * h)); t.viewport.set(0, 0, W, H); pass.run(bake, t);
  }
  /** Показаний буфер стає старим (A ← B), новий – B, а писати далі у вільний: після full() A і B – той самий буфер. На high порядок буферів лишено, як був */
  function finish() {
    const fresh = back, old = rt.findIndex(t => t.texture === S.uSkyA.value); S.uSkyA.value = S.uSkyB.value; S.uSkyB.value = rt[fresh].texture;
    back = hi ? old : rt.findIndex(t => t.texture !== S.uSkyA.value && t.texture !== S.uSkyB.value); mixT = 0; S.uSkyMix.value = 0; tile = 0; envDirty = true; shift();
  }
  /** Перерахувати кольори під час доби й погоди */
  function light() {
    sunDir(hours, s); const el = Math.asin(s[1]), haze = lerp(0.011, 0.02, smoothstep(0.35, 0.05, el)), dark = rain, expo = lerp(1, 1.5, smoothstep(0.35, 0.03, el)) * lerp(1, 3.4, smoothstep(0.02, -0.12, el));
    const tr = sunColor(s[1], haze), cl = sunColor(Math.max(s[1], s[1] * 0.5 + 0.004), haze * 0.6, 1.5), tint = [1.0, 0.94, 1.1];
    const avg = [0, 0, 0], sunSide = [0, 0, 0], zen = skyRadiance(0, 1, 0, s, haze), L = Math.hypot(s[0], s[2]) || 1, fx = s[0] / L, fz = s[2] / L;
    for (const [a, w] of [[1.7, 0.3], [2.4, 0.3], [-1.7, 0.2], [-2.7, 0.2]]) { const c = Math.cos(a), q = Math.sin(a), v = skyRadiance(fx * c - fz * q, 0.055, fx * q + fz * c, s, haze); for (let k = 0; k < 3; k++) avg[k] += v[k] * w; }
    const toward = skyRadiance(fx * 0.998, 0.055, fz * 0.998, s, haze);
    const night = [0.0068, 0.0112, 0.0225], N = smoothstep(-0.02, -0.16, el), grey = v => { const m = (v[0] + v[1] + v[2]) / 3; return v.map((x, k) => lerp(x, m * [0.92, 0.98, 1.06][k], dark * 0.85) * (1 - dark * 0.35)); };
    const fog = grey(avg.map((v, k) => v * tint[k] * expo * 0.86)).map((v, k) => v + night[k] * N * 1.5), tw = grey(toward.map((v, k) => v * tint[k] * expo * 0.86));
    U.uFogCol.value.setRGB(...fog); U.uFogSun.value.setRGB(...[0, 1, 2].map(k => Math.max(0, tw[k] - fog[k]) * (1 - dark)));
    // завіса: молочно-біла, до сонця тепла
    { const m = (fog[0] + fog[1] + fog[2]) / 3 * (hi ? 1.35 : 1.1), w = Math.max(0, (tw[0] + tw[1] + tw[2]) / 3 - m) * (1 - dark) * 0.6; U.uVeilCol.value.set([m * 1.01, m, m * 0.965]); U.uVeilSun.value.set([w, w * 0.84, w * 0.6]); U.uVeilDir.value.set(s); }
    U.uSunDir.value.set(...s); const day = smoothstep(-0.035, 0.03, el); U.uSunCol.value.setRGB(...tr.map(v => v * expo * (1 - dark))); U.uNight.value = smoothstep(0.05, -0.06, el) * (1 - dark) + dark * smoothstep(0.16, 0, el);
    U.uCloudShade.value = 0.78 * smoothstep(0.03, 0.2, el) * (1 - dark); dome.material.uniforms.uStars.value = N * (1 - dark); dome.material.uniforms.uDisc.value = day * (1 - dark);
    U.uAmb.value.setRGB(...zen.map((v, k) => v * expo * tint[k] + night[k] * N));
    const b = want; b.uS.value.set(...s); el > -0.09 ? b.uL.value.set(...s) : b.uL.value.copy(dome.material.uniforms.uMoon.value); b.uNightCol.value.setRGB(...night.map(v => v * N)); b.uHaze.value = haze; b.uExpo.value = expo; b.uDark.value = dark; b.uTint.value.setRGB(...tint);
    b.uCSun.value.setRGB(...(el > -0.09 ? cl.map(v => v * expo * 3.1 * (1 - dark * 0.88)) : [0.02, 0.026, 0.04]));
    { const c = [0, 1, 2].map(k => (zen[k] * 0.75 + avg[k] * 0.42) * expo), m = (c[0] + c[1] + c[2]) / 3; b.uCAmb.value.setRGB(...c.map((v, k) => lerp(v, m * [0.97, 1, 1.05][k] * 1.02, dark) + night[k] * N * 0.8)); } cover.value = lerp(0.47, 0.98, rain);
    // напрямлене світло: сонце, а вночі – місяць
    const moon = N * (1 - dark * 0.6); st.el = el; st.expo = expo;
    if (el > -0.03) { st.light.set(...s); if (s[1] < 0.035) { st.light.y = 0.035; st.light.normalize(); } st.sunCol.setRGB(...tr); const m = Math.max(tr[0], 1e-3); st.sunCol.multiplyScalar(1 / m); st.sunI = 4.6 * m * expo * day * (1 - dark * 0.94); }
    else { st.light.copy(dome.material.uniforms.uMoon.value); st.sunCol.setRGB(0.62, 0.78, 1); st.sunI = 0.34 * moon; }
    if (scene.fog) { _a.setRGB(...fog); scene.fog.color.copy(_a); }
  }
  /** Low і medium: у спокої новий знімок печеться у вільний буфер, а в поспіху (haste) – просто в показаний, поки після останньої зміни не оновляться всі плитки */
  function calm(dt, due) {
    if (stale()) { if (!haste) { haste = true; tile = 0; } mark(); left = TILES; }
    acc = Math.min(MOST, acc + dt / (haste ? RUSH : PERIOD) * TILES);
    if (haste) {
      const b = rt.findIndex(t => t.texture === S.uSkyB.value); paint(); bake.uniforms.uOff.value.copy(shotAt[b]);
      while (acc >= 1 && left > 0) { tileRun(tile, rt[b]); tile = (tile + 1) % TILES; if (!tile) envDirty = true; left--; acc--; }
      if (left <= 0) { haste = false; tile = 0; envDirty = true; }
    } else if (tile < TILES) { if (!tile) take(); while (acc >= 1 && tile < TILES) { tileRun(tile++); acc--; } } else if (mixT >= 1 && !due) finish();
  }
  return {
    state: st, skyUniforms: S, SKY_SAMPLE,
    set(h, r, instant) { const jump = Math.abs(h - hours) > 0.12 || Math.abs(r - rain) > 0.2; hours = h; rain = r; light(); if (jump || instant || first) this.full(); },
    full() { for (let q = 0; q < 2; q++) { if (first || q) { tile = 0; take(); const t = rt[back]; t.scissorTest = false; t.viewport.set(0, 0, W, H); pass.run(bake, t); finish(); } } S.uSkyA.value = S.uSkyB.value; back = [0, 1, 2].find(i => rt[i].texture !== S.uSkyB.value); mixT = 1; first = false; tile = acc = 0; haste = false; shift(); pass.run(cm, cov); envUpdate(); },
    update(dt) {
      off.x -= dt * 0.011; off.y -= dt * 0.004; U.uCloudOff.value.set(off.x / 9, off.y / 9);
      mixT = Math.min(1, mixT + dt / (hi ? 1.1 : (haste ? RUSH : PERIOD) * 0.9)); S.uSkyMix.value = mixT; shift();
      // відбите небо (scene.environment) беремо з нового неба, коли перехід завершено, не частіше ніж раз на 3 с. Буфери міняємо лише після цього: інакше на швидкому комп'ютері відбиття не оновилося б ніколи
      envT += dt; const due = envDirty && envT > 3; if (tile < TILES && hi) { take(); tileRun(tile++); } else if (!hi) calm(dt, due); else if (mixT >= 1 && !due) finish();
      if (due && mixT >= 1 && tile > 2) { envUpdate(); if (Math.random() < 0.5) pass.run(cm, cov); }
    },
    dispose() { scene.remove(dome); dome.geometry.dispose(); dome.material.dispose(); rt.forEach(t => t.dispose()); n3.dispose(); cov.dispose(); env?.dispose(); pm.dispose(); bake.dispose(); cm.dispose(); pass.dispose(); scene.environment = null; }
  };
}
export { SKY_SAMPLE };
