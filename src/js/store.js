// 내 기기 저장(닉네임, 코인, 스킨, 최고기록, 설정)
const Store = (() => {
  const KEY = 'danuhtap.v1';
  const DEF = {
    name: '', coins: 0,
    owned: { theme: ['sky'], effect: ['puff'] },
    theme: 'sky', effect: 'puff',
    best: { classic: 0, rush: 0 },
    plays: 0, sfx: true, bgm: true,
    slime: { body: 'green', eyes: 'dot', mouth: 'smile', hat: 'none', acc: 'none', px: '' },
  };
  let data = JSON.parse(JSON.stringify(DEF));
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      data = Object.assign(data, d);
      data.owned = Object.assign({ theme: ['sky'], effect: ['puff'] }, d.owned || {});
      data.best = Object.assign({ classic: 0, rush: 0 }, d.best || {});
      data.slime = Object.assign({}, DEF.slime, d.slime || {});
    }
  } catch (e) { /* 저장소 사용 불가 */ }
  let t = 0;
  function save() {
    clearTimeout(t);
    t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { } }, 50);
  }
  return {
    get d() { return data; },
    set(k, v) { data[k] = v; save(); },
    addCoins(n) { data.coins = Math.max(0, data.coins + n); save(); },
    owns(kind, id) { return data.owned[kind].includes(id); },
    buy(kind, id, price) {
      if (this.owns(kind, id) || data.coins < price) return false;
      data.coins -= price; data.owned[kind].push(id); save(); return true;
    },
    best(mode, h) {
      const nb = h > (data.best[mode] || 0);
      if (nb) data.best[mode] = h;
      data.plays++; save();
      return nb;
    },
    save,
  };
})();
