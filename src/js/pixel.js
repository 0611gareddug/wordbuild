// 픽셀 그리기 도구: 또렷한 픽셀 글자, 비트맵, 도트 배경
const PFONT = '"Galmuri11", "DungGeunMo", monospace';
const INK = '#1f1a2e';

const Pix = {
  _txt: new Map(),

  canvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, w | 0); cv.height = Math.max(1, h | 0);
    return cv;
  },

  // 글자를 픽셀 단위로 또렷하게(반투명 제거) + 1px 외곽선
  text(str, color = '#fff', outline = INK, bold = false) {
    const key = str + '|' + color + '|' + outline + '|' + bold;
    let s = this._txt.get(key);
    if (s) return s;
    if (this._txt.size > 400) this._txt.clear();
    const font = `${bold ? 'bold ' : ''}11px ${PFONT}`;
    const m = this.canvas(1, 1).getContext('2d');
    m.font = font;
    const tw = Math.ceil(m.measureText(str).width);
    const pad = outline ? 2 : 0;
    const cv = this.canvas(tw + pad * 2, 13 + pad * 2);
    const c = cv.getContext('2d');
    c.font = font; c.textBaseline = 'top'; c.fillStyle = color;
    c.fillText(str, pad, pad + 1);
    const W = cv.width, H = cv.height;
    const img = c.getImageData(0, 0, W, H), d = img.data;
    const [r, g, b] = this.rgb(color);
    const on = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (d[i * 4 + 3] >= 110) { on[i] = 1; d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
      else d[i * 4 + 3] = 0;
    }
    if (outline) {
      const [or, og, ob] = this.rgb(outline);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (on[i]) continue;
        let hit = false;
        for (let dy = -1; dy <= 1 && !hit; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H && on[yy * W + xx]) { hit = true; break; }
        }
        if (hit) { d[i * 4] = or; d[i * 4 + 1] = og; d[i * 4 + 2] = ob; d[i * 4 + 3] = 255; }
      }
    }
    c.putImageData(img, 0, 0);
    s = cv;
    this._txt.set(key, s);
    return s;
  },
  // 정렬해서 글자 그리기 (x,y = 기준점, 정수 좌표)
  drawText(c, str, x, y, { color = '#fff', outline = INK, align = 'center', bold = false } = {}) {
    const s = this.text(str, color, outline, bold);
    let dx = x;
    if (align === 'center') dx = x - (s.width >> 1);
    else if (align === 'right') dx = x - s.width;
    c.drawImage(s, Math.round(dx), Math.round(y));
    return s;
  },

  rgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  },
  // 문자열 그림 → 캔버스 (pal: 문자 → 색)
  bitmap(rows, pal) {
    const cv = this.canvas(rows[0].length, rows.length), c = cv.getContext('2d');
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = pal[row[x]];
        if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
      }
    });
    return cv;
  },
  // 위아래 색 띠 + 경계 디더링
  bands(c, w, h, colors) {
    const n = colors.length, bh = Math.ceil(h / n);
    for (let i = 0; i < n; i++) { c.fillStyle = colors[i]; c.fillRect(0, i * bh, w, bh + 1); }
    for (let i = 1; i < n; i++) {
      const y0 = i * bh;
      c.fillStyle = colors[i - 1];
      for (let y = y0; y < y0 + 4; y++) for (let x = (y + (y < y0 + 2 ? 0 : 1)) % 2; x < w; x += (y < y0 + 2 ? 2 : 4)) c.fillRect(x, y, 1, 1);
      c.fillStyle = colors[i];
      for (let y = y0 - 3; y < y0; y++) for (let x = y % 2; x < w; x += (y === y0 - 1 ? 2 : 4)) c.fillRect(x, y, 1, 1);
    }
  },
  // 동그라미(채움)
  disc(c, cx, cy, r, color) {
    c.fillStyle = color;
    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y + r * 0.6));
      c.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
    }
  },
  // 동그라미 테두리
  ring(c, cx, cy, r, color) {
    c.fillStyle = color;
    let x = r, y = 0, e = 1 - r;
    while (x >= y) {
      const pts = [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]];
      for (const [px, py] of pts) c.fillRect(cx + px, cy + py, 1, 1);
      y++;
      if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; }
    }
  },
  // 구름 스프라이트
  _clouds: new Map(),
  cloud(s, light = '#ffffff', shade = '#d6ecff') {
    const key = s + light + shade;
    if (this._clouds.has(key)) return this._clouds.get(key);
    const w = s * 3, h = s * 2;
    const cv = this.canvas(w, h), c = cv.getContext('2d');
    const circ = [[s * 0.8, s * 1.25, s * 0.75], [s * 1.5, s * 0.85, s * 0.85], [s * 2.25, s * 1.25, s * 0.7]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (circ.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r) && y < h - 1) {
        c.fillStyle = y > h * 0.7 ? shade : light;
        c.fillRect(x, y, 1, 1);
      }
    }
    this._clouds.set(key, cv);
    return cv;
  },

  // ---- 풀밭(메뉴 배경) ----
  grassScene(w, h, seed = 7) {
    let s = seed;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const cv = this.canvas(w, h), c = cv.getContext('2d');
    c.fillStyle = '#5cb543'; c.fillRect(0, 0, w, h);
    // 풀결
    for (let i = 0; i < w * h / 9; i++) {
      const x = (rnd() * w) | 0, y = (rnd() * h) | 0;
      c.fillStyle = rnd() < 0.55 ? '#4fa33a' : '#6cc451';
      c.fillRect(x, y, 1, rnd() < 0.5 ? 2 : 1);
    }
    // 흙 점
    c.fillStyle = '#9c6b3f';
    for (let i = 0; i < w * h / 700; i++) c.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 2, 1);
    // 덤불
    const bushes = [];
    for (let i = 0; i < Math.max(2, (w * h) / 9000); i++) {
      const bw = 14 + ((rnd() * 4) | 0) * 6, bh = 12 + ((rnd() * 3) | 0) * 6;
      let x = (rnd() * (w - bw)) | 0, y = (rnd() * (h - bh)) | 0;
      if (x > w * 0.2 && x < w * 0.8 - bw) x = rnd() < 0.5 ? (rnd() * w * 0.15) | 0 : (w * 0.82 + rnd() * w * 0.15) | 0;
      bushes.push([x, y, bw, bh]);
    }
    for (const [x, y, bw, bh] of bushes) this.bush(c, x, y, bw, bh, rnd);
    // 흙벽 언덕
    for (let i = 0; i < Math.max(2, (w * h) / 12000); i++) {
      const lw = 24 + ((rnd() * 4) | 0) * 8;
      let x = (rnd() * (w - lw)) | 0;
      if (x > w * 0.18 && x < w * 0.82 - lw) x = rnd() < 0.5 ? 0 - ((rnd() * 10) | 0) : w - lw + ((rnd() * 10) | 0);
      this.ledge(c, x, (rnd() * (h - 20)) | 0, lw);
    }
    // 꽃
    const flowers = ['#ffffff', '#ffe35c', '#ff6b6b', '#8ec5ff', '#ffb3d9'];
    for (let i = 0; i < w * h / 320; i++) {
      const x = (rnd() * w) | 0, y = (rnd() * h) | 0;
      if (c.getImageData(x, y, 1, 1).data[1] < 150) continue;
      c.fillStyle = flowers[(rnd() * flowers.length) | 0];
      c.fillRect(x, y, 1, 1);
      if (rnd() < 0.4) { c.fillRect(x + 1, y, 1, 1); c.fillStyle = '#ffe35c'; }
    }
    return cv;
  },
  bush(c, x, y, w, h, rnd) {
    c.fillStyle = '#2f7a2c'; c.fillRect(x, y + 2, w, h - 2);
    c.fillStyle = '#3a8f33'; c.fillRect(x + 1, y, w - 2, h - 3);
    for (let i = 0; i < w * h / 6; i++) {
      const px = x + 1 + ((rnd() * (w - 2)) | 0), py = y + 1 + ((rnd() * (h - 4)) | 0);
      c.fillStyle = rnd() < 0.5 ? '#4fae45' : '#286a26';
      c.fillRect(px, py, 2, 1);
    }
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + 1, y + h, w - 2, 2);
  },
  ledge(c, x, y, w) {
    c.fillStyle = '#4fa33a'; c.fillRect(x, y, w, 3);
    c.fillStyle = '#6cc451'; c.fillRect(x, y, w, 1);
    c.fillStyle = '#8e5a32'; c.fillRect(x, y + 3, w, 10);
    c.fillStyle = '#5e3a1f';
    for (let r = 0; r < 2; r++) {
      c.fillRect(x, y + 3 + r * 5 + 4, w, 1);
      for (let bx = (r ? 4 : 0); bx < w; bx += 8) c.fillRect(x + bx, y + 3 + r * 5, 1, 4);
    }
    c.fillStyle = '#a8703f';
    for (let bx = 1; bx < w; bx += 8) c.fillRect(x + bx, y + 4, 5, 1);
    c.fillStyle = '#2b2140'; c.fillRect(x, y + 13, w, 1);
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x, y + 14, w, 3);
  },
};
