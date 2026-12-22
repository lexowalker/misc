// The great hand. Two things the sculpt lacks: a forearm that can turn without wringing its wrist, and skin worth looking at from ten metres.
import * as THREE from 'three';
import { clamp, rng, TAU } from './util.js';

// Extra bones along both forearms, each taking a share of the turn of the hand. The skin that hung on one bone is spread over four.
// Returns turn(side): call it after the hand has been posed.
export function twistForearms(mesh, B, K, n = 3) {
  const sk = mesh.skeleton, bones = sk.bones.slice(), inv = sk.boneInverses.map(m => m.clone()), g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, v = new THREE.Vector3(), E = new THREE.Vector3(), ax = new THREE.Vector3(), out = {};
  for (const s of ['Left', 'Right']) {
    const F = B[s + 'ForeArm'], H = B[s + 'Hand']; if (!F || !H) continue; const ia = bones.indexOf(F), ids = [ia], tb = [], axis = H.position.clone().normalize();
    for (let k = 1; k <= n; k++) { const b = new THREE.Bone(); b.name = `${s}ForeArmTwist${k}`; b.position.copy(H.position).multiplyScalar(k / n * .97); F.add(b); b.updateWorldMatrix(false, false); ids.push(bones.length); bones.push(b); inv.push(b.matrixWorld.clone().invert().multiply(K)); tb.push(b); }
    E.setFromMatrixPosition(F.matrixWorld); ax.setFromMatrixPosition(H.matrixWorld).sub(E); const l2 = ax.lengthSq();
    for (let i = 0; i < P.count; i++) { let w = 0, rest = []; for (let c = 0; c < 4; c++) { const j = SI.getComponent(i, c), q = SW.getComponent(i, c); if (j === ia) w += q; else if (q > 0) rest.push([j, q]); } if (w <= 0) continue;
      const u = clamp(v.fromBufferAttribute(P, i).applyMatrix4(K).sub(E).dot(ax) / l2) * n, k = Math.min(n - 1, Math.floor(u)), f = u - k; rest.push([ids[k], w * (1 - f)], [ids[k + 1], w * f]); rest.sort((a, b) => b[1] - a[1]); rest = rest.slice(0, 4); const sum = rest.reduce((a, b) => a + b[1], 0) || 1; for (let c = 0; c < 4; c++) { SI.setComponent(i, c, rest[c] ? rest[c][0] : 0); SW.setComponent(i, c, rest[c] ? rest[c][1] / sum : 0); } }
    out[s] = { H, tb, axis, q0: H.quaternion.clone().invert() };
  }
  SI.needsUpdate = SW.needsUpdate = true; mesh.bind(new THREE.Skeleton(bones, inv), mesh.bindMatrix); const q = new THREE.Quaternion();
  return s => { const o = out[s]; if (!o) return; q.copy(o.H.quaternion).multiply(o.q0); let a = 2 * Math.atan2(q.x * o.axis.x + q.y * o.axis.y + q.z * o.axis.z, q.w); if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; for (let k = 0; k < o.tb.length; k++) { o.tb[k].quaternion.setFromAxisAngle(o.axis, a * (k + 1) / o.tb.length * .96); o.tb[k].updateWorldMatrix(false, false); } };
}

// Palm and back of the hand, drawn once on to a canvas from the real joints. Left half: palm side, right half: back.
// red = height of the skin (.5 flat), green = root of the light under the skin (constellation along the bones), blue = nails
// basis: wrist w, f along the fingers, b across, n out of the palm. J(name) -> joint position in the same space
export function handSkin(J, w, f, b, n) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = S * 2; cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }), v = new THREE.Vector3(), R = rng(5), box = { u0: -.035, v0: -.12, s: .25 }; // metres of the authored model that one square covers
  const P2 = p => { v.copy(p).sub(w); return [(v.dot(f) - box.u0) / box.s * S, (v.dot(b) - box.v0) / box.s * S]; }, m = S / box.s;
  const F = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].map(k => [1, 2, 3, 4].map(i => P2(J(k + i)))), W = P2(w);
  const D = new Uint8Array(S * S * 8).fill(255), begin = col => { g.globalCompositeOperation = 'source-over'; g.fillStyle = col; g.fillRect(0, 0, S * 2, S); g.lineCap = 'round'; }, keep = ch => { const e = g.getImageData(0, 0, S * 2, S).data; for (let i = 0; i < e.length; i += 4) D[i + ch] = e[i]; }; // one canvas, three passes, one channel each
  // soft strokes from three widths on top of each other (2D canvas filters are missing on older iPhones)
  const path = p => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); if (p.length === 2) g.lineTo(p[1][0], p[1][1]); else for (let i = 1; i < p.length - 1; i++) { const e = i === p.length - 2 ? p[i + 1] : [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]; g.quadraticCurveTo(p[i][0], p[i][1], e[0], e[1]); } g.stroke(); };
  const line = (p, wd, k, al, blur = 0) => { if (!blur) { g.lineWidth = wd; g.strokeStyle = `rgba(${k},${k},${k},${al})`; path(p); return; } for (const [w, a] of [[wd + blur * 2, .3], [wd + blur * .7, .4], [Math.max(1, wd - blur * .6), .55]]) { g.lineWidth = w; g.strokeStyle = `rgba(${k},${k},${k},${al * a})`; path(p); } };
  const blob = (x, y, r, a) => { const e = g.createRadialGradient(x, y, 0, x, y, r); e.addColorStop(0, `rgba(255,255,255,${a})`); e.addColorStop(.35, `rgba(255,255,255,${a * .28})`); e.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = e; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const mix = (a, d, t) => [a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t];
  begin('rgb(128,128,128)');
  // --- fine skin: thousands of short strokes following the hand, on both sides
  for (let i = 0; i < 9000; i++) { const x = R() * S * 2, y = R() * S, a = (R() < .5 ? .5 : -.6) + (R() - .5) * .5, e = 5 + R() * 13, k = R() < .5 ? 96 : 160; g.strokeStyle = `rgba(${k},${k},${k},.07)`; g.lineWidth = 1 + R() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e); g.stroke(); }
  // --- creases where the fingers bend, ridges on the pads
  F.forEach((j, fi) => { for (let k = 0; k < 3; k++) { const a = j[k], d = [j[k + 1][0] - a[0], j[k + 1][1] - a[1]], ln = Math.hypot(...d) || 1, t = [d[0] / ln, d[1] / ln], o = [-t[1], t[0]], r = .0135 * m * (k ? .9 : 1.15); 
      for (const [s, wd, al] of k === 0 ? [[-2, 6, .42]] : [[-4, 6, .5], [5, 5, .38]]) line([-1, -.4, .4, 1].map(e => [a[0] + o[0] * r * e + t[0] * (s + 5 * e * e), a[1] + o[1] * r * e + t[1] * (s + 5 * e * e)]), wd, 24, al, 3.5);
      // knuckles on the back: a nest of short folds
      for (let e = -4; e <= 4; e++) line([-1, 0, 1].map(z => [S + a[0] + o[0] * r * z * .72 + t[0] * e * 6 * (1 - .35 * z * z), a[1] + o[1] * r * z * .72 + t[1] * e * 6 * (1 - .35 * z * z)]), 2.6, e & 1 ? 40 : 205, .4, 1); }
    const a = j[2], z = j[3], tip = mix(a, z, .7), d = [z[0] - a[0], z[1] - a[1]], an = Math.atan2(d[1], d[0]); // whorl of the fingertip
    const c0 = Math.cos(an), s0 = Math.sin(an), q0 = R() * TAU, q1 = R() * TAU; for (let e = 1; e < 10; e++) for (let q = R(); q < TAU; q += .25 + R() * .3) { const len = .5 + R() * .9, pts = []; for (let y = 0; y < 5; y++) { const th = q + len * y / 4, r = e * 4.7 * (1 + .16 * Math.sin(th * 2 + q0) + .1 * Math.sin(th * 3 + q1 + e * .25)), X = Math.cos(th) * r * 1.25 + e * .9, Y = Math.sin(th) * r * .85; pts.push([tip[0] + X * c0 - Y * s0, tip[1] + X * s0 + Y * c0]); } q += len; line(pts, 1.8, 60, (.15 - e * .013) * (.5 + R() * .7)); } // broken, uneven ridges that fade out
    const nl = mix(a, z, .86); for (const [w, al] of [[10, .3], [6, .4], [3, .6]]) { g.strokeStyle = `rgba(10,10,10,${al})`; g.lineWidth = w; g.beginPath(); g.ellipse(S + nl[0], nl[1], .0131 * m, .0088 * m, an, TAU * .22, TAU * .78); g.stroke(); } });
  // --- the lines of the palm: life, head, heart, fate, with their small branches
  const [T, I, M, G, Q] = F.map(j => j[0]), at = (u, t) => { const a = mix(W, I, u), z = mix(W, Q, u); return mix(a, z, t); }, crease = (pts, wd, al) => { line(pts, wd * 3.2, 80, al * .4, 9); line(pts, wd, 24, al, 2.6); };
  crease([at(.80, -.08), at(.62, .22), at(.40, .42), at(.16, .44), at(.02, .36)], 4.5, .6); crease([at(.80, -.05), at(.70, .25), at(.60, .58), at(.50, .92)], 4, .5); crease([at(.92, .22), at(.84, .45), at(.80, .72), at(.78, 1.05)], 4.5, .55); crease([at(.10, .60), at(.42, .58), at(.76, .48)], 4, .5);
  for (let i = 0; i < 22; i++) { const a = at(.05 + R() * .85, R()), z = R() * TAU, e = 12 + R() * 34; line([a, [a[0] + Math.cos(z) * e * .6, a[1] + Math.sin(z) * e * .3], [a[0] + Math.cos(z + .3) * e, a[1] + Math.sin(z + .3) * e]], 1.5 + R() * 1.6, 30, .12 + R() * .18, 1.2); } for (const e of [0, 9]) crease([at(-.03, -.35), at(-.05, .4), at(-.02, 1.25)].map(p => [p[0] - e, p[1]]), 3.5, .55);
  keep(0); begin('#000'); g.globalCompositeOperation = 'lighter';
  // --- light under the skin: one constellation, a star in every joint. Same on both sides, fainter behind
  for (const [ox, k] of [[0, 1], [S, .55]]) { const O = p => [p[0] + ox, p[1]], thread = (a, z, wd = 2.6) => { line([O(a), O(z)], wd * 4, 255, .13 * k, 5); line([O(a), O(z)], wd, 255, .55 * k, .7); };
    const heart = at(.46, .47); F.forEach((j, i) => { thread(heart, j[0]); for (let e = 0; e < 3; e++) thread(j[e], e === 2 ? mix(j[2], j[3], .84) : j[e + 1], 2.6 - e * .3); j.forEach((p, e) => { const o = O(e === 3 ? mix(j[2], p, .84) : p); blob(...o, e === 3 ? 64 : 24, (e === 3 ? .62 : .8) * k); blob(...o, 8, k); }); if (i) thread(j[0], F[i - 1][0], 1.4); }); thread(heart, W, 2); blob(...O(heart), 90, .5 * k); blob(...O(heart), 14, k);
    for (let i = 0; i < 320; i++) { const o = O(at(R() * 1.05 - .05, R() * 1.5 - .25)); blob(...o, 2 + R() * R() * 7, (.25 + R() * .7) * k); } }
  keep(1); begin('#000'); for (const j of F) { const p = mix(j[2], j[3], .86), an = Math.atan2(j[3][1] - j[2][1], j[3][0] - j[2][0]); for (const [k, al] of [[1.08, .3], [1, .5], [.92, 1]]) { g.fillStyle = `rgba(255,255,255,${al})`; g.beginPath(); g.ellipse(S + p[0], p[1], .0125 * m * k, .0082 * m * k, an, 0, TAU); g.fill(); } } keep(2);
  const tex = new THREE.DataTexture(D, S * 2, S); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; tex.name = 'colossus-hand'; cv.width = cv.height = 1; return { tex, box };
}
