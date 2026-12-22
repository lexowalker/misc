// Unified input. Touch widgets live in ui/touch.js and write into G.input. Keyboard + mouse here for desktop.
export async function init(G) {
  const I = G.input = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, jump: false, jumpHeld: false, attune: false, any: false, touch: false, _tm: { x: 0, y: 0 }, _tj: false, locked: false };
  const k = {}; const down = e => { if (e.repeat) return; k[e.code] = 1; I.any = true; if (e.code === 'Space') { I.jump = true; e.preventDefault(); } if (e.code === 'KeyE') I.attune = true; };
  addEventListener('keydown', down); addEventListener('keyup', e => { k[e.code] = 0; }); addEventListener('blur', () => { for (const c in k) k[c] = 0; });
  let drag = null; G.canvas.addEventListener('mousedown', e => { drag = e; }); addEventListener('mouseup', () => { drag = null; });
  addEventListener('mousemove', e => { if (drag) { I.look.dx += e.movementX; I.look.dy += e.movementY; } });
  return {
    update() { const x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), l = Math.hypot(x, y) || 1; I.move.x = x ? x / l : I._tm.x; I.move.y = y ? y / l : I._tm.y; if (!x && y) I.move.x = I._tm.x; I.jumpHeld = !!k.Space || I._tj; },
    endFrame() { I.look.dx = I.look.dy = 0; I.jump = I.attune = I.any = false; },
  };
}
