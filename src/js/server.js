// 게임 진행 담당 (싱글: 내 기기 / 멀티: 방장 기기에서만 실행). AI 플레이어도 여기서 움직임.
const MAX_PLAYERS = 6;
const CLASSIC_ROUNDS = 10;
const TIME_OPTS = { classic: [15, 20, 30], rush: [30, 60, 90] };
const AI_LEVELS = {
  easy: { name: '쉬움', know: 0.4, miss: 0.25, delay: [0.45, 0.85], len: 'short', gap: [2.8, 4.8] },
  normal: { name: '보통', know: 0.65, miss: 0.08, delay: [0.25, 0.6], len: 'mid', gap: [1.6, 2.8] },
  hard: { name: '어려움', know: 0.9, miss: 0, delay: [0.1, 0.35], len: 'long', gap: [0.8, 1.5] },
};
const AI_NAMES = ['봇 말랑이', '봇 몰랑이', '봇 탱글이', '봇 쫀득이', '봇 뽀짝이', '봇 동글이', '봇 젤리', '봇 푸딩', '봇 찹쌀이', '봇 콩떡이'];

class GameServer {
  constructor(emit) {
    this.emit = emit;           // emit(이벤트, 받는사람ID | null=전체)
    this.players = new Map();   // id → {id,name,effect,sk,ai,h,words,longest}
    this.order = [];
    this.settings = { mode: 'classic', classicTime: 20, rushTime: 60 };
    this.state = 'lobby';
    this.timers = [];
    this.round = null;
    this.aiSeq = 0;
  }

  // ---- 대기실 ----
  addPlayer(id, name, effect, sk, ai) {
    if (this.players.has(id)) return null;
    if (this.state !== 'lobby') return '이미 게임이 진행 중이에요';
    if (this.players.size >= MAX_PLAYERS) return `방이 가득 찼어요 (최대 ${MAX_PLAYERS}명)`;
    name = String(name || '').trim().slice(0, 10) || '플레이어';
    let nm = name, k = 2;
    const names = new Set([...this.players.values()].map(p => p.name));
    while (names.has(nm)) nm = name + k++;
    this.players.set(id, {
      id, name: nm, effect: EFFECT_MAP.has(effect) ? effect : 'puff',
      sk: Slime.valid(sk) ? sk : Slime.compose(Slime.DEF), ai: ai || null, h: 0, words: 0, longest: '',
    });
    this.order.push(id);
    this.sendLobby();
    return null;
  }
  addAI(level = 'normal') {
    if (this.players.size >= MAX_PLAYERS || this.state !== 'lobby') return;
    const used = new Set([...this.players.values()].map(p => p.name));
    const name = AI_NAMES.find(n => !used.has(n)) || '봇';
    const r = arr => pick(arr).id;
    const sk = Slime.compose({ body: r(Slime.BODIES), eyes: r(Slime.PARTS.eyes), mouth: r(Slime.PARTS.mouth), hat: r(Slime.PARTS.hat), acc: r(Slime.PARTS.acc) });
    this.addPlayer('ai' + (++this.aiSeq), name, pick(EFFECTS).id, sk, AI_LEVELS[level] ? level : 'normal');
  }
  setAI(id, level) {
    const p = this.players.get(id);
    if (!p || !p.ai || !AI_LEVELS[level] || this.state !== 'lobby') return;
    p.ai = level;
    this.sendLobby();
  }
  removePlayer(id) {
    if (!this.players.has(id)) return;
    const p = this.players.get(id);
    this.players.delete(id);
    this.order = this.order.filter(x => x !== id);
    if (this.state === 'lobby') this.sendLobby();
    else {
      this.emit({ t: 'leave', pid: id, name: p.name }, null);
      this.checkAllDone();
    }
  }
  setSettings(s) {
    if (this.state !== 'lobby') return;
    if (s.mode === 'classic' || s.mode === 'rush') this.settings.mode = s.mode;
    if (TIME_OPTS.classic.includes(+s.classicTime)) this.settings.classicTime = +s.classicTime;
    if (TIME_OPTS.rush.includes(+s.rushTime)) this.settings.rushTime = +s.rushTime;
    this.sendLobby();
  }
  playerList() {
    return this.order.map(id => { const p = this.players.get(id); return { id, name: p.name, effect: p.effect, sk: p.sk, ai: p.ai }; });
  }
  sendLobby() { this.emit({ t: 'lobby', players: this.playerList(), settings: this.settings }, null); }

  // ---- 진행 ----
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }
  later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; }

  start() {
    if (this.state !== 'lobby' || !this.players.size) return;
    this.clearTimers();
    for (const p of this.players.values()) { p.h = 0; p.words = 0; p.longest = ''; }
    const mode = this.settings.mode;
    this.state = 'playing';
    if (mode === 'classic') {
      this.plan = shuffle(Data.topics.map((_, i) => i)).slice(0, CLASSIC_ROUNDS);
      this.total = this.plan.length;
    } else {
      this.plan = [pick(Data.choList)];
      this.total = 1;
    }
    this.emit({ t: 'start', mode, total: this.total, players: this.playerList(), settings: this.settings }, null);
    this.startRound(0, 3000);
  }

  startRound(i, delay) {
    const mode = this.settings.mode;
    const ms = (mode === 'classic' ? this.settings.classicTime : this.settings.rushTime) * 1000;
    const r = { i, used: new Map(), done: new Set(), mode, start: Date.now() + delay, end: Date.now() + delay + ms, ms, ended: false };
    const ev = { t: 'round', i, total: this.total, delay, ms };
    if (mode === 'classic') {
      r.topic = Data.topics[this.plan[i]];
      ev.topic = { n: r.topic.n, e: r.topic.e };
      ev.possible = r.topic.groups.length;
    } else {
      r.cho = this.plan[0];
      r.pool = Data.choMap.get(r.cho) || [];
      ev.cho = r.cho;
      ev.possible = r.pool.length;
    }
    this.round = r;
    this.state = 'playing';
    this.emit(ev, null);
    r.timer = this.later(() => this.endRound(), delay + ms + 250);
    for (const p of this.players.values()) if (p.ai) this.aiPlan(p, r, delay);
  }

  // 클래식: 모두 단어를 냈으면 바로 라운드 끝
  checkAllDone() {
    const r = this.round;
    if (!r || r.ended || r.mode !== 'classic' || this.state !== 'playing') return;
    if (!this.players.size) return;
    for (const id of this.players.keys()) if (!r.done.has(id)) return;
    clearTimeout(r.timer);
    r.timer = this.later(() => this.endRound(), 1100);
  }

  endRound() {
    const r = this.round;
    if (!r || r.ended) return;
    r.ended = true;
    clearTimeout(r.timer);
    this.state = 'between';
    let examples;
    if (r.mode === 'classic') {
      const unused = r.topic.groups.map((g, k) => k).filter(k => !r.used.has(k));
      // 긴 단어 위주로 보여주기
      const longFirst = unused.sort((a, b) => r.topic.groups[b][0].length - r.topic.groups[a][0].length).slice(0, 30);
      examples = sample(longFirst, 8).map(k => r.topic.groups[k][0]);
    } else {
      examples = sample(r.pool.filter(w => !r.used.has(w)), 10);
    }
    const last = r.i >= this.total - 1;
    const next = last ? 0 : 3500;
    this.emit({ t: 'roundEnd', i: r.i, examples, found: r.used.size, standings: this.standings(), next, last }, null);
    if (last) this.later(() => this.finish(), 3500);
    else this.later(() => this.startRound(r.i + 1, 3000), next);
  }

  standings() {
    const list = this.order.map(id => this.players.get(id)).filter(Boolean)
      .map(p => ({ id: p.id, name: p.name, ai: p.ai, h: p.h, words: p.words, longest: p.longest }));
    list.sort((a, b) => b.h - a.h || b.words - a.words);
    let rank = 0, prev = -1;
    list.forEach((p, k) => { if (p.h !== prev) { rank = k + 1; prev = p.h; } p.rank = rank; });
    return list;
  }

  finish() {
    this.state = 'end';
    this.round = null;
    this.emit({ t: 'end', mode: this.settings.mode, results: this.standings(), multi: this.players.size > 1 }, null);
    this.state = 'lobby';
    this.sendLobby();
  }

  stop() { this.clearTimers(); this.state = 'lobby'; this.round = null; }

  // ---- AI ----
  aiPlan(p, r, delay) {
    const L = AI_LEVELS[p.ai] || AI_LEVELS.normal;
    const alive = () => this.round === r && !r.ended && this.state === 'playing' && this.players.get(p.id) === p;
    if (r.mode === 'classic') {
      // 아는 단어 목록 (난이도만큼)
      const known = r.topic.groups.map((g, k) => k).filter(() => Math.random() < L.know);
      if (Math.random() < L.miss || !known.length) return;
      const at = delay + r.ms * rand(L.delay[0], L.delay[1]);
      const tryWord = (tries) => {
        if (!alive() || r.done.has(p.id)) return;
        const free = known.filter(k => !r.used.has(k));
        if (!free.length) return;
        const byLen = free.map(k => {
          const forms = r.topic.groups[k];
          return forms.reduce((a, b) => (L.len === 'short' ? (b.length < a.length ? b : a) : (b.length > a.length ? b : a)));
        });
        const sorted = byLen.slice().sort((a, b) => a.length - b.length);
        const n = sorted.length;
        let pool;
        if (L.len === 'short') pool = sorted.slice(0, Math.max(1, Math.ceil(n * 0.5)));
        else if (L.len === 'long') pool = sorted.slice(Math.floor(n * 0.7));
        else pool = sorted.slice(Math.floor(n * 0.2), Math.max(Math.floor(n * 0.2) + 1, Math.ceil(n * 0.85)));
        const w = pick(pool);
        const ok = this.word(p, w);
        if (!ok && tries < 3) this.later(() => tryWord(tries + 1), 700);
      };
      this.later(() => tryWord(0), at);
    } else {
      const known = r.pool.filter(() => Math.random() < L.know);
      const step = () => {
        if (!alive()) return;
        const free = known.filter(w => !r.used.has(w));
        if (free.length) this.word(p, pick(free));
        this.later(step, rand(L.gap[0], L.gap[1]) * 1000);
      };
      this.later(step, delay + rand(L.gap[0], L.gap[1]) * 1000 + 400);
    }
  }

  // ---- 단어 판정 ----
  handle(pid, msg) {
    const p = this.players.get(pid);
    if (!p || !msg || p.ai) return;
    if (msg.t === 'word') return this.word(p, msg.w);
  }
  word(p, raw) {
    const r = this.round;
    const w = Hangul.norm(raw).slice(0, 24);
    if (!w) return false;
    const rej = (why, claim) => { this.emit({ t: 'rej', w, why, claim: claim || undefined }, p.id); return false; };
    const t = Date.now();
    if (!r || r.ended || this.state !== 'playing' || t < r.start - 100 || t > r.end + 400) return rej('시간이 끝났어요');
    if (p.lastAt && t - p.lastAt < 120) return false;
    p.lastAt = t;
    if (r.mode === 'classic' && r.done.has(p.id)) return rej('이번 라운드는 이미 단어를 냈어요');
    if (!Hangul.isWord(w)) return rej('완성된 한글만 입력해 주세요');
    let key;
    if (r.mode === 'classic') {
      key = Data.lookup(r.topic, w);
      if (key === undefined) return rej(`'${r.topic.n}' 주제에 없는 단어예요`, r.topic.n);
    } else {
      if (w.length !== 2) return rej('두 글자 단어만 쓸 수 있어요');
      if (Hangul.choOf(w) !== r.cho) return rej(`초성이 ${r.cho[0]} ${r.cho[1]}이 아니에요`);
      if (!Data.dict.has(w)) return rej('사전에 없는 단어예요', `초성러시 ${r.cho}`);
      key = w;
    }
    if (r.used.has(key)) {
      const by = r.used.get(key);
      return rej(by === p.id ? '이미 쌓은 단어예요' : `${(this.players.get(by) || {}).name || '다른 사람'}님이 먼저 썼어요`);
    }
    r.used.set(key, p.id);
    p.h += w.length; p.words++;
    if (w.length > p.longest.length) p.longest = w;
    if (r.mode === 'classic') r.done.add(p.id);
    this.emit({ t: 'add', pid: p.id, w, h: p.h, done: r.mode === 'classic' ? r.done.size : undefined }, null);
    this.checkAllDone();
    return true;
  }
}
