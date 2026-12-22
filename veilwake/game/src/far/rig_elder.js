// Ooma's joints (assets owner). The geometry of elder.glb and elder_l.glb carries skin weights, the joint list sits in the mesh's userData.
// const rig = rigElder(gltf, material?)  -> { mesh, bones, hands, head, neck, solve() }
//   mesh   a SkinnedMesh, 1 unit tall like the model: scale and place it (or its parent) as you like, then add it to the scene
//   hands  move and turn this bone (model units). Both cupped hands are one rigid bowl. Rest position hands.rest, reachable up to about (0, .60, .20), just under the face
//   solve  call once per frame after moving hands or chest: bends elbows and shoulders so that the arms follow. Allocates nothing
// head, neck and chest are ordinary bones: rotate them for breathing, bowing and looking.
import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Quaternion();
export function rigElder(gltf, material) {
  let src = null; (gltf?.scene || gltf)?.traverse(o => { if (o.isMesh) src ||= o; }); const J = src?.userData.joints; if (!J || !src.geometry.attributes.skinIndex) return null;
  const mesh = new THREE.SkinnedMesh(src.geometry, material || src.material), B = J.map(j => { const o = new THREE.Bone(); o.name = j.name; return o; });
  J.forEach((j, i) => { const P = j.parent < 0 ? null : J[j.parent].pos; B[i].position.set(j.pos[0] - (P ? P[0] : 0), j.pos[1] - (P ? P[1] : 0), j.pos[2] - (P ? P[2] : 0)); (P ? B[j.parent] : mesh).add(B[i]); });
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(B)); mesh.frustumCulled = false; const by = n => B[J.findIndex(j => j.name === n)], hands = by('hands'), at = n => J.find(j => j.name === n).pos; hands.rest = hands.position.clone();
  const arms = ['L', 'R'].map((s, i) => { const k = i ? -1 : 1, S = new THREE.Vector3(...at('arm' + s)), E = new THREE.Vector3(...at('fore' + s)), W = new THREE.Vector3(src.userData.wrist[0] * k, src.userData.wrist[1], src.userData.wrist[2]); return { arm: by('arm' + s), fore: by('fore' + s), k, up: E.clone().sub(S), low: W.clone().sub(E), l1: E.distanceTo(S), l2: W.distanceTo(E), grip: W.clone().sub(hands.rest) }; });
  const turn = (bone, from, to, parent) => { q.setFromUnitVectors(d.copy(from).normalize(), e.copy(to).normalize()); bone.quaternion.copy(parent).invert().multiply(q); }; // rotation in model space, brought under the parent
  const chest = by('chest'), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), pole = new THREE.Vector3(), dir = new THREE.Vector3();
  function solve() {
    chest.updateMatrix(); hands.updateMatrix(); by('root').updateMatrix(); m.multiplyMatrices(chest.parent.matrix, chest.matrix); p.setFromRotationMatrix(m);
    for (const A of arms) {
      a.copy(A.arm.position).applyMatrix4(m); b.copy(A.grip).applyMatrix4(hands.matrix).applyMatrix4(hands.parent.matrix); dir.subVectors(b, a); const D = Math.min(Math.max(dir.length(), Math.abs(A.l1 - A.l2) + 1e-4), (A.l1 + A.l2) * .9995); dir.normalize();
      const x = (A.l1 * A.l1 - A.l2 * A.l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, A.l1 * A.l1 - x * x)); pole.set(A.k * 1.0, -.75, -.35).addScaledVector(dir, -pole.dot(dir)).normalize(); // elbows point out and down
      c.copy(a).addScaledVector(dir, x).addScaledVector(pole, h); pole.subVectors(c, a); dir.subVectors(b, c); turn(A.arm, A.up, pole, p); Q1.copy(q); turn(A.fore, A.low, dir, Q1); Q2.copy(q);
    }
  }
  return { mesh, bones: B, hands, head: by('head'), neck: by('neck'), chest, solve, info: J };
}
