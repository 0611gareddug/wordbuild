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
        const map = new Map();
        groups.forEach((g, i) => g.forEach(f => map.set(f, i)));
        return { n: t.n, e: t.e, groups, map };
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
};
