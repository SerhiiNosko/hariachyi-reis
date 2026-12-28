// Спільна «студія» для 3D-сцен технологічних карт: рендер, світло, підлога, орбіта.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class Stage {
  constructor(canvas, camPos, target) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x15130f);
    s.fog = new THREE.Fog(0x15130f, 14, 34);
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.35;
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    this.camera.position.copy(camPos);
    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.target.copy(target); c.enableDamping = true; c.minDistance = 3; c.maxDistance = 20; c.maxPolarAngle = 1.5; c.enablePan = false;
    const key = new THREE.DirectionalLight(0xfff0e0, 2.2); key.position.set(4, 8, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    const rim = new THREE.DirectionalLight(0x88aaff, 1.0); rim.position.set(-5, 4, -4);
    s.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x302418, 0.35));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: 0x2a2621, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    const grid = new THREE.PolarGridHelper(6, 8, 6, 48, 0x3b352d, 0x3b352d); grid.position.y = 0.002; s.add(grid);
    this.updaters = [];
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      this.resize(); this.controls.update();
      const now = performance.now() / 1000; const dt = Math.min(0.05, now - (this.last || now)); this.last = now;
      this.updaters.forEach(f => f(dt, now));
      r.render(s, this.camera);
    };
    loop();
  }
  resize() {
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight;
    if (w && h && (c.width !== Math.round(w * this.renderer.getPixelRatio()) || c.height !== Math.round(h * this.renderer.getPixelRatio()))) {
      this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
  }
  dispose() { this.running = false; this.renderer.dispose(); this.controls.dispose(); }
}

export const metalMat = (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.38 });
export const MAT_COLORS = { st3: 0x8d8f92, st45: 0x7f8388, s65g: 0x6f747a, dc04: 0x9a9ca0, st40x: 0x787d84, ss321: 0xb9bdc2, cu: 0xc8794a, al: 0xc9ccd0 };
