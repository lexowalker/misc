// Vertical light: the updrafts of the Shattered Isles (one instanced draw) and the great column that lifts the player out of the fen (one draw).
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, PULSE_GLSL, base, fxMaterial, fxMesh, damp, sat, sstep } from './common.js';
import { GLYPH } from './pulse.js';
export const COLUMNS = { updraft: 1, beam: 1, beamHeight: 130, igniteSecs: 2.4 };
export function createColumns(G, bursts) {
  const L = G.layout, UD = L.UPDRAFTS || [];
  // ---- updrafts: ribbons (kind 0), broad veils (kind 1), leaves (kind 2)
  let mesh = null; {
    const P = [], A = [], X = []; let n = 0; const RB = 14, SEG = 26, LEAF = 46, R = Math.random;
    for (let r = 0; r < RB; r++) { const kind = r < 12 ? 0 : 1, a = [r / RB * 6.283 * 1.618, R(), R(), kind]; for (let s = 0; s <= SEG; s++) for (const v of [-1, 1]) { P.push(s / SEG, v, 0); A.push(...a); } for (let s = 0; s < SEG; s++) { const k = n + s * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } n += (SEG + 1) * 2; }
    for (let l = 0; l < LEAF; l++) { const a = [R() * 6.283, R(), R(), 2]; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(u, v, 0); A.push(...a); } X.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(X);
    const c = new Float32Array(UD.length * 4), y = new Float32Array(UD.length); UD.forEach((u, i) => { c.set([u.x, u.y0, u.z, u.r], i * 4); y[i] = u.y1 - u.y0; }); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 4)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(y, 1)); g.instanceCount = UD.length;
    mesh = fxMesh(g, fxMaterial({
      uniforms: base({ uGain: { value: 1 } }),
      vert: /* glsl */`attribute vec4 aR,aC; attribute float aH; uniform float uTime,uPx,uGain; varying vec2 vU; varying vec4 vC; varying float vK; ${FOG_GLSL} ${PULSE_GLSL}
        vec3 path(float y,float a0,float rr){ float a=a0+y*.30+uTime*.55; float r=aC.w*rr*(1.+.16*sin(y*.31+a0*3.+uTime*.6)); return vec3(aC.x+cos(a)*r,aC.y+y,aC.z+sin(a)*r); }
        void main(){ float kind=aR.w,id=fract(aC.x*.31+aC.z*.17),t=uTime+id*30.; float H=aH; vec3 p; float a=1.; vK=kind; vU=position.xy;
          if(kind<1.5){ float len=mix(6.,12.,aR.y)*(kind>.5?1.3:1.); float span=H+len; float hd=mod(t*mix(5.,8.5,aR.z)+aR.y*span*3.7+aR.x*9.,span); float y=hd-len+position.x*len; float rr=kind>.5?.62:mix(.45,.98,aR.z);
            p=path(y,aR.x,rr); vec3 q=path(y+.25,aR.x,rr); vec3 T=normalize(q-p); vec3 V=cameraPosition-p; float z=length(V); vec3 S=normalize(cross(T,V)); float prof=sin(3.14159*pow(position.x,.75)); float w=(kind>.5?.95:mix(.07,.17,aR.y))*prof; float mw=.85*z/uPx*prof; float w2=max(w,mw); a=mix(1.,w/max(w2,1e-4),.35); p+=S*position.y*w2;
            float e=y/H; a*=smoothstep(0.,.16,e)*smoothstep(1.,.80,e)*prof; a*=smoothstep(2.,9.,z)*(kind>.5?.11:.8); vC.rgb=mix(vec3(3.4,1.75,.52),vec3(2.9,.95,.85),aR.z); if(aR.y>.84) vC.rgb=vec3(.9,1.5,1.5); }
          else { float y=mod(t*mix(1.8,4.2,aR.y)+aR.z*H*5.,H); float rr=mix(.2,1.05,aR.z); p=path(y,aR.x+t*.25,rr); vec4 mv=viewMatrix*vec4(p,1.); float z=-mv.z; float s=max(mix(.09,.20,aR.y),1.3*z/uPx); float ro=aR.x*4.+t*(aR.z-.5)*5.; vec2 c=position.xy; c.x*=.2+.8*abs(cos(t*(1.5+2.*aR.y)+aR.x)); c=vec2(c.x*cos(ro)-c.y*sin(ro),c.x*sin(ro)+c.y*cos(ro))*s; vec3 rx=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),ry=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); p+=rx*c.x+ry*c.y; float e=y/H; a=smoothstep(0.,.1,e)*smoothstep(1.,.85,e)*smoothstep(.6,2.,z); vC.rgb=mix(vec3(4.6,2.3,.55),vec3(3.6,1.1,1.2),step(.6,aR.z)); }
          a*=vxT(p,cameraPosition)*(1.+1.4*vxRing(p)); vC=vec4(vC.rgb*a*uGain,position.x); gl_Position=kind>1.5&&a<.002?vec4(0.,0.,-2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
      frag: /* glsl */`varying vec2 vU; varying vec4 vC; varying float vK; uniform float uTime; ${NOISE_GLSL}
        void main(){ float m; float v=abs(vU.y); if(vK<.5){ float n=vn(vec2(vU.x*9.-uTime*.8,vU.y*1.3+vC.a)); m=(1.-v)*(1.-v)*(.35+.8*n)+pow(max(1.-v,0.),6.)*.9; } else if(vK<1.5){ m=(1.-v*v)*pow(vn(vec2(vU.y*3.,vU.x*5.-uTime*.4)),1.6)*1.5; } else { float x=abs(vU.x),y=vU.y; float w=.5*pow(max(1.-y*y,0.),.8); m=smoothstep(w,w*.4,x)*.5+smoothstep(.09,0.,x)*(1.-abs(y))*1.2; if(w<.01) m=0.; }
          gl_FragColor=vec4(vC.rgb*max(m,0.),0.); }`
    }), 22); G.scene.add(mesh); mesh.visible = false;
  }
  // ---- the lift: shaft (0), ground flare (1), spiral ribbons (2), script (3)
  const LF = L.LIFT, U = base({ uL: { value: new THREE.Vector4() }, uOn: { value: 0 }, uFront: { value: 0 }, uIn: { value: 0 }, uGain: { value: 1 } }); let beam = null; {
    const P = [], A = [], X = []; let n = 0; const quadStrip = (cols, rows, kind, f) => { for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) { P.push(...f(i / cols, j / rows)); A.push(kind, i / cols, j / rows, 0); } for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = n + i * (rows + 1) + j; X.push(k, k + rows + 1, k + 1, k + 1, k + rows + 1, k + rows + 2); } n += (cols + 1) * (rows + 1); };
    quadStrip(40, 10, 0, (u, v) => [Math.cos(u * 6.28318), v, Math.sin(u * 6.28318)]); quadStrip(40, 3, 1, (u, v) => [Math.cos(u * 6.28318) * v, 0, Math.sin(u * 6.28318) * v]);
    for (let r = 0; r < 5; r++) { const s = n, wr = Math.random(); for (let i = 0; i <= 110; i++) for (const v of [-1, 1]) { P.push(i / 110, v, r); A.push(2, r / 5, wr, 0); n++; } for (let i = 0; i < 110; i++) { const k = s + i * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    for (let i = 0; i < 132; i++) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(a, b, i); A.push(3, i / 132, (i * .618) % 1, i % 3); } X.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(X);
    beam = fxMesh(g, fxMaterial({
      uniforms: U,
      vert: /* glsl */`attribute vec4 aK; uniform vec4 uL; uniform float uOn,uFront,uTime,uPx; varying vec4 vK; varying vec3 vP; varying float vT; varying vec2 vQ; ${FOG_GLSL} const float HT=${COLUMNS.beamHeight.toFixed(1)};
        vec3 hel(float y,float a0,float rr,float w){ float a=a0+y*.21-uTime*w; return vec3(uL.x+cos(a)*rr,uL.y+y,uL.z+sin(a)*rr); }
        void main(){ vK=aK; vQ=position.xy; vec3 p; vT=1.; float k=aK.x;
          if(k<.5){ float y=position.y*position.y*HT; float R=uL.w*(.80+.35*exp(-y*.35)+.0035*y); p=vec3(uL.x+position.x*R,uL.y+y,uL.z+position.z*R); }
          else if(k<1.5){ float R=uL.w*2.6; p=vec3(uL.x+position.x*R,uL.y+.14,uL.z+position.z*R); }
          else if(k<2.5){ float y=pow(position.x,1.3)*62.; float rr=uL.w*(.86+.10*sin(y*.2+aK.y*20.+uTime)); float a0=aK.y*6.283; p=hel(y,a0,rr,1.25); vec3 q=hel(y+.2,a0,rr,1.25); vec3 V=cameraPosition-p; float z=length(V); p+=normalize(cross(q-p,V))*position.y*max(.10+.10*aK.z,1.1*z/uPx); vT=smoothstep(0.,.04,position.x)*smoothstep(1.,.5,position.x)*smoothstep(1.8,8.,z); }
          else { float y=mod(aK.y*46.+uTime*1.55,46.); float a0=aK.w*2.0944; float rr=uL.w*(.70+.05*sin(aK.z*30.+uTime)); p=hel(y,a0,rr,-.32); vec3 c=vec3(uL.x,p.y,uL.z); vec3 N=normalize(p-c),T=vec3(-N.z,0.,N.x); float s=.46*(.75+.5*aK.z); vec3 V=cameraPosition-p; float z=length(V); s=max(s,3.*z/uPx); if(dot(V,N)<0.) T=-T; p+=(T*-position.x+vec3(0.,1.,0.)*position.y)*s; vT=smoothstep(0.,3.,y)*smoothstep(46.,30.,y)*smoothstep(2.,6.,z)*(.35+.65*smoothstep(-.6,.8,dot(normalize(V),N))); }
          vP=p; vT*=sqrt(vxT(p,cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      frag: /* glsl */`varying vec4 vK; varying vec3 vP; varying float vT; varying vec2 vQ; uniform vec4 uL; uniform float uOn,uFront,uTime,uIn,uGain; ${NOISE_GLSL} ${GLYPH} const float HT=${COLUMNS.beamHeight.toFixed(1)};
        void main(){ float k=vK.x,y=vP.y-uL.y; vec3 teal=vec3(.10,1.25,1.12),gold=vec3(2.6,1.35,.34),c=vec3(0.); float rise=smoothstep(uFront,uFront-7.,y); float lip=smoothstep(uFront-5.,uFront-.5,y)*smoothstep(uFront+.5,uFront-.5,y);
          if(k<.5){ if(!gl_FrontFacing) discard; /* far wall only: never veils the hero */ vec2 n=normalize(vP.xz-uL.xz),v=normalize(vP.xz-cameraPosition.xz); float ch=clamp(abs(dot(n,v)),0.,1.); float a=vK.y*6.28318; vec2 cc=n; float s1=vn(vec2(cc.x*5.+cc.y*3.+uTime*.12,y*.045-uTime*.9)+cc*3.), s2=vn(vec2(vK.y*64.,y*.03-uTime*1.4)); float st=pow(s2,3.)*1.5+s1*.45; 
            float core=pow(ch,9.); float body=pow(ch,1.6); float foot=exp(-y*.16); float hi=pow(max(1.-y/HT,0.),1.35); c=(teal*body*(.02+.27*st)+mix(teal,gold,.30)*core*(.03+.26*s1*s1+.20*st)+gold*body*foot*(.01+.16*st))*hi; c*=mix(1.,.30,uIn); c+=(teal+gold)*lip*body*1.6; }
          else if(k<1.5){ float r=vK.z*2.6; float a=vK.y*6.28318; vec2 q=vec2(cos(a),sin(a)); float ray=pow(vn(q*9.+uTime*.25),3.)*1.9; float ring=exp(-abs(r-1.02)*26.)*2.2+exp(-abs(r-1.42-.02*sin(uTime))*40.)*.8; float cells=44.; float u=vK.y*cells+uTime*.35; float gy=(r-1.10)/.26; float gl=gy>0.&&gy<1.?vxGlyph(vec2(fract(u),gy),mod(floor(u),cells),.15):0.; c=teal*(exp(-r*1.5)*.55+ray*smoothstep(2.6,.6,r)*.5)*.7+gold*(ring*.8+gl*1.1)+mix(teal,gold,.5)*ray*exp(-r)*.7; c*=smoothstep(2.6,1.9,r)*mix(1.,.35,uIn); }
          else if(k<2.5){ float v=1.-abs(vQ.y); float n=vn(vec2(vQ.x*26.-uTime*2.2,vK.y*31.)); c=mix(gold,teal*1.6,step(.5,fract(vK.y*2.5+.2)))*(v*v*.6+pow(v,5.)*1.5)*(.12+1.5*n*n); }
          else { vec2 uv=vQ*.5+.5; float g=vxGlyph(uv,floor(vK.y*132.+.5),.17); float r=length(vQ); float fl=.55+.45*sin(uTime*2.+vK.z*40.); c=mix(gold*1.5,vec3(1.6,3.4,3.1),step(.62,vK.z))*(g*2.4*fl+.10*pow(max(1.-r,0.),2.)); }
          gl_FragColor=vec4(max(c,0.)*vT*rise*uOn*uGain,0.); }`
    }), 21); G.scene.add(beam); beam.visible = false;
  }
  let force = null, on = 0, front = 0, acc = 0; const foot = { x: 0, y: 0, z: 0 };
  return {
    mesh, beamMesh: beam, get beamOn() { return on > .01; }, beam(v) { force = v == null ? null : !!v; },
    update(dt, t) {
      const c = G.camera.position; mesh.visible = c.z < -330 && c.z > -540; mesh.material.uniforms.uGain.value = COLUMNS.updraft;
      const want = force ?? !!G.structures?.lift?.active; if (!want && on < .004) { on = 0; front = 0; beam.visible = false; return; }
      if (want && on === 0) { const y = Math.max(L.WATER_Y, G.phys?.groundAt(LF.x, LF.z, 2).y ?? L.WATER_Y); U.uL.value.set(LF.x, y, LF.z, LF.r); foot.x = LF.x; foot.y = y; foot.z = LF.z; front = .01; bursts.burst('reveal', foot, { scale: .9 }); }
      on = damp(on, want ? 1 : 0, want ? 3 : 2, dt); front = Math.min(COLUMNS.beamHeight + 12, front + dt * (COLUMNS.beamHeight / COLUMNS.igniteSecs) * (.15 + sat(front / 40))); beam.visible = true;
      U.uOn.value = on; U.uFront.value = front; U.uGain.value = COLUMNS.beam; const d = Math.hypot(c.x - LF.x, c.z - LF.z); U.uIn.value = c.y < U.uL.value.y + 40 ? sstep(LF.r * 1.5, LF.r * .7, d) : 0;
    },
  };
}
