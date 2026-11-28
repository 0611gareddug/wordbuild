// 슬라임: 파츠 조합 + 도트 직접 찍기 (16×16)
const Slime = (() => {
  const CH = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const BODIES = [
    { id: 'green', name: '초록', c: ['#5ccf4a', '#a6ef8f', '#3f9e3a', '#1f5a2a'] },
    { id: 'blue', name: '파랑', c: ['#4aa8f0', '#9fd4ff', '#2f74c4', '#1a3a70'] },
    { id: 'pink', name: '분홍', c: ['#ff8fc0', '#ffd0e4', '#d65f95', '#7a2a52'] },
    { id: 'yellow', name: '노랑', c: ['#ffd84a', '#fff3a0', '#d4a52a', '#6e5014'] },
    { id: 'purple', name: '보라', c: ['#a77be6', '#d6c0ff', '#7650bf', '#3d2770'] },
    { id: 'orange', name: '주황', c: ['#ff9c45', '#ffd09c', '#d06a24', '#6e3410'] },
    { id: 'red', name: '빨강', c: ['#f0525e', '#ffa3a9', '#b8343f', '#5e1520'] },
    { id: 'mint', name: '민트', c: ['#6ee6c3', '#c2fbe9', '#3fb08f', '#1b5a48'] },
    { id: 'gray', name: '회색', c: ['#a5acb8', '#e0e4ea', '#747c8a', '#3a3f48'] },
    { id: 'black', name: '검정', c: ['#4a4a5e', '#7d7d96', '#2e2e3c', '#121218'] },
    { id: 'white', name: '하양', c: ['#f4f4f8', '#ffffff', '#c8ccd6', '#6a6e7a'] },
  ];
  const COMMON = {
    k: '#1f1a2e', w: '#ffffff', y: '#ffd84a', Y: '#c99a1e', r: '#e8414c', R: '#9e2433',
    p: '#ff8fc0', P: '#d65f95', b: '#4a8ff0', B: '#2a4f9e', v: '#a77be6', g: '#5ccf4a',
    G: '#2f8a3b', l: '#f4e4c1', n: '#8b5a2b', e: '#9aa0a8', c: '#8fd8ff', o: '#ff9c45',
  };
  // 팔레트 (색 → 문자)
  const PAL = [];
  const IDX = new Map();
  const add = hex => { if (!IDX.has(hex) && PAL.length < CH.length) { IDX.set(hex, CH[PAL.length]); PAL.push(hex); } };
  Object.values(COMMON).forEach(add);
  BODIES.forEach(b => b.c.forEach(add));
  const HEX = new Map(PAL.map((h, i) => [CH[i], h]));

  const BODY = [
    '................', '................', '................', '................', '................',
    '......OOOO......', '....OOLLBBOO....', '...OLLBBBBBBO...', '..OLBBBBBBBBBO..', '..OBBBBBBBBBBO..',
    '.OBBBBBBBBBBBBO.', '.OBBBBBBBBBBBBO.', '.OBBBBBBBBBBBBO.', '.OSBBBBBBBBBBSO.', '..OSSSSSSSSSSO..',
    '...OOOOOOOOOO...',
  ];
  // 파츠: [x, y, 줄들]  (문자는 COMMON 색)
  const PARTS = {
    eyes: [
      { id: 'dot', name: '콩알', px: [[5, 9, ['k']], [5, 10, ['k']], [10, 9, ['k']], [10, 10, ['k']]] },
      { id: 'big', name: '초롱', px: [[4, 9, ['wk', 'kk']], [10, 9, ['wk', 'kk']]] },
      { id: 'happy', name: '웃음', px: [[4, 9, ['.k.', 'k.k']], [9, 9, ['.k.', 'k.k']]] },
      { id: 'sleepy', name: '졸림', px: [[4, 10, ['kk']], [10, 10, ['kk']]] },
      { id: 'angry', name: '화남', px: [[4, 9, ['k.', '.k']], [10, 9, ['.k', 'k.']]] },
      { id: 'star', name: '반짝', px: [[4, 8, ['.y.', 'yyy', '.y.']], [9, 8, ['.y.', 'yyy', '.y.']]] },
      { id: 'heart', name: '하트', px: [[4, 9, ['r.r', '.r.']], [9, 9, ['r.r', '.r.']]] },
      { id: 'wink', name: '윙크', px: [[5, 9, ['k', 'k']], [9, 10, ['kk']]] },
      { id: 'dizzy', name: '어질', px: [[4, 9, ['k.k', '.k.', 'k.k']], [9, 9, ['k.k', '.k.', 'k.k']]] },
    ],
    mouth: [
      { id: 'smile', name: '방긋', px: [[6, 12, ['k..k', '.kk.']]] },
      { id: 'open', name: '와!', px: [[7, 12, ['kk', 'rr']]] },
      { id: 'cat', name: '냥', px: [[6, 12, ['k.k.k', '.k.k.']]] },
      { id: 'flat', name: '무표정', px: [[7, 12, ['kk']]] },
      { id: 'tongue', name: '메롱', px: [[6, 12, ['kkkk', '..p.']]] },
      { id: 'oh', name: '오', px: [[7, 11, ['kk', 'kk']]] },
      { id: 'teeth', name: '이빨', px: [[6, 12, ['kwwk']]] },
      { id: 'none', name: '없음', px: [] },
    ],
    hat: [
      { id: 'none', name: '없음', px: [] },
      { id: 'crown', name: '왕관', px: [[4, 2, ['y..yy..y', 'yy.yy.yy', 'yyyyyyyy', 'YrYYYYrY']]] },
      { id: 'bow', name: '리본', px: [[9, 3, ['pp.pp', 'pPpPp', 'pp.pp']]] },
      { id: 'beanie', name: '털모자', px: [[4, 1, ['...ww...', '..bbbb..', '.bbbbbb.', 'bbbbbbbb', 'BBBBBBBB']]] },
      { id: 'party', name: '고깔', px: [[5, 0, ['..yy..', '..vv..', '.vpvv.', '.vvpv.', 'vpvvpv']]] },
      { id: 'sprout', name: '새싹', px: [[6, 1, ['g...g', 'gg.gg', '.ggg.', '..G..', '..G..']]] },
      { id: 'tophat', name: '신사모', px: [[5, 0, ['.kkkk.', '.kkkk.', '.krrk.', '.kkkk.', 'kkkkkk']]] },
      { id: 'flower', name: '꽃핀', px: [[10, 3, ['.w.', 'wyw', '.w.']]] },
      { id: 'cap', name: '야구모자', px: [[4, 3, ['..rrrr..', '.rrwwrr.', 'rrrrrrrrRR']]] },
      { id: 'halo', name: '천사링', px: [[5, 1, ['.yyyy.', 'y....y', '.yyyy.']]] },
      { id: 'horn', name: '뿔', px: [[4, 3, ['r......r', 'rr....rr']]] },
      { id: 'chef', name: '요리사', px: [[5, 0, ['.wwww.', 'wwwwww', 'wwwwww', '.eeee.', '.wwww.']]] },
    ],
    acc: [
      { id: 'none', name: '없음', px: [] },
      { id: 'blush', name: '발그레', px: [[3, 11, ['pp']], [11, 11, ['pp']]] },
      { id: 'glasses', name: '선글라스', px: [[3, 8, ['kkkk..kkkk', 'kckkkkkcBk', '.kk....kk.']]] },
      { id: 'round', name: '동글안경', px: [[3, 8, ['.kk...kk.', 'k..kkk..k', '.kk...kk.']]] },
      { id: 'mustache', name: '콧수염', px: [[5, 11, ['.kkkk.', 'kk..kk']]] },
      { id: 'bandage', name: '반창고', px: [[11, 7, ['lll', 'lnl']]] },
      { id: 'sweat', name: '땀방울', px: [[12, 6, ['c.', 'cc', 'cc']]] },
      { id: 'star', name: '별스티커', px: [[11, 7, ['.y.', 'yyy', '.y.']]] },
      { id: 'scarf', name: '목도리', px: [[2, 13, ['rrrrrrrrrrrr', '.........rR.', '.........rR.']]] },
    ],
  };
  const CATS = [
    { id: 'body', name: '몸 색' }, { id: 'eyes', name: '눈' }, { id: 'mouth', name: '입' },
    { id: 'hat', name: '모자' }, { id: 'acc', name: '장식' },
  ];
  const DEF = { body: 'green', eyes: 'dot', mouth: 'smile', hat: 'none', acc: 'none', px: '' };

  function stamp(grid, part) {
    for (const [ox, oy, rows] of part.px) {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === '.') continue;
          const gx = ox + x, gy = oy + y;
          if (gx < 0 || gy < 0 || gx > 15 || gy > 15) continue;
          grid[gy * 16 + gx] = IDX.get(COMMON[ch]);
        }
      });
    }
  }
  const find = (cat, id) => PARTS[cat].find(p => p.id === id) || PARTS[cat][0];

  // 파츠 조합 → 256자 문자열
  function compose(cfg) {
    cfg = Object.assign({}, DEF, cfg);
    const body = BODIES.find(b => b.id === cfg.body) || BODIES[0];
    const [B, L, S, O] = body.c.map(h => IDX.get(h));
    const grid = new Array(256).fill('.');
    BODY.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        grid[y * 16 + x] = ch === 'B' ? B : ch === 'L' ? L : ch === 'S' ? S : ch === 'O' ? O : '.';
      }
    });
    const acc = find('acc', cfg.acc);
    const under = acc.id === 'blush' || acc.id === 'scarf';
    if (under) stamp(grid, acc);
    stamp(grid, find('eyes', cfg.eyes));
    stamp(grid, find('mouth', cfg.mouth));
    if (!under) stamp(grid, acc);
    stamp(grid, find('hat', cfg.hat));
    return grid.join('');
  }
  // 직접 찍은 도트 덮어쓰기: '.' 그대로, '_' 지움
  function apply(base, px) {
    if (!px || px.length !== 256) return base;
    let out = '';
    for (let i = 0; i < 256; i++) {
      const p = px[i];
      out += p === '.' ? base[i] : p === '_' ? '.' : (HEX.has(p) ? p : base[i]);
    }
    return out;
  }
  function sprite(cfg) { cfg = cfg || Store.d.slime || DEF; return apply(compose(cfg), cfg.px); }
  function valid(s) {
    if (typeof s !== 'string' || s.length !== 256) return false;
    for (const ch of s) if (ch !== '.' && !HEX.has(ch)) return false;
    return true;
  }

  const cache = new Map();
  function canvas(str) {
    if (!valid(str)) str = compose(DEF);
    let cv = cache.get(str);
    if (cv) return cv;
    if (cache.size > 64) cache.clear();
    cv = Pix.canvas(16, 16);
    const c = cv.getContext('2d');
    for (let i = 0; i < 256; i++) {
      const h = HEX.get(str[i]);
      if (h) { c.fillStyle = h; c.fillRect(i % 16, (i / 16) | 0, 1, 1); }
    }
    cache.set(str, cv);
    return cv;
  }
  // DOM용 확대 이미지 (캔버스 복사)
  function el(str, size = 48) {
    const cv = Pix.canvas(16, 16);
    cv.getContext('2d').drawImage(canvas(str), 0, 0);
    cv.className = 'slime-img';
    cv.style.width = cv.style.height = size + 'px';
    return cv;
  }

  // 그림이 시작되는 맨 윗줄
  function topRow(str) {
    if (!valid(str)) return 5;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (str[y * 16 + x] !== '.') return y;
    return 16;
  }
  return { BODIES, PARTS, CATS, DEF, PAL, HEX, IDX, compose, apply, sprite, valid, canvas, el, CH, topRow };
})();
