// 화면 · 공용 UI
const UI = {
  cur: 'title',
  stack: [],
  show(id, push = true) {
    if (push && this.cur !== id) this.stack.push(this.cur);
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 's-' + id));
    this.cur = id;
    $('#topbar').classList.toggle('hide', id === 'game');
    if (id === 'title') { this.stack = []; this.refreshTitle(); }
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
      ? `최고 기록<br>클래식 <b>${b.classic}층</b> · 초성러시 <b>${b.rush}층</b>`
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
          <div class="mc-desc">10라운드, 주제에 맞는<br>단어를 글자 수만큼 쌓기</div>
        </button>
        <button class="mode-card ${s.mode === 'rush' ? 'sel' : ''}" data-mode="rush" ${readonly ? 'disabled' : ''}>
          <div class="mc-ico">⚡</div><div class="mc-name">초성러시</div>
          <div class="mc-desc">두 글자 초성에 맞는<br>단어를 최대한 많이</div>
        </button>
      </div>
      <div class="time-row pf">
        <div class="tr-label">${s.mode === 'classic' ? '라운드당 제한시간' : '제한시간'}</div>
        <div class="chips-sel">${times.map(t => `<button class="chip-btn ${t === curT ? 'sel' : ''}" data-time="${t}" ${readonly ? 'disabled' : ''}>${t}초</button>`).join('')}</div>
      </div>`;
    if (readonly) return;
    $$('[data-mode]', el).forEach(b => b.onclick = () => { Sound.play('click'); onChange({ mode: b.dataset.mode }); });
    $$('[data-time]', el).forEach(b => b.onclick = () => {
      Sound.play('click');
      onChange(s.mode === 'classic' ? { classicTime: +b.dataset.time } : { rushTime: +b.dataset.time });
    });
  },

  // ---- 대기실 플레이어 (슬라임 프로필) ----
  players(list, myId, hostId, prev, edit) {
    const el = $('#players');
    const old = new Set(prev || []);
    el.innerHTML = '';
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const p = list[i];
      const d = document.createElement('div');
      if (!p) {
        if (edit) { d.className = 'p-slot add'; d.innerHTML = '<b>+</b>AI 추가'; d.onclick = edit.onAdd; }
        else { d.className = 'p-slot empty'; d.textContent = '빈 자리'; }
        el.appendChild(d);
        continue;
      }
      d.className = 'p-slot pf' + (old.has(p.id) ? '' : ' join') + (p.ai && edit ? ' editable' : '');
      if (p.ai && edit) d.onclick = () => edit.onAI(p);
      const av = document.createElement('div');
      av.className = 'p-av';
      av.appendChild(Slime.el(p.sk, 48));
      if (p.id === hostId) av.insertAdjacentHTML('beforeend', '<span class="crown">👑</span>');
      d.appendChild(av);
      d.insertAdjacentHTML('beforeend', `<div class="p-name ${p.id === myId ? 'me' : ''}">${esc(p.name)}${p.id === myId ? ' (나)' : ''}</div>
        ${p.ai ? `<span class="ai-tag ${p.ai}">AI · ${AI_LEVELS[p.ai].name}</span>` : `<div style="font-size:12px" title="쌓기 효과">${(EFFECT_MAP.get(p.effect) || {}).icon || ''}</div>`}`);
      el.appendChild(d);
    }
  },
};

// ---- 상점 ----
const Shop = {
  tab: 'theme',
  view: null,
  sel: null,
  thumbs: new Map(),
  open() {
    UI.show('shop');
    if (!this.view) {
      this.view = new TowerView($('#shop-canvas'));
      this.view.setPlayers([{ id: 'p', name: Store.d.name || '나', effect: Store.d.effect }]);
      ['무지개', '사탕', '별빛', '구름'].forEach(w => this.view.addBlock('p', w, true));
    }
    const col = this.view.cols[0];
    col.effect = Store.d.effect; col.name = Store.d.name || '나'; col.sk = Slime.sprite();
    this.view.setTheme(Store.d.theme);
    this.sel = null;
    Particles.clear();
    this.view.resize();
    this.view.start();
    this.render();
  },
  close() { if (this.view) this.view.stop(); Particles.clear(); },
  setTab(t) {
    this.tab = t;
    $$('#s-shop .tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
    this.render();
  },
  render() {
    const kind = this.tab, list = kind === 'theme' ? THEMES : EFFECTS, eq = Store.d[kind];
    const grid = $('#shop-grid');
    grid.innerHTML = list.map(it => {
      const owned = Store.owns(kind, it.id), on = eq === it.id;
      const sw = kind === 'theme' ? `<div class="sw" data-thumb="${it.id}"></div>` : `<div class="sw">${it.icon}</div>`;
      const btn = on ? `<button class="btn btn-green" disabled>장착 중</button>`
        : owned ? `<button class="btn btn-blue" data-eq="${it.id}">장착하기</button>`
          : `<button class="btn btn-yellow" data-buy="${it.id}">${it.price} 코인</button>`;
      return `<div class="item pf ${on ? 'equip' : ''} ${this.sel === it.id ? 'sel' : ''}" data-id="${it.id}">${sw}<div class="it-name">${it.name}</div>${btn}</div>`;
    }).join('');
    $$('[data-thumb]', grid).forEach(el => {
      let t = this.thumbs.get(el.dataset.thumb);
      if (!t) { t = themeThumb(THEME_MAP.get(el.dataset.thumb)); this.thumbs.set(el.dataset.thumb, t); }
      const cv = Pix.canvas(t.width, t.height);
      cv.getContext('2d').drawImage(t, 0, 0);
      el.appendChild(cv);
    });
    $$('.item', grid).forEach(el => {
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
    const v = this.view, col = v.cols[0];
    v.addBlock('p', pick(['하늘', '바다', '나무', '꽃잎', '별', '구름빵']));
    if (col.blocks.length > 8) {
      col.blocks.splice(0, 1);
      let y = 0;
      for (const b of col.blocks) { b.y0 = y; y += b.n; }
      col.height = y; col.landedH = Math.min(col.landedH, y); col.sy = Math.min(col.sy, y * U); col.cam = Math.max(0, col.cam - 30);
      if (col.hop) col.hop.from = Math.min(col.hop.from, y * U);
    }
    Sound.play('correct', 3);
  },
  async buy(id) {
    const kind = this.tab, it = (kind === 'theme' ? THEME_MAP : EFFECT_MAP).get(id);
    if (Store.d.coins < it.price) { Sound.play('wrong'); UI.toast(`코인이 ${it.price - Store.d.coins}개 부족해요`); return; }
    if (!await UI.confirm(`'${it.name}'을(를)\n${it.price} 코인에 살까요?`, '구매', '취소')) return;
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

// ---- 슬라임 꾸미기 ----
const SlimeUI = {
  cat: 'body',
  tool: 'pen',
  color: null,
  undo: [],
  cs: 20,
  open() {
    UI.show('slime');
    if (!this.color) this.color = Slime.IDX.get('#1f1a2e');
    this.setTab('parts');
    this.renderCats();
    this.renderOpts();
    this.renderPal();
    this.refresh();
  },
  get cfg() { return Store.d.slime; },
  save(ch) { Store.set('slime', Object.assign({}, this.cfg, ch)); this.refresh(); },
  refresh() {
    const st = $('#sl-stage');
    $$('.slime-img', st).forEach(e => e.remove());
    st.appendChild(Slime.el(Slime.sprite(this.cfg), 128));
    if (!$('#sl-dots').hidden) this.drawEditor();
  },
  setTab(t) {
    $$('[data-sltab]').forEach(b => b.classList.toggle('active', b.dataset.sltab === t));
    $('#sl-parts').hidden = t !== 'parts';
    $('#sl-dots').hidden = t !== 'dots';
    if (t === 'dots') this.setupEditor();
    else this.renderOpts();
  },
  renderCats() {
    $('#sl-cats').innerHTML = Slime.CATS.map(c => `<button class="cat-btn ${c.id === this.cat ? 'on' : ''}" data-cat="${c.id}">${c.name}</button>`).join('');
    $$('[data-cat]').forEach(b => b.onclick = () => { Sound.play('click'); this.cat = b.dataset.cat; this.renderCats(); this.renderOpts(); });
  },
  renderOpts() {
    const box = $('#sl-opts');
    box.innerHTML = '';
    const list = this.cat === 'body' ? Slime.BODIES : Slime.PARTS[this.cat];
    for (const o of list) {
      const b = document.createElement('button');
      const on = this.cfg[this.cat] === o.id;
      b.className = 'opt pf' + (on ? ' on' : '');
      const preview = Object.assign({}, this.cfg, { [this.cat]: o.id, px: '' });
      b.appendChild(Slime.el(Slime.sprite(preview), 48));
      b.insertAdjacentHTML('beforeend', `<span>${o.name}</span>`);
      b.onclick = () => { Sound.play('click'); this.save({ [this.cat]: o.id }); this.renderOpts(); };
      box.appendChild(b);
    }
  },
  randomize() {
    const r = arr => pick(arr).id;
    this.save({ body: r(Slime.BODIES), eyes: r(Slime.PARTS.eyes), mouth: r(Slime.PARTS.mouth), hat: r(Slime.PARTS.hat), acc: r(Slime.PARTS.acc) });
    Sound.play('join');
    if ($('#sl-dots').hidden) this.renderOpts();
  },

  // 도트 편집기
  renderPal() {
    const box = $('#sl-pal');
    box.innerHTML = Slime.PAL.map((h, i) => `<button class="swatch ${Slime.CH[i] === this.color ? 'on' : ''}" data-col="${Slime.CH[i]}" style="background:${h}"></button>`).join('');
    $$('[data-col]', box).forEach(b => b.onclick = () => {
      this.color = b.dataset.col;
      if (this.tool !== 'pen' && this.tool !== 'fill') this.setTool('pen');
      this.renderPal();
    });
  },
  setTool(t) { this.tool = t; $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); },
  setupEditor() {
    const cv = $('#sl-editor');
    const avail = Math.min(352, (cv.parentElement.clientWidth || 320) - 12);
    this.cs = Math.max(14, Math.floor(avail / 16));
    cv.width = cv.height = this.cs * 16;
    cv.style.width = cv.style.height = this.cs * 16 + 'px';
    cv.style.backgroundSize = this.cs * 2 + 'px ' + this.cs * 2 + 'px';
    if (!this.bound) {
      this.bound = true;
      let down = false;
      const at = e => {
        const r = cv.getBoundingClientRect();
        const x = Math.floor((e.clientX - r.left) / r.width * 16), y = Math.floor((e.clientY - r.top) / r.height * 16);
        return x >= 0 && y >= 0 && x < 16 && y < 16 ? y * 16 + x : -1;
      };
      cv.addEventListener('pointerdown', e => {
        e.preventDefault(); cv.setPointerCapture(e.pointerId); down = true;
        this.pushUndo();
        this.paint(at(e), true);
      });
      cv.addEventListener('pointermove', e => { if (down && (this.tool === 'pen' || this.tool === 'erase')) this.paint(at(e)); });
      const up = () => { if (down) { down = false; this.save({}); } };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      $$('[data-tool]').forEach(b => b.onclick = () => { Sound.play('click'); this.setTool(b.dataset.tool); });
      $('#sl-undo').onclick = () => {
        Sound.play('click');
        const u = this.undo.pop();
        if (u === undefined) return UI.toast('되돌릴 게 없어요');
        this.save({ px: u });
      };
      $('#sl-clear').onclick = async () => {
        if (!await UI.confirm('직접 찍은 도트를 모두 지울까요?\n(파츠 모양은 그대로예요)', '지우기', '취소')) return;
        this.pushUndo(); this.save({ px: '' });
      };
    }
    this.drawEditor();
  },
  pushUndo() { this.undo.push(this.cfg.px || ''); if (this.undo.length > 40) this.undo.shift(); },
  paint(i, first) {
    if (i < 0) return;
    const cfg = this.cfg;
    const px = (cfg.px && cfg.px.length === 256 ? cfg.px : '.'.repeat(256)).split('');
    const cur = Slime.apply(Slime.compose(cfg), cfg.px);
    if (this.tool === 'pick') {
      if (cur[i] !== '.') { this.color = cur[i]; this.renderPal(); this.setTool('pen'); }
      return;
    }
    if (this.tool === 'fill' && first) {
      const target = cur[i], val = this.color;
      if (target === val) return;
      const seen = new Set([i]), q = [i];
      while (q.length) {
        const k = q.pop();
        px[k] = val;
        const x = k % 16, y = (k / 16) | 0;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          if (nx < 0 || ny < 0 || nx > 15 || ny > 15) continue;
          const n = ny * 16 + nx;
          if (!seen.has(n) && cur[n] === target) { seen.add(n); q.push(n); }
        }
      }
    } else if (this.tool === 'pen' || this.tool === 'erase') {
      const v = this.tool === 'erase' ? '_' : this.color;
      if (px[i] === v) return;
      px[i] = v;
    } else return;
    Store.d.slime.px = px.join('');
    this.drawEditor();
  },
  drawEditor() {
    const cv = $('#sl-editor'), c = cv.getContext('2d'), cs = this.cs;
    c.clearRect(0, 0, cv.width, cv.height);
    const str = Slime.sprite(this.cfg);
    for (let i = 0; i < 256; i++) {
      const h = Slime.HEX.get(str[i]);
      if (h) { c.fillStyle = h; c.fillRect((i % 16) * cs, ((i / 16) | 0) * cs, cs, cs); }
    }
    c.fillStyle = 'rgba(31,26,46,0.18)';
    for (let k = 1; k < 16; k++) { c.fillRect(k * cs, 0, 1, cv.height); c.fillRect(0, k * cs, cv.width, 1); }
    c.fillStyle = 'rgba(31,26,46,0.4)';
    c.fillRect(8 * cs, 0, 1, cv.height); c.fillRect(0, 8 * cs, cv.width, 1);
  },
};
