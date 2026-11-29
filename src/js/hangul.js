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
  // 표기 차이를 줄인 비교용 키: ㅐ/ㅔ, ㅒ/ㅖ, ㅚ/ㅙ/ㅞ, 지읒·치읓 뒤 이중모음(쥬스→주스, 쵸코→초코)
  loose(word) {
    let out = '';
    for (const ch of word) {
      const c = ch.charCodeAt(0) - 0xac00;
      if (c < 0 || c > 11171) { out += ch; continue; }
      const ini = (c / 588) | 0;
      let med = ((c % 588) / 28) | 0;
      const fin = c % 28;
      if (med === 1) med = 5;            // ㅐ → ㅔ
      else if (med === 3) med = 7;       // ㅒ → ㅖ
      else if (med === 10 || med === 11) med = 15; // ㅙ ㅚ → ㅞ
      if (ini === 12 || ini === 13 || ini === 14) { // ㅈ ㅉ ㅊ
        if (med === 2) med = 0;          // ㅑ → ㅏ
        else if (med === 6) med = 4;     // ㅕ → ㅓ
        else if (med === 12) med = 8;    // ㅛ → ㅗ
        else if (med === 17) med = 13;   // ㅠ → ㅜ
        else if (med === 7) med = 5;     // ㅖ → ㅔ
      }
      out += String.fromCharCode(0xac00 + ini * 588 + med * 28 + fin);
    }
    return out;
  },
};
