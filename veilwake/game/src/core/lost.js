// iOS drops the WebGL context of heavy pages. Three cannot rebuild a world this size, so say it kindly, reload, and come back to the last checkpoint.
// The save travels in the address (#veil=...) because storage may be blocked inside the artifact frame.
export const back = (() => { try { const m = location.hash.match(/veil=([^&]+)/); if (!m) return null; const v = JSON.parse(decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search); return v; } catch { return null; } })(); // {n: losses, t, q: detail level it happened at, save}
export function watch(G) {
  let gone = false;
  G.canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (gone) return; gone = true; G.paused = true; G.lost = true; try { G.audio?.pause?.(true); } catch { /* silent already */ }
    let save = null; try { save = G.story?.snapshot?.() || JSON.parse(localStorage.getItem('veilwake.save') || 'null'); } catch { /* storage blocked */ } if (save && ['title', 'intro', 'end', 'dev'].includes(save.beat)) save = null;
    const again = back && Date.now() - back.t < 120000, n = again ? back.n + 1 : 1, d = document.createElement('div'); d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;background:#04060b;color:#f3ead8;font:500 22px/1.4 var(--serif,Georgia,serif)'; const p = document.createElement('p'); d.append(p); document.body.append(d);
    if (G.size.rotated) d.style.cssText += ';inset:auto;left:0;top:0;width:100vh;height:100vw;transform-origin:0 0;transform:translate(100vw,0) rotate(90deg)';
    const go = () => { try { location.hash = 'veil=' + encodeURIComponent(JSON.stringify({ n, t: Date.now(), q: G.quality.name, save })); } catch { /* plain reload */ } location.reload(); };
    if (n > 2) { p.textContent = 'The light keeps slipping away. Close a few other apps, then touch to return.'; d.addEventListener('click', go); } else { p.textContent = 'The light slipped away for a moment. Returning to your last step.'; setTimeout(go, 1600); }
  });
}
