// THE FIRST ONE. 140 m of night sky in the shape of a person, leaning through the gate. Fully procedural pose on mixamorig bones
// (world-space aim + two-bone IK), so the open palm always ends exactly where the story needs it.
import * as THREE from 'three';
import { TAU, clamp, lerp, sm, rng, bakeGLTF, sdfGeo, cap, ell, smin, tube, merge, sparkPool, GLSL_TRANS, noiseVolume } from './util.js';
import { refineSkin } from './body.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
export const SCALE = 108;
// ---- stand-in body: slender giant, A-pose, antler crown, own skeleton with mixamorig names ----
const SK = { Hips: [null, 0, .98, 0], Spine: ['Hips', 0, 1.08, -.01], Spine1: ['Spine', 0, 1.19, -.015], Spine2: ['Spine1', 0, 1.3, -.015], Neck: ['Spine2', 0, 1.44, -.01], Head: ['Neck', 0, 1.53, .01],
  LeftShoulder: ['Spine2', .05, 1.4, 0], LeftArm: ['LeftShoulder', .165, 1.39, 0], LeftForeArm: ['LeftArm', .385, 1.2, .0], LeftHand: ['LeftForeArm', .58, 1.0, .03], LeftHandMiddle1: ['LeftHand', .64, .93, .045], RightShoulder: ['Spine2', -.05, 1.4, 0], RightArm: ['RightShoulder', -.165, 1.39, 0], RightForeArm: ['RightArm', -.385, 1.2, 0], RightHand: ['RightForeArm', -.58, 1.0, .03], RightHandMiddle1: ['RightHand', -.64, .93, .045],
  LeftUpLeg: ['Hips', .09, .93, 0], LeftLeg: ['LeftUpLeg', .11, .5, .01], LeftFoot: ['LeftLeg', .12, .07, -.02], RightUpLeg: ['Hips', -.09, .93, 0], RightLeg: ['RightUpLeg', -.11, .5, .01], RightFoot: ['RightLeg', -.12, .07, -.02] };
function standIn() {
  const J = n => SK[n].slice(1), LA = J('LeftArm'), LF = J('LeftForeArm'), LH = J('LeftHand');
  const f = (x, y, z) => { const ax = Math.abs(x); let d = ell(x, y, z, [0, 1.27, -.01], [.155, .2, .1]); d = smin(d, ell(x, y, z, [0, 1.02, 0], [.12, .15, .09]), .12); d = smin(d, cap(ax, y, z, [.04, 1.41, 0], [.17, 1.39, 0], .05, .058), .07); d = smin(d, cap(ax, y, z, LA, LF, .054, .036), .04); d = smin(d, cap(ax, y, z, LF, LH, .038, .024), .02); d = smin(d, cap(x, y, z, [0, 1.38, -.01], [0, 1.52, .005], .045, .04), .05); d = smin(d, ell(x, y, z, [0, 1.605, .012], [.068, .112, .082]), .03); d = smin(d, cap(ax, y, z, [.085, .95, 0], [.11, .5, .01], .08, .05), .06); return smin(d, cap(ax, y, z, [.11, .5, .01], [.12, .06, -.01], .048, .03), .03); };
  const list = [sdfGeo(f, [-.7, 0, -.2], [.7, 1.76, .2], .0185)], tag = [null];
  const lm = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  for (const s of [1, -1]) { // hands: palm + five long fingers; antlers: a beam with four tines
    const h = [LH[0] * s, LH[1], LH[2]], dx = .06 * s / .1, dy = -.07 / .1, dz = .015 / .1; const at = (l, w, o = 0) => [h[0] + dx * l + o * .7 * s, h[1] + dy * l + o * .7, h[2] + dz * l + w];
    list.push(sdfGeo((x, y, z) => { let d = 1; for (const w of [-.02, 0, .02]) d = smin(d, cap(x, y, z, at(0, w * .5), at(.085, w), .017, .015), .02); return d; }, [Math.min(h[0], h[0] + .09 * s) - .04, h[1] - .11, h[2] - .06], [Math.max(h[0], h[0] + .09 * s) + .04, h[1] + .04, h[2] + .08], .009)); tag.push((s > 0 ? 'Left' : 'Right') + 'Hand');
    for (const [w, l] of [[-.031, .075], [-.011, .092], [.011, .095], [.031, .082]]) { list.push(tube([at(.075, w), at(.1 + l * .3, w * 1.12, .004), at(.1 + l * .7, w * 1.18, .002), at(.1 + l, w * 1.2, -.006)], .0098, .0045, 7)); tag.push((s > 0 ? 'Left' : 'Right') + 'HandMiddle1'); } list.push(tube([at(.02, .026), at(.05, .055), at(.085, .07)], .0105, .005, 7)); tag.push((s > 0 ? 'Left' : 'Right') + 'Hand');
    const A = [[.035, 1.69, 0], [.1, 1.77, -.05], [.185, 1.83, -.06], [.235, 1.93, -.02], [.225, 2.05, .02]].map(p => [p[0] * s, p[1], p[2]]); list.push(tube(A, .0135, .003, 6)); tag.push('Head');
    for (const [b, e, m] of [[1, [.085, 1.89, .02], [.08, 1.83, -.02]], [2, [.15, 1.97, -.08], [.17, 1.9, -.08]], [2, [.28, 1.9, -.1], [.235, 1.85, -.08]], [3, [.3, 2.02, .0], [.265, 1.97, -.01]]]) { list.push(tube([A[b], [m[0] * s, m[1], m[2]], [e[0] * s, e[1], e[2]]], .008, .002, 5)); tag.push('Head'); }
  }
  const names = Object.keys(SK), idx = Object.fromEntries(names.map((n, i) => [n, i])), bones = names.map(n => { const b = new THREE.Bone(); b.name = 'mixamorig' + n; return b; });
  names.forEach((n, i) => { const [p, x, y, z] = SK[n]; if (p) { const q = SK[p]; bones[idx[p]].add(bones[i]); bones[i].position.set(x - q[1], y - q[2], z - q[3]); } else bones[i].position.set(x, y, z); });
  const seg = names.filter(n => SK[n][0]).map(n => [idx[SK[n][0]], J(SK[n][0]), J(n)]); seg.push([idx.Head, J('Head'), [0, 1.7, .01]], [idx.LeftFoot, J('LeftFoot'), [.12, 0, .08]], [idx.RightFoot, J('RightFoot'), [-.12, 0, .08]]);
  list.forEach((g, k) => { const p = g.attributes.position.array, n = p.length / 3, si = new Float32Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { if (tag[k]) { si[i * 4] = idx[tag[k]]; sw[i * 4] = 1; continue; } const w = new Map(), x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; for (const [b, a, c] of seg) { if (a[0] * x < -.004 && Math.abs(a[0]) > .1) continue; const d = Math.max(.004, cap(x, y, z, a, c, 0)); w.set(b, Math.max(w.get(b) || 0, d ** -5)); } const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0); top.forEach(([b, v], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = v / s; }); } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); delete g.attributes.uv; });
  const g = merge(list); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(g.attributes.skinIndex.array), 4)); const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color: 0x0a0a16, roughness: .45 })), root = new THREE.Object3D(); root.add(bones[0], mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); return { root, mesh };
}
function veils(G, uAnc, UB) { // long gauze drifting from shoulders, arms and crown
  const N = 14, S = 26, C = 3, P = [], A = [], I = [], R = rng(11); let base = 0; for (let n = 0; n < N; n++) { const an = n % 7, L = 34 + R() * 40, W = 3.5 + R() * 5, ph = R() * TAU; for (let i = 0; i <= S; i++) for (let c = 0; c <= C; c++) { P.push(i / S, c / C * 2 - 1, an); A.push(L, W, ph, n); if (i < S && c < C) { const k = base + i * (C + 1) + c; I.push(k, k + 1, k + C + 2, k, k + C + 2, k + C + 1); } } base += (S + 1) * (C + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...G.mat.commonUniforms(), ...UB, uAnc },
    vertexShader: `precision highp float; ${G.mat.GLSL_COMMON} uniform vec3 uAnc[7]; attribute vec4 aV; varying vec3 vW,vN; varying vec3 vU;
      vec3 at(float t,float s){ int id=int(position.z+.5); vec3 a=uAnc[id]; float sd=sign(a.x+.001+(mod(aV.w,2.)-.5)*.02); float T=uTime*.16+aV.z; float l=aV.x*t; vec3 dir=normalize(vec3(sd*(.62+.22*sin(T*.7)),-.30+.55*sin(aV.w*2.4+T*.35),-.42)); vec3 p=a+dir*l; float w=t*(1.4-t*.4); p.x+=w*(7.*sin(t*3.6-T*3.1)+3.*sin(t*8.-T*5.3+1.)); p.y+=w*(5.5*sin(t*3.1-T*2.6+2.)+t*t*9.); p.z+=w*(5.*sin(t*4.4-T*2.9+4.)); vec3 b=normalize(vec3(sin(t*3.+T*2.),.55*cos(t*2.3-T),.75)); return p+b*s*aV.y*(.25+.9*sin(min(t*1.7,1.)*1.57))*(1.-.55*t); }
      void main(){ float t=position.x,s=position.y; vec3 p=at(t,s),q=at(t+.02,s),r=at(t,s+.1); vN=normalize(cross(q-p,r-p)); vW=p; vU=vec3(t,s,aV.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; ${G.mat.GLSL_COMMON}${GLSL_TRANS} uniform mediump sampler3D uNoi; uniform float uVeil,uGateZ; uniform vec4 uOpenE; varying vec3 vW,vN; varying vec3 vU;
      void main(){ if(vW.z<uGateZ+1.) discard; vec3 v=normalize(cameraPosition-vW); float fr=1.-abs(dot(normalize(vN),v)); float th=texture(uNoi,vec3(vU.y*.9+vU.z*.31,vU.x*.35-uTime*.012,vU.z*.17)).r; float fib=texture(uNoi,vec3(vU.y*3.1,vU.x*.5,vU.z*.4+uTime*.01)).g; float e=smoothstep(1.,.78,abs(vU.y)); float f=smoothstep(0.,.06,vU.x)*pow(1.-vU.x,1.3)*e*uVeil*smoothstep(uGateZ+1.,uGateZ+14.,vW.z)*smoothstep(26.,48.,vW.y);
        float a=clamp(.30+.6*pow(fr,2.)+.5*smoothstep(.4,.8,fib),0.,1.)*f; vec3 c=mix(vec3(.02,.03,.13),vec3(.16,.05,.26),th)+vec3(.10,.42,.62)*pow(1.-abs(fib*2.-1.),6.)*.8+vec3(1.1,.8,.75)*(pow(fr,5.)*.6+smoothstep(.62,.80,abs(vU.y))*.5); vec3 sp=fract(sin(floor(vec3(vU.x*90.,vU.y*9.,vU.z))*vec3(127.1,311.7,74.7)+dot(floor(vec3(vU.x*90.,vU.y*9.,vU.z)),vec3(269.5,183.3,246.1)))*43758.5453); float st=step(.955,sp.x)*smoothstep(.35,.0,length(fract(vec2(vU.x*90.,vU.y*9.))-.5))*(.5+.5*sin(uTime*2.+sp.y*30.)); float tr=vwTrans(vW,cameraPosition); gl_FragColor=vec4((c*a+vec3(1.4,1.5,2.)*st*f*2.4)*tr,min(.9,a*.95)*tr); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'colossus-veils'; mesh.visible = false; G.scene.add(mesh); return mesh;
}

export async function createColossus(G, glow) {
  const gltf = await G.assets?.model?.('colossus'), GA = G.layout.GATE, FS = G.layout.FINALE_SPOT; let root = new THREE.Object3D(), mesh = null, inner;
  if (gltf) { inner = gltf.scene; inner.traverse(o => { if (o.isSkinnedMesh) mesh = o; }); if (!mesh) inner.traverse(o => { if (o.isMesh) mesh = o; }); } const real = !!mesh; if (!real) { const s = standIn(); inner = s.root; mesh = s.mesh; }
  root.add(inner); root.updateMatrixWorld(true); const B = {}, all = []; if (mesh.isSkinnedMesh) for (const b of mesh.skeleton.bones) { const n = b.name.replace(/^.*mixamorig[:_]?/i, ''); B[n] = b; all.push({ b, q: b.quaternion.clone(), p: b.position.clone() }); }
  const rig = !!(B.Hips && B.Spine && B.Head && B.RightArm && B.RightForeArm && B.RightHand), wp = (b, o) => o.setFromMatrixPosition(b.matrixWorld);
  if (real && mesh.isSkinnedMesh) { const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, hand = new Set(mesh.skeleton.bones.map((b, i) => /RightHand/.test(b.name) ? i : -1).filter(i => i >= 0)); // the hand that comes within a few metres of the lens gets rounder fingers
    mesh.geometry = refineSkin(g, i => { let w = 0; if (hand.has(si.getX(i))) w += sw.getX(i); if (hand.has(si.getY(i))) w += sw.getY(i); if (hand.has(si.getZ(i))) w += sw.getZ(i); if (hand.has(si.getW(i))) w += sw.getW(i); return w > .5; }, 2); g.dispose(); }
  // geometry space -> authored model space (works for quantised meshes too)
  const K = new THREE.Matrix4(); if (mesh.isSkinnedMesh && rig) K.multiplyMatrices(B.Hips.matrixWorld, mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(B.Hips)]); else K.copy(mesh.matrixWorld);
  const head = rig ? wp(B.Head, V()) : new THREE.Vector3(0, 1.55, 0); let hf = .09, htop = head.y; { const p = mesh.geometry.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(K); if (Math.abs(v.x) < .02 && Math.abs(v.y - head.y - .08) < .03) hf = Math.max(hf, v.z); if (Math.abs(v.x) < .03 && Math.abs(v.z - head.z) < .06) htop = Math.max(htop, v.y); } }
  const faceY = head.y + (real ? .085 : .078);
  const UB = { uNoi: { value: noiseVolume() }, uGateZ: { value: GA.z }, uOpenE: { value: new THREE.Vector4(0, GA.y + 44, 17, 42) }, uVeil: { value: 0 } };
  const U = { ...UB, uK: { value: K }, uFace: { value: new THREE.Vector4(head.x, faceY, hf, htop) }, uSlit: { value: new THREE.Vector4(0, .012, 0, 0) }, uDim: { value: 1 }, uAns: { value: new THREE.Vector2(9, 0) }, uShed: { value: 0 }, uPortal: { value: 1 }, uWarp: { value: 1 } };
  const m = mesh.material = real ? mesh.material.clone() : mesh.material; m.transparent = false; 
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 r=vWPos-cameraPosition; if(uWarp>.5&&vWPos.z<uGateZ&&r.z<-1.){ float s=(uGateZ+.8+2.*exp((vWPos.z-uGateZ)*.02)-cameraPosition.z)/r.z; if(s>0.&&s<1.) gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+r*s,1.); } }`); }; // whatever is still beyond the gate is flattened to just in front of the portal skin: same picture, correct depth
  m.emissiveMap = null; m.emissive.setRGB(0, 0, 0); m.envMapIntensity = 2.2; m.side = THREE.FrontSide;
  G.mat.lit(m, { uniforms: U, wet: .4, fog: 0, vol: .3, vhead: 'uniform mat4 uK; uniform float uGateZ,uWarp; varying vec3 vOb;', vert: 'vOb=(uK*vec4(position,1.)).xyz;',
    head: `varying vec3 vOb; uniform mediump sampler3D uNoi; uniform highp float uGateZ,uDim,uPortal; uniform highp vec4 uOpenE,uFace,uSlit; uniform highp vec2 uAns; uniform float uShed; float vwPale=0.,vwSl=0.,vwL=0.;
      highp vec3 h3(highp vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      vec3 star(highp vec3 p,float f,float th,float s){ highp vec3 c=floor(p*f),q=fract(p*f); vec3 h=h3(c+31.); float d=length(q-.28-.44*h); float k=step(th,h.y)*smoothstep(s*(.5+h.z),0.,d)*(.5+.5*sin(uTime*(.6+h.x*2.2)+h.z*40.)+.25); return k*mix(vec3(.72,.86,1.35),vec3(1.35,1.02,.78),step(.72,h.z)); }
      // stars that keep their size on the screen: come closer and finer ones appear between them
      vec3 starLod(highp vec3 p,float px){ float l=clamp(log2(1./max(px*17.,1e-5)),4.6,9.),i=floor(l),f=l-i; float a=exp2(i); return star(p,a,.52,.115)*(1.-f)+star(p+.37,a*2.,.52,.115)*f; }
      vec2 lines(highp vec3 p,float f){ highp vec3 c=floor(p*f),q=fract(p*f); vec3 a=.28+.44*h3(c+31.),h=h3(c+91.); vec3 st=h.x<.4?vec3(1.,0.,0.):h.x<.75?vec3(0.,1.,0.):vec3(0.,0.,1.); vec3 b=st+.28+.44*h3(c+st+31.); vec3 e=b-a,w=q-a; float k=clamp(dot(w,e)/dot(e,e),0.,1.); float d=length(w-e*k); return vec2(step(.40,h.y)*smoothstep(.040,.0,d),step(.40,h.y)*smoothstep(.16,.0,d)*pow(max(0.,1.-abs(k-fract(uTime*.16+h.z)*1.3+.15)*4.),2.)); }`,
    surf: `{ vwL=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); vwPale=smoothstep(.16,.36,vwL); vec3 q=vOb-uFace.xyz; vwSl=smoothstep(.030,.018,abs(q.x))*smoothstep(-.05,-.02,q.z)*smoothstep(.115,.10,abs(q.y)); vwPale*=1.-vwSl; { float wr=smoothstep(.372,.392,-vOb.x)*smoothstep(1.075,1.05,vOb.y)*smoothstep(.98,1.0,vOb.y)*smoothstep(.0,.4,uShed); vwPale*=1.-wr; vwL*=1.-.93*wr; diffuseColor.rgb*=1.-.8*wr; } // the wrist inside the torn sleeve is night too
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.10,.10,.18)+vec3(.002,.002,.006),diffuseColor.rgb*vec3(.55,.55,.80),vwPale); roughnessFactor=mix(.17+.25*roughnessFactor,.62,vwPale); metalnessFactor=0.; }`,
    frag: `{ bool beh=vWPos.z<uGateZ; if(beh){ vec2 e=(vWPos.xy-cameraPosition.xy)*((uGateZ-cameraPosition.z)/(vWPos.z-cameraPosition.z))+cameraPosition.xy; e=(e-uOpenE.xy)/uOpenE.zw; if(dot(e,e)>1.) discard; }
      vec3 vv2=normalize(cameraPosition-vWPos); float nb=dot(vv2,vwN),nd=mix(clamp(-nb*.6+.45,0.,1.),max(nb,0.),smoothstep(-.30,-.08,nb)); float fr=pow(1.-nd,4.); // where the wrist twists, normals can point away from us: no rim light there
      highp vec3 p=vOb; highp float px=length(fwidth(p)); highp vec3 pd=p-(vv2-vwN*nd)*.018; vec3 q=p-uFace.xyz;
      float ant=vwPale*smoothstep(uFace.y+.0,uFace.y+.05,p.y+max(0.,abs(p.x)-.10)*.6), gauze=vwPale*(1.-ant), skin=(1.-vwPale);
      // the long sleeve of the reaching arm comes apart into light as the hand opens (its hem is bound to the hips and cannot follow)
      float shed=1.; if(uShed>.001&&p.x<0.){ float rg=smoothstep(.27,.31,-p.x)*smoothstep(1.02,.985,p.y)*max(vwPale,smoothstep(.10,.2,vwL)); shed=texture(uNoi,p*2.6).r*.7+texture(uNoi,p*7.).g*.3+(1.-rg)*2.-uShed*1.2+.08; if(shed<0.) discard; }
      vec4 n0=texture(uNoi,pd*.9+vec3(0.,-uTime*.010,uTime*.006)); vec4 n1=texture(uNoi,pd*2.9+n0.rgb*.6+vec3(uTime*.007,-uTime*.018,0.)); float neb=smoothstep(.50,.85,n0.r*.5+n1.g*.5), neb2=smoothstep(.52,.88,n1.b*.6+n0.a*.4); float vein=pow(max(0.,1.-abs(n1.r*2.-1.)),14.)*smoothstep(.40,.7,n0.b);
      float dh=distance(p,uFace.xyz+vec3(0.,0.,-.05)); float ring=exp(-pow((dh-uAns.x)*9.,2.))*uAns.y; float breathe=.8+.2*sin(uTime*.5-dh*5.);
      // skin: polished night. What it reflects is the gate, what shines through is far away
      vec3 depth=vec3(.004,.005,.020)+vec3(.055,.045,.26)*neb+vec3(.13,.035,.24)*neb2*.6*(.4+1.2*n1.a)+vec3(.02,.14,.25)*vein; vec3 tex=max(vec3(0.),vec3(vwL)-.018)*vec3(.95,.85,1.7)*3.2; // the galaxies painted into the sculpt
      vec3 st=starLod(pd,px)*1.5+star(pd+.013,15.,.0,.05)*4.*smoothstep(.022,.008,px); vec2 ln=lines(pd+.013,15.); float up=.5+.5*n0.g;
      vec3 S=(depth*1.25+tex*(.5+.8*neb)+st*(.35+.9*up)+vec3(.30,.42,1.05)*ln.x*.42+vec3(.8,.95,1.6)*ln.y*1.3)*breathe*(1.+ring*4.); S*=.35+.65*nd; // sinks away at the rim, like looking into deep glass
      vec3 col=outgoingLight*mix(1.25,.8,vwPale)*mix(.12,1.,smoothstep(-.30,-.08,nb))+S*skin; col+=vec3(1.,.8,.5)*ring*.35*(.3+skin); col+=vec3(1.6,1.4,2.6)*smoothstep(.10,.0,shed);
      vec3 rd=reflect(-vv2,vwN); col+=skin*(vec3(.42,.32,1.10)*pow(max(0.,dot(rd,vec3(0.,.25,-.968))),3.)*.55+vec3(.55,.80,1.25)*pow(max(0.,rd.y),6.)*.10)*(.06+.94*pow(1.-nd,3.))*(.5+.7*uPortal);
      col+=(vec3(.30,.26,1.0)*pow(1.-nd,2.6)*.22+vec3(.95,.85,1.35)*fr*fr*.9)*(.45+.6*uPortal);
      // antlers: light rises through them from the skull and gathers in the tips
      float tip=clamp((length(p-uFace.xyz-vec3(0.,.07,-.03))-.06)/.30,0.,1.); float flow=pow(.5+.5*sin(tip*13.-uTime*1.5+n1.r*4.),4.); vec3 ac=mix(vec3(.46,.36,1.15),vec3(1.15,.92,.86),smoothstep(.15,.95,tip)); col+=ant*ac*(vwL*1.35)*(.35+1.7*tip*tip+.9*flow*(.35+tip)+1.1*fr)*(1.+ring*2.5);
      // the veil he wears: thin, so the light behind comes through
      float thin=.25+.75*pow(1.-nd,1.5); col+=gauze*(vec3(.34,.33,.78)*vwL*(.35+thin)+vec3(.8,.75,1.3)*fr*.5+starLod(p+.5,px)*.5*vec3(.8,.8,1.2));
      // the slit
      float yy=q.y/uSlit.w; float w=uSlit.y*sqrt(max(0.,1.-yy*yy)); float ax=abs(q.x+.0025*sin(q.y*40.+uTime*.8)); float fz=smoothstep(-.06,-.02,q.z); float core=smoothstep(w,w*.35,ax)*step(abs(yy),1.)*fz; float ha=exp(-max(ax-w,0.)*72.)*exp(-yy*yy*1.6)*fz; float ts=vwSl*smoothstep(.10,.42,vwL)*smoothstep(w*2.2+.001,w*1.1,ax);
      col*=1.-.55*exp(-dot(q.xy*vec2(1.6,1.),q.xy)*130.)*fz*(1.-ant); col+=(vec3(9.5,8.6,7.6)*core+vec3(1.0,.74,.92)*ha*.42)*uSlit.x; outgoingLight=col;
      float hz=smoothstep(56.,14.,vWPos.y); outgoingLight=mix(outgoingLight,uFogCol2*.45+uRiftCol*.02*uRift,hz*.8); outgoingLight=mix(outgoingLight,vwFogApply(outgoingLight,vWPos,cameraPosition),beh?.15:.30);
      float th=smoothstep(15.,0.,vWPos.z-uGateZ)*exp(min(vWPos.z-uGateZ,0.)*.09); outgoingLight+=vec3(.42,.32,1.)*th*th*(.02+.42*fr)*uPortal; if(!beh) outgoingLight+=vec3(1.5,1.2,2.6)*exp(-max(vWPos.z-uGateZ,0.)*.9)*uPortal;
      if(beh){ float dp=exp((vWPos.z-uGateZ)*.022); vec3 vl=vec3(.018,.014,.075)*(.4+.9*n0.r); outgoingLight=mix(vl+vec3(.30,.26,.75)*pow(1.-nd,2.5)*.30,outgoingLight*uDim+vl*.35,clamp(dp*.85,0.,1.)); } }` });
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.name = 'colossus'; root.visible = false; G.scene.add(root);
  const uAnc = { value: Array.from({ length: 7 }, V) }, veil = veils(G, uAnc, UB), fl = glow.alloc(4), dust = sparkPool(glow, 70); dust.grav = -.5; dust.drag = .15;
  // ---- rest data ----
  const restHeadQ = rig ? B.Head.getWorldQuaternion(Q()) : Q(), handRest = {}; if (rig) for (const s of ['Left', 'Right']) { const h = B[s + 'Hand'], c = B[s + 'HandMiddle1'] || B[s + 'HandIndex1'] || h.children[0], f = V(); if (c) f.subVectors(wp(c, V()), wp(h, V())).normalize(); else f.subVectors(wp(h, V()), wp(B[s + 'ForeArm'], V())).normalize(); const n = new THREE.Vector3(0, -1, 0); if (Math.abs(f.y) > .5) n.set(s === 'Left' ? -1 : 1, 0, 0).lerp(new THREE.Vector3(0, -1, 0), .45); n.addScaledVector(f, -n.dot(f)).normalize(); handRest[s] = { q: h.getWorldQuaternion(Q()), f, n }; }
  const restNeckQ = rig && B.Neck ? B.Neck.getWorldQuaternion(Q()) : Q(), faceLocal = rig ? B.Head.worldToLocal(new THREE.Vector3(head.x, faceY, hf)) : V(), hipR = rig ? wp(B.Hips, V()) : new THREE.Vector3(0, 1, 0); root.scale.setScalar(SCALE); // rest data is captured at scale 1
  const a = V(), b = V(), c = V(), d = V(), e = V(), q1 = Q(), q2 = Q(), q3 = Q(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  const applyW = (bn, qw) => { bn.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(qw).multiply(q2); bn.quaternion.premultiply(q3); bn.updateWorldMatrix(false, true); };
  const rot = (bn, ax, ang) => { if (bn && Math.abs(ang) > 1e-5) applyW(bn, q1.setFromAxisAngle(ax, ang)); };
  const aim = (bn, ch, dir, w = 1) => { if (!bn || !ch) return; wp(bn, a); wp(ch, b).sub(a).normalize(); q1.setFromUnitVectors(b, dir); if (w < 1) q1.slerp(q2.identity(), 1 - w); applyW(bn, q1); };
  const setHand = (s, f, n, w) => { const r = handRest[s], h = B[s + 'Hand']; if (!r) return; M1.makeBasis(c.crossVectors(n, f).normalize(), n, f); M2.makeBasis(d.crossVectors(r.n, r.f).normalize(), r.n, r.f).transpose(); M1.multiply(M2); q1.setFromRotationMatrix(M1).multiply(r.q); h.getWorldQuaternion(q2); q1.slerp(q2, 1 - w); h.parent.getWorldQuaternion(q2).invert(); h.quaternion.copy(q2.multiply(q1)); h.updateWorldMatrix(false, true); };
  const dv = V(), pole = V(), T = V();
  function arm(s, target, poleDir, dirF, dirN, w) { const A = B[s + 'Arm'], F = B[s + 'ForeArm'], H = B[s + 'Hand']; wp(A, a); wp(F, b); wp(H, c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c); dv.subVectors(target, a); const D = Math.min(dv.length(), (l1 + l2) * .995); dv.normalize(); const co = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), si = Math.sqrt(1 - co * co); pole.copy(poleDir).addScaledVector(dv, -poleDir.dot(dv)).normalize(); T.copy(a).addScaledVector(dv, D); e.copy(dv).multiplyScalar(co).addScaledVector(pole, si).normalize(); aim(A, F, e); wp(F, d); e.copy(T).sub(d).normalize(); aim(F, H, e); setHand(s, dirF, dirN, w); }
  // ---- stage parameters: hips y,z, lean, reach, headTurn, slit light, slit width, veil, dim, portal, head droop ----
  const keys = ['y', 'z', 'lean', 'reach', 'track', 'lit', 'open', 'veil', 'dim', 'droop', 'sc'], ST = {
    hidden: { y: 72, z: -744, lean: .02, reach: 0, track: 0, lit: 0, open: .1, veil: 0, dim: .0, droop: .1, sc: .45, dur: 3 }, // sc: it unfolds as it comes through, so antlers and shoulders fit the opening
    silhouette: { y: 58, z: -694, lean: .10, reach: 0, track: .15, lit: .5, open: .12, veil: 0, dim: .18, droop: .10, sc: .6, dur: 7 },
    emerge: { y: 54, z: -668, lean: .84, reach: .0, track: .45, lit: .8, open: .45, veil: 1, dim: 1, droop: .1, sc: 1, dur: 10.5 },
    look: { y: 49, z: -663, lean: 1.0, reach: .1, track: 1, lit: 1, open: 1, veil: 1, dim: 1, droop: 0, sc: 1, dur: 5 },
    kneel: { y: 40, z: -656, lean: 1.16, reach: 1, track: 1, lit: 1, open: .8, veil: 1, dim: 1, droop: 0, sc: 1, dur: 8 } };
  const p = {}, pv = {}; for (const k of keys) { p[k] = ST.hidden[k] ?? 0; pv[k] = 0; } const aimAt = V(), S = { t: 0, om: 1, ans: 9, ansA: 0, answerIn: -1, blink: 0, trackQ: Q(), init: false };
  const C = { stage: 'hidden', object: root, headPos: new THREE.Vector3(0, 100, GA.z), handPos: new THREE.Vector3(FS.x, 58, FS.z - 16), scale: SCALE, real, light: 0, reach: 0, opening: UB.uOpenE.value,
    setStage(s, instant) { if (!ST[s] || s === C.stage) return; const was = C.stage; C.stage = s; S.t = 0; S.step = 0; S.om = 4.9 / ST[s].dur; if (instant) for (const k of keys) { p[k] = ST[s][k] ?? 0; pv[k] = 0; } else if (was === 'hidden' && s !== 'silhouette') for (const k of ['y', 'z', 'lean', 'dim', 'sc']) p[k] = ST.silhouette[k]; G.ev.emit('colossus', { stage: s }); },
    speak(k = 1) { S.ans = 0; S.ansA = k; } }; // a wave of light runs out from the face through every star
  G.ev.on('pulse', () => { if (C.stage === 'look' || C.stage === 'kneel') S.answerIn = 1.1; });
  const pal = V(), palmN = V(), fdir = V(), rl = V();

  function update(dt, t) {
    const vis = C.stage !== 'hidden' || p.dim > .03; root.visible = vis; veil.visible = vis && p.veil > .02; dust.update(dt, t); if (!vis) { glow.off(fl, 4); return; }
    S.t += dt; const g = ST[C.stage]; for (let q = 0; q < 2; q++) for (const k of keys) { const h = dt / 2, w = S.om, tg = g[k] ?? 0; pv[k] += ((tg - p[k]) * w * w - 2 * w * pv[k]) * h; p[k] += pv[k] * h; }
    if (S.answerIn > 0 && (S.answerIn -= dt) <= 0) { C.speak(1); G.audio?.play?.('colossus_answer', { vol: .9 }); G.ev.emit('answer', C.headPos); } S.ans += dt * .55; S.ansA *= Math.exp(-dt * .5); U.uAns.value.set(S.ans, S.ansA);
    if (C.stage === 'emerge') for (let q = 0; q < 2; q++) if (S.t > 3.2 + q * 4.4 && S.step === q) { S.step = q + 1; G.audio?.play?.('colossus_step', { vol: 1 }); if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, .55); }
    const br = Math.sin(t * .42), sw = Math.sin(t * .19), bowK = C.stage === 'kneel' ? sm(4, 7, S.t) * sm(12.5, 9, S.t) : 0; // one deep, slow bow of the head
    const SC = SCALE * p.sc, SH = SC / 74; root.scale.setScalar(SC); root.position.set(sw * 1.4, p.y + br * .55 - hipR.y * SC, p.z - hipR.z * SC); root.rotation.set(rig ? 0 : p.lean, 0, sw * .012); root.updateMatrixWorld(true);
    const PP = G.player?.pos;
    if (rig) {
      for (const r of all) r.b.quaternion.copy(r.q); root.updateMatrixWorld(true); const ln = p.lean + br * .012 + bowK * .07; rot(B.Hips, X, ln * .42); rot(B.Spine, X, ln * .2); rot(B.Spine1, X, ln * .2); rot(B.Spine2, X, ln * .18); rot(B.Spine1, Y, sw * .05 - p.reach * .10); 
      for (const s of ['Left', 'Right']) if (B[s + 'UpLeg']) { rot(B[s + 'UpLeg'], X, -ln * .42 + .1); }
      // arms: hang by gravity, drifting; the right one opens toward the traveller
      const hang = (s, sd) => { wp(B[s + 'Arm'], a); return rl.set(a.x + sd * SH * (15 + 2 * Math.sin(t * .31 + sd)), a.y - 40 * SH + 1.5 * Math.sin(t * .37 + sd * 2), a.z + 13 + 9 * p.veil + 2.5 * Math.sin(t * .27 + sd)); };
      const L = hang('Left', 1); fdir.set(.12, -.86, .5).normalize(); palmN.set(-.55, -.35, -.5).addScaledVector(fdir, .14).normalize(); palmN.addScaledVector(fdir, -palmN.dot(fdir)).normalize(); const lp = c.copy(L); armSolve('Left', lp, .8, .1, -.7, .8);
      hang('Right', -1); const k = sm(0, 1, p.reach); pal.set(FS.x - 6.5, 65 + br * .5 + .3 * Math.sin(t * .8), FS.z - 19); wp(B.RightHand, d); const wristBack = 7.2 * SH; e.copy(rl).lerp(tmpT.set(pal.x - 2.4, pal.y + .8, pal.z - wristBack), k); e.y += Math.sin(k * Math.PI) * 9; e.x -= Math.sin(k * Math.PI) * 7;
      fdir.set(lerp(-.12, .24, k), lerp(-.86, -.16, k), lerp(.5, .96, k)).normalize(); palmN.set(lerp(.55, .06, k), lerp(-.35, 1, k), lerp(-.5, .8, k)); palmN.addScaledVector(fdir, -palmN.dot(fdir)).normalize(); armSolve('Right', tmpT.copy(e), -.75, -.35, -.2, 1);
      for (const s of ['Left', 'Right']) for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const j of [1, 2, 3]) { const bn = B[`${s}Hand${f}${j}`], ch = B[`${s}Hand${f}${j + 1}`]; if (bn && ch) { wp(bn, a); wp(ch, b).sub(a).normalize(); const nn = s === 'Right' ? palmN : lpN; c.crossVectors(b, nn).normalize(); rot(bn, tmpA.copy(c), (.05 + .05 * j) * (s === 'Right' ? .8 : 1.6) + .03 * Math.sin(t * .5 + j)); } }
      // head: seeks the traveller
      wp(B.Head, a); if (PP) b.set(PP.x, PP.y + 1.2 - 52 * bowK, PP.z); else b.set(0, 62, -540); if (!S.init) { aimAt.copy(b); S.init = true; } aimAt.lerp(b, 1 - Math.exp(-dt * .9)); b.copy(aimAt).sub(a); tmpT.set(sw * 6, -lerp(6, 26, p.veil) - 60 * p.droop, 60); b.lerp(tmpT, 1 - p.track).normalize(); b.x = clamp(b.x, -.45, .45); const roll = .07 * Math.sin(t * .23) * p.track; tmpA.set(Math.sin(roll), Math.cos(roll), 0); c.crossVectors(tmpA, b).normalize(); d.crossVectors(b, c); M1.makeBasis(c, d, b); const want = tmpQ.setFromRotationMatrix(M1).multiply(restHeadQ);
      for (const [bn, w] of [[B.Neck, .45], [B.Head, 1]]) if (bn) { const base = bn === B.Head ? want : tmpQ2.copy(want).multiply(tmpQ3.copy(restHeadQ).invert()).multiply(restNeckQ); bn.getWorldQuaternion(q1); q1.slerp(base, w); bn.parent.getWorldQuaternion(q2).invert(); bn.quaternion.copy(q2.multiply(q1)); bn.updateWorldMatrix(false, true); }
      B.Head.localToWorld(C.headPos.copy(faceLocal)); wp(B.RightHand, C.handPos).addScaledVector(fdir, wristBack).addScaledVector(palmN, 1.6); fwd.copy(b);
      const an = uAnc.value; for (let i = 0; i < 7; i++) { const bn = B[ANC[i]] || B.Spine2; wp(bn, an[i]); } an[6].y += 9;
    } else { C.headPos.set(0, faceY, hf).applyMatrix4(root.matrixWorld); C.handPos.set(FS.x, 58, FS.z - 17); fwd.set(0, 0, 1); for (let i = 0; i < 7; i++) uAnc.value[i].copy(C.headPos).add(a.set((i % 2 ? 1 : -1) * (6 + i * 2), -12 - i * 3, -6)); }
    // slit: opens like a pupil, contracts softly now and then
    if (S.blink <= 0) S.blink = 5 + Math.random() * 5; S.blink -= dt; const bl = S.blink < .9 ? 1 - .75 * Math.sin(S.blink / .9 * Math.PI) : 1, li = p.lit * (.9 + .1 * Math.sin(t * .9) + S.ansA * .5); U.uSlit.value.set(li, .0014 + .0112 * p.open * bl, 0, .094 * (.72 + .28 * p.open)); U.uDim.value = p.dim; U.uShed.value = sm(.02, .55, p.reach); UB.uVeil.value = p.veil; C.light = li; C.reach = p.reach;
    const gate = G.structures?.gate, op = gate?.open ?? 1; U.uPortal.value = .25 + .75 * (typeof op === 'number' ? op : 1); if (gate?.portalCenter) { UB.uOpenE.value.x = gate.portalCenter.x; UB.uOpenE.value.y = gate.portalCenter.y; if (gate.portalSize) { UB.uOpenE.value.z = gate.portalSize.w * .5 + 1; UB.uOpenE.value.w = gate.portalSize.h * .5 + 2; } }
    const out = sm(GA.z - 2, GA.z + 12, C.headPos.z), h = C.headPos, f = li * lerp(.25, 1, out) * (.35 + .65 * p.open * bl); a.subVectors(G.camera.position, h).normalize(); const z0 = out < 1 ? Math.max(h.z + a.z * 6, GA.z + 6) : h.z + a.z * 5; glow.set(fl, h.x + a.x * 5, h.y + a.y * 5, z0, 15, .30 * f, .24 * f, .24 * f, 3); glow.set(fl + 1, h.x, h.y, z0, 20, .10 * f, .075 * f, .09 * f, 0); glow.set(fl + 2, h.x, h.y + 13, h.z - 3, 30, .035 * p.veil, .028 * p.veil, .075 * p.veil, 0);
    const hk = sm(.55, 1, p.reach); if (hk > 0) glow.set(fl + 3, C.handPos.x, C.handPos.y + 2, C.handPos.z, 7, .035 * hk, .03 * hk, .05 * hk, 0); else glow.off(fl + 3);
    // star dust shed by shoulders and fingers: falls absurdly slowly, that is the scale cue
    if (p.veil > .3 && Math.random() < dt * 11) { const an = uAnc.value[(Math.random() * 7) | 0], s = Math.random() < .3; const o = s ? C.handPos : an; dust.spawn(o.x + (Math.random() - .5) * 9, o.y - 1, o.z + (Math.random() - .5) * 9, (Math.random() - .5) * .8, -.6, .6 * Math.random(), 6 + Math.random() * 3, .22 + Math.random() * .3, 1.4, 1.5, 2.6); }
  }
  const tmpT = V(), tmpA = V(), tmpQ = Q(), tmpQ2 = Q(), tmpQ3 = Q(), fwd = V(), lpN = V(), pd = V();
  const ANC = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftShoulder', 'RightShoulder', 'Head'], tF = V(), tN = V(), tG = V();
  function armSolve(s, target, px, py, pz, w) { tG.copy(target); tF.copy(fdir); tN.copy(palmN); if (s === 'Left') lpN.copy(palmN); pd.set(px, py, pz).normalize(); arm(s, tG, pd, tF, tN, w); }
  return { api: C, update };
}
