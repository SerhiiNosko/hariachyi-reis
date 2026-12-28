// Група світу й сонце. Рендер шукає їх сам (findSun у src/render/cascades.js): група зветься 'world', сонце – DirectionalLight прямо в ній. Інакше дальні тіні мовчки вимкнуться.
import * as THREE from 'three';
export function createStage(scene, quality) {
  const root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, 3); root.name = 'world'; sun.castShadow = quality.shadows; root.add(sun, sun.target); scene.add(root); return { root, sun };
}
