// Contact sheet of any GLB, so orientation, texture and emissive can be judged by eye.
// node tools/pipeline/contact.mjs OUT.png a.glb [b.glb ...] [--mode=lit|emissive|albedo|normal|night|attr:_mask.xyz] [--views=front,right,back,left,top,q,face] [--cell=300]
//   [--clip=anim.glb:name@t,...] plays clips from an animation GLB (one row per clip@time), [--focus=x,y,z,dist] close-up camera target, [--fov=] [--rig=module.js] calls its pose(THREE, gltf, scene)
// Labels: every view is named by which side of the model you are looking at. FORWARD must be +Z: "front" shows the face.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from '../lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const o = {}, a = []; for (const s of process.argv.slice(2)) s.startsWith('--') ? (o[s.slice(2).split('=')[0]] = s.includes('=') ? s.slice(s.indexOf('=') + 1) : '1') : a.push(s);
const out = path.resolve(a.shift()), files = a.map(f => path.resolve(f)); fs.mkdirSync(path.dirname(out), { recursive: true });
if (o.clip) o.clip = o.clip.split(',').map(c => { const i = c.lastIndexOf(':'); return path.resolve(c.slice(0, i)) + c.slice(i); }).join(',');
const srv = await serve(0, '/'); const game = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../game');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cell = +(o.cell || 300), views = (o.views || 'front,right,back,q').split(',');
const p = await (await b.newContext({ viewport: { width: cell * views.length, height: 200 } })).newPage(); p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) console.log(m.text().slice(0, 400)); }); p.on('pageerror', e => console.log('pageerror', e.message));
const base = `http://127.0.0.1:${srv.port}`;
await p.route('**/contact.html', r => r.fulfill({ contentType: 'text/html', body: `<body style="margin:0;background:#000"><script type="importmap">{"imports":{"three":"${game}/vendor/three.module.js","three/addons/":"${game}/vendor/jsm/"}}</script></body>` }));
await p.goto(`${base}/contact.html`);
const info = await p.evaluate(async ({ files, views, cell, o }) => {
  const T = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const L = new GLTFLoader(), mode = o.mode || 'lit', rows = [], clips = {};
  if (o.clip) { for (const c of o.clip.split(',')) { const [f, rest] = c.split(/:(?=[^/]*$)/); const [n, t] = rest.split('@'); clips[f] ||= (await L.loadAsync(f)).animations; for (const fl of files) rows.push({ f: fl, clip: clips[f].find(q => q.name === n), t: +(t || 0), label: `${n} @${t || 0}` }); } }
  else for (const f of files) rows.push({ f, label: f.split('/').pop() });
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.appendChild(r.domElement); r.setSize(cell * views.length, cell * rows.length); r.toneMapping = mode === 'lit' || mode === 'night' ? T.ACESFilmicToneMapping : T.NoToneMapping;
  r.setScissorTest(true); r.shadowMap.enabled = true; const res = [];
  // small gradient environment so metal reads
  const es = new T.Scene(); es.background = null; const dome = new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y*.5+.5;vec3 c=mix(vec3(.05,.06,.08),vec3(.35,.45,.6),h);c+=vec3(3.,2.7,2.3)*smoothstep(.93,.99,dot(p,normalize(vec3(.6,.6,.6))));gl_FragColor=vec4(c,1.);}' })); es.add(dome);
  const env = new T.PMREMGenerator(r).fromScene(es).texture;
  for (let i = 0; i < rows.length; i++) {
    const R = rows[i], g = await L.loadAsync(R.f); const s = new T.Scene(); s.background = new T.Color(mode === 'emissive' ? 0x000000 : mode === 'night' ? 0x060b14 : 0x3a4048); s.add(g.scene);
    let tris = 0, mats = new Set(), meshes = 0; g.scene.traverse(m => { if (m.isMesh) { meshes++; mats.add(m.material); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
      const M = m.material; if (mode === 'emissive') m.material = new T.MeshBasicMaterial({ map: M.emissiveMap, color: M.emissiveMap ? 0xffffff : M.emissive }); if (mode === 'albedo') m.material = new T.MeshBasicMaterial({ map: M.map, color: M.color }); if (mode === 'normal') m.material = new T.MeshNormalMaterial({ normalMap: M.normalMap, normalScale: M.normalScale }); if (mode.startsWith('attr:')) { const [k, sw] = mode.slice(5).split('.'); m.material = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `attribute vec4 ${k}; varying vec4 a; varying vec3 n; void main(){a=${k};n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec4 a; varying vec3 n; void main(){gl_FragColor=vec4(vec3(a.${sw || 'xyz'})*(.35+.65*abs(normalize(n).z))+.02,1.);}` }); }
      if (mode === 'clay') m.material = new T.MeshStandardMaterial({ color: 0xaaaaaa, roughness: .6 }); if (mode === 'claynrm') m.material = new T.MeshStandardMaterial({ color: 0xaaaaaa, roughness: .6, normalMap: M.normalMap, normalScale: M.normalScale }); } });
    if (R.clip) { const mx = new T.AnimationMixer(g.scene), ac = mx.clipAction(R.clip); ac.play(); mx.setTime(Math.min(R.t, R.clip.duration - 1e-3)); } else if (o.clip) console.error('clip not found ' + R.label);
    if (o.rig) { const k = await import(o.rig); (k.pose || (() => {}))(T, g, s, R); }
    g.scene.updateMatrixWorld(true); const box = new T.Box3(); g.scene.traverse(m => { if (m.isMesh) { if (m.isSkinnedMesh) m.computeBoundingBox(); else m.geometry.computeBoundingBox(); const bb = (m.isSkinnedMesh ? m.boundingBox : m.geometry.boundingBox).clone().applyMatrix4(m.matrixWorld); box.union(bb); } });
    const C = box.getCenter(new T.Vector3()), S = box.getSize(new T.Vector3()); let rad = S.length() / 2; if (o.focus) { const q = o.focus.split(',').map(Number); C.set(q[0], q[1], q[2]); rad = q[3]; }
    const n = mode === 'night'; s.environment = env; s.environmentIntensity = n ? .12 : .8;
    const key = new T.DirectionalLight(n ? 0x9fc4ff : 0xfff0e0, n ? 1.2 : 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const sc = key.shadow.camera; sc.left = sc.bottom = -rad * 1.4; sc.right = sc.top = rad * 1.4; sc.near = rad * .1; sc.far = rad * 8; key.shadow.normalBias = rad * .01; s.add(key, key.target); key.target.position.copy(C);
    const rim = new T.DirectionalLight(0x88bbff, n ? .5 : 1.2); s.add(rim, rim.target); rim.target.position.copy(C); s.add(new T.HemisphereLight(0x8899bb, 0x443322, n ? .15 : .7));
    const cam = new T.PerspectiveCamera(+(o.fov || 30), 1, rad * .01, rad * 40); const D = rad / Math.sin(cam.fov * Math.PI / 360) * 1.0;
    const dir = { front: [0, .08, 1], right: [-1, .08, 0], left: [1, .08, 0], back: [0, .08, -1], top: [0, 1, .001], bottom: [0, -1, .001], q: [.7, .35, .75], qb: [-.7, .35, -.75], low: [.5, -.25, .8], ql: [-.7, .1, .75] };
    for (let k = 0; k < views.length; k++) { const d = new T.Vector3(...dir[views[k]]).normalize(); cam.position.copy(C).addScaledVector(d, D); cam.lookAt(C);
      const up = new T.Vector3(0, 1, 0), rt = new T.Vector3().crossVectors(d, up).normalize().negate(); key.position.copy(C).addScaledVector(d, rad * 2).addScaledVector(rt, -rad * 2).addScaledVector(up, rad * 2.4); rim.position.copy(C).addScaledVector(d, -rad * 2).addScaledVector(rt, rad * 2).addScaledVector(up, rad);
      r.setViewport(k * cell, (rows.length - 1 - i) * cell, cell, cell); r.setScissor(k * cell, (rows.length - 1 - i) * cell, cell, cell); r.render(s, cam); }
    const l = document.createElement('div'); l.textContent = R.label + '  ' + S.toArray().map(v => v.toFixed(2)).join(' x ') + '  y0 ' + box.min.y.toFixed(2) + '  ' + Math.round(tris) + ' tris'; l.style.cssText = `position:absolute;left:4px;top:${i * cell + 3}px;color:#fff;font:11px sans-serif;text-shadow:0 0 3px #000`; document.body.appendChild(l);
    res.push({ f: R.label, size: S.toArray().map(v => +v.toFixed(3)), min: box.min.toArray().map(v => +v.toFixed(3)), tris, meshes, mats: mats.size, clips: g.animations.map(q => q.name) });
  }
  return { res, h: cell * rows.length };
}, { files, views, cell, o });
await p.setViewportSize({ width: cell * views.length, height: info.h }); await p.screenshot({ path: out }); for (const r of info.res) console.log(JSON.stringify(r)); await b.close(); srv.close();
