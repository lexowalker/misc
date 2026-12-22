import * as THREE from 'three';
export async function init(G) { G.scene.background = new THREE.Color(0.02, 0.04, 0.07); const s = new THREE.DirectionalLight(0x9fc4ff, 1.4); s.position.copy(G.U.uMoonDir.value).multiplyScalar(50); G.scene.add(s, s.target); G.sky = { sun: s, setZone() {}, }; return {}; }
