// 스킨(픽셀): 배경 테마 + 쌓기 효과, 도트 파티클
const PSPR = {
  star: ['..#..', '.###.', '#####', '.###.', '.#.#.'],
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  note: ['..##', '..#.', '..#.', '###.', '##..'],
  petal: ['.##', '###', '##.'],
  bubble: ['.###.', '#..w#', '#...#', '#...#', '.###.'],
  candy: ['.##.', '#w##', '####', '.##.'],
  flake: ['#.#', '.#.', '#.#'],
};
const _sprCache = new Map();
function pspr(name, color) {
  const key = name + color;
  let s = _sprCache.get(key);
  if (!s) { s = Pix.bitmap(PSPR[name], { '#': color, w: '#ffffff' }); _sprCache.set(key, s); }
  return s;
}

const Particles = {
  list: [],
  MAX: 260,
  add(p) {
    if (this.list.length >= this.MAX) this.list.shift();
    p.age = 0; p.g = p.g || 0; p.drag = p.drag || 1;
    this.list.push(p);
  },
  update(dt) {
    const L = this.list;
    let j = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt;
      L[j++] = p;
    }
    L.length = j;
  },
  draw(c) {
    for (const p of this.list) {
      const k = p.age / p.life;
      if (k > 0.7 && ((p.age * 20) | 0) % 2) continue; // 사라질 때 깜빡깜빡
      const x = Math.round(p.x), y = Math.round(p.y);
      switch (p.kind) {
        case 'spr': { const s = pspr(p.spr, p.color); c.drawImage(s, x - (s.width >> 1), y - (s.height >> 1)); break; }
        case 'ring': Pix.ring(c, x, y, Math.round(p.size + k * p.grow), p.color); break;
        case 'text': { Pix.drawText(c, p.text, x, y, { color: p.color }); break; }
        default: {
          const s = Math.max(1, Math.round(p.size * (p.shrink ? 1 - k : 1)));
          c.fillStyle = p.color; c.fillRect(x - (s >> 1), y - (s >> 1), s, s);
        }
      }
    }
  },
  clear() { this.list.length = 0; },
};

// ---- 쌓기 효과 ----
const RAINBOW = ['#ff6b81', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc'];
const EFFECTS = [
  { id: 'puff', name: '몽글 먼지', price: 0, icon: '☁️', spawn(x, y, w) {
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1;
      Particles.add({ x: x + s * w * rand(0.35, 0.55), y: y + rand(-1, 2), vx: s * rand(15, 45), vy: rand(-18, -4), size: rand(2, 4), shrink: 1, life: rand(0.35, 0.6), color: pick(['#ffffff', '#e8e8f0']), drag: 0.93 });
    }
  } },
  { id: 'sparkle', name: '반짝 별', price: 300, icon: '⭐', spawn(x, y, w) {
    for (let i = 0; i < 9; i++) {
      const a = rand(-Math.PI, 0), v = rand(40, 100);
      Particles.add({ kind: 'spr', spr: 'star', x: x + rand(-w / 2, w / 2), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: rand(0.6, 0.9), color: pick(['#ffe066', '#fff3bf', '#ffc61a']) });
    }
  } },
  { id: 'heart', name: '하트 뿅뿅', price: 400, icon: '💗', spawn(x, y, w) {
    for (let i = 0; i < 7; i++) Particles.add({ kind: 'spr', spr: 'heart', x: x + rand(-w / 2, w / 2), y, vx: rand(-15, 15), vy: rand(-55, -30), life: rand(0.8, 1.2), color: pick(['#ff6b9a', '#ff8fb1', '#ff4d7a']) });
  } },
  { id: 'confetti', name: '꽃가루 팡', price: 500, icon: '🎉', spawn(x, y) {
    for (let i = 0; i < 22; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), v = rand(70, 160);
      Particles.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 240, drag: 0.98, size: 2, life: rand(0.9, 1.3), color: pick(RAINBOW) });
    }
  } },
  { id: 'firework', name: '불꽃놀이', price: 700, icon: '🎆', spawn(x, y) {
    const cy = y - 24, col = pick(RAINBOW);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, v = rand(55, 85);
      Particles.add({ x, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 60, drag: 0.94, size: i % 3 ? 2 : 1, life: rand(0.6, 0.85), color: i % 3 ? col : '#ffffff' });
    }
  } },
  { id: 'note', name: '음표 둥실', price: 500, icon: '🎵', spawn(x, y, w) {
    for (let i = 0; i < 5; i++) Particles.add({ kind: 'spr', spr: 'note', x: x + rand(-w / 2, w / 2), y, vx: rand(-20, 20), vy: rand(-50, -25), life: rand(0.9, 1.3), color: pick(['#7048e8', '#1c7ed6', '#e64980']) });
  } },
  { id: 'petal', name: '꽃잎 흩날림', price: 600, icon: '🌸', spawn(x, y, w) {
    for (let i = 0; i < 12; i++) Particles.add({ kind: 'spr', spr: 'petal', x: x + rand(-w / 2, w / 2), y, vx: rand(-60, 60), vy: rand(-80, -25), g: 80, drag: 0.97, life: rand(1, 1.4), color: pick(['#ffc9de', '#ff9ec4', '#fff0f6']) });
  } },
  { id: 'rainbow', name: '무지개 링', price: 800, icon: '🌈', spawn(x, y, w) {
    RAINBOW.forEach((col, i) => Particles.add({ kind: 'ring', x, y: y + 4, vx: 0, vy: 0, size: (w >> 1) + i * 2, grow: 10, life: 0.6 + i * 0.04, color: col }));
  } },
  { id: 'bubble', name: '비눗방울', price: 400, icon: '🫧', spawn(x, y, w) {
    for (let i = 0; i < 7; i++) Particles.add({ kind: 'spr', spr: 'bubble', x: x + rand(-w / 2, w / 2), y, vx: rand(-12, 12), vy: rand(-45, -20), life: rand(1, 1.5), color: pick(['#74c0fc', '#b197fc', '#63e6be']) });
  } },
  { id: 'lightning', name: '번쩍 번개', price: 900, icon: '⚡', spawn(x, y, w) {
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), v = rand(90, 150);
      Particles.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.88, size: 2, life: rand(0.2, 0.4), color: pick(['#fff3bf', '#ffd43b', '#ffffff']) });
    }
    Particles.add({ kind: 'ring', x, y, vx: 0, vy: 0, size: w >> 1, grow: 14, life: 0.3, color: '#ffe066' });
  } },
];
const EFFECT_MAP = new Map(EFFECTS.map(e => [e.id, e]));

// ---- 배경 테마 (픽셀) ----
// paint: 정적인 배경(한 번)  /  fx: 움직이는 요소  /  ground: [풀 밝음, 풀, 풀 어둠, 벽돌, 줄눈, 벽돌 밝음]
function drift(n, f) { const a = []; for (let i = 0; i < n; i++) a.push(f(i)); return a; }
function hills(c, w, h, base, col, dark, amp, freq, seed) {
  for (let x = 0; x < w; x++) {
    const y = Math.round(base - Math.abs(Math.sin((x + seed) * freq)) * amp - Math.sin((x + seed) * freq * 2.3) * amp * 0.25);
    c.fillStyle = dark; c.fillRect(x, y, 1, 1);
    c.fillStyle = col; c.fillRect(x, y + 1, 1, h - y);
  }
}
function pine(c, x, y, s, col, dark, snow) {
  for (let i = 0; i < s; i++) {
    const hw = Math.floor(i / 1.6) + 1;
    c.fillStyle = i % 4 === 3 ? dark : col;
    c.fillRect(x - hw, y + i, hw * 2 + 1, 1);
    if (snow && i % 4 === 0) { c.fillStyle = '#ffffff'; c.fillRect(x - hw, y + i, hw * 2 + 1, 1); }
  }
  c.fillStyle = '#6e4022'; c.fillRect(x - 1, y + s, 3, 3);
}
function cloudsFx(c, w, dt, st, light, shade) {
  for (const o of st) {
    o.x += o.v * dt;
    if (o.x > w + 10) o.x = -o.s * 3 - 10;
    c.drawImage(Pix.cloud(o.s, light, shade), Math.round(o.x), o.y);
  }
}

const THEMES = [
  { id: 'sky', name: '햇살 풀밭', price: 0,
    ground: ['#8be06a', '#5cb543', '#3f8f34', '#a8693a', '#6e4022', '#c4864f'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#6ec3ff', '#8fd2ff', '#b3e2ff', '#d6f1ff']);
      hills(c, w, h, h - 18, '#a3de8a', '#7cc36b', 22, 0.035, 10);
      hills(c, w, h, h - 6, '#7fcf66', '#5cb543', 12, 0.06, 40);
    },
    init(w, h) { return drift(5, () => ({ x: rand(0, w), y: (rand(0.05, 0.45) * h) | 0, s: randInt(5, 9), v: rand(3, 8) })); },
    fx(c, w, h, dt, st) { cloudsFx(c, w, dt, st, '#ffffff', '#d6ecff'); },
  },
  { id: 'sunset', name: '노을 언덕', price: 300,
    ground: ['#9fcf6a', '#6d9e45', '#4c7a34', '#9a5a3a', '#5e3020', '#b8744d'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#4b2e6e', '#8a3f7a', '#d0566e', '#f08a5d', '#ffc36b']);
      Pix.disc(c, (w * 0.7) | 0, (h * 0.72) | 0, Math.max(8, (Math.min(w, h) * 0.1) | 0), '#fff0b0');
      hills(c, w, h, h - 14, '#6b3f6e', '#4b2e5a', 24, 0.03, 0);
    },
    init(w, h) { return drift(4, () => ({ x: rand(0, w), y: (rand(0.08, 0.45) * h) | 0, s: randInt(5, 8), v: rand(3, 6) })); },
    fx(c, w, h, dt, st) { cloudsFx(c, w, dt, st, '#ffc2c2', '#e88a9a'); },
  },
  { id: 'night', name: '별빛 밤', price: 400,
    ground: ['#4f9a6a', '#2f6e4c', '#20503a', '#5a4a6a', '#2e2440', '#76658a'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#0b0d2e', '#141848', '#1f2766', '#2f3a80']);
      const mx = (w * 0.8) | 0, my = (h * 0.15) | 0;
      Pix.disc(c, mx, my, 9, '#fff3b0');
      Pix.disc(c, mx + 4, my - 3, 8, '#0b0d2e');
      hills(c, w, h, h - 12, '#1c2a55', '#141f42', 18, 0.04, 30);
    },
    init(w, h) { return drift(60, () => ({ x: randInt(0, w), y: randInt(0, (h * 0.75) | 0), p: rand(0, 6.3), v: rand(1, 3), big: Math.random() < 0.15 })); },
    fx(c, w, h, dt, st) {
      for (const o of st) {
        o.p += o.v * dt;
        if (Math.sin(o.p) < -0.3) continue;
        c.fillStyle = Math.sin(o.p) > 0.6 ? '#ffffff' : '#9fb4ff';
        c.fillRect(o.x, o.y, 1, 1);
        if (o.big && Math.sin(o.p) > 0.6) { c.fillRect(o.x - 1, o.y, 3, 1); c.fillRect(o.x, o.y - 1, 1, 3); }
      }
    },
  },
  { id: 'sakura', name: '벚꽃 동산', price: 400,
    ground: ['#a6e88a', '#74c95a', '#4f9a3e', '#a8693a', '#6e4022', '#c4864f'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#ffe9f2', '#ffd6e7', '#ffc2db']);
      for (let i = 0; i < 6; i++) {
        const x = ((i + 0.5) * w / 6 + Math.sin(i * 7) * 10) | 0, y = h - 30 - (i % 2) * 8;
        c.fillStyle = '#8a5a44'; c.fillRect(x - 1, y, 3, 30);
        Pix.disc(c, x, y - 4, 10, '#ffa8c8'); Pix.disc(c, x - 6, y, 7, '#ff8fb8'); Pix.disc(c, x + 7, y - 1, 7, '#ffc2da');
      }
    },
    init(w, h) { return drift(24, () => ({ x: rand(0, w), y: rand(0, h), v: rand(12, 26), p: rand(0, 6.3) })); },
    fx(c, w, h, dt, st) {
      for (const o of st) {
        o.y += o.v * dt; o.p += dt * 2; o.x += Math.sin(o.p) * 10 * dt;
        if (o.y > h) { o.y = -4; o.x = rand(0, w); }
        c.drawImage(pspr('petal', '#ff8fb8'), Math.round(o.x), Math.round(o.y));
      }
    },
  },
  { id: 'ocean', name: '바닷속', price: 500,
    ground: ['#ffe9a8', '#f2cf73', '#c9a44f', '#8a7a6a', '#4e443a', '#a8988a'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#8ad8ff', '#4fb0ec', '#2f80cc', '#1f5aa0', '#173f7a']);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 5; i++) for (let y = 0; y < h; y += 2) c.fillRect(((i * w / 5) + 12 - y * 0.4) | 0, y, 6, 1);
      for (let i = 0; i < 8; i++) {
        const x = (i < 4 ? i * 7 + 4 : w - (i - 4) * 7 - 6), sh = 20 + (i * 13) % 18;
        for (let y = 0; y < sh; y++) { c.fillStyle = y % 3 ? '#2f9e44' : '#51cf66'; c.fillRect(x + Math.round(Math.sin(y * 0.4 + i) * 1.5), h - 14 - y, 2, 1); }
      }
    },
    init(w, h) { return drift(16, () => ({ x: rand(0, w), y: rand(0, h), v: rand(10, 22), p: rand(0, 6.3) })); },
    fx(c, w, h, dt, st) {
      for (const o of st) {
        o.y -= o.v * dt; o.p += dt * 3;
        if (o.y < -6) { o.y = h; o.x = rand(0, w); }
        c.drawImage(pspr('bubble', '#d0f0ff'), Math.round(o.x + Math.sin(o.p) * 2), Math.round(o.y));
      }
    },
  },
  { id: 'space', name: '우주 정거장', price: 600,
    ground: ['#d6d9e2', '#a3a8b5', '#7a7f8c', '#5a5f6a', '#3a3e48', '#7a7f8c'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#08031c', '#140a38', '#25105a', '#3b1670']);
      const px = (w * 0.22) | 0, py = (h * 0.25) | 0, r = Math.max(8, (Math.min(w, h) * 0.08) | 0);
      Pix.disc(c, px, py, r, '#ff8fa3');
      c.fillStyle = '#e66a83'; for (let y = -r; y <= r; y += 3) c.fillRect(px - r, py + y, r * 2, 1);
      c.fillStyle = '#ffd9a0';
      for (let x = -r * 2; x <= r * 2; x++) { const y = Math.round(x * -0.25); if (Math.abs(x) > r * 0.8 || y > 0) c.fillRect(px + x, py + y, 1, 1); }
      c.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) c.fillRect((Math.sin(i * 91.7) * 0.5 + 0.5) * w | 0, (Math.cos(i * 37.1) * 0.5 + 0.5) * h * 0.85 | 0, 1, 1);
    },
    init(w, h) { return drift(40, () => ({ x: rand(0, w), y: rand(0, h), v: rand(3, 14) })); },
    fx(c, w, h, dt, st) {
      for (const o of st) { o.y += o.v * dt; if (o.y > h) { o.y = 0; o.x = rand(0, w); } c.fillStyle = o.v > 10 ? '#ffffff' : '#a9a3d8'; c.fillRect(o.x | 0, o.y | 0, 1, 1); }
    },
  },
  { id: 'candy', name: '사탕 나라', price: 600,
    ground: ['#ffb8dc', '#f783ac', '#c9568f', '#7a4a2a', '#4e2e18', '#9a6238'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#c9f0ff', '#e3e8ff', '#ffe0f0', '#fff6c9']);
      for (let i = 0; i < 4; i++) {
        const x = i < 2 ? 10 + i * 18 : w - 12 - (i - 2) * 18, top = h - 50 + (i % 2) * 10;
        c.fillStyle = '#ffffff'; c.fillRect(x, top, 2, h - top);
        Pix.disc(c, x + 1, top - 6, 7, pick(['#ff6b9a', '#74c0fc', '#ffd43b', '#9775fa']));
        c.fillStyle = '#ffffff'; c.fillRect(x - 2, top - 8, 2, 2);
      }
    },
    init(w, h) { return drift(10, () => ({ x: rand(0, w), y: rand(0, h * 0.7), p: rand(0, 6.3), col: pick(RAINBOW) })); },
    fx(c, w, h, dt, st) {
      for (const o of st) { o.p += dt * 1.5; c.drawImage(pspr('candy', o.col), Math.round(o.x), Math.round(o.y + Math.sin(o.p) * 3)); }
    },
  },
  { id: 'snow', name: '눈 마을', price: 500,
    ground: ['#ffffff', '#e3eef8', '#b8cde0', '#7aa2c4', '#4e7698', '#a8c6e0'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#8ab8e6', '#a9cdf2', '#c8e0fa', '#e6f2ff']);
      for (let i = 0; i < 7; i++) {
        const x = ((i + 0.5) * w / 7) | 0, s = 16 + (i * 5) % 10;
        pine(c, x, h - 14 - s - 3, s, '#2f7a4a', '#1f5a38', true);
      }
    },
    init(w, h) { return drift(40, () => ({ x: rand(0, w), y: rand(0, h), v: rand(10, 24), p: rand(0, 6.3), big: Math.random() < 0.2 })); },
    fx(c, w, h, dt, st) {
      for (const o of st) {
        o.y += o.v * dt; o.p += dt; o.x += Math.sin(o.p) * 6 * dt;
        if (o.y > h) { o.y = -3; o.x = rand(0, w); }
        if (o.big) c.drawImage(pspr('flake', '#ffffff'), o.x | 0, o.y | 0);
        else { c.fillStyle = '#ffffff'; c.fillRect(o.x | 0, o.y | 0, 1, 1); }
      }
    },
  },
  { id: 'aurora', name: '오로라', price: 800,
    ground: ['#eef4fa', '#c8d6e6', '#9fb0c4', '#4a5a6e', '#2a3444', '#62748a'],
    paint(c, w, h) {
      Pix.bands(c, w, h, ['#030b1c', '#081a33', '#0e284a', '#163a62']);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 50; i++) c.fillRect((Math.sin(i * 12.9) * 0.5 + 0.5) * w | 0, (Math.cos(i * 78.2) * 0.5 + 0.5) * h * 0.8 | 0, 1, 1);
      hills(c, w, h, h - 12, '#0b1a30', '#071222', 26, 0.025, 50);
    },
    init() { return { t: 0 }; },
    fx(c, w, h, dt, st) {
      st.t += dt;
      const bands = [['#38d9a9', 0.22, 1], ['#9775fa', 0.32, 1.3], ['#63e6be', 0.15, 0.8]];
      for (const [col, yy, sp] of bands) {
        c.fillStyle = col;
        for (let x = 0; x < w; x += 2) {
          const y = Math.round(h * yy + Math.sin(x * 0.03 + st.t * sp) * 10 + Math.sin(x * 0.08 + st.t) * 3);
          const len = 10 + Math.round((Math.sin(x * 0.05 + st.t * sp * 1.7) + 1) * 8);
          for (let k = 0; k < len; k += 1) if ((k + x) % (k > len * 0.6 ? 3 : 1) === 0) c.fillRect(x, y + k, 2, 1);
        }
      }
    },
  },
];
const THEME_MAP = new Map(THEMES.map(t => [t.id, t]));

// 테마 미리보기 그림 (상점용)
function themeThumb(t, w = 100, h = 56) {
  const cv = Pix.canvas(w, h), c = cv.getContext('2d');
  t.paint(c, w, h);
  const st = t.init(w, h);
  t.fx(c, w, h, 0.016, st);
  drawGround(c, w, h, 12, t.ground, 3);
  return cv;
}
// 땅: 풀 + 벽돌
function drawGround(c, w, h, gh, g, seed = 1) {
  const top = h - gh;
  const [g1, g2, g3, b1, b2, b3] = g;
  c.fillStyle = g2; c.fillRect(0, top, w, 4);
  c.fillStyle = g1; c.fillRect(0, top, w, 1);
  c.fillStyle = g3; c.fillRect(0, top + 3, w, 1);
  let s = seed * 9301;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let x = 0; x < w; x += 1 + ((rnd() * 4) | 0)) {
    c.fillStyle = rnd() < 0.5 ? g1 : g2;
    c.fillRect(x, top - 1 - ((rnd() * 2) | 0), 1, 2);
  }
  c.fillStyle = b1; c.fillRect(0, top + 4, w, gh - 4);
  c.fillStyle = b2;
  let row = 0;
  for (let y = top + 4; y < h; y += 5, row++) {
    c.fillRect(0, y + 4, w, 1);
    for (let x = row % 2 ? 4 : 0; x < w; x += 9) c.fillRect(x, y, 1, 4);
  }
  c.fillStyle = b3;
  row = 0;
  for (let y = top + 4; y < h; y += 5, row++) for (let x = (row % 2 ? 4 : 0) + 1; x < w; x += 9) c.fillRect(x, y, 5, 1);
}
