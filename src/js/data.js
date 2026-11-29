// 주제 단어 목록과 두 글자 사전 불러오기
const Data = {
  topics: [],   // [{n, e, groups:[[표기...]], map: Map(표기 → 묶음번호)}]
  dict: null,   // Set(두 글자 단어)
  choMap: null, // Map(초성 두 개 → [단어])
  choList: [],  // 출제 가능한 초성 목록
  ready: null,

  load() {
    if (this.ready) return this.ready;
    const v = '?v=' + (window.__VER__ || '1');
    const topics = fetch('data/topics.json' + v).then(r => r.json()).then(list => {
      this.topics = list.map(t => {
        const groups = t.w.split(' ').map(g => g.split('|'));
        const map = new Map(), loose = new Map();
        groups.forEach((g, i) => g.forEach(f => {
          map.set(f, i);
          const k = Hangul.loose(f);
          if (!loose.has(k)) loose.set(k, i);
        }));
        return { n: t.n, e: t.e, groups, map, loose, suf: t.s || [], swap: t.x || [] };
      });
    });
    const dict = fetch('data/dict2.txt' + v).then(r => r.text()).then(txt => {
      const set = new Set(), cm = new Map();
      for (let i = 0; i + 1 < txt.length; i += 2) {
        const w = txt.slice(i, i + 2);
        set.add(w);
        const c = Hangul.choOf(w);
        let a = cm.get(c);
        if (!a) cm.set(c, a = []);
        a.push(w);
      }
      this.dict = set; this.choMap = cm;
      this.choList = [...cm.entries()].filter(([, a]) => a.length >= 30).map(([c]) => c);
    });
    this.ready = Promise.all([topics, dict]);
    return this.ready;
  },

  topicIndex(name) { return this.topics.findIndex(t => t.n === name); },

  // 주제에서 단어 찾기 → 묶음 번호 (없으면 undefined)
  lookup(topic, w) {
    const one = x => {
      let k = topic.map.get(x);
      if (k === undefined) k = topic.loose.get(Hangul.loose(x));
      return k;
    };
    let k = one(w);
    if (k !== undefined) return k;
    // 끝말 바꾸기 (예: 달리기 → 달리다)
    for (const [a, b] of topic.swap) {
      if (w.length > b.length && w.endsWith(b)) { k = one(w.slice(0, -b.length) + a); if (k !== undefined) return k; }
      if (w.length > a.length && w.endsWith(a)) { k = one(w.slice(0, -a.length) + b); if (k !== undefined) return k; }
    }
    for (const s of topic.suf) {
      if (w.length > s.length + 1 && w.endsWith(s)) { k = one(w.slice(0, -s.length)); if (k !== undefined) return k; }
      if (w.length >= 2) { k = one(w + s); if (k !== undefined) return k; }
    }
    return undefined;
  },
};
