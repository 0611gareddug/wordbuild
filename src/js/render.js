// 탑 그리기 (캔버스 2D)
const BLOCK_COLORS = [
  ['#ffb3c1', '#f28aa0'], ['#ffd6a5', '#f0b276'], ['#fdffb6', '#e3e07a'], ['#caffbf', '#94e08a'],
  ['#9bf6ff', '#5fd3e0'], ['#a0c4ff', '#6f9ae8'], ['#bdb2ff', '#9086e8'], ['#ffc6ff', '#e294e2'],
];
const FONT = '"Jua", "Gowun Dodum", sans-serif';

function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}
const easeOutBack = t => { const s = 1.6; t -= 1; return t * t * ((s + 1) * t + s) + 1; };

class TowerView {
  constructor(canvas, opts = {}) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.bg = document.createElement('canvas');
    this.cols = [];
    this.opts = opts;
    this.themeId = Store.d.theme;
    this.running = false;
    this.last = 0;
    this.W = 0; this.H = 0; this.dpr = 1; this.u = 24;
    this.loop = this.loop.bind(this);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
  }
  get theme() { return THEME_MAP.get(this.themeId) || THEMES[0]; }
  setTheme(id) { this.themeId = id; this.paintBg(); this.themeState = this.theme.init(this.W, this.H); }

  setPlayers(list) {
    const old = new Map(this.cols.map(c => [c.id, c]));
    this.cols = list.map((p, i) => {
      const o = old.get(p.id);
      return Object.assign(o || { blocks: [], height: 0, cam: 0, seed: i * 7 }, { id: p.id, name: p.name, effect: p.effect || 'puff', me: !!p.me });
    });
    this.layout();
  }
  reset() { for (const c of this.cols) { c.blocks = []; c.height = 0; c.cam = 0; } Particles.clear(); }

  addBlock(pid, word, silent) {
    const col = this.cols.find(c => c.id === pid);
    if (!col) return;
    const n = word.length, k = col.blocks.length;
    const b = {
      word, n, y0: col.height,
      wf: rand(0.8, 1), xo: rand(-0.07, 0.07),
      ci: (k + col.seed) % BLOCK_COLORS.length,
      t: silent ? 1 : 0, landed: !!silent, img: null, iu: 0,
    };
    col.blocks.push(b);
    col.height += n;
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * this.dpr);
    this.cv.height = Math.round(r.height * this.dpr);
    this.bg.width = this.cv.width; this.bg.height = this.cv.height;
    this.layout();
    this.paintBg();
    this.themeState = this.theme.init(this.W, this.H);
    if (!this.running) this.draw(0);
  }
  layout() {
    const n = Math.max(1, this.cols.length);
    this.gh = clamp(this.H * 0.09, 34, 58);
    this.colW = this.W / n;
    const nu = Math.round(clamp(this.H / (n > 1 ? 21 : 19), 15, 30));
    if (nu !== this.u) { this.u = nu; for (const c of this.cols) for (const b of c.blocks) b.img = null; }
    this.bw = Math.min(this.colW * 0.78, this.u * (n > 1 ? 2.3 : 2.8));
  }
  paintBg() {
    if (!this.W) return;
    const c = this.bg.getContext('2d');
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.theme.paint(c, this.W, this.H);
  }

  start() { if (this.running) return; this.running = true; this.last = now(); requestAnimationFrame(this.loop); }
  stop() { this.running = false; }
  loop(t) {
    if (!this.running) return;
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.draw(dt);
    requestAnimationFrame(this.loop);
  }

  blockImg(b) {
    if (b.img && b.iu === this.u) return b.img;
    const u = this.u, w = Math.round(this.bw * b.wf), h = b.n * u, d = this.dpr;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w * d); cv.height = Math.ceil(h * d);
    const c = cv.getContext('2d');
    c.scale(d, d);
    const [fill, shade] = BLOCK_COLORS[b.ci];
    const lip = Math.max(2, u * 0.14);
    roundRect(c, 0, 0, w, h, u * 0.28); c.fillStyle = shade; c.fill();
    roundRect(c, 0, 0, w, h - lip, u * 0.28); c.fillStyle = fill; c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    roundRect(c, w * 0.1, u * 0.12, w * 0.8, u * 0.14, u * 0.07); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.07)'; c.lineWidth = 1;
    for (let i = 1; i < b.n; i++) { c.beginPath(); c.moveTo(w * 0.15, i * u); c.lineTo(w * 0.85, i * u); c.stroke(); }
    c.fillStyle = '#4b3c63';
    c.font = `${Math.round(u * 0.66)}px ${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < b.n; i++) c.fillText(b.word[i], w / 2, i * u + u * 0.53 - (i === b.n - 1 ? lip * 0.4 : 0));
    b.img = cv; b.iu = u; b.w = w;
    return cv;
  }

  draw(dt) {
    const c = this.c, W = this.W, H = this.H, u = this.u;
    if (!W) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg, 0, 0);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.themeState) this.theme.fx(c, W, H, dt, this.themeState);

    const gTop = H - this.gh, multi = this.cols.length > 1;
    const [g1, g2] = this.theme.ground;
    c.fillStyle = g2; c.fillRect(0, gTop, W, this.gh);
    c.fillStyle = g1; c.fillRect(0, gTop, W, 6);

    let maxH = 0;
    for (const col of this.cols) maxH = Math.max(maxH, col.height);

    this.cols.forEach((col, i) => {
      const x0 = i * this.colW, cx = x0 + this.colW / 2;
      if (multi && col.me) { c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x0, 0, this.colW, gTop); }
      if (multi && i > 0) { c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x0, 0, 1, gTop); }

      const target = Math.max(0, col.height * u - gTop * 0.6);
      col.cam = lerp(col.cam, target, 1 - Math.pow(0.002, dt));
      const cam = col.cam;

      c.save();
      c.beginPath(); c.rect(x0, 0, this.colW, gTop + 2); c.clip();

      // 10층마다 눈금
      const first = Math.ceil((cam / u) / 10) * 10 || 10;
      c.fillStyle = this.theme.label; c.font = `11px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'bottom';
      for (let f = first; ; f += 10) {
        const y = gTop - f * u + cam;
        if (y < 0) break;
        c.globalAlpha = 0.22; c.fillRect(x0 + 4, y, this.colW - 8, 1);
        c.globalAlpha = 0.5; c.fillText(f + '층', x0 + 5, y - 1);
      }
      c.globalAlpha = 1;

      let topY = gTop + cam;
      for (const b of col.blocks) {
        const bottom = gTop - b.y0 * u + cam, top = bottom - b.n * u;
        if (top > gTop + 2 || bottom < -u * 12) { b.img = null; continue; }
        const img = this.blockImg(b);
        let off = 0;
        if (!b.landed) {
          b.t += dt / 0.42;
          if (b.t >= 1) {
            b.t = 1; b.landed = true;
            const eff = EFFECT_MAP.get(col.effect) || EFFECTS[0];
            eff.spawn(cx, top, b.w);
            Particles.add({ kind: 'text', text: '+' + b.n, x: cx + b.w * 0.5 + 12, y: top + 6, vx: 0, vy: -40, size: 16, life: 0.9, color: col.me ? '#ff5c8a' : this.theme.label });
            if (this.opts.onLand) this.opts.onLand(col, b);
          }
          off = -(1 - easeOutBack(b.t)) * Math.max(120, gTop * 0.5);
        }
        c.drawImage(img, cx - b.w / 2 + b.xo * this.colW * 0.5, top + off, b.w, b.n * u);
        topY = top;
      }
      c.restore();

      // 층수 표시
      const ly = Math.max(28, topY - 10);
      const txt = col.height + '층';
      c.font = `${multi ? 14 : 18}px ${FONT}`;
      const tw = c.measureText(txt).width + 16, th = multi ? 22 : 28;
      c.fillStyle = col.me ? '#ff7aa2' : 'rgba(255,255,255,0.92)';
      roundRect(c, cx - tw / 2, ly - th, tw, th, th / 2); c.fill();
      c.fillStyle = col.me ? '#fff' : '#4b3c63'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(txt, cx, ly - th / 2 + 1);
      if (multi && maxH > 0 && col.height === maxH) {
        c.font = `18px sans-serif`; c.fillText('👑', cx, ly - th - 10);
      }

      // 이름
      c.fillStyle = this.theme.nameCol || '#3a2e4a';
      c.font = `${multi ? 13 : 16}px ${FONT}`;
      let nm = col.name || '';
      const maxW = this.colW - 8;
      while (nm.length > 1 && c.measureText(nm).width > maxW) nm = nm.slice(0, -1);
      if (nm !== col.name) nm = nm.slice(0, -1) + '…';
      c.fillText(nm, cx, gTop + this.gh / 2 + 3);
    });

    Particles.update(dt);
    Particles.draw(c);
  }

  destroy() { this.stop(); this.ro.disconnect(); }
}
