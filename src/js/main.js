// 앱 시작 · 세션(싱글/방장/참가자) · 게임 화면 진행
const Session = {
  type: null,       // 'single' | 'host' | 'client'
  myId: null,
  server: null,
  conns: new Map(), // 방장: 참가자ID → 연결
  conn: null,       // 참가자: 방장 연결
  code: '',
  lobby: { players: [], settings: { mode: 'classic', classicTime: 20, rushTime: 60 } },
  seq: 0,
  ping: 0,

  myName() {
    let n = Store.d.name.trim();
    if (!n) { n = '단어왕' + randInt(100, 999); Store.set('name', n); $('#in-name').value = n; }
    return n;
  },
  emit(ev, to) {
    if (!to || to === Session.myId) Game.onEvent(ev);
    if (Session.type !== 'host') return;
    for (const [pid, c] of Session.conns) {
      if (to && to !== pid) continue;
      try { c.send(ev); } catch (e) { }
    }
  },
  send(msg) {
    if (this.server) this.server.handle(this.myId, msg);
    else if (this.conn) { try { this.conn.send(msg); } catch (e) { } }
  },

  startSingle() {
    const keepAIs = (this.singleAIs || []).slice();
    this.end();
    this.type = 'single'; this.myId = 'me';
    this.server = new GameServer((e, t) => this.emit(e, t));
    this.server.setSettings(Object.assign({}, this.lobby.settings));
    this.server.addPlayer('me', this.myName(), Store.d.effect, Slime.sprite());
    for (const lv of keepAIs) this.server.addAI(lv);
    Game.showLobby();
  },

  async createRoom() {
    this.end();
    UI.loading(true, '방을 만드는 중…');
    try {
      this.type = 'host'; this.myId = 'h';
      this.server = new GameServer((e, t) => this.emit(e, t));
      this.server.setSettings(Object.assign({}, this.lobby.settings));
      this.code = await Net.host({
        onOpen: conn => { conn.pid = 'p' + (++this.seq); },
        onData: (conn, d) => this.hostData(conn, d),
        onClose: conn => this.hostDrop(conn),
        onError: msg => UI.toast(msg),
      });
      this.server.addPlayer('h', this.myName(), Store.d.effect, Slime.sprite());
      this.ping = setInterval(() => {
        const t = Date.now();
        for (const [pid, c] of this.conns) {
          if (t - c.lastSeen > 12000) { this.hostDrop(c); try { c.close(); } catch (e) { } continue; }
          try { c.send({ t: 'ping' }); } catch (e) { }
        }
      }, 3000);
      UI.loading(false);
      Game.showLobby();
    } catch (e) {
      UI.loading(false);
      this.end();
      UI.toast(e.message || '방을 만들지 못했어요', 3500);
    }
  },
  hostData(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      if (this.conns.has(conn.pid)) return;
      const err = this.server.addPlayer(conn.pid, d.name, d.effect, d.sk);
      if (err) { try { conn.send({ t: 'deny', msg: err }); } catch (e) { } setTimeout(() => { try { conn.close(); } catch (e) { } }, 500); return; }
      this.conns.set(conn.pid, conn);
      conn.send({ t: 'welcome', id: conn.pid, host: 'h' });
      this.server.sendLobby();
      Sound.play('join');
      return;
    }
    if (this.conns.get(conn.pid) === conn) this.server.handle(conn.pid, d);
  },
  hostDrop(conn) {
    if (!conn.pid || this.conns.get(conn.pid) !== conn) return;
    this.conns.delete(conn.pid);
    this.server.removePlayer(conn.pid);
  },

  async joinRoom(code) {
    this.end();
    code = code.trim().toUpperCase();
    if (code.length !== 5) { UI.toast('방 코드는 5자리예요'); return; }
    $('#join-status').textContent = '방장에게 연결하는 중…';
    UI.loading(true, '방에 연결하는 중…');
    try {
      this.type = 'client';
      const conn = await Net.join(code, {
        onData: d => Game.onEvent(d),
        onClose: () => this.lost(),
        onError: () => { },
      });
      this.conn = conn; this.code = code;
      conn.send({ t: 'hello', name: this.myName(), effect: Store.d.effect, sk: Slime.sprite() });
      this.waitWelcome = setTimeout(() => { if (!this.myId) { this.end(); UI.loading(false); UI.toast('방장이 응답하지 않아요'); } }, 8000);
    } catch (e) {
      this.type = null;
      UI.loading(false);
      $('#join-status').textContent = e.message;
      UI.toast(e.message, 3500);
    }
  },
  lost() {
    if (this.type !== 'client') return;
    this.end();
    Game.abort();
    UI.show('title');
    UI.toast('방장과 연결이 끊어졌어요', 3500);
  },

  end() {
    clearInterval(this.ping); clearTimeout(this.waitWelcome);
    if (this.server) this.server.stop();
    if (this.type === 'host') for (const c of this.conns.values()) { try { c.close(); } catch (e) { } }
    Net.close();
    this.conns.clear();
    this.server = null; this.conn = null; this.type = null; this.myId = null; this.code = '';
  },
};

const Game = {
  view: null,
  mode: 'classic',
  roundEnd: 0, roundStart: 0, roundMs: 0,
  timers: [],
  raf: 0,
  myH: 0, found: 0, possible: 0,
  players: [],
  active: false,
  lastTick: -1,
  pendingSubmit: false,

  init() {
    this.view = new TowerView($('#g-canvas'), { onLand: (col, b) => { if (col.me) Sound.play('land'); } });
    const input = $('#g-word');
    $('#g-form').addEventListener('submit', e => { e.preventDefault(); this.submit(); });
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (e.isComposing || e.keyCode === 229) { this.pendingSubmit = true; return; }
      this.submit();
    });
    input.addEventListener('compositionend', () => {
      if (!this.pendingSubmit) return;
      this.pendingSubmit = false;
      setTimeout(() => this.submit(), 0);
    });
    // 버튼을 눌러도 키보드가 닫히지 않게
    $('#g-send').addEventListener('pointerdown', e => { e.preventDefault(); });
    $('#g-send').addEventListener('click', e => { e.preventDefault(); this.submit(); input.focus(); });
    $('#g-exit').onclick = () => this.exit();
    $('#rs-home').onclick = () => { Sound.play('click'); this.leaveToTitle(); };
    $('#rs-again').onclick = () => { Sound.play('click'); this.again(); };
  },

  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); },
  clear() { this.timers.forEach(clearTimeout); this.timers = []; cancelAnimationFrame(this.raf); },

  // ---- 대기실 ----
  showLobby() {
    UI.show('lobby');
    $('#room-code').textContent = Session.code;
    this.renderLobby();
  },
  renderLobby() {
    const L = Session.lobby, single = Session.type === 'single', host = Session.type === 'host' || single;
    $('#lobby-title').textContent = single ? '혼자 하기' : '대기실';
    $('.room-code').classList.toggle('hide', single);
    const edit = host ? {
      onAdd: () => { Sound.play('join'); Session.server.addAI('normal'); },
      onAI: p => this.aiMenu(p),
    } : null;
    UI.players(L.players, Session.myId, single ? null : 'h', this._prevIds, edit);
    this._prevIds = L.players.map(p => p.id);
    UI.settings($('#lobby-settings'), L.settings, ch => { Session.lobby.settings = Object.assign({}, L.settings, ch); Session.server.setSettings(Session.lobby.settings); }, !host);
    $('#btn-start').style.display = host ? '' : 'none';
    const ais = L.players.filter(p => p.ai).length, people = L.players.length - ais;
    $('#lobby-hint').textContent = single
      ? (ais ? `AI ${ais}명과 대결해요! AI를 누르면 난이도를 바꿀 수 있어요.` : '빈 자리를 눌러 AI를 넣거나, 그냥 혼자 시작해도 돼요.')
      : host ? (L.players.length < 2 ? '친구에게 방 코드를 알려주세요. 빈 자리를 누르면 AI를 넣을 수 있어요.' : `${people}명${ais ? ` + AI ${ais}명` : ''}이 모였어요!`)
        : '방장이 게임을 시작하기를 기다리는 중…';
  },
  aiMenu(p) {
    Sound.play('click');
    const m = $('#m-ai');
    $('#ai-title').textContent = p.name;
    $$('[data-ailv]', m).forEach(b => {
      b.classList.toggle('cur', b.dataset.ailv === p.ai);
      b.onclick = () => { Sound.play('click'); Session.server.setAI(p.id, b.dataset.ailv); m.classList.remove('show'); };
    });
    $('#ai-remove').onclick = () => { Sound.play('click'); Session.server.removePlayer(p.id); m.classList.remove('show'); };
    $('#ai-close').onclick = () => { Sound.play('click'); m.classList.remove('show'); };
    m.classList.add('show');
  },

  // ---- 서버 이벤트 ----
  onEvent(ev) {
    if (!ev || !ev.t) return;
    const f = this['on_' + ev.t];
    if (f) f.call(this, ev);
  },
  on_welcome(ev) {
    Session.myId = ev.id;
    clearTimeout(Session.waitWelcome);
    UI.loading(false);
    $('#join-status').textContent = '';
    Sound.play('join');
    this.showLobby();
  },
  on_deny(ev) {
    Session.end();
    UI.loading(false);
    $('#join-status').textContent = ev.msg;
    UI.toast(ev.msg, 3500);
  },
  on_lobby(ev) {
    Session.lobby = { players: ev.players, settings: ev.settings };
    if (Session.type === 'single') Session.singleAIs = ev.players.filter(p => p.ai).map(p => p.ai);
    if (UI.cur === 'lobby') this.renderLobby();
  },

  on_start(ev) {
    this.clear();
    this.active = true;
    this.mode = ev.mode;
    this.players = ev.players;
    this.myH = 0;
    $$('#s-game .overlay').forEach(o => o.classList.remove('show'));
    $('#g-feed').innerHTML = ''; $('#g-msg').innerHTML = ''; $('#g-info').textContent = '';
    $('#g-word').value = '';
    UI.show('game');
    Particles.clear();
    this.view.setTheme(Store.d.theme);
    this.view.setPlayers(ev.players.map(p => ({ id: p.id, name: p.name, effect: p.effect, sk: p.sk, me: p.id === Session.myId })));
    this.view.reset();
    this.view.resize();
    this.view.start();
    Sound.bgm('game');
  },

  on_round(ev) {
    const t = now();
    this.roundStart = t + ev.delay;
    this.roundEnd = t + ev.delay + ev.ms;
    this.roundMs = ev.ms;
    this.found = 0;
    this.possible = ev.possible;
    this.lastTick = -1;
    this.submitted = false;
    this.doneCount = 0;
    const inp = $('#g-word');
    inp.readOnly = false;
    inp.placeholder = this.mode === 'classic' ? '단어 1개를 입력하세요' : '단어를 입력하세요';
    $('#ov-round').classList.remove('show');
    const sub = $('#g-sub'), main = $('#g-main');
    const reveal = () => {
      if (ev.topic) {
        sub.textContent = `라운드 ${ev.i + 1} / ${ev.total}`;
        main.innerHTML = `${ev.topic.e} ${esc(ev.topic.n)}`;
      } else {
        sub.textContent = '초성러시 · 두 글자 단어';
        main.innerHTML = `<span class="cho-tiles"><span>${ev.cho[0]}</span><span>${ev.cho[1]}</span></span>`;
      }
      main.classList.remove('reveal'); void main.offsetWidth; main.classList.add('reveal');
      this.updateInfo();
      $('#g-word').focus();
    };
    if (ev.delay > 0) {
      reveal();
      Sound.play('roundEnd');
      const ov = $('#ov-count'), num = $('#count-num');
      $('#count-topic').innerHTML = ev.topic
        ? `<small>라운드 ${ev.i + 1} / ${ev.total}</small>${ev.topic.e} ${esc(ev.topic.n)}`
        : `<small>초성러시</small><span class="cho-tiles"><span>${ev.cho[0]}</span><span>${ev.cho[1]}</span></span>`;
      $('#count-sub').textContent = ev.topic
        ? (ev.i === 0 ? '주제에 맞는 단어를 딱 1개!\n긴 단어일수록 높이 쌓여요' : '어떤 단어를 낼지 생각해 두세요!')
        : '초성에 맞는 두 글자 단어를\n최대한 많이 입력하세요!';
      num.textContent = '';
      ov.classList.add('show');
      const steps = Math.floor(ev.delay / 1000);
      for (let k = 0; k < steps; k++) {
        this.later(() => {
          num.textContent = steps - k;
          num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
          Sound.play('count');
        }, ev.delay - (steps - k) * 1000);
      }
      this.later(() => { ov.classList.remove('show'); Sound.play('go'); this.msg('시작!', true); $('#g-word').focus(); }, ev.delay);
    } else {
      Sound.play('go');
      reveal();
    }
    cancelAnimationFrame(this.raf);
    this.tickTimer();
  },
  tickTimer() {
    const t = now();
    const started = t >= this.roundStart;
    const left = Math.max(0, this.roundEnd - t);
    const frac = started ? left / this.roundMs : 1;
    const bar = $('#g-bar');
    bar.style.transform = `scaleX(${frac})`;
    const sec = Math.ceil(left / 1000);
    bar.classList.toggle('warn', started && sec <= 5);
    $('#g-sec').textContent = started ? sec + '초' : Math.ceil(this.roundMs / 1000) + '초';
    if (started && sec <= 5 && sec > 0 && sec !== this.lastTick) { this.lastTick = sec; Sound.play('tick'); }
    if (left > 0) this.raf = requestAnimationFrame(() => this.tickTimer());
  },
  updateInfo() {
    const multi = this.players.length > 1;
    if (this.mode === 'classic') {
      $('#g-info').textContent = multi ? `제출 ${this.doneCount} / ${this.players.length}명` : (this.submitted ? '제출 완료!' : '단어는 딱 1개!');
      return;
    }
    $('#g-info').textContent = `${multi ? '모두 찾은 단어' : '찾은 단어'} ${this.found} / ${this.possible}`;
  },

  on_add(ev) {
    const me = ev.pid === Session.myId;
    this.view.addBlock(ev.pid, ev.w);
    this.found++;
    if (ev.done !== undefined) this.doneCount = ev.done;
    if (me && this.mode === 'classic') {
      this.submitted = true;
      const inp = $('#g-word');
      inp.readOnly = true; inp.value = '';
      inp.placeholder = this.players.length > 1 ? '제출 완료! 다른 사람을 기다려요' : '제출 완료!';
    }
    this.updateInfo();
    if (me) {
      this.myH = ev.h;
      Sound.play('correct', ev.w.length);
      this.msg(`${ev.w} +${ev.w.length}층!`, true);
    } else Sound.play('other');
    if (this.players.length > 1 || !me) {
      const p = this.players.find(x => x.id === ev.pid);
      this.feed(`${me ? '나' : esc(p ? p.name : '?')}: ${esc(ev.w)} +${ev.w.length}`, me);
    }
  },
  on_rej(ev) {
    Sound.play('wrong');
    this.msg(ev.why, false, ev.claim ? { topic: ev.claim, word: ev.w } : null);
    const f = $('#g-form');
    f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  },
  on_leave(ev) {
    UI.toast(`${ev.name}님이 나갔어요`);
    this.players = this.players.filter(p => p.id !== ev.pid);
    this.view.setPlayers(this.view.cols.filter(c => c.id !== ev.pid));
    this.updateInfo();
  },
  on_roundEnd(ev) {
    Sound.play('roundEnd');
    cancelAnimationFrame(this.raf);
    $('#g-bar').style.transform = 'scaleX(0)';
    $('#g-sec').textContent = '0초';
    const multi = ev.standings.length > 1;
    $('#rd-title').textContent = this.mode === 'classic' ? `라운드 ${ev.i + 1} 끝!` : '시간 종료!';
    $('#rd-found').textContent = `${multi ? '모두' : ''} ${ev.found}개 찾았어요`.trim();
    $('#rd-ex').innerHTML = ev.examples.length ? ev.examples.map(w => `<span>${esc(w)}</span>`).join('') : '<span>전부 찾았어요! 🎉</span>';
    $('#rd-rank').innerHTML = multi ? ev.standings.slice(0, 6).map(p =>
      `<div class="mr-row ${p.id === Session.myId ? 'me' : ''}"><span class="mr-rank">${p.rank}위</span><span class="mr-name">${esc(p.name)}${p.ai ? ' [AI]' : ''}</span><span>${p.h}층</span></div>`).join('') : '';
    $('#ov-round').classList.add('show');
    const nx = $('#rd-next');
    if (ev.last) nx.textContent = '결과를 집계하는 중…';
    else {
      let s = Math.round(ev.next / 1000);
      nx.textContent = `다음 주제까지 ${s}초`;
      const step = () => { s--; if (s > 0) { nx.textContent = `다음 주제까지 ${s}초`; this.later(step, 1000); } };
      this.later(step, 1000);
    }
  },
  on_end(ev) {
    this.active = false;
    $('#ov-round').classList.remove('show');
    const me = ev.results.find(r => r.id === Session.myId) || { h: 0, words: 0, longest: '', rank: 1 };
    const multi = ev.multi;
    let coins = ev.mode === 'rush' ? Math.round(me.h * 1.5) : me.h;
    if (multi && me.h > 0) coins += ({ 1: 30, 2: 15, 3: 5 })[me.rank] || 0;
    Store.addCoins(coins);
    const isBest = Store.best(ev.mode, me.h);
    UI.coins(true);
    const medal = r => ['🥇', '🥈', '🥉'][r - 1] || r;
    $('#rs-title').textContent = multi ? (me.rank === 1 ? '🎉 우승! 🎉' : `${me.rank}위!`) : (ev.mode === 'classic' ? '클래식 결과' : '초성러시 결과');
    $('#rs-list').innerHTML = ev.results.map(r => `
      <div class="rs-row ${r.id === Session.myId ? 'me' : ''}">
        <span class="rk">${medal(r.rank)}</span>
        <div><div class="nm">${esc(r.name)}${r.id === Session.myId ? ' (나)' : ''}${r.ai ? ' [AI]' : ''}</div><div class="sub">단어 ${r.words}개${r.longest && ev.mode === 'classic' ? ` · 최장 '${esc(r.longest)}'` : ''}</div></div>
        <span class="hh">${r.h}층</span>
      </div>`).join('');
    $('#rs-me').innerHTML = `🪙 +${coins} 코인${isBest && me.h > 0 ? ' <span class="new">최고 기록!</span>' : ''}<br><small>최고 기록 ${Store.d.best[ev.mode]}층</small>`;
    $('#rs-again').textContent = Session.type === 'single' ? '다시 하기' : '대기실로';
    $('#ov-result').classList.add('show');
    if (!multi || me.rank === 1) Sound.play('win'); else Sound.play('roundEnd');
    Sound.bgm('menu');
  },

  // ---- 입력 ----
  submit() {
    const input = $('#g-word');
    const w = Hangul.norm(input.value);
    if (!w) return;
    if (!this.active) return;
    const t = now();
    if (t < this.roundStart) { this.msg('곧 시작해요! 시작하면 엔터를 눌러 주세요', false); return; }
    setTimeout(() => { input.value = ''; }, 0);
    if (this.mode === 'classic' && this.submitted) { this.msg('이번 라운드는 이미 냈어요', false); return; }
    if (t > this.roundEnd + 300) return;
    Session.send({ t: 'word', w });
  },
  msg(text, ok, claim) {
    const el = $('#g-msg');
    el.innerHTML = `<span class="${ok ? 'ok' : 'bad'}">${esc(text)}${claim ? '<button class="claim-btn" type="button">억울해요</button>' : ''}</span>`;
    if (claim) {
      const b = $('.claim-btn', el);
      b.addEventListener('pointerdown', e => e.preventDefault());
      b.onclick = () => {
        Claims.add(claim.topic, claim.word);
        Sound.play('coin');
        el.innerHTML = `<span class="ok">'${esc(claim.word)}' 저장했어요! 메인의 '억울한 단어'에서 볼 수 있어요</span>`;
        clearTimeout(this._mt);
        this._mt = setTimeout(() => { el.innerHTML = ''; }, 2200);
        $('#g-word').focus();
      };
    }
    clearTimeout(this._mt);
    this._mt = setTimeout(() => { el.innerHTML = ''; }, claim ? 3200 : 1400);
  },
  feed(html, me) {
    const box = $('#g-feed');
    const d = document.createElement('div');
    d.className = 'feed-item' + (me ? ' me' : '');
    d.innerHTML = html;
    box.prepend(d);
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 2600);
  },

  // ---- 나가기 ----
  abort() {
    this.clear();
    this.active = false;
    this.view.stop();
    $$('#s-game .overlay').forEach(o => o.classList.remove('show'));
    Sound.bgm('menu');
  },
  async exit() {
    Sound.play('click');
    const t = Session.type;
    const text = t === 'host' ? '게임을 끝낼까요?\n방이 닫히고 모두 나가게 돼요.' : t === 'client' ? '게임에서 나갈까요?' : '게임을 그만둘까요?';
    if (!await UI.confirm(text, '나가기', '계속하기')) return;
    this.leaveToTitle();
  },
  leaveToTitle() {
    this.abort();
    Session.end();
    UI.show('title');
  },
  again() {
    $('#ov-result').classList.remove('show');
    if (Session.type === 'single') { Session.server.start(); return; }
    this.abort();
    this.showLobby();
  },
};

// ---- 억울한 단어 모음 ----
const Claims = {
  list() { return Store.d.claims || []; },
  add(topic, word) {
    const l = this.list().filter(c => !(c.t === topic && c.w === word));
    l.unshift({ t: topic, w: word });
    Store.set('claims', l.slice(0, 300));
    this.badge();
  },
  badge() {
    const n = this.list().length;
    $('#btn-claims').textContent = n ? `억울한 단어 (${n})` : '억울한 단어';
  },
  text() {
    const by = new Map();
    for (const c of this.list()) { if (!by.has(c.t)) by.set(c.t, []); by.get(c.t).push(c.w); }
    return [...by.entries()].map(([t, ws]) => `[${t}] ${ws.join(', ')}`).join('\n');
  },
  open() {
    const l = this.list();
    $('#cl-list').innerHTML = l.length
      ? this.text().split('\n').map(line => `<div class="cl-row">${esc(line)}</div>`).join('')
      : '<div class="cl-empty">아직 없어요.<br>게임 중 단어가 거절되면 메시지 옆<br>[억울해요]를 눌러 모아 보세요.</div>';
    $('#m-claims').classList.add('show');
  },
  async copy() {
    Sound.play('click');
    if (!this.list().length) { UI.toast('모은 단어가 없어요'); return; }
    const t = '단어탑 억울한 단어 모음\n' + this.text();
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { } ta.remove();
    }
    UI.toast(ok ? '복사했어요! 개발자에게 보내 주세요' : '복사하지 못했어요');
  },
  async clear() {
    Sound.play('click');
    if (!this.list().length) return;
    if (!await UI.confirm('모은 단어를 모두 지울까요?', '지우기', '취소')) return;
    Store.set('claims', []);
    this.badge();
    this.open();
  },
};

// ---- 전체 화면 ----
const FS = {
  el: document.documentElement,
  supported() { return !!(this.el.requestFullscreen || this.el.webkitRequestFullscreen); },
  isOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggle() {
    if (this.isOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const r = (this.el.requestFullscreen || this.el.webkitRequestFullscreen).call(this.el, { navigationUI: 'hide' });
      if (r && r.catch) r.catch(() => UI.toast('전체 화면을 사용할 수 없어요'));
    }
  },
};

// ---- 메뉴 배경(풀밭) ----
let _bgKey = '';
function paintMenuBg() {
  const cv = $('#bg-cv'), app = $('#app');
  const W = app.clientWidth, H = window.innerHeight;
  const P = W < 600 ? 3 : 4;
  const w = Math.ceil(W / P), h = Math.ceil(H / P);
  const key = w + 'x' + h;
  if (key === _bgKey) return;
  _bgKey = key;
  cv.width = w; cv.height = h;
  cv.style.width = w * P + 'px'; cv.style.height = h * P + 'px';
  cv.getContext('2d').drawImage(Pix.grassScene(w, h, 11), 0, 0);
}

// ---- 화면 높이 (모바일 키보드 대응) ----
function fitViewport() {
  const vv = window.visualViewport;
  const app = $('#app');
  if (vv) { app.style.height = vv.height + 'px'; app.style.top = vv.offsetTop + 'px'; }
  else app.style.height = window.innerHeight + 'px';
}

// ---- 시작 ----
async function boot() {
  fitViewport();
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', fitViewport);
    visualViewport.addEventListener('scroll', fitViewport);
  }
  window.addEventListener('resize', () => { fitViewport(); clearTimeout(window._bgT); window._bgT = setTimeout(paintMenuBg, 150); });

  // 첫 터치에 오디오 켜기
  const unlock = () => { Sound.init(); Sound.bgm(UI.cur === 'game' ? 'game' : 'menu'); };
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  document.addEventListener('keydown', unlock, { once: true, capture: true });

  UI.loading(true, '단어를 불러오는 중…');
  const fontLoad = document.fonts ? Promise.race([Promise.all([document.fonts.load('11px "Galmuri11"'), document.fonts.load('bold 11px "Galmuri11"')]), sleep(4000)]) : Promise.resolve();
  try { await Promise.all([Data.load(), fontLoad]); }
  catch (e) { UI.loading(true, '불러오기에 실패했어요. 새로고침해 주세요.'); return; }
  UI.loading(false);
  Pix._txt.clear();
  paintMenuBg();

  Game.init();
  UI.soundBtns();
  UI.refreshTitle();

  const nameIn = $('#in-name');
  nameIn.value = Store.d.name;
  nameIn.addEventListener('input', () => Store.set('name', nameIn.value.trim().slice(0, 10)));
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });

  if (!FS.supported()) $$('.fs-btn').forEach(b => b.classList.add('hide'));
  $$('.fs-btn').forEach(b => b.onclick = () => { Sound.play('click'); FS.toggle(); });
  $('#btn-bgm').onclick = () => { Sound.init(); Sound.setBgm(!Store.d.bgm); UI.soundBtns(); };
  $('#btn-sfx').onclick = () => { Sound.init(); Sound.setSfx(!Store.d.sfx); UI.soundBtns(); Sound.play('click'); };

  $('#btn-single').onclick = () => { Sound.play('click'); Session.startSingle(); };
  $('#btn-host').onclick = () => { Sound.play('click'); Session.createRoom(); };
  $('#btn-join').onclick = () => { Sound.play('click'); $('#join-status').textContent = ''; UI.show('join'); setTimeout(() => $('#in-code').focus(), 50); };
  $('#btn-shop').onclick = () => { Sound.play('click'); Shop.open(); };
  $('#btn-slime').onclick = () => { Sound.play('click'); SlimeUI.open(); };
  $$('[data-sltab]').forEach(b => b.onclick = () => { Sound.play('click'); SlimeUI.setTab(b.dataset.sltab); });
  $('#sl-random').onclick = () => SlimeUI.randomize();
  $('#btn-help').onclick = () => { Sound.play('click'); $('#m-help').classList.add('show'); };
  $('#btn-claims').onclick = () => { Sound.play('click'); Claims.open(); };
  $('#cl-copy').onclick = () => Claims.copy();
  $('#cl-clear').onclick = () => Claims.clear();
  Claims.badge();
  $$('[data-close]').forEach(b => b.onclick = () => { Sound.play('click'); b.closest('.modal').classList.remove('show'); });
  $$('[data-back]').forEach(b => b.onclick = () => { Sound.play('click'); if (UI.cur === 'shop') Shop.close(); UI.back(); });
  $$('[data-tab]').forEach(b => b.onclick = () => { Sound.play('click'); Shop.setTab(b.dataset.tab); });
  $('#shop-try').onclick = () => Shop.tryEffect();

  const codeIn = $('#in-code');
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); });
  codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') $('#btn-join-go').click(); });
  $('#btn-join-go').onclick = () => { Sound.play('click'); Session.joinRoom(codeIn.value); };

  $('#btn-start').onclick = () => { Sound.play('click'); if (Session.server) Session.server.start(); };
  $('#lobby-leave').onclick = async () => {
    Sound.play('click');
    if (Session.type !== 'single' && !await UI.confirm(Session.type === 'host' ? '방을 닫을까요?' : '방에서 나갈까요?', '나가기', '취소')) return;
    Session.end(); UI.show('title');
  };
  const link = () => `${location.origin}${location.pathname}?room=${Session.code}`;
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { } ta.remove(); return ok;
    }
  };
  $('#btn-copy').onclick = async () => { Sound.play('click'); UI.toast(await copy(Session.code) ? '방 코드를 복사했어요!' : `방 코드: ${Session.code}`); };
  $('#btn-share').onclick = async () => {
    Sound.play('click');
    const url = link();
    if (navigator.share) { try { await navigator.share({ title: '단어탑', text: `단어탑 같이 하자! 방 코드: ${Session.code}`, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    UI.toast(await copy(url) ? '초대 링크를 복사했어요!' : url, 3000);
  };

  window.addEventListener('beforeunload', () => Session.end());

  // 초대 링크로 들어온 경우
  const room = new URLSearchParams(location.search).get('room');
  if (room) {
    history.replaceState(null, '', location.pathname);
    codeIn.value = room.toUpperCase().slice(0, 5);
    UI.show('join');
    $('#join-status').textContent = '닉네임을 확인하고 참가하기를 눌러 주세요';
  }
}

boot();
