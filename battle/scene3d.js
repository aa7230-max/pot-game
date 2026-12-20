/* 🏛️ 공유 3D 장면 모듈 — 릴스 DhIEtFXiOxS "클로드 3D 세계 5종 파이프라인" 원리 흡수
   ────────────────────────────────────────────────────────────────────────
   원본 도구(MapAnything·Blender MCP·TRELLIS.2·UniRig·Poly Haven)를 런타임에
   넣지 않아요. 이 컴퓨터엔 GPU·블렌더가 없고, 팟게임 규칙(무거운 에셋 금지·
   패드에서도 가볍게)에도 안 맞아요. 대신 각 도구의 역할을 가벼운 절차 생성으로
   바꿔 흡수했어요. 파일 에셋 0, 전부 인스턴싱이라 드로우콜은 8번 안쪽이에요.
   ① MapAnything(사진→3D 장면) → 깊이 층 배경: 먼 능선 두 겹 실루엣 링
   ② Blender MCP(장면 조립)   → 선언형 장면 스펙(SCENE3D_SPEC) 하나로 조립
   ③ TRELLIS.2(사진→3D 소품)  → 실루엣 파라미터로 만드는 유적 기둥·아치·수정
      (Hunyuan3D는 라이선스가 한국을 제외해 쓰지 않음 — 릴스 안내와 동일)
   ④ UniRig(뼈대·자세)        → 깃발 천을 관절 체인(4마디)으로 물결치게
   ⑤ Poly Haven(CC0 질감·조명) → 캔버스로 그린 돌·이끼 질감 + 색 번짐 변형
   팟게임 아레나(arena.js)와 손 시뮬레이션(smash/)이 같은 모듈을 써요. */

export const SCENE3D_SPEC = {
  // 도구별 라이선스 확인 결과 (2026-12-20 웹 확인, 코드·에셋 복제 없음)
  pipeline: [
    { tool: 'MapAnything', role: '사진·영상→3D 장면', license: 'Apache-2.0 코드 / 기본 가중치 CC BY-NC, Apache 가중치 별도', use: '깊이 층 배경 원리만' },
    { tool: 'Blender MCP', role: '블렌더 직접 조작', license: 'GPL-3.0 (커뮤니티 도구)', use: '선언형 장면 스펙 원리만' },
    { tool: 'TRELLIS.2', role: '사진 한 장→3D 모델', license: 'MIT (일부 하위 모듈 별도 조건)', use: '절차 소품 원리만' },
    { tool: 'Hunyuan3D', role: '사진→3D 모델', license: '한국 제외 라이선스', use: '사용 안 함' },
    { tool: 'UniRig', role: '자동 뼈대·스키닝', license: '개별 조건 확인 필요', use: '관절 체인 원리만' },
    { tool: 'Poly Haven', role: '질감·재질·조명 창고', license: 'CC0', use: '절차 질감 원리만, 다운로드 없음' },
  ],
  counts: { pillars: 16, arches: 4, crystals: 18, flags: 8, flagSegments: 4, ridges: 36, dust: 72 },
  drawCalls: 9,
};

function stoneTexture(THREE) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#a9a294'; g.fillRect(0, 0, 256, 256);
  let s = 20261220; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) {           // 돌 블록 줄눈
    const px = x * 128 + (y % 2) * 64 - 64, py = y * 64;
    g.fillStyle = `rgba(${140 + rnd() * 50 | 0},${132 + rnd() * 42 | 0},${112 + rnd() * 36 | 0},.55)`;
    g.fillRect(px + 3, py + 3, 122, 58);
  }
  g.strokeStyle = 'rgba(70,64,54,.5)'; g.lineWidth = 3;
  for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, y * 64); g.lineTo(256, y * 64); g.stroke(); }
  for (let i = 0; i < 900; i++) {                                     // 알갱이·이끼
    g.fillStyle = rnd() < 0.16 ? 'rgba(96,128,72,.35)' : `rgba(60,54,44,${0.05 + rnd() * 0.12})`;
    g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  g.strokeStyle = 'rgba(52,48,40,.55)'; g.lineWidth = 1.6;            // 균열
  for (let i = 0; i < 7; i++) {
    let x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 46; y += rnd() * 34; g.lineTo(x, y); }
    g.stroke();
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
  if (THREE.sRGBEncoding) tx.encoding = THREE.sRGBEncoding;
  return tx;
}

/* opts: { lite, ring(기둥 링 반경), crystalR, flagR, groundY } */
export function buildScene3D(THREE, opts = {}) {
  const lite = !!opts.lite;
  const ring = opts.ring ?? 88, crystalR = opts.crystalR ?? 56, flagR = opts.flagR ?? 46;
  const group = new THREE.Group();
  const disposables = [];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let s = 987654321; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rr = (a, b) => a + rnd() * (b - a);

  const stoneTex = stoneTexture(THREE); disposables.push(stoneTex);
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTex, color: 0xf3ead8 });
  disposables.push(stoneMat);

  /* ③ 유적 기둥 + 아치 (TRELLIS식 소품: 실루엣 파라미터 → 절차 지오메트리) */
  const pillarN = lite ? 10 : SCENE3D_SPEC.counts.pillars;
  const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.05, 1.35, 1, 9), stoneMat, pillarN);
  const capitals = new THREE.InstancedMesh(new THREE.BoxGeometry(3.1, 0.9, 3.1), stoneMat, pillarN);
  const pillarPos = [];
  for (let i = 0; i < pillarN; i++) {
    const a = (i / pillarN) * Math.PI * 2 + 0.19;
    const x = Math.cos(a) * ring, z = Math.sin(a) * ring;
    const broken = i % 3 === 2;                       // 셋 중 하나는 부러진 기둥
    const h = broken ? rr(4.5, 7) : rr(11, 15);
    pillarPos.push({ x, z, h, a });
    dummy.position.set(x, h / 2, z); dummy.rotation.set(broken ? rr(-0.05, 0.05) : 0, a, broken ? rr(-0.06, 0.06) : 0);
    dummy.scale.set(1, h, 1); dummy.updateMatrix(); pillars.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, broken ? -2 : h + 0.45, z); dummy.rotation.set(0, a, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); capitals.setMatrixAt(i, dummy.matrix);
  }
  group.add(pillars, capitals); disposables.push(pillars.geometry, capitals.geometry);

  const archN = lite ? 2 : SCENE3D_SPEC.counts.arches;   // 온전한 기둥 쌍 위에 얹는 상인방
  const lintels = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.15, 2.6), stoneMat, archN);
  let li = 0;
  for (let i = 0; i + 1 < pillarN && li < archN; i += 4) {
    const p = pillarPos[i], q = pillarPos[i + 1];
    if (p.h < 10 || q.h < 10) continue;
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    dummy.position.set(mx, Math.max(p.h, q.h) + 1.4, mz);
    dummy.rotation.set(0, -Math.atan2(q.z - p.z, q.x - p.x), 0);
    dummy.scale.set(Math.hypot(q.x - p.x, q.z - p.z) + 2.4, 1, 1);
    dummy.updateMatrix(); lintels.setMatrixAt(li++, dummy.matrix);
  }
  lintels.count = li; group.add(lintels); disposables.push(lintels.geometry);

  /* ③ 떠 있는 수정 조각 — 천천히 떠오르내리고 돌아요 */
  const crystalN = lite ? 10 : SCENE3D_SPEC.counts.crystals;
  const crystalMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
  const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), crystalMat, crystalN);
  const crystalBase = [];
  const crystalCols = [0x7fd8ff, 0xb79cff, 0xffc46b, 0x8ff2c8];
  for (let i = 0; i < crystalN; i++) {
    const a = (i / crystalN) * Math.PI * 2 + rr(-0.14, 0.14), r = crystalR * rr(0.82, 1.22);
    crystalBase.push({ r, a, y: rr(13, 30), s: rr(0.9, 2.1), ph: rr(0, 6.28) }); // ☀️ 물리 릴스(Dg-abK-l7Tx 태양계 형성) 흡수: 중력 궤도
    crystals.setColorAt(i, col.setHex(crystalCols[i % crystalCols.length]));
  }
  group.add(crystals); disposables.push(crystals.geometry, crystalMat);

  /* ☀️ 원시행성 원반 먼지 — 중심 중력에 끌려 궤도를 돌며 모이는 물리 연출
     (릴스 Dg-abK-l7Tx '태양계가 어떻게 만들어졌나' 원리만: 가까운 것일수록
      빠르게 도는 케플러식 각속도 ω∝1/√r, 가끔 먼지가 수정 쪽으로 빨려 모임) */
  const dustN = lite ? 36 : SCENE3D_SPEC.counts.dust;
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.75 });
  const dust = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.32), dustMat, dustN);
  const dustBase = [];
  for (let i = 0; i < dustN; i++) {
    const r = crystalR * rr(0.45, 1.35);
    dustBase.push({ r, a: rr(0, Math.PI * 2), y: rr(9, 26), s: rr(0.5, 1.6), ph: rr(0, 6.28) });
  }
  group.add(dust); disposables.push(dust.geometry, dustMat);

  /* ④ 깃발 관절 체인 (UniRig 원리: 뼈대 마디마다 각도가 이어져 물결) */
  const flagN = lite ? 6 : SCENE3D_SPEC.counts.flags, segN = SCENE3D_SPEC.counts.flagSegments;
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 9, 6),
    new THREE.MeshLambertMaterial({ color: 0x5a4632 }), flagN);
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const flagSegs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.35, 1.5), flagMat, flagN * segN);
  const flagBase = [];
  for (let i = 0; i < flagN; i++) {
    const a = (i / flagN) * Math.PI * 2 + 0.39;
    const x = Math.cos(a) * flagR, z = Math.sin(a) * flagR;
    flagBase.push({ x, z, a, ph: rr(0, 6.28) });
    dummy.position.set(x, 4.5, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < segN; k++) flagSegs.setColorAt(i * segN + k, col.setHex(i % 2 ? 0xd94f4f : 0x3f7fd9));
  }
  group.add(poles, flagSegs); disposables.push(poles.geometry, poles.material, flagSegs.geometry, flagMat);

  /* ① 깊이 층 배경 능선 두 겹 (MapAnything 원리: 층마다 다른 거리·명도) */
  const ridgeN = lite ? 22 : SCENE3D_SPEC.counts.ridges;
  const ridges = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), ridgeN);
  for (let i = 0; i < ridgeN; i++) {
    const far = i % 2 === 0;
    const a = (i / ridgeN) * Math.PI * 2 + rr(-0.05, 0.05), r = ring * (far ? 2.35 : 1.8);
    const h = far ? rr(42, 74) : rr(24, 44), w = rr(24, 42);
    dummy.position.set(Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r);
    dummy.rotation.set(0, rr(0, 3), 0); dummy.scale.set(w, h, w * 0.85);
    dummy.updateMatrix(); ridges.setMatrixAt(i, dummy.matrix);
    ridges.setColorAt(i, col.setHex(far ? 0x9db8cc : 0x7d9a86));
  }
  group.add(ridges); disposables.push(ridges.geometry, ridges.material);

  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < crystalN; i++) {
      const b = crystalBase[i];
      const ang = b.a + t * 2.6 / Math.sqrt(b.r);   // 케플러: 가까울수록 빠르게 공전
      dummy.position.set(Math.cos(ang) * b.r, b.y + Math.sin(t * 0.7 + b.ph) * 1.1, Math.sin(ang) * b.r);
      dummy.rotation.set(0.25, t * 0.45 + b.ph, 0.12);
      dummy.scale.set(b.s * 0.62, b.s * 1.5, b.s * 0.62);
      dummy.updateMatrix(); crystals.setMatrixAt(i, dummy.matrix);
    }
    crystals.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < dustN; i++) {
      const b = dustBase[i];
      const ang = b.a + t * 3.4 / Math.sqrt(b.r);
      const pull = 1 - 0.06 * (0.5 + 0.5 * Math.sin(t * 0.23 + b.ph));  // 모였다 흩어지는 강착 호흡
      dummy.position.set(Math.cos(ang) * b.r * pull, b.y + Math.sin(t * 0.9 + b.ph) * 0.8, Math.sin(ang) * b.r * pull);
      dummy.rotation.set(t + b.ph, b.ph, 0);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix(); dust.setMatrixAt(i, dummy.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < flagN; i++) {
      const f = flagBase[i];
      const tx = -Math.sin(f.a), tz = Math.cos(f.a);      // 접선 방향으로 천이 흘러요
      let px = f.x, pz = f.z, ang = Math.atan2(tx, tz);
      for (let k = 0; k < segN; k++) {
        const bend = Math.sin(t * 3.1 + f.ph - k * 0.85) * 0.34;   // 마디마다 이어지는 굽힘
        ang += bend * 0.55;
        px += Math.sin(ang) * 1.32; pz += Math.cos(ang) * 1.32;
        dummy.position.set(px, 8.1 - k * 0.14, pz);
        dummy.rotation.set(0, ang + Math.PI / 2, bend * 0.35);
        dummy.scale.set(1, 1 - k * 0.1, 1);
        dummy.updateMatrix(); flagSegs.setMatrixAt(i * segN + k, dummy.matrix);
      }
    }
    flagSegs.instanceMatrix.needsUpdate = true;
  }
  update(0);

  return {
    group, update,
    stats: () => ({ pillars: pillarN, arches: li, crystals: crystalN, flags: flagN, ridges: ridgeN, dust: dustN }),
    dispose: () => disposables.forEach((d) => d.dispose && d.dispose()),
  };
}
