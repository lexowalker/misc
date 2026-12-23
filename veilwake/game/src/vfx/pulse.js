// The Attune pulse. Three slots, shared with every lit material through U.uPulse / U.uPulseAmp.
// 1) a strip that hugs the ground at the wavefront with a low light curtain on its lip, 2) a thin fresnel shell, 3) motes (bursts.attune).
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh, sstep, ease } from './common.js';
export const PULSE = { radius: 26, grow: 1.3, life: 2.5, shell: 7.5, shellLife: .8, gain: 1 };
const GRID = 40, SLOTS = 3;
const GLYPH = /* glsl */`
// a flowing invented script: every cell is a hashed set of arcs and strokes. uv 0..1 in the cell
float vxGlyph(vec2 uv,float id,float w){ vec2 p=(uv-.5)*2.; float a=h11(id+.13),b=h11(id+7.7),c=h11(id+3.31),d=h11(id+11.9);
  vec2 q=p-vec2((a-.5)*.5,(b-.5)*.7); float l=length(q), an=atan(q.y,q.x); float arc=smoothstep(w,0.,abs(l-.32-.22*c))*smoothstep(2.6,2.2,abs(an-(d-.5)*5.));
  float st=smoothstep(w,0.,abs(p.x-(c-.5)*.9-.22*sin(p.y*3.+a*6.)))*step(abs(p.y),.45+.45*b); float bar=smoothstep(w,0.,abs(p.y-(d-.5)*1.1-.15*sin(p.x*4.+b*6.)))*step(abs(p.x),.35+.4*a);
  float dot1=smoothstep(w*1.5,0.,length(p-vec2(a-.5,sign(b-.5)*.78))-.05); return clamp(arc+st*step(.35,a)+bar*step(.45,c)+dot1,0.,1.)*step(max(abs(p.x),abs(p.y)),.98); }`;
export { GLYPH };
export function createPulse(G, P, bursts) {
  const U = G.U, slots = [], hdata = new Uint16Array(GRID * GRID * SLOTS), toHalf = THREE.DataUtils.toHalfFloat;
  const tex = new THREE.DataTexture(hdata, GRID, GRID * SLOTS, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  for (let i = 0; i < SLOTS; i++) slots.push({ t: 99, x: 0, y: 0, z: 0, next: GRID * GRID, R: 26, grow: 1.3, life: 2.5, amp: 1, span: 60 });
  // cells sorted from the centre out, so the height probe can be spread over a few frames ahead of the wave
  const order = Uint16Array.from([...Array(GRID * GRID).keys()].sort((a, b) => Math.hypot(a % GRID - 19.5, (a / GRID | 0) - 19.5) - Math.hypot(b % GRID - 19.5, (b / GRID | 0) - 19.5)));
  function probe(s, i, count) {
    const end = Math.min(GRID * GRID, s.next + count); for (; s.next < end; s.next++) {
      const c = order[s.next], ix = c % GRID, iz = (c / GRID) | 0, x = s.x + ((ix + .5) / GRID - .5) * s.span, z = s.z + ((iz + .5) / GRID - .5) * s.span;
      let y = G.phys ? G.phys.groundAt(x, z, s.y + 3.2).y : G.terrain ? G.terrain.height(x, z) : s.y; const wy = G.layout.WATER_Y; if (z < -165 && z > -372 && y < wy) y = wy; // ride on the fen water
      hdata[i * GRID * GRID + c] = toHalf(Math.max(-30, Math.min(30, y - s.y)));
    } tex.needsUpdate = true;
  }
  // --- ground sheet ---
  const A = 160, prof = [[-7, 0], [-5, 0], [-3.4, 0], [-2.2, 0], [-1.3, 0], [-.6, 0], [0, 0], [.02, .3], [.0, .7], [-.06, 1.25]], C = prof.length;
  const pos = new Float32Array((A + 1) * C * 3), idx = []; let q = 0;
  for (let a = 0; a <= A; a++) for (const [s, h] of prof) { pos[q++] = a / A * Math.PI * 2; pos[q++] = s; pos[q++] = h; }
  for (let a = 0; a < A; a++) for (let c = 0; c < C - 1; c++) { const k = a * C + c; idx.push(k, k + 1, k + C, k + 1, k + C + 1, k + C); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1)); g.instanceCount = SLOTS;
  const sheet = fxMesh(g, fxMaterial({
    uniforms: base({ uH: { value: tex }, uSpan: { value: new THREE.Vector3(60, 60, 60) }, uGain: { value: 1 } }),
    vert: /* glsl */`attribute float aI; uniform sampler2D uH; uniform vec3 uSpan; uniform vec4 uPulse[3]; uniform vec3 uPulseAmp; varying vec4 vS; varying vec4 vW; ${FOG_GLSL}
      float hy(vec2 d,float i){ vec2 uv=clamp(d/uSpan[int(i+.5)]+.5,vec2(.5/${GRID}.),vec2(1.-.5/${GRID}.)); return texture2D(uH,vec2(uv.x,(uv.y+i)/${SLOTS}.)).r; }
      void main(){ int i=int(aI+.5); vec4 P=uPulse[i]; float amp=uPulseAmp[i]; float R=P.w; if(amp<.004||R<.05){ gl_Position=vec4(0.,0.,-2.,1.); return; }
        float s=position.y*min(1.,R/9.); float r=max(R+s,0.); vec2 dir=vec2(cos(position.x),sin(position.x)); vec2 d=dir*r; float h=hy(d,aI); float vd=smoothstep(-2.2,-5.,h); h=max(h,-2.4-.05*r);
        float lift=position.z*min(1.,R/4.)*mix(.55,1.,.5+.5*sin(position.x*7.+R)); vec3 w=vec3(P.x+d.x,P.y+h+.07+lift,P.z+d.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; vS=vec4(position.y,position.z,position.x,R); vW=vec4(w.xz,amp*vxT(w,cameraPosition)*mix(1.,.55,vd)*smoothstep(.4,2.2,distance(w,cameraPosition)),vd); }`,
    frag: /* glsl */`varying vec4 vS; varying vec4 vW; uniform float uTime,uGain; ${NOISE_GLSL} ${GLYPH}
      float ln(float x,float w){ float f=fwidth(x)*1.1; float W=max(w,f); return smoothstep(W,0.,abs(x))*w/W; }
      void main(){ float s=vS.x,H=vS.y,R=vS.w,amp=vW.z; vec3 teal=vec3(.10,.95,.92),hot=vec3(.85,1.,.92),gold=vec3(1.,.52,.14),vio=vec3(.35,.22,1.);
        vec2 dir=vec2(cos(vS.z),sin(vS.z)); vec2 pw=vW.xy; vec3 c=vec3(0.); float young=smoothstep(30.,6.,R);
        float warp=(vn(dir*5.+uTime*.7)-.5)*.35; float sg=s-warp*smoothstep(0.,-1.5,s);
        if(H<.001||H<.02){
          c+=hot*(ln(s,.085)*7.+exp(-s*s*9.)*.9)+teal*exp(s*1.5)*.34;                    // lip and its wash
          c+=mix(teal,gold,.35)*ln(sg+.62,.035)*1.5+teal*ln(sg+2.6,.03)*.8;               // echo rings
          float n1=vn(pw*1.15+vec2(uTime*.5,-uTime*.3)), n2=vn(pw*1.9-vec2(uTime*.4,uTime*.6)+9.); float ca=pow(max(1.-abs(n1-n2),0.),14.); // caustic net left in the wake
          c+=mix(teal,vio,smoothstep(-1.,-6.,s))*ca*1.25*exp(s*.36)*smoothstep(0.,-.5,s);
          float cells=72.; float u=vS.z/6.28318*cells; float gy=(-sg-.86)/1.35; if(gy>0.&&gy<1.){ float g=vxGlyph(vec2(fract(u),gy),floor(u)+3.,.13); c+=mix(gold,hot,.25)*g*1.7*smoothstep(0.,.2,gy)*smoothstep(1.,.75,gy)*(.4+.6*vn(vec2(u*.35,uTime*2.)))*smoothstep(1.5,5.,R); }
          c+=gold*exp(-abs(s+.2)*5.)*pow(vn(vec2(vS.z*22.,uTime*1.5)),4.)*3.;
        } else { float f=pow(max(1.-H/1.25,0.),2.2); float st=.25+1.3*pow(vn(vec2(vS.z*(26.+R*2.),uTime*1.8-H*1.2)),2.5); c+=(mix(hot,teal,smoothstep(0.,.5,H)))*f*st*1.15; }
        c*=amp*uGain*(.55+.75*young)*smoothstep(-7.,-4.5,s); gl_FragColor=vec4(c,0.); }`
  }), 12); sheet.visible = false; G.scene.add(sheet);
  // --- shell ---
  const shell = fxMesh(new THREE.SphereGeometry(1, 48, 28), fxMaterial({
    uniforms: base({ uC: { value: new THREE.Vector4() }, uK: { value: 0 } }),
    vert: /* glsl */`uniform vec4 uC; varying vec3 vN,vP; ${FOG_GLSL} void main(){ vN=position; vP=uC.xyz+position*uC.w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    frag: /* glsl */`varying vec3 vN,vP; uniform float uTime,uK; ${NOISE_GLSL} void main(){ vec3 v=cameraPosition-vP; float d=length(v); float nv=abs(dot(normalize(vN),v/d)); float f=pow(max(1.-nv,0.),5.); float rim=smoothstep(.26,.0,nv)*smoothstep(0.,.035,nv);
      float n=vn(vN.xy*7.+uTime*1.4)*vn(vN.zy*9.-uTime); vec3 ir=.5+.5*cos(6.283*(nv*1.6+vec3(.0,.33,.62)+n*.5+uTime*.2)); vec3 c=mix(vec3(.12,.9,.95),ir,.45)*(f*1.1+rim*.55*(.4+1.6*n))+vec3(1.,.8,.4)*pow(n,3.)*2.*f;
      gl_FragColor=vec4(c*uK*smoothstep(.4,2.6,d)*smoothstep(-.75,-.1,vN.y),0.); }`
  }), 13); shell.visible = false; G.scene.add(shell);
  let cur = 0, shellT = 99; const hand = new THREE.Vector3();
  return {
    sheet, shell,
    /** A bare wavefront: ring sheet plus the shared U.uPulse that lights flora and stone. Used by story moments (a songstone waking) as well. */
    wave(p, { radius = PULSE.radius, grow = PULSE.grow, life = PULSE.life, amp = 1 } = {}) {
      cur = (cur + 1) % SLOTS; const s = slots[cur]; s.t = 0; s.x = p.x; s.y = p.y; s.z = p.z; s.next = 0; s.R = radius; s.grow = grow; s.life = life; s.amp = amp; s.span = radius * 2.3; sheet.material.uniforms.uSpan.value.setComponent(cur, s.span); probe(s, cur, 460); U.uPulse.value[cur].set(p.x, p.y, p.z, .01); U.uPulseAmp.value.setComponent(cur, 0);
    },
    pulse(p) {
      this.wave(p); shellT = 0; shell.material.uniforms.uC.value.set(p.x, p.y + 1.05, p.z, .1);
      bursts.burst('attune', p); const h = G.player?.bones?.handR; if (h?.getWorldPosition) h.getWorldPosition(hand); else hand.set(p.x + Math.sin(G.player?.facing ?? 0) * .5, p.y + 1.35, p.z + Math.cos(G.player?.facing ?? 0) * .5); bursts.burst('hand', hand);
    },
    update(dt) {
      let on = false; const amp = U.uPulseAmp.value;
      for (let i = 0; i < SLOTS; i++) {
        const s = slots[i]; if (s.t > s.life) { if (amp.getComponent(i) !== 0) amp.setComponent(i, 0); continue; }
        s.t += dt; if (s.next < GRID * GRID) probe(s, i, 460); on = true;
        const k = Math.min(1, s.t / s.grow), over = Math.max(0, s.t - s.grow); U.uPulse.value[i].w = s.R * (1 - (1 - k) ** 3) + over * 1.2;
        amp.setComponent(i, PULSE.gain * s.amp * sstep(0, .06, s.t) * (1 - sstep(s.grow * .72, s.life, s.t)));
      }
      sheet.visible = on; shellT += dt; const k = shellT / PULSE.shellLife; shell.visible = k < 1;
      if (k < 1) { shell.material.uniforms.uC.value.w = .2 + PULSE.shell * ease.outCubic(k); shell.material.uniforms.uK.value = (1 - k) ** 1.6 * sstep(0, .08, k); }
    },
  };
}
