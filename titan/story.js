/* .111 거인 수호전 스토리 — 오리지널 설정(세 겹 벽의 도시, 보석 광장, 차원 균열, 아스트라곤).
   장면은 화면 위아래 검은 띠 + 말하는 사람 + 한 글자씩 나오는 대사. 탭하면 넘기고, 가만히 두면 저절로 넘어가요. */
export const CAST = { narr: '', han: '한서 대장', rumi: '루미 기록관', me: '나' };
export const STORY = {
  1: {
    intro: [
      ['narr', '백 년 동안, 이 도시는 세 겹의 벽 안에서 살아왔다.'],
      ['narr', '벽 밖은 차원에 삼켜졌다고, 모두가 그렇게 배웠다.'],
      ['narr', '오늘 해질녘 — 노을마을의 첫 벽에 금이 갔다.'],
      ['han', '신입, 가스는 아껴. 목덜미 아래 손바닥 한 뼘. 그게 전부다.'],
    ],
    mid: [['rumi', '거인들이 보석 광장만 노려요… 마치 뭔가를 되찾으러 오는 것처럼.']],
    clear: [['narr', '성문 너머, 새벽 강마을에서 불빛이 깜빡인다. 누군가 벽 밖에서 신호를 보내고 있다.']],
  },
  2: {
    intro: [
      ['narr', '새벽 강마을. 사람들은 밤마다 벽 밖에서 노랫소리가 들린다고 했다.'],
      ['rumi', '기록 조각을 찾았어요. 백 년 전 날짜예요… "벽은 지키려고 세운 게 아니다."'],
      ['han', '쓸데없는 소리. 발소리가 늘었다. 칼 뽑아.'],
    ],
    mid: [['narr', '쓰러진 거인의 목덜미에서 별빛 조각이 떨어졌다. 보석 광장의 보석과 똑같은 빛이다.']],
    clear: [['rumi', '거인들은 보석을 부수러 오는 게 아니었어요. 자기 조각을 되찾으러 오는 거예요.']],
  },
  3: {
    intro: [
      ['narr', '황혼 도시. 하늘이 붉게 갈라지고, 땅이 울리기 시작한다.'],
      ['han', '들려? 저건 발소리가 아니야. 벽이 우는 소리다.'],
      ['rumi', '대장님… 이번엔 수가 너무 많아요. 열 마리가 넘어요!'],
      ['han', '큰 놈이 오기 전에 작은 놈들부터 정리한다. 따라와, 신입.'],
    ],
    boss: [['rumi', '저쪽 벽 위로… 머리가, 벽보다 높은 머리가 보여요!'], ['han', '와이어를 벽에 박고 기어올라! 목덜미는 벽 위에 있다!']],
    clear: [['narr', '성벽을 넘는 자가 쓰러지며 북쪽 하늘을 가리켰다. 그곳엔 별빛 마을, 그리고 봉인이 있었다.']],
  },
  4: {
    intro: [
      ['narr', '마지막 벽은 벽이 아니었다. 차원 균열을 덮은 뚜껑이었다.'],
      ['rumi', '보석은 봉인의 열쇠예요. 거인들은 균열에서 흘러나온 조각에 끌려온 거고요.'],
      ['han', '그리고 저 날개 달린 놈들은 다르다. 균열 그 자체다.'],
      ['me', '아스트라곤의 붉은 목덜미 크리스털. 그걸 베면 봉인이 닫힌다.'],
    ],
    mid: [['han', '기는 놈들은 미끼였다. 진짜는 하늘에서 온다 — 위를 봐!']],
    clear: [
      ['narr', '봉인이 닫히고, 백 년 만에 처음으로 성문이 활짝 열렸다.'],
      ['narr', '벽 밖엔 삼켜진 세상이 아니라, 끝없는 들판이 있었다.'],
      ['han', '잘했다, 신입. 아니 — 수호대원.'],
    ],
  },
};

let el = null, queue = [], cur = null, timer = 0, typer = 0, doneCb = null;
function ensure() {
  if (el) return el;
  el = document.createElement('div'); el.id = 'storyScene';
  el.innerHTML = '<div class="ss-bar top"></div><div class="ss-bar bot"><div class="ss-who"></div><div class="ss-line"></div><button class="ss-skip" type="button">건너뛰기 ⏭</button></div>';
  document.body.appendChild(el);
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('.ss-skip')) { e.stopPropagation(); end(); return; } next(); });
  return el;
}
function show(item) {
  const [who, text] = item; cur = item;
  const w = el.querySelector('.ss-who'), l = el.querySelector('.ss-line');
  w.textContent = CAST[who] || ''; w.style.display = CAST[who] ? '' : 'none';
  l.classList.toggle('narr', who === 'narr'); l.textContent = '';
  let i = 0; clearInterval(typer);
  typer = setInterval(() => { i++; l.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typer); }, 32);
  clearTimeout(timer); timer = setTimeout(next, 1400 + text.length * 55);
}
function next() {
  if (!el || !el.classList.contains('on')) return;
  const l = el.querySelector('.ss-line');
  if (cur && l.textContent.length < cur[1].length) { clearInterval(typer); l.textContent = cur[1]; clearTimeout(timer); timer = setTimeout(next, 1600); return; }
  if (!queue.length) { end(); return; }
  show(queue.shift());
}
function end() {
  clearTimeout(timer); clearInterval(typer); queue = []; cur = null;
  if (el) el.classList.remove('on');
  const cb = doneCb; doneCb = null; cb && cb();
}
export function playScene(lines, onDone) {
  if (!lines || !lines.length) { onDone && onDone(); return; }
  ensure(); if (doneCb) { const cb = doneCb; doneCb = null; cb(); }
  queue = lines.slice(); doneCb = onDone || null;
  el.classList.add('on'); show(queue.shift());
}
export function sceneActive() { return !!(el && el.classList.contains('on')); }
export function skipScene() { end(); }
