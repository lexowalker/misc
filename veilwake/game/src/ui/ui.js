// HUD, title, subtitles, cinematics chrome, menus. All waits run on sim time (update), so time-accelerated tests behave like play.
// Promises returned here also carry a synchronous `.done` / `.value`, which the story scheduler polls.
import { ICON } from './icons.js';
import { makeTouch } from './touch.js';
import { makePanel, loadSettings } from './settings.js';
export function deferred() { let r; const p = new Promise(f => { r = f; }); p.done = false; p.value = undefined; p.resolve = v => { if (p.done) return; p.done = true; p.value = v; r(v); }; return p; }
export async function init(G) {
  const root = document.querySelector('#ui'), el = (cls, html = '', parent = root) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; parent.append(e); return e; };
  root.innerHTML = '';
  const set = loadSettings(), coarse = matchMedia('(pointer:coarse)').matches;
  const T = makeTouch(G, root, set);
  const hint = el('hint'), barT = el('bar top'), barB = el('bar bot');
  const hud = el('hud', `<div class="obj"><svg viewBox="0 0 12 12"><path d="M6 .5 8 6 6 11.500 4 6Z" fill="currentColor"/></svg><span></span></div><div class="stones"><i></i><i></i><i></i></div><div class="mote">${ICON.mote}<span></span></div>`);
  const obj = hud.querySelector('.obj'), objT = obj.lastChild, stonesE = hud.querySelector('.stones'), mote = hud.querySelector('.mote'), moteT = mote.lastChild;
  const gear = document.createElement('button'); gear.className = 'gear'; gear.setAttribute('aria-label', 'Settings'); gear.innerHTML = ICON.settings; root.append(gear);
  const sub = el('sub', '<b></b><p></p>'), subW = sub.firstChild, subT = sub.lastChild;
  const card = el('card', '<small></small><hr><h2></h2>'), choices = el('choices'), toastE = el('toast');
  const skip = el('skip', '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><circle class="k" cx="16" cy="16" r="13" pathLength="100"/></svg><span>Hold to skip</span>'), skipK = skip.querySelector('.k'), glint = el('glint', '<i></i><b></b>'); root.insertBefore(glint, hint);
  const black = el('black'); let title = null, end = null;

  // ---- small sim-time timers and the black fade
  const timers = new Map(), after = (k, s, f) => timers.set(k, { s, f });
  const fade = { v: 0, from: 0, to: 0, t: 0, d: 0, p: null }; let shownFade = -1;
  const press = (b, f) => { b.addEventListener('click', e => { e.stopPropagation(); f(e); }); b.addEventListener('pointerdown', e => e.stopPropagation()); return b; };
  let controls = false, cine = false, answering = false; const refresh = () => { T.setMode(cine ? 'cine' : answering ? 'answer' : controls ? 'play' : 'off'); root.classList.toggle('play', controls && !cine && !answering); root.classList.toggle('cine', cine); root.classList.toggle('answer', answering); };

  // ---- contextual gesture hints. Each is shown until the gesture is actually performed.
  const did = new Set(), H = { kind: null, t: 0, acc: 0, look0: 0 };
  const KEYS = { move: 'W A S D', look: 'Drag', jump: 'Space', jump2: 'Space', glide: 'Space', wind: 'Space', attune: 'E' };
  const TXT = { move: 'Move', look: 'Look around', jump: 'Tap to jump', jump2: 'Tap again in the air', glide: 'Jump, then hold to glide', wind: 'Glide into the rising wind', attune: 'Open your hand', answer: 'Hold' };
  function showHint(kind) {
    if (kind === H.kind) return; if (kind && did.has(kind) && kind !== 'answer') return;
    H.kind = kind; H.t = 0; H.acc = 0; H.look0 = T.lookPx; hint.classList.remove('on'); if (!kind) return;
    hint.className = `hint ${kind === 'jump2' ? 'jump two' : kind === 'wind' ? 'glide wind' : kind}`; const label = !coarse && KEYS[kind] ? `${TXT[kind]} <i>${KEYS[kind]}</i>` : TXT[kind];
    hint.innerHTML = kind === 'move' ? `<div class="g"><svg class="path" viewBox="0 0 140 140"><circle cx="70" cy="70" r="46"/><path d="M70 12l-6 8h12zM70 128l-6-8h12zM12 70l8-6v12zM128 70l-8-6v12z"/></svg>${ICON.thumb}</div><span>${label}</span>`
      : kind === 'look' ? `<div class="g"><svg class="path" viewBox="0 0 140 140"><path d="M22 84c26-16 70-16 96 0"/><path d="M22 84l11-1-5 9zM118 84l-11-1 5 9z"/></svg>${ICON.thumb}</div><span>${label}</span>`
      : `<div class="g"><s></s><s></s>${ICON.thumb}</div><span>${label}</span>`;
    void hint.offsetWidth; hint.classList.add('on');
  }
  const done = kind => { did.add(kind); if (H.kind === kind) { hint.classList.add('ok'); H.kind = null; after('hint', 0.5, () => { if (!H.kind) hint.classList.remove('on', 'ok'); }); G.ev.emit('hint', kind); } };
  G.ev.on('jump', e => { done('jump'); if ((e?.n ?? e) === 2) done('jump2'); }); G.ev.on('glide', on => { if (on) H.glide = true; else H.glide = false; }); G.ev.on('pulse', () => done('attune'));

  G.ev.on('mote', m => { const n = m?.count ?? m ?? G.stats.motes, tot = m?.total ?? G.stats.motesTotal; moteT.textContent = tot ? `${n} / ${tot}` : n; mote.classList.remove('pop'); void mote.offsetWidth; mote.classList.add('on', 'pop'); after('mote', 3.2, () => mote.classList.remove('on')); });

  const ui = G.ui = {
    settings: set, touch: T, deferred, did,
    get attuneHeld() { return T.attuneHeld || keyE; },
    letterbox(on) { root.classList.toggle('bars', !!on); },
    fade(to, secs = 0.8) { fade.p?.resolve(); const p = deferred(); if (secs <= 0) { fade.v = fade.to = to; fade.d = 0; p.resolve(); return p; } Object.assign(fade, { from: fade.v, to, t: 0, d: secs, p }); return p; },
    get skipOn() { return skipT > 0; },
    subtitle(who, text) { if (text == null) { sub.classList.remove('on'); return; } subW.textContent = who || ''; subW.className = who === 'Caelith' ? 'me' : ''; subT.textContent = text; sub.classList.remove('on'); void sub.offsetWidth; sub.classList.add('on'); },
    objective(text, secs = 7) { goal = text || ''; if (!text) { obj.classList.remove('on'); return; } objT.textContent = text; obj.classList.remove('on'); void obj.offsetWidth; obj.classList.add('on'); after('obj', secs, () => obj.classList.remove('on')); },
    recall(secs = 5) { if (goal && !cine && !answering) ui.objective(goal, secs); }, // the goal once more: after a pause, a fall, or a tap on the corner
    get goal() { return goal; },
    // the three Songstones as marks that fill while they wake. list: [bool, bool, bool] or null
    stones(list) { marks = list; stonesE.classList.toggle('on', !!list); if (list) list.forEach((v, i) => stonesE.children[i].classList.toggle('lit', !!v)); },
    get marks() { return marks; },
    // a soft light at the edge of the picture toward something out of view. x, y in stage pixels, a: angle outward
    glint(on, x = 0, y = 0, a = 0, colour = '') { if (on !== glintOn) { glintOn = on; glint.classList.toggle('on', on); } if (!on) return; if (colour !== glintC) { glintC = colour; glint.style.color = colour; } glint.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${a.toFixed(3)}rad)`; },
    hint: showHint,
    // options {onTap, onSkip}. A tap brings up the small Skip control and is passed on to onTap. Only holding that control for a second skips. The first 1.5 s of a scene ignore every finger
    cinematic(on, o = {}) { cine = !!on; cineT = 0; skipT = 0; T.onTap = on ? () => { if (cineT < 1.5) return; if (T.onHold) { skipT = 3.4; skip.classList.add('on'); } o.onTap?.(); } : null; T.onHold = o.onSkip || null; skip.classList.remove('on'); if (on) showHint(null); refresh(); },
    controls(on) { controls = !!on; if (!on) showHint(null); refresh(); },
    answer(on) { answering = !!on; if (on) { showHint('answer'); T.fill(0); } else if (H.kind === 'answer') showHint(null); refresh(); },
    answerFill(k) { T.fill(k); root.style.setProperty('--fill', k.toFixed(3)); },
    chapterCard(name = 'The Waking Gate', over = 'Chapter One', secs = 5) { const p = deferred(); card.querySelector('small').textContent = over; card.querySelector('h2').textContent = name; card.classList.remove('on'); void card.offsetWidth; card.classList.add('on'); after('card', secs, () => { card.classList.remove('on'); p.resolve(); }); return p; },
    choice(list, side = false) { const p = deferred(); choices.innerHTML = ''; choices.classList.toggle('side', side); list.forEach((c, i) => { const b = document.createElement('button'); b.textContent = c.label; b.dataset.id = c.id; b.style.setProperty('--i', i); if (c.quiet) b.className = 'quiet'; press(b, () => { if (p.done) return; T.buzz(10); G.audio?.play?.('ui_choice', { vol: 0.7 }); choices.classList.remove('on'); after('choices', 0.4, () => { choices.innerHTML = ''; }); p.resolve(c.id); }); choices.append(b); }); timers.delete('choices'); void choices.offsetWidth; choices.classList.add('on'); return p; },
    clearChoice() { choices.classList.remove('on'); choices.innerHTML = ''; },
    toast(text, secs = 3) { toastE.textContent = text; toastE.classList.add('on'); after('toast', secs, () => toastE.classList.remove('on')); },
    get prompt() { return H.kind; },
    // resolves 'new' or 'continue' synchronously inside the tap, so audio can unlock
    title({ canContinue = false } = {}) {
      const p = deferred(); title?.remove(); const L = (w, o) => [...w].map((c, i) => `<i style="--i:${o + i}">${c}</i>`).join('');
      title = el('title', `<div class="name" role="heading" aria-label="Veilwake"><span class="l">${L('VEIL', 0)}</span><u></u><span class="r">${L('WAKE', 4)}</span></div><div class="go">${canContinue ? '<button data-g="continue">Touch to continue</button><button data-g="new" class="quiet">Begin anew</button>' : '<button data-g="new">Touch to begin</button>'}</div>`);
      const go = v => { if (p.done) return; G.input.touch = true; try { G.audio?.unlock?.(); } catch { /* audio is optional */ } T.buzz(12); title.classList.add('open'); const t = title; after('title', 2.6, () => { t.remove(); if (title === t) title = null; }); p.resolve(v); };
      title.addEventListener('click', e => go(e.target.closest?.('button')?.dataset.g || (canContinue ? 'continue' : 'new')));
      ui._go = go; void title.offsetWidth; title.classList.add('on'); return p;
    },
    // resolves 'again' | 'free'
    endCard({ title: name = 'The Waking Gate', over = 'Chapter One', time = 0, motes = 0, total = 0 } = {}) {
      const p = deferred(), m = Math.floor(time / 60), s = String(Math.floor(time % 60)).padStart(2, '0'); end?.remove();
      end = el('end', `<small>${over}</small><h1>${name}</h1><hr><dl><div><dt>Time</dt><dd>${m}:${s}</dd></div><div><dt>Motes gathered</dt><dd>${motes}${total ? ` <em>of ${total}</em>` : ''}</dd></div></dl><nav><button data-e="again">Play again</button><button data-e="free">Free roam</button></nav>`);
      for (const b of end.querySelectorAll('button')) press(b, () => { if (p.done) return; T.buzz(10); const e = end; e.classList.remove('on'); end = null; after('end', 1, () => e.remove()); p.resolve(b.dataset.e); });
      void end.offsetWidth; end.classList.add('on'); return p;
    },
    hideAll() { mote.classList.remove('on'); this.stones(null); this.glint(false); this.subtitle(null); this.objective(null); this.clearChoice(); showHint(null); this.letterbox(false); cine = controls = answering = false; refresh(); title?.remove(); title = null; end?.remove(); end = null; card.classList.remove('on'); },
  };
  let goal = '', marks = null, glintOn = false, glintC = '', cineT = 0, skipT = 0; T.skipHit = p => { if (skipT <= 0) return false; const r = skip.getBoundingClientRect(), a = G.toStage(r.left, r.top), b = G.toStage(r.right, r.bottom); return p.x > Math.min(a.x, b.x) - 16 && p.x < Math.max(a.x, b.x) + 24 && p.y > Math.min(a.y, b.y) - 16 && p.y < Math.max(a.y, b.y) + 16; };
  T.onCorner = () => ui.recall(); G.ev.on('visible', v => { if (v) ui.recall(); });
  let keyE = false; addEventListener('keydown', e => { if (e.code === 'KeyE') keyE = true; if (e.code === 'Escape' && controls) panel.toggle(); if (cine && !e.repeat && ['Space', 'Enter'].includes(e.code)) T.onTap?.(); }); addEventListener('keyup', e => { if (e.code === 'KeyE') keyE = false; }); addEventListener('blur', () => { keyE = false; });
  const panel = ui.panel = makePanel(G, root, set, T, press); press(gear, () => panel.toggle(true));
  refresh();

  let lastHold = -1;
  return {
    resize() { T.releaseAll(); T.measure(); },
    update(dt) {
      T.update(dt);
      for (const [k, t] of timers) { t.s -= dt; if (t.s <= 0) { timers.delete(k); t.f(); } }
      if (fade.d > 0) { fade.t += dt; const k = Math.min(1, fade.t / fade.d); fade.v = fade.from + (fade.to - fade.from) * k * k * (3 - 2 * k); if (k >= 1) { fade.d = 0; const p = fade.p; fade.p = null; p?.resolve(); } }
      if (fade.v !== shownFade) { shownFade = fade.v; black.style.opacity = fade.v.toFixed(3); black.style.visibility = fade.v > 0.002 ? 'visible' : 'hidden'; }
      if (cine) cineT += dt; if (skipT > 0) { if (T.holding > 0) skipT = Math.max(skipT, 1.2); if ((skipT -= dt) <= 0) skip.classList.remove('on'); }
      const h = T.onHold ? Math.min(1, T.holding) : 0; if (h !== lastHold) { lastHold = h; skipK.style.strokeDashoffset = 100 - h * 100; }
      const I = G.input; // hint completion
      if (H.kind) { H.t += dt; if (H.kind === 'move') { if (Math.hypot(I.move.x, I.move.y) > 0.35) H.acc += dt; if (H.acc > 0.7) done('move'); } else if (H.kind === 'look') { if (T.lookPx - H.look0 > 150 || (H.acc += Math.abs(I.look.dx)) > 150) done('look'); } else if (H.kind === 'wind') { if (G.player?.gliding && G.player.inLift) H.acc += dt; if (H.acc > 0.5) done('wind'); } else if (H.kind === 'glide') { if (H.glide && I.jumpHeld) H.acc += dt; if (H.acc > 0.6) done('glide'); } }
      else if (H.glide && I.jumpHeld && !did.has('glide')) { H.acc += dt; if (H.acc > 1.5) did.add('glide'); }
    },
  };
}
