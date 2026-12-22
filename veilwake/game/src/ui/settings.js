// Settings live behind one small icon. Sliders are hand rolled: native range inputs misbehave inside a rotated stage on iOS.
import { ICON } from './icons.js';
const KEY = 'veilwake.settings', DEF = { vol: 0.9, sens: 1, invert: false, swap: false, haptics: true, detail: '' }; // detail: only what the player picked himself, quality: what is running now
export function loadSettings() { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; } }
export function makePanel(G, root, set, T, press) {
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...set, quality: undefined })); } catch { /* private mode */ } };
  const e = document.createElement('div'); e.className = 'panel'; set.quality = G.quality.name;
  const slider = (k, label, a, b) => `<label class="row"><span>${label}</span><div class="slide" data-k="${k}" data-a="${a}" data-b="${b}"><i></i><b></b></div></label>`, sw = (k, label) => `<div class="row"><span>${label}</span><button class="sw" role="switch" data-k="${k}" aria-label="${label}"><b></b></button></div>`;
  e.innerHTML = `<div class="sheet"><header><h3>Settings</h3><button class="x" aria-label="Close">${ICON.close}</button></header><p class="goal"><svg viewBox="0 0 12 12"><path d="M6 .5 8 6 6 11.500 4 6Z" fill="currentColor"/></svg><span></span><em></em></p><div class="cols"><div>${slider('vol', 'Sound', 0, 1)}${slider('sens', 'Camera speed', 0.4, 2)}<div class="row"><span>Detail</span><div class="seg">${['low', 'med', 'high'].map((q, i) => `<button data-q="${q}">${['Light', 'Balanced', 'Full'][i]}</button>`).join('')}</div></div></div><div>${sw('invert', 'Invert look')}${sw('swap', 'Left-handed')}${sw('haptics', 'Haptics')}</div></div><footer><button class="back">Return to the last light</button></footer></div>`;
  root.append(e); const $ = s => e.querySelector(s), $$ = s => [...e.querySelectorAll(s)]; let open = false;
  function apply() {
    root.classList.toggle('swap', !!set.swap); if (G.cam) G.cam.invertY = !!set.invert; G.audio?.setVolume?.(set.vol); T.measure();
    for (const s of $$('.slide')) { const a = +s.dataset.a, b = +s.dataset.b; s.style.setProperty('--k', (set[s.dataset.k] - a) / (b - a)); }
    for (const s of $$('.sw')) s.setAttribute('aria-checked', !!set[s.dataset.k]); for (const s of $$('.seg button')) s.classList.toggle('on', s.dataset.q === set.quality);
  }
  function quality(q) { const old = set.quality; set.quality = q; if (G.post?.setQuality) G.post.setQuality(q); else G.post?.scaleRes?.(({ low: 0.68, med: 0.84, high: 1 })[q] / ({ low: 0.68, med: 0.84, high: 1 })[old]); }
  for (const s of $$('.slide')) {
    let id = null; const at = ev => { const r = s.getBoundingClientRect(), p0 = G.toStage(r.left, r.top), p1 = G.toStage(r.right, r.bottom), p = G.toStage(ev.clientX, ev.clientY), x0 = Math.min(p0.x, p1.x) + 11, x1 = Math.max(p0.x, p1.x) - 11, k = Math.max(0, Math.min(1, (p.x - x0) / (x1 - x0))), a = +s.dataset.a, b = +s.dataset.b; set[s.dataset.k] = a + (b - a) * k; apply(); };
    s.addEventListener('pointerdown', ev => { ev.stopPropagation(); id = ev.pointerId; try { s.setPointerCapture(id); } catch { /* synthetic */ } at(ev); }); s.addEventListener('pointermove', ev => { if (ev.pointerId === id) at(ev); }); for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, () => { id = null; save(); });
  }
  for (const s of $$('.sw')) press(s, () => { set[s.dataset.k] = !set[s.dataset.k]; T.buzz(8); apply(); save(); });
  for (const s of $$('.seg button')) press(s, () => { set.detail = s.dataset.q; quality(s.dataset.q); apply(); save(); });
  press($('.x'), () => toggle(false)); press($('.back'), () => { toggle(false); G.story?.respawn?.(true); }); e.addEventListener('click', ev => { if (ev.target === e) toggle(false); }); e.addEventListener('pointerdown', ev => ev.stopPropagation());
  G.ev.on('visible', v => { if (v && open) G.paused = true; });
  function toggle(on = !open) { if (on === open) return; open = on; T.releaseAll(); e.classList.toggle('on', on); G.paused = on || document.hidden; G.audio?.duck?.(on); G.audio?.pause?.(on); if (on) { apply(); const g = G.ui?.goal, m = G.ui?.marks; $('.goal').classList.toggle('on', !!g); $('.goal span').textContent = g || ''; $('.goal em').textContent = m ? `${m.filter(Boolean).length} of 3 awake` : ''; } else { save(); G.ui?.recall?.(); } }
  if (set.detail && set.detail !== G.quality.name && !G.params.quality && !G.lighter) G.ev.once('ready', () => { quality(set.detail); apply(); }); // after a lost graphics context the lighter level wins
  apply(); G.ev.once('ready', apply);
  return { toggle, get open() { return open; }, apply };
}
