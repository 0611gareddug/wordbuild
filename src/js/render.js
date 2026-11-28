// 탑 그리기: 저해상도 캔버스에 도트로 그린 뒤 확대(픽셀 유지)
const BLOCK_COLORS = [
  ['#ff7b89', '#c94a5f', '#ffb3bd', '#6e1f32'], ['#ffb05c', '#c97a2e', '#ffd29a', '#6e3a10'],
  ['#ffe066', '#c9a227', '#fff3b0', '#6e5410'], ['#7fdc6b', '#3f9e43', '#c0f5ae', '#1f5a24'],
  ['#5ed6e6', '#2b9aae', '#b0f2f8', '#14505e'], ['#6fa8ff', '#3d6bc9', '#bcd6ff', '#1a3570'],
  ['#b18cff', '#7451c9', '#ddccff', '#3a2470'], ['#ff8fd8', '#c454a3', '#ffc9ee', '#6a1f55'],
];
const U = 15;          // 한 층(글자 한 칸) 높이, 도트 단위
const GROUND = 26;     // 땅 높이
const CROWN = ['y.y.y', 'yyyyy', 'yryry'];

class TowerView {
  constructor(canvas, opts = {}) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.bg = Pix.canvas(1, 1);
    this.cols = [];
    this.opts = opts;
    this.themeId = Store.d.theme;
    this.running = false;
    this.last = 0;
    this.W = 0; this.H = 0; this.P = 2;
    this.t = 0;
    this.crown = Pix.bitmap(CROWN, { y: '#ffd43b', r: '#e8414c' });
    this.loop = this.loop.bind(this);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement);
  }
  get theme() { return THEME_MAP.get(this.themeId) || THEMES[0]; }
  setTheme(id) { this.themeId = id; this.paintBg(); this.themeState = this.theme.init(this.W, this.H); }

  setPlayers(list) {
    const old = new Map(this.cols.map(c => [c.id, c]));
    this.cols = list.map((p, i) => {
      const o = old.get(p.id);
      return Object.assign(o || { blocks: [], height: 0, landedH: 0, cam: 0, seed: i * 3, sy: 0, hop: null }, {
        id: p.id, name: p.name, effect: p.effect || 'puff', me: !!p.me, sk: p.sk || Slime.sprite(),
      });
    });
    this.layout();
  }
  reset() { for (const c of this.cols) { c.blocks = []; c.height = 0; c.landedH = 0; c.cam = 0; c.sy = 0; c.hop = null; } Particles.clear(); }

  addBlock(pid, word, silent) {
    const col = this.cols.find(c => c.id === pid);
    if (!col) return;
    const n = word.length, k = col.blocks.length;
    const b = {
      word, n, y0: col.height,
      wv: randInt(0, 2) * 2, xo: randInt(-2, 2),
      ci: (k + col.seed) % BLOCK_COLORS.length,
      t: silent ? 1 : 0, landed: !!silent, img: null,
    };
    col.blocks.push(b);
    col.height += n;
    if (silent) { col.landedH = col.height; col.sy = col.height * U; }
    else col.hop = { from: col.sy, t: 0 };
  }

  resize() {
    const box = this.cv.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const n = Math.max(1, this.cols.length);
    let P = clamp(Math.round(box.height / 250), 2, 4);
    while (P > 2 && box.width / P / n < 34) P--;
    this.P = P;
    this.W = Math.floor(box.width / P);
    this.H = Math.floor(box.height / P);
    this.cv.width = this.W; this.cv.height = this.H;
    this.cv.style.width = this.W * P + 'px';
    this.cv.style.height = this.H * P + 'px';
    this.bg.width = this.W; this.bg.height = this.H;
    this.layout();
    this.paintBg();
    this.themeState = this.theme.init(this.W, this.H);
    if (!this.running) this.draw(0);
  }
  layout() {
    const n = Math.max(1, this.cols.length);
    this.colW = Math.floor(this.W / n);
    this.bw = n > 1 ? Math.min(21, this.colW - 6) : 23;
  }
  paintBg() {
    if (!this.W) return;
    const c = this.bg.getContext('2d');
    this.theme.paint(c, this.W, this.H);
    drawGround(c, this.W, this.H, GROUND, this.theme.ground, 5);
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
    if (b.img) return b.img;
    const w = Math.max(15, this.bw + b.wv), h = b.n * U;
    const cv = Pix.canvas(w, h), c = cv.getContext('2d');
    const [fill, shade, light, line] = BLOCK_COLORS[b.ci];
    c.fillStyle = line;
    c.fillRect(1, 0, w - 2, h); c.fillRect(0, 1, w, h - 2);
    c.fillStyle = fill; c.fillRect(1, 1, w - 2, h - 2);
    c.fillStyle = light; c.fillRect(1, 1, w - 2, 1); c.fillRect(1, 1, 1, h - 3);
    c.fillStyle = shade; c.fillRect(1, h - 3, w - 2, 2); c.fillRect(w - 2, 2, 1, h - 3);
    c.fillStyle = shade;
    for (let i = 1; i < b.n; i++) for (let x = 3; x < w - 3; x += 2) c.fillRect(x, i * U, 1, 1);
    for (let i = 0; i < b.n; i++) {
      const s = Pix.text(b.word[i], '#2b2140', null);
      c.drawImage(s, Math.round((w - s.width) / 2), i * U + 2);
    }
    b.img = cv; b.w = w;
    return cv;
  }

  draw(dt) {
    const c = this.c, W = this.W, H = this.H;
    if (!W) return;
    this.t += dt;
    c.drawImage(this.bg, 0, 0);
    if (this.themeState) this.theme.fx(c, W, H - GROUND, dt, this.themeState);

    const gTop = H - GROUND, multi = this.cols.length > 1;
    let maxH = 0;
    for (const col of this.cols) maxH = Math.max(maxH, col.height);

    this.cols.forEach((col, i) => {
      const x0 = i * this.colW, cx = x0 + (this.colW >> 1);
      if (multi && i > 0) { c.fillStyle = 'rgba(255,255,255,0.25)'; for (let y = 0; y < gTop; y += 3) c.fillRect(x0, y, 1, 1); }
      if (multi && col.me) { c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x0 + 1, 0, this.colW - 1, gTop); }

      // 슬라임 위치(층 위) 애니메이션
      const targetY = col.landedH * U;
      if (col.hop) {
        col.hop.t += dt / 0.45;
        const k = Math.min(1, col.hop.t);
        const to = col.height * U;
        col.sy = col.hop.from + (to - col.hop.from) * k + Math.sin(Math.PI * k) * (16 + (to - col.hop.from) * 0.25);
        if (k >= 1) { col.hop = null; col.sy = to; }
      } else col.sy = targetY;

      const target = Math.max(0, col.height * U + 30 - gTop * 0.62);
      col.cam = lerp(col.cam, target, 1 - Math.pow(0.003, dt));
      const cam = Math.round(col.cam);

      c.save();
      c.beginPath(); c.rect(x0, 0, this.colW, gTop + 1); c.clip();

      // 10층 눈금
      const first = Math.max(10, Math.ceil(cam / U / 10) * 10);
      for (let f = first; ; f += 10) {
        const y = gTop - f * U + cam;
        if (y < 0) break;
        c.fillStyle = 'rgba(255,255,255,0.45)';
        for (let x = x0 + 2; x < x0 + this.colW - 2; x += 3) c.fillRect(x, y, 1, 1);
        if (!multi || this.colW > 40) Pix.drawText(c, f + '', x0 + 2, y - 13, { align: 'left', color: '#ffffff' });
      }

      for (const b of col.blocks) {
        const bottom = gTop - b.y0 * U + cam, top = bottom - b.n * U;
        if (top > gTop + 2 || bottom < -40) { b.img = null; continue; }
        const img = this.blockImg(b);
        let off = 0;
        if (!b.landed) {
          b.t += dt / 0.3;
          if (b.t >= 1) {
            b.t = 1; b.landed = true;
            col.landedH = Math.max(col.landedH, b.y0 + b.n);
            const eff = EFFECT_MAP.get(col.effect) || EFFECTS[0];
            eff.spawn(cx, top, b.w);
            if (this.opts.onLand) this.opts.onLand(col, b);
          }
          const k = b.t;
          off = -Math.round((1 - k * k) * 46);
        }
        c.drawImage(img, cx - (b.w >> 1) + b.xo, top + off);
      }

      // 슬라임
      const bob = col.hop ? 0 : (Math.floor(this.t * 2 + i) % 2);
      const sy = gTop - Math.round(col.sy) + cam - 15;
      const sk = Slime.canvas(col.sk);
      if (bob) c.drawImage(sk, 0, 0, 16, 16, cx - 8, sy + 1, 16, 15);
      else c.drawImage(sk, cx - 8, sy);
      c.restore();

      // 층수
      if (col._skTop === undefined || col._skFor !== col.sk) { col._skTop = Slime.topRow(col.sk); col._skFor = col.sk; }
      const ly = clamp(sy + col._skTop - 16, 2, gTop - 16);
      const txt = col.height + '층';
      const ts = Pix.text(txt, col.me ? '#ffffff' : '#2b2140', null);
      const pw = ts.width + 6, px = cx - (pw >> 1);
      c.fillStyle = INK; c.fillRect(px + 1, ly, pw - 2, 14); c.fillRect(px, ly + 1, pw, 12);
      c.fillStyle = col.me ? '#ff6b9a' : '#fff7e6'; c.fillRect(px + 1, ly + 1, pw - 2, 12);
      c.drawImage(ts, px + 3, ly + 1);
      if (multi && maxH > 0 && col.height === maxH) c.drawImage(this.crown, cx - 2, ly - 4);

      // 이름
      let nm = col.name || '';
      while (nm.length > 1 && Pix.text(nm).width > this.colW - 2) nm = nm.slice(0, -1);
      if (nm !== col.name && nm.length > 1) nm = nm.slice(0, -1) + '…';
      Pix.drawText(c, nm, cx, gTop + 8, { color: col.me ? '#ffe066' : '#ffffff' });
    });

    Particles.update(dt);
    Particles.draw(c);
  }

  destroy() { this.stop(); this.ro.disconnect(); }
}
