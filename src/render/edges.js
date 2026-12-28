// Краї листя й трави. MSAA згладжує лише краї трикутників, а листок вирізає alphaTest – тож прозорість на межі віддаємо в покриття
// пікселя (alphaToCoverage). У three перехід починається від порога, і листя худне та дірявіє; тут він зсунутий назовні (0,9), крона лишається щільною.
import * as THREE from 'three';

const C = THREE.ShaderChunk, OLD = 'diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );';
if (!C.alphatest_fragment.includes(OLD)) throw new Error('three змінив alphatest_fragment');
C.alphatest_fragment = C.alphatest_fragment.replace(OLD, 'diffuseColor.a = clamp( ( diffuseColor.a - alphaTest ) / max( fwidth( diffuseColor.a ), 1e-4 ) + 0.9, 0.0, 1.0 );');
