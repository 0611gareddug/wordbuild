// 게임 진행 담당 (싱글: 내 기기 / 멀티: 방장 기기에서만 실행)
const MAX_PLAYERS = 6;
const CLASSIC_ROUNDS = 10;
const TIME_OPTS = { classic: [15, 20, 30], rush: [30, 60, 90] };

class GameServer {
  constructor(emit) {
    this.emit = emit;           // emit(이벤트, 받는사람ID | null=전체)
    this.players = new Map();   // id → {id,name,effect,h,words,longest}
    this.order = [];
    this.settings = { mode: 'classic', classicTime: 20, rushTime: 60 };
    this.state = 'lobby';
    this.timers = [];
    this.round = null;
  }

  // ---- 대기실 ----
  addPlayer(id, name, effect, sk) {
    if (this.players.has(id)) return null;
    if (this.state !== 'lobby') return '이미 게임이 진행 중이에요';
    if (this.players.size >= MAX_PLAYERS) return `방이 가득 찼어요 (최대 ${MAX_PLAYERS}명)`;
    name = String(name || '').trim().slice(0, 10) || '플레이어';
    let nm = name, k = 2;
    const names = new Set([...this.players.values()].map(p => p.name));
    while (names.has(nm)) nm = name + k++;
    this.players.set(id, { id, name: nm, effect: EFFECT_MAP.has(effect) ? effect : 'puff', sk: Slime.valid(sk) ? sk : Slime.compose(Slime.DEF), h: 0, words: 0, longest: '' });
    this.order.push(id);
    this.sendLobby();
    return null;
  }
  removePlayer(id) {
    if (!this.players.has(id)) return;
    const p = this.players.get(id);
    this.players.delete(id);
    this.order = this.order.filter(x => x !== id);
    if (this.state === 'lobby') this.sendLobby();
    else this.emit({ t: 'leave', pid: id, name: p.name }, null);
  }
  setSettings(s) {
    if (this.state !== 'lobby') return;
    if (s.mode === 'classic' || s.mode === 'rush') this.settings.mode = s.mode;
    if (TIME_OPTS.classic.includes(+s.classicTime)) this.settings.classicTime = +s.classicTime;
    if (TIME_OPTS.rush.includes(+s.rushTime)) this.settings.rushTime = +s.rushTime;
    this.sendLobby();
  }
  playerList() { return this.order.map(id => { const p = this.players.get(id); return { id, name: p.name, effect: p.effect, sk: p.sk }; }); }
  sendLobby() { this.emit({ t: 'lobby', players: this.playerList(), settings: this.settings }, null); }

  // ---- 진행 ----
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }

  start() {
    if (this.state !== 'lobby' || !this.players.size) return;
    this.clearTimers();
    for (const p of this.players.values()) { p.h = 0; p.words = 0; p.longest = ''; }
    const mode = this.settings.mode;
    this.state = 'playing';
    if (mode === 'classic') {
      const idx = shuffle(Data.topics.map((_, i) => i)).slice(0, CLASSIC_ROUNDS);
      this.plan = idx;
      this.total = idx.length;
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
    const r = { i, used: new Map(), mode, start: Date.now() + delay, end: Date.now() + delay + ms };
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
    this.later(() => this.endRound(), delay + ms + 250);
  }

  endRound() {
    const r = this.round;
    if (!r) return;
    this.state = 'between';
    let examples;
    if (r.mode === 'classic') {
      const unused = r.topic.groups.map((g, k) => k).filter(k => !r.used.has(k));
      examples = sample(unused, 8).map(k => r.topic.groups[k][0]);
    } else {
      examples = sample(r.pool.filter(w => !r.used.has(w)), 10);
    }
    const last = r.i >= this.total - 1;
    const next = last ? 0 : 4500;
    this.emit({ t: 'roundEnd', i: r.i, examples, found: r.used.size, standings: this.standings(), next, last }, null);
    if (last) this.later(() => this.finish(), 3500);
    else this.later(() => this.startRound(r.i + 1, 0), next);
  }

  standings() {
    const list = this.order.map(id => this.players.get(id)).filter(Boolean)
      .map(p => ({ id: p.id, name: p.name, h: p.h, words: p.words, longest: p.longest }));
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

  // ---- 단어 판정 ----
  handle(pid, msg) {
    const p = this.players.get(pid);
    if (!p || !msg) return;
    if (msg.t === 'word') return this.word(p, msg.w);
  }
  word(p, raw) {
    const r = this.round;
    const w = Hangul.norm(raw).slice(0, 24);
    if (!w) return;
    const rej = why => this.emit({ t: 'rej', w, why }, p.id);
    const t = Date.now();
    if (!r || this.state !== 'playing' || t < r.start - 100 || t > r.end + 400) return rej('시간이 끝났어요');
    if (p.lastAt && t - p.lastAt < 120) return;
    p.lastAt = t;
    if (!Hangul.isWord(w)) return rej('완성된 한글만 입력해 주세요');
    let key;
    if (r.mode === 'classic') {
      key = r.topic.map.get(w);
      if (key === undefined) return rej(`'${r.topic.n}' 주제에 없는 단어예요`);
    } else {
      if (w.length !== 2) return rej('두 글자 단어만 쓸 수 있어요');
      if (Hangul.choOf(w) !== r.cho) return rej(`초성이 ${r.cho[0]} ${r.cho[1]}이 아니에요`);
      if (!Data.dict.has(w)) return rej('사전에 없는 단어예요');
      key = w;
    }
    if (r.used.has(key)) {
      const by = r.used.get(key);
      return rej(by === p.id ? '이미 쌓은 단어예요' : `${(this.players.get(by) || {}).name || '다른 사람'}님이 먼저 썼어요`);
    }
    r.used.set(key, p.id);
    p.h += w.length; p.words++;
    if (w.length > p.longest.length) p.longest = w;
    this.emit({ t: 'add', pid: p.id, w, h: p.h }, null);
  }
}
