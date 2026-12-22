// Baseline controller (placeholder body). Replaced by the player owner.
import * as THREE from 'three';
export async function init(G) {
  const S = G.layout.SPAWN, pos = new THREE.Vector3(S.x, G.terrain.height(S.x, S.z), S.z), vel = new THREE.Vector3(); let jumps = 0;
  const P = G.player = { pos, vel, facing: S.yaw, grounded: true, height: 1.8, state: 'idle', lockInput: false, gliding: false, teleport(x, y, z, yaw) { pos.set(x, y ?? G.phys.groundAt(x, z).y, z); vel.set(0, 0, 0); if (yaw != null) { P.facing = yaw; G.cam.yaw = yaw; } G.cam?.snap(); }, playAnim() {} };
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 6, 12), G.mat.lit(new THREE.MeshStandardMaterial({ color: 0x883322, roughness: .6 }), {})); m.castShadow = true; G.scene.add(m);
  return { update(dt) {
    const I = G.input, y = G.cam.yaw, fx = Math.sin(y), fz = Math.cos(y), rx = -fz, rz = fx; let mx = 0, mz = 0; if (!P.lockInput) { mx = rx * I.move.x + fx * I.move.y; mz = rz * I.move.x + fz * I.move.y; }
    const k = 1 - Math.exp(-dt * (P.grounded ? 12 : 4)); vel.x += (mx * 6.4 - vel.x) * k; vel.z += (mz * 6.4 - vel.z) * k; if (Math.hypot(mx, mz) > .1) P.facing = Math.atan2(mx, mz);
    if (P.grounded) jumps = 0; if (I.jump && !P.lockInput && jumps < 2) { vel.y = 9.2; jumps++; P.grounded = false; G.ev.emit('jump'); }
    P.gliding = !P.grounded && I.jumpHeld && vel.y < 0; vel.y -= 24 * dt; if (P.gliding) vel.y = Math.max(vel.y, -1.8); G.phys.move(P, dt); G.U.uPlayer.value.copy(pos); m.position.copy(pos); m.position.y += .9; m.rotation.y = P.facing;
    if (I.attune && !P.lockInput) G.ev.emit('pulse', pos.clone());
  } };
}
