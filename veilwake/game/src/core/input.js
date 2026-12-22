// Unified input. Touch widgets live in ui/ and write into G.input (_tm stick, look.dx/dy, jump/_tj, attune). Keyboard, mouse and gamepad here.
// move: x right, y forward, length 0..1 (analog). jump and attune are edge flags, cleared at the end of every sim step. locked mutes gameplay input.
export async function init(G) {
  const I = G.input = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, jump: false, jumpHeld: false, attune: false, attuneHeld: false, any: false, touch: false, _tm: { x: 0, y: 0 }, _tj: false, locked: false };
  const k = {}, down = e => { if (e.repeat) return; k[e.code] = 1; I.any = true; if (e.code === 'Space') { I.jump = true; e.preventDefault(); } if (e.code === 'KeyE') I.attune = true; };
  const clear = () => { for (const c in k) k[c] = 0; I._tm.x = I._tm.y = 0; I._tj = false; };
  addEventListener('keydown', down); addEventListener('keyup', e => { k[e.code] = 0; }); addEventListener('blur', clear); G.ev?.on('visible', v => { if (!v) clear(); });
  let drag = false; G.canvas?.addEventListener('mousedown', () => { drag = true; }); addEventListener('mouseup', () => { drag = false; });
  addEventListener('mousemove', e => { if (drag) { I.look.dx += e.movementX; I.look.dy += e.movementY; } });
  // optional game controller (a phone clip-on pad works too). Guarded: some sandboxes throw on getGamepads
  let padOn = false, b0 = false, b2 = false; addEventListener('gamepadconnected', () => { padOn = true; }); addEventListener('gamepaddisconnected', () => { padOn = false; padJ = false; pmx = pmy = 0; });
  let padJ = false, pmx = 0, pmy = 0; const dz = v => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86;
  function pad(dt) {
    let g = null; try { for (const q of navigator.getGamepads()) if (q) { g = q; break; } } catch { padOn = false; } if (!g) return;
    pmx = dz(g.axes[0] || 0); pmy = -dz(g.axes[1] || 0); I.look.dx += dz(g.axes[2] || 0) * 640 * dt; I.look.dy += dz(g.axes[3] || 0) * 420 * dt;
    const j = !!g.buttons[0]?.pressed, a = !!(g.buttons[2]?.pressed || g.buttons[1]?.pressed); if (j && !b0) { I.jump = true; I.any = true; } if (a && !b2) { I.attune = true; I.any = true; } b0 = padJ = j; b2 = a;
  }
  return {
    update(dt) {
      if (padOn) pad(dt);
      let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      if (x || y) { const s = (k.ShiftLeft || k.ShiftRight ? 0.45 : 1) / Math.hypot(x, y); x *= s; y *= s; } else { x = I._tm.x + pmx; y = I._tm.y + pmy; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } }
      I.move.x = x; I.move.y = y; I.jumpHeld = !!k.Space || I._tj || padJ; I.attuneHeld = !!k.KeyE || b2 || !!G.ui?.touch?.attuneHeld;
      if (I.locked) { I.move.x = I.move.y = 0; I.jumpHeld = I.jump = I.attune = I.attuneHeld = false; }
    },
    endFrame() { I.look.dx = I.look.dy = 0; I.jump = I.attune = I.any = false; },
  };
}
