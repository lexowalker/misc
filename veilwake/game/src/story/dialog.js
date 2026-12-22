// Spoken lines: queue, subtitles, voice, choices. Timing runs on sim time (audio manifest durations, else a reading-speed estimate).
export const LINES = {}; const L = (id, who, text) => { LINES[id] = { who, text }; };
L('n01', 'ORUN', 'There is a door at the end of the world. It has been shut so long, we forgot it was a door.');
L('n02', 'ORUN', 'Tonight, it remembered.');
L('n03', 'ORUN', 'The stars have begun to lean toward it. The old trees will not sleep. And something on the other side is knocking. Gently. The way one knocks at a house where someone may be ill.');
L('n04', 'ORUN', 'Caelith. Blood of the sun, child of a people who burned themselves to stay warm. Wake up.');
L('h01', 'CAELITH', 'Who\'s there?');
L('g01', 'ORUN', 'Good. You can hear me. Then there is still time. Follow the lanterns. I lit them for you a long while ago.');
L('g02', 'ORUN', 'The wood is afraid tonight. Walk kindly.');
L('h02', 'CAELITH', 'What was that?');
L('g03', 'ORUN', 'Do you feel it? That was the first hinge.');
L('g04', 'ORUN', 'Ah. One of them has slipped through already. So small. Do not draw your fire. Open your hand.');
L('h03', 'CAELITH', 'Easy. Easy now. I won\'t hurt you.');
L('g05', 'ORUN', 'You see? You did not conquer it. You listened, and it came.');
L('h04', 'CAELITH', 'I\'ve never seen it like this.');
L('f01', 'ORUN', 'The Lumen Fen. Every light you see here is a kind of breathing.');
L('f02', 'ORUN', 'Three stones once held the sky in tune. They have fallen silent. Wake them, and the way up to me will open.');
L('f03', 'ORUN', 'One. Hear how the water answers.');
L('f04', 'ORUN', 'Two. The sky-grazers remember this song. Look up.');
L('f05', 'ORUN', 'Three. Now the marsh will carry you. Step into the light.');
L('f06', 'ORUN', 'Your people once fell from the sun. Falling is only flying that has not been taught. Hold on to the air.');
L('i01', 'ORUN', 'The land is coming apart because it is being pulled toward a meeting. Climb, Caelith. I am turning as fast as I can.');
L('i02', 'ORUN', 'I have held the two worlds a hand\'s breadth apart for ninety years. I am very tired, and very glad you are here.');
L('s01', 'ORUN', 'Stand in the circle. Do not mind the turning. If I stop, we have perhaps as long as a song.');
L('s02', 'ORUN', 'There. I have stopped.');
L('s03', 'ORUN', 'You expected an invasion. So does every city with a wall. But listen to me. They are not invading. They are arriving.');
L('q1', 'CAELITH', 'What are they?');
L('a1', 'ORUN', 'Older than the sun your blood remembers. They have never met a thing that can die. They do not know yet that we break.');
L('q2', 'CAELITH', 'Can the gate be closed?');
L('a2', 'ORUN', 'I closed it for ninety years. It cost a little more of me each time around. No. A door can be held, but a dawn cannot.');
L('q3', 'CAELITH', 'Why me?');
L('a3', 'ORUN', 'Because you know what hunger did to your people, and you still opened your hand to a frightened thing in the dark. Two realms are about to meet. Someone must be the first word between them.');
L('s04', 'ORUN', 'When the first one steps through, it will speak in light. It will be too loud. Do not run, and do not burn. Answer it.');
L('s05', 'ORUN', 'Go to the edge. It is time.');
L('z01', 'ORUN', 'The last hinge.');
L('z02', 'ORUN', 'Stand. Breathe. It is looking for you.');
L('h08', 'CAELITH', 'I\'m here. We\'re here.');
L('z03', 'ORUN', 'The little one. Oh. It was never lost. It was sent ahead to see who we were.');
L('z04', 'ORUN', 'And you opened your hand.');
L('z05', 'ORUN', 'This is how an age begins. Not with a war. With a greeting.');

// Parts of recorded lines, said again when they are needed: clip, from second, to second
LINES.f02b = { who: 'ORUN', text: 'Wake them, and the way up to me will open.', clip: 'f02', from: 6.45 };
LINES.s03a = { who: 'ORUN', text: 'You expected an invasion. So does every city with a wall. But listen to me.', clip: 's03', from: 0, to: 6.2 };
LINES.s03b = { who: 'ORUN', text: 'They are not invading. They are arriving.', clip: 's03', from: 6.4 };
LINES.f06b = { who: 'ORUN', text: 'Falling is only flying that has not been taught. Hold on to the air.', clip: 'f06', from: 2.78 };
// Where each subtitle page begins in the recording (seconds), measured from the pauses in the voice
const CUTS = { n03: [5.95, 10.05], g01: [6.75], g04: [6.95], f02: [6.45], f06: [6.4], i01: [7.2], i02: [5.6], s03: [6.45], a1: [7.05], a2: [8.07], a3: [7.67], s04: [6.05] };
// Break a long line into subtitle pages at sentence ends, about 90 characters each, timed by the table above, else by length.
function pages(text) { const out = []; let cur = ''; for (const s of text.match(/[^.?!]+[.?!]+\s*/g) || [text]) { if (cur && (cur + s).length > 92) { out.push(cur.trim()); cur = s; } else cur += s; } if (cur.trim()) out.push(cur.trim()); return out; }

export async function init(G) {
  let man = null; try { man = (await G.assets?.manifest?.())?.audio || null; } catch { /* no manifest */ }
  const durOf = id => { const l = LINES[id], c = l?.clip || id, a = man?.[c]; return a?.dur ? (l?.to || a.dur) - (l?.from || 0) : 0; };
  const est = t => t.length * 0.062 + 1.2;
  const q = []; let cur = null, gap = 0, seq = 0;
  // a line handle is a Promise (resolves true when heard, false when dropped) with a synchronous .done
  function say(id, { prio = 1, stale = 0, voice = true } = {}) {
    let r; const l = LINES[id], h = new Promise(f => { r = f; }); h.done = false; h.finish = ok => { if (!h.done) { h.done = true; r(ok); } };
    if (!l) { h.finish(false); return h; }
    const it = { id, who: l.who, text: l.text, prio, stale, voice, h, wait: 0, n: seq++ };
    if (prio > 1) for (let i = q.length - 1; i >= 0; i--) if (q[i].prio < prio && q[i].stale) { q[i].h.finish(false); q.splice(i, 1); } // a story line pushes stale chatter out
    let i = q.length; while (i > 0 && q[i - 1].prio < prio) i--; q.splice(i, 0, it); return h;
  }
  function begin(it) {
    const d = durOf(it.id); cur = it; it.t = 0; it.pages = pages(it.text); const tot = it.pages.reduce((s, p) => s + p.length + 14, 0); let a = 0; const span = d || est(it.text) - 0.4;
    it.at = it.pages.map(p => { const s = a; a += (p.length + 14) / tot * span; return s; }); if (d && CUTS[it.id]?.length === it.pages.length - 1) CUTS[it.id].forEach((v, i) => { it.at[i + 1] = v; }); it.dur = d ? d + 0.15 : est(it.text); it.pg = -1; it.known = !!d;
    const p = it.voice ? G.audio?.voice?.(LINES[it.id].clip || it.id, { at: LINES[it.id].from || 0 }) : null; it.v = p; p?.then?.(r => { if (cur === it && !it.known && r != null && it.t > 0.5) it.dur = Math.min(it.dur, it.t + 0.15); }); // no manifest duration: trust the clip end
    G.audio?.duck?.(true); G.ev.emit('line', it.id);
  }
  const name = who => who === 'CAELITH' ? 'Caelith' : D.metOrun ? 'Orun' : 'A distant voice';
  function end(ok) { const it = cur; cur = null; gap = 0.32; G.audio?.stopVoice?.(); it.h.finish(ok); }
  const D = G.dialog = {
    lines: LINES, metOrun: false, say, dur: id => durOf(id) || est(LINES[id]?.text || ''),
    queue(ids, o) { let h; for (const id of ids) h = say(id, o); return h; },
    stop() { for (const it of q.splice(0)) it.h.finish(false); if (cur) end(false); gap = 0; G.ui?.subtitle?.(null); G.audio?.duck?.(false); },
    trim() { for (let i = q.length - 1; i >= 0; i--) if (q[i].prio < 3) q.splice(i, 1)[0].h.finish(false); }, // forget chatter that has not started
    // next subtitle page, or the end of the line when it was the last. The voice goes along
    skip() { if (!cur || cur.t < 0.15) return false; const n = cur.pg + 1; if (cur.pg >= 0 && n < cur.at.length) { const it = cur; it.t = it.at[n]; it.v = null; if (it.voice) G.audio?.voice?.(LINES[it.id].clip || it.id, { at: (LINES[it.id].from || 0) + it.at[n] }); } else { end(true); gap = 0.05; } return true; },
    get pageTime() { return cur ? cur.t - (cur.at[Math.max(0, cur.pg)] || 0) : 9; }, // how long the words on screen have been there
    choose(list) { return G.ui?.choice ? G.ui.choice(list) : Object.assign(Promise.resolve(list[0].id), { done: true, value: list[0].id }); },
    get page() { return cur ? Math.max(0, cur.pg) : -1; }, get lineTime() { return cur ? cur.t : 0; },
    get speaking() { return cur?.id || null; }, get busy() { return !!cur || q.length > 0; },
  };
  return {
    update(dt) {
      if (cur) {
        cur.t += dt; let k = cur.at.length - 1; while (k > 0 && cur.at[k] > cur.t) k--; if (k !== cur.pg) { cur.pg = k; G.ui?.subtitle?.(name(cur.who), cur.pages[k]); }
        if (cur.t >= cur.dur) end(true);
      } else {
        if (gap > 0) { gap -= dt; if (gap <= 0 && !q.length) { G.ui?.subtitle?.(null); G.audio?.duck?.(false); } }
        for (let i = q.length - 1; i >= 0; i--) { const it = q[i]; it.wait += dt; if (it.stale && it.wait > it.stale) { q.splice(i, 1); it.h.finish(false); } }
        if (gap <= 0 && q.length) begin(q.shift());
      }
    },
  };
}
