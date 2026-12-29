// Туман-завіса: одна формула для всього, що є в кадрі. Матеріали світу беруть її з AIR (shared.js), решта – люди, машини, тварини, тягач –
// через стандартний туман Three.js: його шматки шейдера тут доповнено. Поки туману немає (uVeil.x = 0), вони рахують рівно те саме, що й завжди.
import * as THREE from 'three';

/** Числа лежать у типізованих масивах: UniformsUtils.clone передає їх за посиланням, тож одне число бачать усі матеріали.
 *  uVeil: густина на метр (0 – туману немає), верх шару, завіса на небі 0…1, – ; колір, тепло до сонця, куди сонце */
export const VEIL = { uVeil: { value: new Float32Array(4) }, uVeilCol: { value: new Float32Array([1, 1, 1]) }, uVeilSun: { value: new Float32Array(3) }, uVeilDir: { value: new Float32Array([0, 1, 0]) } };
/** Густина, 1/м: за 25 м видно майже чисто, за 60 м – силует, за 150 м лишається 4 % */
export const THICK = 0.016, TOP = 9, FALL = 0.09, POWER = 1.3;
const f = v => v.toFixed(3);
export const VEIL_GL = `uniform vec4 uVeil; uniform vec3 uVeilCol,uVeilSun,uVeilDir;
/** Кількість туману від верху шару до h метрів над ним: нижче – стала густина, вище поволі спадає */
float veilH(float h){return h<0.?h:(1.-exp(-h*${f(FALL)}))/${f(FALL)};}
/** Скільки світла доходить крізь туман: v – від камери, d – його довжина. Степінь > 1: поруч чисто, а далечінь зникає поступово */
float veilT(vec3 v,float d){float h=cameraPosition.y-uVeil.y,k=abs(v.y)>.1?(veilH(h+v.y)-veilH(h))/v.y:exp(-max(h,0.)*${f(FALL)});return exp(-pow(max(k*d*uVeil.x,0.),${f(POWER)}));}
vec3 veilCol(vec3 d){float m=max(dot(d,uVeilDir),0.);return uVeilCol+uVeilSun*(.5*m*m*m*m+.5*pow(m,48.));}`;
/** Та сама формула для тестів: частка світла на відстані d по рівному, коли камера всередині шару */
export const seen = (d, fog = 1) => Math.exp(-((d * THICK * fog) ** POWER));

const C = THREE.ShaderChunk;
if (!C.opaque_fragment.includes('uVeil')) {
  C.fog_pars_vertex += '\n#if defined( USE_FOG ) && defined( FOG_EXP2 )\n varying vec3 vVeil;\n#endif\n';
  C.fog_vertex += '\n#if defined( USE_FOG ) && defined( FOG_EXP2 )\n vVeil = mvPosition.xyz * mat3( viewMatrix );\n#endif\n';
  C.fog_pars_fragment += `\n#if defined( USE_FOG ) && defined( FOG_EXP2 )\n varying vec3 vVeil;\n${VEIL_GL}\n#endif\n`;
  // саме тут, а не в fog_fragment: той стоїть після тональної корекції, і на medium та low темні люди й машини лишалися б наче вирізані.
  // VEIL_PREMULT – для матеріалів, у яких колір уже помножено на прозорість (скло машин): вони просто тануть, бо те, що за ними, вже в тумані
  C.opaque_fragment += `
#if defined( USE_FOG ) && defined( FOG_EXP2 )
	if ( uVeil.x > 0. ) {
	 float veilD = length( vVeil ), veilK = veilT( vVeil, veilD );
	 #ifdef VEIL_PREMULT
	  gl_FragColor *= veilK;
	 #else
	  gl_FragColor.rgb = mix( veilCol( vVeil / max( veilD, 1e-3 ) ), gl_FragColor.rgb, veilK );
	 #endif
	}
#endif
`;
  for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms.fogDensity) Object.assign(s.uniforms, VEIL);
}
