// 단어탑 빌드 스크립트
//  - src/data/topics.txt  → dist/data/topics.json
//  - src/data/dict2.txt   (+ 주제 단어 중 두 글자) → dist/data/dict2.txt
//  - src/js/*.js 를 순서대로 합쳐 난독화 → dist/app.js
//  - src/css/style.css 압축 → dist/style.css
//  - src/index.html → dist/index.html
// 사용법: node tools/build.mjs        (배포용, 난독화 적용)
//        node tools/build.mjs --dev  (개발용, 난독화 없음)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, process.env.OUT_DIR || 'docs');
const DEV = process.argv.includes('--dev');

const JS_ORDER = [
  'guard.js', 'util.js', 'hangul.js', 'store.js', 'audio.js', 'data.js',
  'pixel.js', 'slime.js', 'skins.js', 'render.js', 'server.js', 'net.js', 'ui.js', 'main.js',
];

function rm(p) { fs.rmSync(p, { recursive: true, force: true }); }
function mk(p) { fs.mkdirSync(p, { recursive: true }); }
function read(p) { return fs.readFileSync(p, 'utf8'); }
function write(p, s) { mk(path.dirname(p)); fs.writeFileSync(p, s); }

// ---------- 데이터 ----------
// src/js/hangul.js 의 Hangul.loose 와 같은 규칙
function looseKey(word) {
  let out = '';
  for (const ch of word) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) { out += ch; continue; }
    const ini = (c / 588) | 0, fin = c % 28;
    let med = ((c % 588) / 28) | 0;
    if (med === 1) med = 5; else if (med === 3) med = 7; else if (med === 10 || med === 11) med = 15;
    if (ini >= 12 && ini <= 14) {
      if (med === 2) med = 0; else if (med === 6) med = 4; else if (med === 12) med = 8; else if (med === 17) med = 13; else if (med === 7) med = 5;
    }
    out += String.fromCharCode(0xac00 + ini * 588 + med * 28 + fin);
  }
  return out;
}
function buildTopics() {
  // topics.txt 먼저, 그다음 topics_*.txt (이름순)
  const files = ['topics.txt', ...fs.readdirSync(path.join(SRC, 'data')).filter(f => /^topics_.+\.txt$/.test(f)).sort()];
  const lines = files.map(f => read(path.join(SRC, 'data', f))).join('\n').split(/\r?\n/);
  const topics = [];
  let cur = null;
  const warn = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) {
      const [name, emoji] = line.slice(1).split('|').map(s => s.trim());
      cur = topics.find(t => t.n === name);
      if (!cur) { cur = { n: name, e: emoji || '📦', groups: [], inc: [], suf: [], swap: [] }; topics.push(cur); }
      continue;
    }
    if (!cur) continue;
    if (line.startsWith('+')) { cur.inc.push(line.slice(1).trim()); continue; }
    if (line.startsWith('%suffix')) { cur.suf.push(...line.slice(7).trim().split(/\s+/).filter(Boolean)); continue; }
    if (line.startsWith('%swap')) { const [a, b] = line.slice(5).trim().split(/\s+/); if (a && b) cur.swap.push([a, b]); continue; }
    for (const tok of line.split(/\s+/)) {
      const forms = tok.split('|').map(s => s.normalize('NFC').trim()).filter(Boolean);
      const good = forms.filter(f => /^[가-힣]+$/.test(f));
      if (good.length !== forms.length) warn.push(`${cur.n}: 한글 아닌 표기 무시 → ${tok}`);
      if (good.length) cur.groups.push(good);
    }
  }
  const byName = new Map(topics.map(t => [t.n, t]));
  const resolve = (t, seen = new Set()) => {
    if (seen.has(t.n)) return [];
    seen.add(t.n);
    let g = [...t.groups];
    for (const n of t.inc) {
      const o = byName.get(n);
      if (!o) { warn.push(`${t.n}: 포함할 주제 없음 → ${n}`); continue; }
      g = g.concat(resolve(o, seen));
    }
    return g;
  };
  const out = [];
  const stats = [];
  for (const t of topics) {
    // 같은 표기가 여러 묶음에 있으면 하나로 합침
    const groups = [];
    const owner = new Map();
    for (const g of resolve(t)) {
      let idx = -1;
      for (const f of g) if (owner.has(f)) { idx = owner.get(f); break; }
      if (idx < 0) { idx = groups.length; groups.push([]); }
      for (const f of g) {
        if (!owner.has(f)) { owner.set(f, idx); groups[idx].push(f); }
      }
    }
    // 꼬리말(색, 나무…)만 다르거나 표기만 다른 묶음 합치기 (예: 빨강 + 빨강색, 쥬스 + 주스)
    const parent = groups.map((_, i) => i);
    const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); };
    const looseOwner = new Map();
    groups.forEach((g, i) => g.forEach(f => {
      const k = looseKey(f);
      if (looseOwner.has(k)) unite(looseOwner.get(k), i); else looseOwner.set(k, i);
      for (const [a, b] of t.swap) {
        if (f.length > a.length && f.endsWith(a) && owner.has(f.slice(0, -a.length) + b)) unite(owner.get(f.slice(0, -a.length) + b), i);
      }
      for (const s of t.suf) {
        if (owner.has(f + s)) unite(owner.get(f + s), i);
        if (f.length > s.length + 1 && f.endsWith(s) && owner.has(f.slice(0, -s.length))) unite(owner.get(f.slice(0, -s.length)), i);
      }
    }));
    const merged = new Map();
    groups.forEach((g, i) => { const r = find(i); if (!merged.has(r)) merged.set(r, []); merged.get(r).push(...g); });
    const final = [...merged.values()];
    out.push({ n: t.n, e: t.e, w: final.map(g => g.join('|')).join(' '), s: t.suf.length ? t.suf : undefined, x: t.swap.length ? t.swap : undefined });
    stats.push(`${t.e} ${t.n}: ${final.length}`);
  }
  return { out, stats, warn };
}

function buildDict(topics) {
  const base = read(path.join(SRC, 'data/dict2.txt'));
  const set = new Set();
  for (let i = 0; i + 1 < base.length; i += 2) set.add(base.slice(i, i + 2));
  let added = 0;
  for (const t of topics) {
    for (const g of t.w.split(' ')) {
      for (const f of g.split('|')) {
        if (f.length === 2 && !set.has(f)) { set.add(f); added++; }
      }
    }
  }
  return { text: [...set].sort().join(''), count: set.size, added };
}

// ---------- 코드 ----------
function bundleJs() {
  const parts = JS_ORDER.map(f => `// ---- ${f} ----\n` + read(path.join(SRC, 'js', f)));
  return `(function(){'use strict';\n${parts.join('\n')}\n})();\n`;
}

async function obfuscate(code) {
  const { default: JO } = await import('javascript-obfuscator');
  return JO.obfuscate(code, {
    compact: true,
    target: 'browser',
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.25,
    deadCodeInjection: true,
    deadCodeInjectionThreshold: 0.15,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    selfDefending: true,
    disableConsoleOutput: true,
    debugProtection: true,
    debugProtectionInterval: 4000,
    numbersToExpressions: true,
    simplify: true,
    splitStrings: true,
    splitStringsChunkLength: 8,
    stringArray: true,
    stringArrayEncoding: ['base64'],
    stringArrayThreshold: 0.75,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 2,
    stringArrayWrappersType: 'function',
    transformObjectKeys: true,
    unicodeEscapeSequence: false,
  }).getObfuscatedCode();
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};:,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function minifyHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function main() {
  const t0 = Date.now();
  rm(OUT); mk(OUT);

  const { out: topics, stats, warn } = buildTopics();
  write(path.join(OUT, 'data/topics.json'), JSON.stringify(topics));
  const dict = buildDict(topics);
  write(path.join(OUT, 'data/dict2.txt'), dict.text);
  fs.copyFileSync(path.join(SRC, 'data/LICENSE-hunspell-dict-ko.txt'), path.join(OUT, 'data/LICENSE-hunspell-dict-ko.txt'));

  let js = bundleJs();
  if (!DEV) js = await obfuscate(js);
  write(path.join(OUT, 'app.js'), js);

  const ver = Date.now().toString(36);
  let css = read(path.join(SRC, 'css/style.css'));
  write(path.join(OUT, 'style.css'), DEV ? css : minifyCss(css));

  let html = read(path.join(SRC, 'index.html')).replace(/__VER__/g, ver);
  write(path.join(OUT, 'index.html'), DEV ? html : minifyHtml(html));

  // 정적 파일
  for (const f of ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', '404.html']) {
    const p = path.join(SRC, f);
    if (fs.existsSync(p)) fs.copyFileSync(p, path.join(OUT, f));
  }
  mk(path.join(OUT, 'fonts'));
  for (const f of fs.readdirSync(path.join(SRC, 'fonts'))) fs.copyFileSync(path.join(SRC, 'fonts', f), path.join(OUT, 'fonts', f));
  mk(path.join(OUT, 'lib'));
  fs.copyFileSync(path.join(ROOT, 'node_modules/peerjs/dist/peerjs.min.js'), path.join(OUT, 'lib/peerjs.min.js'));
  write(path.join(OUT, '.nojekyll'), '');

  console.log('주제', topics.length, '개');
  console.log(stats.join('\n'));
  if (warn.length) console.log('경고:\n' + warn.join('\n'));
  console.log(`두 글자 사전: ${dict.count}개 (주제에서 ${dict.added}개 추가)`);
  console.log(`app.js ${(js.length / 1024).toFixed(1)}KB, ${DEV ? '개발' : '난독화'} 빌드 완료 (${Date.now() - t0}ms) → ${path.relative(ROOT, OUT)}/`);
}

main().catch(e => { console.error(e); process.exit(1); });
