/* 팟 게임 · 거인 수호전 실사풍 모듈 (.110)
   - 거인: 사람 비율의 살 거인(피부 모공·얼룩·핏줄 텍스처 + 노멀맵), 소름 끼치는 웃음, 흰자·동공 있는 눈, 사람 손가락
   - 건물/성벽/땅: 회반죽·목조·석재·기와·자갈길 사실 질감(캔버스로 생성, 외부 파일 0) + 노멀맵
   - 공격: 가스 분사, 쌍칼 회전베기 궤적, 목덜미 절단 핏안개→증기, 쓰러진 거인이 증발
   진격 장르의 연출 원리만 참고했고, 원작 캐릭터·이름·이미지·에셋은 쓰지 않아요(전부 절차 생성). */

/* ---------- 공용: 시드 난수·캔버스·노멀맵 ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
/* 밝기(높이) 캔버스 → 노멀맵 캔버스 (소벨) */
function heightToNormal(src, strength = 2.2) {
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h); const out = g.createImageData(w, h); const od = out.data;
  const H = (x, y) => sd[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = -dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4; od[i] = (nx * .5 + .5) * 255; od[i + 1] = (ny * .5 + .5) * 255; od[i + 2] = (nz * .5 + .5) * 255; od[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); return c;
}
function tex(THREE, cv, rx = 1, ry = 1, srgb = false) {   // 출력이 선형이라 sRGB 해석을 하면 어두워져요
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (srgb && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; return t;
}
/* 부드러운 덩어리 노이즈(값 노이즈 여러 옥타브) — 얼룩·이끼·때 */
function blotches(g, w, h, r, n, col, aMin, aMax, sMin, sMax) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = sMin + r() * (sMax - sMin);
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    const a = aMin + r() * (aMax - aMin);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
}

/* ---------- 실사 질감 세트 (한 번만 만들어 공유) ---------- */
export function makeRealTextures(THREE, isPad) {
  const R = isPad ? 256 : 512, k = R / 256;
  const T = {};
  /* 회반죽+목조 골조 벽 (창문은 유리 반사·창틀·덧문, 꽃 대신 때와 빗물 자국) */
  {
    const [c, g] = canvas(R); const [hc, hg] = canvas(R); const r = rng(1201);
    const grad = g.createLinearGradient(0, 0, 0, R); grad.addColorStop(0, '#e2d8c6'); grad.addColorStop(.75, '#d6cab4'); grad.addColorStop(1, '#bcae96');
    g.fillStyle = grad; g.fillRect(0, 0, R, R); hg.fillStyle = '#808080'; hg.fillRect(0, 0, R, R);
    blotches(g, R, R, r, 160, '120,104,82', .05, .16, 6 * k, 34 * k);       // 때·얼룩
    blotches(g, R, R, r, 50, '236,228,210', .05, .14, 8 * k, 30 * k);       // 덧칠한 회반죽
    for (let i = 0; i < 2600 * k; i++) { const v = 100 + r() * 56 | 0; hg.fillStyle = `rgba(${v},${v},${v},.25)`; hg.fillRect(r() * R, r() * R, 1.5 * k, 1.5 * k); } // 회반죽 요철
    for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(70,58,42,${.05 + r() * .09})`; const x = r() * R; g.fillRect(x, r() * R * .5, (1 + r() * 3) * k, (40 + r() * 140) * k); } // 빗물 자국
    // 돌 기단
    const by = R * .885; g.fillStyle = '#6f675c'; g.fillRect(0, by, R, R - by); hg.fillStyle = '#5a5a5a'; hg.fillRect(0, by, R, R - by);
    for (let x = 0; x < R; x += 28 * k) for (let row = 0; row < 2; row++) { const sx = x + (row ? 14 * k : 0), sy = by + row * (R - by) / 2;
      const v = 88 + r() * 40 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(sx + 1, sy + 1, 26 * k, (R - by) / 2 - 2);
      hg.fillStyle = `rgb(${150 + r() * 60 | 0},${150},${150})`; hg.fillRect(sx + 2, sy + 2, 24 * k, (R - by) / 2 - 4); }
    // 목재 골조 (짙은 참나무, 결)
    const beam = (x, y, w, h) => { g.fillStyle = '#5e4836'; g.fillRect(x, y, w, h); hg.fillStyle = '#b0b0b0'; hg.fillRect(x, y, w, h);
      for (let i = 0; i < (w > h ? w : h) / (3 * k); i++) { g.fillStyle = `rgba(${20 + r() * 30 | 0},${14 + r() * 20 | 0},10,.35)`;
        if (w > h) g.fillRect(x + r() * w, y + r() * h, (8 + r() * 30) * k, 1); else g.fillRect(x + r() * w, y + r() * h, 1, (8 + r() * 30) * k); } };
    [0, 251].forEach((x) => beam(x * k, 0, 5 * k, by));            // 모서리 기둥만
    [0, 112].forEach((y) => beam(0, y * k, R, 5 * k));             // 층 보
    // 창문 2×2 (회반죽 면이 넓게 보이게)
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      const x = (50 + col * 128) * k - 16 * k, y = (30 + row * 112) * k, w = 30 * k, h = 44 * k, lit = r() < .28;
      g.fillStyle = '#d8d0c0'; g.fillRect(x - 6 * k, y - 6 * k, w + 12 * k, h + 12 * k); g.fillStyle = '#4a3a2c'; g.fillRect(x - 3 * k, y - 3 * k, w + 6 * k, h + 6 * k); hg.fillStyle = '#303030'; hg.fillRect(x, y, w, h);
      const wg = g.createLinearGradient(x, y, x + w, y + h);
      if (lit) { wg.addColorStop(0, '#f6d59a'); wg.addColorStop(.6, '#c98d48'); wg.addColorStop(1, '#6e4524'); }
      else { wg.addColorStop(0, '#b8c8d0'); wg.addColorStop(.45, '#6d7f8c'); wg.addColorStop(1, '#34404a'); }
      g.fillStyle = wg; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x + 3 * k, y + h); g.lineTo(x + 16 * k, y); g.lineTo(x + 23 * k, y); g.lineTo(x + 10 * k, y + h); g.fill();
      g.strokeStyle = '#2a1e14'; g.lineWidth = 2.5 * k; g.strokeRect(x, y, w, h);
      g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
      g.fillStyle = ['#6a5240', '#56614f', '#5a6470'][(row + col) % 3]; g.fillRect(x - 12 * k, y, 8 * k, h); g.fillRect(x + w + 4 * k, y, 8 * k, h); // 덧문
      g.fillStyle = 'rgba(30,22,14,.5)'; for (let s = 0; s < 4; s++) { g.fillRect(x - 12 * k, y + (5 + s * 9) * k, 8 * k, 1.2 * k); g.fillRect(x + w + 4 * k, y + (5 + s * 9) * k, 8 * k, 1.2 * k); }
      g.fillStyle = '#5c5246'; g.fillRect(x - 6 * k, y + h + 3 * k, w + 12 * k, 4 * k);                // 돌 창턱
      g.fillStyle = 'rgba(50,40,30,.22)'; g.fillRect(x - 2 * k, y + h + 7 * k, w + 4 * k, 18 * k);     // 창턱 아래 때
    }
    T.wall = tex(THREE, c, 1, 2.2); T.wallN = tex(THREE, heightToNormal(hc, 1.6), 1, 2.2, false);
  }
  /* 기와/슬레이트 지붕 */
  {
    const [c, g] = canvas(R); const [hc, hg] = canvas(R); const r = rng(77);
    g.fillStyle = '#6a4434'; g.fillRect(0, 0, R, R); hg.fillStyle = '#404040'; hg.fillRect(0, 0, R, R);
    const tw = 18 * k, th = 14 * k;
    for (let y = 0; y < R + th; y += th) for (let x = -tw; x < R + tw; x += tw) {
      const off = (Math.round(y / th) % 2) * tw / 2, v = r();
      const cr = 96 + v * 50 | 0, cg = 58 + v * 30 | 0, cb = 44 + v * 22 | 0;
      const gr = g.createLinearGradient(0, y, 0, y + th); gr.addColorStop(0, `rgb(${cr * .7 | 0},${cg * .7 | 0},${cb * .7 | 0})`); gr.addColorStop(1, `rgb(${cr},${cg},${cb})`);
      g.fillStyle = gr; g.fillRect(x + off + 1, y, tw - 2, th - 1);
      const hgr = hg.createLinearGradient(0, y, 0, y + th); hgr.addColorStop(0, '#202020'); hgr.addColorStop(1, '#e0e0e0');
      hg.fillStyle = hgr; hg.fillRect(x + off + 1, y, tw - 2, th - 1);
    }
    blotches(g, R, R, r, 70, '60,70,40', .05, .2, 8 * k, 30 * k);   // 이끼
    blotches(g, R, R, r, 60, '30,24,20', .08, .22, 6 * k, 26 * k);  // 그을음
    T.roof = tex(THREE, c, 3, 2); T.roofN = tex(THREE, heightToNormal(hc, 2.5), 3, 2, false);
  }
  /* 거대 성벽 석재 (마름돌 블록, 이끼 줄, 빗물) */
  {
    const [c, g] = canvas(R); const [hc, hg] = canvas(R); const r = rng(4242);
    g.fillStyle = '#a49e92'; g.fillRect(0, 0, R, R); hg.fillStyle = '#202020'; hg.fillRect(0, 0, R, R);
    const bh = 32 * k;
    for (let y = 0; y < R; y += bh) { const off = (y / bh % 2) * 32 * k;
      for (let x = -64 * k; x < R; x += 64 * k) { const v = 158 + r() * 40 | 0;
        g.fillStyle = `rgb(${v},${v - 4},${v - 14})`; g.fillRect(x + off + 2, y + 2, 60 * k, bh - 4);
        blotches(g, R, R, () => r(), 0, '0,0,0', 0, 0, 1, 2);
        const hv = 170 + r() * 60 | 0; hg.fillStyle = `rgb(${hv},${hv},${hv})`; hg.fillRect(x + off + 3, y + 3, 60 * k - 2, bh - 6);
        for (let s = 0; s < 6; s++) { const sv = r() * 255 | 0; hg.fillStyle = `rgba(${sv},${sv},${sv},.3)`; hg.fillRect(x + off + r() * 60 * k, y + r() * bh, 4 * k, 3 * k); }
      } }
    blotches(g, R, R, r, 120, '70,62,50', .06, .2, 6 * k, 28 * k);
    blotches(g, R, R, r, 40, '62,78,48', .05, .18, 10 * k, 40 * k);   // 이끼
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,36,30,${.06 + r() * .12})`; g.fillRect(r() * R, r() * R * .4, (1 + r() * 4) * k, (40 + r() * 200) * k); }
    T.stone = tex(THREE, c, 2, 9); T.stoneN = tex(THREE, heightToNormal(hc, 3.2), 2, 9, false);
  }
  /* 자갈길 */
  {
    const [c, g] = canvas(R); const [hc, hg] = canvas(R); const r = rng(9);
    g.fillStyle = '#4e463c'; g.fillRect(0, 0, R, R); hg.fillStyle = '#101010'; hg.fillRect(0, 0, R, R);
    for (let i = 0; i < 520 * k; i++) { const x = r() * R, y = r() * R, s = (5 + r() * 7) * k, v = 100 + r() * 60 | 0;
      g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.beginPath(); g.ellipse(x, y, s, s * (.7 + r() * .3), r() * 3, 0, 7); g.fill();
      const hr = hg.createRadialGradient(x, y, 0, x, y, s); hr.addColorStop(0, '#f0f0f0'); hr.addColorStop(1, '#202020');
      hg.fillStyle = hr; hg.beginPath(); hg.ellipse(x, y, s, s * .85, 0, 0, 7); hg.fill(); }
    blotches(g, R, R, r, 50, '30,26,20', .08, .2, 10 * k, 40 * k);
    T.road = tex(THREE, c, 2, 60); T.roadN = tex(THREE, heightToNormal(hc, 2.4), 2, 60, false);
    T.plaza = tex(THREE, c, 7, 7); T.plazaN = tex(THREE, heightToNormal(hc, 2.4), 7, 7, false);
  }
  /* 풀밭 (색 얼룩 + 잎 결) */
  {
    const [c, g] = canvas(R); const r = rng(31);
    g.fillStyle = '#5d7044'; g.fillRect(0, 0, R, R);
    blotches(g, R, R, r, 90, '92,110,58', .15, .35, 14 * k, 60 * k);
    blotches(g, R, R, r, 60, '70,62,40', .1, .3, 10 * k, 50 * k);   // 맨흙
    for (let i = 0; i < 6000 * k; i++) { const v = r(); g.strokeStyle = `rgba(${60 + v * 70 | 0},${84 + v * 70 | 0},${36 + v * 30 | 0},.5)`;
      const x = r() * R, y = r() * R; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 3 * k, y - (2 + r() * 5) * k); g.stroke(); }
    T.grass = tex(THREE, c, 90, 90);
  }
  /* .112 나뭇잎 (잎 덩어리 + 그늘 + 결) — 각진 공 대신 잎 뭉치로 보이게 */
  {
    const S = 256 * k | 0, [c, g] = canvas(S); const [hc, hg] = canvas(S); const r = rng(53);
    g.fillStyle = '#8aa874'; g.fillRect(0, 0, S, S); hg.fillStyle = '#404040'; hg.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600 * k; i++) { const x = r() * S, y = r() * S, w = (2 + r() * 4) * k, v = r();
      g.fillStyle = `rgb(${120 + v * 100 | 0},${150 + v * 95 | 0},${90 + v * 60 | 0})`; g.beginPath(); g.ellipse(x, y, w, w * .55, r() * 3, 0, 7); g.fill();
      hg.fillStyle = `rgb(${120 + v * 120 | 0},${120 + v * 120 | 0},${120 + v * 120 | 0})`; hg.beginPath(); hg.ellipse(x, y, w, w * .55, 0, 0, 7); hg.fill(); }
    blotches(g, S, S, r, 30, '40,60,30', .2, .4, 12 * k, 40 * k);
    T.leaf = tex(THREE, c, 2, 2); T.leafN = tex(THREE, heightToNormal(hc, 2.8), 2, 2, false);
  }
  /* 산 바위 (줄무늬 지층 + 얼룩) */
  {
    const S = 256 * k | 0, [c, g] = canvas(S); const r = rng(61);
    g.fillStyle = '#76716c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) { const y = r() * S, v = 90 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 10},.25)`; g.fillRect(0, y, S, (1 + r() * 5) * k); }
    blotches(g, S, S, r, 60, '60,56,50', .12, .3, 8 * k, 40 * k); blotches(g, S, S, r, 40, '150,146,138', .08, .2, 8 * k, 30 * k);
    T.rock = tex(THREE, c, 6, 3);
  }
  return T;
}

/* ---------- 살 거인 피부 ---------- */
let _skin = null;
function skinTextures(THREE, isPad) {
  if (_skin) return _skin;
  const R = isPad ? 256 : 512, k = R / 256, r = rng(5150);
  const [c, g] = canvas(R); const [hc, hg] = canvas(R);
  g.fillStyle = '#ead4ca'; g.fillRect(0, 0, R, R); hg.fillStyle = '#808080'; hg.fillRect(0, 0, R, R);
  blotches(g, R, R, r, 120, '196,120,104', .06, .2, 10 * k, 50 * k);   // 붉은 기
  blotches(g, R, R, r, 80, '236,214,196', .08, .22, 10 * k, 46 * k);   // 밝은 살
  blotches(g, R, R, r, 50, '150,120,110', .05, .12, 14 * k, 60 * k);   // 그늘 얼룩
  for (let i = 0; i < 26; i++) { // 희미한 푸른 핏줄
    g.strokeStyle = `rgba(110,120,160,${.06 + r() * .1})`; g.lineWidth = (1 + r() * 1.6) * k;
    hg.strokeStyle = 'rgba(200,200,200,.5)'; hg.lineWidth = (1.2 + r()) * k;
    let x = r() * R, y = r() * R; g.beginPath(); hg.beginPath(); g.moveTo(x, y); hg.moveTo(x, y);
    for (let s = 0; s < 7; s++) { x += (r() - .5) * 40 * k; y += (r() - .2) * 30 * k; g.lineTo(x, y); hg.lineTo(x, y); }
    g.stroke(); hg.stroke();
  }
  for (let i = 0; i < 9000 * k; i++) { // 모공
    const x = r() * R, y = r() * R; g.fillStyle = `rgba(120,70,60,${.05 + r() * .09})`; g.fillRect(x, y, 1.1 * k, 1.1 * k);
    hg.fillStyle = 'rgba(40,40,40,.6)'; hg.fillRect(x, y, 1.1 * k, 1.1 * k); }
  for (let i = 0; i < 160; i++) { // 잔주름
    hg.strokeStyle = 'rgba(60,60,60,.35)'; hg.lineWidth = .8 * k; const x = r() * R, y = r() * R;
    hg.beginPath(); hg.moveTo(x, y); hg.quadraticCurveTo(x + 10 * k, y + 3 * k, x + 22 * k, y - k); hg.stroke(); }
  _skin = { map: tex(THREE, c, 2, 2), normal: tex(THREE, heightToNormal(hc, 1.6), 2, 2, false) };
  return _skin;
}

/* ---------- 살 거인 몸 (기존 buildTitan 인터페이스 그대로) ---------- */
const SKIN_TONES = [0xf2d2c6, 0xdcc0b6, 0xefc6b6, 0xd2ae9e];
const HAIR_TONES = [0x2a1f19, 0x3b2a1e, 0x14110f, 0x4a3a2c];
export function buildRealTitan(THREE, scene, scale = 1, kind = 0, opts = {}) {
  const isPad = !!opts.isPad, shadow = !isPad;
  const type = ['long', 'crawl', 'bighead', 'average'][kind % 4];
  const S = skinTextures(THREE, isPad);
  const skin = new THREE.MeshStandardMaterial({ map: S.map, normalMap: S.normal, color: SKIN_TONES[kind % 4], roughness: .55, metalness: 0, emissive: 0x1c0806 });
  skin.normalScale && skin.normalScale.set(.7, .7);
  const lipM = new THREE.MeshStandardMaterial({ color: 0xa8574e, roughness: .45 });
  const mouthM = new THREE.MeshStandardMaterial({ color: 0x2a0a0a, roughness: .8 });
  const toothM = new THREE.MeshStandardMaterial({ color: 0xeee4cf, roughness: .35 });
  const scleraM = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: .15 });
  const irisM = new THREE.MeshStandardMaterial({ color: [0x4d3a26, 0x3c4a52, 0x2f2a24, 0x5a4a2a][kind % 4], roughness: .2 });
  const pupilM = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const hairM = new THREE.MeshStandardMaterial({ color: HAIR_TONES[kind % 4], roughness: .85 });
  const s = scale, H = 17 * s;
  const SEG = isPad ? [20, 14] : [30, 22];
  const ell = (rx, ry, rz, m = skin) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, SEG[0], SEG[1]), m); o.scale.set(rx * s, ry * s, rz * s); o.castShadow = shadow; return o; };
  const taper = (rTop, rBot, len, m = skin) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rTop * s, rBot * s, len * s, SEG[0], 3), m); o.castShadow = shadow; return o; };
  const root = new THREE.Group();
  const thin = type === 'long' ? .78 : type === 'bighead' ? 1.12 : 1;
  const fat = type === 'bighead' ? 1.45 : type === 'long' ? .8 : 1;

  /* 골반·배 */
  const hips = ell(2.45 * thin, 1.85, 1.75 * fat); hips.position.y = H * .48; root.add(hips);
  const belly = ell(2.15 * fat, 2.1, 1.75 * fat); belly.position.set(0, H * .575, .35 * s * fat); root.add(belly);
  /* 몸통(가슴): 숨쉬기 대상 */
  const torso = new THREE.Group(); torso.position.y = H * .68; root.add(torso);
  const chest = ell(2.75 * thin, 2.85, 1.85 * Math.max(.9, fat * .85)); torso.add(chest);
  if (type !== 'bighead') for (const side of [-1, 1]) { const pec = ell(1.35 * thin, .95, .6); pec.position.set(side * 1.2 * s * thin, .55 * s, 1.35 * s); pec.rotation.z = side * .25; torso.add(pec); }
  if (type === 'average') for (let r2 = 0; r2 < 3; r2++) for (const side of [-1, 1]) { const ab = ell(.55, .42, .3); ab.position.set(side * .55 * s, -(1.45 + r2 * .78) * s, (1.55 - r2 * .05) * s); torso.add(ab); } // 복근
  if (type === 'long') for (let i = 0; i < 4; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry((2.1 - i * .06) * s, .05 * s, 6, 28, Math.PI * .8), skin);
    rib.position.set(0, (.3 - i * .48) * s, .05 * s); rib.rotation.set(Math.PI / 2 + .25, 0, Math.PI * .05); rib.scale.z = .72; torso.add(rib); } // 앙상한 갈비뼈
  for (const side of [-1, 1]) { const lat = ell(1.25 * thin, 2.2, 1.1); lat.position.set(side * 1.95 * s * thin, -.6 * s, -.35 * s); torso.add(lat);   // 광배근
    const clav = taper(.2, .2, 2.3); clav.rotation.z = Math.PI / 2 + side * .18; clav.position.set(side * 1.25 * s, 2.3 * s, 1.05 * s); torso.add(clav); // 쇄골
    const trap = ell(1.4, .85, 1.1); trap.position.set(side * 1.25 * s, 2.55 * s, -.35 * s); trap.rotation.z = side * -.45; torso.add(trap); } // 승모근
  const spine = ell(.4, 2.5, .32); spine.position.set(0, -.1 * s, -1.42 * s * Math.max(.9, fat * .85)); torso.add(spine);
  const neck = taper(.95, 1.25, 2.6); neck.position.set(0, H * .845, -.1 * s); root.add(neck);

  /* 머리 */
  const head = new THREE.Group(); head.position.y = H * .94; root.add(head);
  const skull = ell(1.62, 1.95, 1.8); skull.position.set(0, .25 * s, -.1 * s); head.add(skull);
  const face = ell(1.42, 1.55, 1.25); face.position.set(0, -.35 * s, .55 * s); head.add(face);
  const brow = ell(1.32, .32, .45); brow.position.set(0, .48 * s, 1.5 * s); head.add(brow);
  const eyes = [];
  for (const side of [-1, 1]) {
    const cheek = ell(.62, .48, .5); cheek.position.set(side * .95 * s, -.32 * s, 1.35 * s); head.add(cheek);
    const ear = ell(.22, .62, .42); ear.position.set(side * 1.58 * s, .02 * s, .1 * s); ear.rotation.y = side * .35; head.add(ear);
    // 눈: 흰자+홍채+동공, 위아래 눈꺼풀이 살짝 덮어 사람 눈처럼
    const eyeG = new THREE.Group(); eyeG.position.set(side * .58 * s, .12 * s, 1.5 * s); head.add(eyeG);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(.3 * s, 16, 12), scleraM); eyeG.add(sclera);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(.15 * s, 18), irisM); iris.position.z = .292 * s; eyeG.add(iris);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(.06 * s, 12), pupilM); pupil.position.z = .296 * s; eyeG.add(pupil);
    const lidT = new THREE.Mesh(new THREE.SphereGeometry(.33 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI * .42), skin); lidT.rotation.x = .25; eyeG.add(lidT);
    const lidB = new THREE.Mesh(new THREE.SphereGeometry(.325 * s, 16, 10, 0, Math.PI * 2, Math.PI * .7, Math.PI * .3), skin); eyeG.add(lidB);
    const socket = ell(.42, .28, .2); socket.position.set(side * .58 * s, .38 * s, 1.52 * s); head.add(socket); // 눈두덩
    eyeG.userData.iris = iris; eyeG.userData.lidT = lidT; eyeG.userData.lidB = lidB; eyes.push(eyeG);
  }
  const nose = ell(.28, .55, .38); nose.position.set(0, -.12 * s, 1.88 * s); nose.rotation.x = -.25; head.add(nose);
  const noseTip = ell(.3, .24, .26); noseTip.position.set(0, -.5 * s, 2.0 * s); head.add(noseTip);
  for (const side of [-1, 1]) { const nostril = ell(.15, .12, .16); nostril.position.set(side * .2 * s, -.56 * s, 1.92 * s); head.add(nostril); }
  /* 입: 귀까지 찢어질 듯한 웃음 — 윗니 줄은 머리에, 아랫니·턱은 jaw 그룹(잡기·숨쉬기 애니메이션이 jaw.position.y 사용) */
  const grin = type === 'crawl' ? 1.25 : type === 'bighead' ? 1.12 : 1;
  const mouthW = 1.05 * grin;
  const mouthIn = ell(mouthW, .26, .3, mouthM); mouthIn.position.set(0, -.92 * s, 1.55 * s); head.add(mouthIn);
  const lipU = new THREE.Mesh(new THREE.TorusGeometry(mouthW * s, .1 * s, 8, 30, Math.PI), lipM);
  lipU.rotation.set(Math.PI * .5 + .2, 0, Math.PI); lipU.scale.set(1, .55, 1); lipU.position.set(0, -.78 * s, 1.5 * s); head.add(lipU);
  const teethN = isPad ? 10 : 14;
  for (let i = 0; i < teethN; i++) { const a = (i / (teethN - 1) - .5) * Math.PI * .78;
    const tt = new THREE.Mesh(new THREE.BoxGeometry(.15 * s * grin, .24 * s, .1 * s), toothM);
    tt.position.set(Math.sin(a) * mouthW * .95 * s, -.86 * s + Math.abs(Math.sin(a)) * .12 * s, 1.5 * s + Math.cos(a) * .32 * s); tt.rotation.y = a; head.add(tt); }
  const jaw = new THREE.Group(); jaw.position.set(0, -1.25 * s, .2 * s); head.add(jaw);
  const chin = ell(1.1 * grin, .55, .95); chin.position.set(0, -.35 * s, .55 * s); jaw.add(chin);
  const lipL = new THREE.Mesh(new THREE.TorusGeometry(mouthW * s, .1 * s, 8, 30, Math.PI), lipM);
  lipL.rotation.set(Math.PI * .5 - .15, 0, 0); lipL.scale.set(1, .55, 1); lipL.position.set(0, .2 * s, 1.32 * s); jaw.add(lipL);
  for (let i = 0; i < teethN - 2; i++) { const a = (i / (teethN - 3) - .5) * Math.PI * .7;
    const tt = new THREE.Mesh(new THREE.BoxGeometry(.14 * s * grin, .2 * s, .1 * s), toothM);
    tt.position.set(Math.sin(a) * mouthW * .9 * s, .32 * s - Math.abs(Math.sin(a)) * .1 * s, 1.28 * s + Math.cos(a) * .3 * s); tt.rotation.y = a; jaw.add(tt); }
  /* 머리카락: 개체마다 단정/산발/대머리 */
  if (type === 'average' || type === 'crawl') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.72 * s, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), hairM);
    cap.scale.set(.98, 1.08, 1.06); cap.position.set(0, .4 * s, -.15 * s); cap.rotation.x = -.18; head.add(cap);
    const n = type === 'crawl' ? 16 : 9;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2;
      const lock = new THREE.Mesh(new THREE.ConeGeometry(.32 * s, (type === 'crawl' ? 3.2 : 1.4) * s, 6), hairM);
      lock.position.set(Math.cos(a) * 1.45 * s, (type === 'crawl' ? -.6 : .35) * s, Math.sin(a) * 1.45 * s - .2 * s);
      lock.rotation.set(Math.PI + Math.sin(a) * .25, 0, -Math.cos(a) * .25); if (Math.sin(a) > .6) lock.scale.y = .45; head.add(lock); }
  } else if (type === 'long') {
    for (let i = 0; i < 7; i++) { const a = Math.PI * (.15 + i / 6 * .7) + Math.PI;
      const strand = new THREE.Mesh(new THREE.ConeGeometry(.12 * s, 2.6 * s, 5), hairM);
      strand.position.set(Math.cos(a) * 1.5 * s, -.3 * s, Math.sin(a) * 1.5 * s); strand.rotation.x = Math.PI; head.add(strand); }
  }
  /* 목덜미 약점: 살빛 위로 붉게 달아오른 부위(게임 표적은 유지) */
  const nape = new THREE.Mesh(new THREE.SphereGeometry(1.05 * s, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0xb8352c, emissive: 0x5a0a06, emissiveIntensity: .8, roughness: .5, transparent: true, opacity: .9 }));
  nape.scale.set(1.0, .55, .32); nape.position.set(0, -.72 * s, -1.6 * s); head.add(nape);
  const napeRing = new THREE.Mesh(new THREE.TorusGeometry(1.35 * s, .05 * s, 6, 32), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: .55, depthWrite: false }));
  napeRing.position.copy(nape.position); napeRing.position.z -= .14 * s; head.add(napeRing);

  /* HP 바 */
  const hpBar = new THREE.Group(); hpBar.position.y = H + 3.4 * s; hpBar.visible = false; root.add(hpBar);
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(6.2 * s, .78 * s), new THREE.MeshBasicMaterial({ color: 0x140a08, transparent: true, opacity: .78, depthTest: false }));
  hpBg.renderOrder = 40; hpBar.add(hpBg);
  const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(5.8 * s, .48 * s), new THREE.MeshBasicMaterial({ color: 0x59d977, transparent: true, opacity: .96, depthTest: false }));
  hpFill.position.z = .03; hpFill.renderOrder = 41; hpBar.add(hpFill);

  /* 팔·다리 (관절 그룹 이름·순서 기존과 동일) */
  const limbs = { arms: [], legs: [], elbows: [], knees: [], cracks: {} };
  const woundM = new THREE.MeshStandardMaterial({ color: 0x6e0f0c, emissive: 0x2a0303, roughness: .35, transparent: true, opacity: .95 });
  const mkWound = (parent, y) => { // 부위 파괴: 살이 갈라진 깊은 상처(평소 숨김)
    const g = new THREE.Group(); g.position.y = y; g.visible = false;
    for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), woundM);
      w.scale.set(.12 * s, (.9 + i * .3) * s, .1 * s); w.position.set((i - 1) * .3 * s, -i * .35 * s, .72 * s); w.rotation.z = (i - 1) * .45; g.add(w); }
    parent.add(g); return g;
  };
  const armLen = type === 'long' ? 1.3 : type === 'crawl' ? 1.12 : 1;
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 2.95 * s * thin, H * .79, 0); root.add(arm);
    const delt = ell(1.15 * thin, 1.2, 1.1); delt.position.y = -.45 * s; arm.add(delt);
    const upper = taper(.78 * thin, .62 * thin, 5.4 * armLen); upper.position.y = -3.0 * s * armLen; arm.add(upper);
    const bicep = ell(.82 * thin, 1.65 * armLen, .85 * thin); bicep.position.set(0, -2.6 * s * armLen, .25 * s); arm.add(bicep);
    const elbow = new THREE.Group(); elbow.position.y = -5.9 * s * armLen; arm.add(elbow); limbs.elbows.push(elbow);
    const elbowJ = ell(.62 * thin, .6, .62 * thin); elbow.add(elbowJ);
    const fore = taper(.66 * thin, .42 * thin, 4.0 * armLen); fore.position.y = -2.05 * s * armLen; elbow.add(fore);
    const foreM = ell(.72 * thin, 1.45 * armLen, .7 * thin); foreM.position.y = -1.3 * s * armLen; elbow.add(foreM);
    /* 사람 손: 손바닥+네 손가락(두 마디)+엄지 */
    const hand = new THREE.Group(); hand.position.y = -4.25 * s * armLen; elbow.add(hand);
    const palm = ell(.62, .82, .3); palm.position.y = -.5 * s; hand.add(palm);
    for (let f = 0; f < 4; f++) {
      const fx = (-.42 + f * .28) * s, flen = [.9, 1.05, 1, .78][f];
      const f1 = new THREE.Group(); f1.position.set(fx, -1.2 * s, .05 * s); f1.rotation.x = .35; hand.add(f1);
      const p1 = taper(.12, .11, .62 * flen); p1.position.y = -.3 * s * flen; f1.add(p1);
      const f2 = new THREE.Group(); f2.position.y = -.62 * s * flen; f2.rotation.x = .55; f1.add(f2);
      const p2 = taper(.11, .085, .52 * flen); p2.position.y = -.26 * s * flen; f2.add(p2);
      const tip = ell(.09, .09, .09); tip.position.y = -.52 * s * flen; f2.add(tip);
    }
    const thumb = taper(.14, .1, .8); thumb.position.set(side * -.55 * s, -.55 * s, .32 * s); thumb.rotation.set(.6, 0, side * .9); hand.add(thumb);
    arm.rotation.z = side * .16; limbs.arms.push(arm);
    limbs.cracks[side < 0 ? 'armL' : 'armR'] = mkWound(elbow, -1.2 * s);

    const legLen = type === 'crawl' ? .82 : type === 'long' ? 1.08 : 1;
    const leg = new THREE.Group(); leg.position.set(side * 1.3 * s * Math.max(thin, fat * .8), H * .48, 0); root.add(leg);
    const thigh = taper(1.0 * thin * fat * .9 + .05, .7 * thin, 4.4 * legLen); thigh.position.y = -2.2 * s * legLen; leg.add(thigh);
    const quad = ell(1.0 * thin, 1.9 * legLen, 1.05 * thin); quad.position.set(0, -1.9 * s * legLen, .25 * s); leg.add(quad);
    const knee = new THREE.Group(); knee.position.y = -4.35 * s * legLen; leg.add(knee); limbs.knees.push(knee);
    const kneecap = ell(.55, .55, .5); kneecap.position.z = .32 * s; knee.add(kneecap);
    const shin = taper(.66 * thin, .4 * thin, 3.7 * legLen); shin.position.y = -1.75 * s * legLen; knee.add(shin);
    const calf = ell(.72 * thin, 1.35 * legLen, .8 * thin); calf.position.set(0, -1.15 * s * legLen, -.32 * s); knee.add(calf);
    const foot = ell(.6, .32, 1.25); foot.position.set(0, -3.55 * s * legLen, .55 * s); knee.add(foot);
    const heel = ell(.42, .36, .42); heel.position.set(0, -3.5 * s * legLen, -.25 * s); knee.add(heel);
    for (let f = 0; f < 5; f++) { const toe = ell(f === 0 ? .17 : .12, .1, .17); toe.position.set((side * -.32 + side * f * .15) * s, -3.65 * s * legLen, 1.72 * s - f * .07 * s); knee.add(toe); }
    limbs.legs.push(leg);
    limbs.cracks[side < 0 ? 'legL' : 'legR'] = mkWound(knee, -.6 * s);
  }
  /* 자세 변형 */
  if (type === 'crawl') { torso.rotation.x = .55; head.position.set(0, H * .86, 1.6 * s); neck.rotation.x = .6; neck.position.z = .8 * s; }
  if (type === 'bighead') { head.scale.setScalar(1.35); neck.scale.set(1.3, .8, 1.3); }
  if (type === 'long') { head.scale.setScalar(.9); }
  /* 부드러운 접지 그림자 (해칭 대신) */
  const blobM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .32, depthWrite: false, map: radialTex(THREE) });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(9.5 * s, 9.5 * s), blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = .07; root.add(blob);

  // .111 태블릿·폰 성능: 함께 움직이는 조각들을 재질별로 한 덩어리로 합쳐 그리기 횟수를 ~156 → ~40으로
  mergeRigid(THREE, root, [root, head, jaw, torso, neck, ...limbs.arms, ...(limbs.elbows || []), ...limbs.legs, ...limbs.knees],
    new Set([nape, napeRing, hpBar, hpFill, blob, ...Object.values(limbs.cracks), ...eyes]));
  root.traverse((o) => { if (o.isMesh && o.material === skin) { o.castShadow = shadow; o.receiveShadow = false; } });
  scene.add(root);
  return { root, head, nape, napeRing, limbs, scale: s, height: H, hpBar, hpFill, jaw, torso, variant: type, sun: null, sunRays: null, skin, real: true, blob, eyes, cuts: [] };
}

let _radial = null;
function radialTex(THREE) {
  if (_radial) return _radial;
  const [c, g] = canvas(64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _radial = new THREE.CanvasTexture(c); return _radial;
}

/* ---------- 연기·증기·핏안개 입자 (Points 1번 그리기) ---------- */
export function createSmoke(THREE, scene, max = 420) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max), alpha = new Float32Array(max);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const [c, g] = canvas(64); // 뭉게뭉게 연기 결
  const r = rng(3);
  for (let i = 0; i < 14; i++) { const x = 18 + r() * 28, y = 18 + r() * 28, rr = 10 + r() * 14;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const mask = g.createRadialGradient(32, 32, 14, 32, 32, 32); mask.addColorStop(0, 'rgba(0,0,0,0)'); mask.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = mask; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  const matl = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, scale: { value: 600 }, fogColor: { value: new THREE.Color(0xffffff) }, fogNear: { value: 400 }, fogFar: { value: 1600 } },
    vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; varying float vD; uniform float scale;
      void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); vD=-mv.z; gl_PointSize=clamp(aSize*scale/max(1.0,-mv.z),0.0,260.0); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vC; varying float vA; varying float vD;
      void main(){ vec4 t=texture2D(map,gl_PointCoord); float f=smoothstep(fogNear,fogFar,vD); vec3 c=mix(vC,fogColor,f*.8); float nearK=smoothstep(2.5,11.0,vD); gl_FragColor=vec4(c,t.a*vA*nearK); if(gl_FragColor.a<.01) discard; }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(geo, matl); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  const P = []; for (let i = 0; i < max; i++) P.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, a: 1, r: 1, g: 1, b: 1, r2: 1, g2: 1, b2: 1, drag: 1.2, rise: 0 });
  let cursor = 0;
  function emit(p, o = {}) {
    const q = P[cursor]; cursor = (cursor + 1) % max;
    q.x = p.x; q.y = p.y; q.z = p.z;
    const v = o.vel || { x: 0, y: 0, z: 0 }, spread = o.spread == null ? 1.5 : o.spread;
    q.vx = v.x + (Math.random() - .5) * spread; q.vy = v.y + (Math.random() - .5) * spread; q.vz = v.z + (Math.random() - .5) * spread;
    q.max = q.life = (o.life || 1.6) * (.75 + Math.random() * .5);
    q.s0 = (o.size || 2) * (.7 + Math.random() * .6); q.s1 = q.s0 * (o.grow || 2.6);
    q.a = o.alpha == null ? .55 : o.alpha; q.drag = o.drag == null ? 1.3 : o.drag; q.rise = o.rise == null ? 2.2 : o.rise;
    const c0 = new THREE.Color(o.color == null ? 0xf2f0ea : o.color), c1 = new THREE.Color(o.color2 == null ? (o.color == null ? 0xf2f0ea : o.color) : o.color2);
    q.r = c0.r; q.g = c0.g; q.b = c0.b; q.r2 = c1.r; q.g2 = c1.g; q.b2 = c1.b;
  }
  function burst(p, n, o = {}) { for (let i = 0; i < n; i++) emit(p, o); }
  function update(dt, camera, fog) {
    if (camera) matl.uniforms.scale.value = innerHeight / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
    if (fog) { matl.uniforms.fogColor.value.copy(fog.color); matl.uniforms.fogNear.value = fog.near; matl.uniforms.fogFar.value = fog.far; }
    for (let i = 0; i < max; i++) { const q = P[i];
      if (q.life <= 0) { alpha[i] = 0; size[i] = 0; continue; }
      q.life -= dt; const k = 1 - Math.max(0, q.life) / q.max;
      const d = Math.exp(-q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d + q.rise * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
      const ck = Math.min(1, k * 2.2);
      col[i * 3] = q.r + (q.r2 - q.r) * ck; col[i * 3 + 1] = q.g + (q.g2 - q.g) * ck; col[i * 3 + 2] = q.b + (q.b2 - q.b) * ck;
      size[i] = q.s0 + (q.s1 - q.s0) * Math.sqrt(k);
      alpha[i] = q.a * Math.min(1, k * 6) * (1 - k) * (1 - k * .3);
    }
    geo.attributes.position.needsUpdate = geo.attributes.aColor.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
  }
  function clear() { for (const q of P) q.life = 0; }
  return { emit, burst, update, clear, points: pts };
}

/* ---------- 쌍칼 궤적: 강철 빛 초승달 리본 두 줄 ---------- */
export function createBladeTrails(THREE, scene) {
  const live = [];
  const steel = (op) => new THREE.MeshBasicMaterial({ color: 0xe9f3ff, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  function arc(center, yaw, opts = {}) {
    const g = new THREE.Group(); g.position.copy(center); g.rotation.y = yaw; scene.add(g);
    const rad = opts.radius || 3.4, turns = opts.spin ? 1.85 : .62, tilt = opts.tilt || 0;
    for (let w = 0; w < 2; w++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rad * (.93 + w * .09), rad * (.975 + w * .09), 56, 1, 0, Math.PI * 2 * turns), steel(opts.spin ? .75 : .6));
      ring.rotation.x = -Math.PI / 2 + tilt + (w ? .22 : -.22); ring.rotation.z = (opts.side || 1) * w * .4; g.add(ring);
      const glow = new THREE.Mesh(new THREE.RingGeometry(rad * .84, rad * 1.06, 56, 1, 0, Math.PI * 2 * turns), new THREE.MeshBasicMaterial({ color: opts.color || 0x9fd8ff, transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.rotation.copy(ring.rotation); g.add(glow);
    }
    live.push({ g, t: 0, dur: opts.spin ? .42 : .26, spin: opts.spin ? (opts.side || 1) * 9 : (opts.side || 1) * 5 });
  }
  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) { const L = live[i]; L.t += dt; const k = L.t / L.dur;
      L.g.rotation.y += L.spin * dt; L.g.scale.setScalar(1 + k * .35);
      L.g.children.forEach((m) => { m.material.opacity *= Math.max(0, 1 - dt / Math.max(.01, L.dur - L.t + dt)); });
      if (k >= 1) { scene.remove(L.g); L.g.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); live.splice(i, 1); } }
  }
  return { arc, update };
}

/* ---------- 하늘 돔 (위는 깊고, 지평선은 안개색과 이어지는 그라데이션 + 태양 번짐) ---------- */
export function createSky(THREE, scene) {
  const matl = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x6f8fb4) }, horizon: { value: new THREE.Color(0xe6b48a) }, sunDir: { value: new THREE.Vector3(-.55, .25, -.8).normalize() }, sunCol: { value: new THREE.Color(0xffd9a0) } },
    vertexShader: `varying vec3 vW; void main(){ vW=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vW;
      void main(){ float h=clamp(vW.y,-.2,1.0); vec3 c=mix(horizon,top,pow(max(h,0.0),.55)); float s=max(dot(normalize(vW),sunDir),0.0);
      c+=sunCol*(pow(s,600.0)*2.5+pow(s,24.0)*.35+pow(s,4.0)*.12); c=mix(c,horizon*.92,smoothstep(.02,-.2,vW.y)); gl_FragColor=vec4(c,1.0); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 16), matl); dome.renderOrder = -10; scene.add(dome);
  return { dome, set(top, horizon, sun) { matl.uniforms.top.value.setHex(top); matl.uniforms.horizon.value.setHex(horizon); if (sun != null) matl.uniforms.sunCol.value.setHex(sun); }, sunDir: matl.uniforms.sunDir.value };
}

/* ================= .111 웅장한 도시·속도감·베인 자국·살점 ================= */
function gableGeo(THREE) {
  const P = [], U = [];
  const tri = (a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); U.push(...ua, ...ub, ...uc); };
  const A = [-.5, 0, .5], B = [.5, 0, .5], C = [.5, 1, 0], D = [-.5, 1, 0], E = [-.5, 0, -.5], F = [.5, 0, -.5];
  tri(A, B, C, [0, 0], [1, 0], [1, 1]); tri(A, C, D, [0, 0], [1, 1], [0, 1]);
  tri(F, E, D, [0, 0], [1, 0], [1, 1]); tri(F, D, C, [0, 0], [1, 1], [0, 1]);
  tri(E, A, D, [0, 0], [1, 0], [.5, .6]); tri(B, F, C, [0, 0], [1, 0], [.5, .6]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals(); return g;
}
/* 벽 바깥 바깥: 끝없이 이어지는 지붕의 바다 + 두 번째 거대 성벽 + 먼 첨탑. 벽 위로 날아오르면 도시가 얼마나 넓은지 보여요. */
export function createFarCity(THREE, scene, T, opts = {}) {
  const { inner = 395, outer = 545, isPad = false } = opts, r = rng(7717);
  const group = new THREE.Group(); group.name = 'far-city';
  const N = isPad ? 340 : 720;
  const wallTex = T.wall.clone(); wallTex.needsUpdate = true; wallTex.repeat.set(1, 1.4);
  const bodyM = new THREE.MeshStandardMaterial({ map: wallTex, roughness: .92 });
  const roofM = new THREE.MeshStandardMaterial({ map: T.roof, normalMap: T.roofN, roughness: .8, side: THREE.DoubleSide });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bodyM, N);
  const roof = new THREE.InstancedMesh(gableGeo(THREE), roofM, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const roofCols = [0x8e4a32, 0x7a3f2d, 0x6a5a52, 0xa25e3c, 0x5f4a3c], bodyCols = [0xe6dcc8, 0xd8cab2, 0xcfc2ae, 0xe8d6c0];
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, rad = inner + Math.pow(r(), .8) * (outer - inner - 22);
    const w = 10 + r() * 12, d = 9 + r() * 10, h = 12 + r() * 26 + (rad < inner + 40 ? 8 : 0);
    const rot = -a + (r() < .5 ? 0 : Math.PI / 2) + (r() - .5) * .2;
    e.set(0, rot, 0); q.setFromEuler(e);
    p.set(Math.cos(a) * rad, h / 2, Math.sin(a) * rad); sc.set(w, h, d); m.compose(p, q, sc); body.setMatrixAt(i, m);
    body.setColorAt(i, new THREE.Color(bodyCols[i % 4]));
    const ridgeX = w >= d, span = (ridgeX ? d : w) * 1.12, len = (ridgeX ? w : d) * 1.08;
    e.set(0, rot + (ridgeX ? 0 : Math.PI / 2), 0); q.setFromEuler(e);
    p.set(Math.cos(a) * rad, h - .1, Math.sin(a) * rad); sc.set(len, span * .38, span); m.compose(p, q, sc); roof.setMatrixAt(i, m);
    roof.setColorAt(i, new THREE.Color(roofCols[i % 5]));
  }
  group.add(body, roof);
  // 두 번째 거대 성벽(안쪽 벽보다 더 높고 길어요)
  const SEG = 110, R2 = outer, wallH = 168;
  const stoneM = new THREE.MeshStandardMaterial({ map: T.stone, normalMap: T.stoneN, roughness: .95, color: 0xb8b0a4 });
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, wallH, 10), stoneM, SEG);
  const crenel = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 4, 11.5), new THREE.MeshStandardMaterial({ color: 0x8a8274, roughness: .95 }), SEG);
  const segLen = 2 * Math.PI * R2 / SEG + 1.2;
  for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2;
    e.set(0, -a + Math.PI / 2, 0); q.setFromEuler(e);
    p.set(Math.cos(a) * R2, wallH / 2, Math.sin(a) * R2); sc.set(segLen, 1, 1); m.compose(p, q, sc); wall.setMatrixAt(i, m);
    p.y = wallH + 2; m.compose(p, q, sc); crenel.setMatrixAt(i, m); }
  group.add(wall, crenel);
  const TW = 20, tower = new THREE.InstancedMesh(new THREE.CylinderGeometry(11, 13, wallH + 26, 12), stoneM, TW);
  const tRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(14.5, 22, 12), new THREE.MeshStandardMaterial({ color: 0x6a3a2c, roughness: .85 }), TW);
  sc.set(1, 1, 1); e.set(0, 0, 0); q.setFromEuler(e);
  for (let i = 0; i < TW; i++) { const a = (i + .5) / TW * Math.PI * 2;
    p.set(Math.cos(a) * R2, (wallH + 26) / 2, Math.sin(a) * R2); m.compose(p, q, sc); tower.setMatrixAt(i, m);
    p.y = wallH + 26 + 11; m.compose(p, q, sc); tRoof.setMatrixAt(i, m); }
  group.add(tower, tRoof);
  // 먼 첨탑·종탑: 하늘선에 우뚝(규모감)
  const SP = 9, spire = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: wallTex, roughness: .92, color: 0xd8ccb8 }), SP), spireTop = new THREE.InstancedMesh(new THREE.ConeGeometry(.75, 1, 4), new THREE.MeshStandardMaterial({ color: 0x4a5a5e, roughness: .6, metalness: .3 }), SP);
  for (let i = 0; i < SP; i++) { const a = r() * Math.PI * 2, rad = inner + 40 + r() * (outer - inner - 80), h = 70 + r() * 45, w = 11 + r() * 5;
    e.set(0, -a + Math.PI / 4, 0); q.setFromEuler(e);
    p.set(Math.cos(a) * rad, h / 2, Math.sin(a) * rad); sc.set(w, h, w); m.compose(p, q, sc); spire.setMatrixAt(i, m);
    e.set(0, -a, 0); q.setFromEuler(e); p.y = h + w * 1.6; sc.set(w * 1.05, w * 3.2, w * 1.05); m.compose(p, q, sc); spireTop.setMatrixAt(i, m); }
  group.add(spire, spireTop);
  // 땅(벽 바깥 들판까지 덮게)
  const ground = new THREE.Mesh(new THREE.RingGeometry(inner - 30, outer + 400, 96, 1), new THREE.MeshStandardMaterial({ map: T.grass, color: 0xb8b8a0, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.25; group.add(ground);
  group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = !isPad && o === ground; } });
  scene.add(group);
  return { group, roof, body, setRoofs(cols) { for (let i = 0; i < N; i++) roof.setColorAt(i, new THREE.Color(cols[i % cols.length])); roof.instanceColor.needsUpdate = true; } };
}

/* 빠르게 날 때 카메라 주변을 스치는 바람 줄기(3D). 속도에 비례해 길어지고 진해져요. */
export function createSpeedStreaks(THREE, camera, n = 90) {
  const pos = new Float32Array(n * 6), seeds = [];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; lines.renderOrder = 999; camera.add(lines);
  for (let i = 0; i < n; i++) seeds.push({ a: Math.random() * Math.PI * 2, r: 1.6 + Math.random() * 4.5, z: -Math.random() * 40 });
  let k = 0;
  function update(dt, speed) {
    const target = Math.max(0, Math.min(1, (speed - 24) / 40)); k += (target - k) * Math.min(1, dt * 6);
    mat.opacity = k * .38; lines.visible = k > .02; if (!lines.visible) return;
    const len = 1.5 + k * 9, v = speed * 1.4;
    for (let i = 0; i < n; i++) { const s = seeds[i]; s.z += v * dt; if (s.z > 2) { s.z = -40 - Math.random() * 10; s.a = Math.random() * Math.PI * 2; s.r = 1.6 + Math.random() * 4.5; }
      const x = Math.cos(s.a) * s.r * (1 + -s.z * .05), y = Math.sin(s.a) * s.r * .7 * (1 + -s.z * .05);
      pos.set([x, y, s.z, x, y, s.z - len], i * 6); }
    geo.attributes.position.needsUpdate = true;
  }
  return { update, lines };
}

/* 베인 자국: 거인 살에 남는 깊은 칼자국(검붉은 홈 + 하얗게 김 나는 가장자리). 거인 몸에 붙어 같이 움직여요. */
export function createCutMarks(THREE) {
  const [c, g] = canvas(128, 32);
  const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, 'rgba(255,220,210,0)'); gr.addColorStop(.3, 'rgba(200,60,50,.9)');
  gr.addColorStop(.5, 'rgba(70,6,4,1)'); gr.addColorStop(.7, 'rgba(200,60,50,.9)'); gr.addColorStop(1, 'rgba(255,220,210,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 16); g.quadraticCurveTo(64, -2, 128, 16); g.quadraticCurveTo(64, 34, 0, 16); g.fill();
  const map = new THREE.CanvasTexture(c);
  const geo = new THREE.PlaneGeometry(1, .26);
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .4, emissive: 0x3a0402, emissiveIntensity: .6, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide });
  const _c = new THREE.Vector3(), _n = new THREE.Vector3(), _l = new THREE.Vector3();
  function add(titanMesh, point, len = 3, angle = 0) {
    if (!titanMesh || !titanMesh.root) return null;
    const cut = new THREE.Mesh(geo, mat); cut.scale.set(len, len, 1); cut.renderOrder = 5;
    titanMesh.root.updateMatrixWorld(true);
    titanMesh.root.getWorldPosition(_c); _c.y = point.y;
    _n.copy(point).sub(_c); if (_n.lengthSq() < .01) _n.set(0, 0, 1); _n.normalize();
    const at = point.clone().addScaledVector(_n, .25 * titanMesh.scale);
    titanMesh.root.add(cut); _l.copy(at); titanMesh.root.worldToLocal(_l); cut.position.copy(_l);
    const look = at.clone().add(_n); titanMesh.root.worldToLocal(look); cut.lookAt(look); cut.rotateZ(angle);
    // root 크기 보정(root가 축소돼도 자국은 그대로)
    const ws = new THREE.Vector3(); titanMesh.root.getWorldScale(ws); cut.scale.divideScalar(Math.max(.01, ws.x));
    titanMesh.cuts.push(cut); if (titanMesh.cuts.length > 10) { const old = titanMesh.cuts.shift(); old.parent && old.parent.remove(old); }
    return cut;
  }
  return { add };
}

/* 살점: 베는 순간 작은 조각이 튀었다가 떨어지며 김으로 증발(인스턴스 1번 그리기). */
export function createGibs(THREE, scene, max = 160) {
  const geo = new THREE.IcosahedronGeometry(.5, 1); geo.scale(1, .62, .85);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .45, emissive: 0x2a0402 });
  const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.frustumCulled = false; scene.add(mesh);
  const P = []; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < max; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, new THREE.Color(0xc44a3c)); }
  let head = 0;
  function burst(p, dir, n = 8, size = 1, onLand) {
    for (let i = 0; i < n; i++) { const g = P[head] || (P[head] = {});
      g.p = p.clone(); g.v = dir.clone().multiplyScalar(8 + Math.random() * 10).add(new THREE.Vector3((Math.random() - .5) * 10, 4 + Math.random() * 9, (Math.random() - .5) * 10));
      g.r = new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.rv = new THREE.Vector3((Math.random() - .5) * 18, (Math.random() - .5) * 18, (Math.random() - .5) * 18);
      g.s = size * (.35 + Math.random() * .75); g.life = 0; g.max = 1.6 + Math.random() * .8; g.on = true; g.land = onLand; g.landed = false;
      mesh.setColorAt(head, new THREE.Color().setHSL(.985 + Math.random() * .015, .5, .24 + Math.random() * .14));
      head = (head + 1) % max; }
    mesh.instanceColor.needsUpdate = true;
  }
  function update(dt) {
    let any = false;
    for (let i = 0; i < P.length; i++) { const g = P[i]; if (!g || !g.on) continue; any = true;
      g.life += dt; if (g.life > g.max) { g.on = false; mesh.setMatrixAt(i, zero); continue; }
      g.v.y -= 30 * dt; g.p.addScaledVector(g.v, dt); g.r.addScaledVector(g.rv, dt);
      if (g.p.y < .2) { g.p.y = .2; g.v.multiplyScalar(.3); g.v.y = Math.abs(g.v.y) * .2; g.rv.multiplyScalar(.5); if (!g.landed) { g.landed = true; g.land && g.land(g.p); } }
      const fade = g.life > g.max - .5 ? (g.max - g.life) / .5 : 1;
      e.set(g.r.x, g.r.y, g.r.z); q.setFromEuler(e); sc.setScalar(g.s * fade); m.compose(g.p, q, sc); mesh.setMatrixAt(i, m); }
    if (any) mesh.instanceMatrix.needsUpdate = true;
  }
  return { burst, update, mesh };
}

/* 피벗(움직이는 관절) 아래의 고정된 조각들을 재질별로 한 지오메트리로 굽기 */
function mergeRigid(THREE, root, pivots, keep) {
  const pivotSet = new Set(pivots.filter(Boolean));
  const keepAll = new Set();
  keep.forEach((o) => o && o.traverse((c) => keepAll.add(c)));
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const P of pivotSet) {
    const buckets = new Map();
    const walk = (o) => { for (const c of o.children) {
      if (keepAll.has(c) || pivotSet.has(c)) continue;
      if (c.isMesh && !c.isInstancedMesh && c.geometry && c.geometry.attributes.position && c.material && !Array.isArray(c.material)) {
        const b = buckets.get(c.material) || []; b.push(c); buckets.set(c.material, b); }
      if (c.children.length) walk(c); } };
    walk(P);
    inv.copy(P.matrixWorld).invert();
    for (const [matl, list] of buckets) {
      if (list.length < 2) continue;
      let count = 0; const parts = [];
      for (const m of list) { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        rel.multiplyMatrices(inv, m.matrixWorld); g.applyMatrix4(rel);
        if (!g.attributes.normal) g.computeVertexNormals(); parts.push(g); count += g.attributes.position.count; }
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2); let o3 = 0, o2 = 0;
      for (const g of parts) { pos.set(g.attributes.position.array, o3); nor.set(g.attributes.normal.array, o3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, o2); o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2; g.dispose(); }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      mg.computeBoundingSphere();
      const merged = new THREE.Mesh(mg, matl); merged.castShadow = list[0].castShadow; P.add(merged);
      for (const m of list) m.parent && m.parent.remove(m);
    }
  }
}

/* .112 나무 수관: 잎 뭉치 7~9개를 합친 한 덩어리(부드러운 음영) — 인스턴스 그대로 그리기 1번 */
export function canopyGeo(THREE) {
  const r = rng(97), parts = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.IcosahedronGeometry(1, 2), pa = g.attributes.position;
    const rad = i === 0 ? 2.6 : 1.4 + r() * 1.2, a = r() * 6.28, d = i === 0 ? 0 : 1.6 + r() * 1.3;
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = (i === 0 ? .4 : r() * 2.4 - .6);
    const cache = {};
    for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), y = pa.getY(k), z = pa.getZ(k), key = x.toFixed(3) + y.toFixed(3) + z.toFixed(3);
      const f = cache[key] || (cache[key] = .82 + r() * .3); pa.setXYZ(k, cx + x * rad * f, cy + y * rad * f * .85, cz + z * rad * f); }
    parts.push(g.toNonIndexed());
  }
  let n = 0; parts.forEach((g) => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of parts) { const p = g.attributes.position; pos.set(p.array, o * 3);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); uv[(o + k) * 2] = Math.atan2(z, x) / 6.28 * 3; uv[(o + k) * 2 + 1] = y / 4; } o += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeVertexNormals();
  // 법선을 수관 중심에서 바깥쪽으로 섞어 덩어리 이음매가 각져 보이지 않게
  const nr = out.attributes.normal; for (let k = 0; k < nr.count; k++) { const x = pos[k * 3], y = pos[k * 3 + 1] - .6, z = pos[k * 3 + 2], l = Math.hypot(x, y, z) || 1;
    const nx = nr.getX(k) * .45 + x / l * .55, ny = nr.getY(k) * .45 + y / l * .55, nz = nr.getZ(k) * .45 + z / l * .55, m = Math.hypot(nx, ny, nz) || 1; nr.setXYZ(k, nx / m, ny / m, nz / m); }
  out.scale(1.15, 1.15, 1.15);
  return out;
}

/* .112 산: 매끈한 음영 + 바위 결 + 꼭대기 눈 (정점 색) */
export function mountainGeo(THREE) {
  const g = new THREE.ConeGeometry(1, 1, 64, 28), pa = g.attributes.position, col = new Float32Array(pa.count * 3);
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(z, x), hk = y + .5;
    const n = 1 + Math.sin(a * 5 + y * 7) * .12 + Math.sin(a * 11 - y * 13) * .07 + Math.sin(a * 23 + y * 29) * .035 + Math.sin(a * 47 + y * 41) * .018;
    const sag = hk > .8 ? .5 + (1 - hk) * 2.5 : 1, ridge = 1 + Math.abs(Math.sin(a * 4)) * .08 * (1 - hk);
    pa.setXYZ(i, x * n * sag * ridge, y * (1 + Math.sin(a * 3) * .06) + Math.sin(a * 9) * .02 * (1 - hk), z * n * sag * ridge);
    const snow = Math.min(1, Math.max(0, (hk - .66 + Math.sin(a * 13) * .05) / .12)), grass = Math.min(1, Math.max(0, (.16 - hk) / .16));
    const rr = .62 * (1 - snow) + .95 * snow, gg = .6 * (1 - snow) + .96 * snow, bb = .58 * (1 - snow) + 1 * snow;
    col[i * 3] = rr * (1 - grass) + .42 * grass; col[i * 3 + 1] = gg * (1 - grass) + .5 * grass; col[i * 3 + 2] = bb * (1 - grass) + .34 * grass; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

/* .112 큰 새: 종이 같은 판 날개 대신 깃털 끝이 갈라진 날개 실루엣 + 매끈한 몸 */
export function birdParts(THREE) {
  const wing = new THREE.Shape(); wing.moveTo(0, .35); wing.bezierCurveTo(2.2, .9, 4.8, .8, 6.6, .25);
  const tips = [[7.4, -.2], [6.6, -.35], [7.0, -.75], [6.0, -.7], [6.2, -1.15], [5.2, -.95]];
  for (const [x, y] of tips) wing.lineTo(x, y);
  wing.bezierCurveTo(3.6, -1.3, 1.6, -1.05, 0, -.75); wing.lineTo(0, .35);
  const wg = new THREE.ShapeGeometry(wing, 10); wg.rotateX(Math.PI / 2);
  const tail = new THREE.Shape(); tail.moveTo(-.4, 0); tail.lineTo(-1.1, -2.6); tail.lineTo(-.4, -2.3); tail.lineTo(0, -2.7); tail.lineTo(.4, -2.3); tail.lineTo(1.1, -2.6); tail.lineTo(.4, 0); tail.lineTo(-.4, 0);
  const tg = new THREE.ShapeGeometry(tail); tg.rotateX(Math.PI / 2);
  const body = new THREE.SphereGeometry(1, 20, 14); body.scale(.62, .55, 2.0);
  const head = new THREE.SphereGeometry(.5, 16, 12);
  const beak = new THREE.ConeGeometry(.2, 1.0, 12); beak.rotateX(Math.PI / 2);
  return { wg, tg, body, head, beak };
}
