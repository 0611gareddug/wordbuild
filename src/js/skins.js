// 스킨: 배경 테마 + 쌓기 효과, 파티클 시스템
const Particles = {
  list: [],
  MAX: 320,
  add(p) {
    if (this.list.length >= this.MAX) this.list.shift();
    p.age = 0; p.rot = p.rot || 0; p.vr = p.vr || 0; p.g = p.g || 0; p.drag = p.drag || 1;
    this.list.push(p);
  },
  update(dt) {
    const L = this.list;
    let j = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vy += p.g * dt;
      p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      L[j++] = p;
    }
    L.length = j;
  },
  draw(c) {
    for (const p of this.list) {
      const k = p.age / p.life;
      c.globalAlpha = p.fade === false ? 1 : clamp(1 - k * k, 0, 1);
      drawShape(c, p, k);
    }
    c.globalAlpha = 1;
  },
  clear() { this.list.length = 0; },
};

function starPath(c, r, n = 5, inner = 0.45) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n - Math.PI / 2, rr = i % 2 ? r * inner : r;
    i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
}
function heartPath(c, s) {
  c.beginPath();
  c.moveTo(0, s * 0.35);
  c.bezierCurveTo(-s * 1.1, -s * 0.3, -s * 0.45, -s * 1.05, 0, -s * 0.45);
  c.bezierCurveTo(s * 0.45, -s * 1.05, s * 1.1, -s * 0.3, 0, s * 0.35);
  c.closePath();
}
function drawShape(c, p, k) {
  c.save();
  c.translate(p.x, p.y);
  if (p.rot) c.rotate(p.rot);
  c.fillStyle = p.color;
  const s = p.size * (p.grow ? 1 + k * p.grow : 1);
  switch (p.kind) {
    case 'star': starPath(c, s); c.fill(); break;
    case 'heart': heartPath(c, s); c.fill(); break;
    case 'rect': c.fillRect(-s / 2, -s / 4, s, s / 2); break;
    case 'petal':
      c.beginPath(); c.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2); c.fill(); break;
    case 'ring':
      c.strokeStyle = p.color; c.lineWidth = Math.max(1, p.lw * (1 - k));
      c.beginPath(); c.arc(0, 0, s, Math.PI, 0); c.stroke(); break;
    case 'bubble':
      c.strokeStyle = p.color; c.lineWidth = 1.5;
      c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke();
      c.globalAlpha *= 0.5; c.beginPath(); c.arc(-s * 0.35, -s * 0.35, s * 0.25, 0, Math.PI * 2); c.fill(); break;
    case 'text':
      c.font = `${s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.text, 0, 0); break;
    case 'spark':
      c.fillRect(-s / 2, -s * 2, s, s * 4); break;
    default:
      c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

// ---- 쌓기 효과 ----
const RAINBOW = ['#ff8fa3', '#ffb86b', '#ffe066', '#8ce99a', '#74c0fc', '#b197fc'];
const EFFECTS = [
  { id: 'puff', name: '몽글 먼지', price: 0, icon: '☁️', spawn(x, y, w) {
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      Particles.add({ x: x + side * w * rand(0.3, 0.5), y, vx: side * rand(20, 70), vy: rand(-25, -5), size: rand(3, 6), grow: 1.2, life: rand(0.4, 0.7), color: 'rgba(255,255,255,0.9)', drag: 0.96 });
    }
  } },
  { id: 'sparkle', name: '반짝 별', price: 300, icon: '⭐', spawn(x, y, w) {
    for (let i = 0; i < 12; i++) {
      const a = rand(-Math.PI, 0), v = rand(60, 160);
      Particles.add({ kind: 'star', x: x + rand(-w / 2, w / 2), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160, size: rand(3, 7), vr: rand(-6, 6), life: rand(0.6, 1), color: pick(['#ffe066', '#fff3bf', '#ffd43b']) });
    }
  } },
  { id: 'heart', name: '하트 뿅뿅', price: 400, icon: '💗', spawn(x, y, w) {
    for (let i = 0; i < 8; i++) {
      Particles.add({ kind: 'heart', x: x + rand(-w / 2, w / 2), y, vx: rand(-25, 25), vy: rand(-90, -50), size: rand(5, 9), life: rand(0.8, 1.3), color: pick(['#ff8fab', '#ffb3c6', '#ff6b9a']), vr: rand(-1, 1) });
    }
  } },
  { id: 'confetti', name: '꽃가루 팡', price: 500, icon: '🎉', spawn(x, y, w) {
    for (let i = 0; i < 22; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), v = rand(120, 260);
      Particles.add({ kind: 'rect', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 380, drag: 0.985, size: rand(5, 9), vr: rand(-12, 12), life: rand(0.9, 1.4), color: pick(RAINBOW) });
    }
  } },
  { id: 'firework', name: '불꽃놀이', price: 700, icon: '🎆', spawn(x, y, w) {
    const cy = y - 40, col = pick(RAINBOW);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, v = rand(90, 140);
      Particles.add({ x, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 90, drag: 0.95, size: rand(1.8, 3), life: rand(0.6, 0.9), color: i % 3 ? col : '#fff' });
    }
  } },
  { id: 'note', name: '음표 둥실', price: 500, icon: '🎵', spawn(x, y, w) {
    for (let i = 0; i < 6; i++) {
      Particles.add({ kind: 'text', text: pick(['♪', '♫', '♬']), x: x + rand(-w / 2, w / 2), y, vx: rand(-30, 30), vy: rand(-80, -40), size: rand(14, 20), life: rand(0.9, 1.3), color: pick(['#845ef7', '#4dabf7', '#f06595']), vr: rand(-1.5, 1.5) });
    }
  } },
  { id: 'petal', name: '꽃잎 흩날림', price: 600, icon: '🌸', spawn(x, y, w) {
    for (let i = 0; i < 14; i++) {
      Particles.add({ kind: 'petal', x: x + rand(-w / 2, w / 2), y, vx: rand(-90, 90), vy: rand(-120, -40), g: 110, drag: 0.97, size: rand(3, 6), vr: rand(-5, 5), life: rand(1, 1.5), color: pick(['#ffc9de', '#ffa8c5', '#fff0f6']) });
    }
  } },
  { id: 'rainbow', name: '무지개 링', price: 800, icon: '🌈', spawn(x, y, w) {
    RAINBOW.forEach((col, i) => Particles.add({ kind: 'ring', x, y, vx: 0, vy: 0, size: w * 0.35 + i * 4, grow: 1.4, lw: 4, life: 0.7 + i * 0.04, color: col }));
  } },
  { id: 'bubble', name: '비눗방울', price: 400, icon: '🫧', spawn(x, y, w) {
    for (let i = 0; i < 9; i++) {
      Particles.add({ kind: 'bubble', x: x + rand(-w / 2, w / 2), y, vx: rand(-20, 20), vy: rand(-70, -30), size: rand(4, 9), life: rand(1, 1.6), color: pick(['#a5d8ff', '#d0bfff', '#c3fae8']) });
    }
  } },
  { id: 'lightning', name: '번쩍 번개', price: 900, icon: '⚡', spawn(x, y, w) {
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), v = rand(140, 240);
      Particles.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.9, rot: a + Math.PI / 2, size: rand(1.5, 2.5), life: rand(0.25, 0.45), color: pick(['#fff3bf', '#ffd43b', '#ffffff']) });
    }
    Particles.add({ kind: 'ring', x, y, vx: 0, vy: 0, size: w * 0.3, grow: 2.2, lw: 3, life: 0.35, color: '#ffe066' });
  } },
];
const EFFECT_MAP = new Map(EFFECTS.map(e => [e.id, e]));

// ---- 배경 테마 ----
// paint(c, w, h): 정적 배경을 한 번 그림  /  fx: 움직이는 요소
function grad(c, h, stops) {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}
function cloud(c, x, y, s, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, s, 0, Math.PI * 2); c.arc(x + s * 0.9, y - s * 0.35, s * 0.8, 0, Math.PI * 2);
  c.arc(x + s * 1.7, y, s * 0.75, 0, Math.PI * 2); c.arc(x + s * 0.8, y + s * 0.25, s * 0.85, 0, Math.PI * 2);
  c.fill();
}
function makeDrift(n, w, h, f) { const a = []; for (let i = 0; i < n; i++) a.push(f(i, w, h)); return a; }

const THEMES = [
  { id: 'sky', name: '파스텔 하늘', price: 0, swatch: 'linear-gradient(#a9dcff,#fde2f0)',
    ground: ['#9be3a6', '#6fcf87'], label: '#4b3c63',
    paint(c, w, h) { c.fillStyle = grad(c, h, [[0, '#a9dcff'], [0.7, '#dff1ff'], [1, '#fde2f0']]); c.fillRect(0, 0, w, h); },
    init(w, h) { return makeDrift(5, w, h, i => ({ x: rand(0, w), y: rand(h * 0.05, h * 0.55), s: rand(14, 26), v: rand(6, 14) })); },
    fx(c, w, h, dt, st) { for (const o of st) { o.x += o.v * dt; if (o.x > w + 60) o.x = -80; cloud(c, o.x, o.y, o.s, 'rgba(255,255,255,0.85)'); } },
  },
  { id: 'sunset', name: '노을 지는 저녁', price: 300, swatch: 'linear-gradient(#ffb4a2,#b5838d)',
    ground: ['#e5989b', '#b5838d'], label: '#4a2c3a',
    paint(c, w, h) {
      c.fillStyle = grad(c, h, [[0, '#6d597a'], [0.45, '#e56b6f'], [0.75, '#ffb4a2'], [1, '#ffd6a5']]); c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,236,179,0.9)'; c.beginPath(); c.arc(w * 0.72, h * 0.7, Math.min(w, h) * 0.12, 0, Math.PI * 2); c.fill();
    },
    init(w, h) { return makeDrift(4, w, h, () => ({ x: rand(0, w), y: rand(h * 0.1, h * 0.5), s: rand(12, 22), v: rand(5, 10) })); },
    fx(c, w, h, dt, st) { for (const o of st) { o.x += o.v * dt; if (o.x > w + 60) o.x = -80; cloud(c, o.x, o.y, o.s, 'rgba(255,200,200,0.55)'); } },
  },
  { id: 'night', name: '반짝이는 밤', price: 400, swatch: 'linear-gradient(#1b1d4a,#4a4e9c)',
    ground: ['#3b3f7a', '#2a2d5e'], label: '#f1f0ff', nameCol: '#f1f0ff',
    paint(c, w, h) {
      c.fillStyle = grad(c, h, [[0, '#14163a'], [0.7, '#2f3270'], [1, '#5a5fa8']]); c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff9db'; c.beginPath(); c.arc(w * 0.8, h * 0.15, 22, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#14163a'; c.beginPath(); c.arc(w * 0.8 + 9, h * 0.15 - 6, 20, 0, Math.PI * 2); c.fill();
    },
    init(w, h) { return makeDrift(60, w, h, () => ({ x: rand(0, w), y: rand(0, h * 0.85), s: rand(0.6, 1.8), p: rand(0, 6.28), v: rand(1, 3) })); },
    fx(c, w, h, dt, st) {
      c.fillStyle = '#fff';
      for (const o of st) { o.p += o.v * dt; c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(o.p)); c.fillRect(o.x, o.y, o.s * 1.6, o.s * 1.6); }
      c.globalAlpha = 1;
    },
  },
  { id: 'sakura', name: '벚꽃 길', price: 400, swatch: 'linear-gradient(#ffe3ee,#ffc2d8)',
    ground: ['#c3e6a8', '#a3d18a'], label: '#5c3550',
    paint(c, w, h) { c.fillStyle = grad(c, h, [[0, '#fff0f6'], [0.6, '#ffdeeb'], [1, '#fcc2d7']]); c.fillRect(0, 0, w, h); },
    init(w, h) { return makeDrift(26, w, h, () => ({ x: rand(0, w), y: rand(0, h), s: rand(3, 5.5), v: rand(25, 55), p: rand(0, 6.28) })); },
    fx(c, w, h, dt, st) {
      c.fillStyle = '#ffa8c5';
      for (const o of st) {
        o.y += o.v * dt; o.p += dt * 2; o.x += Math.sin(o.p) * 18 * dt;
        if (o.y > h + 10) { o.y = -10; o.x = rand(0, w); }
        c.save(); c.translate(o.x, o.y); c.rotate(o.p); c.beginPath(); c.ellipse(0, 0, o.s, o.s * 0.55, 0, 0, 6.29); c.fill(); c.restore();
      }
    },
  },
  { id: 'ocean', name: '바닷속', price: 500, swatch: 'linear-gradient(#74c0fc,#1864ab)',
    ground: ['#ffe8a3', '#f5d36b'], label: '#ffffff',
    paint(c, w, h) {
      c.fillStyle = grad(c, h, [[0, '#a5d8ff'], [0.5, '#4dabf7'], [1, '#1c5fa8']]); c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 5; i++) { const x = (w / 5) * i + 20; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x - 30, h); c.lineTo(x - 60, h); c.fill(); }
    },
    init(w, h) { return makeDrift(22, w, h, () => ({ x: rand(0, w), y: rand(0, h), s: rand(2, 6), v: rand(20, 45), p: rand(0, 6.28) })); },
    fx(c, w, h, dt, st) {
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2;
      for (const o of st) {
        o.y -= o.v * dt; o.p += dt * 3; if (o.y < -10) { o.y = h + 10; o.x = rand(0, w); }
        c.beginPath(); c.arc(o.x + Math.sin(o.p) * 4, o.y, o.s, 0, 6.29); c.stroke();
      }
    },
  },
  { id: 'space', name: '우주 정거장', price: 600, swatch: 'linear-gradient(#240046,#5a189a)',
    ground: ['#adb5bd', '#868e96'], label: '#f3e8ff',
    paint(c, w, h) {
      c.fillStyle = grad(c, h, [[0, '#10002b'], [0.6, '#3c096c'], [1, '#7b2cbf']]); c.fillRect(0, 0, w, h);
      const px = w * 0.2, py = h * 0.25, r = Math.min(w, h) * 0.08;
      c.fillStyle = '#ffb3c1'; c.beginPath(); c.arc(px, py, r, 0, 6.29); c.fill();
      c.strokeStyle = 'rgba(255,230,180,0.8)'; c.lineWidth = 3; c.beginPath(); c.ellipse(px, py, r * 1.7, r * 0.45, -0.3, 0, 6.29); c.stroke();
    },
    init(w, h) { return makeDrift(70, w, h, () => ({ x: rand(0, w), y: rand(0, h), s: rand(0.5, 2), v: rand(4, 20) })); },
    fx(c, w, h, dt, st) {
      c.fillStyle = '#fff';
      for (const o of st) { o.y += o.v * dt; if (o.y > h) { o.y = 0; o.x = rand(0, w); } c.fillRect(o.x, o.y, o.s, o.s); }
    },
  },
  { id: 'candy', name: '사탕 나라', price: 600, swatch: 'repeating-linear-gradient(45deg,#ffd6e8 0 10px,#d6f5ff 10px 20px)',
    ground: ['#ffadd2', '#f783ac'], label: '#5a2a4a',
    paint(c, w, h) {
      c.fillStyle = grad(c, h, [[0, '#e7f5ff'], [0.5, '#fff0f6'], [1, '#fff9db']]); c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.18;
      for (let i = -h; i < w; i += 36) { c.fillStyle = i / 36 % 2 ? '#ff8fab' : '#74c0fc'; c.beginPath(); c.moveTo(i, h); c.lineTo(i + 18, h); c.lineTo(i + 18 + h, 0); c.lineTo(i + h, 0); c.fill(); }
      c.globalAlpha = 1;
    },
    init(w, h) { return makeDrift(14, w, h, () => ({ x: rand(0, w), y: rand(0, h * 0.8), s: rand(5, 10), p: rand(0, 6.28), col: pick(RAINBOW) })); },
    fx(c, w, h, dt, st) {
      for (const o of st) {
        o.p += dt; const y = o.y + Math.sin(o.p) * 8;
        c.fillStyle = o.col; c.beginPath(); c.arc(o.x, y, o.s, 0, 6.29); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(o.x - o.s * 0.3, y - o.s * 0.3, o.s * 0.3, 0, 6.29); c.fill();
      }
    },
  },
  { id: 'snow', name: '눈 오는 겨울', price: 500, swatch: 'linear-gradient(#d0ebff,#f8f9fa)',
    ground: ['#ffffff', '#dee2e6'], label: '#364fc7',
    paint(c, w, h) { c.fillStyle = grad(c, h, [[0, '#a5c8f0'], [0.6, '#d0ebff'], [1, '#f1f6ff']]); c.fillRect(0, 0, w, h); },
    init(w, h) { return makeDrift(50, w, h, () => ({ x: rand(0, w), y: rand(0, h), s: rand(1.2, 3.2), v: rand(18, 45), p: rand(0, 6.28) })); },
    fx(c, w, h, dt, st) {
      c.fillStyle = '#fff';
      for (const o of st) {
        o.y += o.v * dt; o.p += dt; o.x += Math.sin(o.p) * 10 * dt;
        if (o.y > h + 5) { o.y = -5; o.x = rand(0, w); }
        c.beginPath(); c.arc(o.x, o.y, o.s, 0, 6.29); c.fill();
      }
    },
  },
  { id: 'aurora', name: '오로라', price: 800, swatch: 'linear-gradient(#0b2545,#38d9a9)',
    ground: ['#e9ecef', '#ced4da'], label: '#e6fcf5',
    paint(c, w, h) {
      c.fillStyle = grad(c, h, [[0, '#06142e'], [0.6, '#0b2545'], [1, '#13315c']]); c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; for (let i = 0; i < 50; i++) { c.globalAlpha = Math.random() * 0.8; c.fillRect(Math.random() * w, Math.random() * h * 0.8, 1.4, 1.4); }
      c.globalAlpha = 1;
    },
    init() { return { t: 0 }; },
    fx(c, w, h, dt, st) {
      st.t += dt;
      const bands = [['rgba(56,217,169,0.22)', 0.25, 1], ['rgba(151,117,250,0.18)', 0.35, 1.4], ['rgba(99,230,190,0.16)', 0.18, 0.8]];
      for (const [col, yy, sp] of bands) {
        c.fillStyle = col; c.beginPath(); c.moveTo(0, h * yy + 40);
        for (let x = 0; x <= w; x += 24) c.lineTo(x, h * yy + Math.sin(x * 0.012 + st.t * sp) * 26 + Math.sin(x * 0.03 + st.t) * 10);
        for (let x = w; x >= 0; x -= 24) c.lineTo(x, h * yy + 70 + Math.sin(x * 0.01 + st.t * sp) * 30);
        c.fill();
      }
    },
  },
];
const THEME_MAP = new Map(THEMES.map(t => [t.id, t]));
