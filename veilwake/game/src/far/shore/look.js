// Materials of the far shore. Few programs, many meshes: reef (all stone, shell stone and coral stone, triplanar), coral and shell (the models), small life (the plant material of chapter one),
// falls, pools, petals. Light, fog, caustics, mother of pearl and the pearl sand come from env (docs/API2.md, env).
import * as THREE from 'three';
import { makeMats } from '../../world/flora/mats.js';
const REEF_HEAD = /* glsl */`varying vec4 vK; varying vec4 vC4; uniform mediump sampler2D tReef, tShFx; float rfNk=0.;`;
const REEF_SURF = /* glsl */`{
 highp vec3 P=vWPos-vec3(0.,0.,floor(vWPos.z/64.)*64.); vec3 N0=normalize(vwN), w=pow(abs(N0),vec3(5.)); w/=w.x+w.y+w.z; float dist=distance(cameraPosition,vWPos), far=smoothstep(14.,70.,dist);
 vec3 x1=texture2D(tReef,P.zy*.1875).rgb, y1=texture2D(tReef,P.xz*.1875).rgb, z1=texture2D(tReef,P.xy*.1875).rgb; vec2 nx=x1.xy*2.-1., ny=y1.xy*2.-1., nz=z1.xy*2.-1.; float h=x1.z*w.x+y1.z*w.y+z1.z*w.z;
 vec3 big=texture2D(tShFx,P.xz*.015625+vec2(P.y*.013,0.)).rgb; vec4 mid=texture2D(tShFx,(w.y>.5?P.xz:(w.x>w.z?P.zy:P.xy))*.125); float smoo=smoothstep(.0,.55,vK.x);
 vec3 bump=vec3(0.,nx.y,nx.x)*w.x+vec3(ny.x,0.,-ny.y)*w.y+vec3(nz.x,nz.y,0.)*w.z, N; vec3 A=vC4.rgb*vC4.rgb; float wak=vwNear(vWPos)*.9+vwR*1.6;
 float wall=smoothstep(.62,.30,abs(N0.y)); if(wall>0.&&uCaust.x>.01){ float cc=mix(1.,vwCaustic(vWPos),uCaust.x*vwF1.x); vwMK=mix(1.,1./max(cc,.25),wall*.9); } // the light net is drawn along the sun: on a wall it would be long scratches
 if(vC4.a<.93){ // ---- a nacre column: broken pale edges, folded pearl, light in the seams between two of them
   float u=vC4.a/.9, ed=min(u,1.-u), id=vK.z, top=smoothstep(.6,.85,N0.y), seam=vK.y*(1.-top);
   vec4 lo=texture2D(tShFx,(w.y>.5?P.xz:(w.x>w.z?P.zy:P.xy))*.055+id*vec2(3.7,5.1)); vec3 gx=texture2D(tReef,(w.y>.5?P.xz:(w.x>w.z?P.zy:P.xy))*.052+id*vec2(1.3,7.7)).rgb; vec2 gn=gx.xy*2.-1.;
   vec3 bl=vec3(0.,gn.y,gn.x)*w.x+vec3(gn.x,0.,-gn.y)*w.y+vec3(gn.x,gn.y,0.)*w.z;
   float chip=smoothstep(.05,-.05,ed-(.035+.17*max(gx.z-.38,0.)+.10*max(h-.45,0.)))*(1.-seam)*(1.-.35*top);
   highp float jy=P.y*(.17+.10*id)+id*9.+(lo.b-.5)*.30+(gx.z-.5)*.10; float jf=abs(fract(jy)-.5)*(4.6+3.*id), jw=fwidth(jy)*4.; float crack=(1.-smoothstep(.02,.07+jw,jf))*(1.-top)*step(.45,fract(id*7.3+floor(jy)*.37)); // a joint here and there
   float cut=max(crack,smoothstep(.15,.02,ed)*seam), pearl=smoothstep(.34,.72,lo.b+.12*(gx.z-.5))*(1.-chip)*(1.-cut);
   N=normalize(N0+bump*mix(.10,.9,chip)*(1.-.5*far)+bl*mix(.30,.8,chip));
   A*=(.84+.42*lo.b+.20*gx.z)*mix(1.,.85+.4*h,chip); A=mix(A,vec3(.74,.68,.61)*(.55+.75*h),chip*.85);
   float bs=smoothstep(3.6,.1,vWPos.y+lo.b*2.4-1.2)*(1.-top*.7); A*=mix(vec3(1.),vec3(.34,.44,.43),bs*.8); A=mix(A,vec3(.07,.16,.12)*(.6+h),smoothstep(.55,.95,bs+.4*h-.2)*.6*(1.-top)); // dark wet foot with growth
   float ro=mix(.50-.14*gx.z,.24,pearl); ro=mix(ro,.85-.2*h,chip); ro=mix(ro,.14,bs*.8); float ao=mix(1.,.42,smoothstep(.22,.0,ed)*seam)*mix(1.,.45,crack)*(.42+.58*vK.w);
   diffuseColor.rgb=A*ao; roughnessFactor=clamp(ro,.08,1.); metalnessFactor=0.; rfNk=vK.x*(.16+.62*pearl)*(1.-.7*bs);
   vec3 vd=normalize(cameraPosition-vWPos); vec3 ir=mix(vec3(.86),vwNacre(N,vd,lo.b*1.1+id*2.+gx.z*.15),.75); float fre=pow(max(1.-abs(dot(N,vd)),0.),2.);
   float pulse=.5+.5*sin(uTime*.7+P.y*.45+id*6.3), run=smoothstep(.44,.66,texture2D(tShFx,vec2(P.x+P.z,P.y)*.034+id*.21).b+.22*(vK.w-.6)*-1.)*(.55+.45*smoothstep(.35,.6,mid.b)), line=smoothstep(.030,.0,ed-.004)*seam+crack*smoothstep(.05,.0,jf)*.5;
   totalEmissiveRadiance+=(vec3(.05,.78,.72)*(line*(.42+.5*pulse)+smoothstep(.34,.0,ed)*seam*.10)*run*(1.-.5*far)*(1.+wak*1.4)+A*ir*ir*(pearl*(.16+.5*fre)+.05)*(1.-.6*bs)+A*vec3(1.,.86,.80)*.25*(1.-.7*bs)*(1.-cut)*(1.-top))*uGlow; }
 else if(vC4.a<.985){ // ---- a giant on the horizon: growth rings, runnels and gardens of its own size, white water at its foot, and most of it is haze
   highp vec3 Q=vWPos; vec2 sd=vec2(w.x>w.z?Q.z:Q.x,Q.y); float cl=texture2D(tShFx,sd*vec2(.011,.017)).b, run=texture2D(tShFx,sd*vec2(.055,.0085)).b, gr=texture2D(tShFx,Q.xz*.021+Q.y*.004).b, g2=texture2D(tShFx,Q.xz*.067+3.).b; vec3 rz=texture2D(tReef,sd*.017).rgb;
   float st=.5+.5*sin(Q.y*.62+cl*15.), up=smoothstep(.35,.8,N0.y), dn=smoothstep(-.1,-.6,N0.y); N=normalize(N0+vec3(rz.x-.5,.35*(cl-.5),rz.y-.5)*.9*(1.-up)+vec3(gr-.5,0.,g2-.5)*1.6*up);
   A*=.62+.55*run+.45*(st-.5)*(1.-up); A=mix(A,A*vec3(.45,.92,1.),smoothstep(.50,.66,cl)*.7*(1.-up)); vec3 gd=mix(vec3(.60,.20,.19),vec3(.66,.42,.26),smoothstep(.45,.6,g2)); gd=mix(gd,vec3(.11,.34,.31),smoothstep(.52,.62,gr)); A=mix(A,gd*(.55+.95*g2),up*.85); A*=1.-.45*dn;
   float sw=.5+.5*sin(uTime*.5+Q.x*.21+Q.z*.17), wl=vWPos.y-.35*sw, foam=smoothstep(1.5+2.*g2,.1,wl)*smoothstep(.40,.56,g2+.35*exp(-max(wl,0.)*1.4)); A*=mix(1.,.38,smoothstep(7.,1.,vWPos.y)*(1.-foam)); A=mix(A,vec3(.72,.86,.84),foam*.85);
   vec3 dr=(vWPos-cameraPosition)/max(dist,1.); float hz=.70*smoothstep(80.,270.,dist); hz=clamp(hz+.24*smoothstep(26.,0.,vWPos.y)*smoothstep(60.,180.,dist),0.,.86);
   diffuseColor.rgb=A*(1.-hz)*(.5+.5*vK.w); roughnessFactor=mix(.78,1.,hz); metalnessFactor=0.; totalEmissiveRadiance+=vwFogColor(dr)*hz+(1.-hz)*(vec3(.05,.72,.70)*smoothstep(.60,.72,run)*smoothstep(.45,.6,cl)*.22+vec3(1.,.50,.30)*up*smoothstep(.60,.70,g2)*.25+vec3(1.,.56,.32)*dn*vK.z*.10)*uGlow; }
 else {
   N=normalize(N0+bump*mix(1.05,.22,smoo)*(1.-.45*far)); rfNk=vK.x;
   float cav=smoothstep(.62,.25,h), op=vK.w; A*=mix(.52+.95*h,.92+.16*h,smoo)*(.80+.42*big.b); A=mix(A,A*vec3(.62,1.02,1.05),smoothstep(.45,.75,big.b)*.5*(1.-smoo));
   if(wall>0.){ vec2 sd=vec2(w.x>w.z?P.z:P.x,P.y); float rn=texture2D(tShFx,sd*vec2(.21,.024)).b, bk=texture2D(tShFx,sd*vec2(.047,.071)+.4).b; A*=mix(1.,(.50+.95*rn)*(.62+.72*bk),wall*.85); N=normalize(N+(w.x>w.z?vec3(0.,0.,1.):vec3(1.,0.,0.))*(rn-.5)*1.1*wall); } // water has run down every wall for ages
   float up=smoothstep(.45,.85,N.y); vec3 alg=mix(vec3(.050,.150,.120),vec3(.30,.115,.135),smoothstep(.40,.62,mid.b)); A=mix(A,alg*(.6+.9*h),up*(1.-smoo)*smoothstep(.40,.66,mid.b*.55+big.b*.55)*.40*(1.-vK.y)); A=max(mix(vec3(dot(A,vec3(.3,.55,.15))),A,1.28),0.)*vec3(1.05,.98,.97); // soft growth on every shelf
   A=mix(A,vec3(.62,.50,.45)*(.7+.4*h),(1.-smoo)*mid.g*.75*(1.-far));                                                                                       // white polyp dots
   float wetl=smoothstep(1.1,.05,vWPos.y+big.b*.8-.4), film=max(vK.y,wetl*.8); A*=1.-.24*film; A=mix(A,A*vec3(.45,.95,.98),smoothstep(.2,-2.2,vWPos.y)); 
   float ro=mix(.86-.30*h,.20+.16*big.b,smoo); ro=mix(ro,.12+.12*(1.-h),film); float ao=(.48+.52*op)*(1.-.55*cav*(1.-smoo));
   diffuseColor.rgb=A*ao; roughnessFactor=clamp(ro,.06,1.); metalnessFactor=0.;
   float pulse=.5+.5*sin(uTime*.7+P.y*.55+big.b*14.+P.x*.13), vein=mid.r*mid.r*vK.z*(.22+.78*pulse);
   totalEmissiveRadiance+=(mix(vec3(.05,.72,.70),vec3(1.0,.46,.20),smoothstep(.42,.66,big.b))*vein*(.55+wak*1.6)+vec3(1.,.62,.36)*mid.g*vK.z*.16*(1.+wak*3.)+A*vec3(.42,.62,.60)*(1.-op)*.16+A*vec3(1.,.66,.44)*max(.30-N.y,0.)*.34*smoothstep(26.,2.,vWPos.y)+A*vec3(1.,.74,.66)*smoo*.20)*uGlow; } // deep folds hold a little of the light of the water
 normal=normalize((viewMatrix*vec4(N,0.)).xyz); }`;
export async function makeLook(G, stage) {
  const lit = G.mat.lit, tile = await import('../../render/ground.js').then(m => m.tile, () => null), tex = async n => { const t = await tile?.(n, G, 4).catch(() => null); return t && !t.isDataTexture ? t : null; }, std = o => new THREE.MeshStandardMaterial(o), blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
  const reefT = await tex('shore_reef') || blank(128, 128, 150), fxT = await tex('shore_fx') || blank(0, 0, 128), T = { tReef: { value: reefT }, tShFx: { value: fxT } };
  const M = { tex: T };
  M.reef = lit(std({ color: 0xffffff, roughness: .8, metalness: 0 }), { wet: .6, rim: .10, caustics: .6, nacre: .55, nacreK: 'rfNk', uniforms: T, vhead: 'attribute vec4 aK; attribute vec4 aC4; varying vec4 vK; varying vec4 vC4;', vert: 'vK=aK; vC4=aC4;', head: REEF_HEAD, surf: REEF_SURF }); M.reef.name = 'shore-reef';
  // the ground: env's pearl sand, or a plain one until it is there
  M.ground = null; try { M.ground = await G.env?.ground?.('shore'); } catch (e) { console.warn('[shore] ground', e); }
  M.ground ||= lit(std({ color: new THREE.Color(.52, .43, .36), roughness: .7 }), { wet: .6, uniforms: T, head: 'uniform mediump sampler2D tReef, tShFx;', surf: `{ highp vec2 q=vWPos.xz+vec2(0.,2200.); vec3 b=texture2D(tShFx,q*.03).rgb,h=texture2D(tReef,q*.3).rgb; diffuseColor.rgb*=.7+.5*b.b+.25*h.b; float wt=smoothstep(.5,0.,vWPos.y); diffuseColor.rgb*=1.-.45*wt; roughnessFactor=mix(.75,.16,wt); vec3 N=normalize(vwN+vec3(h.x*2.-1.,0.,1.-h.y*2.)*.35); normal=normalize((viewMatrix*vec4(N,0.)).xyz); }` });
  // small life: one program, all behaviour in the vertices. It is there already when chapter one was built
  M.plant = G.flora?.mats?.plant || makeMats(G, null).plant;

  // ---- models. mask and aux: docs/API2.md, assets
  const model = (gltf, o, tweak) => { let src = null; gltf?.scene?.traverse(n => { if (n.isMesh && !src) src = n.material; }); const m = src ? src.clone() : std({ color: 0xccb0a0, roughness: .5 }); m.fog = false; m.envMapIntensity = 1; for (const k of ['map', 'normalMap']) if (m[k]) m[k].anisotropy = 4; tweak?.(m); return lit(m, o); };
  // coral trees: aT = tint rgb and phase. Living tissue, light in the thin tips, slow light climbing the veins
  M.coral = g => model(g, { wet: .5, rim: .16, trans: .5, mask: true, coral: .38, coralK: 'vAux.x', vhead: 'attribute vec4 aT; varying vec4 vT; varying float vHy;', head: 'varying vec4 vT; varying float vHy;',
    vert: `{ vT=vec4(aT.rgb,fract(aT.w)*6.2832); vHy=position.y/12.; vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float s0=sin(uTime*.55+ip.x*.21+vT.w)+.5*sin(uTime*1.3+position.y*.5+ip.z*.3); transformed.xz+=(uWind.xy*.6+vec2(position.x,position.z)*.02)*s0*_mask.x*.16; }`,
    surf: `{ vec3 a=diffuseColor.rgb; float l=dot(a,vec3(.3,.5,.2)); vec3 c=mix(vec3(l),a,.82)*vT.rgb; c*=.62+.55*vMask.w; c=mix(c,vec3(.98,.88,.76)*(.55+l),vMask.y*.75); diffuseColor.rgb=max(c,0.)*(.45+.55*vAux.y); roughnessFactor=clamp(roughnessFactor*.75,.18,.8);
      float run=pow(max(.5+.5*sin(uTime*.9-vHy*9.+vT.w),0.),6.), k=vwNear(vWPos)*.8+vwR*1.8; totalEmissiveRadiance+=(vec3(.06,.78,.74)*vMask.z*(.30+1.2*run)*(1.+k*2.)+vT.rgb*vec3(1.,.62,.42)*vMask.y*(.02+.12*run+k*.5)+diffuseColor.rgb*vec3(1.,.62,.52)*vAux.x*.05)*uGlow; }` }, m => { m.metalness = 0; m.emissive.set(0); m.emissiveMap = null; });
  // everything of mother of pearl, and the anemones. One program. aI = (x, y, z, kind)
  // kind 0 nautilus: x light inside. kind 2 scallop: x glow while it sings, y share of the fan that is lit, z how far it is open. kind 4 anemone: x squash of a landing, y glow, z tint 0..1
  M.shell = (g, caustics = 1) => model(g, { wet: .5, caustics, rim: .12, trans: .4, mask: true, nacre: 1, nacreK: 'vNk', coral: 1, coralK: 'vI.w>3.5?.35+.65*vAux.x:0.', vhead: 'attribute vec4 aI; varying vec4 vI; varying float vNk; varying highp vec3 vLo;', head: 'varying vec4 vI; varying float vNk; varying highp vec3 vLo;',
    vert: `vI=aI; vLo=position; vNk=aI.w<.5?_mask.x*mix(.40,.28,smoothstep(8.,20.,position.y)):aI.w<2.5?_mask.x*.45:.06;
      if(aI.w>1.5&&aI.w<2.5){ float a=-(aI.z-.35)*.62*_mask.y, c=cos(a), s=sin(a); vec3 q=transformed-vec3(0.,.35,-.55); transformed=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c)+vec3(0.,.35,-.55); transformed.y+=.012*sin(uTime*1.1+position.x)*_mask.y; }
      if(aI.w>3.5){ float ph=_aux.z*6.2832, t=_mask.z*_mask.y; transformed.xz*=1.+aI.x*(.16+.25*t)+.02*sin(uTime*.9+vVwPh*6.); transformed.y*=1.-aI.x*.42*(1.-t*.5); transformed+=vec3(sin(uTime*1.3+ph),.35*sin(uTime*1.7+ph*2.),cos(uTime*1.1+ph))*t*t*.075; }`,
    surf: `{ float br=.5+.5*sin(uTime*.6+vVwPh*6.28), k=vwNear(vWPos)*.6+vwR*1.7; vec3 a=diffuseColor.rgb;
      if(vI.w<.5){ float deep=smoothstep(12.,-22.,vLo.z), up=smoothstep(46.,2.,vLo.y); float yy=vLo.y-33., zz=vLo.z+2., rr=length(vec2(yy,zz)), an=atan(yy,zz), l0=dot(a,vec3(.3,.5,.2)), wp=vwWarp(vLo*.10)+.45*vwWarp(vLo.zxy*.33), out0=(1.-vMask.x)*(1.-vMask.y); // the skin of the living animal: cream with flames of orange along every growth line
        float fl=sin(an*15.+log(max(rr,1.))*6.5+wp*2.1), fr2=smoothstep(.05,.55,fl)*smoothstep(-.75,.25,vwWarp(vLo.yzx*.075+4.)+.35), gl=.93+.07*sin(an*150.+wp*6.); vec3 skin=mix(vec3(.66,.55,.42),vec3(.62,.20,.075),fr2*.85)*gl*clamp(l0/.36,.36,1.22)*mix(vec3(.62,.74,.70),vec3(1.),smoothstep(-.30,.35,vwWarp(vLo*.055+9.)+.012*(vLo.y-24.)));
        a=mix(a*vec3(1.05,.98,.94),skin,out0); totalEmissiveRadiance+=skin*vec3(1.,.72,.52)*out0*.075*uGlow; a=mix(a,a*vec3(.62,.86,.86),vMask.y*.6); a=mix(a,(dot(a,vec3(.3,.5,.2))*1.1+.07)*vec3(1.13,.93,.88),vMask.x*.62);
        totalEmissiveRadiance+=vMask.x*vI.x*((vec3(1.,.54,.50)*.23+vec3(1.,.66,.44)*.26*deep*up)*(.45+.9*a)+vec3(1.,.72,.44)*pow(vMask.z,2.)*.40*(.6+.4*sin(uTime*.8-vMask.w*18.)))*(.86+.14*br)*uGlow; }
      else if(vI.w<2.5){ a*=vec3(1.04,.97,.95); float f=vAux.w, e=vI.y*1.04-.02, lit=smoothstep(e+.03,e-.03,f)*step(.01,vI.y), front=exp(-(((f-e)*16.)*((f-e)*16.)))*step(.01,vI.y)*step(vI.y,.99), rib=.55+.45*cos(f*6.2832*14.);
        totalEmissiveRadiance+=(vec3(1.,.60,.40)*vMask.x*(lit*(.24+.5*rib)+front*1.2+vI.x*(.16+.22*rib)*(.7+.3*br))+vec3(1.,.74,.36)*vMask.z*(.12+.5*vI.x+lit*.9)+vec3(1.,.55,.4)*vMask.x*k*.4)*uGlow; }
      else { vec3 t0=mix(vec3(1.,.44,.42),vec3(.42,.80,.86),vI.z); float l=dot(a,vec3(.3,.5,.2)); a=mix(a,(l*1.25+.04)*t0*1.5,.55); float t=vMask.z*vMask.y; totalEmissiveRadiance+=(mix(vec3(1.,.30,.22),vec3(.16,.85,.86),vI.z)*(t*t*(.9+.5*br)+vMask.x*.10)*(1.+vI.y*2.5+k)+mix(vec3(1.,.72,.42),vec3(.8,1.,.9),vI.z)*pow(t,6.)*1.3)*uGlow; }
      diffuseColor.rgb=a*(.35+.65*vAux.y); }` }, m => { m.metalness = Math.min(m.metalness, .1); m.emissive.set(0); m.emissiveMap = null; });
  // chime corals: hollow reeds with an open bell on top. aCh = colour of the note, light 0..1
  M.chime = lit(std({ color: 0xffffff, roughness: .34, metalness: 0, side: THREE.DoubleSide }), { wet: .4, rim: .18, trans: .5, vhead: 'attribute vec4 aCh; attribute vec2 aH; varying vec4 vCh; varying vec2 vH;', head: 'varying vec4 vCh; varying vec2 vH;', vert: 'vCh=aCh; vH=aH; transformed.xz+=vec2(sin(uTime*21.),cos(uTime*17.))*.02*aCh.w*aH.x*aH.x;',
    surf: `{ float h=vH.x, in1=vH.y, l=vCh.w, k=vwNear(vWPos)*.6+vwR; vec3 t=vCh.rgb; float g=dot(t,vec3(.4)); float rg=.5+.5*sin(h*70.); vec3 b=mix(vec3(.34,.20,.19),mix(vec3(.80,.66,.56),t*.8,.55),smoothstep(.05,.85,h))*(.72+.28*rg); diffuseColor.rgb=b*(1.-.4*in1); roughnessFactor=.62-.3*h; float ring=pow(max(.5+.5*sin(h*44.-uTime*1.2),0.),8.); 
      totalEmissiveRadiance+=t*(in1*(.30+2.4*l)+pow(h,3.)*(.16+1.1*l)+ring*(.05+.5*l)*h+l*.22+k*.14*h)*uGlow+vec3(1.)*in1*l*l*.8; }` }); void 0;
  return M;
}
