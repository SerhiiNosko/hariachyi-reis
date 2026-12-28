// Шорсткі поверхні проти сонця. У three будь-який діелектрик під малим кутом відбиває майже все світло (F90 = 1), тому асфальт
// виходить піщаним, а листя – білястим. На шорсткому нерівності затінюють одна одну, тож ковзний відблиск тут слабший; гладке, мокре й метал – як були.
import * as THREE from 'three';

const C = THREE.ShaderChunk, HEAD = 'material.specularF90 = 1.0;\n#endif';
if (!C.lights_physical_fragment.includes(HEAD)) throw new Error('three змінив lights_physical_fragment');
C.lights_physical_fragment = C.lights_physical_fragment.replace(HEAD, `${HEAD}
	material.specularF90 *= mix( 1.0, 0.2, smoothstep( 0.45, 0.9, roughnessFactor ) * ( 1.0 - metalnessFactor ) );`);
