/* .111 거인 진격 친구와 함께(온라인 2인 협동)
   - 팜게임 방(같은 방 코드)의 Supabase 실시간 채널 'ts:<방>'을 따로 열어요. 테스트용으로 ?net=bc 면 같은 브라우저 창끼리 BroadcastChannel.
   - 방장(아이디가 작은 쪽)이 거인 등장 순서를 정하고, 둘 다 거인을 베면 데미지가 합쳐져요(증분 전송 + 처치는 반복 전송해서 잃어버리지 않게).
   - 끊기면 자동으로 다시 접속(2→4→8초), 6초 동안 소식이 없으면 혼자 계속하고, 다시 붙으면 이어서 해요. */
export function createCoop(opts = {}) {
  const q = new URLSearchParams(location.search);
  const room = q.get('room') || '';
  const useBC = q.get('net') === 'bc';
  let FN = null; try { FN = window.parent && window.parent !== window ? window.parent.FarmNet : null; } catch (e) { FN = null; }
  const me = (FN && FN.me && FN.me()) || (sessionStorage.getItem('ts-me') || (() => { const v = 'p' + Math.random().toString(36).slice(2, 9); sessionStorage.setItem('ts-me', v); return v; })());
  const nick = (FN && FN.nick && FN.nick()) || q.get('nick') || '나';
  const st = { on: false, peer: null, peerNick: '', lastSeen: 0, host: true, status: 'solo', retry: 0, ch: null, bc: null, handlers: {}, sent: 0, recv: 0 };
  const enabled = useBC || !!(room && FN && FN.client);
  function emit(type, payload) {
    if (!st.on) return;
    const msg = { k: type, from: me, d: payload };
    try {
      if (st.bc) st.bc.postMessage(msg);
      else if (st.ch) st.ch.send({ type: 'broadcast', event: 'm', payload: msg });
      st.sent++;
    } catch (e) {}
  }
  function onMsg(msg) {
    if (!msg || msg.from === me) return;
    st.recv++;
    const fresh = !st.peer || st.peer !== msg.from;
    if (fresh && msg.k !== 'bye') { st.peer = msg.from; }
    if (msg.from !== st.peer) return;   // 2인 협동: 처음 붙은 친구만
    st.lastSeen = performance.now();
    if (msg.k === 'hi') { st.peerNick = String((msg.d && msg.d.nick) || '친구').slice(0, 10); if (msg.d && !msg.d.ack) emit('hi', { nick, ack: 1 }); }
    if (msg.k === 'bye') { st.peer = null; st.status = 'solo'; st.host = true; opts.onPeer && opts.onPeer(false); return; }
    st.host = me < st.peer;
    if (st.status !== 'linked') { st.status = 'linked'; opts.onPeer && opts.onPeer(true, st.peerNick); }
    const h = st.handlers[msg.k]; h && h(msg.d || {});
  }
  function connect() {
    if (!enabled) return;
    st.on = true; st.status = 'connecting';
    if (useBC) { st.bc = new BroadcastChannel('ts-test'); st.bc.onmessage = (e) => onMsg(e.data); setTimeout(() => emit('hi', { nick }), 300); return; }
    const sb = FN.client(); if (!sb) { st.status = 'solo'; return; }
    if (st.ch) { try { sb.removeChannel(st.ch); } catch (e) {} st.ch = null; }
    const ch = sb.channel('ts:' + room, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') { st.retry = 0; emit('hi', { nick }); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (!st.on) return;
        const wait = Math.min(8000, 2000 * Math.pow(2, st.retry++));
        setTimeout(() => { if (st.on) connect(); }, wait);   // 자동 재접속
      }
    });
    st.ch = ch;
  }
  function tick(now) {   // 6초 소식 없음 → 혼자 계속(방장 역할도 넘겨받음), 2초마다 인사로 살아있음 알림
    if (!st.on) return;
    if (st.peer && now - st.lastSeen > 6000 && st.status === 'linked') { st.status = 'lost'; st.host = true; opts.onPeer && opts.onPeer(false, st.peerNick, true); }
    if (!st._hiAt || now - st._hiAt > 2000) { st._hiAt = now; emit('hi', { nick, ack: 1 }); }
  }
  function close() { emit('bye', {}); st.on = false; try { st.bc && st.bc.close(); } catch (e) {} try { st.ch && FN && FN.client().removeChannel(st.ch); } catch (e) {} }
  addEventListener('pagehide', close);
  return {
    enabled, me, nick, state: st, connect, tick, close, emit,
    on(type, fn) { st.handlers[type] = fn; },
    get linked() { return st.status === 'linked'; },
    get isHost() { return !st.peer || st.status !== 'linked' ? true : st.host; },
    get isGuest() { return st.status === 'linked' && !st.host; },
  };
}
