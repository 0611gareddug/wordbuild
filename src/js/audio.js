// 효과음 + 배경음악 (Web Audio로 직접 합성, 음원 파일 없음)
const Sound = (() => {
  let ctx = null, master, sfxBus, bgmBus, noiseBuf;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = Store.d.sfx ? 0.7 : 0; sfxBus.connect(master);
    bgmBus = ctx.createGain(); bgmBus.gain.value = Store.d.bgm ? 0.32 : 0; bgmBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (wantBgm) Bgm.start(wantBgm);
  }

  function tone(freq, t, dur, { type = 'triangle', vol = 0.3, bus = sfxBus, attack = 0.005, release = 0.08, slide = 0 } = {}) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + release + 0.02);
  }
  function noise(t, dur, { vol = 0.2, freq = 800, type = 'lowpass', bus = sfxBus } = {}) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus);
    s.start(t); s.stop(t + dur + 0.02);
  }

  const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
  const sfx = {
    click() { const t = ctx.currentTime; tone(880, t, 0.03, { type: 'sine', vol: 0.15 }); },
    correct(n) {
      const t = ctx.currentTime, k = clamp(1 + Math.ceil(n / 2), 2, 7);
      for (let i = 0; i < k; i++) {
        tone(mtof(PENTA[i + 1]), t + i * 0.055, 0.09, { vol: 0.22 });
        tone(mtof(PENTA[i + 1] + 12), t + i * 0.055, 0.05, { type: 'sine', vol: 0.06 });
      }
    },
    land() {
      const t = ctx.currentTime;
      noise(t, 0.08, { vol: 0.25, freq: 500 });
      tone(140, t, 0.08, { type: 'sine', vol: 0.35, slide: 0.45 });
    },
    other() { const t = ctx.currentTime; tone(mtof(79), t, 0.05, { type: 'sine', vol: 0.08 }); },
    wrong() {
      const t = ctx.currentTime;
      tone(233, t, 0.09, { type: 'square', vol: 0.09 });
      tone(185, t + 0.1, 0.14, { type: 'square', vol: 0.09 });
    },
    tick() { const t = ctx.currentTime; tone(1046, t, 0.025, { type: 'sine', vol: 0.12 }); },
    count() { const t = ctx.currentTime; tone(660, t, 0.12, { type: 'triangle', vol: 0.25 }); },
    go() {
      const t = ctx.currentTime;
      [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.18, { vol: 0.22 }));
    },
    roundEnd() {
      const t = ctx.currentTime;
      [84, 79, 76].forEach((m, i) => tone(mtof(m), t + i * 0.09, 0.14, { vol: 0.2 }));
    },
    win() {
      const t = ctx.currentTime;
      const seq = [72, 76, 79, 84, 79, 84, 88];
      seq.forEach((m, i) => tone(mtof(m), t + i * 0.11, i === seq.length - 1 ? 0.5 : 0.12, { vol: 0.24 }));
      [60, 64, 67].forEach(m => tone(mtof(m), t + 0.66, 0.6, { type: 'sine', vol: 0.12 }));
    },
    coin() { const t = ctx.currentTime; tone(mtof(83), t, 0.06, { type: 'square', vol: 0.08 }); tone(mtof(88), t + 0.07, 0.2, { type: 'square', vol: 0.08 }); },
    join() { const t = ctx.currentTime; tone(mtof(76), t, 0.07, { vol: 0.15 }); tone(mtof(83), t + 0.08, 0.1, { vol: 0.15 }); },
  };

  // ---- 배경음악: 8마디 루프 ----
  const MEL = [
    76, 0, 79, 0, 84, 0, 79, 76, 81, 0, 79, 76, 72, 0, 74, 0,
    77, 0, 81, 0, 84, 0, 81, 77, 79, 0, 0, 77, 76, 0, 74, 0,
    76, 79, 84, 0, 83, 0, 79, 0, 76, 0, 79, 0, 83, 0, 79, 76,
    77, 81, 84, 81, 77, 0, 74, 77, 79, 0, 74, 0, 71, 0, 74, 0,
  ];
  const ROOTS = [48, 45, 41, 43, 48, 40, 41, 43];
  const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [52, 55, 59], [53, 57, 60], [55, 59, 62]];
  let wantBgm = null;
  const Bgm = {
    timer: 0, step: 0, next: 0, tempo: 104,
    start(kind) {
      wantBgm = kind;
      this.tempo = kind === 'game' ? 126 : 100;
      if (!ctx) return;
      if (this.timer) return;
      this.step = 0; this.next = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 40);
    },
    stop() { wantBgm = null; clearInterval(this.timer); this.timer = 0; },
    tick() {
      const spb = 60 / this.tempo / 2; // 8분음표 길이
      while (this.next < ctx.currentTime + 0.18) {
        const s = this.step % 64, bar = (s / 8) | 0, t = this.next;
        const m = MEL[s];
        if (m) {
          tone(mtof(m), t, spb * 0.8, { vol: 0.16, bus: bgmBus, attack: 0.01, release: 0.12 });
          tone(mtof(m + 12), t, spb * 0.4, { type: 'sine', vol: 0.03, bus: bgmBus });
        }
        if (s % 2 === 0) {
          const beat = (s % 8) / 2;
          const bm = ROOTS[bar] + (beat % 2 ? 7 : 0);
          tone(mtof(bm), t, spb * 1.6, { type: 'sine', vol: 0.22, bus: bgmBus, attack: 0.01 });
        }
        if (s % 8 === 0) CHORDS[bar].forEach(c => tone(mtof(c), t, spb * 7, { type: 'sine', vol: 0.035, bus: bgmBus, attack: 0.2, release: 0.4 }));
        if (s % 2 === 1) noise(t, 0.03, { vol: 0.05, freq: 7000, type: 'highpass', bus: bgmBus });
        this.next += spb; this.step++;
      }
    },
  };

  return {
    init,
    play(name, arg) { if (!ctx || !Store.d.sfx) return; try { sfx[name](arg); } catch (e) { } },
    bgm(kind) {
      if (wantBgm === kind && Bgm.timer) return;
      Bgm.stop(); Bgm.start(kind);
    },
    setSfx(on) { Store.set('sfx', on); if (sfxBus) sfxBus.gain.value = on ? 0.7 : 0; },
    setBgm(on) { Store.set('bgm', on); if (bgmBus) bgmBus.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.1); },
  };
})();
