// Лобове скло зсередини: чорна смуга по краю з крапковим растром, пил поза зоною двірників, легке відбиття панелі (лише high).
// Проти сонця пил світиться, тому сонце беремо зі світу. Огляд дороги не закриває: у зоні двірників скло майже чисте.
import * as THREE from 'three';
import { STATIONS, WIN } from './tractor.js';
import { stationPoint } from './shape.js';
import { gridGeometry } from './dash.js';

const FRAG = `varying vec3 vP;varying vec3 vN;varying vec2 vE;uniform vec3 uEye,uSun,uSunC,uSky,uDash;uniform float uWet;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float arc(vec2 p,vec2 c,out float rim){vec2 d=p-c;float r=length(d),g=atan(d.y,d.x);rim=exp(-pow((r-.985)/.006,2.))*step(.0,g)*step(g,2.75);return smoothstep(.14,.18,r)*smoothstep(1.0,.975,r)*smoothstep(-.03,.03,g)*smoothstep(2.80,2.72,g);}
void main(){vec3 v=normalize(vP-uEye),N=normalize(vN);vec2 q=vP.xy;float a1,a2,cl=max(arc(q-vec2(0.,1.78),vec2(-.92,-.05),a1),arc(q-vec2(0.,1.78),vec2(.10,-.05),a2));

#ifdef LITE
float fine=.5,big=n(q*vec2(9.,5.)),
#else
float fine=n(q*340.)*.55+n(q*130.+7.)*.45,big=n(q*vec2(9.,5.))*.6+n(q*vec2(31.,14.)+3.)*.4,
#endif
spot=smoothstep(.965,.995,h(floor(q*95.)))*smoothstep(.5,.2,length(fract(q*95.)-.5));
float dust=mix(.36,.07,cl)*(.35+.9*big)*(.55+.9*fine)+spot*mix(.40,.16,cl)+(a1+a2)*.05;dust*=1.-uWet;
float c=max(dot(v,uSun),0.);vec3 light=uSunC*(.010+.045*pow(c,6.)+.16*pow(c,40.))+uSky*.05;vec3 col=light*dust;float al=dust*.055;
#ifndef LITE
vec3 r=reflect(v,N);float F=.055+.9*pow(1.-abs(dot(v,N)),5.);vec3 R=vec3(0.);if(r.y<-.01){vec3 w=vP+r*((2.02-vP.y)/r.y);float on=smoothstep(-4.42,-4.47,w.z)*step(abs(w.x),1.2);vec2 pp=abs(w.xz-vec2(.80,-4.695));R=uDash*on*(1.+2.5*smoothstep(.13,.08,pp.x)*smoothstep(.17,.11,pp.y));vec2 hd=abs(w.xz-vec2(-.56,-4.72));R*=1.-.5*smoothstep(.34,.31,hd.x)*smoothstep(.15,.12,hd.y);}
col+=R*F*2.;
#endif
float e=min(vE.x,vE.y),fr=smoothstep(.0325,.0305,e),px=fwidth(e)/.0050;vec2 dg=e<.06?fract(vec2(vP.x+vP.y,vP.y-vP.x)/.0050)-.5:vec2(9.);float k=clamp((e-.030)/.022,0.,1.),dr=mix(.56,.08,k);fr=max(fr,mix(smoothstep(dr+.12,dr-.12,length(dg)),(1.-k)*(1.-k),smoothstep(.25,.7,px))*step(e,.053));
gl_FragColor=vec4(mix(col,vec3(.0035),fr),max(al,fr));
#ifdef TONE_MAPPING
gl_FragColor.rgb*=toneMappingExposure*.9;  // малюємо просто на екран: додаємо до вже закодованого кольору, тож без кодування пилу
#endif
}`;

/** Сітка скла в системі кабіни, трохи всередину від самого скла. */
export function createWindscreen({ cab, quality }) {
  if (quality.id === 'low') return null;
  const at = s => (s.k === 'f' ? s.v : 1 + s.v), L = STATIONS.filter(s => s.k === 'f' || (s.k === 'c' && s.v <= WIN.wsC + 1e-6)), line = [...L.filter(s => s.m < 0).sort((a, b) => at(b) - at(a)), ...L.filter(s => s.m > 0).sort((a, b) => at(a) - at(b))], ny = 10, rows = [], edge = [], P = new THREE.Vector3(), Q = new THREE.Vector3();
  for (let j = 0; j <= ny; j++) { const y = WIN.ws0 + (WIN.ws1 - WIN.ws0) * j / ny, r = [], acc = [0]; line.forEach((s, i) => { stationPoint(y, s, P, 0.016); if (i) acc.push(acc[i - 1] + P.distanceTo(Q)); Q.copy(P); r.push([P.x, P.y, P.z]); }); const total = acc[acc.length - 1]; for (const a of acc) edge.push(Math.min(a, total - a), WIN.ws1 - y); rows.push(r); }
  const g = gridGeometry(rows, () => 0xffffff); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 2));
  const u = { uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0, 0, 0) }, uSky: { value: new THREE.Color() }, uDash: { value: new THREE.Color() }, uWet: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, defines: quality.id === 'high' ? {} : { LITE: 1 }, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec2 edge;varying vec3 vP;varying vec3 vN;varying vec2 vE;void main(){vP=position;vN=normal;vE=edge;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FRAG })); mesh.renderOrder = 4; mesh.receiveShadow = false; cab.add(mesh);
  const inv = new THREE.Matrix4(); let sun = null, t = 0;
  mesh.onBeforeRender = (r, s, cam) => { inv.copy(cab.matrixWorld).invert(); u.uEye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); if (sun) { u.uSun.value.copy(sun.position).sub(P.setFromMatrixPosition(sun.target.matrixWorld)).normalize().transformDirection(inv); } };
  return {
    mesh,
    update(scene, on, ctx, dt) {
      mesh.visible = on; if (!on) return; if (!sun || (t -= dt) < 0) { t = 2; const w = scene.children.find(q => q.name === 'world'); sun = w?.children.find(q => q.isDirectionalLight) ?? null; }
      const I = sun ? sun.intensity : 0, up = Math.max(0, u.uSun.value.y); if (sun) u.uSunC.value.copy(sun.color).multiplyScalar(I); u.uSky.value.setRGB(0.75, 0.85, 1).multiplyScalar(ctx.night ? 0.02 : 0.5); u.uDash.value.setRGB(0.034, 0.031, 0.028).multiplyScalar(I * up + (ctx.night ? 0.05 : 0.9)); u.uWet.value = Math.min(1, ctx.wetness * 2);
    },
    dispose() { g.dispose(); mesh.material.dispose(); }
  };
}
