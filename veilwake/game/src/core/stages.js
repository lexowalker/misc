// The four lands beyond the gate, and home. One is awake at a time; the next is fetched and built in slices while he still plays in the last one.
//   await G.stages.prepare('shore')         fetch, build, compile. Safe during play, repeated calls share one promise. prepare('home') fetches what the wood needs to come back
//   await G.stages.go('shore', {at, yaw})   the change itself: old one sleeps (GPU memory back), new one wakes and is warmed. HIDE THE PICTURE FIRST (white or black), it takes 0.5 to 3 s.
//                                           at: checkpoint id of layout2 or [x, y, z]: he is put there in the same breath
//   G.stages.now, .busy, .state(name) ('none' | 'building' | 'ready' | 'awake'), .get(name) the stage object, .core
//   events: 'stage' {now, was} right after the change, 'stage-ready' name when prepare is done
// What a module gets as `stage`: see docs/API2.md
import * as THREE from 'three';
import * as L2 from '../world/layout2.js';
import { CORE, WORLD } from '../far/modules.js';
import { texturesOf, rehearse } from './warm.js';
import { codeLoader } from './code.js';
import { net } from './assets.js';
const HOME_MODS = /terrain|water|flora|structures|vfx\/vfx|creatures/;
// what stays in the scene while chapter one sleeps: by the module that made it (userData.mod, written by main.js, vfx.js and creatures.js)
const STAY = /^(render\/|core\/|actors\/(herobody|player)|creatures\/nim|vfx\/(core|pulse|wings|trails)|ui\/|audio\/|story\/dialog)/;
const NEAR_HOME = ['gate', 'gate_l', 'isle', 'isle_l', 'sage_stand', 'sage_whirl', 'colossus', 'arch', 'manta', 'manta_l']; // what the Turning Ground shows
const SPOTS = { home: [[0, 6, -206], [0, 6, 8], [0, 66, -500]], passage: [[0, 0, -1010], [0, 0, -1500]], shore: [[0, 4, -2012], [0, 9, -2200], [0, 30, -2380]], flight: [[0, 40, -2560], [0, 60, -3400]], ash: [[0, 4, -4410], [0, 8, -4640], [0, 6, -4735]] };
const breath = () => new Promise(r => setTimeout(r));
export async function init(G) {
  const ev = G.ev, R = G.renderer, all = new Map(), warmed = new Set(['home']); let core = null, coreP = null, chain = Promise.resolve(), away = null, asked = 0, dummy = null, zone = ''; const stats = {};
  const err = (w, e) => { console.error('[stages] ' + w, e); };
  const TEST = G.params.dev || G.params.manual, code = codeLoader(G), load = f => G.params.skip.some(s => ('far/' + f).includes(s)) ? Promise.resolve(null) : code(f + '.js'); // null: that file does not exist. A bad line never ends in null, it is waited for
  const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]); // for what is nice to have: pictures at full size
  function make(name) {
    let last = performance.now(); const root = new THREE.Group(); root.name = 'stage:' + name; root.userData.mod = 'core/stage';
    const s = { name, root, L: L2, spec: L2.STAGES2[name] || null, clock: 0, awake: false, state: 'building', mods: [], solids: null, items: {}, names: new Set(), owned: [], stand: new Map(),
      add(...o) { root.add(...o); return o[0]; },
      own(d) { s.owned.push(d); return d; },                                       // render targets and textures that no material shows: disposed at sleep
      solid: id => s.solids?.by.get(id) ?? null,
      collider(c) { c.stage = name; G.phys.add(c); s.solids?.all.push(c); return c; },
      lift(l) { l.stage = name; G.phys.lifts.push(l); s.solids?.lifts.push(l); return l; },
      item(id, handle = true) { s.items[id] = handle; const g = s.stand.get(id); if (g) { s.stand.delete(id); g.removeFromParent(); g.traverse?.(o => o.geometry?.dispose()); } return handle; }, // "I draw this": the stand-in of far/graybox.js goes away
      has: id => id in s.items,
      setHeight(f) { L2.STAGES2[name].height = f; },
      model: n => G.assets?.model?.(n) ?? Promise.resolve(null),
      slice: (ms = 8) => { if (performance.now() - last < ms) return Promise.resolve(); return breath().then(() => { last = performance.now(); }); }, // await it inside long loops
    }; return s;
  }
  const add = (s, name, r) => { if (r) { r.name = name; s.mods.push(r); } };
  const run = (s, f, a, b) => { for (const m of s.mods) if (m[f]) try { m[f](a, b); } catch (e) { if ((m.errs = (m.errs || 0) + 1) < 4) err(`${f} ${m.name}`, e); } };
  // files that work in every stage
  function loadCore() { return coreP ||= (async () => { const ms = await Promise.all(CORE.map(load)), c = make('core'); G.scene.add(c.root); core = S.core = c; c.files = []; for (let i = 0; i < CORE.length; i++) if (ms[i]) { c.files.push([CORE[i], ms[i]]); if (ms[i].init) try { add(c, CORE[i], await ms[i].init(G, c)); } catch (e) { err('init ' + CORE[i], e); } await c.slice(); } c.awake = true; c.state = 'awake'; })().catch(e => { coreP = null; if (core) { G.scene.remove(core.root); core = S.core = null; } throw e; }); }

  // ---------- building ----------
  function prepare(name) {
    if (name === 'home') return home.fetch ||= Promise.resolve(G.assets?.fetch?.(away ? away.names : [])).catch(e => { home.fetch = null; console.warn('[stages]', e); });
    if (!L2.STAGES2[name]) return Promise.reject(new Error('no stage ' + name));
    const o = all.get(name); if (o) return o.ready; const s = make(name), t0 = performance.now(); all.set(name, s); s.names = new Set(L2.STAGES2[name].models);
    return s.ready = (async () => {
      const files = Promise.all((WORLD[name] || []).map(load)), sol = load('solids'), gray = TEST ? import('../far/graybox.js').catch(() => null) : null; /* stand-ins are for tests, a player never sees them */ await loadCore(); const ms = await files, sm = await sol; if (!sm) throw new Error('no solids'); const A = G.assets, was = A?.track;
      s.solids = sm.buildSolids(G, name); s.solids.awake(false); // built first, so that modules can ask for them
      if (A) A.track = s.names; if (G.mat) G.mat.stage = name; try { /* G.mat.stage: materials made from here on get the look of that land (env) */
        for (let i = 0; i < ms.length; i++) if (ms[i]?.init) { const n = WORLD[name][i], t = performance.now(); try { add(s, n, await ms[i].init(G, s)); } catch (e) { err('init ' + n, e); } stats[`${name}/${n}`] = Math.round(performance.now() - t); await breath(); }
        for (const [n, m] of core.files) if (m.stage) { const t = performance.now(); try { add(s, n + ':' + name, await m.stage(G, s)); } catch (e) { err(`stage ${n} ${name}`, e); } stats[`${name}/${n}`] = Math.round(performance.now() - t); await breath(); }
        const g = await gray; if (g && !G.params.skip.includes('graybox')) try { add(s, 'graybox', await g.init(G, s)); } catch (e) { err('graybox ' + name, e); }
      } finally { if (A) A.track = was ?? null; if (G.mat) G.mat.stage = ''; }
      const real = new Set(); for (const n of s.names) if (await A?.model?.(n)) real.add(n); s.names = real; await within(A?.ahead?.(real), 25000); if (name === 'ash') A?.tilesRead?.(); await breath();
      try { G.sky?.preRender?.(); if (G.scene.environment) { for (const o of s.root.children.flatMap(q => q.isGroup && !q.isMesh ? [...q.children] : [q])) { R.compile(o, G.camera, G.scene); await s.slice(); } await R.compileAsync(s.root, G.camera, G.scene); } /* piece by piece: writing the source of forty programs in one go is a hitch */ } catch (e) { console.warn('[stages] compile', e); }
      s.state = 'ready'; stats[name] = Math.round(performance.now() - t0); ev.emit('stage-ready', name); return s;
    })().catch(e => { all.delete(name); s.state = 'none'; try { s.solids?.drop(); for (const d of s.owned) d.dispose?.(); } catch { /* it was half built */ } err('build ' + name, e); throw e; }); // a half built land never stays: the next prepare or go begins again
  }

  // ---------- GPU memory ----------
  const homeObjs = () => G.scene.children.filter(o => !o.isCamera && !o.isLight && !o.userData.keep && !STAY.test(o.userData.mod || '') && !(o.userData.mod === 'render/sky.js'));
  function release(roots, names) { // everything these objects have on the GPU and nobody else in the scene uses. They are out of the scene already
    const geo = new Set(), keepG = new Set(), keepS = new Set(), tex = []; G.scene.traverse(o => { if (o.geometry) keepG.add(o.geometry); }); texturesOf(G, t => keepS.add(t.source));
    for (const r of roots) r.traverse(o => { if (o.geometry && !keepG.has(o.geometry)) geo.add(o.geometry); if (o.isInstancedMesh || o.isBatchedMesh) { if (o.isInstancedMesh) o.dispose(); } if (o.isSkinnedMesh) o.skeleton?.dispose(); if (o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); for (const g of geo) g.dispose();
    texturesOf(G, t => { if (!keepS.has(t.source)) tex.push(t); }, roots); if (G.assets?.chill) { for (const n of names) for (const t of G.assets.textures(n)) if (!keepS.has(t.source)) tex.push(t); G.assets.chill(new Set(tex)); } else for (const t of tex) t.dispose(); return tex;
  }
  const home = { fetch: null };
  function sleepHome() {
    const objs = homeObjs(); for (const o of objs) G.scene.remove(o); const mods = S.mods.filter(m => HOME_MODS.test(m.name)), was = new Map(); for (const m of mods) { try { m.sleep?.(); } catch (e) { err('sleep ' + m.name, e); } if (!/vfx|creatures/.test(m.name)) m.asleep = true; }
    const cols = G.phys?.list.filter(c => !c.stage) || [], lifts = G.phys?.lifts.filter(l => !l.stage) || []; for (const c of [...cols, ...lifts]) { was.set(c, c.enabled); c.enabled = false; } if (G.phys) G.phys.rev++;
    const names = new Set((G.assets?.names || []).filter(n => !['hero', 'nim'].includes(n) && ![...all.values()].some(s => s.names.has(n)))); G.assets?.need?.(new Set(['hero', 'nim']));
    const U = G.U, vol = [U.uVol.value, U.uVolDir.value, U.uVolOn.value]; if (vol[0]) { dummy ||= Object.assign(new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, needsUpdate: true }); U.uVol.value = U.uVolDir.value = dummy; U.uVolOn.value = 0; vol[0].dispose(); vol[1]?.dispose(); }
    away = { objs, mods, was, vol, names, tex: release(objs, names) }; home.fetch = null; rest0 = null;
  }
  async function wakeHome() {
    const a = away, U = G.U, A = G.assets; away = null; if (!a) return; if (a.vol[0]) [U.uVol.value, U.uVolDir.value, U.uVolOn.value] = a.vol; for (const m of a.mods) m.asleep = false;
    for (const [c, on] of a.was) c.enabled = on; if (G.phys) G.phys.rev++;
    await Promise.all([...a.mods.map(async m => { try { await m.wake?.(); } catch (e) { err('wake ' + m.name, e); } }), A?.warmth?.([...a.tex, ...[...a.names].flatMap(n => A.textures(n))])]); for (const o of a.objs) G.scene.add(o); // the pictures first: a thing without its texture is never drawn
    const near = new Set(NEAR_HOME.filter(n => a.names.has(n))); rest0 = new Set([...a.names, 'hero', 'nim']); A?.tilesRead?.(); await A?.need?.(new Set([...near, 'hero', 'nim'])); await within(A?.order?.(near), 8000); await A?.settle?.(near, 5000); A?.order?.(new Set(['hero', 'nim']));
  }
  // The morning on the Turning Ground sees the wood and the fen only from far above: what grows there keeps its small pictures until he walks down to it, or plays chapter one again
  let rest0 = null; function wholeHome() { const n = rest0; rest0 = null; if (!n || S.now !== 'home') return; Promise.resolve(G.assets?.need?.(null)).then(() => G.assets?.order?.(n)).catch(e => err('home', e)); }
  function rest(s) { if (!s.awake) return; s.awake = false; run(s, 'sleep'); s.solids?.awake(false); s.state = 'ready'; G.scene.remove(s.root); release([s.root], s.names); for (const d of s.owned) d.dispose?.(); }
  async function rise(s) {
    const A = G.assets, names = new Set([...s.names, 'hero', 'nim']); { const l = []; texturesOf(G, t => l.push(t), [s.root]); for (const n of s.names) l.push(...(A?.textures?.(n) || [])); await A?.warmth?.(l); } // another stage may have used, and put away, the same pictures
    await A?.need?.(names); await within(A?.order?.(names), 8000); await A?.settle?.(names, 8000);
    s.solids?.awake(true); s.clock = 0; s.awake = true; s.state = 'awake'; for (const m of s.mods) if (m.wake) try { await m.wake(); } catch (e) { err('wake ' + m.name, e); } G.scene.add(s.root);
  }
  async function upload(roots) { const l = []; texturesOf(G, t => { if (t.version > 0 && t.image) l.push(t); }, roots); let t0 = performance.now(); for (const t of l) { try { R.initTexture(t); } catch (e) { console.warn('[stages] texture', t.name, e); } if (performance.now() - t0 > 12) { await breath(); t0 = performance.now(); } } texturesOf(G, t => G.assets?.retire?.(t), roots); }
  const now = () => S.now === 'home' ? null : all.get(S.now);

  // ---------- the change ----------
  function go(name, o = {}) { const p = chain.then(() => change(name, o)); chain = p.catch(() => {}); return p; }
  async function change(name, { at = null, yaw, boot = false } = {}) {
    const t0 = performance.now(), was = S.now; if (was !== name) {
      asked++; try { await (name === 'home' ? within(prepare(name), 12000) : prepare(name)); } finally { asked--; } S.busy = true; const t1 = performance.now(); try {
        if (was === 'home') sleepHome(); else rest(now()); R.renderLists?.dispose?.(); S.now = name; await breath(); if (name === 'home') await wakeHome(); else await rise(all.get(name));
        const roots = name === 'home' ? homeObjs() : [all.get(name).root]; await upload(roots); place(at, yaw);
        if (!boot) { try { if (!warmed.has(name)) await R.compileAsync(G.scene, G.camera); rehearse(G, S.mods, SPOTS[name], roots); } catch (e) { err('rehearsal ' + name, e); } } if (!boot || name !== 'home') warmed.add(name); if (boot) warmed.delete('home');
        G.sky?.shadowDirty?.(); if (R.shadowMap) R.shadowMap.needsUpdate = true; if (!boot) S.render?.(); // vertex data goes in now, not in the first visible frame
      } finally { S.busy = false; } S.last = { name, prepare: Math.round(t1 - t0), change: Math.round(performance.now() - t1) }; if (G.governor) G.governor.hold = Math.max(G.governor.hold || 0, 1.5); ev.emit('stage', { now: name, was });
    } else place(at, yaw); return all.get(name) || null;
  }
  function place(at, yaw) { if (!at || !G.player?.teleport) return; const c = typeof at === 'string' ? L2.checkpoint(at) || L2.startOf(at) : null, [x, y, z] = c ? [c.x, c.y ?? undefined, c.z] : at; G.player.teleport(x, y ?? undefined, z, yaw ?? c?.yaw ?? Math.PI); G.player.recovering = 0; G.cam?.snap?.(); }

  const S = G.stages = { now: 'home', busy: false, core: null, last: null, stats, mods: [], render: null, spots: SPOTS, prepare, go, code,
    get: n => all.get(n) || null, get stage() { return now(); }, get clock() { return now()?.clock || 0; }, state: n => n === 'home' ? (S.now === 'home' ? 'awake' : 'ready') : all.get(n)?.state || 'none',
    /** any far beat of layout2.BEATS2: the right stage, and him at its first checkpoint. For tests and as a fallback for the story */
    async startAt(beat, o) { const c = L2.checkpoint(beat) || L2.startOf(beat); if (!c) return false; const fl = beat === 'flight', q = fl && L2.RAIL.at(L2.FLIGHT.curtain, { x: 0, y: 0, z: 0 }); await go(fl ? 'flight' : c.stage, { at: fl ? [q.x, q.y, q.z] : c.id, ...o }); return true; },
    async wake(n) { await go(n); }, async sleep(n) { if (S.now === n && n !== 'home') await go('home'); },
    loadCore, // additive (mechanics): env, mechanics and fauna without a far stage, for a journey that is taken up again at dawn
    rehearsed(n) { warmed.add(n); } };
  // ---------- when the line is bad ----------
  // The curtain says so after 15 s, and a touch asks for everything again. Nobody has to touch: the requests go on by themselves (core/assets.js, core/code.js)
  let wait = 0, sign = null, tapped = 0; const say = t => {
    if (!G.ready) { const v = window.__veil; if (v && t) v.label = t; return; } if (!t) { if (sign) { sign.remove(); sign = null; } return; }
    if (!sign) { sign = document.createElement('p'); sign.setAttribute('role', 'status'); (document.querySelector('#stage') || document.body).append(sign); } const w = G.ui?.white > 0.5; sign.style.cssText = `position:absolute;left:0;right:0;bottom:17%;margin:0;z-index:40;text-align:center;pointer-events:none;font:500 18px/1.4 var(--serif,Georgia,serif);color:${w ? '#6d5226' : '#d9cfc0'}`; sign.textContent = t; };
  addEventListener('pointerdown', () => { if (wait >= 15 && net.ill) { tapped = 3; say('Asking again'); net.nudge(); } }, true);
  setInterval(() => { if (document.hidden) return; if (!(asked || S.busy || G.story?.waiting) || !net.ill && !net.loading) { if (wait) { wait = 0; say(''); } return; } if (++wait < 15 || tapped-- > 0) return; tapped = 0; say(net.ill ? 'The path is slow. Touch to try again.' : 'The path is long, but it is coming.'); }, 1000);
  const each = (f, a, b) => { if (core) run(core, f, a, b); const s = now(); if (s?.awake) run(s, f, a, b); };
  return {
    update(dt, t) { if (rest0 && S.now === 'home' && !S.busy && G.player && (G.player.pos.z > -494 || G.player.pos.y < 56)) wholeHome(); const s = now(); if (s?.awake) { s.clock += dt; s.solids?.tick(s.clock); } if (core) core.clock += dt; each('update', dt, t); if (G.story?.beat === 'dev' && s && G.zone) { const z = G.zone(); if (z !== zone) { zone = z; ev.emit('zone', z); } } }, // tests without a story still hear where he is
    lateUpdate(dt, t) { each('lateUpdate', dt, t); }, endFrame() { each('endFrame'); },
    resize(w, h) { if (core) run(core, 'resize', w, h); for (const s of all.values()) run(s, 'resize', w, h); },
  };
}
