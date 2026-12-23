// Ribbons and streams: wing tip trails while gliding, the spill of light and stone out of the gate, the whirl around Orun.
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh, damp } from './common.js';
export const TRAILS = { life: .8, step: .030, streaks: 400, debris: 64, spill: 1, orun: 1 };
export function createTrails(G, bursts, wings) {
  const L = G.layout;
  // ---- wing tips: two histories in one uniform array, xyz + age
  const H = 30, hist = Array.from({ length: H * 2 }, () => new THREE.Vector4(0, 0, 0, 9)); const uFar = { value: 0 }; let trail; { // uFar: beyond the gate he is seen from further back, the threads end before they reach the lens
    const P = [], X = []; for (let s = 0; s < 2; s++) for (let i = 0; i < H; i++) for (const v of [-1, 1]) P.push(i, v, s); for (let s = 0; s < 2; s++) for (let i = 0; i < H - 1; i++) { const k = (s * H + i) * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(X);
    trail = fxMesh(g, fxMaterial({
      uniforms: base({ uH: { value: hist }, uFar }),
      vert: /* glsl */`uniform vec4 uH[${H * 2}]; uniform float uPx,uFar; varying vec3 vC; ${FOG_GLSL} void main(){ int i=int(position.x+.5),o=int(position.z+.5)*${H}; vec4 a=uH[o+i],b=uH[o+max(i-1,0)],c=uH[o+min(i+1,${H - 1})]; vec3 T=b.xyz-c.xyz; vec3 V=cameraPosition-a.xyz; float z=length(V); vec3 S=cross(T,V); float l=length(S); S=l>1e-5?S/l:vec3(0.); float k=clamp(a.w/${TRAILS.life.toFixed(2)},0.,1.); float w=mix(.012,.040,k)*smoothstep(1.,.5,k); w=max(w,.7*z/uPx*(1.-k)); float al=(1.-k)*(1.-k)*smoothstep(0.,.10,k)*step(c.w,8.)*smoothstep(1.6+2.4*uFar,5.+4.*uFar,z)*(1.-.45*uFar); vC=vec3(al*vxT(a.xyz,cameraPosition),position.y,k); gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+S*position.y*w,1.); }`,
      frag: /* glsl */`varying vec3 vC; uniform float uTime; ${NOISE_GLSL} void main(){ float v=1.-abs(vC.y); float n=vn(vec2(vC.z*22.-uTime*3.,vC.y*1.5+uTime)); gl_FragColor=vec4(mix(vec3(3.2,1.6,.42),vec3(1.2,.12,.04),smoothstep(0.,.7,vC.z))*vC.x*(v*.5+v*v*v*.8)*mix(1.,.15+1.5*n*n,smoothstep(.1,.5,vC.z)),0.); }`
    }), 23); trail.visible = false; G.scene.add(trail);
  }
  let acc = 0, run = 0; const tip = new THREE.Vector3();
  // ---- gate spill: soft shafts (0), streaks (1), tumbling stone (2)
  const uS = { value: 0 }, uFrom = { value: new THREE.Vector3(L.GATE.x, L.GATE.y + 46, L.GATE.z) }, uTo = { value: new THREE.Vector3(L.SANCTUM.x, L.SANCTUM.y + 7, L.SANCTUM.z + 60) }; let spill; {
    const N = 12 + TRAILS.streaks + TRAILS.debris, a = new Float32Array(N * 4), b = new Float32Array(N); for (let i = 0; i < N; i++) { for (let k = 0; k < 4; k++) a[i * 4 + k] = Math.random(); b[i] = i < 12 ? 0 : i < 12 + TRAILS.streaks ? 1 : 2; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, .33, 0, 1, .33, 0, -1, .66, 0, 1, .66, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(b, 1)); g.instanceCount = N;
    spill = fxMesh(g, fxMaterial({
      uniforms: base({ uS, uFrom, uTo }),
      vert: /* glsl */`attribute vec4 aS; attribute float aK; uniform float uTime,uPx,uS; uniform vec3 uFrom,uTo; varying vec2 vQ; varying vec4 vC; varying vec4 vS; ${FOG_GLSL}
        vec3 path(float k){ float a=aS.x*6.283+k*(1.4+1.6*aS.y); float r=mix(15.+20.*sqrt(aS.z),mix(7.,42.,aS.w),smoothstep(0.,.75,k)); r*=1.-.25*sin(3.14159*clamp(k*1.35,0.,1.)); vec3 c=mix(uFrom,uTo,k); c.y+=sin(k*3.14159)*9.; float up=k<.5?1.5:mix(1.5,.62,(k-.5)*2.); return c+vec3(cos(a)*r,sin(a)*r*up+(1.-up)*8.,0.); }
        void main(){ float kind=aK; vQ=vec2(position.x,position.y); vS=aS; if(aS.y*.98>uS*1.02&&kind>.5){ gl_Position=vec4(0.,0.,-2.,1.); return; }
          float sp=kind<.5?.03:kind<1.5?mix(.13,.34,aS.w):mix(.035,.08,aS.w); float k=fract(uTime*sp+aS.z*7.); vec3 p,W; float a=smoothstep(kind<.5?.10:.05,kind<.5?.34:.22,k)*smoothstep(1.,.88,k);
          if(kind<1.5){ float len=kind<.5?.42:.008+.020*aS.y; p=path(k-len*(1.-position.y)*smoothstep(0.,.1,k)); vec3 q=path(k-len*(1.-position.y)*smoothstep(0.,.1,k)+.004); vec3 V=cameraPosition-p; float z=length(V); vec3 S=normalize(cross(q-p,V)); float w=kind<.5?1.6+2.*aS.w:mix(.025,.075,aS.x*aS.x); float w2=max(w,.75*z/uPx); a*=sqrt(w/w2)*smoothstep(kind<.5?8.:1.2,kind<.5?40.:6.,z); W=p+S*position.x*w2; vC.rgb=aS.x<.5?vec3(3.2,2.4,6.):aS.x<.8?vec3(5.4,4.6,4.8):vec3(5.4,2.8,.8); if(kind<.5) vC.rgb=vec3(.050,.028,.125); }
          else { p=path(k); vec4 mv=viewMatrix*vec4(p,1.); float s=mix(.18,1.15,aS.x*aS.x); float ro=uTime*(aS.y-.5)*1.6+aS.x*20.; vec2 c=vec2(position.x,position.y*2.-1.); c=vec2(c.x*cos(ro)-c.y*sin(ro),c.x*sin(ro)+c.y*cos(ro))*s; mv.xy+=c; a*=smoothstep(1.5,5.,-mv.z); vC=vec4(1.,1.,1.,a*uS); vS.xy=aS.xy; gl_Position=projectionMatrix*mv; vS.w=2.+ro; vS.z=vxT(p,cameraPosition); return; }
          vC=vec4(vC.rgb*a*uS*sqrt(vxT(p,cameraPosition)),0.); vS.w=kind; gl_Position=projectionMatrix*viewMatrix*vec4(W,1.); }`,
      frag: /* glsl */`varying vec2 vQ; varying vec4 vC; varying vec4 vS; uniform vec3 uFogCol,uRiftCol; ${NOISE_GLSL}
        void main(){ if(vC.a<=0.){ float v=1.-abs(vQ.x); float t=vQ.y; float m=vS.w<.5?v*v*sin(3.14159*t):(v*.35+pow(v,4.)*.9)*t*t; gl_FragColor=vec4(vC.rgb*m,0.); return; }
          vec2 q=vec2(vQ.x,vQ.y*2.-1.); float r=length(q),a=atan(q.y,q.x); float ca=(a/6.28318+.5)*7.; float i=floor(ca),f=fract(ca); float r0=.55+.42*h11(i+vS.x*91.),r1=.55+.42*h11(mod(i+1.,7.)+vS.x*91.); float R=mix(r0,r1,f); if(r>R) discard; float ro=vS.w-2.; vec2 w=vec2(q.x*cos(ro)-q.y*sin(ro),q.x*sin(ro)+q.y*cos(ro)); float fac=.4+.6*h11(i+vS.y*37.); float rim=smoothstep(R-.16,R,r); vec3 c=vec3(.020,.016,.034)*(.5+fac)+vec3(1.5,1.,2.8)*rim*max(.08,.35+.65*w.y)*fac*.6; float al=vC.a; c=mix(uFogCol+uRiftCol*.05,c,vS.z); gl_FragColor=vec4(c*al,al); }`
    }), 19); spill.material.uniforms.uFogCol = G.U.uFogCol; spill.material.uniforms.uRiftCol = G.U.uRiftCol; spill.visible = false; G.scene.add(spill);
  }
  // ---- Orun's whirl
  const uO = { value: 0 }, uSpin = { value: 0 }; let whirl; {
    const RB = 18, SEG = 44, P = [], A = [], X = []; let n = 0; for (let r = 0; r < RB; r++) { const a = [r / RB, Math.random(), Math.random()]; for (let i = 0; i <= SEG; i++) for (const v of [-1, 1]) { P.push(i / SEG, v, 0); A.push(...a); } for (let i = 0; i < SEG; i++) { const k = n + i * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } n += (SEG + 1) * 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(X);
    whirl = fxMesh(g, fxMaterial({
      uniforms: base({ uO, uSpin, uC: { value: new THREE.Vector3(L.ORUN_SPOT.x, L.SANCTUM.y, L.ORUN_SPOT.z) } }),
      vert: /* glsl */`attribute vec3 aR; uniform float uO,uSpin,uTime,uPx; uniform vec3 uC; varying vec4 vC; varying vec2 vQ; ${FOG_GLSL}
        vec3 path(float u){ float lay=floor(aR.x*3.); float a=aR.x*6.283*5.-uSpin*(1.-.16*lay)+u*(2.6+1.8*aR.y); float r=mix(.95,3.9,pow(u,1.25))*(.72+.24*lay+.12*sin(uTime*.9+aR.y*9.)); float y=mix(1.35+.42*lay,.10+lay*1.05+.5*aR.z,pow(u,.8))+.22*sin(u*5.+uTime*1.3+aR.z*20.); return uC+vec3(cos(a)*r,y,sin(a)*r); }
        void main(){ float u=position.x; vec3 p=path(u),q=path(u+.01); vec3 V=cameraPosition-p; float z=length(V); float w=mix(.016,.11,aR.y*aR.y)*sin(3.14159*pow(u,.6)); float w2=max(w,.8*z/uPx*step(.001,w)); p+=normalize(cross(q-p,V))*position.y*w2; float a=uO*smoothstep(0.,.12,u)*pow(max(1.-u,0.),1.2)*sqrt(w/max(w2,1e-4))*smoothstep(.5,2.5,z)*vxT(p,cameraPosition); vC=vec4((aR.z<.55?vec3(5.6,3.,.9):vec3(2.5,2.7,3.4))*a,aR.x); vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      frag: /* glsl */`varying vec4 vC; varying vec2 vQ; uniform float uTime; ${NOISE_GLSL} void main(){ float v=1.-abs(vQ.y); float n=vn(vec2(vQ.x*14.+uTime*1.5,vC.a*50.+vQ.y*1.2)); gl_FragColor=vec4(vC.rgb*(v*v*(.15+.9*n)+pow(v,6.)*.7),0.); }`
    }), 18); whirl.visible = false; G.scene.add(whirl);
  }
  let spillT = 0, orunOn = false;
  return {
    trail, spill, whirl, riftSpill(k) { spillT = Math.max(0, Math.min(1, +k || 0)); }, orunTrails(on) { orunOn = !!on; },
    lateUpdate(dt) {
      const p = G.player, gl = !!p?.gliding && (wings?.open ?? 0) > .4 && !G.ride?.kind; uFar.value = p && p.pos.z < -950 ? 1 : 0; // age everything, then lay down new points from the live wing tips
      if (gl) { if (run <= 0) for (const h of hist) h.w = 9; run = TRAILS.life; } else run -= dt; trail.visible = run > 0;
      if (trail.visible) { for (const h of hist) if (h.w < 8) h.w += dt; acc += dt; const push = acc >= TRAILS.step; if (push) acc = 0; for (let s = 0; s < 2; s++) { const o = s * H; if (gl) { wings.tip(s ? 1 : -1, .62, tip); if (push || hist[o].w > 8) for (let i = H - 1; i > 0; i--) hist[o + i].copy(hist[o + i - 1]); hist[o].set(tip.x, tip.y, tip.z, 0); } } }
      uS.value = damp(uS.value, spillT * TRAILS.spill, 1.6, dt); spill.visible = uS.value > .01; const pc = G.structures?.gate?.portalCenter; if (spill.visible && pc) uFrom.value.copy(pc);
      const o = G.creatures?.orun, sp = o?.spin ?? 1; uO.value = damp(uO.value, orunOn ? TRAILS.orun * (.15 + .85 * sp) : 0, 1.8, dt); uSpin.value += dt * 3.4 * (.12 + .88 * sp); whirl.visible = uO.value > .01;
    },
  };
}
