// Матеріали землі: рельєф із полями, асфальт із розміткою та зносом, бетон дворів. Усе рахує шейдер від світових координат.
import * as THREE from 'three';
import { Pass, TILE_NOISE, U, worldMat } from './shared.js';
import { CT, FX, FY, ST } from './fields.js';
import { CLEAR_GL, TRACK_GL } from './tracks.js';

/** Тайловий шум 1024²: R – зерно, G – плями (fBm), B – тріщини (межі комірок), A – волокна */
export function makeNoise(renderer) {
  const p = new Pass(renderer), t = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
  const m = p.mat(`${TILE_NOISE}
   float edge(vec2 p,float per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y);vec3 o=h3(vec3(i+g,3.),per);float d=length(o.xy+g-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
   void main(){vec3 q=vec3(vUv,.37);float r=.5+.5*fb3(q*128.,128.,2)*1.5+(h3(vec3(floor(vUv*1024.),1.),1024.).x-.5)*.35;
    float g=.5+fb3(q*5.,5.,6)*.95;vec2 w=vec2(fb3(q*9.,9.,3),fb3(q.yxz*9.+4.,9.,3))*.1;float c=min(edge(vUv*7.+w*7.,7.),edge(vUv*13.+w*9.,13.)*1.6);
    float a=.5+fb3(vec3(vUv*vec2(90.,12.),.6),0.+90.,1)*.0+.5*per3(vec3(vUv.x*180.,vUv.y*18.,.3),180.)*1.4;
    gl_FragColor=clamp(vec4(r,g,1.-smoothstep(.0,.05,c),a),0.,1.);}`);
  p.run(m, t); m.dispose(); p.dispose(); U.uNoise.value = t.texture; return t;
}

/** Щебінь у бітумі, плитка 1,3 м: R – яскравість (бітум темний, камінці різні), G – висота */
export function makeStones(renderer) {
  const p = new Pass(renderer), t = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RGFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
  const m = p.mat(`${TILE_NOISE}
   vec3 cell(vec2 p,float per,float k){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=i;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y);vec3 o=h3(vec3(i+g,k),per);float d=length(o.xy*.8+.1+g-f);if(d<a){b=a;a=d;id=i+g;}else b=min(b,d);}vec3 r=h3(vec3(id,k+1.),per);return vec3(smoothstep(.05,.24,b-a),r.xy);}
   void main(){vec3 A=cell(vUv*76.,76.,3.),B=cell(vUv*170.,170.,7.);float big=A.x*step(.42,A.z),sm=B.x*step(.35,B.z)*(1.-big),f=(h3(vec3(floor(vUv*1024.),1.),1024.).x-.5)*.08;
    gl_FragColor=vec4(clamp(.2+big*(.12+.68*A.y*A.y)+sm*(.05+.4*B.y*B.y)+f,0.,1.),clamp(big*(.7+.3*A.y)+sm*.45,0.,1.),0.,1.);}`);
  p.run(m, t); m.dispose(); p.dispose(); U.uStone.value = t.texture; return t;
}

export const COMMON = `
float N(vec2 p,int k){return texture2D(uNoise,p)[k];}
float sq(float x){return x*x;}
vec3 bump(vec3 n,vec2 g){return normalize(n-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);}
vec3 grassCol(vec2 p,out float dry){float a=N(p/61.,1),b=N(p/7.3,1),c=N(p/1.9,1);dry=smoothstep(.36,.66,a*.6+b*.4);
 vec3 g=mix(vec3(.082,.118,.026),vec3(.225,.196,.072),dry);g*=.62+.76*c;return mix(g,vec3(.17,.125,.075),smoothstep(.62,.8,b*.55+N(p/23.,1)*.45)*.55);}`;

/** Нахил дрібного рельєфу землі, плитка 2,3 м: те саме, що різниця шести вибірок шуму, але пораховане один раз. На землі – одна вибірка */
export function makeRelief(renderer, noise) {
  const p = new Pass(renderer), t = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
  const m = p.mat(`uniform sampler2D uN; float h(vec2 q){return textureLod(uN,q,0.).g+.315*textureLod(uN,q*3.,1.58).r;}
   void main(){vec2 e=vec2(.006,0.);gl_FragColor=vec4(vec2(h(vUv+e.xy),h(vUv+e.yx))-h(vUv),0.,1.)/.006;}`, { uN: { value: noise.texture } });
  p.run(m, t); m.dispose(); p.dispose(); return t;
}

/** relief – карта нахилів із makeRelief (low і medium): те саме на вигляд, але менше вибірок. Без неї (high) усе рахується на місці */
export function terrainMaterial(roads, relief = null) {
  const full = !relief;
  const lut = new THREE.DataTexture(roads.fields.table(), 64, 64); lut.magFilter = lut.minFilter = THREE.NearestFilter; lut.wrapS = lut.wrapT = THREE.RepeatWrapping; lut.needsUpdate = true;
  const m = worldMat({ roughness: 1 }, {
    vPars: 'attribute vec4 aLand; varying vec4 vLand; varying float vSl;', vBegin: 'vLand=aLand;vSl=normal.y;',
    fPars: `varying vec4 vLand; varying float vSl; uniform sampler2D uFields; uniform vec3 uClay; uniform sampler2D uRelief; float gRough,gBump,gSn;${COMMON}
     // G – вибірка в гілці: похідні d рахуємо до гілки, картинка та сама, а поза гілкою нічого не читаємо
     const bool FULL=${full}; float G(vec2 p,vec4 d,int k){return ${full ? 'N(p,k)' : 'textureGrad(uNoise,p,d.xy,d.zw)[k]'};} vec4 dd(vec2 p){return vec4(dFdx(p),dFdy(p));}
     const vec2 FS=vec2(${FX}.,${FY}.);
     void ground(out vec3 col){vec2 p=vWP.xz;float dist=length(vWP-cameraPosition),dry;vec3 gr=grassCol(p,dry);
      vec2 q=vec2(${CT.toFixed(6)}*p.x+${ST.toFixed(6)}*p.y,-${ST.toFixed(6)}*p.x+${CT.toFixed(6)}*p.y)/FS;float j=floor(q.y);q.x+=j*.37;vec2 id=floor(q),m=(q-id)*FS;
      vec4 L=texture2D(uFields,(mod(id,64.)+.5)/64.);float ty=floor(L.r*255.+.5);float e=min(min(m.x,FS.x-m.x),min(m.y,FS.y-m.y));
      float big=N(p/310.,1),mid=N(p/37.,1),fin=N(p/3.1,1),gn=N(p/1.1,0);vec3 c;gBump=.5;
      float w7=fwidth(m.y),r7=sin(m.y*6.2832/.7),f7=smoothstep(.42,.12,w7);
      if(ty<.5){vec3 leaf=vec3(.085,.125,.022),head=vec3(.62,.36,.018);float k=N(m/vec2(2.9,2.1),0);c=mix(leaf,head,.42+.3*smoothstep(.45,.62,k)*f7+.16*(mid-.5));c*=.8+.25*r7*f7;}
      else if(ty<1.5){float sw=smoothstep(.25,.0,abs(fract(m.y/7.6)-.5));c=mix(vec3(.46,.335,.135),vec3(.58,.44,.2),mid);c*=.86+.2*sw;c*=mix(1.,.72+.5*N(vec2(m.y*.9,m.x*.05),3),smoothstep(.5,.05,w7));c=mix(c,vec3(.2,.16,.07),smoothstep(.58,.8,big)*.35);}
      else if(ty<2.5){c=mix(vec3(.036,.027,.021),vec3(.075,.056,.042),mid*.6+fin*.5);float fr=sin(m.y*6.2832/.42);c*=1.+.28*fr*smoothstep(.3,.06,w7);gBump=1.7;}
      else if(ty<3.5){c=mix(vec3(.09,.125,.024),vec3(.23,.215,.07),mid*.7+big*.3);c*=.82+.3*r7*f7;}
      else if(ty<4.5){c=mix(gr*1.1,vec3(.20,.21,.07),.45);}
      else {c=mix(vec3(.055,.135,.02),vec3(.09,.17,.03),mid);c=mix(c,vec3(.07,.05,.036),smoothstep(.0,.6,r7)*.45*f7);}
      c*=.82+.36*big;c*=.84+.32*gn*smoothstep(120.,20.,dist)+.16*smoothstep(20.,120.,dist);
      // польова дорога вздовж межі: дві колії
      float ed=e+(mid-.5)*2.;float fieldK=smoothstep(4.2,5.2,ed);float tr=(1.-smoothstep(.3,.68,abs(abs(e-2.4)-.85)))*step(.5,L.g);vec3 gt=mix(gr,vec3(.35,.275,.18)*(.72+.5*fin),tr*.88);
      float rd=vLand.r*127.5;float verge=smoothstep(17.,24.,rd+(fin-.5)*9.);fieldK*=verge*(1.-smoothstep(.35,.6,vLand.g+(mid-.5)*.3));
      gt=mix(gr,gt,max(verge,smoothstep(3.,-1.,e-3.6)*step(.5,L.g))*(1.-vLand.g));
      col=mix(gt,c,fieldK);gBump=mix(.7,gBump,fieldK);
      // узлісся, пісок біля води
      col=mix(col,mix(vec3(.05,.045,.022),vec3(.10,.085,.035),fin),smoothstep(.15,.75,vLand.b)*.8);
      float sh=vLand.a;col=mix(col,mix(vec3(.42,.34,.21),vec3(.52,.44,.29),fin),smoothstep(.45,.62,sh+(mid-.5)*.22));col*=1.-.55*smoothstep(.72,.8,sh);
      float cl=smoothstep(uClay.z*1.25,uClay.z,distance(p,uClay.xy))*smoothstep(.90,.78,vSl+(mid-.5)*.10+(fin-.5)*.06);vec2 c0=p/83.,c1=vec2(p.x+p.y,vWP.y*5.)/41.,c2=vec2((p.x-p.y)*.9,vWP.y*.35)/5.;vec4 d0=dd(c0),d1=dd(c1),d2=dd(c2);if(FULL||cl>.001)cl*=smoothstep(.5,.66,G(c0,d0,1)*.7+mid*.3);col=mix(col,gr*mix(vec3(.72,.95,.62),vec3(1.),dry),smoothstep(.985,.95,vSl)*(1.-cl));if(FULL||cl>.001){vec3 lo=mix(vec3(.36,.27,.155),vec3(.50,.405,.27),G(c1,d1,1))*(.62+.55*G(c2,d2,1)+.2*gn);col=mix(col,lo,cl*.9);}
      float dirt=smoothstep(3.,0.,rd-1.)*.55;col=mix(col,vec3(.2,.165,.115)*(.7+.6*gn),dirt*fin);
      // зимою: з-під снігу видно борозни, стерню й рядки озимини – поля лишаються різними
      gSn=1.;if(FULL||uSnow>.001){float bare=ty<.5?.22-.1*r7*f7:ty<1.5?.2+.16*smoothstep(.45,.7,N(vec2(m.y*.9,m.x*.05),3))*smoothstep(.5,.05,w7):ty<2.5?.3+.34*sin(m.y*6.2832/.42)*smoothstep(.3,.06,w7):ty<3.5?.2-.12*r7*f7:ty<4.5?.08:.34+.26*r7*f7;
      gSn=1.-mix(.03+.42*smoothstep(.56,.8,fin*.6+gn*.4)*smoothstep(140.,25.,dist)+.05*dry,clamp(bare*mix(1.,.45,smoothstep(20.,160.,dist))+(big-.5)*.2+(mid-.5)*.2,0.,1.),fieldK);gSn*=1.-.3*smoothstep(.2,.8,vLand.b);}
      gRough=1.;col*=mix(1.,.62,uWet);}`,
    fColor: 'vec3 gc;ground(gc);diffuseColor.rgb=gc;', fRough: 'roughnessFactor=mix(1.,.72,uWet);', fSnow: 'sk*=gSn;',
    fNormal: full ? `{float dc=length(vWP-cameraPosition),k=smoothstep(110.,8.,dc)*gBump*(1.-.45*uSnow);if(k>.01){vec2 p=vWP.xz/2.3,e=vec2(.006,0.);float h=N(p,1)+.35*N(p*2.7,0);vec2 g=vec2(N(p+e.xy,1)+.35*N((p+e.xy)*2.7,0)-h,N(p+e.yx,1)+.35*N((p+e.yx)*2.7,0)-h)/e.x;normal=bump(normal,g*.17*k);}}`
      : 'normal=bump(normal,texture2D(uRelief,vWP.xz/2.3).rg*.17*smoothstep(110.,8.,length(vWP-cameraPosition))*gBump*(1.-.45*uSnow));'
  }, { uFields: { value: lut }, uRelief: { value: relief?.texture ?? null }, uClay: { value: new THREE.Vector3(...(c => c ? [...c.at, Math.max(c.a, c.b)] : [0, 0, 1e-3])((roads.map.hills ?? []).find(h => h.clay))) } });
  m.userData.dispose = () => lut.dispose(); return m;
}

export const PAINT = `float ln(float d,float w,float aa){return clamp((w*.5-abs(d))/aa+.5,0.,1.)*min(1.,w/aa);}`;
export const WETGL = `
 float pud=0.; void wetRoad(inout vec3 c,vec2 p,float track){float a=N(p/19.,1)*.6+N(p/6.,1)*.4+track*.09;pud=smoothstep(.6-.16*uWet,.66,a)*uWet;c*=mix(1.,.5,uWet*(.75+.25*pud));}`;

/** Випадкове за номером клітинки; крайка латки; сліди гальмування: q – скільки метрів лишилося до стоп-лінії */
const ROADGL = `float gA,gPaint,gTar,gOil,gNew,gPx,gHole,gTrk,gDry,gSk,gSd,gSh; vec2 gRim;
 /** Шум для плавних плям: без анізотропії, рівень за розміром пікселя gPx, м; c – розмір плитки, м */
 float S(vec2 p,float c,int k){return textureLod(uNoise,p/c,log2(max(1.,gPx*1024./c)))[k];}
 float hh(vec2 p){p=fract(p*vec2(.1031,.1030)+vec2(.17,.31));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13+p.y*3.71);}
 float skid(float q,float x,vec2 id,float aa){float e=.6+15.*hh(id),l=8.+18.*hh(id+3.),o=(hh(id+5.)-.5)*.7+(q-e)*(hh(id+7.)-.5)*.012,t=abs(abs(x-o)-.93);
  return smoothstep(e,e+.5,q)*smoothstep(e+l,e+l*.25,q)*(.55+.45*hh(id+9.))*(ln(t-.09,.13,aa)+ln(t+.09,.13,aa));}`;

/** streets = [[s0, s1]] – міські вулиці (у мітках полотна): асфальт до бордюру, без крайової лінії, край – для стоянки; бічним дорогам місто позначає дробова частина aRoad.w */
/** slabs = [s0, s1] – ділянка кільця з бетонними плитами; stops = [[s, dir]] – стоп-лінії, перед якими гальмують; full = false – спрощене полотно (лише латки й колії); holes = [{ at: Vector4(x, z, r, depth), on: Vector2(пікет у мітках полотна, lat) }] – ями за зростанням s */
export function roadMaterial(slabs = [0, 0], stops = [], full = true, holes = [], streets = []) {
  const NT = Math.max(1, streets.length), NS = Math.max(1, stops.length), NH = Math.max(1, holes.length), F = code => (full ? code : '');
  return worldMat({ roughness: 0.88 }, {
    vPars: `attribute vec4 aRoad; attribute vec3 aExit; varying vec2 vR; flat varying vec3 vE; flat varying vec2 vK; flat varying vec2 vStop; flat varying vec2 vHole; uniform vec2 uStops[${NS}]; uniform vec4 uHoles[${NH}];`,
    vBegin: `vHole=vec2(0.); if(aRoad.w<1.5){vec2 w=(modelMatrix*vec4(position,1.)).xz;for(int i=${NH}-1;i>=0;i--)if(distance(w,uHoles[i].xy)<24.)vHole=vec2(float(i),vHole.y+1.);}
 vR=aRoad.xy; vK=aRoad.zw; vE=aExit; vStop=vec2(-1e5); if(aRoad.w<1.5)for(int i=0;i<${NS};i++){vec2 t=uStops[i];if(t.y>0.){if(abs(t.x-aRoad.y)<abs(vStop.x-aRoad.y))vStop.x=t.x;}else if(abs(t.x-aRoad.y)<abs(vStop.y-aRoad.y))vStop.y=t.x;}`,
    fPars: `varying vec2 vR; flat varying vec2 vK; flat varying vec2 vStop; flat varying vec3 vE; flat varying vec2 vHole; uniform sampler2D uStone; uniform vec2 uSlabs; uniform vec2 uStreets[${NT}]; uniform vec4 uHoles[${NH}]; uniform vec2 uHoleR[${NH}];${COMMON}${PAINT}${WETGL}${ROADGL}${TRACK_GL}`,
    fColor: `{float lat=vR.x,s=vR.y,al=abs(lat);vec2 p=vWP.xz;float dist=length(vWP-cameraPosition),g0=N(p/.9,0),g1=N(p/4.7,1),g2=N(p/33.,1),aa=max(fwidth(lat),.004),as=max(fwidth(s),.004);
      gPx=sqrt(aa*as);bool ring=vK.y<1.5,side=vK.y>1.5&&vK.x>3.;float town=vK.y>1.5?step(.1,fract(vK.y)):0.;if(vK.y<.5)for(int i=0;i<${NT};i++)town=max(town,step(uStreets[i].x,s)*step(s,uStreets[i].y));float ak=al-2.35*town;float ld=step(0.,lat);gTar=gOil=gNew=gHole=gTrk=gDry=0.;gRim=vec2(0.);
      // асфальт різного віку: межі ділянок – справжні шви укладання
      float sec=floor(s/260.+.4*sin(s/610.)),age=hh(vec2(sec,4.));vec3 a=mix(vec3(.098,.094,.089),vec3(.178,.166,.149),age*.7+g2*.4);
      // колії й масляна смуга: блукають у смузі, місцями майже зникають, перед стоп-лінією темніші
      float far1=S(vec2(s,36.+64.*ld),173.,1),ln0=abs(al-1.875+(far1-.5)*.5),q=ld>.5?vStop.x-s:s-vStop.y,wait=ring?smoothstep(75.,6.,q)*step(-1.,q):0.;
      float tr=exp(-sq((ln0-.92)/.33)),tk=clamp((.15+1.5*far1)*(.7+.6*g1)+.5*wait,.25,1.5),road=vK.y<2.5?1.:.4;a*=1.-.34*tr*tk*road;gTrk=tr*tk*road;
      gOil=exp(-pow(ln0/.36,2.))*clamp((.1+.9*g1)*(.5+g2)+.55*wait,0.,1.3)*road;a*=1.-.3*gOil;
      ${F(`float dr=smoothstep(.64,.74,S(p+.9,2.3,1))*exp(-pow(ln0/.55,2.));a*=1.-.4*dr*road;gOil+=dr*.6;`)}
      a*=.72+.56*g0*smoothstep(90.,8.,dist)+.28*smoothstep(8.,90.,dist);a*=.87+.28*g1;
      ${F(`a*=mix(1.,texture2D(uStone,p/1.3).r/textureLod(uStone,vec2(.5),10.).r,.62);`)}
      if(ring&&al<4.4){
       // латки: дрібні на вибоїнах і довгі карти; різний вік – різний тон, по краю бітум
       float ragged=S(p+2.,3.9,1);for(int k=0;k<2;k++){float C=k==0?13.:59.;vec2 id=vec2(floor(s/C)+float(k)*911.,ld*7.+3.);if(hh(id)>(k==0?.2:.46))continue;float h1=hh(id+17.),h2=hh(id+31.),h3=hh(id+47.),wide=step(.62,h2);
        float len=k==0?.7+2.4*h1:5.+30.*h1*h1,w=k==0?.6+1.2*h2:mix(1.1+1.2*h2,3.62,wide),x0=.3+(C-len-.6)*h3,y0=k==0?.35+(3.3-w)*h1:mix(.3+(3.2-w)*h1,.06,wide);
        vec2 v=vec2(fract(s/C)*C-x0,al-y0)+(vec2(g1,ragged)-.5)*(k==0?.22:.1);vec2 dd=min(v,vec2(len,w)-v);float d=min(dd.x,dd.y),e=max(aa,as),in_=smoothstep(-.01,.03+e,d),t=hh(id+61.);
        vec3 pc=t<.42?vec3(.056,.056,.059):t<.72?vec3(.098,.095,.091):vec3(.172,.164,.152);a=mix(a,pc*(.68+.64*g0)*(1.-.16*tr*tk),in_*.88);gNew=max(gNew,in_*step(t,.42));gTar=max(gTar*(1.-in_),ln(d-.02+(g0-.5)*.03,.03+.045*h3,e)*step(.25,h1)*.85);}
       ${F(`// тріщини: сітка на втомлених місцях, поперечні й поздовжні; частину залито бітумом
       float tired=smoothstep(.5,.66,S(p,83.,1)*.5+g2*.35+age*.15)*smoothstep(70.,10.,dist)*(1.-gNew);if(tired>.01){vec2 pr=mat2(.83,.56,-.56,.83)*p+(vec2(g2,S(p+8.,27.,1))-.5)*9.;a*=1.-.62*S(pr,12.7,2)*tired*(.35+.65*tr);}
       if(dist<150.){
       for(int k=0;k<2;k++){float C=k==0?27.:41.,id=floor(s/C)+float(k)*503.,h=hh(vec2(id,2.));if(h>.62)continue;float e0=mod(s,C)-3.-(C-6.)*hh(vec2(id,5.));if(abs(e0)>1.6)continue;float wv=(S(vec2(lat,h*28.),9.,1)-.5)*2.2+(S(vec2(lat,h*8.5),1.1,1)-.5)*.22,half_=step(.4,h)*step(0.,lat*(h-.5));
        float e=e0-wv,seal=step(.24,h);float l=ln(e,seal>.5?.05+.06*hh(vec2(id,8.)):.022,as)*step(al,4.12)*(1.-half_);gTar=max(gTar,l*seal);a*=1.-.7*l*(1.-seal);}
       {float C=97.,id=floor(s/C)+ld*77.,h=hh(vec2(id,11.));if(h<.55){float u=mod(s,C),c0=h<.2?.95:h<.38?2.85:3.45,wv=(S(vec2(s,h*115.),23.,1)-.5)*.8+(S(vec2(s,h*24.),2.7,1)-.5)*.16,l0=10.+30.*hh(vec2(id,13.)),l1=l0+16.+38.*hh(vec2(id,15.));gTar=max(gTar,ln(al-c0-wv,.075,aa)*smoothstep(l0,l0+1.,u)*smoothstep(l1,l1-1.,u));}}}`)}
       a*=1.-.5*ln(lat-.12-(g2-.5)*.12,.03,aa);
       ${F(`// сліди гальмування: перед стоп-лініями й зрідка на перегоні
       float x=al-1.875,sk=0.;if(dist<120.&&abs(abs(x)-.93)<.75){if(q>0.&&q<48.){vec2 id=vec2(floor(ld>.5?vStop.x:vStop.y),ld);for(int i=0;i<3;i++)sk=max(sk,skid(q,x,id+float(i)*19.,aa));}
       {float C=230.,id=floor(s/C)+ld*131.;if(hh(vec2(id,21.))<.4){float u=mod(s,C);sk=max(sk,skid((ld>.5?C-u:u)-60.-90.*hh(vec2(id,23.)),x,vec2(id,25.),aa));}}}
       a*=1.-.6*min(sk,1.)*(.55+.6*g0);`)}
       a=mix(a,vec3(.026,.025,.025)*(.8+.5*g0),min(gTar,1.)*.9);
      }
      if(ring&&s>uSlabs.x&&s<uSlabs.y){float jl=5.,id=floor(s/jl),hs=hh(vec2(id,step(0.,lat)));vec3 b=mix(vec3(.205,.198,.182),vec3(.295,.28,.25),hs*.6+g2*.4)*(.74+.3*g0+.2*g1);b*=1.-.24*tr*tk;b=mix(b,vec3(.10,.095,.09)*(.7+.6*g0),step(.9,hs)*.8);
       float js=mod(s+jl*.5,jl)-jl*.5+(g1-.5)*.05;float j=max(ln(js,.05,as),ln(lat,.045,aa)*step(.2,hs));b=mix(b,vec3(.035,.032,.03),j*.92);b*=1.-.35*exp(-abs(js)*5.)*(.5+g1);b*=1.-.55*N(p/7.,2)*smoothstep(.52,.7,g2*.5+hs*.35);a=b;gTar=j;}
      // ями: здалеку темна пляма, зблизька рваний край, стінка з боку, що далі від ока, дно з щебеню й тінь від краю
      if(vHole.y>.5&&al<4.7&&dist<170.){vec3 V=normalize(vWP-cameraPosition);float e=max(aa,min(as,.12));
       for(int i=0;i<3;i++){if(float(i)>=vHole.y)break;int hi=int(vHole.x+.5)+i;vec4 H=uHoles[hi];vec2 v=p-H.xy;float l=length(v);
        // розбита ділянка довкола: темна, витягнута вздовж смуги – її видно здалеку, коли сама яма ще в кілька пікселів
        {vec2 q=(vec2(s,lat)-uHoleR[hi])/vec2(6.8,1.35);float z=smoothstep(1.15,.25,length(q)+(S(p+H.yx,2.9,1)-.5)*1.3+(g1-.5)*.5);a*=1.-.62*z;gOil+=.3*z;gDry=max(gDry,smoothstep(1.9,.5,length(q)));}
        if(l>H.z*3.+1.7)continue;vec2 n=v/max(l,1e-3);
        float w0=S(p+H.yx,1.7,1)-.5,w1=S(p+H.xy,.53,1)-.5,R=H.z*(1.+w0*1.1+w1*.35),in_=smoothstep(e,-e,l-R),ring_=smoothstep(R*2.3+.35,R,l);
        a=mix(a,vec3(.27,.245,.2)*(.7+.6*g0),.6*smoothstep(R*1.75+e,R*1.08,l)*(.45+.55*smoothstep(.35,.6,S(p*1.3+H.xy,3.7,1))));   // викришений край: світлий щебінь, на ньому темна яма видна здалеку
        ${F(`a*=1.-.7*S(p*1.7+3.,9.1,2)*ring_*smoothstep(80.,20.,dist);`)}
        if(in_>.003){vec2 dv=V.xz/max(-V.y,.04)*H.w,f=v+dv,sh=f+uSunDir.xz/max(uSunDir.y,.12)*H.w;float lf=length(f),fl=smoothstep(R*.97,R*.8,lf),lit=max(dot(-n,uSunDir.xz),0.);
         float peb=smoothstep(.42,.7,N((p+dv*fl)/.61,0));vec3 bed=mix(vec3(.036,.032,.027),vec3(.075,.065,.051),g1)*(.45+1.5*peb)*(1.-.55*smoothstep(R*.72,R*1.02,length(sh))),wl=vec3(.02,.019,.018)*(.7+1.8*lit)*(.7+.6*g0);
         a=mix(a,mix(wl,bed,fl),in_);gHole=max(gHole,in_);gRim=mix(gRim,n*1.1*(1.-fl),in_);gTar*=1.-in_;gOil*=1.-in_;gNew*=1.-in_;gTrk*=1.-in_;}
        ${F(`else if(dist<45.&&l<R*2.6){vec2 gq=mat2(.8,.6,-.6,.8)*p*15.,id=floor(gq);float r=hh(id+41.);if(r<.42*smoothstep(R*2.6,R,l)){vec2 o=(vec2(hh(id+5.),hh(id+9.))-.5)*.5;float d=length(fract(gq)-.5-o),rr=.13+.24*hh(id+13.),w=fwidth(gq.x)+fwidth(gq.y);a=mix(a,mix(vec3(.05,.048,.045),vec3(.27,.25,.215),hh(id+21.)),smoothstep(rr+w*.5,rr-w*.5,d)*min(1.,rr/w)*.9);}}`)}}}
      if(town>.5){a*=1.-.3*smoothstep(5.,6.3,al)*(.5+g1);a*=1.-.35*ln(al-4.2-(g2-.5)*.08,.05,aa);a*=1.-.4*smoothstep(.62,.72,S(p+5.,2.9,1))*smoothstep(4.5,4.9,al);}
      float crumble=ak+((g1-.5)*.3+(g0-.5)*.16)*(1.-town);gA=1.-smoothstep(4.12,4.26,vK.y==1.?al*0.:crumble);
      // узбіччя й укіс
      float st=N(p/.37,0),sk0=smoothstep(26.,3.,dist);vec3 gv=mix(vec3(.19,.172,.138),vec3(.30,.275,.225),g1)*(.55+.9*g0);gv*=mix(1.,.42+1.15*smoothstep(.25,.75,st),sk0);float dry;vec3 gr=grassCol(p,dry);gv=mix(gv,vec3(.19,.15,.105)*(.7+.5*g1),smoothstep(.45,.7,g2)*.6);
      vec3 base=mix(gv,gr,smoothstep(5.,6.2,al+(g1-.5)*2.4));
      // польовий з'їзд: дві накочені колії від поля й бруд, винесений на асфальт
      if(vE.z>.5&&vK.y<.5&&al>1.2){float u=s-vE.x-vE.y*(al-10.)+(g1-.5)*.7,wd=mix(3.1,1.5,smoothstep(4.4,8.5,al)),body=1.-smoothstep(wd-.5,wd+.6,abs(u)+(g0-.5)*.5),rut=1.-smoothstep(.3,.68,abs(abs(u)-.85));vec3 mud=vec3(.35,.275,.18)*(.72+.5*g1)*(.8+.4*g0);
       base=mix(base,mud,body*mix(.92,.3+.62*rut,smoothstep(5.,8.5,al)));a=mix(a,mud*.8,.6*smoothstep(1.4,4.1,al)*exp(-sq((u-(4.2-al)*.6*sign(lat))/2.6))*smoothstep(.3,.6,g1));}
      vec3 c=mix(base,a,gA);
      // розмітка: одні ділянки свіжі, інші стерті колесами й обсипані на тріщинах
      float th=mix(.08,.63,smoothstep(.41,.56,S(vec2(s,196.),311.,1)*.65+g2*.35)),wear=smoothstep(th-.17,th+.09,g0*.4+g1*.3+S(p+.8,1.37,1)*.3+.05)*(1.-.75*min(gTar,1.))*.92,pt=0.;
      if(ring){float ds=mod(s,12.),on=vK.x<.5?step(ds,3.):vK.x<1.5?1.:vK.x<2.5?0.:step(ds,9.);if(vK.x<.5||vK.x>2.5){float e=vK.x<.5?3.:9.;on=clamp((e*.5-abs(ds-e*.5))/as+.5,0.,1.);on=mix(on,e/12.,smoothstep(3.,9.,as));}
       pt=max(on*ln(lat,.13,aa),(vK.x>1.5&&vK.x<2.5?0.:1.)*(1.-town)*ln(al-3.72,.12,aa));}
      else if(side&&vR.y>26.){pt=ln(lat,.12,aa)*mix(clamp((1.5-abs(mod(s,12.)-1.5))/as+.5,0.,1.),.25,smoothstep(3.,9.,as))*smoothstep(vK.x*.62,vK.x*.5,s);}
      if(side){float end=smoothstep(vK.x*.6,vK.x*.95,s+(g1-.5)*22.);c=mix(c,mix(gv*.85,gr,smoothstep(1.2,2.6,al+(g1-.5)*1.4)*.8+.12),end*gA+0.*end);gA*=1.-end;}
      gPaint=pt*wear*gA*(1.-gHole);c=mix(c,vec3(.7,.7,.68)*(.8+.3*g0),gPaint);
      ${F(`// пісок, наметений на край асфальту, і гравій, розкиданий колесами
      if(al>3.2&&town<.5&&(vK.y<1.||vK.y>1.5)){float sd=smoothstep(.45,.62,S(p+2.,2.9,1)*.4+S(p,19.3,1)*.6),in1=smoothstep(3.5,4.2,al+(g1-.5)*.7)*smoothstep(5.6,4.6,al);c=mix(c,mix(vec3(.27,.235,.175),vec3(.36,.315,.24),g1)*(.62+.7*g0),sd*in1*.78);gPaint*=1.-.7*sd*in1;gA*=1.-.6*sd*in1;
       if(dist<24.){float dn=smoothstep(3.6,4.8,al)*smoothstep(6.4,5.2,al)*smoothstep(.38,.62,S(p+.3,1.7,1)*.5+g1*.5);for(int k=0;k<2;k++){vec2 gq=mat2(.79,.61,-.61,.79)*p*(k==0?9.:17.),id=floor(gq);float r=hh(id+vec2(311.,97.));if(r>.75*dn)continue;vec2 o=(vec2(hh(id+5.),hh(id+9.))-.5)*.6,e=(fract(gq)-.5-o)*mat2(1.,.35,-.2,1.25);float rr=.12+.2*hh(id+13.),w=max(fwidth(gq.x),fwidth(gq.y));
        c=mix(c,gv*mix(.6,1.5,hh(id+21.)),smoothstep(rr+w,rr-w,length(e))*min(1.,rr/w)*smoothstep(24.,10.,dist)*.85);}}}`)}
      if(gA>.01){wetRoad(c,p,tr*tk);float w=smoothstep(.45,.9,gHole)*smoothstep(.12,.45,uWet);pud=max(pud*(1.-gDry),w);c*=1.-.6*w;}else c*=mix(1.,.6,uWet);
      // сніг: темні мокрі колії, сіра каша між ними й біля крайки, відвали від плуга на узбіччі. gSk – покрив, gSd – бруд, gSh – висота відвалу
      if(uSnow>.001){float n=(g1-.5)*.5+(g0-.5)*.3+(g2-.5)*.25,ends=vK.y>2.5?.0:1.,trk=snowTrack(s,al,ld,n*.55)*ends,mid=smoothstep(1.35,.2,al+n*.8)*ends,edge=smoothstep(3.05,4.1,al+n*.9);
       float fine=(N(p/.31,0)-.5)*.55+(N(p/1.3,1)-.5)*.5,slush=clamp(.56+n*1.5+.28*mid+.3*edge,0.,1.);gSk=mix(slush,.02+.16*smoothstep(.55,.8,g1),trk);{float k=smoothstep(.12,.78,gSk+fine);gSk=mix(k,gSk,.25);}gSd=clamp(.62-.22*mid-.2*edge+n*.4,0.,1.);if(vK.y>2.5){gSk=clamp((vK.y>3.5?.2:.5)+n*1.7,0.,1.);}
       float out_=smoothstep(4.1,4.7,ak+n*.5);gSk=mix(gSk,1.,out_);gSd=mix(gSd,.5*smoothstep(6.6,4.6,ak),out_);
       float lump=.55*S(p,2.1,1)+.3*S(p+.7,.83,1)+.35*g1;gSh=vK.y>.5&&vK.y<1.5?0.:(.16+.5*lump)*mix(smoothstep(4.25,5.05,al)*smoothstep(6.9,5.5,al),.4*smoothstep(5.7,6.2,al),town);
       c*=mix(1.,.62,gA*(1.-.5*gHole));gPaint*=1.-gSk;}
      diffuseColor.rgb=c;}`,
    fSnow: `sk=gSk;sc=mix(sc,vec3(.27,.262,.25)*(.8+.4*s0),gSd);roughnessFactor=mix(roughnessFactor,.34+.2*s0,gA*(1.-gSk)*uSnow);
     {float dc=length(vWP-cameraPosition);if(gSh>.001&&dc<90.){vec3 a=dFdx(vWP),b=dFdy(vWP),r1=cross(b,sn),r2=cross(sn,a);float dt=dot(a,r1);vec3 g=sign(dt)*(dFdx(gSh)*r1+dFdy(gSh)*r2);normal=normalize((viewMatrix*vec4(abs(dt)*sn-g*smoothstep(90.,25.,dc)*uSnow,0.)).xyz);}}`,
    fRough: '{float gz=pow(1.-clamp(normalize(cameraPosition-vWP).y,0.,1.),6.);roughnessFactor=mix(.98,.9-.32*min(gTar,1.)-.12*min(gOil,1.)-.06*gNew-(.16+.2*gTrk)*gz*(1.-gHole),gA);}roughnessFactor=mix(roughnessFactor,mix(.75,mix(.32,.05,pud),gA),uWet);roughnessFactor=mix(roughnessFactor,.55,gPaint*(1.-uWet));',
    fNormal: `{if(gHole>.01)normal=bump(normal,gRim*(1.-pud));float dc=length(vWP-cameraPosition),k=(1.+1.6*gHole)*smoothstep(45.,3.,dc)*(1.-.92*pud)*mix(2.2,1.-.8*min(gTar,1.),gA);${F(`if(gA>.5&&dc<14.){float w=smoothstep(14.,5.,dc)*(1.-min(gTar,1.))*(1.-gHole)*(1.-pud);vec2 q=vWP.xz/1.3,d=vec2(.0016,0.);float h=texture2D(uStone,q).g;normal=bump(normal,vec2(texture2D(uStone,q+d.xy).g-h,texture2D(uStone,q+d.yx).g-h)*.42*w);k*=1.-.75*w;}`)}vec2 p=vWP.xz/.55,e=vec2(.004,0.);float h=N(p,0);normal=bump(normal,vec2(N(p+e.xy,0)-h,N(p+e.yx,0)-h)/e.x*.022*k);
      if(uRain>.05&&dc<40.){vec2 q=vWP.xz*3.;for(int i=0;i<2;i++){vec2 id=floor(q),f=fract(q)-.5;float r=hh(id+float(i)*7.),t=fract(uTime*1.3+r);vec2 o=(vec2(hh(id+1.),hh(id+2.))-.5)*.5;float d=length(f-o);float w=sin((d-t*.45)*42.)*smoothstep(.09,0.,abs(d-t*.45))*(1.-t);normal=bump(normal,normalize(f-o+1e-4)*w*.3*uRain*(.25+pud)*smoothstep(40.,10.,dc)*gA);q=q*1.7+3.3;}}}`
  }, { uStreets: { value: streets.length ? streets.map(q => new THREE.Vector2(...q)) : [new THREE.Vector2(1e6, 1e6)] }, uSlabs: { value: new THREE.Vector2(...slabs) }, uStone: U.uStone, uHoles: { value: holes.length ? holes.map(h => h.at) : [new THREE.Vector4(1e6, 1e6, 0.3, 0)] }, uHoleR: { value: holes.length ? holes.map(h => h.on) : [new THREE.Vector2(1e6, 0)] }, uStops: { value: stops.length ? stops.map(([s, d]) => new THREE.Vector2(s, d)) : [new THREE.Vector2(-1e5, 1)] } });
}

/** Бетон двору: плити, шви, плями; lamps – плями світла від ліхтарів уночі */
export function yardMaterial(lampSpots) {
  return worldMat({ roughness: 0.92 }, {
    vPars: 'attribute vec4 aRoad; varying vec3 vR; flat varying float vS;', vBegin: 'vR=aRoad.xyw; vS=aRoad.z;',
    fPars: `varying vec3 vR; flat varying float vS; uniform vec3 uSpots[${Math.max(1, lampSpots.length)}];${COMMON}${PAINT}${WETGL}${CLEAR_GL}`,
    fColor: `{vec2 p=vWP.xz,q=vR.xy;float g0=N(p/1.1,0),g1=N(p/5.3,1),g2=N(p/29.,1),aa=max(fwidth(q.x),fwidth(q.y));vec2 sl=vec2(3.5,6.),id=floor(q/sl),f=(fract(q/sl)-.5)*sl;
      float tone=fract(sin(dot(id,vec2(12.98,78.2)))*4375.5);vec3 c=mix(vec3(.25,.245,.235),vec3(.34,.33,.31),tone*.5+g2*.5);c*=.72+.3*g1+.26*g0;
      float j=max(ln(sl.x*.5-abs(f.x),.035,aa),ln(sl.y*.5-abs(f.y),.035,aa));c*=1.-.62*j;c*=1.-.5*N(p/8.,2)*smoothstep(.5,.66,g2);
      vec2 o=q-vec2(-24.,38.);float lane=smoothstep(7.,1.,abs(length(max(abs(q-vec2(-24.,30.))-vec2(13.,1.),0.))-13.));c*=1.-.3*lane*(.5+g1);c=mix(c,vec3(.045,.042,.04),smoothstep(.66,.8,g1*.55+N(p/2.7,1)*.45)*.6);
      // зона дока
      vec2 k=abs(q-vec2(-24.,44.))-vec2(10.,2.25);float fr=max(k.x,k.y),pt=ln(fr,.14,aa)*step(abs(fr),.2);float ht=fr<0.&&k.y>-.7?step(.5,fract((q.x+q.y)*.8)):0.;c=mix(c,vec3(.72,.47,.03),max(pt,ht*.8*smoothstep(.6,.1,aa))*smoothstep(.25,.5,g0*.4+g1*.6));
      pud=smoothstep(.6,.74,N(p/43.,1)*.7+N(p/11.,1)*.3+lane*.04)*uWet*uWet;c*=mix(1.,.55,uWet*(.8+.2*pud));if(vR.z>.02){float dry;c=mix(c,grassCol(p,dry),smoothstep(.2,1.4,vR.z+(g1-.5)*1.5));}diffuseColor.rgb=c;}`,
    // двір прибирають: сніг лишається під огорожею й острівцями, розмітку дока видно
    fSnow: '{vec2 q=vR.xy;float n=(s1-.5)*.9+(s0-.5)*.5,clr=yardClear(q,n*7.);sk=clamp(mix(.8,-.12,clr)+n*mix(1.,.8,clr),0.,1.);diffuseColor.rgb*=mix(1.,.6,clr*uSnow);sk=mix(sk,1.,smoothstep(.1,.9,vR.z));sc=mix(sc,vec3(.36,.355,.345),.55*(1.-smoothstep(.1,.9,vR.z))*(.6+.4*clr));}',
    fRough: 'roughnessFactor=mix(.93,mix(.46,.13,pud),uWet);',
    fNormal: `{float k=smoothstep(40.,3.,length(vWP-cameraPosition))*(1.-pud);vec2 p=vWP.xz/.8,e=vec2(.004,0.);float h=N(p,0);normal=bump(normal,vec2(N(p+e.xy,0)-h,N(p+e.yx,0)-h)/e.x*.015*k);}`,
    fEmit: `if(uNight>.01){float l=0.;for(int i=0;i<${Math.max(1, lampSpots.length)};i++){vec2 d=vWP.xz-uSpots[i].xz;l+=1./(1.+dot(d,d)*.018);}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.5)*min(l,1.6)*uNight*.62;}`
  }, { uSpots: { value: lampSpots.length ? lampSpots : [new THREE.Vector3(1e6, 0, 1e6)] } });
}
