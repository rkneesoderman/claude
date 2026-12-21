// Wickward: every sound is synthesised here; the music is generated as it plays.
const Snd = {
  ctx: null, vol: .6, music: .5, next: 0, step: 0,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = this.vol; this.out.connect(c.destination);
      this.mus = c.createGain(); this.mus.gain.value = this.music * .35;
      const d = c.createDelay(1); d.delayTime.value = .42; const f = c.createGain(); f.gain.value = .38; this.mus.connect(this.out); this.mus.connect(d); d.connect(f); f.connect(d); d.connect(this.out);
      const n = this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate), a = n.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },
  set(v, m) { this.vol = v; this.music = m; if (this.ctx) { this.out.gain.value = v; this.mus.gain.value = m * .35; } },
  noise(f, q, len, v) { const c = this.ctx; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random() * .5, len); },
  tone(f0, f1, len, v, type = 'sine', to, when = 0) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + when; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g); g.connect(to || this.out); o.start(t); o.stop(t + len + .05); },
  mat(id) { const b = BL[id]; return !b || b.kind === 'leaf' || PLANTS.has(id) ? [2600, .6] : b.t || b.kind === 'glass' ? [1500, 3] : [12, 16, 23, 27, 29].includes(id) ? [620, 3] : [420, .8]; },
  dig(id) { const [f, q] = this.mat(id); this.noise(f * (.9 + Math.random() * .2), q, .08, .35); },
  brk(id) { const [f, q] = this.mat(id); this.noise(f * .8, q, .2, .8); this.tone(f * .3, f * .12, .12, .2, 'triangle'); },
  place(id) { const [f, q] = this.mat(id); this.noise(f, q, .1, .6); this.tone(230, 150, .08, .2, 'triangle'); },
  stepOn(id) { const [f, q] = this.mat(id); this.noise(f * (.6 + Math.random() * .2), q, .06, .13); },
  play(n) {
    if (n === 'hurt') this.tone(320, 110, .22, .4, 'sawtooth'); else if (n === 'eat') { for (let i = 0; i < 3; i++) setTimeout(() => this.noise(900, 1, .07, .4), i * 110); }
    else if (n === 'pick') this.tone(620, 1040, .1, .16); else if (n === 'craft') { this.tone(520, 520, .1, .2, 'triangle'); this.tone(780, 780, .18, .2, 'triangle', null, .09); }
    else if (n === 'swing') this.noise(1100, .7, .1, .12); else if (n === 'hit') { this.noise(300, 1, .12, .7); this.tone(180, 70, .12, .4, 'square'); }
    else if (n === 'fire') { this.tone(1300, 320, .2, .22, 'triangle'); this.noise(3000, 1, .1, .15); } else if (n === 'gloom') this.tone(150, 60, .9, .22, 'sine');
    else if (n === 'boing') this.tone(180, 620, .28, .35); else if (n === 'splash') this.noise(800, .5, .4, .5); else if (n === 'glide') this.noise(700, .5, .5, .25);
    else if (n === 'beacon') [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 1.6, .2, 'triangle', this.mus, i * .13));
    else if (n === 'boss') { this.tone(70, 40, 2, .5, 'sawtooth'); this.noise(150, 1, 1.5, .8); } else if (n === 'click') this.tone(500, 440, .05, .1, 'triangle');
  },
  tick(day, danger) {
    const c = this.ctx; if (!c || c.currentTime < this.next) return;
    const scale = danger ? [110, 131, 147, 165, 196, 220] : day > .5 ? [196, 220, 262, 294, 330, 392, 440, 524] : [147, 175, 196, 220, 262, 294, 349];
    this.step = clamp(this.step + (Math.random() * 5 | 0) - 2, 0, scale.length - 1);
    if (Math.random() < .72) { const f = scale[this.step]; this.tone(f, f, 1.8, .3, 'sine', this.mus); this.tone(f * 2, f * 2, .6, .07, 'triangle', this.mus); }
    if (Math.random() < .16) this.tone(scale[0] / 2, scale[0] / 2, 4, .3, 'sine', this.mus);
    this.next = c.currentTime + (danger ? .28 : [.4, .4, .8, 1.2][Math.random() * 4 | 0]);
  },
};
