// 소스 보기 차단: 우클릭, 개발자도구 단축키, 드래그, 텍스트 선택(입력창 제외)
(function guard() {
  const isInput = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
  const stop = e => { e.preventDefault(); e.stopPropagation(); return false; };
  document.addEventListener('contextmenu', e => { if (!isInput(e.target)) stop(e); }, true);
  document.addEventListener('dragstart', stop, true);
  document.addEventListener('selectstart', e => { if (!isInput(e.target)) stop(e); }, true);
  document.addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === 'f12') return stop(e);
    if (ctrl && e.shiftKey && ['i', 'j', 'c', 'k', 'm'].includes(k)) return stop(e);
    if (ctrl && e.altKey && ['i', 'j', 'c', 'u'].includes(k)) return stop(e);
    if (ctrl && ['u', 's', 'p'].includes(k)) return stop(e);
  }, true);
})();
