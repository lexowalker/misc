// Two thumb controls on one full-stage layer. The layer owns every pointer; buttons are only pictures that we hit test ourselves,
// so a drag that starts on a button can still turn the camera. All coordinates go through G.toStage (main.js may rotate the stage).
import { ICON } from './icons.js';
export const STICK_R = 58;
const DEAD = 0.05; // the player adds its own dead zone and response curve
export function makeTouch(G, root, set) {
  const I = G.input, ptr = new Map(), $ = (c, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; return e; };
  const layer = $('touch'), stick = $('stick', '<i></i><b></b>'), knob = stick.lastChild;
  const ring = r => `<svg class="ring" viewBox="0 0 100 100"><circle class="r0" cx="50" cy="50" r="${r}"/><circle class="r1" cx="50" cy="50" r="${r}" pathLength="100"/></svg>`;
  const bJ = $('btn jump', ring(48.5) + ICON.jump), bA = $('btn attune', ring(48) + ICON.attune), r1 = bA.querySelector('.r1');
  layer.append(stick, bJ, bA); root.append(layer);
  const B = [{ el: bJ, role: 'jump', x: 0, y: 0, r: 0 }, { el: bA, role: 'attune', x: 0, y: 0, r: 0 }];
  // mode: off | play | cine | answer
  let icon = null; const ICONS = { tether: ICON.tether, chime: ICON.chime, heart: ICON.heart };
  const T = { layer, buttons: B, mode: 'off', holding: 0, attuneHeld: false, stickOn: false, onTap: null, onHold: null, lookPx: 0, last: { x: 0, y: 0 } };
  function measure() { // button centres in stage space (depends on safe areas and handedness, so read it back from layout)
    for (const b of B) { const r = b.el.getBoundingClientRect(), p = G.toStage(r.left + r.width / 2, r.top + r.height / 2); b.x = p.x; b.y = p.y; b.r = Math.max(r.width, r.height) / 2 + 11; }
  }
  // a change of mode clears every input value but remembers the fingers still down: a thumb that rested on the stick through a scene steers again the moment play returns
  T.setMode = m => { if (m === T.mode) return; T.mode = m; for (const p of ptr.values()) { end(p, true); p.role = 'idle'; p.b = null; p.held = 9; } clear(); layer.dataset.mode = m; measure(); if (m === 'play') for (const p of ptr.values()) if (p.s ? !T.stickOn : buttonAt(p)) adopt(p); };
  function adopt(p) { // a finger that was already down: the stick keeps its old base, anything else starts where it is
    if (T.mode === 'answer') { p.role = 'btn'; p.b = B[1]; press(B[1], true); return; } if (T.mode !== 'play') return;
    const on = buttonAt(p); if (on) { if (on.role === 'attune') { p.role = 'btn'; p.b = on; on.el.classList.add('down'); T.attuneHeld = true; } return; } // a hand still held open goes on holding, without a new pulse. A resting jump thumb does not jump
    if (p.s || leftSide(p)) { if (T.stickOn) return; if (!p.s) base(p); plant(p); } else p.role = 'look';
  }
  const leftSide = p => set.swap ? p.x > G.size.w * 0.54 : p.x < G.size.w * 0.46, base = p => { const m = STICK_R + 6; p.s = { x: Math.max(m, Math.min(G.size.w - m, p.x)), y: Math.min(G.size.h - m * 0.7, p.y) }; };
  const plant = p => { p.role = 'stick'; T.stickOn = true; stick.style.transform = `translate(${p.s.x}px,${p.s.y}px)`; stick.classList.add('on'); setStick(p); };
  T.measure = measure;
  const buttonAt = p => { let best = null, bd = 1; for (const b of B) { if (T.mode === 'answer' && b.role !== 'attune') continue; const d = Math.hypot(p.x - b.x, p.y - b.y) / b.r; if (d < bd) { bd = d; best = b; } } return best; };
  const press = (b, on) => { b.el.classList.toggle('down', on); if (b.role === 'jump') { if (on) I.jump = true; I._tj = on; } else { if (on) I.attune = true; T.attuneHeld = on; } };
  function setStick(p) {
    const s = p.s; let dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    if (d > STICK_R * 1.3) { const k = (d - STICK_R * 1.3) / d; s.x += dx * k; s.y += dy * k; dx = p.x - s.x; dy = p.y - s.y; d = Math.hypot(dx, dy); stick.style.transform = `translate(${s.x}px,${s.y}px)`; } // leash: the base trails a far drag
    const c = Math.min(d, STICK_R), v = c / STICK_R, k = v < DEAD ? 0 : (v - DEAD) / (1 - DEAD), n = d || 1;
    I._tm.x = dx / n * k; I._tm.y = -dy / n * k; knob.style.transform = `translate(${dx / n * c}px,${dy / n * c}px)`;
  }
  function down(e) {
    if (T.mode === 'off') return; e.preventDefault(); try { layer.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const q = G.toStage(e.clientX, e.clientY), p = { x: q.x, y: q.y, x0: q.x, y0: q.y, t: e.timeStamp, role: 'look', b: null, turn: false, held: 0, far: 0, s: null }; T.last = q; I.any = true;
    const old = ptr.get(e.pointerId); if (old) end(old, true);
    if (T.mode === 'cine') { p.role = 'cine'; p.skip = !!T.skipHit?.(p); p.dead = !p.skip && !!buttonAt(p); if (!p.skip && leftSide(p) && e.pointerType !== 'mouse') base(p); } // the small Skip control is the only thing that skips. Fingers landing where the buttons were are leftovers of play
    else {
      const b = buttonAt(p), left = leftSide(p);
      if (b) { p.role = 'btn'; p.b = b; press(b, true); T.buzz(b.role === 'jump' ? 7 : 14); }
      else if (T.mode === 'answer') { p.role = 'btn'; p.b = B[1]; press(B[1], true); }
      else if (left && e.pointerType !== 'mouse' && !T.stickOn) { base(p); plant(p); }
    }
    ptr.set(e.pointerId, p);
  }
  function move(e) {
    let p = ptr.get(e.pointerId); if (!p) { if (e.pointerType !== 'touch' || T.mode !== 'play') return; const c = G.toStage(e.clientX, e.clientY); p = { x: c.x, y: c.y, x0: c.x, y0: c.y, t: e.timeStamp, role: 'idle', b: null, turn: false, held: 9, far: 0, s: null }; ptr.set(e.pointerId, p); } // a finger the page lost track of (a banner, a blur) and that never left the glass
    const q = G.toStage(e.clientX, e.clientY), dx = q.x - p.x, dy = q.y - p.y, dt = Math.max(4, e.timeStamp - p.t); p.x = q.x; p.y = q.y; p.t = e.timeStamp; p.far = Math.max(p.far, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (p.role === 'idle') return adopt(p);
    if (p.role === 'stick') return setStick(p);
    if (p.role === 'cine' || T.mode === 'answer') return;
    if (p.role === 'btn' && !p.turn) { if (Math.hypot(p.x - p.x0, p.y - p.y0) < 12) return; p.turn = true; return; }
    // light acceleration: slow drags are precise, flicks turn far
    const sp = Math.hypot(dx, dy) / dt, g = (0.82 + Math.min(0.85, sp * 0.55)) * set.sens; I.look.dx += dx * g; I.look.dy += dy * g; T.lookPx += Math.abs(dx) + Math.abs(dy);
  }
  function end(p, silent) {
    if (p.role === 'stick') { T.stickOn = false; I._tm.x = I._tm.y = 0; stick.classList.remove('on'); knob.style.transform = ''; }
    if (p.b) { let other = false; for (const o of ptr.values()) if (o !== p && o.b === p.b) other = true; if (!other) press(p.b, false); }
    if (p.role === 'cine' && !silent && !p.skip && !p.dead && p.held < 0.45 && p.far < 10) T.onTap?.();
    if ((p.role === 'stick' || p.role === 'look') && !silent && p.held < 0.3 && p.far < 9 && p.x0 < 210 && p.y0 < 76) T.onCorner?.(); // a tap on the corner where the goal was written brings it back
  }
  const up = silent => e => { const p = ptr.get(e.pointerId); if (p) { ptr.delete(e.pointerId); end(p, silent); } };
  function clear() { T.holding = 0; I._tj = false; T.attuneHeld = false; I._tm.x = I._tm.y = 0; }
  function releaseAll() { for (const [id, p] of [...ptr]) { ptr.delete(id); end(p, true); } clear(); }
  T.releaseAll = releaseAll;
  layer.addEventListener('pointerdown', down); layer.addEventListener('pointermove', move); layer.addEventListener('pointerup', up(false)); layer.addEventListener('pointercancel', up(true)); layer.addEventListener('lostpointercapture', up(true));
  // iOS: stop double tap zoom, the loupe and page bounce. Pointer events still arrive.
  for (const n of ['touchstart', 'touchmove']) layer.addEventListener(n, e => e.cancelable && e.preventDefault(), { passive: false });
  for (const n of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(n, e => e.preventDefault());
  addEventListener('blur', releaseAll); document.addEventListener('visibilitychange', () => document.hidden && releaseAll());
  // haptics: Vibration API where it exists, the switch-control tick on iOS 17.4+
  let tick = null; if (!navigator.vibrate && matchMedia('(pointer:coarse)').matches) { tick = document.createElement('label'); tick.className = 'tick'; tick.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.append(tick); }
  T.buzz = ms => { if (!set.haptics) return; try { navigator.vibrate ? navigator.vibrate(ms) : tick?.click(); } catch { /* not allowed */ } };
  let cd = -1, air = null;
  T.update = dt => {
    T.holding = 0; for (const p of ptr.values()) { p.held += dt; if (p.role === 'cine' && p.skip && p.far < 30) T.holding = Math.max(T.holding, p.held); }
    if (T.holding >= 1) { const f = T.onHold; releaseAll(); f?.(); }
    const c = Math.round((G.player?.attuneCooldown || 0) * 50) / 50; if (T.mode === 'play' && c !== cd) { cd = c; r1.style.strokeDashoffset = c * 100; bA.classList.toggle('wait', c > 0.02); }
    const a = !!(G.player && !G.player.grounded); if (a !== air) { air = a; bJ.classList.toggle('air', a); }
  };
  // the picture on the attune button follows what a press will do now: null | tether | chime | heart | statue | hold | give
  T.attuneIcon = m => { const k = ICONS[m] ? m : ''; bA.classList.toggle('call', !!m); if (k === icon) return; icon = k; const t = document.createElement('div'); t.innerHTML = ICONS[k] || ICON.attune; const n = t.firstChild; n.classList.add('new'); bA.lastChild.replaceWith(n); bA.dataset.icon = k; };
  T.fill = k => { r1.style.strokeDashoffset = 100 - k * 100; cd = -1; };
  return T;
}
