// Дешевші тіні. Правимо спільну вставку three.js, але діє лише на матеріали з позначками SHADE_LOD чи SHADE_FEW; решта (і вся «Висока») рахує як раніше.
import * as THREE from 'three';

const K = 'shadowmap_pars_fragment', C = THREE.ShaderChunk, R = (a, b) => { if (!C[K].includes(a)) throw new Error('Немає вставки ' + a.slice(0, 40)); C[K] = C[K].replace(a, b); };
// SHADE_LOD: явний рівень 0. Менших рівнів у карти тіней немає, тож картинка та сама. Без нього на Windows (Direct3D) вибірки з гілки «чи в межах карти» виносяться назовні, і їх робить кожна точка, навіть далеко за картою
const TAP = 'float depth = unpackRGBAToDepth( texture2D( depths, uv ) );';
R(TAP, `#if defined( SHADE_LOD ) || defined( SHADE_FEW )
			float depth = unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) );
		#else
			${TAP}
		#endif`);
// SHADE_FEW: 4 вибірки замість 16, край м'який на один тексель. Лише для трави й листя: на дорозі вздовж борта на ходу біжать зубці
R('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', `#elif defined( SHADOWMAP_TYPE_PCF_SOFT ) && defined( SHADE_FEW )

			vec2 tx = vec2( 1.0 ) / shadowMapSize, st = shadowCoord.xy * shadowMapSize - 0.5, fr = fract( st ), p0 = ( floor( st ) + 0.5 ) * tx;
			shadow = mix( mix( texture2DCompare( shadowMap, p0, shadowCoord.z ), texture2DCompare( shadowMap, p0 + vec2( tx.x, 0.0 ), shadowCoord.z ), fr.x ),
				mix( texture2DCompare( shadowMap, p0 + vec2( 0.0, tx.y ), shadowCoord.z ), texture2DCompare( shadowMap, p0 + tx, shadowCoord.z ), fr.x ), fr.y );

		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )`);
