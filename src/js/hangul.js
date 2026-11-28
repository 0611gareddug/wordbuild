// 한글 처리
const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const Hangul = {
  cho(ch) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) return null;
    return CHO[(c / 588) | 0];
  },
  choOf(word) {
    let s = '';
    for (const ch of word) s += Hangul.cho(ch) || ch;
    return s;
  },
  // 띄어쓰기·기호 제거, 조합형 → 완성형
  norm(s) { return String(s || '').normalize('NFC').replace(/[\s·.,\-_~!?'"()]/g, ''); },
  isWord(s) { return /^[가-힣]+$/.test(s); },
};
