// Materials for the flora. Only a handful of programs: 'plant' (every small plant, all behaviour in vertex attributes), 'bark', and one per model kind.
import * as THREE from 'three';
import { rng, noise2 } from '../../core/noise.js';

// Shared vertex head. aT = instance tint rgb + phase (phase >= 1 means the plant brightens as the songstones wake).
// Own uniform names that alias the shared {value} objects, so this never collides with what materials.js declares.
const VHEAD = /* glsl */`
attribute vec4 aT; uniform highp vec4 flPulse[3]; uniform highp vec3 flAmp; uniform float flWake;
float flNear(vec3 ip){ vec3 q=ip-uPlayer; return exp(-min(dot(q,q)*.075,40.)); }
float flHit(vec3 ip){ float s=0.; for(int i=0;i<3;i++){ highp float d=distance(ip,flPulse[i].xyz)-flPulse[i].w; if(flAmp[i]>.002) s+=flAmp[i]*(exp(-min(d*d*.5,40.))+.55*step(d,0.)*exp(max(min(d,0.),-90.)*.09)); } return s; }
`;
export function makeMats(G, tree) {
  const U = G.U, lit = G.mat.lit, uni = () => ({ flPulse: U.uPulse, flAmp: U.uPulseAmp, flWake: U.uWake });
  const std = o => new THREE.MeshStandardMaterial(o);
  // ---- plants
  const plant = lit(std({ vertexColors: true, roughness: .55, metalness: 0, side: THREE.DoubleSide }), { trans: .55, wet: .35, uniforms: uni(),
    vhead: VHEAD + 'attribute vec4 aG; attribute vec3 aC; varying vec3 flE;',
    vert: /* glsl */`{
      vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float ph=fract(aT.w)*6.2832, nr=flNear(ip), pu=flHit(ip), op=smoothstep(0.,1.,clamp(.10+nr*1.5+pu*1.6+.08*sin(uTime*.6+ph),0.,1.));
      if(aG.z>0.) transformed=mix(aC,transformed,op);
      float sw=sin(uTime*1.15+ip.x*.35+ip.z*.27+ph*.4)+.5*sin(uTime*2.6+ip.x*.9+ph*2.)+.6; vec2 w=uWind.xy*uWind.z*sw*aG.y;
      vec3 wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; vec3 aw=wp-uPlayer-vec3(0.,.5,0.); float dd=dot(aw.xz,aw.xz)+aw.y*aw.y*.35; w+=normalize(aw.xz+1e-4)*exp(-min(dd*1.2,40.))*min(aG.y*7.,.5);
      vec3 l=vec3(w.x,-dot(w,w)*.5,w.y)*mat3(instanceMatrix); float s2=dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz); transformed+=l/s2;
      float cd=distance(cameraPosition.xz,ip.xz); transformed*=1.-smoothstep(aG.w*.8,aG.w,cd); if(abs(ip.y-cameraPosition.y)<7.) transformed.y*=.04+.96*smoothstep(.9,2.9,cd); // nothing hangs or stands in front of the lens
      flE=(aG.x>0.?aT.rgb*aG.x:color.rgb*-aG.x)*(.85+.25*sin(uTime*.8+ph+ip.x*.13))*(1.+nr*1.1+pu*2.4)*(aG.z>0.||aG.x<0.?.3+.9*op:1.)*(aT.w>=1.?.72+.6*flWake:1.); }`,
    head: 'varying vec3 flE;', frag: 'outgoingLight+=flE*uGlow;' });
  // ---- canopy: twigs and cards of small leaves. Soft edges come from the multisampling (alpha to coverage), the threshold follows the pixel size so that far leaves do not thin out
  const leaf = lit(std({ vertexColors: true, map: leafTexture(), roughness: .62, metalness: 0, side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true }), { trans: .75, wet: .5,
    vhead: 'attribute vec4 aG;', surf: 'normal=normalize(vNormal); vwN=inverseTransformDirection(normal,viewMatrix);',
    vert: /* glsl */`{ vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float sw=sin(uTime*1.15+ip.x*.35+ip.z*.27+position.x*.8)+.5*sin(uTime*2.6+position.z*2.1+ip.x)+.6; transformed+=(vec3(uWind.x,-.25*sw,uWind.y)*uWind.z*sw*aG.y)*mat3(instanceMatrix)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz); transformed*=1.-smoothstep(aG.w*.8,aG.w,distance(cameraPosition.xz,ip.xz)); }` });
  // ---- bark: the tile that comes with the tree model (ridges along v), shared by the trees and the merged world-space roots. Its brightness is height: cracks are rough, worn ridges gleam
  const bt = tree?.mat?.map ? { map: tree.mat.map, normal: tree.mat.normalMap, y: -1 } : { ...barkTextures(), y: 1 }; for (const t of [bt.map, bt.normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  const BARK = 'roughnessFactor=clamp(roughnessFactor*(1.2-.5*sampledDiffuseColor.g),.42,1.);';
  const bark = lit(std({ vertexColors: true, color: new THREE.Color().setScalar(bt.y < 0 ? 1.6 : 1), map: bt.map, normalMap: bt.normal, normalScale: new THREE.Vector2(1.1, 1.1 * bt.y), roughness: .85, metalness: 0 }), { wet: .8, rim: .06, wetTop: .5, moss: .75, surf: BARK });
  // ---- generated models: per instance tint recolours their emissive, k = local size used by the gill mask
  const VH = VHEAD + 'attribute vec3 aMo; attribute vec4 aMn; attribute float aL; varying vec4 flT; varying vec3 flL; varying float flNy; varying float flK;';
  const VT = /* glsl */`vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float nr=flNear(ip), pu=flHit(ip); flT=vec4(aT.rgb,fract(aT.w)*6.2832); flL=position; flNy=(modelMatrix*instanceMatrix*vec4(normal,0.)).y/length(instanceMatrix[0].xyz); flK=aT.w>=1.?.72+.6*flWake:1.;
      float mk=aL>0.?smoothstep(aL*.6,aL-1.4,distance(cameraPosition.xz,ip.xz)):0.; if(mk>0.){ transformed+=aMo*mk; vec3 nn=mix(objectNormal,aMn.xyz,mk); mat3 im=mat3(instanceMatrix); nn/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); vNormal=normalize(normalMatrix*(im*nn)); }`; // slide onto the next detail level before the swap
  const HEAD = 'varying vec4 flT; varying vec3 flL; varying float flNy; varying float flK;';
  const RECOL = k => `{ vec3 e0=totalEmissiveRadiance; float lm=max(e0.r,max(e0.g,e0.b)); outgoingLight+=mix(e0,flT.rgb*lm*1.15,${k.toFixed(2)})*flK-e0; }`;
  const src = (m, vc) => { const c = m ? m.clone() : std({ vertexColors: vc, roughness: .6 }); c.fog = false; if (m) { c.metalness = Math.min(c.metalness, .15); if (c.emissiveMap && c.emissive.getHex() === 0) c.emissive.set(0xffffff); } return c; };
  return { plant, leaf, bark,
    // one material for every detail level. A second, finer reading of the same bark keeps roots crisp next to the camera
    tree: lit(std({ vertexColors: true, color: new THREE.Color().setScalar(1.5), map: bt.map, normalMap: bt.normal, normalScale: new THREE.Vector2(1.15, 1.15 * bt.y), roughness: .9, metalness: 0 }), { wet: .45, rim: .05, moss: .7, wetTop: .4, uniforms: uni(), vhead: VH, head: HEAD,
      surf: `{ float nr=1.-smoothstep(3.,11.,distance(cameraPosition,vWPos)); if(nr>0.) diffuseColor.rgb*=mix(1.,.35+1.7*textureGrad(map,vMapUv*vec2(3.,3.)+.37,dFdx(vMapUv)*3.,dFdy(vMapUv)*3.).g,nr*.6); } ${BARK}`,
      vert: `{ ${VT} float h2=max(transformed.y-4.,0.); transformed.xz+=uWind.xy*uWind.z*h2*h2*.0011*sin(uTime*.7+flT.w+ip.x*.2); }` }),
    boulder: m => lit(src(m, true), { wet: .9, rim: .12, wetTop: .7, moss: .6, uniforms: uni(), vhead: VH, vert: `{ ${VT} }`, head: HEAD, frag: '' }),
    // One material for every detail level. The atlas (tools/pipeline/flora_mesh.py) has the cap as a disc top left, the gills as a disc top right and the stem below; it is grey,
    // the instance tint colours it. Red of the third map is where light comes out: freckles, the folds of the gills, veins in the stem. d: sizes measured from the geometry
    mushroom: (m, d) => { const real = !!m?.roughnessMap, c = m ? m.clone() : std({ vertexColors: true, map: bt.map, normalMap: bt.normal, normalScale: new THREE.Vector2(.8, .8), roughness: .42 }); c.metalnessMap = c.aoMap = c.emissiveMap = null; c.metalness = 0; c.emissive.set(0); c.envMapIntensity = 1; if (real) { c.roughness = 1; for (const t of [c.map, c.normalMap, c.roughnessMap]) if (t) t.anisotropy = 4; }
      return lit(c, { wet: .8, rim: .12, uniforms: uni(), vhead: VH, head: HEAD + `
        #define flPart ${real ? 'vec2 mu=vMapUv; float isT=step(mu.y,.632), isC=isT*step(mu.x,.628), isG=isT-isC, rr=isC>.5?length(mu-vec2(.3125))/.3085:length(mu-vec2(.8125,.1875))/.1835, lt=texelRoughness.r;' : `float hy=flL.y/${d.H.toFixed(3)}, isT=step(${(d.gillY / d.H * .9).toFixed(3)},hy), isC=isT*step(-.1,flNy), isG=isT-isC, rr=length(flL.xz-vec2(${d.cx.toFixed(3)},${d.cz.toFixed(3)}))/${d.cap.toFixed(3)}, lt=isG*.6;`}`,
      // cap skin: deep, saturated and slick on top, so the light the mushroom makes itself is what you see
      surf: `flPart { vec3 tc=flT.rgb/max(max(flT.r,max(flT.g,flT.b)),1e-3); diffuseColor.rgb*=mix(vec3(1.),(tc*.80+.06)*1.15,isT); diffuseColor.rgb*=1.-.75*isG*(1.-lt); roughnessFactor=mix(roughnessFactor,clamp(.52-.30*(diffuseColor.g/max(tc.g*.8+.06,.05)),.20,.6),isC); }`.replace('flPart {', '{ flPart'),
      vert: `{ ${VT} float cp=smoothstep(${(d.gillY * .8).toFixed(3)},${(d.gillY * 1.05).toFixed(3)},position.y); transformed.xz*=1.+cp*(.012*sin(uTime*.5+flT.w)+.03*min(pu,1.)); transformed.xz+=uWind.xy*cp*.07*sin(uTime*.45+flT.w*2.); if(length(instanceMatrix[0].xyz)<.36) transformed.y*=.06+.94*smoothstep(1.4,3.4,distance(cameraPosition.xz,ip.xz)); }`,
      frag: /* glsl */`{ flPart vec3 v0=normalize(cameraPosition-vWPos), T=flT.rgb, W=vec3(max(T.r,max(T.g,T.b))); float nv=max(dot(v0,vwN),0.), br=1.+.14*sin(uTime*.7+flT.w+rr*3.), hot=1.-smoothstep(.12,.78,rr), hg=flL.y/${d.gillY.toFixed(3)};
        vec3 E=mix(T,W,lt*lt*(.10+.22*hot))*isG*(.05+1.25*lt)*(.42+.80*hot*hot+.55*smoothstep(.80,1.,rr))*br;                      // gills
        E+=isC*T*(.012+.24*pow(max(1.-nv,0.),4.)+(.10+.38*diffuseColor.g/max(T.g,.3))*smoothstep(.80,1.,rr));                              // light bleeding through the thin rim
        E+=isC*mix(T,W,.22*lt)*lt*(1.05+.35*sin(uTime*.9+flT.w+flL.x*1.7+flL.z*2.3));                                                // freckles
        E+=(1.-isT)*T*(smoothstep(.25,1.,hg)*.09*(.3+2.*diffuseColor.g)+lt*.9);                                                      // stem catching its own gills
        outgoingLight+=E*uGlow*flK*(1.+.9*vwR+.8*vwNear(vWPos)); }` }); },
    fan: m => { const c = src(m, true); c.side = THREE.DoubleSide; return lit(c, { wet: .6, trans: .35, touch: .45, base: .8, breathe: .2, uniforms: uni(), vhead: VH, head: HEAD,
      vert: `{ ${VT} float k=clamp(smoothstep(.12,.75,nr)+pu*.6,0.,1.); transformed.x*=1.-.62*k; transformed.z+=transformed.y*transformed.y*.16*k; transformed.y*=1.-.22*k; transformed.x+=transformed.y*.05*sin(uTime*.9+flT.w); transformed*=1.-smoothstep(78.,95.,distance(cameraPosition.xz,ip.xz)); }`,
      frag: `{ vec3 v0=normalize(cameraPosition-vWPos); float ed=pow(max(1.-abs(dot(v0,vwN)),0.),2.); float ang=atan(flL.x,max(flL.y,.01)), hh=clamp(length(flL.xy)/2.2,0.,1.), vn=pow(max(.5+.5*cos(ang*34.+sin(hh*9.)*.5),0.),8.); outgoingLight*=.12+.5*hh; outgoingLight+=flT.rgb*uGlow*flK*(.02+.30*hh*hh*hh+.28*vn*hh*(1.-.5*hh)+.25*ed*hh)*(1.+1.4*vwR+.6*vwNear(vWPos)); } ${RECOL(.75)}` }); },
    bulbs: m => lit(src(m, true), { wet: .8, trans: .3, touch: .5, base: .55, breathe: .3, uniforms: uni(), vhead: VH, head: HEAD, vert: `{ ${VT} transformed.xz*=1.+.03*sin(uTime*1.1+flT.w+position.y*3.)+.05*min(pu,1.); transformed*=1.-smoothstep(82.,100.,distance(cameraPosition.xz,ip.xz)); }`,
      frag: `{ vec3 v0=normalize(cameraPosition-vWPos); float nv=max(dot(v0,vwN),0.); outgoingLight+=flT.rgb*uGlow*flK*smoothstep(.12,.45,flL.y)*(.04+.26*nv*nv*nv+.22*pow(max(1.-nv,0.),3.))*(1.+vwR*1.5+vwNear(vWPos)*.9); } ${RECOL(.75)}` }),
    shaft: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...G.mat.commonUniforms(), uK: { value: 1 } },
      vertexShader: /* glsl */`attribute vec4 aT; varying vec2 vU; varying vec3 vP; varying vec4 vT; void main(){ vU=uv; vT=aT; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: /* glsl */`uniform highp float uTime; uniform vec3 uMoonCol; uniform float uK; varying vec2 vU; varying vec3 vP; varying vec4 vT;
        void main(){ float x=vU.x*2.-1.; float e=exp(-x*x*5.)*(1.-x*x); float st=.6+.4*sin(vU.x*23.+vT.w*9.+uTime*.12)*sin(vU.x*11.-uTime*.07+vT.w*5.); float f=smoothstep(0.,.35,vU.y)*(1.-smoothstep(.72,1.,vU.y));
          float d=distance(cameraPosition,vP); f*=smoothstep(2.5,9.,d)*(1.-smoothstep(45.,75.,d)); gl_FragColor=vec4(uMoonCol*vT.rgb*e*st*f*uK,1.); }` }),
  };
}
// Four twigs with small leaves in a 2 x 2 grid. The tip of each twig points to +v. The middle of the picture is closed, the wood of the canopy reads its uv there.
function leafTexture(S = 512) {
  const a = new Uint8Array(S * S * 4), Q = S / 2, r = rng(77); for (let i = 0; i < S * S; i++) { a[i * 4] = 150; a[i * 4 + 1] = 170; a[i * 4 + 2] = 140; } // colour everywhere, so mips never pull in black
  const put = (x, y, v, k, cx, cy) => { if (x < cx + 1 || y < cy + 1 || x >= cx + Q - 1 || y >= cy + Q - 1 || k <= 0) return; const o = (y * S + x) * 4; k = Math.min(1, k); for (let c = 0; c < 3; c++) a[o + c] = Math.min(255, a[o + c] + (v[c] - a[o + c]) * k); a[o + 3] = Math.max(a[o + 3], k * 255); };
  const leaf = (x, y, an, L, w, b, cx, cy) => { const c = Math.cos(an), s = Math.sin(an), hue = r() * 30; for (let j = Math.floor(y - L); j <= y + L; j++) for (let i = Math.floor(x - L); i <= x + L; i++) { const u = ((i - x) * c + (j - y) * s) / L, v0 = (-(i - x) * s + (j - y) * c); if (u < 0 || u > 1) continue; const v = v0 - w * .5 * Math.sin(u * 2.6), h = w * Math.pow(Math.sin(Math.PI * Math.pow(u, .72)), .85) * (1 - .15 * u), d = h - Math.abs(v); if (d < -.7) continue; const rib = Math.abs(v) < .8 ? 1.25 : 1, vein = .92 + .08 * Math.sin((u * 9 - Math.abs(v) / w * 1.6) * 6.28), k = b * rib * vein * (v > 0 ? 1.06 : .86) * (.8 + .3 * u); put(i, j, [(150 + hue) * k, 185 * k, (135 - hue) * k], d + .7, cx, cy); } };
  for (let q = 0; q < 4; q++) {
    const cx = (q & 1) * Q, cy = (q >> 1) * Q, twig = (x, y, an, len, lv, w0) => { const n = Math.ceil(len), cv = (r() - .5) * 1.1, out = []; let px = x, py = y, A = an; for (let i = 0; i <= n; i++) { const t = i / n, w = w0 * (1 - .75 * t); for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) put(Math.round(px) + k, Math.round(py) + j, [92, 84, 76], w - Math.hypot(k, j) + .5, cx, cy); if (i % Math.max(3, (n / lv | 0)) === 0) out.push([px, py, A, t]); A += cv / n + (r() - .5) * .05; px += Math.cos(A); py += Math.sin(A); } return out; };
    const all = [], main = twig(cx + Q * .5, cy + 2, Math.PI / 2 + (r() - .5) * .2, Q * .88, 8, 2.4); all.push(...main.slice(2)); main.forEach((p, i) => { if (i < 1 || i > 6) return; const sd = i & 1 ? 1 : -1; all.push(...twig(p[0], p[1], p[2] + sd * (.85 + .4 * r()), Q * (.52 - .045 * i) * (.8 + .3 * r()), 5, 1.5).slice(1)); }); // open spray: the gaps between the twigs have to survive as holes in the distance
    all.forEach((p, i) => { const sd = i & 1 ? 1 : -1; leaf(p[0], p[1], p[2] + sd * (.6 + .6 * r()), Q * (.085 + .05 * r()), Q * (.017 + .008 * r()), .5 + .55 * r(), cx, cy); if (p[3] > .9 || r() > .72) leaf(p[0], p[1], p[2] - sd * (.3 + .7 * r()), Q * (.08 + .04 * r()), Q * (.016 + .008 * r()), .5 + .5 * r(), cx, cy); });
  }
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const o = ((S / 2 + j) * S + S / 2 + i) * 4; a[o] = 200; a[o + 1] = 190; a[o + 2] = 180; a[o + 3] = 255; }
  const t = new THREE.DataTexture(a, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Fallback without the tree model. Tileable bark: stretched ridges with cracks. Height -> normal, plus an albedo variation map around 1.
function barkTextures(S = 256) {
  const h = new Float32Array(S * S), T = Math.PI * 2, per = (x, y, fx, fy, o) => { // blend for tileability
    const a = noise2(x * fx + o, y * fy), b = noise2((x - 1) * fx + o, y * fy), c = noise2(x * fx + o, (y - 1) * fy), d = noise2((x - 1) * fx + o, (y - 1) * fy); return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S, y = j / S, w = per(x, y, 4, 3, 7) * .5, r = 1 - Math.abs(Math.sin((x * 6 + w) * T * .5)) , f = 1 - Math.abs(per(x, y, 26, 7, 3)) * 1.6; h[j * S + i] = (1 - Math.pow(r, 3)) * .55 + f * .35 + per(x, y, 60, 40, 11) * .16; }
  const a = new Uint8Array(S * S * 4), n = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4, H = h[j * S + i], dx = h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S], dy = h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i], nx = -dx * 2.4, ny = -dy * 2.4, l = 1 / Math.hypot(nx, ny, 1), v = Math.max(0, Math.min(255, (.35 + .75 * H) * 235)); n[o] = (nx * l * .5 + .5) * 255; n[o + 1] = (ny * l * .5 + .5) * 255; n[o + 2] = (l * .5 + .5) * 255; n[o + 3] = 255; a[o] = v; a[o + 1] = v * .98; a[o + 2] = v * .95; a[o + 3] = 255; }
  const mk = d => { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; return { map: mk(a), normal: mk(n) };
}
