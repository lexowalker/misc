// Frays: tears in the skin of the world. A camera-facing sheet draws the void, its cracked glass rim and the inward spiral; a point layer feeds dust into it.
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from './common.js';
export const FRAYS = { touch: 1.5, knock: 11, pulseRange: 15, dissolve: 1.0, gain: 1 };
export function createFrays(G, bursts) {
  const defs = G.layout.FRAYS || [], N = defs.length, list = [], W = G.layout.WATER_Y;
  for (const d of defs) { // the two fen tears sit out of reach in the layout: seat them where a wading player can meet them
    let y = d.y; if (d.z > -372) { const g = Math.max(W, G.terrain?.height(d.x, d.z) ?? W); if (y - g > 3) y = g + 1.75; }
    list.push({ pos: new THREE.Vector3(d.x, y, d.z), alive: true, k: 1, die: -1, delay: 0, reset() { this.alive = true; this.die = -1; } });
  }
  const pos = [], id = [], idx = []; for (let i = 0; i < N; i++) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(a, b, 0); id.push(i); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const uF = { value: list.map(() => new THREE.Vector4()) }, uD = { value: list.map(() => 0) }; // xyz + openness, dissolve progress
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(idx);
  const mesh = fxMesh(g, fxMaterial({
    uniforms: base({ uF, uD, uGain: { value: 1 } }),
    vert: /* glsl */`#define NF ${Math.max(N, 1)}
      attribute float aId; uniform vec4 uF[NF]; uniform float uD[NF]; varying vec2 vP; varying vec4 vK; varying vec2 vPar; ${FOG_GLSL}
      void main(){ int i=int(aId+.5); vec4 f=uF[i]; if(f.w<.003){ gl_Position=vec4(0.,0.,-2.,1.); return; } vec3 to=cameraPosition-f.xyz; vec3 z=normalize(vec3(to.x,to.y*.25,to.z)); vec3 x=normalize(cross(vec3(0.,1.,0.),z)); vec3 y=cross(z,x);
        vP=position.xy*vec2(1.95,2.15); vec3 w=f.xyz+x*vP.x+y*vP.y; vPar=vec2(atan(to.x,to.z),to.y*.08); vK=vec4(f.w,aId,vxT(f.xyz,cameraPosition)*smoothstep(.5,1.8,length(to)),uD[i]); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    frag: /* glsl */`varying vec2 vP; varying vec4 vK; varying vec2 vPar; uniform float uTime,uGain; ${NOISE_GLSL}
      float tri(float x){ return abs(fract(x)-.5)*2.; }
      vec3 voro(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g+h22(i+g)-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h21(i+g+3.7); } else b=min(b,d); } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
      void main(){ float K=vK.x,D=vK.w,sd=vK.y*7.31; vec2 p=vP; float t=uTime+sd;
        float yy=p.y/1.32; float env=pow(max(1.-yy*yy,0.),1.15);
        float cx=(tri(p.y*.83+sd)-.5)*.34*env+(tri(p.y*2.3+sd*1.7+.1*sin(t*.7))-.5)*.13*env;                    // lightning spine
        float side=sign(p.x-cx); float jag=(tri(p.y*2.9+side*.31+sd)*.42+tri(p.y*6.7+side*.17+sd*2.)*.20+.10*vn(vec2(p.y*9.,t*2.+side*4.)))*env; float breathe=1.+.09*sin(t*1.7);
        float w=(.60*env*breathe-.34*jag)*K*(1.-D); float d=abs(p.x-cx)-w; d=max(d,(abs(p.y)-1.32)*.6); float ends=smoothstep(1.35,1.05,abs(p.y));
        float r=length(p*vec2(1.25,.82))+1e-3, an=atan(p.y,p.x); float reach=smoothstep(1.7,.35,r);
        vec3 c=vec3(0.); float al=0.;
        // aura: the air darkens and is dragged in
        al=.62*exp(-max(d,0.)*3.6)*reach*K*(1.-D);
        float sp=an*3.+log(r)*6.5+t*2.1; float th=pow(max(.5+.5*sin(sp+2.6*vn(p*2.1+vec2(0.,t*.35))),0.),14.); float th2=pow(max(.5+.5*sin(an*5.+log(r)*9.+t*3.1+sd),0.),26.);
        float out1=smoothstep(.0,.12,d); c+=(vec3(.42,.08,1.15)*th*.95+vec3(1.25,.18,.85)*th2*.9)*reach*reach*out1*K*(1.-.6*D);
        // cracked glass around the wound
        vec3 v=voro(p*3.1+sd+vec2(0.,floor(t*.8)*.0)); float band=smoothstep(.62,.02,d)*out1*ends; float facet=(v.z-.5); c+=band*(vec3(.16,.10,.42)*(.25+.9*max(facet,0.))+mix(vec3(.5,.7,2.2),vec3(1.9,.5,1.7),v.z)*smoothstep(.055,0.,v.y)*.55*smoothstep(.5,.05,d)); al=max(al,band*.35*step(facet,0.));
        // rim, split into colours like a bad lens
        float fl=.7+.5*vn(vec2(p.y*7.,t*5.)); vec3 rim=vec3(exp(-abs(d-.030)*42.),exp(-abs(d-.012)*60.)*.55,exp(-abs(d)*34.)*1.15)*ends; c+=rim*vec3(3.2,3.,5.6)*fl*K+vec3(5.,4.6,7.)*exp(-abs(d)*130.)*ends*K;
        // inside: deep, slow, full of drowned stars turning toward one point
        float ins=smoothstep(.012,-.02,d); if(ins>0.){ vec2 q=(p-vec2(cx*.4,0.)); vec2 qp=q*1.4+vPar*vec2(1.2,1.); float ir=length(q)+.03; float ia=atan(q.y,q.x); float n=fbm2(vec2(ia*1.6+log(ir)*2.6+t*.55,log(ir)*3.-t*.5)); vec3 deep=mix(vec3(.006,.001,.016),vec3(.10,.012,.26),pow(n,3.)*1.6)+vec3(.8,.08,.8)*pow(n,9.)*1.6;
          vec2 st=qp*7.; vec2 si=floor(st); float h=h21(si+sd); vec2 so=fract(st)-.5-(h22(si)-.5)*.6; deep+=vec3(1.7,1.5,3.)*step(.80,h)*exp(-dot(so,so)*150.)*(.5+.5*sin(t*3.+h*60.)); deep+=vec3(2.0,.4,3.2)*exp(-ir*22.)*(.7+.3*sin(t*4.)); float inner=smoothstep(-.16,0.,d); deep+=vec3(.45,.10,1.3)*inner*inner*.45; c=mix(c,deep,ins); al=mix(al,.985,ins); }
        // dissolving: gold eats it from the rim inward
        if(D>0.){ float e=fbm2(p*2.6+sd); float bn=smoothstep(.16,0.,abs(e-D*1.05+.06)); float in2=smoothstep(.5,.0,d); c+=vec3(6.,3.4,1.4)*bn*in2*(1.-D); float gone=smoothstep(D*1.05-.02,D*1.05+.06,e+.02); c*=mix(gone,1.,bn*.5); al*=gone; }
        gl_FragColor=vec4(max(c,0.)*vK.z*uGain,clamp(al,0.,1.)*vK.z); }`
  }), 15); G.scene.add(mesh);
  // dust drawn in along a flattened spiral
  const DN = 64, dp = new Float32Array(N * DN * 3), ds = new Float32Array(N * DN * 4); for (let i = 0; i < N * DN; i++) { ds[i * 4] = i / DN | 0; for (let k = 1; k < 4; k++) ds[i * 4 + k] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aS', new THREE.BufferAttribute(ds, 4));
  const dust = fxMesh(dg, fxMaterial({
    uniforms: base({ uF, uD, uGain: { value: 1 } }),
    vert: /* glsl */`#define NF ${Math.max(N, 1)}
      attribute vec4 aS; uniform vec4 uF[NF]; uniform float uD[NF]; uniform float uTime,uPx; varying vec3 vC; ${FOG_GLSL}
      void main(){ int i=int(aS.x+.5); vec4 f=uF[i]; float k=fract(uTime*(.16+.16*aS.y)+aS.z); float r=mix(2.7,.08,pow(k,.8))*(.6+.6*aS.w); float a=aS.z*61.+aS.w*20.+2.6/(r+.35)*1.6; float inc=(aS.y-.5)*1.5; vec3 p=vec3(cos(a)*r,sin(a)*r*inc+(aS.w-.5)*1.5*smoothstep(0.,1.6,r),sin(a)*r); p+=f.xyz; 
        vec4 mv=viewMatrix*vec4(p,1.); float z=-mv.z; float s=mix(.05,.12,aS.w*aS.w); float px=s*uPx/max(z,.1); float al=f.w*(1.-uD[i])*smoothstep(0.,.18,k)*smoothstep(1.,.86,k)*smoothstep(.4,1.4,z)*smoothstep(60.,30.,z); if(px<1.8){ al*=px*px/3.24; px=1.8; }
        gl_Position=al<.003?vec4(0.,0.,-2.,1.):projectionMatrix*mv; gl_PointSize=min(px,64.); vC=mix(vec3(1.1,.35,3.2),vec3(3.2,.5,2.2),step(.6,aS.y))*mix(.8,2.2,k)*al*vxT(p,cameraPosition); }`,
    frag: /* glsl */`varying vec3 vC; void main(){ float r=length(gl_PointCoord*2.-1.); if(r>1.) discard; float f=1.-r; gl_FragColor=vec4(vC*(f*f*.5+pow(f,6.)*2.4),0.); }`
  }), 16, THREE.Points); G.scene.add(dust);
  let hitCd = 0, vig = -1, vig0 = 1; G.ev.on('respawn', () => { hitCd = 3; }); // nobody is struck while the screen is still black
  const dir = new THREE.Vector3(), FL = [.30, .10, .62];
  return {
    list, mesh, dust,
    onPulse(p) { for (const f of list) { if (!f.alive) continue; const d = f.pos.distanceTo(p); if (d < FRAYS.pulseRange) { f.alive = false; f.delay = 1.3 * (1 - Math.cbrt(Math.max(0, 1 - d / 26))); f.die = 0; } } },
    reset() { for (const f of list) f.reset(); },
    update(dt) {
      let near = false; const cam = G.camera.position;
      for (let i = 0; i < N; i++) {
        const f = list[i]; if (f.alive) { f.k = Math.min(1, f.k + dt * 1.2); uD.value[i] = 0; }
        else if (f.die >= 0) { if (f.delay > 0) { f.delay -= dt; if (f.delay <= 0) { bursts.burst('fray', f.pos); G.ev.emit('fray', { i, pos: f.pos }); } } else { f.die += dt / FRAYS.dissolve; uD.value[i] = Math.min(1, f.die); if (f.die >= 1) { f.die = -1; f.k = 0; } } }
        const v = uF.value[i]; v.set(f.pos.x, f.pos.y + Math.sin(G.time * .8 + i) * .08, f.pos.z, f.k); if (f.k > 0 && cam.distanceToSquared(f.pos) < 110 * 110) near = true;
      }
      mesh.visible = dust.visible = near;
      hitCd -= dt; if (vig >= 0 && (vig -= dt) < 0) G.post?.gradeTo?.({ vignette: vig0 }, .9);
      const P = G.player; if (!P || hitCd > 0 || P.hidden) return;
      for (const f of list) if (f.alive && f.k > .5) { const dx = P.pos.x - f.pos.x, dz = P.pos.z - f.pos.z, dy = P.pos.y + .95 - f.pos.y; if (dx * dx + dz * dz < FRAYS.touch ** 2 && Math.abs(dy) < 2.1) {
        hitCd = .9; const l = Math.hypot(dx, dz); l > .05 ? dir.set(dx / l, .25, dz / l) : dir.set(-Math.sin(P.facing || 0), .25, -Math.cos(P.facing || 0)); P.knock?.(dir, FRAYS.knock); G.post?.flash?.(FL, .5, .55); if (vig < 0) vig0 = G.post?.grade?.vignette ?? 1; vig = .3; G.post?.gradeTo?.({ vignette: vig0 * 2.1 }, .07); if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, .8); bursts.burst('frayhit', P.pos); G.ev.emit('frayhit', { pos: f.pos }); break; } }
    },
  };
}
