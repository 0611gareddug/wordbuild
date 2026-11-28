// 화면 · 공용 UI
const AVATAR_COLORS = ['#ff8fb1', '#8ec5ff', '#8de3c4', '#ffc861', '#c3b1ff', '#ff9e7a'];

const UI = {
  cur: 'title',
  stack: [],
  show(id, push = true) {
    if (push && this.cur !== id) this.stack.push(this.cur);
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 's-' + id));
    this.cur = id;
    $('#topbar').classList.toggle('hide', id === 'game');
    if (id === 'title') { this.stack = []; this.refreshTitle(); }
    if (this.onShow) this.onShow(id);
  },
  back() { this.show(this.stack.pop() || 'title', false); },

  toast(msg, ms = 2200) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => t.classList.remove('show'), ms);
  },
  loading(on, text) {
    $('#loading').classList.toggle('show', !!on);
    if (text) $('#loading-text').textContent = text;
  },
  confirm(text, yes = '확인', no = '취소') {
    return new Promise(res => {
      const m = $('#m-confirm');
      $('#cf-text').textContent = text;
      $('#cf-yes').textContent = yes; $('#cf-no').textContent = no;
      m.classList.add('show');
      const done = v => { m.classList.remove('show'); $('#cf-yes').onclick = $('#cf-no').onclick = null; Sound.play('click'); res(v); };
      $('#cf-yes').onclick = () => done(true);
      $('#cf-no').onclick = () => done(false);
    });
  },
  coins(bump) {
    $('#coin-n').textContent = Store.d.coins.toLocaleString();
    if (bump) { const c = $('.coin-chip'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  },
  refreshTitle() {
    const b = Store.d.best;
    $('#best').innerHTML = (b.classic || b.rush)
      ? `🏆 최고 기록 · 클래식 <b>${b.classic}층</b> · 초성러시 <b>${b.rush}층</b>`
      : '단어를 입력해서 탑을 높이 쌓아 보세요!';
    this.coins();
  },
  soundBtns() {
    $('#btn-bgm').classList.toggle('off', !Store.d.bgm);
    $('#btn-sfx').classList.toggle('off', !Store.d.sfx);
  },

  // ---- 모드/시간 설정 ----
  settings(el, s, onChange, readonly) {
    el.classList.toggle('readonly', !!readonly);
    const times = TIME_OPTS[s.mode];
    const curT = s.mode === 'classic' ? s.classicTime : s.rushTime;
    el.innerHTML = `
      <div class="mode-cards">
        <button class="mode-card ${s.mode === 'classic' ? 'sel' : ''}" data-mode="classic" ${readonly ? 'disabled' : ''}>
          <div class="mc-ico">🏛️</div><div class="mc-name">클래식</div>
          <div class="mc-desc">10라운드, 주제에 맞는 단어로<br>글자 수만큼 쌓기</div>
        </button>
        <button class="mode-card ${s.mode === 'rush' ? 'sel' : ''}" data-mode="rush" ${readonly ? 'disabled' : ''}>
          <div class="mc-ico">⚡</div><div class="mc-name">초성러시</div>
          <div class="mc-desc">두 글자 초성에 맞는 단어를<br>시간 안에 최대한 많이</div>
        </button>
      </div>
      <div class="time-row">
        <div class="tr-label">${s.mode === 'classic' ? '⏱️ 라운드당 제한시간' : '⏱️ 제한시간'}</div>
        <div class="chips-sel">${times.map(t => `<button class="chip-btn ${t === curT ? 'sel' : ''}" data-time="${t}" ${readonly ? 'disabled' : ''}>${t}초</button>`).join('')}</div>
      </div>`;
    if (readonly) return;
    $$('[data-mode]', el).forEach(b => b.onclick = () => { Sound.play('click'); onChange({ mode: b.dataset.mode }); });
    $$('[data-time]', el).forEach(b => b.onclick = () => {
      Sound.play('click');
      onChange(s.mode === 'classic' ? { classicTime: +b.dataset.time } : { rushTime: +b.dataset.time });
    });
  },

  // ---- 대기실 플레이어 ----
  players(list, myId, hostId, prev) {
    const el = $('#players');
    const old = new Set(prev || []);
    let html = '';
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const p = list[i];
      if (!p) { html += `<div class="p-slot empty">빈 자리</div>`; continue; }
      const col = AVATAR_COLORS[i % AVATAR_COLORS.length];
      const eff = EFFECT_MAP.get(p.effect);
      html += `<div class="p-slot ${old.has(p.id) ? '' : 'join'}">
        <div class="avatar" style="background:${col}">${p.id === hostId ? '<span class="crown">👑</span>' : ''}${esc(p.name[0] || '?')}</div>
        <div class="p-name ${p.id === myId ? 'me' : ''}">${esc(p.name)}${p.id === myId ? ' (나)' : ''}</div>
        <div style="font-size:13px" title="쌓기 효과">${eff ? eff.icon : ''}</div></div>`;
    }
    el.innerHTML = html;
  },
};

// ---- 상점 ----
const Shop = {
  tab: 'theme',
  view: null,
  sel: null,
  open() {
    UI.show('shop');
    if (!this.view) {
      this.view = new TowerView($('#shop-canvas'));
      this.view.setPlayers([{ id: 'p', name: Store.d.name || '나', me: false, effect: Store.d.effect }]);
      ['무지개', '사탕', '별빛', '구름', '탑'].forEach(w => this.view.addBlock('p', w, true));
    }
    this.view.setTheme(Store.d.theme);
    this.view.cols[0].effect = Store.d.effect;
    this.view.cols[0].name = Store.d.name || '나';
    this.sel = null;
    Particles.clear();
    this.view.resize();
    this.view.start();
    this.render();
  },
  close() { if (this.view) this.view.stop(); Particles.clear(); },
  setTab(t) {
    this.tab = t;
    $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
    this.render();
  },
  render() {
    const kind = this.tab, list = kind === 'theme' ? THEMES : EFFECTS, eq = Store.d[kind];
    $('#shop-grid').innerHTML = list.map(it => {
      const owned = Store.owns(kind, it.id), on = eq === it.id;
      const sw = kind === 'theme' ? `<div class="sw" style="background:${it.swatch}"></div>` : `<div class="sw">${it.icon}</div>`;
      const btn = on ? `<button class="btn btn-mint" disabled>장착 중</button>`
        : owned ? `<button class="btn btn-blue" data-eq="${it.id}">장착하기</button>`
          : `<button class="btn btn-yellow" data-buy="${it.id}">🪙 ${it.price}</button>`;
      return `<div class="item ${on ? 'equip' : ''} ${this.sel === it.id ? 'sel' : ''}" data-id="${it.id}">${sw}<div class="it-name">${it.name}</div>${btn}</div>`;
    }).join('');
    $$('#shop-grid .item').forEach(el => {
      el.onclick = e => {
        const id = el.dataset.id;
        if (e.target.dataset.buy) return this.buy(id);
        if (e.target.dataset.eq) return this.equip(id);
        this.preview(id);
      };
    });
  },
  preview(id) {
    this.sel = id;
    if (this.tab === 'theme') this.view.setTheme(id);
    else { this.view.cols[0].effect = id; this.tryEffect(); }
    Sound.play('click');
    this.render();
  },
  tryEffect() {
    const v = this.view;
    v.addBlock('p', pick(['하늘', '바다', '나무', '꽃잎', '별', '구름빵']));
    if (v.cols[0].blocks.length > 9) { v.cols[0].blocks.splice(0, 1); v.cols[0].blocks.forEach((b, i, a) => { b.y0 = i ? a[i - 1].y0 + a[i - 1].n : 0; }); v.cols[0].height = v.cols[0].blocks.reduce((s, b) => s + b.n, 0); }
    Sound.play('correct', 3);
  },
  async buy(id) {
    const kind = this.tab, it = (kind === 'theme' ? THEME_MAP : EFFECT_MAP).get(id);
    if (Store.d.coins < it.price) { Sound.play('wrong'); UI.toast(`코인이 ${it.price - Store.d.coins}개 부족해요`); return; }
    if (!await UI.confirm(`'${it.name}'을(를) 🪙 ${it.price}에 살까요?`, '구매', '취소')) return;
    if (Store.buy(kind, id, it.price)) {
      Sound.play('coin');
      UI.coins(true);
      this.equip(id, true);
      UI.toast(`'${it.name}' 구매 완료!`);
    }
  },
  equip(id, silent) {
    Store.set(this.tab, id);
    if (this.tab === 'theme') this.view.setTheme(id);
    else this.view.cols[0].effect = id;
    if (!silent) { Sound.play('join'); UI.toast('장착했어요!'); }
    this.sel = id;
    this.render();
  },
};
