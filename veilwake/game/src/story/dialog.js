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
// ---- chapters two and three (docs/SCRIPT2.md)
L('p01', 'ORUN', 'It has put its hand down. Do you see? That is not how a conqueror sits.');
L('p02', 'ORUN', 'Look at its wrist. The grey. That is ash, Caelith. Something is wrong on the other side.');
L('o01', 'CAELITH', 'You\'re hurt.');
L('p03', 'ORUN', 'So that is why it knocked so gently. The one who is ill was never here. It was them.');
L('p04', 'ORUN', 'I cannot come with you. If I leave the circle, the door falls shut with you behind it. So I will turn. As long as I can.');
L('o02', 'CAELITH', 'Then I\'ll be quick.');
L('p05', 'ORUN', 'Do not be quick. Be kind. It is slower, and it arrives first.');
L('o03', 'CAELITH', 'Easy. I\'m only small.');
L('t01', 'ORUN', 'Caelith. There is a thing I should have told you before you');
L('t02', 'CAELITH', 'Orun? Orun.');
L('w01', 'CAELITH', 'There\'s no sky here. Or it\'s all sky.');
L('w02', 'CAELITH', 'Is this home, little one?');
L('w03', 'CAELITH', 'The lanterns pull when I reach for them.');
L('w04', 'CAELITH', 'Someone left a statue here.');
L('w05', 'CAELITH', 'No. That isn\'t a statue.');
L('u01', 'OOMA', 'Small warm one. You knock so loudly.');
L('u02', 'OOMA', 'Three shells remember my name. Say it back to them, and I will wake.');
L('u03', 'OOMA', 'Yes. That is how it begins.');
L('u04', 'OOMA', 'Nearly everyone says it too fast.');
L('u05', 'OOMA', 'There. That is my name. Come down to me. I will hold out my hands.');
L('e01', 'OOMA', 'Do not be afraid of my size. I have been sitting here since before sitting.');
L('e02', 'OOMA', 'The little one says you opened your hand. So I have borrowed your words from it. Are they good words?');
L('o04', 'CAELITH', 'They\'ll do.');
L('e03', 'OOMA', 'Something fell into us, ninety of your years ago. It was weeping. And it was warm. We had never met warm. So we held it.');
L('e04', 'OOMA', 'It went cold in our arms. And those who held it went grey, and stopped. We do not have a word for that.');
L('o05', 'CAELITH', 'We do. We call it dying.');
L('e05', 'OOMA', 'Dying. What a small sound. Thank you for bringing it. It is worse, not to know what a thing is called.');
L('q4', 'CAELITH', 'Are they gone?');
L('a4', 'OOMA', 'I do not know. They do not answer me. But you are of the warm kind. Perhaps they would answer you.');
L('q5', 'CAELITH', 'What was it that fell?');
L('a5', 'OOMA', 'It had a crown of light, and it said one word, over and over. We kept the word for you. It was: children.');
L('q6', 'CAELITH', 'Why did you come to us?');
L('a6', 'OOMA', 'We followed its tears back to your door. We thought someone must be missing it.');
L('e06', 'OOMA', 'It is in the grey place now, where no one sings. Isura will carry you as far as she dares.');
L('e07', 'OOMA', 'Go kindly, small warm one. And if it weeps, do not hold it too long.');
L('k01', 'CAELITH', 'Isura. That\'s you, isn\'t it?');
L('k02', 'CAELITH', 'All right. All right! Higher!');
L('k03', 'CAELITH', 'What is that?');
L('k04', 'OOMA', 'That is where it fell.');
L('k05', 'CAELITH', 'The light\'s going out of everything.');
L('k06', 'CAELITH', 'You\'ve come far enough. I\'ll walk from here.');
L('d01', 'CAELITH', 'It\'s so quiet. Nothing here is breathing.');
L('d02', 'ORUN', 'Caelith. Can you hear me? I am still turning.');
L('d03', 'CAELITH', 'Orun! There\'s a grey land here. Something from our side did this.');
L('d04', 'ORUN', 'Yes. I know.');
L('d05', 'CAELITH', 'You\'re warm. Look, Nim. It\'s breathing!');
L('d06', 'ORUN', 'Ninety years ago our sun was dying. It was in such pain, and it would not stop burning the ones it loved. I opened a door beneath it. And I held that door shut.');
L('d07', 'CAELITH', 'You told me you were holding two worlds apart.');
L('d08', 'ORUN', 'I was holding one grief on the wrong side.');
L('r01', 'CAELITH', 'Three hearts, around the husk. They\'re still a little warm.');
L('r02', 'OOMA', 'I feel that one. That is my brother. He is breathing.');
L('r03', 'OOMA', 'And there. All the little ones of the eastern reef.');
L('r04', 'OOMA', 'The way in is open. Small warm one, it knows you are here.');
L('r05', 'CAELITH', 'Stay behind me, Nim.');
L('b01', 'SUN', 'Who is warm?');
L('b02', 'SUN', 'Do not come close. I burn what I love. I burn what I love.');
L('b03', 'CAELITH', 'I know what you are. We still sing about you.');
L('b04', 'ORUN', 'Do not fight it, child. I tried to fight it. That is how all of this began.');
L('b05', 'SUN', 'They held me. They were so kind. And they went quiet.');
L('b06', 'CAELITH', 'They\'re waking up. Listen. They\'re waking up.');
L('b07', 'SUN', 'Children?');
L('q7', 'CAELITH', 'We\'re still here.');
L('a7', 'SUN', 'You lived. Oh. You lived.');
L('q8', 'CAELITH', 'We missed you.');
L('a8', 'SUN', 'I looked for you. In all that dark, I looked for you.');
L('q9', 'CAELITH', 'You can rest now.');
L('a9', 'SUN', 'I did not know that was allowed.');
L('b08', 'SUN', 'I have only a little left.');
L('b09', 'CAELITH', 'A little is how every morning starts.');
L('b10', 'ORUN', 'Bring it home, Caelith. I will open the door as wide as it goes. I should have done it ninety years ago.');
L('m01', 'ORUN', 'Oh. I had forgotten. It comes from the side.');
L('m02', 'CAELITH', 'You can stop turning now.');
L('m03', 'ORUN', 'Yes. I believe I can.');
L('m04', 'OOMA', 'So this is your sky. It is very loud. I like it.');
L('m05', 'ORUN', 'They will be afraid of each other for a while. Someone will have to stand in the middle.');
L('m06', 'CAELITH', 'I know a good spot.');
L('m07', 'ORUN', 'There was a door at the end of the world. Now there is a morning there.');
// written later, for the play between the scenes
L('j01', 'OOMA', 'Sing to them, small warm one. They wake faster to a song.');
L('j02', 'OOMA', 'Seven voices. I had forgotten how they sound together.');
LINES.s03b = { who: 'ORUN', text: 'They are not invading. They are arriving.', clip: 's03', from: 6.4 };
LINES.f06b = { who: 'ORUN', text: 'Falling is only flying that has not been taught. Hold on to the air.', clip: 'f06', from: 2.78 };
// Where each subtitle page begins in the recording (seconds), measured from the pauses in the voice
const CUTS = { n03: [5.95, 10.05], g01: [6.75], g04: [6.95], f02: [6.45], f06: [6.4], i01: [7.2], i02: [5.6], s03: [6.45], a1: [7.05], a2: [8.07], a3: [7.67], s04: [6.05] };
// Break a long line into subtitle pages at sentence ends, about 90 characters each, timed by the table above, else by length.
function pages(text) { const out = []; let cur = ''; for (const s of text.match(/[^.?!]+[.?!]+\s*|[^.?!]+$/g) || [text]) { if (cur && (cur + s).length > 92) { out.push(cur.trim()); cur = s; } else cur += s; } if (cur.trim()) out.push(cur.trim()); return out; }

export async function init(G) {
  let man = null; try { man = (await G.assets?.manifest?.())?.audio || null; } catch { /* no manifest */ }
  const durOf = id => { const l = LINES[id], c = l?.clip || id, a = man?.[c]; return a?.dur ? (l?.to || a.dur) - (l?.from || 0) : 0; };
  const PACE = { OOMA: 0.07, SUN: 0.072 }, est = (t, who) => t.length * (PACE[who] || 0.062) + 1.2; // the old ones speak slowly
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
    const d = durOf(it.id); cur = it; it.t = 0; it.pages = pages(it.text); const tot = it.pages.reduce((s, p) => s + p.length + 14, 0); let a = 0; const span = d || est(it.text, it.who) - 0.4;
    it.at = it.pages.map(p => { const s = a; a += (p.length + 14) / tot * span; return s; }); if (d && CUTS[it.id]?.length === it.pages.length - 1) CUTS[it.id].forEach((v, i) => { it.at[i + 1] = v; }); it.dur = d ? d + 0.15 : est(it.text, it.who); it.pg = -1; it.known = !!d;
    const p = it.voice ? G.audio?.voice?.(LINES[it.id].clip || it.id, { at: LINES[it.id].from || 0 }) : null; it.v = p; p?.then?.(r => { if (cur === it && !it.known && r != null && it.t > 0.5) it.dur = Math.min(it.dur, it.t + 0.15); }); // no manifest duration: trust the clip end
    G.audio?.duck?.(true); G.ev.emit('line', it.id);
  }
  const name = who => who === 'CAELITH' ? 'Caelith' : who === 'OOMA' ? D.metOoma ? 'Ooma' : 'A voice in the shell' : who === 'SUN' ? D.metSun ? 'The Quiet Sun' : 'A voice in the ash' : D.metOrun ? 'Orun' : 'A distant voice';
  function end(ok) { const it = cur; cur = null; gap = 0.32; G.audio?.stopVoice?.(); it.h.finish(ok); }
  const D = G.dialog = {
    lines: LINES, metOrun: false, metOoma: false, metSun: false, say, dur: id => durOf(id) || est(LINES[id]?.text || '', LINES[id]?.who),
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
