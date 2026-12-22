// Materials for the flora. Only a handful of programs: 'plant' (every small plant, all behaviour in vertex attributes), 'bark', and one per model kind.
import * as THREE from 'three';
import { fbm, noise2 } from '../../core/noise.js';

// Shared vertex head. aT = instance tint rgb + phase (phase >= 1 means the plant brightens as the songstones wake).
// Own uniform names that alias the shared {value} objects, so this never collides with what materials.js declares.
const VHEAD = /* glsl */`
attribute vec4 aT; uniform highp vec4 flPulse[3]; uniform highp vec3 flAmp; uniform float flWake;
float flNear(vec3 ip){ vec3 q=ip-uPlayer; return exp(-min(dot(q,q)*.075,40.)); }
float flHit(vec3 ip){ float s=0.; for(int i=0;i<3;i++){ highp float d=distance(ip,flPulse[i].xyz)-flPulse[i].w; if(flAmp[i]>.002) s+=flAmp[i]*(exp(-min(d*d*.5,40.))+.55*step(d,0.)*exp(max(min(d,0.),-90.)*.09)); } return s; }
`;
export function makeMats(G) {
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
  // ---- bark and roots (merged world-space meshes): tiling bark detail
  const bt = barkTextures();
  const bark = lit(std({ vertexColors: true, map: bt.map, normalMap: bt.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughness: .72, metalness: 0 }), { wet: .8, rim: .10, wetTop: .5, moss: .75 });
  // ---- generated models: per instance tint recolours their emissive, k = local size used by the gill mask
  const VH = VHEAD + 'attribute vec3 aMo; attribute vec4 aMn; attribute float aL; varying vec4 flT; varying vec3 flL; varying float flNy; varying float flK;';
  const VT = /* glsl */`vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float nr=flNear(ip), pu=flHit(ip); flT=vec4(aT.rgb,fract(aT.w)*6.2832); flL=position; flNy=(modelMatrix*instanceMatrix*vec4(normal,0.)).y/length(instanceMatrix[0].xyz); flK=aT.w>=1.?.72+.6*flWake:1.;
      float mk=aL>0.?smoothstep(aL*.6,aL-1.4,distance(cameraPosition.xz,ip.xz)):0.; if(mk>0.){ transformed+=aMo*mk; vec3 nn=mix(objectNormal,aMn.xyz,mk); mat3 im=mat3(instanceMatrix); nn/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); vNormal=normalize(normalMatrix*(im*nn)); }`; // slide onto the next detail level before the swap
  const HEAD = 'varying vec4 flT; varying vec3 flL; varying float flNy; varying float flK;';
  const RECOL = k => `{ vec3 e0=totalEmissiveRadiance; float lm=max(e0.r,max(e0.g,e0.b)); outgoingLight+=mix(e0,flT.rgb*lm*1.15,${k.toFixed(2)})*flK-e0; }`;
  const src = (m, vc) => { const c = m ? m.clone() : std({ vertexColors: vc, roughness: .6 }); c.fog = false; if (m) { c.metalness = Math.min(c.metalness, .15); if (c.emissiveMap && c.emissive.getHex() === 0) c.emissive.set(0xffffff); } return c; };
  // bark grain on the generated trees: cylindrical on the trunk, running outwards along the roots. No seam: gradients are taken before the angle wraps.
  const GRAIN = c => `{ highp vec2 q=flL.xz-vec2(${c.x.toFixed(3)},${c.z.toFixed(3)}); highp float r2=max(dot(q,q),.02), r=sqrt(r2), an=atan(q.y,q.x)*.15915, vv=(flL.y-r)*.5; highp vec2 qx=dFdx(q),qy=dFdy(q); float ax=(q.x*qx.y-q.y*qx.x)/r2*.15915, ay=(q.x*qy.y-q.y*qy.x)/r2*.15915, vx=dFdx(vv), vy=dFdy(vv), kk=smoothstep(1.5,2.7,r);
      vec2 g1x=vec2(ax*13.,vx),g1y=vec2(ay*13.,vy),g2x=vec2(ax*55.,vx*2.),g2y=vec2(ay*55.,vy*2.); vec2 u1=vec2(an*13.,vv), u2=vec2(an*55.,vv*2.);
      float h=mix(textureGrad(tBk,u1,g1x,g1y).r,textureGrad(tBk,u2,g2x,g2y).r,kk); vec2 nn=mix(textureGrad(tBn,u1,g1x,g1y).xy,textureGrad(tBn,u2,g2x,g2y).xy,kk)*2.-1.;
      vec3 e0=dFdx(-vViewPosition), e1=dFdy(-vViewPosition), p1=cross(e1,normal), p0=cross(normal,e0); vec3 tt=p1*ax+p0*ay, bb=p1*vx+p0*vy; 
      normal=normalize(normal+(normalize(tt+1e-9)*nn.x+normalize(bb+1e-9)*nn.y)*.85); diffuseColor.rgb*=.42+1.05*h; roughnessFactor=clamp(roughnessFactor*(1.18-.55*h),.2,1.); }`;
  return { plant, bark, barkTex: bt,
    tree: (m, far, c) => lit(src(m, true), { wet: .8, rim: .14, moss: far ? 0 : .7, wetTop: far ? 0 : .4, touch: far ? 0 : .4, base: 1, uniforms: far ? uni() : { ...uni(), tBk: { value: bt.map }, tBn: { value: bt.normal } }, surf: far ? '' : GRAIN(c), vhead: VH, vert: `{ ${VT} float h2=max(transformed.y-4.,0.); transformed.xz+=uWind.xy*uWind.z*h2*h2*.0011*sin(uTime*.7+flT.w+ip.x*.2); }`, head: HEAD + (far ? '' : 'uniform mediump sampler2D tBk,tBn;'), frag: RECOL(.6) }),
    boulder: m => lit(src(m, true), { wet: .9, rim: .12, wetTop: .7, moss: .6, uniforms: uni(), vhead: VH, vert: `{ ${VT} }`, head: HEAD, frag: '' }),
    // d: {H, stem, cap, gillY} measured from the geometry. Gills light up regardless of what the model's own emissive map contains.
    mushroom: (m, d, far) => lit(m ? src(m) : std({ vertexColors: true, map: bt.map, normalMap: bt.normal, normalScale: new THREE.Vector2(.8, .8), roughness: .42 }), { wet: .8, rim: .18, touch: .5, base: 1, breathe: .15, uniforms: uni(), vhead: VH, head: HEAD,
      // cap skin: deep, saturated and slick on top, so the light the mushroom makes itself is what you see
      surf: `{ float ct=smoothstep(-.02,.4,flNy)*smoothstep(${(d.gillY / d.H * .84).toFixed(3)},${(d.gillY / d.H * .95).toFixed(3)},flL.y/${d.H.toFixed(3)}); vec3 tc=flT.rgb/max(max(flT.r,max(flT.g,flT.b)),1e-3); diffuseColor.rgb*=mix(vec3(1.),(tc*.75+.10)*.62,ct); roughnessFactor=mix(roughnessFactor,roughnessFactor*.62,ct); }`,
      vert: `{ ${VT} float cp=smoothstep(${(d.gillY * .8).toFixed(3)},${(d.gillY * 1.05).toFixed(3)},position.y); transformed.xz*=1.+cp*(.012*sin(uTime*.5+flT.w)+.03*min(pu,1.)); transformed.xz+=uWind.xy*cp*.07*sin(uTime*.45+flT.w*2.); if(length(instanceMatrix[0].xyz)<.36) transformed.y*=.06+.94*smoothstep(1.4,3.4,distance(cameraPosition.xz,ip.xz)); }`,
      frag: /* glsl */`{ float rr=length(flL.xz-vec2(${d.cx.toFixed(3)},${d.cz.toFixed(3)}))/${d.cap.toFixed(3)}, hy=flL.y/${d.H.toFixed(3)}; vec3 v0=normalize(cameraPosition-vWPos); float nv=max(dot(v0,vwN),0.);
        float un=(1.-smoothstep(-.32,.12,flNy))*smoothstep(${(d.stem / d.cap * .95).toFixed(3)},${(d.stem / d.cap * 1.5 + .05).toFixed(3)},rr)*smoothstep(${(d.gillY / d.H * .72).toFixed(3)},${(d.gillY / d.H * .86).toFixed(3)},hy);
        ${far ? 'float gl=.62;' : `float an=atan(flL.z-(${d.cz.toFixed(3)}),flL.x-(${d.cx.toFixed(3)}))+sin(rr*7.+flT.w)*.02, fw=clamp(length(vec2(dFdx(flL.x),dFdx(flL.z)))*${(9 / d.cap * 4).toFixed(2)}/max(rr,.15),0.,1.);
          float g1=pow(.5+.5*cos(an*44.),2.5), g2=pow(.5-.5*cos(an*44.),3.)*smoothstep(.38,.5,rr), vr=.72+.28*sin(an*7.+3.*sin(an*3.+flT.w)); float gl=mix((.06+1.25*g1+.8*g2)*vr,.62*vr,fw);`}
        float br=1.+.14*sin(uTime*.7+flT.w+rr*3.); vec3 T=flT.rgb; float hot=(1.-smoothstep(.15,.75,rr));
        vec3 E=mix(T,vec3(1.)*max(T.r,max(T.g,T.b)),hot*.22)*un*gl*(.34+.95*hot*hot+.75*smoothstep(.82,1.,rr))*br*1.22;
        float top=smoothstep(.0,.5,flNy)*step(${(d.gillY / d.H * .85).toFixed(3)},hy); float wn=vwWarp(flL*vec3(1.9,1.3,1.9)+flT.w); E+=T*top*(.012+.30*pow(1.-nv,4.)+.22*smoothstep(.70,1.,rr)*(.6+.4*wn));   // light bleeding through the thin rim
        ${far ? '' : `{ // freckles: one jittered dot per cell, larger ones towards the crown, each with a soft halo
          vec2 q=(flL.xz-vec2(${d.cx.toFixed(3)},${d.cz.toFixed(3)}))*${(7.5 / d.cap).toFixed(3)}, id=floor(q), h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)))+flT.w)*43758.5453); float sz=mix(.07,.24,h.x*h.x)*mix(1.25,.7,rr), dd=length(fract(q)-.5-(h-.5)*.5), aw=fwidth(dd)+.02;
          E+=mix(T,vec3(1.)*max(T.r,max(T.g,T.b)),.18)*top*step(.30,h.y)*((1.-smoothstep(sz-aw,sz+aw,dd))*.95+.16*exp(-dd*dd*22.))*(.65+.35*sin(uTime*.9+h.x*40.)); }`}
        E+=T*(1.-top)*(1.-un)*smoothstep(.25,.95,hy/${(d.gillY / d.H).toFixed(3)})*.10*hy;                                                            // stem catching its own gills
        outgoingLight+=E*uGlow*flK*(1.+.9*vwR);
        vec3 e0=totalEmissiveRadiance; float lm=max(e0.r,max(e0.g,e0.b)); outgoingLight+=mix(e0,T*lm*1.15,.8)*flK*mix(1.,${far ? '.62' : '.14+.62*gl'},un)-e0; }` }),
    fan: m => { const c = src(m, true); c.side = THREE.DoubleSide; return lit(c, { wet: .6, trans: .35, touch: .45, base: .8, breathe: .2, uniforms: uni(), vhead: VH, head: HEAD,
      vert: `{ ${VT} float k=clamp(smoothstep(.12,.75,nr)+pu*.6,0.,1.); transformed.x*=1.-.62*k; transformed.z+=transformed.y*transformed.y*.16*k; transformed.y*=1.-.22*k; transformed.x+=transformed.y*.05*sin(uTime*.9+flT.w); transformed*=1.-smoothstep(78.,95.,distance(cameraPosition.xz,ip.xz)); }`,
      frag: `{ vec3 v0=normalize(cameraPosition-vWPos); float ed=pow(1.-abs(dot(v0,vwN)),2.); float ang=atan(flL.x,max(flL.y,.01)), hh=clamp(length(flL.xy)/2.2,0.,1.), vn=pow(.5+.5*cos(ang*34.+sin(hh*9.)*.5),8.); outgoingLight*=.12+.5*hh; outgoingLight+=flT.rgb*uGlow*flK*(.02+.30*hh*hh*hh+.28*vn*hh*(1.-.5*hh)+.25*ed*hh)*(1.+1.4*vwR+.6*vwNear(vWPos)); } ${RECOL(.75)}` }); },
    bulbs: m => lit(src(m, true), { wet: .8, trans: .3, touch: .5, base: .55, breathe: .3, uniforms: uni(), vhead: VH, head: HEAD, vert: `{ ${VT} transformed.xz*=1.+.03*sin(uTime*1.1+flT.w+position.y*3.)+.05*min(pu,1.); transformed*=1.-smoothstep(82.,100.,distance(cameraPosition.xz,ip.xz)); }`,
      frag: `{ vec3 v0=normalize(cameraPosition-vWPos); float nv=max(dot(v0,vwN),0.); outgoingLight+=flT.rgb*uGlow*flK*smoothstep(.12,.45,flL.y)*(.04+.26*nv*nv*nv+.22*pow(1.-nv,3.))*(1.+vwR*1.5+vwNear(vWPos)*.9); } ${RECOL(.75)}` }),
    shaft: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...G.mat.commonUniforms(), uK: { value: 1 } },
      vertexShader: /* glsl */`attribute vec4 aT; varying vec2 vU; varying vec3 vP; varying vec4 vT; void main(){ vU=uv; vT=aT; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: /* glsl */`uniform highp float uTime; uniform vec3 uMoonCol; uniform float uK; varying vec2 vU; varying vec3 vP; varying vec4 vT;
        void main(){ float x=vU.x*2.-1.; float e=exp(-x*x*5.)*(1.-x*x); float st=.6+.4*sin(vU.x*23.+vT.w*9.+uTime*.12)*sin(vU.x*11.-uTime*.07+vT.w*5.); float f=smoothstep(0.,.35,vU.y)*(1.-smoothstep(.72,1.,vU.y));
          float d=distance(cameraPosition,vP); f*=smoothstep(2.5,9.,d)*(1.-smoothstep(45.,75.,d)); gl_FragColor=vec4(uMoonCol*vT.rgb*e*st*f*uK,1.); }` }),
  };
}
// Tileable bark: stretched ridges with cracks. Height -> normal, plus an albedo variation map around 1.
function barkTextures(S = 256) {
  const h = new Float32Array(S * S), T = Math.PI * 2, per = (x, y, fx, fy, o) => { // blend for tileability
    const a = noise2(x * fx + o, y * fy), b = noise2((x - 1) * fx + o, y * fy), c = noise2(x * fx + o, (y - 1) * fy), d = noise2((x - 1) * fx + o, (y - 1) * fy); return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S, y = j / S, w = per(x, y, 4, 3, 7) * .5, r = 1 - Math.abs(Math.sin((x * 6 + w) * T * .5)) , f = 1 - Math.abs(per(x, y, 26, 7, 3)) * 1.6; h[j * S + i] = (1 - Math.pow(r, 3)) * .55 + f * .35 + per(x, y, 60, 40, 11) * .16; }
  const a = new Uint8Array(S * S * 4), n = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4, H = h[j * S + i], dx = h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S], dy = h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i], nx = -dx * 2.4, ny = -dy * 2.4, l = 1 / Math.hypot(nx, ny, 1), v = Math.max(0, Math.min(255, (.35 + .75 * H) * 235)); n[o] = (nx * l * .5 + .5) * 255; n[o + 1] = (ny * l * .5 + .5) * 255; n[o + 2] = (l * .5 + .5) * 255; n[o + 3] = 255; a[o] = v; a[o + 1] = v * .98; a[o + 2] = v * .95; a[o + 3] = 255; }
  const mk = d => { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; return { map: mk(a), normal: mk(n) };
}
