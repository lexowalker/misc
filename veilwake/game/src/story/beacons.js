// Lights that say "here": tall shafts over sleeping Songstones (and the ring stones of the Turning Ground), sockets on the lift dais that fill as the stones wake,
// rings that climb the rising winds, and one warm star that keeps Nim findable against the light of the last shot. One instanced draw call for all of them, additive, depth tested, no textures.
//   const B = makeBeacons(G); const i = B.add({ type, x, y, z, r, h, c: [r, g, b], gain }); B.set(i, gain); B.kick(i) flares it once; B.update(dt)
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from '../vfx/common.js';
export const SHAFT = 0, SOCKET = 1, WIND = 2, STAR = 3;
export function makeBeacons(G, max = 20) {
  // geometry: 0 shaft strip, 1 flat quad on the ground, 2 star at the heart, 3 five climbing rings
  const P = [], K = [], X = []; let n = 0; const quad = (k, i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(a, b, 0); K.push(k, i); } X.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  for (let s = 0; s <= 10; s++) for (const v of [-1, 1]) { P.push(v, s / 10, 0); K.push(0, 0); } for (let s = 0; s < 10; s++) { const k = s * 2; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } n = 22;
  quad(1, 0); quad(2, 0); for (let i = 0; i < 5; i++) quad(3, i / 5);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(X);
  const at = (name, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }, aP = at('aP', 4), aC = at('aC', 4), aH = at('aH', 3); g.instanceCount = 0;
  const mesh = fxMesh(g, fxMaterial({
    uniforms: base({}),
    vert: /* glsl */`attribute vec2 aK; attribute vec4 aP,aC; attribute vec3 aH; uniform float uTime,uPx; varying vec2 vQ; varying vec3 vC; varying vec4 vI; ${FOG_GLSL}
      void main(){ float k=aK.x,ty=aH.y; vQ=position.xy; vI=vec4(k,ty,fract(aP.x*.137+aP.z*.071),aH.z); vec3 b=aP.xyz,p; float a=aC.w; bool off=a<.004||(k<.5&&ty>1.5)||(k>.5&&k<1.5&&ty>1.5)||(k>1.5&&k<2.5&&ty>.5&&ty<2.5)||(k>2.5&&(ty<1.5||ty>2.5));
        vec3 to=cameraPosition-b; float dh=length(to.xz); vec3 X=normalize(vec3(to.z,0.,-to.x)+1e-4);
        if(k<.5){ float y=position.y*position.y; float w=max(aP.w*(1.+.35*y),2.2*dh/uPx); p=b+X*position.x*w+vec3(0.,y*aH.x,0.); a*=pow(max(1.-y,0.),1.4)*(ty>.5?1.:smoothstep(3.5,11.,dh)); }
        else if(k<1.5){ float R=aP.w*(ty>.5?1.:3.4); p=b+vec3(position.x*R,.06,position.y*R); a*=ty>.5?1.:.55; }
        else if(k<2.5){ bool st=ty>2.5; p=b+vec3(0.,st?0.:min(3.4,aH.x*.1),0.); vec3 F=normalize(cameraPosition-p),U=normalize(cross(F,X)); float s=st?aP.w:max(2.6,dh*.045); p+=(X*position.x+U*position.y)*s+F*(st?.3:1.6); a*=st?1.:smoothstep(4.,13.,dh); }
        else { float y=fract(aK.y+uTime*.15); p=b+vec3(position.x*aP.w,y*aH.x,position.y*aP.w); a*=smoothstep(0.,.12,y)*smoothstep(1.,.7,y); vI.z=y; }
        vC=aC.rgb*a*pow(vxT(p,cameraPosition),.4); gl_Position=off?vec4(0.,0.,-2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    frag: /* glsl */`varying vec2 vQ; varying vec3 vC; varying vec4 vI; uniform float uTime; ${NOISE_GLSL}
      void main(){ float k=vI.x,m; float br=.82+.18*sin(uTime*1.6+vI.z*6.28);
        if(k<.5){ float v=abs(vQ.x); float s=vn(vec2(vQ.x*2.2+vI.z*9.,vQ.y*5.-uTime*.35)),f=vn(vec2(vQ.x*9.+vI.z*31.,vQ.y*2.-uTime*.22)); m=(exp(-v*v*7.)*(.16+.34*s)+exp(-v*v*70.)*.75*(.6+.6*f)+pow(max(1.-v,0.),2.)*.07)*smoothstep(0.,.02,vQ.y+.02)*smoothstep(1.,.75,v); }
        else if(k<1.5){ float r=length(vQ); if(vI.y>.5){ float rg=exp(-abs(r-.80)*26.)*1.1+exp(-abs(r-.58)*40.)*.4; float in2=smoothstep(.55,.0,r)*vI.w; m=rg*(.35+.65*vI.w)+in2*1.3; } else { float a=atan(vQ.y,vQ.x),ray=pow(vn(vec2(cos(a),sin(a))*4.+uTime*.12),2.); m=exp(-r*4.6)*.5+ray*exp(-r*2.6)*.5+exp(-abs(r-.42-.02*sin(uTime*.9))*38.)*.28; } m*=smoothstep(1.,.82,r); }
        else if(k<2.5){ float r=length(vQ); vec2 q=abs(vQ); m=exp(-r*r*26.)*.9+exp(-r*4.5)*.32+(exp(-q.x*52.)*exp(-q.y*4.2)+exp(-q.y*52.)*exp(-q.x*6.))*.75; m*=smoothstep(1.,.55,r); }
        else { float r=length(vQ),a=atan(vQ.y,vQ.x)+uTime*1.1+vI.z*5.; float arc=.30+.70*pow(max(.5+.5*cos(a*3.),0.),2.); m=(exp(-abs(r-.80)*30.)*1.1+exp(-max(.80-r,0.)*7.)*step(r,.8)*.16)*arc*smoothstep(1.,.86,r); }
        gl_FragColor=vec4(vC*m*br,0.); }`,
  }), 20); mesh.name = 'beacons'; mesh.visible = false; G.scene.add(mesh);
  const it = []; let dirty = false;
  return { mesh, items: it,
    add({ type = SHAFT, x, y, z, r = 1.2, h = 40, c = [1, 1, 1], gain = 0 }) { const i = it.length; aP.setXYZW(i, x, y, z, r); aH.setXYZ(i, h, type, 0); aC.setXYZW(i, c[0], c[1], c[2], gain); it.push({ g: gain, to: gain, fill: 0, ft: 0, fl: 0, x, z }); g.instanceCount = it.length; aP.needsUpdate = aH.needsUpdate = dirty = true; return i; },
    set(i, gain, fill) { const o = it[i]; if (!o) return; o.to = gain; if (fill != null) o.ft = fill; }, kick(i, k = 1.6) { if (it[i]) it[i].fl = k; }, move(i, x, y, z) { aP.setXYZ(i, x, y, z); it[i].x = x; it[i].z = z; aP.needsUpdate = true; },
    snap() { for (const o of it) { o.g = o.to; o.fill = o.ft; } dirty = true; },
    update(dt) { let on = false; const k = 1 - Math.exp(-dt * 1.7), c = G.camera.position; for (let i = 0; i < it.length; i++) { const o = it[i], d = o.to - o.g, e = o.ft - o.fill; if (Math.abs(d) > 1e-3) { o.g += d * k; dirty = true; } else o.g = o.to; if (Math.abs(e) > 1e-3) { o.fill += e * k; aH.setZ(i, o.fill); aH.needsUpdate = true; } if (o.fl > 0) { o.fl = Math.max(0, o.fl - dt * 0.9); dirty = true; } aC.setW(i, o.g + o.fl * o.fl); if (o.g + o.fl > 0.004 && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 57600) on = true; } if (dirty) { aC.needsUpdate = true; dirty = false; } mesh.visible = on; },
  };
}
