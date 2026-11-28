// 멀티플레이 연결 (PeerJS / WebRTC, 방장 기기 = 서버)
const Net = (() => {
  const PREFIX = 'danuhtap-kr-v1-';
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => Array.from({ length: 5 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join('');
  let peer = null;
  let hb = 0;

  function newPeer(id) {
    if (!window.Peer) throw new Error('연결 모듈을 불러오지 못했어요');
    return new window.Peer(id, Object.assign({ debug: 0 }, window.__PEER_OPTS || {}));
  }
  function errMsg(e) {
    const t = e && e.type;
    if (t === 'peer-unavailable') return '방을 찾을 수 없어요. 코드를 확인해 주세요';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return '연결 서버에 접속할 수 없어요. 인터넷 연결을 확인해 주세요';
    if (t === 'browser-incompatible') return '이 브라우저는 멀티플레이를 지원하지 않아요';
    return '연결에 실패했어요 (' + (t || (e && e.message) || '알 수 없음') + ')';
  }

  function close() {
    clearInterval(hb); hb = 0;
    if (peer) { try { peer.destroy(); } catch (e) { } }
    peer = null;
  }

  // 방장: 방 만들기
  function host(h) {
    close();
    return new Promise((resolve, reject) => {
      let tries = 0;
      const attempt = () => {
        const code = genCode();
        const p = newPeer(PREFIX + code);
        let opened = false;
        p.on('open', () => { opened = true; peer = p; resolve(code); });
        p.on('error', e => {
          if (!opened && e.type === 'unavailable-id' && tries++ < 5) { p.destroy(); attempt(); return; }
          if (!opened) { p.destroy(); reject(new Error(errMsg(e))); return; }
          if (e.type !== 'peer-unavailable') h.onError && h.onError(errMsg(e));
        });
        p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) { } }, 1000); });
        p.on('connection', conn => {
          conn.lastSeen = Date.now();
          conn.on('open', () => h.onOpen(conn));
          conn.on('data', d => { conn.lastSeen = Date.now(); if (d && d.t === 'pong') return; h.onData(conn, d); });
          conn.on('close', () => h.onClose(conn));
          conn.on('error', () => h.onClose(conn));
        });
      };
      attempt();
    });
  }

  // 참가자: 방 들어가기
  function join(code, h) {
    close();
    return new Promise((resolve, reject) => {
      const p = newPeer();
      peer = p;
      let done = false;
      const fail = msg => { if (done) return; done = true; clearTimeout(to); close(); reject(new Error(msg)); };
      const to = setTimeout(() => fail('응답이 없어요. 코드를 확인하거나 다시 시도해 주세요'), 15000);
      p.on('error', e => { if (!done) fail(errMsg(e)); else h.onError && h.onError(errMsg(e)); });
      p.on('open', () => {
        const conn = p.connect(PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
        conn.lastSeen = Date.now();
        conn.on('open', () => {
          if (done) return;
          done = true; clearTimeout(to);
          hb = setInterval(() => {
            if (Date.now() - conn.lastSeen > 12000) { clearInterval(hb); h.onClose(); }
          }, 2000);
          resolve(conn);
        });
        conn.on('data', d => {
          conn.lastSeen = Date.now();
          if (d && d.t === 'ping') { try { conn.send({ t: 'pong' }); } catch (e) { } return; }
          h.onData(d);
        });
        conn.on('close', () => { if (done) h.onClose(); else fail('방장과 연결이 끊어졌어요'); });
        conn.on('error', () => { if (!done) fail('연결에 실패했어요'); });
      });
    });
  }

  return { host, join, close, get active() { return !!peer; } };
})();
