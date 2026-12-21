// All sound is synthesised, so there is nothing to download.
// (An iPhone's silent switch mutes web audio; everything important is also shown.)
const Sound = {
  on: true, ctx: null, next: 0,
  start() {
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C();
        this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const lim = c.createDynamicsCompressor(); this.out.connect(lim); lim.connect(c.destination);
        const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
        this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg); rg.connect(this.out);
        const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
        this.wind = this.loop(420, .035); this.fire = this.loop(900, 0);
        this.pad = [0, 1, 2, 3].map(i => { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sine'; o2.detune.value = 9; f.frequency.value = 520; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.out); g.connect(this.rev); o.start(); o2.start(); return { o, o2, g }; });
        this.chord = 0; this.chordAt = 0;
      }
      this.ctx.resume?.().catch(() => {});
    } catch (e) { this.ctx = null; }
  },
  loop(freq, vol) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .6; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.out); s.start(); return { f, g }; },
  toggle(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .05); },
  sleep(v) { if (this.ctx) (v ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); },
  freq: n => 293.66 * 2 ** (n / 12), // D minor pentatonic lives at 0 3 5 7 10
  tone(n, { t = 0, d = .5, v = .15, type = 'sine', to, pan = 0, wet = .6 } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const at = c.currentTime + t, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(this.freq(n), at); if (to !== undefined) o.frequency.exponentialRampToValueAtTime(this.freq(to), at + d * .8);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .012); g.gain.exponentialRampToValueAtTime(.0005, at + d); o.connect(g); let last = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); last = p; } last.connect(this.out); const w = c.createGain(); w.gain.value = wet; last.connect(w); w.connect(this.rev); o.start(at); o.stop(at + d + .05);
  },
  puff(f, d, v, to) { const c = this.ctx; if (!c || c.state !== 'running') return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime; s.buffer = this.noise; b.type = 'bandpass'; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(to || f, at + d); b.Q.value = .8; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.001, at + d); s.connect(b); b.connect(g); g.connect(this.out); s.start(at, Math.random()); s.stop(at + d); },
  jump() { this.tone(5, { d: .2, v: .09, to: 14, type: 'triangle', wet: .2 }); }, flap(n) { this.puff(500, .2, .25, 1400); this.tone(9 + n * 2, { d: .16, v: .05, to: 16 + n * 2, type: 'triangle', wet: .3 }); },
  land() { this.puff(220, .12, .16, 90); }, step() { this.puff(700, .05, .035, 300); }, bounce() { this.tone(-7, { d: .4, v: .2, to: 12, type: 'triangle' }); }, splash() { this.puff(1400, .6, .4, 300); },
  crumb(n) { this.tone(12 + NOTES[n % 5], { d: .45, v: .1 }); this.tone(24 + NOTES[n % 5], { t: .06, d: .5, v: .06 }); }, lantern() { [0, 7, 12, 15].forEach((n, i) => this.tone(n, { t: i * .11, d: 1.4, v: .1, type: 'triangle' })); },
  keep() { [0, 3, 7, 12, 15, 19, 24].forEach((n, i) => this.tone(n, { t: i * .1, d: 1.8, v: .1 })); }, chirp() { this.tone(17, { d: .16, v: .13, to: 24, type: 'triangle' }); this.tone(19, { t: .16, d: .24, v: .13, to: 27, type: 'triangle' }); },
  hum(i, o = {}) { this.tone(NOTES[i], { d: 1.1, v: .16, ...o }); this.tone(NOTES[i] + 12, { d: .8, v: .05, ...o }); }, wrong() { this.tone(1, { d: .7, v: .13, type: 'triangle' }); this.tone(0, { d: .7, v: .13, type: 'triangle' }); }, hush() { this.tone(-5, { d: .9, v: .2, to: -17, type: 'triangle' }); this.puff(300, .7, .25, 80); }, puffHush() { this.tone(7, { d: .7, v: .12, to: 19 }); this.puff(800, .3, .15, 2400); }, bell() { for (const [n, v] of [[-12, .2], [0, .13], [3.2, .08], [7, .07], [12.1, .05]]) this.tone(n, { d: 4.5, v }); },
  tune(o = {}) { TUNE.forEach((n, i) => this.hum(n, { ...o, t: (o.t || 0) + i * .38 })); },
  update(t, s) { // s: speed, fire, moon, height
    const c = this.ctx; if (!c || c.state !== 'running') return; const n = c.currentTime; this.wind.g.gain.setTargetAtTime(.02 + s.speed * .05 + s.height * .05, n, .3); this.wind.f.frequency.setTargetAtTime(350 + s.speed * 500 + Math.sin(t * .4) * 120, n, .3); this.fire.g.gain.setTargetAtTime(s.fire ? .3 : 0, n, .05);
    if (n > this.chordAt) { this.chordAt = n + 9; const set = s.moon ? [[-24, -12, -5, 3], [-16, -9, -4, 3], [-21, -9, -2, 5], [-14, -7, -2, 5]] : [[-24, -12, -9, -2], [-28, -16, -9, 0], [-21, -14, -9, -2], [-26, -14, -7, 0]], ch = set[this.chord++ % 4]; this.pad.forEach((p, i) => { p.o.frequency.setTargetAtTime(this.freq(ch[i]), n, .8); p.o2.frequency.setTargetAtTime(this.freq(ch[i]), n, .8); p.g.gain.setTargetAtTime([.05, .035, .028, .022][i], n, 2); }); }
    if (n > this.next) { this.next = n + 1.4 + Math.random() * 4; const k = NOTES[Math.random() * 5 | 0] + (Math.random() < .5 ? 12 : 0); this.tone(k, { d: 2.4, v: .035, pan: Math.random() * 1.6 - .8, wet: 1.2 }); if (Math.random() < .4) this.tone(k + 7, { t: .3, d: 2, v: .02, pan: Math.random() - .5, wet: 1.2 }); }
  },
};
