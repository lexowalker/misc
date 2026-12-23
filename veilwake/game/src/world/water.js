// The Lumen Fen's water, the falls where it pours off the broken edge, low mist, and the cloud sea under the isles.
// Mirror: a real planar reflection (half width, every other frame, own layer 2 with only sky, giant mushrooms, stones, creatures and a coarse shore),
// because the fen is seen at grazing angles and glowing silhouettes doubled in black water are the whole picture. Everything else is analytic:
// depth comes from the terrain height grid, so there is no depth-buffer read. Falls back to fog colour + light volume when the mirror is off (q=low without budget).
// API: G.water = { y, ripple(x,z,power), reflect(obj, on=true), mirror:{tex,matrix}, uniforms, surface, sea, falls, mist }
import * as THREE from 'three';
import { smooth, lerp, clamp, noise2 } from '../core/noise.js';
import { WATER_Y } from './layout.js';
import { FOOT_GLSL, edgeZ } from './terrain.js';
const LAYER = 2, NR = 10, SEA_Y = -37;
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // premultiplied; keeps the sky mask in alpha

export async function init(G) {
  const T = G.terrain, U = G.U, common = G.mat.GLSL_COMMON, CU = G.mat.commonUniforms(), scene = G.scene, Y = WATER_Y, low = G.quality.name === 'low', u = v => ({ value: v });
  if (!T?.tex?.H) return {};
  const skyObjs = scene.children.filter(o => o !== T.mesh && !o.isCamera && o.name !== 'terrain'); // everything the sky module made so far
  const rip = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -99, 0)), W = { ...CU, tB: T.U.tB, tH: u(T.tex.H), uGrid: T.U.uGrid, uStep: T.U.uStep, uStepB: T.U.uStepB, uRip: u(rip), tR: u(null), uRM: u(new THREE.Matrix4()), uHasR: u(0) };

  // ------------------------------------------------------------ surface
  const geo = new THREE.BufferGeometry(); { const P = [], I = [], nx = 120, ROW = [0, .12, .3, .5, .7, .85, .95, 1]; for (let i = 0; i <= nx; i++) { const x = -150 + i * 2.5, e = edgeZ(x) - 1.9; for (const k of ROW) P.push(x, Y, lerp(-166, e, k)); } const n = ROW.length; for (let i = 0; i < nx; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); }
  const surf = new THREE.ShaderMaterial({ ...PRE, uniforms: W, side: THREE.DoubleSide,
    vertexShader: `varying highp vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: /* glsl */`varying highp vec3 vP; ${common} ${FOOT_GLSL}
uniform mediump sampler2DArray tB; uniform highp sampler2D tH; uniform highp vec4 uGrid; uniform highp vec4 uRip[${NR}]; uniform mediump sampler2D tR; uniform highp mat4 uRM; uniform float uHasR;
highp float hgt(highp vec2 p){ return texture(tH,(p-uGrid.xy)*uGrid.zw).r; }
void main(){ highp vec3 P=vP; highp vec3 Vc=cameraPosition-P; float dist=length(Vc); vec3 V=Vc/dist; highp float t=uTime;
 float h0=hgt(P.xz), dep=${Y.toFixed(1)}-h0; if(dep<.004) discard;
 float lip=smoothstep(.8,5.,h0-hgt(P.xz-vec2(0.,3.5)));            // the floor falls away: this is the edge of the world
 vec4 m=texture(tB,vec3(P.xz*.0125+vec2(t*.0011,0.),4.)); float gust=smoothstep(.40,.66,m.a);  // glassy pools between wind-brushed lanes
 // ---- ripples: three scales, the finest dies with distance so the mirror never crawls
 vec2 n=(texture(tB,vec3(P.xz*.034+t*vec2(.0045,.0062),5.)).xy-.5)*1.1+(texture(tB,vec3(P.zx*.093-t*vec2(.0105,-.0072),5.)).yx-.5)*.9;
 vec2 nf=(texture(tB,vec3(P.xz*.31+t*vec2(-.021,.017),5.)).xy-.5); n+=nf*.9*exp(-dist*.035); n*=mix(.020,.085,gust)*(.35+.65*exp(-dist*.016))*smoothstep(0.,.35,dep)*(1.+lip*2.);
 // ---- rings from feet, landings, stones
 float rg=0.,rl=0.; for(int i=0;i<${NR};i++){ highp float a=t-uRip[i].z; float pw=uRip[i].w; if(pw<.01||a<0.||a>7.) continue; highp vec2 e=P.xz-uRip[i].xy; highp float d=length(e); float big=step(2.5,pw), c=mix(1.35,4.6,big), wl=mix(.30,1.15,big), x=float(d-c*a); if(x>wl*3.) continue;
  float env=exp(-abs(x)/(wl*(x>0.?.8:2.6)))*exp(-a*mix(.95,.5,big))/(1.+d*mix(.35,.05,big))*smoothstep(0.,.12,a)*min(pw,2.5); n+=vec2(e/max(d,.05))*sin(x/wl*6.283)*env*.20; rg+=env; rl+=env*pow(max(.5+.5*cos(x/wl*6.283),0.),5.); }
 float pr=vwRing(P); n+=normalize(P.xz-uPulse[0].xz+.01)*pr*.05*sin(dist*5.-t*9.);
 vec3 N=normalize(vec3(n.x,1.,n.y)); float nv=max(dot(N,V),.0); float F=.05+.95*pow(max(1.-nv,0.),3.6);  // a little more mirror than real water: doubled lights are the picture here
 // ---- mirror
 vec3 R=reflect(-V,N); R.y=abs(R.y); float od=vwFogOD(P+R*140.,P); vec3 refl=mix(vec3(.004,.010,.020),vwFogColor(R),1.-exp(-min(od,8.)));
 if(uHasR>.5){ highp vec4 q=uRM*vec4(P,1.); highp vec2 uv=q.xy/q.w; float s=1./(1.+dist*.045); vec2 off=vec2(n.x*.55,n.y*1.0)*(.35+.65*s); float sp=.006+.05*length(n);
  vec3 r0=texture(tR,uv+off).rgb, r1=texture(tR,uv+off*1.35+vec2(0.,sp)).rgb, r2=texture(tR,uv+off*.6-vec2(0.,sp*1.2)).rgb; refl=r0*.5+r1*.25+r2*.25; refl*=1.35/(1.+.22*max(refl.r,max(refl.g,refl.b))); }
 vec3 vv=vwVol(P+R*5.+vec3(0.,1.5,0.)).rgb, vd=vwVolD(P+vec3(0.,2.,0.)); float g=pow(max(dot(R,normalize(vd+vec3(0.,.001,0.))),0.),14.)*length(vd); refl+=vv*g*.9;   // small lamps that are not on the mirror layer
 refl+=uMoonCol*pow(max(dot(normalize(R+vec3(nf.x,0.,nf.y)*.10*exp(-dist*.02)),uMoonPos),0.),700.)*3.5*vwGobo(P);                                               // moon glitter
 // ---- body: clear in the shallows, black teal below
 vec3 amb=vwAmbientV(vec3(0.,1.,0.),vwVol(P+vec3(0.,.8,0.)).rgb,vd)+uMoonCol*.10*vwGobo(P); float tr=exp(-dep*(.75+.55/max(nv,.25))); vec3 body=mix(vec3(.030,.200,.190),vec3(.004,.034,.052),smoothstep(.0,.9,dep))*amb*1.5*(1.-tr);
 body+=vec3(.0,.030,.034)*uWake*(1.-tr)*(.4+m.a);
 // ---- plankton: dust that sparks when touched, a silk veil between the sparks
 vec3 ft=vwFeet(vec3(P.x,h0,P.z)); highp vec2 dq=P.xz+n*1.2; float d1=texture(tB,vec3(dq*.24+t*vec2(.002,.003),4.)).y, d2=texture(tB,vec3(dq.yx*.73-t*vec2(.004,.002),4.)).y; vec4 vl=texture(tB,vec3(dq*.115+t*vec2(.005,-.004),5.));
 float tw=.6+.4*sin(t*2.6+P.x*3.1+P.z*2.3+m.a*30.), veil=vl.w*(.42+.50*vl.w)+.30*vl.z*vl.z, bloomP=smoothstep(.42,.72,texture(tB,vec3(P.xz*.021-t*.0012,4.)).a);
 float sh=smoothstep(.62,.02,dep), lap=pow(max(.5+.5*sin(dep*26.-t*1.15+m.a*22.+vl.w*3.),0.),6.)*smoothstep(.42,.05,dep)*smoothstep(0.,.03,dep);
 float st=ft.x*.80+ft.y*1.0+rg*.55+pr*1.0+vwNear(P)*.18, rest=(.03+uWake*(.20+.45*bloomP))*bloomP*bloomP+.05*sh+uWake*.035+lip*.35;
 float dust=(d1*d1*1.6+d2*d2*1.1*exp(-dist*.03))*tw; vec3 cP=mix(vec3(.03,.42,1.25),vec3(.05,1.05,.95),clamp(st*.42+sh*.6+m.a*.5-.22,0.,1.)); cP=mix(cP,vec3(.50,.22,1.3),smoothstep(.52,.75,m.a)*.6*uWake+.45*smoothstep(.25,.02,abs(st-.22)));
 st=1.6*st/(1.+.55*st); vec3 glow=cP*(dust*(rest*2.8+st*4.2)+veil*veil*(rest*.6+st*.85)+ft.z*.028+rl*(.35+1.2*vl.w*vl.w))+mix(vec3(.10,.85,.80),vec3(.3,1.,.95),uWake)*lap*(.16+.5*uWake+st*1.4)*(.3+vl.w);
 glow+=vec3(.35,.95,1.)*lip*(.06+.22*uWake)*(.15+1.3*vl.w*vl.w*(.4+m.a));                                                                                                // quickening foam at the lip
 glow*=uGlow*exp(-dist*.004); body+=vec3(.10,.9,.85)*vl.z*vl.z*(1.-smoothstep(0.,1.,dep))*.04*(1.+3.*uWake);
 float a=1.-(1.-F)*tr, edge=smoothstep(.0,.07,dep); vec3 col=refl*F+body*(1.-F)+glow; col+=uRiftCol*uRift*.02*F;
 float f=1.-exp(-min(vwFogOD(P,cameraPosition),9.)); vec3 dir=-V; col=col*(1.-f)+(vwFogColor(dir)*f+vwFogGlow(dir,dist,cameraPosition))*a; 
 gl_FragColor=vec4(min(col,vec3(20.))*edge,a*edge); }` });
  const surface = new THREE.Mesh(geo, surf); surface.name = 'fen-water'; surface.renderOrder = -5; surface.frustumCulled = true; surface.matrixAutoUpdate = false; scene.add(surface);

  // ------------------------------------------------------------ falls over the broken edge
  let falls = null; {
    const P = [], A = [], I = [], nx = 150, S = [0, .012, .03, .06, .1, .16, .24, .34, .46, .6, .76, .9, 1], n = S.length, drop = 62;
    for (let i = 0; i <= nx; i++) { const x = -135 + i * 1.8, e = edgeZ(x), wet = clamp((Y - T.height(x, e + 1.5)) / 0.55); for (const s of S) { const y = Y - s * drop; let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const c = (lo + hi) / 2; lerp(-7, -90, c * c * (3 - 2 * c)) > y ? lo = c : hi = c; } P.push(x, y + .02, e - 1.9 + Math.min(0, 1.9 - 16 * lo - 1.1) * smooth(0, .05, s) - 1.4 * s); A.push(s, wet); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; if (A[a * 2 + 1] + A[(a + n) * 2 + 1] > 0) I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
    falls = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, side: THREE.DoubleSide, uniforms: { ...CU, tB: T.U.tB },
      vertexShader: `attribute vec2 aS; varying vec2 vS; varying highp vec3 vP; void main(){ vS=aS; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: /* glsl */`varying vec2 vS; varying highp vec3 vP; ${common} uniform mediump sampler2DArray tB;
void main(){ highp float t=uTime, s=vS.x*62.; highp float fall=sqrt(s*2.+1.);
 highp float x=vP.x+(texture(tB,vec3(vP.x*.02,fall*.05,4.)).a-.5)*2.4*vS.x;
 float chan=texture(tB,vec3(vP.x*.0065+.21,.37,4.)).a, ch2=texture(tB,vec3(vP.x*.031,.61+s*.0009,4.)).a; float body=smoothstep(.40,.60,chan*.62+ch2*.44)*vS.y;
 float a1=texture(tB,vec3(x*.17,fall*.055-t*.16,4.)).a, a2=texture(tB,vec3(x*.62+.3,fall*.085-t*.27,4.)).a, a3=texture(tB,vec3(x*.045,fall*.09-t*.13,4.)).a;
 float strand=smoothstep(.36,.74,a1*.45+a2*.55), veil=smoothstep(.30,.70,a3*.6+a1*.4); float thin=smoothstep(0.,.9,vS.x);
 float al=body*mix(.55+.3*veil,strand*.75+veil*.35,smoothstep(0.,.14,vS.x))*(1.-.75*thin); al*=smoothstep(1.,.72,vS.x); al*=smoothstep(.002,.045,vS.x); al=clamp(al,0.,1.);
 vec3 l=vwAmbient(vP+vec3(0.,1.,-1.),vec3(0.,.4,-.9))+uMoonCol*.13; vec3 c=vec3(.55,.78,.86)*l*(.45+1.1*strand);
 c+=mix(vec3(.03,.30,.52),vec3(.22,.95,.95),strand*strand)*(strand*strand*(.22+.55*uWake)+.05+.05*uWake)*(1.-.7*thin)*uGlow; c+=vec3(.25,.75,.9)*exp(-s*.22)*.12*(.3+veil+strand*smoothstep(1.,6.,s));
 c=vwFogApply(c,vP,cameraPosition); gl_FragColor=vec4(c*al,al); }` })); falls.name = 'fen-falls'; falls.renderOrder = -4; falls.matrixAutoUpdate = false; scene.add(falls);
  }

  // ------------------------------------------------------------ mist: a few wide soft sheets over the water, and spray boiling up along the edge
  let mist = null; if (!low) {
    const D = [[-34, -212, 34, 3.4, 0], [30, -224, 38, 3.2, 0], [-14, -252, 44, 3.0, 0], [56, -250, 34, 4, 0], [-70, -268, 40, 4, 0], [22, -288, 46, 3.4, 0], [-46, -306, 40, 3.6, 0], [66, -308, 36, 4, 0]];
    for (let i = 0; i < 9; i++) { const x = -92 + i * 23; D.push([x, edgeZ(x) - 5, 30, 15 + 5 * noise2(i * 3.1, 2), 1]); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = D.length;
    g.setAttribute('aM', new THREE.InstancedBufferAttribute(new Float32Array(D.flatMap(d => [d[0], d[1], d[2], d[3]])), 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(D.flatMap((d, i) => [d[4], i * .37])), 2));
    mist = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, side: THREE.DoubleSide, uniforms: { ...CU, tB: T.U.tB },
      vertexShader: /* glsl */`attribute vec4 aM; attribute vec2 aK; varying vec2 vQ; varying vec3 vK; varying highp vec3 vP; uniform highp float uTime;
void main(){ highp vec3 c=vec3(aM.x+sin(uTime*.045+aK.y*17.)*7.*(1.-aK.x),mix(${(Y - .25).toFixed(2)},${(Y - 8).toFixed(1)},aK.x),aM.y+cos(uTime*.037+aK.y*23.)*5.*(1.-aK.x)); vec2 d=normalize(cameraPosition.xz-c.xz+1e-3); vec3 r=vec3(d.y,0.,-d.x); vP=c+r*position.x*aM.z+vec3(0.,position.y*aM.w,0.);
 vQ=position.xy; float ds=distance(cameraPosition,c); vK=vec3(aK,smoothstep(9.,22.,ds)*smoothstep(260.,120.,ds)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vK; varying highp vec3 vP; ${common} uniform mediump sampler2DArray tB;
void main(){ highp float t=uTime; vec2 q=vec2(vQ.x+vK.y,vQ.y*mix(.16,.45,vK.x)); float a=texture(tB,vec3(q*vec2(.62,1.)+vec2(t*.006,-t*.008*(1.+2.*vK.x)),4.)).a, b=texture(tB,vec3(q*vec2(1.7,2.4)-vec2(t*.009,t*.014),4.)).a;
 float e=smoothstep(.5,.12,abs(vQ.x))*smoothstep(0.,mix(.10,.35,vK.x),vQ.y)*smoothstep(1.,.25,vQ.y+(.5-a)*.8); float al=e*smoothstep(.36,.78,a*.65+b*.4)*vK.z*mix(.34,.5,vK.x); if(al<.004) discard;
 vec3 v=vwVol(vP).rgb; vec3 c=v*.42+uFogCol*1.1+uFogCol2*.22+uMoonCol*.018+vec3(.02,.13,.15)*(vK.x*.6+uWake*.35); c=vwFogApply(c,vP,cameraPosition); gl_FragColor=vec4(c*al,al); }` }));
    mist.name = 'fen-mist'; mist.frustumCulled = false; mist.renderOrder = 3; scene.add(mist);
  }

  // ------------------------------------------------------------ the cloud sea under the isles: real relief near the player, melting into the sky dome's flat sea far out
  const SK = G.sky?.uniforms || {}, near = u(new THREE.Vector4(0, -500, 1e-4, 0)); let sea = null; {
    const nx = 84, nz = 72, P = [], I = [], sg = (k, a, b) => Math.sign(k) * (Math.abs(k) * a + Math.abs(k) ** 3 * b); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const kx = i / nx * 2 - 1, kz = j / nz; P.push(sg(kx, 170, 560), 0, -235 - 330 * kz - 560 * kz * kz * kz); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, uniforms: { ...CU, tB: T.U.tB, uSeaA: SK.uSeaA || u(new THREE.Color(.022, .009, .052)), uSeaB: SK.uSeaB || u(new THREE.Color(.21, .10, .30)), uHalo: SK.uHalo || u(new THREE.Color(.4, .28, .42)), uBolt: SK.uBolt || u([new THREE.Vector4(), new THREE.Vector4()]), uNearB: near, tH: W.tH, uGrid: W.uGrid },
      vertexShader: /* glsl */`varying highp vec3 vP; varying float vH; uniform highp float uTime; uniform highp sampler2DArray tB;
float wrp(highp vec2 p,float k){ return sin(p.x+1.7*sin(p.y*.83+k))*sin(p.y*1.1+1.4*sin(p.x*.71-k)); }
highp float lift(highp vec2 p){ highp float t=uTime*.02; return wrp(p*.017+t,t*3.)*7.5+wrp(p.yx*.043-t,t*4.)*3.2; }
void main(){ vP=position; highp float l=lift(vP.xz); vH=l; vP.y=${SEA_Y.toFixed(1)}+l*smoothstep(-300.,-385.,vP.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: /* glsl */`varying highp vec3 vP; varying float vH; ${common} uniform mediump sampler2DArray tB; uniform highp sampler2D tH; uniform highp vec4 uGrid; uniform vec3 uSeaA,uSeaB,uHalo; uniform highp vec4 uBolt[2]; uniform highp vec4 uNearB;
float puff(highp vec2 p){ highp float t=uTime; float a=texture(tB,vec3(p*.0047+t*vec2(.0007,.0004),4.),2.5).a, b=1.-texture(tB,vec3(p*.0071+t*vec2(.0008,.0003),5.),3.6).z, c=1.-texture(tB,vec3(p.yx*.0173-t*vec2(.0011,.0008),5.),3.2).z, d=texture(tB,vec3(p*.021-t*vec2(.0023,.0011),4.),2.).a; return a*.40+b*.32+c*.18+d*.10; }
void main(){ highp vec3 P=vP; highp vec3 Vc=P-cameraPosition; float dist=length(Vc); vec3 V=Vc/dist; vec2 wv=vec2(texture(tB,vec3(P.xz*.0061,4.),4.).a,texture(tB,vec3(P.zx*.0067+.4,4.),4.).a)-.5; highp vec2 p=P.xz+wv*(9.+14.*smoothstep(.35,.65,texture(tB,vec3(P.xz*.0017,4.),3.).a));
 float h=puff(p), h2=puff(p+uMoonPos.xz*9.), h3=puff(p+uMoonPos.xz*28.); float lit=clamp(.52+(h-h2)*2.7+(h-h3)*1.8+vH*.016,0.,1.4); float top=smoothstep(.36,.86,h+vH*.012);
 vec3 c=mix(uSeaA*1.3,uSeaB*1.05,(.20+.80*top)*(.26+.74*lit)); float m=max(dot(V,uMoonPos),0.); c+=uHalo*pow(m,5.)*(.3+.7*top)*lit*.35;
 vec3 vio=vec3(.62,.42,1.30); float thin=1.-top*.9;                                                                 // light from inside shows through the thin folds first
 for(int i=0;i<2;i++){ highp vec2 e=P.xz-uBolt[i].xy; c+=vio*uBolt[i].w*exp(-min(dot(e,e)*uBolt[i].z,30.))*(.25+1.4*thin+.5*h); }
 { highp vec2 e=P.xz-uNearB.xy; float g=exp(-min(dot(e,e)*uNearB.z,30.)); c+=mix(vio,vec3(.9,.6,1.2),g)*uNearB.w*g*(.2+2.*thin*thin+.5*h); }
 highp vec2 ge=(P.xz-vec2(0.,-640.))*vec2(1.,.8); float gd=length(ge); float vein=pow(max(1.-abs(texture(tB,vec3(p*.006+uTime*.0012,4.),2.).a*2.-1.),0.),6.);
 c+=uRiftCol*(uRift*uRift*1.5+uRift*.15)*exp(-gd*.0065)*(.18+1.5*thin+1.6*vein*thin)*(.8+.2*sin(gd*.05-uTime*2.3)); c+=vec3(.07,.04,.15)*vein*thin*.35;
 c+=vwVol(P+vec3(0.,8.,0.)).rgb*.5*top;
 float al=smoothstep(860.,480.,dist); highp vec2 gu=(P.xz-uGrid.xy)*uGrid.zw; if(gu.y>0.&&gu.x>0.&&gu.x<1.) al*=smoothstep(0.,9.,P.y-texture(tH,gu).r+(h-.5)*6.); /* breaks softly on the cliffs */ c=vwFogApply(c,P,cameraPosition); gl_FragColor=vec4(min(c,vec3(12.))*al,al); }` }));
    sea.name = 'void-sea'; sea.renderOrder = -6; sea.frustumCulled = false; scene.add(sea);
  }

  // ------------------------------------------------------------ mirror pass
  const cand = new Set(skyObjs.filter(o => o !== G.sky?.far)), wood = new Set(cand), fenOnly = new Set(), noMirror = new Set(); let rt = null, tick = 0; const vc = new THREE.PerspectiveCamera(), R = new THREE.Matrix4(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), plane = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), lastP = new THREE.Vector3(), lastD = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p0 = new THREE.Vector3(0, Y - .04, 0);
  vc.matrixAutoUpdate = false; vc.matrixWorldAutoUpdate = false; vc.layers.set(LAYER);
  // coarse shore for the mirror only: without it the sky would show where the dark hills stand
  { const g = new THREE.BufferGeometry(), P = [], N = [], I = [], C = 6, nx = 50, nz = 40, v = new THREE.Vector3(); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -150 + i * C, z = -160 - j * C, h = T.height(x, z); P.push(x, Math.max(h, -20), z); T.normal(x, z, v); N.push(v.x, v.y, v.z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (Math.max(P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1], P[d * 3 + 1]) > Y + 2.4) I.push(a, b, c, b, d, c); } /* only real banks: the low islets would stand in front of the lens and paint every puddle on them mud brown */ g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    const s = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: CU, vertexShader: 'varying highp vec3 vP; varying vec3 vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying highp vec3 vP; varying vec3 vN; ${common} void main(){ vec3 n=normalize(vN); vec3 a=mix(vec3(.030,.052,.034),vec3(.040,.046,.052),smoothstep(.75,.55,n.y)); gl_FragColor=vec4(vwFogApply(a*(vwAmbient(vP,n)*3.1+uMoonCol*max(dot(n,uMoonDir),0.)*2.*vwGobo(vP)),vP,cameraPosition),1.); }` })); s.layers.set(LAYER); s.name = 'mirror-shore'; s.matrixAutoUpdate = false; fenOnly.add(s); scene.add(s); }
  const gather = () => { // pick what deserves a reflection: big, near the fen, or tagged userData.reflect
    const s = new THREE.Sphere(); scene.updateMatrixWorld(true); scene.traverse(o => {
      if (!(o.isMesh || o.isPoints) || o === surface || o === sea || o === falls || o === mist || T.mesh.children.includes(o) || cand.has(o) || proxies.some(q => q[1] === o || q[0] === o)) return; const tag = o.userData.reflect; if (tag === false) return; if (tag) return cand.add(o);
      const nm = o.name || '', pn = o.parent?.name || ''; for (let a = o; a; a = a.parent) if (/^(hero|nim)$/.test(a.name)) { if (o.isMesh && !o.material.transparent) { cand.add(o); wood.add(o); } return; } if (/^flora:(tree|trunk|shaft|roots)|lantern-flames/.test(nm) && !o.castShadow) return wood.add(o); if (nm.startsWith('flora:')) { if (/^flora:(mush|lotus)/.test(nm) && !o.castShadow) cand.add(o); return; } if (/manta|strider|gate|portal/i.test(nm + pn)) return cand.add(o);
      if (o.isPoints || o.material?.transparent || o.isInstancedMesh || !o.geometry?.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (s.radius > 4 && s.center.z < -165 && s.center.z - s.radius > -420 && s.center.y + s.radius > Y + 3 && s.center.y < 45) cand.add(o);
    }); for (const o of noMirror) { cand.delete(o); wood.delete(o); } };
  // heavy meshes get a stand-in for the mirror: same attributes and material, vertices snapped together on a grid, so custom shader data survives
  const proxies = []; function slim(o, target) {
    const g = o.geometry, ix = g.index?.array, p = g.attributes.position, n = p.count, src = ix || Uint32Array.from({ length: n }, (_, i) => i); if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, dim = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), rep = new Uint32Array(n); let lo = 4, hi = 220, best = null;
    for (let it = 0; it < 7; it++) { const res = (lo + hi) / 2, s = res / dim, m = new Map(), out = []; for (let i = 0; i < n; i++) { const k = ((p.getX(i) - b.min.x) * s | 0) + 512 * (((p.getY(i) - b.min.y) * s | 0) + 512 * ((p.getZ(i) - b.min.z) * s | 0)); let r = m.get(k); if (r === undefined) m.set(k, r = i); rep[i] = r; } for (let i = 0; i < src.length; i += 3) { const A = rep[src[i]], B = rep[src[i + 1]], C = rep[src[i + 2]]; if (A !== B && B !== C && A !== C) out.push(A, B, C); } if (out.length / 3 > target) hi = res; else { lo = res; best = out; } }
    if (!best?.length) return null; const q = g.isInstancedBufferGeometry ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(best), 1)); q.boundingSphere = g.boundingSphere;
    const x = o.isInstancedMesh ? new THREE.InstancedMesh(q, o.material, 1) : o.isSkinnedMesh ? new THREE.SkinnedMesh(q, o.material) : new THREE.Mesh(q, o.material); if (o.isSkinnedMesh) { x.bind(o.skeleton, o.bindMatrix); x.bindMode = o.bindMode; } if (o.isInstancedMesh) { x.instanceMatrix = o.instanceMatrix; if (o.instanceColor) x.instanceColor = o.instanceColor; } x.frustumCulled = o.frustumCulled; x.renderOrder = o.renderOrder; x.receiveShadow = o.receiveShadow; x.matrixAutoUpdate = x.matrixWorldAutoUpdate = false; x.name = 'mirror:' + o.name; x.layers.set(LAYER); x.onBeforeRender = o.onBeforeRender; scene.add(x); proxies.push([x, o]); return x;
  }
  const many = o => o.isInstancedMesh || o.geometry.isInstancedBufferGeometry;
  const slimAll = () => { for (const o of new Set([...cand, ...wood])) { if (!o.isMesh || Array.isArray(o.material)) continue; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3; if (t > (many(o) ? 260 : 2400)) try { const x = slim(o, o.isSkinnedMesh ? 3000 : many(o) ? 230 : 1700); if (x) { for (const l of [cand, wood]) if (l.delete(o)) l.add(x); o.layers.disable(LAYER); } } catch (e) { console.warn('[water] proxy', o.name, e); } } };
  const rw = { low: 0, med: 640, high: 896 }[G.quality.name] ?? 640;
  const all = () => new Set([...cand, ...wood, ...fenOnly]); let every = null, mode = null;
  function capture(cam, py, list) {
    const r = G.renderer; if (!rt) { rt = new THREE.WebGLRenderTarget(rw, Math.round(rw * G.size.h / G.size.w / 2) * 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); W.tR.value = rt.texture; W.uHasR.value = 1; }
    R.set(1, 0, 0, 0, 0, -1, 0, 2 * py, 0, 0, 1, 0, 0, 0, 0, 1); p0.y = py - .04; every ||= all();
    vc.projectionMatrix.copy(cam.projectionMatrix); vc.near = cam.near; vc.far = cam.far; vc.matrixWorld.multiplyMatrices(R, cam.matrixWorld).multiply(flip); vc.matrixWorldInverse.copy(vc.matrixWorld).invert(); W.uRM.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(up, p0).applyMatrix4(vc.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); // oblique near plane: nothing below the water may leak in
    const e = vc.projectionMatrix.elements; qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    for (const [x, o] of proxies) { x.visible = o.visible && list.has(x) && !!(o.layers.mask & 1); for (let a = o.parent; a && x.visible; a = a.parent) x.visible = a.visible; x.count = o.count; if (o.geometry.isInstancedBufferGeometry) x.geometry.instanceCount = o.geometry.instanceCount; x.matrixWorld.copy(o.matrixWorld); if (o.isSkinnedMesh) x.bindMatrixInverse.copy(o.bindMatrixInverse); }
    for (const o of every) { if (o.layers.mask === 1 << LAYER) { if (fenOnly.has(o)) o.visible = list === cand; } else if (list.has(o) && (o.layers.mask & 1 || o.isLight)) o.layers.enable(LAYER); else o.layers.disable(LAYER); }
    const dy = 2 * (cam.position.y - py), fz = U.uFog.value.z, mz = U.uMist.value.z, sm = r.shadowMap.autoUpdate, sn = r.shadowMap.needsUpdate, tgt = r.getRenderTarget(); U.uFog.value.z -= dy; U.uMist.value.z -= dy; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; // the mirrored eye sits under water: shift the fog layers with it
    const ri = r.info.render, c0 = ri.calls, t0 = ri.triangles; r.setRenderTarget(rt); r.render(scene, vc); mst.calls = ri.calls - c0; mst.tris = ri.triangles - t0; r.setRenderTarget(tgt); r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = sn; U.uFog.value.z = fz; U.uMist.value.z = mz;
  }
  const mst = { calls: 0, tris: 0 }; let woodY = 0; 
  const inView = new THREE.Box3(new THREE.Vector3(-120, Y - .1, -372), new THREE.Vector3(120, Y + .1, -178));
  let away = false; // chapter one sleeps
  function mirror() {
    if (away) return;
    const cam = G.camera, c = cam.position; tick++; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); fr.setFromProjectionMatrix(pm);
    const show = c.z < -138 || c.y > 24, seen = show && c.y > Y + .05 && fr.intersectsBox(inView); surface.visible = seen || (show && c.y <= Y + .05); if (mist) mist.visible = show && c.y < 60; falls.visible = c.z < -330 || c.y > 14; sea.visible = c.z < -322 || c.y > 12;
    let py = Y, list = cand; const pl = G.player?.pos; T.U.uMir.value.y = 0;
    if (rw && c.z > -128 && c.y < 12 && pl && !low) { const gy = T.height(pl.x, pl.z); woodY += (gy - woodY) * (Math.abs(gy - woodY) > 2 ? 1 : .06); py = woodY; list = wood; }
    else if (!rw || !seen || c.z < -470 || c.y > Y + 48) return; if (list !== mode) { mode = list; tick = 1; lastP.set(1e6, 0, 0); } if (c.y < py + .05) { T.U.uMir.value.y = 0; return; } cam.getWorldDirection(dir); const cut = lastP.distanceToSquared(c) > 4 || lastD.dot(dir) < .985; if (!cut && (G.frame & 1)) { /* odd frames belong to the shadow map (sky.js) */ T.U.uMir.value.set(py, 1); return; } lastP.copy(c); lastD.copy(dir); capture(cam, py, list); T.U.tR.value = rt.texture; T.U.uMir.value.set(py, 1);
  }
  const hook = () => { const S = G.sky; if (S?.preRender && !S._water) { const pr = S.preRender; S._water = true; S.preRender = () => { pr(); try { mirror(); } catch (e) { S.preRender = pr; W.uHasR.value = 0; console.warn('[water] mirror off', e); } }; } };
  G.ev.once('ready', () => { gather(); slimAll(); hook(); });

  // ------------------------------------------------------------ life
  let head = 0, lx = 1e9, lz = 1e9, nb = { t: 3, a: 9 }; const ripple = (x, z, p = 1) => { rip[head].set(x, z, U.uTime.value, p); head = (head + 1) % NR; };
  const wading = p => p && p.y < Y + .12 && p.z < -168 && p.y > Y - 4;
  G.ev.on('land', e => { const p = G.player?.pos; if (wading(p)) ripple(p.x, p.z, clamp((e?.speed || 6) / 4, 1, 2.4)); }); G.ev.on('pulse', p => { p ||= G.player?.pos; if (p && p.z < -165 && p.z > -385 && p.y < Y + 9) ripple(p.x, p.z, 3); });
  G.ev.on('stone', e => { const s = G.structures?.stones?.[e?.i]?.pos || G.layout.STONES[e?.i || 0]; for (let k = 0; k < 3; k++) { ripple(s.x, s.z, 4.5); rip[(head + NR - 1) % NR].z += k * .7; } });
  T.U.uRM.value = W.uRM.value;
  G.water = { y: Y, ripple, reflect(o, on = true) { on ? (cand.add(o), noMirror.delete(o)) : (cand.delete(o), wood.delete(o), noMirror.add(o), o.layers.disable(LAYER)); every = null; }, regather() { gather(); slimAll(); every = null; }, mirror: { get tex() { return rt?.texture; }, matrix: W.uRM.value, layer: LAYER, list: cand, stats: mst }, uniforms: W, surface, sea, falls, mist };
  return {
    sleep() { away = true; rt?.dispose(); }, wake() { away = false; tick = 0; lastP.set(1e6, 0, 0); },
    update(dt) {
      const p = G.player?.pos; if (wading(p)) { const d = Math.hypot(p.x - lx, p.z - lz); if (d > .95) { lx = p.x; lz = p.z; if (d < 5) ripple(p.x, p.z, .9); } }
      nb.t -= dt; nb.a += dt; if (nb.t < 0) { nb.t = 3.5 + 5 * Math.abs(noise2(G.time * 1.7, 3)); nb.a = 0; const c = G.camera.position, a = noise2(G.time * 2.3, 9) * 3; near.value.set(c.x + Math.sin(a) * 95, c.z - 70 - Math.cos(a) * 70, 1 / (2 * 26 * 26), 0); }
      const a = nb.a; near.value.w = a < 1.4 ? (1.1 + U.uRift.value) * (Math.exp(-(((a - .07) * 18) ** 2)) * .8 + Math.exp(-(((a - .3) * 11) ** 2)) + (a > .3 ? .3 * Math.exp(-(a - .3) * 4) : 0)) : 0;
    },
    endFrame() { if (!G.sky?._water) { surface.visible = true; sea.visible = G.camera.position.z < -322; } },
  };
}
