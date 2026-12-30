/* 팟 게임 · 거인 진격 (스토리 스테이지)
   마을을 지키면 성벽을 넘어 바깥 마을로 진격해 새로운 벽을 지킵니다. 오리지널 세계관·이름만 사용.
   원본 캐릭터/이미지/에셋은 쓰지 않고 절차적 도형으로만 만들었어요. */
import { createHands } from '../battle/gesture.js?v=2026.12.30.118';
import { parseVoiceCandidates, VOICE_LABEL } from '../battle/voice.js?v=2026.12.30.118';
import { TEN_SKILLS, SKILL_BY_KEY, DOMAIN_ULT, chargeScale, isChargeKey, skillCallLabel, skillNameLabel } from '../battle/skills.js?v=2026.12.30.118';
import { createVfx } from '../battle/vfx.js?v=2026.12.30.118';
import { Sfx } from '../battle/audio.js?v=2026.12.30.118';
import { createWeaveHands } from '../battle/weave.js?v=2026.12.30.118';
import { createLineHero, charStyle } from '../battle/linechar.js?v=2026.12.30.118';
import { inkTone, blendHex, mergedBoxEdges } from '../battle/harmony.js?v=2026.12.30.118';
import { startPolish, record as polishRecord, setPolishToast, shakeScale } from '../battle/polish.js?v=2026.12.30.118';
import { impactFrame, speedLinesFx, startImpact } from '../battle/impact.js?v=2026.12.30.118';
import { clamp, rand, el as $ } from '../battle/util.js?v=2026.12.30.118';
import { createAstragon } from '../battle/astragon.js?v=2026.12.30.118'; // 🐉 마지막 스테이지 아스트라곤 4마리
import { createCoop } from './coop.js?v=2026.12.30.118'; // .111 친구와 온라인 협동
import { STORY, playScene, sceneActive } from './story.js?v=2026.12.30.118'; // .111 스토리 장면
import { makeRealTextures, buildRealTitan, createSmoke, createBladeTrails, createSky, createFarCity, createSpeedStreaks, createCutMarks, createGibs, canopyGeo, mountainGeo, birdParts } from './real.js?v=2026.12.30.118'; // .110 실사풍
startImpact();   // ⚡ 임팩트 프레임·속도선 전 모드 공통
startPolish();

/* 절차 생성 학습 반영: 시드 하나로 같은 마을을 재현하고, ?seed=숫자로 다른 마을을 만들어요.
   건물 배치는 링 구역(BSP처럼 나눈 구역)+시드 흔들림으로 겹침/길을 피해요. */
const MAP_SEED = (() => { const q = Number(new URLSearchParams(location.search).get('seed')); return Number.isFinite(q) && q > 0 ? q >>> 0 : 20261217; })();
let _seedState = MAP_SEED;
const srand = (a, b) => { _seedState |= 0; _seedState = (_seedState + 0x6D2B79F5) | 0; let t = Math.imul(_seedState ^ (_seedState >>> 15), 1 | _seedState); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WORLD = 380; // .104 공간 확장: 벽·스폰을 넓혀 광장까지의 전장을 길게
const isPad = Math.min(innerWidth, innerHeight) > 700 || /iPad|Tablet/i.test(navigator.userAgent);
/* .110 실사풍이 기본. ?look=classic 이면 예전 만화풍 거인·건물로 돌아가요. */
const REAL = new URLSearchParams(location.search).get('look') !== 'classic';

const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });   // v65 AA
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isPad ? 1.5 : 1.75, Math.sqrt(2100000 / Math.max(1, innerWidth * innerHeight))));
renderer.shadowMap.enabled = !isPad;
renderer.shadowMap.type = THREE.PCFShadowMap;
/* .104 ACES+sRGB는 거인전 색이 씻겨 나가(헤드리스 확인) 적용 보류 — 색 팔레트 재작업과 함께 .105에서 */
if (REAL) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18; renderer.physicallyCorrectLights = false; }
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf2b879); // 석양 성벽 마을 스킨(원본 이미지 복제 없이 분위기만 재해석)
scene.fog = new THREE.Fog(0xd98d63, 430, 1650); // 영상처럼 광활하게: 먼 벽·능선이 보이게 안개를 뒤로
const camera = new THREE.PerspectiveCamera(60, 1, .1, 2400); // 원거리 능선까지

/* 마법대결 vfx.js를 그대로 공유 — 거인방어도 같은 스킬 연출(맵/적만 다름) */
const vfx = createVfx(THREE, scene, { quality: isPad ? 0 : 1, onShake: (v) => { S.shake = Math.min(0.28, Math.max(S.shake, v * .18)); } }); // v67 흔들림 축소
vfx.warmup(renderer, camera);   // 첫 스킬 멈춤 방지(셰이더 미리 컴파일)
const weave = createWeaveHands(THREE, camera, scene);   // 🧶 1인칭 귀여운 손 원소 빚기
const vfxShots = [];
const hemi = new THREE.HemisphereLight(0xffe2bd, 0x5f4a38, .82); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc98a, 1.18);
sun.position.set(-72, 132, -48);   // ☀️ 그림자 방향 전 모드 통일
sun.castShadow = !isPad;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -195; sun.shadow.camera.right = 195;
sun.shadow.camera.top = 195; sun.shadow.camera.bottom = -195;
scene.add(sun);
const realTex = REAL ? makeRealTextures(THREE, isPad) : null;
const realSky = REAL ? createSky(THREE, scene) : null;
const smoke = createSmoke(THREE, scene, isPad ? 260 : 460);   // 💨 증기·가스·핏안개 (그리기 1번)
const bladeTrails = createBladeTrails(THREE, scene);
const speedStreaks = REAL ? createSpeedStreaks(THREE, camera, isPad ? 50 : 90) : null;   // .111 비행 바람 줄기
if (REAL && !camera.parent) scene.add(camera);
const cutMarks = REAL ? createCutMarks(THREE) : null;   // .111 거인 살에 남는 칼자국
const gibs = REAL ? createGibs(THREE, scene, isPad ? 90 : 160) : null;   // .111 베는 순간 튀는 살점(떨어지면 김으로)
let farCity = null;
if (realSky) { realSky.sunDir.copy(V3(-580, 230, -760).normalize()); }

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / Math.max(1, innerHeight);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const mat = (color, rough = .9) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: .02 });
const flat = (color) => new THREE.MeshBasicMaterial({ color });
/* 구형 three.min.js에는 CapsuleGeometry가 없어 원통+구로 같은 모양을 만들어요. */
function capsuleMesh(radius, length, material) {
  const group = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), material);
  const top = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), material); top.position.y = length / 2;
  const bottom = top.clone(); bottom.position.y = -length / 2;
  group.add(cyl, top, bottom);
  group.traverse((o) => { if (o.isMesh) o.castShadow = !isPad; });
  return group;
}

/* ---------- 큰 마을 맵: 건물/지붕/나무/성벽을 InstancedMesh로 가볍게 ---------- */
const buildings = [];
const pickMeshes = [];
const townMeshes = {};
function buildTown() {
  // 벽 밖 평야·능선까지 땅 연장
  const ground = new THREE.Mesh(new THREE.CircleGeometry(WORLD + 560, 48), mat(0x6f9a52, 1));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const plaza = new THREE.Mesh(new THREE.CircleGeometry(34, 40), mat(0xb7a276, 1));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = .03; plaza.receiveShadow = true; scene.add(plaza);
  /* 💎 보석 광장 코어 (.104 거인 수호전): 거인이 노리는 마을 중심. 결계 게이지=마을 체력 */
  {
    const core = new THREE.Group();
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9.5, 3.2, 8), mat(0x8d8478, .95));
    pedestal.position.y = 1.6; pedestal.castShadow = !isPad; core.add(pedestal);
    const step = new THREE.Mesh(new THREE.CylinderGeometry(11, 12.5, 1.1, 8), mat(0xa89a82, .95));
    step.position.y = .55; core.add(step);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(4.6, 0),
      new THREE.MeshStandardMaterial({ color: 0x35d0ff, emissive: 0x0a6d9e, emissiveIntensity: .9, roughness: .15, metalness: .1, transparent: true, opacity: .94 }));
    jewel.position.y = 10.5; jewel.scale.y = 1.55; core.add(jewel);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(7.6, .32, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .8 }));
    halo.rotation.x = Math.PI / 2.4; halo.position.y = 10.5; core.add(halo);
    const shards = [];
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), jewel.material);
      const a = i / 6 * Math.PI * 2; sh.position.set(Math.cos(a) * 8.6, 6.5 + (i % 3) * 2.4, Math.sin(a) * 8.6);
      sh.scale.y = 1.7; core.add(sh); shards.push(sh);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(30, .5, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x57d8ff, transparent: true, opacity: .55 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = .35; core.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(31, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x57d8ff, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false }));
    dome.position.y = .2; core.add(dome);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 150, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 85; core.add(beam);
    scene.add(core);
    townMeshes.jewelCore = { core, jewel, halo, shards, ring, dome, beam };
  }

  // 길
  const roadMat = mat(0x9d8a68, 1);
  for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(18, WORLD * 2), roadMat);
    road.rotation.x = -Math.PI / 2; road.rotation.z = rot; road.position.y = .05; road.receiveShadow = true; scene.add(road);
  }

  // 창문 질감은 캔버스로 한 장만 만들어 모든 건물이 공유해요.
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  // v93 자연스러운 건물: 회반죽 얼룩·돌 기단·목재 골조·창틀/덧문·차양·균열을 한 장에
  const wallGrad = g.createLinearGradient(0, 0, 0, 256);
  wallGrad.addColorStop(0, '#efe0c2'); wallGrad.addColorStop(.72, '#e2cda6'); wallGrad.addColorStop(1, '#b99f7c');
  g.fillStyle = wallGrad; g.fillRect(0, 0, 256, 256);
  let _ts = 1234567; const trnd = () => { _ts = (_ts * 1103515245 + 12345) & 0x7fffffff; return _ts / 0x7fffffff; };
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${120 + trnd() * 90 | 0},${88 + trnd() * 60 | 0},${50 + trnd() * 40 | 0},${.05 + trnd() * .10})`;
    g.beginPath(); g.ellipse(trnd() * 256, trnd() * 256, 2 + trnd() * 13, 1 + trnd() * 6, trnd() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(96,70,44,${.10 + trnd() * .16})`; g.lineWidth = 1;
    g.beginPath(); let x = trnd() * 256, y = trnd() * 200; g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (trnd() - .5) * 22; y += 8 + trnd() * 16; g.lineTo(x, y); } g.stroke(); }   // 잔균열
  g.fillStyle = '#8d7a63'; g.fillRect(0, 226, 256, 30);                       // 돌 기단
  for (let x = 0; x < 256; x += 32) { g.fillStyle = `rgba(${105 + trnd() * 40 | 0},${88 + trnd() * 30 | 0},66,.85)`;
    g.beginPath(); g.ellipse(x + 16, 241, 17, 12, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,44,28,.55)'; g.stroke(); }
  g.fillStyle = 'rgba(92,58,34,.88)';                                          // 목재 골조(불규칙)
  [0, 84, 170, 250].forEach((x) => g.fillRect(x, 0, 7, 226));
  [0, 74, 150, 220].forEach((y) => g.fillRect(0, y, 256, 7));
  g.save(); g.translate(128, 112); g.rotate(.62); g.fillRect(-150, -3, 300, 6); g.restore();
  g.save(); g.translate(128, 112); g.rotate(-.62); g.fillRect(-150, -3, 300, 6); g.restore();
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = 22 + c * 86, y = 18 + r * 76, lit = trnd() < .42;
    g.fillStyle = '#5a3d26'; g.fillRect(x - 4, y - 4, 40, 48);                 // 창틀
    const wg = g.createLinearGradient(x, y, x + 32, y + 40);
    wg.addColorStop(0, lit ? '#ffe3a1' : '#7fa6bd'); wg.addColorStop(.55, lit ? '#e8a94e' : '#31465c'); wg.addColorStop(1, lit ? '#b96a2e' : '#1d2c3c');
    g.fillStyle = wg; g.fillRect(x, y, 32, 40);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 4, y + 40); g.lineTo(x + 18, y); g.lineTo(x + 26, y); g.lineTo(x + 12, y + 40); g.fill();
    g.strokeStyle = '#4a3220'; g.lineWidth = 3; g.strokeRect(x, y, 32, 40);
    g.beginPath(); g.moveTo(x + 16, y); g.lineTo(x + 16, y + 40); g.moveTo(x, y + 20); g.lineTo(x + 32, y + 20); g.stroke();
    g.fillStyle = ['#7a4a3a', '#4a6b52', '#54677d'][(r + c) % 3];               // 덧문
    g.fillRect(x - 13, y, 9, 40); g.fillRect(x + 36, y, 9, 40);
    g.fillStyle = '#6b4a2b'; g.fillRect(x - 6, y + 44, 44, 5);                 // 창턱+화분
    g.fillStyle = '#5f9b52'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + 3 + k * 7, y + 43, 4.5, 0, 7); g.fill(); }
    g.fillStyle = ['#c65b4e', '#e8a0b4', '#f2d06b'][(r * 3 + c) % 3];
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + 6 + k * 8, y + 40, 2.6, 0, 7); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8; tex.encoding = THREE.sRGBEncoding; tex.repeat.set(1, 3);   // 높은 건물에서 창이 늘어나지 않게 층 반복
  // 지붕 기와 질감
  const rcv = document.createElement('canvas'); rcv.width = rcv.height = 128;
  const rg = rcv.getContext('2d'); rg.fillStyle = '#a85a3c'; rg.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = -16; x < 128; x += 16) {
    const off = (y / 16 % 2) * 8;
    const grad = rg.createLinearGradient(x + off, y, x + off + 16, y);
    grad.addColorStop(0, 'rgba(60,26,16,.55)'); grad.addColorStop(.5, 'rgba(255,205,160,.28)'); grad.addColorStop(1, 'rgba(60,26,16,.55)');
    rg.fillStyle = grad; rg.beginPath(); rg.arc(x + off + 8, y + 16, 9, Math.PI, 0); rg.fill();
    rg.strokeStyle = 'rgba(70,32,18,.6)'; rg.stroke();
  }
  const roofTex = new THREE.CanvasTexture(rcv); roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping; roofTex.repeat.set(3, 2); roofTex.anisotropy = 8;

  const spots = [];
  // 건물 사이를 넓게: 링 간격 31m, 건물 폭 10~16m, 개수를 줄여 와이어·비행 길이 시원하게 열려요.
  for (let ring = 0; ring < 8; ring++) {
    const r = 54 + ring * 31;
    const n = 10 + ring * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * .37 + srand(-.05, .05);
      const x = Math.cos(a) * r + srand(-3, 3), z = Math.sin(a) * r + srand(-3, 3);
      if (Math.abs(x) < 16 || Math.abs(z) < 16 || Math.abs(Math.abs(x) - Math.abs(z)) < 12) continue;
      /* .106 건물 다양화: 가로로 긴 상가·깊은 창고·높은 탑·낮은 주택이 섞여요 */
      const kind = srand(0,1);
      const dim = kind<.30 ? {w:srand(26,42),d:srand(10,15),h:srand(16,30),type:'long'}      // 가로 긴 상가
        : kind<.48 ? {w:srand(11,15),d:srand(24,36),h:srand(18,34),type:'deep'}              // 깊이 긴 창고
        : kind<.66 ? {w:srand(9,13),d:srand(9,13),h:srand(44,64+ring*2),type:'tower'}        // 높은 탑
        : kind<.84 ? {w:srand(14,20),d:srand(12,18),h:srand(12,22),type:'low'}               // 낮은 주택
        : {w:srand(11,17),d:srand(11,17),h:srand(24,48+ring*2),type:'mid'};
      spots.push({ x, z, ...dim, rot: srand(-.14, .14) + (srand(0,1) < .5 ? 0 : Math.PI / 2) });
    }
  }
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1, 2, 4, 2);
  { const pa = bodyGeo.attributes.position;   // v93 완벽한 직육면체 대신 살짝 배부르고 비틀린 벽
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const bulge = 1 + Math.sin((y + .5) * Math.PI) * .018;
      pa.setXYZ(i, x * bulge + Math.sin(y * 5.1 + z * 3.3) * .006, y, z * bulge + Math.cos(y * 4.3 + x * 3.7) * .006); }
    bodyGeo.computeVertexNormals(); }
  const body = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: .94 }), spots.length);
  const roof = new THREE.InstancedMesh(gableRoofGeo(), new THREE.MeshStandardMaterial({ map: roofTex, roughness: .95, side: THREE.DoubleSide }), spots.length); // .111 맞배지붕(비틀림 없이 벽과 나란히)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V3(), p = V3();
  const colors = [0xf2e3c2, 0xe7cfae, 0xd8c7a8, 0xf0d2b8, 0xe3d7bd, 0xcdbb9d];
  spots.forEach((b, i) => {
    e.set(0, b.rot, 0); q.setFromEuler(e);
    p.set(b.x, b.h / 2, b.z); s.set(b.w, b.h, b.d); m.compose(p, q, s); body.setMatrixAt(i, m);
    const bodyColor = colors[i % colors.length];
    body.setColorAt(i, new THREE.Color(bodyColor));
    const R = roofShape(b); e.set(0, b.rot + (R.ridgeX ? 0 : Math.PI / 2), 0); q.setFromEuler(e);
    p.set(b.x, b.h - .1, b.z); s.set(R.len, R.rh, R.span); m.compose(p, q, s); roof.setMatrixAt(i, m);
    const roofColor = [0x9b4f35, 0x7a3f2d, 0x5f6d72, 0xb06a42, 0x8a5a3c][i % 5];
    roof.setColorAt(i, new THREE.Color(roofColor));
    buildings.push({ ...b, index: i, bodyColor, roofColor, hp: b.type==='long'||b.type==='deep' ? 3 : 2, maxHp: b.type==='long'||b.type==='deep' ? 3 : 2, damageStage: 0, destroyed: false,
      roofBase: b.h - .1, top: b.h - .1 + R.rh }); // 실제 지붕 꼭대기 높이(맞배지붕 용마루)
  });
  body.castShadow = body.receiveShadow = !isPad; roof.castShadow = !isPad;
  body.name = 'pick-building'; roof.name = 'pick-building';
  pickMeshes.push(body, roof);
  townMeshes.body = body; townMeshes.roof = roof;
  scene.add(body, roof); townMeshes.ground=ground; townMeshes.plaza=plaza; townMeshes.roadMat=roadMat;
  // 굴뚝·깃발: 한 번의 InstancedMesh씩만 추가해 패드 부담을 막아요.
  const chimney = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 4.2, 1.4), mat(0x8a6a58), spots.length);
  const banner = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.2, 4.6), new THREE.MeshBasicMaterial({ color: 0x2f6b46, side: THREE.DoubleSide }), Math.ceil(spots.length / 3));
  spots.forEach((b, i) => {
    e.set(0, b.rot, 0); q.setFromEuler(e); s.set(1, 1, 1);
    p.set(b.x + b.w * .24, b.h + 2.4, b.z - b.d * .18); m.compose(p, q, s); chimney.setMatrixAt(i, m);
    if (i % 3 === 0) { p.set(b.x, b.h - 4.5, b.z + b.d / 2 + .12); m.compose(p, q, s); banner.setMatrixAt(i / 3, m); banner.setColorAt(i / 3, new THREE.Color([0x2f6b46, 0xa33b32, 0x315f8a, 0xd9a441][(i / 3) % 4])); }
  });
  townMeshes.chimney = chimney; townMeshes.banner = banner;
  scene.add(chimney, banner);
  // v93 처마·돌기단·차양: 각진 상자에 층과 그늘을 줘 도형 느낌을 줄여요 (인스턴스 3번)
  const eave = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .55, 1), mat(0x6b4a2b), spots.length);
  const base = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0x8d7a63), spots.length);
  const awning = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .14, 1), new THREE.MeshStandardMaterial({ roughness: .9 }), spots.length);
  spots.forEach((b, i) => {
    e.set(0, b.rot, 0); q.setFromEuler(e);
    p.set(b.x, b.h - .2, b.z); s.set(b.w * 1.14, 1, b.d * 1.14); m.compose(p, q, s); eave.setMatrixAt(i, m);
    p.set(b.x, 1.1, b.z); s.set(b.w * 1.07, 2.2, b.d * 1.07); m.compose(p, q, s); base.setMatrixAt(i, m);
    const fx = Math.sin(b.rot), fz = Math.cos(b.rot);
    e.set(.42, b.rot, 0); q.setFromEuler(e);
    p.set(b.x + fx * (b.d / 2 + 1.1), Math.min(6.4, b.h * .34), b.z + fz * (b.d / 2 + 1.1));
    s.set(b.w * .62, 1, 2.6); m.compose(p, q, s); awning.setMatrixAt(i, m);
    awning.setColorAt(i, new THREE.Color([0xa33b32, 0x2f6b46, 0x315f8a, 0xd9a441][i % 4]));
  });
  eave.castShadow = base.receiveShadow = !isPad;
  scene.add(eave, base, awning);
  townMeshes.eave = eave; townMeshes.base = base; townMeshes.awning = awning;
  // 🎨 맵 조화: 건물 모서리 먹선(병합 1번)+바닥 접지 그림자(인스턴스 1번)로 라인과 같은 세계로
  const edgeLines = mergedBoxEdges(THREE, spots.map((b) => ({ x: b.x, z: b.z, w: b.w, d: b.d, h: b.h, ry: b.rot })), inkTone(0xd98d63, 0x6f9a52), 0.20);
  scene.add(edgeLines); townMeshes.edgeLines = edgeLines;
  const baseShadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: blendHex(0x3a2c1c, 0x6f9a52, 0.4), transparent: true, opacity: 0.22, depthWrite: false }), spots.length);
  spots.forEach((b, i) => {
    e.set(-Math.PI / 2, 0, -b.rot); q.setFromEuler(e);
    p.set(b.x + 1.6, 0.045, b.z + 1.2); s.set(b.w * 1.25, b.d * 1.25, 1); m.compose(p, q, s); baseShadow.setMatrixAt(i, m);
  });
  scene.add(baseShadow); townMeshes.baseShadow = baseShadow;

  // 중앙 종탑 = 지켜야 할 마을 중심
  const tower = new THREE.Group();
  const tb = new THREE.Mesh(new THREE.BoxGeometry(15, 46, 15), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }));
  tb.position.y = 23; tb.castShadow = !isPad; tower.add(tb);
  const tr = new THREE.Mesh(new THREE.ConeGeometry(13, 17, 4), mat(0x7c3f2d));
  tr.position.y = 54; tr.rotation.y = Math.PI / 4; tower.add(tr);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 10), mat(0xf2c94c, .35));
  bell.position.y = 43; tower.add(bell);
  tb.name = 'pick-tower'; pickMeshes.push(tb); scene.add(tower); townMeshes.towerRoof=tr; townMeshes.bell=bell;
  buildings.push({ x: 0, z: 0, w: 15, d: 15, h: 46, roofBase: 45.5, top: 62.62, rot: 0, tower: true, hp: Infinity, damageStage: 0, destroyed: false });

  // 돌벽 질감도 캔버스 한 장으로(파일 0): 큰 벽이 평면 도형으로 보이지 않게 석재 블록·줄눈·얼룩
  const scv = document.createElement('canvas'); scv.width = scv.height = 256;
  const sg = scv.getContext('2d'); sg.fillStyle = '#e9e3d5'; sg.fillRect(0, 0, 256, 256);
  let _ss = 987654321; const srnd = () => { _ss = (_ss * 1103515245 + 12345) & 0x7fffffff; return _ss / 0x7fffffff; };
  for (let y = 0; y < 256; y += 32) { const off = (y / 32 % 2) * 32;
    for (let x = -64; x < 256; x += 64) { const v = 218 + srnd() * 30 | 0;
      sg.fillStyle = `rgb(${v},${v - 8},${v - 26})`; sg.fillRect(x + off + 2, y + 2, 60, 28);
      sg.fillStyle = 'rgba(255,250,238,.35)'; sg.fillRect(x + off + 2, y + 2, 60, 3); } }
  sg.strokeStyle = 'rgba(96,84,66,.6)'; sg.lineWidth = 2;
  for (let y = 0; y <= 256; y += 32) { sg.beginPath(); sg.moveTo(0, y); sg.lineTo(256, y); sg.stroke(); }
  for (let i = 0; i < 700; i++) { sg.fillStyle = `rgba(${110 + srnd() * 70 | 0},${94 + srnd() * 50 | 0},66,${.05 + srnd() * .12})`;
    sg.beginPath(); sg.ellipse(srnd() * 256, srnd() * 256, 1 + srnd() * 7, 1 + srnd() * 4, srnd() * 3, 0, 7); sg.fill(); }
  for (let i = 0; i < 26; i++) { sg.fillStyle = `rgba(92,78,58,${.05 + srnd() * .09})`;
    sg.fillRect(srnd() * 256, srnd() * 120, 2 + srnd() * 4, 40 + srnd() * 120); }   // 빗물 얼룩
  const stoneTex = new THREE.CanvasTexture(scv); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  stoneTex.repeat.set(2, 9); stoneTex.anisotropy = 8; stoneTex.encoding = THREE.sRGBEncoding;
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .96 });
  // 외벽과 문 — '높고 광활하게': 벽 30→120m(건물 최대 ~64m의 거의 2배, 거인도 작아 보이게)
  // 평면 도형 느낌을 막으려고 흉벽·가로 띠·세로 버트레스를 인스턴스 3번으로만 얹어요(새 텍스처/모델 0).
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(26, 120, 7), stoneMat, 72);
  const wallBand = new THREE.InstancedMesh(new THREE.BoxGeometry(27, 3.2, 7.6), mat(0x776e60), 72);   // 상단 흉벽
  const wallLedge = new THREE.InstancedMesh(new THREE.BoxGeometry(26.7, 1.7, 6.9), mat(0x7d7466), 144); // 28m·56m 가로 띠
  const wallButtress = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 120, 9.4), mat(0x847a6c), 72); // 이음매 세로 기둥
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2;
    e.set(0, -a + Math.PI / 2, 0); q.setFromEuler(e);
    p.set(Math.cos(a) * (WORLD - 8), 60, Math.sin(a) * (WORLD - 8)); s.set(1, 1, 1);
    if (i % 18 === 0) s.y = .25; // 네 방향 문은 낮게(30m)
    m.compose(p, q, s); wall.setMatrixAt(i, m);
    s.set(1, 1, 1); p.y = 120.8; m.compose(p, q, s); wallBand.setMatrixAt(i, m);
    p.y = 40; m.compose(p, q, s); wallLedge.setMatrixAt(i * 2, m);
    p.y = 80; m.compose(p, q, s); wallLedge.setMatrixAt(i * 2 + 1, m);
    const ja = a + Math.PI / 72;
    e.set(0, -ja + Math.PI / 2, 0); q.setFromEuler(e);
    p.set(Math.cos(ja) * (WORLD - 8), 60, Math.sin(ja) * (WORLD - 8));
    m.compose(p, q, s); wallButtress.setMatrixAt(i, m);
  }
  wall.castShadow = wall.receiveShadow = !isPad;
  scene.add(wall, wallBand, wallLedge, wallButtress);
  townMeshes.wall = wall; townMeshes.wallBand = wallBand; townMeshes.wallLedge = wallLedge; townMeshes.wallButtress = wallButtress;
  // 남쪽 성문: 스테이지 클리어 때 열리며 벽 너머로 진격해요
  const gateMat = mat(0x6b4a2b);
  const gateL = new THREE.Mesh(new THREE.BoxGeometry(15, 48, 2.4), gateMat); // 높은 벽에 맞춰 성문 24→48m
  const gateR = gateL.clone();
  gateL.position.set(-7.6, 24, WORLD - 8); gateR.position.set(7.6, 24, WORLD - 8);
  gateL.castShadow = gateR.castShadow = !isPad; scene.add(gateL, gateR);
  townMeshes.gateL = gateL; townMeshes.gateR = gateR; townMeshes.gateMat = gateMat;
  const wallTower = new THREE.InstancedMesh(new THREE.CylinderGeometry(8.5, 9.6, 132, 10), stoneMat, 12); // 벽탑 34→132m
  const wallRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(11, 12, 10), mat(0x74402f), 12);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; e.set(0, 0, 0); q.setFromEuler(e); s.set(1, 1, 1);
    p.set(Math.cos(a) * (WORLD - 8), 66, Math.sin(a) * (WORLD - 8)); m.compose(p, q, s); wallTower.setMatrixAt(i, m);
    p.y = 138; m.compose(p, q, s); wallRoof.setMatrixAt(i, m); // 지붕 꼭대기 144m
  }
  scene.add(wallTower, wallRoof); townMeshes.wallTower=wallTower; townMeshes.wallRoof=wallRoof;
  // 석양·구름·먼 산: 텍스처 없이 도형 몇 개로만 분위기를 내요.
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(36, 18, 12), flat(0xffd98a));
  sunBall.position.set(-580, 230, -760); scene.add(sunBall); townMeshes.sunBall=sunBall;
  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ color: 0xffe8d2, transparent: true, opacity: .55 }), 34);
  for (let i = 0; i < 34; i++) {
    const a = srand(0, Math.PI * 2), r = srand(360, 720); // 구름을 더 멀고 높게
    e.set(0, srand(0, 3), 0); q.setFromEuler(e); s.set(srand(22, 46), srand(4, 7), srand(10, 18));
    p.set(Math.cos(a) * r, srand(175, 270), Math.sin(a) * r); m.compose(p, q, s); cloud.setMatrixAt(i, m);
  }
  scene.add(cloud); townMeshes.cloud=cloud;
  const mountain = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), mat(0x7a6a72), 18);
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2 + srand(-.08, .08), r0 = srand(560, 780), h0 = srand(210, 340); // 120m 벽 위로 능선 봉우리가 보이게
    const r = REAL ? 860 + (r0 - 560) * 1.1 : r0, h = REAL ? h0 * 1.45 : h0, kx = REAL ? 1.5 : 1;   // .111 실사: 두 번째 성벽·지붕 바다 바깥으로 산을 밀어 원근감
    e.set(0, srand(0, 3), 0); q.setFromEuler(e); s.set(srand(140, 230) * kx, h, srand(140, 230) * kx);
    p.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r); m.compose(p, q, s); mountain.setMatrixAt(i, m);
  }
  scene.add(mountain); townMeshes.mountain=mountain;

  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.45, .65, 4, 6), mat(0x6d4a2f), 90);
  const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.2, 1), mat(0x5f9b52), 90);
  for (let i = 0; i < 90; i++) {
    const a = srand(0, Math.PI * 2), r = srand(42, WORLD - 18);
    let x = Math.cos(a) * r; const z = Math.sin(a) * r;
    if (Math.abs(x) < 19 || Math.abs(z) < 19 || Math.abs(Math.abs(x) - Math.abs(z)) < 14) x += x >= 0 ? 27 : -27; // 길·시작 카메라를 나무가 막지 않게
    e.set(0, srand(0, 3), 0); q.setFromEuler(e); s.set(1, srand(.8, 1.5), 1);
    p.set(x, 2, z); m.compose(p, q, s); trunk.setMatrixAt(i, m);
    p.set(x, 6.5 * s.y, z); m.compose(p, q, s); leaf.setMatrixAt(i, m);
  }
  scene.add(trunk, leaf); townMeshes.trunk=trunk; townMeshes.leaf=leaf;
  // 🎨 나무 접지 그림자 (인스턴스 1번)
  const treeShadow = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 16),
    new THREE.MeshBasicMaterial({ color: blendHex(0x2e4423, 0xd98d63, 0.15), transparent: true, opacity: 0.26, depthWrite: false }), 90);
  { let ti = 0; const _m = new THREE.Matrix4(), _p = V3(), _q = new THREE.Quaternion(), _s = V3();
    trunk.getMatrixAt && 0;
    for (let i = 0; i < 90; i++) { trunk.getMatrixAt(i, _m); _m.decompose(_p, _q, _s);
      const e2 = new THREE.Euler(-Math.PI / 2, 0, 0); _q.setFromEuler(e2);
      _m.compose(V3(_p.x + 1.2, 0.04, _p.z + 0.9), _q, V3(1, 0.62, 1)); treeShadow.setMatrixAt(ti++, _m); } }
  scene.add(treeShadow); townMeshes.treeShadow = treeShadow;
}
buildTown();
/* .110 실사 마을: 같은 인스턴스 배치 그대로, 재질만 사실 질감+노멀맵으로 교체 (그리기 수 그대로) */
function applyRealTown() {
  if (!REAL || !realTex) return;
  const T = realTex, M = townMeshes;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, ...o });
  M.body.material = std({ map: T.wall, normalMap: T.wallN, roughness: .9 });
  M.roof.material = std({ map: T.roof, normalMap: T.roofN, roughness: .78 });
  const stone = std({ map: T.stone, normalMap: T.stoneN, roughness: .95 });
  for (const k of ['wall', 'wallTower']) if (M[k]) M[k].material = stone;
  for (const k of ['wallBand', 'wallLedge', 'wallButtress']) if (M[k]) M[k].material = std({ map: T.stone, normalMap: T.stoneN, color: 0xb8b0a4 });
  M.ground.material = std({ map: T.grass, roughness: 1 });
  M.plaza.material = std({ map: T.plaza, normalMap: T.plazaN, roughness: .95 });
  M.roadMat.map = T.road; M.roadMat.normalMap = T.roadN; M.roadMat.roughness = .95; M.roadMat.needsUpdate = true;
  M.chimney.material = std({ map: T.stone, normalMap: T.stoneN, color: 0x9a8a7a });
  M.eave.material = std({ color: 0x3a2a1e, roughness: .85 });
  M.base.material = std({ map: T.stone, normalMap: T.stoneN, color: 0x9a948a });
  M.awning.material = std({ roughness: .95 });
  if (M.edgeLines) M.edgeLines.visible = false;        // 만화 먹선 끔
  if (M.sunBall) M.sunBall.visible = false;            // 해는 하늘 돔이 그려요
  M.leaf.geometry = canopyGeo(THREE);   // .112 각진 공 → 잎 뭉치 수관
  M.leaf.material = std({ map: T.leaf, normalMap: T.leafN, roughness: 1 });
  M.trunk.material = std({ color: 0x4a3626, roughness: 1 });
  M.mountain.geometry = mountainGeo(THREE);   // .112 각진 면 → 매끈한 바위 능선 + 눈 덮인 꼭대기
  M.mountain.material = std({ map: T.rock, vertexColors: true, color: 0xffffff, roughness: 1 });
  M.cloud.material = new THREE.MeshBasicMaterial({ color: 0xfff2e2, transparent: true, opacity: .38, depthWrite: false, fog: true });
  if (M.towerRoof) M.towerRoof.material = std({ map: T.roof, normalMap: T.roofN, color: 0x8a7a72 });
  if (M.bell) M.bell.material = std({ color: 0xb08a3a, metalness: .85, roughness: .35 });
  if (M.gateMat) { M.gateMat.color.setHex(0x4a3424); M.gateMat.roughness = .9; }
  scene.traverse((o) => { if (o.name === 'pick-tower') o.material = std({ map: T.wall, normalMap: T.wallN }); });
}
applyRealTown();
if (REAL) farCity = createFarCity(THREE, scene, realTex, { isPad, inner: WORLD + 18, outer: WORLD + 175 });   // .111 벽 밖 지붕 바다 + 두 번째 거대 성벽

/* ---------- 건물 피해 (.109 3단계 파괴, 팟뮬레이션 원리만 재해석) ----------
   멀쩡(0) → 균열(1: 금+먼지) → 기울어짐/부분 붕괴(2) → 붕괴 잔해(3).
   한 번에 사라지지 않고 낮은 잔해가 남아요. 재질별 파편은 풀 재사용·상한 고정. */
const crackMeshes = [];   // 건물 균열 자국 풀(상한 고정, 리셋 때 정리)
const debrisPool = [];    // 재질 파편 풀: 가짜 물리 포물선+회전+바닥 반사 후 잔해로 가라앉아요
const DEBRIS_GEO = {};
const DEBRIS_MAT = {};
function debrisGeo(kind) {
  if (!DEBRIS_GEO[kind]) DEBRIS_GEO[kind] =
    kind === 'plank' ? new THREE.BoxGeometry(1, .16, .34) :        // 나무 길쭉한 파편
    kind === 'glass' ? new THREE.BoxGeometry(1, .05, .7) :         // 유리 얇은 조각
    kind === 'tile' ? new THREE.BoxGeometry(.9, .14, .9) :         // 기와 납작
    (() => { const g = new THREE.IcosahedronGeometry(1, 1); const pa = g.attributes.position; let sd = 11;   // .112 삼각 조각 대신 울퉁불퉁한 돌덩이
      const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280); const cache = {};
      for (let i = 0; i < pa.count; i++) { const k = pa.getX(i).toFixed(3) + pa.getY(i).toFixed(3) + pa.getZ(i).toFixed(3); const f = cache[k] || (cache[k] = .72 + r() * .45);
        pa.setXYZ(i, pa.getX(i) * f * 1.15, pa.getY(i) * f * .72, pa.getZ(i) * f); }
      g.computeVertexNormals(); return g; })();
  return DEBRIS_GEO[kind];
}
function debrisMat(color) {
  if (!DEBRIS_MAT[color]) DEBRIS_MAT[color] = new THREE.MeshStandardMaterial(REAL && realTex ? { color: blendHex(color, 0xffffff, .35), map: realTex.stone, normalMap: realTex.stoneN, roughness: .97 } : { color, roughness: .95 });
  return DEBRIS_MAT[color];
}
const BUILDING_MATERIALS = {   // 건물 타입(.106 5종)별 재질 파편 구성
  long: [['plank', 0x8a5a34], ['glass', 0x9fd4e8], ['tile', 0x9b4f35], ['chunk', 0xd8c7a8]],
  deep: [['chunk', 0xb8b0a0], ['chunk', 0x8d8478], ['plank', 0x6b4a2b], ['glass', 0x7fa6bd]],
  tower: [['chunk', 0xa89a82], ['tile', 0x7a3f2d], ['chunk', 0x8d7a63], ['glass', 0x9fd4e8]],
  low: [['plank', 0x9a6a3e], ['tile', 0xb06a42], ['chunk', 0xe2cda6], ['plank', 0x6b4a2b]],
  mid: [['chunk', 0xd8c7a8], ['glass', 0x9fd4e8], ['plank', 0x8a5a34], ['tile', 0x9b4f35]],
};
function spawnDebris(pos, vel, kind, color, size, life = 2.6) {
  const cap = isPad ? 64 : 96;
  let d = debrisPool.find((x) => !x.active);
  if (!d) {
    if (debrisPool.length >= cap) return;
    d = { mesh: new THREE.Mesh(debrisGeo(kind), debrisMat(color)), active: false, vel: V3(), spin: V3(), age: 0, life: 1, rest: false, size: 1 };
    d.mesh.castShadow = false; scene.add(d.mesh); debrisPool.push(d);
  }
  d.active = true; d.rest = false; d.age = 0; d.life = life; d.size = size;
  d.mesh.geometry = debrisGeo(kind); d.mesh.material = debrisMat(color);
  d.mesh.position.copy(pos); d.mesh.scale.setScalar(size);
  d.mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
  d.vel.copy(vel); d.spin.set(rand(-6, 6), rand(-6, 6), rand(-6, 6));
  d.mesh.visible = true;
}
function updateDebris(dt) {
  for (const d of debrisPool) {
    if (!d.active) continue;
    d.age += dt;
    if (!d.rest) {
      d.vel.y -= 24 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.spin.x * dt; d.mesh.rotation.y += d.spin.y * dt; d.mesh.rotation.z += d.spin.z * dt;
      const floorY = d.size * .32;
      if (d.mesh.position.y <= floorY) {
        d.mesh.position.y = floorY;
        if (Math.abs(d.vel.y) > 4) { d.vel.y *= -.32; d.vel.x *= .62; d.vel.z *= .62; d.spin.multiplyScalar(.5); }
        else { d.rest = true; d.vel.set(0, 0, 0); }   // 길 막지 않게 낮게 가라앉은 잔해
      }
    }
    if (d.age > d.life) {   // 마지막 0.5초는 작아지며 사라져요(삭제처럼 툭 끊기지 않게)
      const k = 1 - (d.age - d.life) / .5;
      if (k <= 0) { d.active = false; d.mesh.visible = false; continue; }
      d.mesh.scale.setScalar(Math.max(.01, d.size * k));
    }
  }
}
function buildingCrackFx(b, point) {
  // 맞은 쪽 벽면에 jagged 균열 선을 남겨요(상한 고정 풀, 붕괴/리셋 때 정리)
  if (crackMeshes.length >= (isPad ? 28 : 44)) { const old = crackMeshes.shift(); scene.remove(old.g); }
  const g = new THREE.Group();
  const dir = V3(point.x - b.x, 0, point.z - b.z);
  if (dir.lengthSq() < .01) dir.set(0, 0, 1); dir.normalize();
  const face = Math.max(b.w, b.d) / 2 + .18;
  g.position.set(b.x + dir.x * face, clamp(point.y || b.h * .55, 3, b.h * .92), b.z + dir.z * face);
  g.lookAt(g.position.clone().add(dir));
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x2a1c12, transparent: true, opacity: .85, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: .55, depthWrite: false });
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(.22, rand(1.6, 3.2), .08), i === 2 ? glowMat : crackMat);
    x += rand(-1.1, 1.1); y -= rand(1.2, 2.2);
    seg.position.set(x, y, .06); seg.rotation.z = rand(-.7, .7); g.add(seg);
    if (i % 2 === 0) { const br = new THREE.Mesh(new THREE.BoxGeometry(.16, rand(1, 2), .08), crackMat);
      br.position.set(x + rand(-1.4, 1.4), y + rand(-.6, .6), .06); br.rotation.z = rand(-1.2, 1.2); g.add(br); }
  }
  scene.add(g); crackMeshes.push({ g, b });
}
function clearBuildingCracks(b = null) {
  for (let i = crackMeshes.length - 1; i >= 0; i--) {
    if (b && crackMeshes[i].b !== b) continue;
    scene.remove(crackMeshes[i].g); crackMeshes.splice(i, 1);
  }
}
function impactGlow(point, color = 0xffa04a, power = 1) {
  // 착탄 잔광+그을림: 새 라이트 없이 가짜 겹으로만(라이트 상한 유지)
  const g = new THREE.Group();
  const y = Math.max(.14, Math.min(point.y, 2));
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(4.6 * power, 24),
    new THREE.MeshBasicMaterial({ color: 0x241812, transparent: true, opacity: .5, depthWrite: false }));
  scorch.rotation.x = -Math.PI / 2; scorch.position.set(point.x, y, point.z); g.add(scorch);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.6 * power, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(point.x, y + .08, point.z); g.add(glow);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.5 * power, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
  core.position.copy(point); core.scale.y = .55; g.add(core);
  addFx(g, 1.15, 1.5);
}
// .111 맞배지붕: 용마루는 긴 쪽을 따라, 짧은 쪽으로 경사. 예전 4각뿔을 45° 돌린 뒤 늘려서 지붕이 마름모로 비뚤어졌던 문제 해결
function roofShape(b) {
  const ridgeX = b.w >= b.d, span = ridgeX ? b.d : b.w, len = ridgeX ? b.w : b.d;
  return { ridgeX, span: span * 1.12, len: len * 1.08, rh: Math.min(span * .36, 9) };
}
function gableRoofGeo() {
  const P = [], U = [];
  const tri = (a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); U.push(...ua, ...ub, ...uc); };
  const A = [-.5, 0, .5], B = [.5, 0, .5], C = [.5, 1, 0], D = [-.5, 1, 0], E = [-.5, 0, -.5], F = [.5, 0, -.5];
  tri(A, B, C, [0, 0], [1, 0], [1, 1]); tri(A, C, D, [0, 0], [1, 1], [0, 1]);       // 앞 경사면
  tri(F, E, D, [0, 0], [1, 0], [1, 1]); tri(F, D, C, [0, 0], [1, 1], [0, 1]);       // 뒤 경사면
  tri(E, A, D, [0, 0], [1, 0], [.5, .6]); tri(B, F, C, [0, 0], [1, 0], [.5, .6]);   // 박공(삼각 벽)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals(); return g;
}
function setBuildingVisual(b) {
  if (!b || b.tower || b.index == null || !townMeshes.body) return;
  const i = b.index, stage = b.destroyed ? 3 : b.damageStage;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V3(), p = V3();
  const hK = stage === 3 ? .07 : stage === 2 ? .78 : stage === 1 ? .985 : 1;   // 1 균열(거의 그대로) 2 기울어짐·가라앉음 3 잔해
  const bodyH = b.h * hK;
  const tilt = stage === 3 ? .16 : stage === 2 ? .075 : stage === 1 ? .012 : 0;
  e.set(tilt * .7, b.rot, tilt); q.setFromEuler(e);
  p.set(b.x, bodyH / 2, b.z); s.set(b.w * (stage === 3 ? 1.18 : stage === 2 ? 1.03 : 1), bodyH, b.d * (stage === 3 ? 1.18 : stage === 2 ? 1.03 : 1));
  m.compose(p, q, s); townMeshes.body.setMatrixAt(i, m);
  townMeshes.body.setColorAt(i, new THREE.Color(b.bodyColor).multiplyScalar(stage === 3 ? .46 : stage === 2 ? .62 : stage === 1 ? .86 : 1));
  const avgSide = (b.w + b.d) / 2;
  const R = roofShape(b);
  e.set(tilt * 1.3, b.rot + (R.ridgeX ? 0 : Math.PI / 2), tilt * 1.5); q.setFromEuler(e);
  if (stage === 3) { p.set(b.x, -20, b.z); s.set(.001, .001, .001); }
  else { p.set(b.x, b.h * hK - .1 - (stage === 2 ? 1.6 : stage === 1 ? .3 : 0), b.z);
    s.set(R.len, R.rh * (stage === 2 ? .82 : 1), R.span); }
  m.compose(p, q, s); townMeshes.roof.setMatrixAt(i, m);
  townMeshes.roof.setColorAt(i, new THREE.Color(b.roofColor).multiplyScalar(stage === 3 ? .45 : stage === 2 ? .6 : stage === 1 ? .85 : 1));
  e.set(0, b.rot, tilt * 1.8); q.setFromEuler(e);
  if (stage === 3) { p.set(b.x, -20, b.z); s.set(.001, .001, .001); }
  else { p.set(b.x + b.w * .24, b.h * hK + 2.4 - (stage === 2 ? 1.6 : 0), b.z - b.d * .18); s.set(1, 1, 1); }
  m.compose(p, q, s); townMeshes.chimney.setMatrixAt(i, m);
  if (i % 3 === 0) {
    if (stage >= 2) { p.set(b.x, -20, b.z); s.set(.001, .001, .001); }
    else { p.set(b.x, b.h * hK - 4.5, b.z + b.d / 2 + .12); s.set(1, 1, 1); }
    m.compose(p, q, s); townMeshes.banner.setMatrixAt(i / 3, m);
  }
  for (const key of ['eave', 'awning']) { const mesh = townMeshes[key]; if (!mesh) continue;
    if (stage === 3) { const mm = new THREE.Matrix4().compose(V3(b.x, -20, b.z), new THREE.Quaternion(), V3(.001, .001, .001)); mesh.setMatrixAt(i, mm); }
    else { const fx = Math.sin(b.rot), fz = Math.cos(b.rot);
      if (key === 'eave') { e.set(tilt, b.rot, tilt); q.setFromEuler(e); p.set(b.x, b.h * hK - .2, b.z); s.set(b.w * 1.14, 1, b.d * 1.14); }
      else { e.set(.42 + tilt * 2, b.rot, tilt); q.setFromEuler(e); p.set(b.x + fx * (b.d / 2 + 1.1), Math.min(6.4, b.h * .34), b.z + fz * (b.d / 2 + 1.1)); s.set(b.w * .62, 1, 2.6); }
      m.compose(p, q, s); mesh.setMatrixAt(i, m); }
  }
  for (const mesh of [townMeshes.body, townMeshes.roof, townMeshes.chimney, townMeshes.banner, townMeshes.eave, townMeshes.awning]) {
    if (!mesh) continue;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
function buildingDebris(b, stage = 1, pullPoint = null, point = null, power = 1) {
  const collapsed = stage >= 3;
  const center = point ? V3(point.x, clamp(point.y || b.h * .55, 2, b.h * .9), point.z)
    : V3(b.x, Math.min(b.h * .62, 24), b.z);
  const mats = BUILDING_MATERIALS[b.type] || BUILDING_MATERIALS.mid;
  const n = Math.round((isPad ? 7 : 11) * (collapsed ? 1.9 : stage === 2 ? 1.35 : 1) * clamp(power, .6, 1.8));
  for (let i = 0; i < n; i++) {
    const [kind, color] = mats[i % mats.length];
    const pos = center.clone().add(V3(rand(-b.w / 3, b.w / 3), rand(-3, collapsed ? 9 : 5), rand(-b.d / 3, b.d / 3)));
    const vel = pullPoint
      ? pullPoint.clone().sub(pos).normalize().multiplyScalar(rand(16, 28)).add(V3(0, rand(4, 10), 0))
      : V3(rand(-15, 15) * power, rand(5, collapsed ? 22 : 14) * power, rand(-15, 15) * power);
    spawnDebris(pos, vel, kind, color, rand(.9, collapsed ? 2.7 : 1.8) * (kind === 'plank' ? 1.7 : 1), collapsed ? 3.4 : 2.4);
  }
  burst(center, 0xd8c8ae, collapsed ? 40 : stage === 2 ? 28 : 18, collapsed ? 13 : 9, 1.15, 2.2);   // 먼지
  burst(center.clone().add(V3(0, 3, 0)), 0xffffff, collapsed ? 26 : 12, 6, 1.25, 2.5);
}
function damageBuildings(point, radius, hits = 1, label = '큰 공격', pullPoint = null, opts = {}) {
  if (!point || hits <= 0) return { changed: 0, collapsed: 0, cracked: 0, tilted: 0 };
  let changed = 0, collapsed = 0, cracked = 0, tilted = 0;
  const power = clamp(opts.power ?? hits, .5, 2.2);   // 차징 위력 비례 파괴 범위/파편
  for (const b of buildings) {
    if (b.tower || b.destroyed) continue;
    const dx = Math.max(Math.abs(point.x - b.x) - b.w / 2, 0);
    const dz = Math.max(Math.abs(point.z - b.z) - b.d / 2, 0);
    if (Math.hypot(dx, dz) > radius) continue;
    const prevStage = b.damageStage;
    b.maxHp = b.maxHp || (b.type === 'long' || b.type === 'deep' ? 3 : 2);
    b.hp -= hits; changed++;
    if (b.hp <= 0) {
      b.destroyed = true; b.damageStage = 3; collapsed++;
      buildingDebris(b, 3, pullPoint, point, power);
      clearBuildingCracks(b);
      if (S.flyTarget && S.flyTarget.building === b) { S.flyTarget = null; S.wire = null; wireLine.visible = anchorMark.visible = false; }
      else if (S.wire && Math.abs(S.wire.x - b.x) <= b.w / 2 + 3 && Math.abs(S.wire.z - b.z) <= b.d / 2 + 3 && S.wire.y <= b.top + 6) { S.wire = null; wireLine.visible = anchorMark.visible = false; toast('🪝 걸었던 건물이 무너져 와이어가 풀렸어요', 1400); }
      if (S.rail && (S.rail.aBuilding === b || S.rail.bBuilding === b)) cancelRail(true);
      if (S.linkA === b) { S.linkA = null; selectMark.visible = false; }
    } else {
      const ratio = b.hp / b.maxHp;
      b.damageStage = ratio <= .45 ? 2 : 1;   // .109 1=균열 2=기울어짐/부분 붕괴
      if (b.damageStage > prevStage) { if (b.damageStage === 1) cracked++; else tilted++; buildingCrackFx(b, point); }
      buildingDebris(b, b.damageStage, pullPoint, point, power);
    }
    setBuildingVisual(b);
  }
  if (changed && opts.glow !== false) impactGlow(point, opts.glowColor || 0xffa04a, clamp(.7 + power * .55, .8, 1.9));
  if (collapsed) { mangaWord('쿠와아 !', true); toast(`🏚️ ${label}로 건물 ${collapsed}채 붕괴! 잔해가 날아갑니다`, 2200); S.shake = Math.max(S.shake, .95); vibrate([55, 35, 90]); }
  else if (tilted) toast(`🏚️ 건물이 기울어졌어요! 한 번 더 맞히면 무너져요`, 1700);
  else if (cracked) toast(`🏚️ 건물에 균열! 계속 맞히면 기울다 무너져요`, 1700);
  return { changed, collapsed, cracked, tilted };
}
function resetBuildings() {
  clearBuildingCracks();
  for (const d of debrisPool) { d.active = false; d.mesh.visible = false; }
  for (const b of buildings) {
    if (b.tower) continue;
    b.maxHp = b.maxHp || (b.type === 'long' || b.type === 'deep' ? 3 : 2);
    b.hp = b.maxHp; b.damageStage = 0; b.destroyed = false; b.ruin = false; setBuildingVisual(b);
  }
}

/* ---------- 플레이어: 작은 병사 + 쌍칼 + 가스통 ---------- */
function buildPlayer() {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const coat = capsuleMesh(.42, .85, mat(0x476b4f));
  coat.position.y = 1.05; coat.castShadow = !isPad; body.add(coat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.38, 14, 10), mat(0xf0c8a0));
  head.position.y = 1.92; body.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.4, 14, 8, 0, Math.PI * 2, 0, Math.PI * .55), mat(0x3b2a20));
  hair.position.y = 2.0; body.add(hair);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.35, 1, 4), new THREE.MeshStandardMaterial({ color: 0x2f6b46, side: THREE.DoubleSide, roughness: .9 }));
  cape.position.set(0, 1.15, -.48); cape.rotation.x = .28; body.add(cape);
  const tank = capsuleMesh(.24, .75, mat(0x8b98a3, .45));
  tank.position.set(0, 1.08, -.52); body.add(tank);
  const blades = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .52, 1.48, 0); body.add(arm);
    const a = capsuleMesh(.14, .62, mat(0x476b4f));
    a.position.y = -.38; arm.add(a);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.55, .22), mat(0xe8f4ff, .25));
    blade.position.set(0, -1.25, .08); blade.rotation.x = .18; arm.add(blade);
    arm.rotation.z = side * .45;
    blades.push(arm);
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = capsuleMesh(.16, .62, mat(0xe8e0cf));
    leg.position.set(side * .24, .38, 0); body.add(leg); legs.push(leg);
  }
  scene.add(root);
  return { root, body, blades, legs, cape, procedural: [coat, head, hair, ...legs] };
}
/* .112 실사 조사병: 머리 작고 팔다리 긴 사람 비율(약 7.5등신), 가죽 재킷·짙은 바지·장화·망토.
   관절(엉덩이·어깨) 기준으로 흔들리게 묶어 걸음·베기 모션이 그대로 맞아요. */
function buildPlayerReal() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const S_ = (c, r = .85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const skin = S_(0xd6a586, .7), jacket = S_(0x4f4b3e, .8), shirt = S_(0xd9d2c4, .9), pants = S_(0x3b3a3f, .9), boot = S_(0x231a14, .6), hairM = S_(0x2a1e16, .9), strap = S_(0x2b1d14, .7);
  const cap = (r, l, m, x, y, z, sx = 1, sz = 1) => { const g = capsuleMesh(r, l, m); g.position.set(x, y, z); g.scale.set(sx, 1, sz); return g; };
  const torso = cap(.21, .42, jacket, 0, 1.52, 0, 1.25, .82); body.add(torso);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, .12, 16), shirt); collar.position.y = 1.86; body.add(collar);
  const hips = cap(.19, .12, pants, 0, 1.08, 0, 1.15, .85); body.add(hips);
  for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.05, .62, .02), strap); st.position.set(sx * .12, 1.5, .2); st.rotation.z = sx * -.12; body.add(st); }   // 가슴 멜빵
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.25, .03, 6, 24), strap); belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, .86, 1); belt.position.y = 1.2; body.add(belt);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.075, .085, .14, 12), skin); neck.position.y = 1.93; body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.165, 20, 16), skin); head.scale.set(.92, 1.12, 1); head.position.y = 2.12; body.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), skin); jaw.scale.set(1, .8, 1); jaw.position.set(0, 2.03, .035); body.add(jaw);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.025, .07, 8), skin); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.11, .165); body.add(nose);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.178, 20, 12, 0, Math.PI * 2, 0, Math.PI * .58), hairM); hair.scale.set(.95, 1.05, 1.06); hair.position.set(0, 2.15, -.012); body.add(hair);
  for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.016, 8, 6), S_(0x1a1410, .4)); eye.position.set(sx * .055, 2.14, .148); body.add(eye); }
  const cg = new THREE.PlaneGeometry(.6, 1.15, 4, 10); cg.translate(0, -.65, 0);   // 망토: 어깨에 매달린 천, 아래로 갈수록 넓고 살짝 둥글게
  { const pa = cg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), w = 1 + (-y) * .35; pa.setX(i, x * w); pa.setZ(i, -Math.cos(x * 2.2) * .09); } cg.computeVertexNormals(); }
  const cape = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x52606e, side: THREE.DoubleSide, roughness: .95 }));
  cape.position.set(0, 1.86, -.2); cape.rotation.x = .28; body.add(cape);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(.17, 14, 10, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), cape.material); hood.rotation.x = -1.9; hood.position.set(0, 1.9, -.2); body.add(hood);
  const tank = cap(.1, .4, S_(0x9aa5ae, .35, .4), 0, 1.42, -.24); tank.rotation.x = .1; body.add(tank);   // 등 뒤 가스 실린더
  const blades = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .33, 1.74, 0); body.add(arm);
    const up = cap(.068, .3, jacket, 0, -.2, 0); arm.add(up);
    const fore = cap(.058, .28, jacket, 0, -.55, .03); arm.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.058, 10, 8), skin); hand.position.set(0, -.76, .04); arm.add(hand);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(.06, .16, .09), S_(0x3a3f45, .4, .7)); grip.position.set(0, -.8, .06); arm.add(grip);
    const bg = new THREE.BoxGeometry(.018, 1.3, .1); bg.translate(0, -.65, 0);   // 얇고 긴 칼날(끝이 비스듬히)
    { const pa = bg.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getY(i) < -1.29 && pa.getZ(i) > 0) pa.setY(i, -1.16); bg.computeVertexNormals(); }
    const blade = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0xdfe8f0, roughness: .22, metalness: .35, emissive: 0x2a3036 })); blade.position.set(0, -.86, .07); blade.rotation.x = .18; arm.add(blade);
    arm.rotation.z = side * .45; blades.push(arm);
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * .12, 1.04, 0); body.add(leg);
    leg.add(cap(.088, .38, pants, 0, -.25, 0));
    leg.add(cap(.072, .36, boot, 0, -.7, -.01));
    const toe = new THREE.Mesh(new THREE.BoxGeometry(.11, .08, .24), boot); toe.position.set(0, -.98, .06); leg.add(toe);
    legs.push(leg);
  }
  body.traverse((o) => { if (o.isMesh) o.castShadow = !isPad; });
  scene.add(root);
  return { root, body, blades, legs, cape, procedural: [torso, head, hair, ...legs], real: true };
}
// .113 거인 수호전 캐릭터: 'mine' = 내가 그린 뮤즈 신사(라인) 캐릭터, 'soldier' = 사람 비율 조사병. 기본은 내 캐릭터.
const TITAN_HERO = (() => { try { const q = new URLSearchParams(location.search).get('hero'); if (q === 'mine' || q === 'soldier') return q; return localStorage.getItem('titan-hero') === 'soldier' ? 'soldier' : 'mine'; } catch (e) { return 'mine'; } })();
const SOLDIER = REAL && TITAN_HERO === 'soldier';
const LINE_HERO = REAL ? TITAN_HERO === 'mine' : charStyle() === 'line';
const playerMesh = SOLDIER ? buildPlayerReal() : buildPlayer();
if (REAL) {   // .110 입체기동 장비: 허리 양쪽 가스통·칼집·벨트 (캐릭터 모델 위에 항상 보이게)
  const rig = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xa3abb3, metalness: .85, roughness: .32 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x3a281c, roughness: .8 });
  const W = playerMesh.real ? .62 : 1, Y = playerMesh.real ? 1.16 : .98;   // .112 사람 비율 몸에 맞춰 장비 크기·높이 조정
  if (!playerMesh.real) { const belt = new THREE.Mesh(new THREE.TorusGeometry(.4, .045, 6, 24), leather); belt.rotation.x = Math.PI / 2; belt.position.y = 1.0; rig.add(belt); }
  for (const side of [-1, 1]) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(.12 * W, .12 * W, .7 * W, 12), metal); can.rotation.x = Math.PI / 2; can.position.set(side * .47 * W, Y, -.18 * W); rig.add(can);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.12 * W, 10, 8), metal); cap.position.set(side * .47 * W, Y, -.53 * W); rig.add(cap);
    const box = new THREE.Mesh(new THREE.BoxGeometry(.13 * W, .24 * W, .62 * W), new THREE.MeshStandardMaterial({ color: 0x4a4f55, metalness: .5, roughness: .5 })); box.position.set(side * .5 * W, Y - .24 * W, .02); rig.add(box);
  }
  const gear = new THREE.Mesh(new THREE.CylinderGeometry(.16 * W, .16 * W, .14 * W, 14), metal); gear.rotation.x = Math.PI / 2; gear.position.set(0, Y, -.42 * W + (playerMesh.real ? .12 : 0)); rig.add(gear);
  rig.traverse((o) => { if (o.isMesh) o.castShadow = !isPad; });
  playerMesh.body.add(rig); playerMesh.rig = rig;
}
if (LINE_HERO) {   // ✏️ 라인 졸라맨 + 쌍칼 유지, 망토·가스통은 그대로
  const prof = (() => { try { return { cls: 'mage', color: 0, ...JSON.parse(localStorage.getItem('farm-v5-profile') || '{}') }; } catch (e) { return { cls: 'mage', color: 0 }; } })();
  const PAL = [0xffd34d, 0xff8fb8, 0x7fd0ff, 0x8fe08a, 0xb99cff, 0xff9f5a];
  const line = createLineHero(THREE, PAL[(prof.color | 0) % PAL.length], prof.cls, 1.25);
  playerMesh.procedural.forEach((o) => { o.visible = false; });
  playerMesh.body.add(line); playerMesh.line = line;
}
/* 기본 팟 게임 캐릭터 동기화: 같은 PLAYER_FBX·직업·색(profile)을 그대로 가져와요.
   로딩 실패 시 위 절차적 병사로 자동 대체돼 게임이 멈추지 않아요. */
(function loadFarmCharacter() {
  if (REAL) return;   // .113 실사 모드는 내 캐릭터(라인) 또는 조사병 / .112 실사 모드는 직업·캐릭터 모습 설정과 상관없이 늘 같은 조사병(입체기동 장비)으로 나와요
  if (charStyle() === 'line') return;   // 라인 모드에서는 모델을 안 불러와 가볍게
  const profile = (() => { try { return { cls: 'mage', color: 0, ...JSON.parse(localStorage.getItem('farm-v5-profile') || '{}') }; } catch (e) { return { cls: 'mage', color: 0 }; } })();
  const PAL = [0xffd34d, 0xff8fb8, 0x7fd0ff, 0x8fe08a, 0xb99cff, 0xff9f5a];
  const pal = new THREE.Color(PAL[(profile.color | 0) % PAL.length]);
  setTimeout(() => {
    try {
      if (!window.PLAYER_FBX || !THREE.FBXLoader) return;
      const bin = atob(window.PLAYER_FBX), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const obj = new THREE.FBXLoader().parse(u.buffer, '../assets/player_tex/');
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const sc = 2.25 / Math.max(size.x, size.y, size.z, .001);
      obj.scale.multiplyScalar(sc);
      obj.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
      const farm = new THREE.Group(); farm.add(obj); farm.position.y = .02;
      const tint = new THREE.Color(1, 1, 1).lerp(pal, .72);
      farm.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = !isPad; o.frustumCulled = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        o.material = mats.map((m) => { const c = m.clone(); if (c.color) c.color.multiply(tint); c.side = THREE.DoubleSide; return c; });
        if (!Array.isArray(o.material) || o.material.length === 1) o.material = o.material[0];
      });
      // 직업 장비(팟 게임 gear 축약) + 거인 방어 망토/가스통/쌍칼은 함께 유지
      const gearMat = mat(profile.cls === 'mage' ? 0x4b3f9e : profile.cls === 'archer' ? 0x3f7d3a : 0xc9d3df);
      if (profile.cls === 'mage') {
        const hat = new THREE.Mesh(new THREE.ConeGeometry(.58, 1.15, 12), gearMat); hat.position.y = 2.72; farm.add(hat);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .09, 14), gearMat); brim.position.y = 2.18; farm.add(brim);
      } else if (profile.cls === 'archer') {
        const hood = new THREE.Mesh(new THREE.SphereGeometry(.52, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), gearMat); hood.position.y = 2.22; farm.add(hood);
        if (window.ANTLERS_FBX) {
          try {
            const ab = atob(window.ANTLERS_FBX), au = new Uint8Array(ab.length);
            for (let i = 0; i < ab.length; i++) au[i] = ab.charCodeAt(i);
            const ant = new THREE.FBXLoader().parse(au.buffer, '');
            ant.scale.setScalar(1.5); ant.position.y = 2.45; farm.add(ant);
          } catch (e) {}
        }
      } else {
        const helm = new THREE.Mesh(new THREE.SphereGeometry(.54, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), gearMat); helm.position.y = 2.24; farm.add(helm);
        const plume = new THREE.Mesh(new THREE.ConeGeometry(.14, .55, 6), mat(0xe05a4f)); plume.position.y = 2.82; farm.add(plume);
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(.62, .76, 28), new THREE.MeshBasicMaterial({ color: pal, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = .05; farm.add(ring);
      playerMesh.procedural.forEach((o) => { o.visible = false; });
      playerMesh.body.add(farm);
      playerMesh.farm = farm;
      playerMesh.profile = profile;
    } catch (e) { /* 절차적 캐릭터 유지 */ }
  }, 60);
})();

/* 와이어 두 줄 — 직선이 아니라 장력에 따라 처지고 흔들리는 곡선(각 9구간) */
const WIRE_SEG = 18;   // v93 베를레 로프 구간
const wireGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: WIRE_SEG * 4 }, () => V3()));
const wireLine = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x2b2b2b, transparent: true, opacity: .9 }));
wireLine.frustumCulled = false; wireLine.visible = false; scene.add(wireLine);
const anchorMark = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), flat(0xffdd55));
/* 🪢 v93 스파이더맨식 와이어: 베를레 로프 시뮬레이션 — 줄이 실제로 휘고 늦게 따라와요.
   양끝(허리·앵커)은 고정, 중간 마디는 중력·관성·조향 입력에 밀려 곡선이 생겨요. */
const rope = { pts: [], prev: [], anchor: null };
function ropeReset(hip, anchor) {
  rope.pts = []; rope.prev = []; rope.anchor = anchor.clone();
  for (let i = 0; i <= WIRE_SEG; i++) { const pt = hip.clone().lerp(anchor, i / WIRE_SEG);
    pt.y -= Math.sin(i / WIRE_SEG * Math.PI) * hip.distanceTo(anchor) * .06; rope.pts.push(pt); rope.prev.push(pt.clone()); }
}
function ropeStep(dt, hip, anchor, steer, restLen) {
  if (!rope.pts.length || !rope.anchor || rope.anchor.distanceTo(anchor) > 2.5) ropeReset(hip, anchor);
  const sub = 2, h = Math.min(dt, .033) / sub;
  for (let step = 0; step < sub; step++) {
    for (let i = 1; i < WIRE_SEG; i++) {
      const pt = rope.pts[i], pr = rope.prev[i];
      const vx = (pt.x - pr.x) * .94, vy = (pt.y - pr.y) * .94, vz = (pt.z - pr.z) * .94;
      pr.copy(pt);
      const w = Math.sin(i / WIRE_SEG * Math.PI);   // 가운데가 가장 많이 휘어요
      pt.x += vx + steer.x * w * h * h; pt.y += vy + (-21 + steer.y * w) * h * h; pt.z += vz + steer.z * w * h * h;
    }
    rope.pts[0].copy(hip); rope.prev[0].copy(hip);
    rope.pts[WIRE_SEG].copy(anchor); rope.prev[WIRE_SEG].copy(anchor);
    const segLen = Math.max(.2, restLen / WIRE_SEG);
    for (let it = 0; it < 3; it++) {
      rope.pts[0].copy(hip); rope.pts[WIRE_SEG].copy(anchor);
      for (let i = 0; i < WIRE_SEG; i++) {
        const a = rope.pts[i], b = rope.pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const d = Math.max(.0001, Math.hypot(dx, dy, dz)), diff = (d - segLen) / d;
        const wa = i === 0 ? 0 : .5, wb = i + 1 === WIRE_SEG ? 0 : .5, tot = wa + wb || 1;
        a.x += dx * diff * (wa / tot); a.y += dy * diff * (wa / tot); a.z += dz * diff * (wa / tot);
        b.x -= dx * diff * (wb / tot); b.y -= dy * diff * (wb / tot); b.z -= dz * diff * (wb / tot);
      }
    }
  }
  // 줄이 얼마나 휘었는지 (직선 대비 가운데 처짐) — 테스트·체감 지표
  const mid = rope.pts[WIRE_SEG >> 1], straight = hip.clone().lerp(anchor, .5);
  S.wireBend = +mid.distanceTo(straight).toFixed(2);
}
anchorMark.visible = false; scene.add(anchorMark);

/* ---------- 거인: 절차적 몸 + 붉은 목덜미 약점 ---------- */
const titans = [];
/* .106 성벽 돌파: 거인이 벽 밖에서 와서 벽 구간을 부수고 들어와 보석을 노려요 */
let wallHp = new Array(72).fill(3), wallBroken = new Array(72).fill(false);
/* .112 성벽 돌파 연출: 부서진 구간은 V자로 깨진 돌기둥(노치) + 무너진 돌무더기 + 날아가는 돌덩이·먼지로 바꿔요.
   가운데 구간은 낮은 잔해만, 양옆 구간은 안쪽으로 갈수록 낮아지는 들쭉날쭉한 단면이 남아 '틈'이 생겨요. */
const breachGroup = new THREE.Group(); scene.add(breachGroup); townMeshes.breachGroup = breachGroup;   // 벽 높이 테마와 같이 늘어나요
const rubbleGroup = new THREE.Group(); scene.add(rubbleGroup);
const breachAnims = [];
let wallPartial = new Array(72).fill(0);   // 0 멀쩡, 1 노치(옆 구간), 2 붕괴(가운데)
function mergeGeos(list) {   // 비인덱스 위치/uv만 합쳐요(구버전 three라 BufferGeometryUtils가 없어요)
  let n = 0; const ps = list.map((g) => { const gg = g.index ? g.toNonIndexed() : g; n += gg.attributes.position.count; return gg; });
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of ps) { pos.set(g.attributes.position.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.computeVertexNormals(); return out;
}
function notchGeo(profile, seed) {   // 26m 구간을 2.6m 돌기둥 10개로 쪼개 높이를 profile(0~1)로, 꼭대기는 깨진 듯 들쭉날쭉
  let sd = seed * 9301 + 49297; const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  const cols = [];
  for (let c = 0; c < 10; c++) {
    const u = (c + .5) / 10, h = Math.max(3, profile(u) * (0.82 + r() * .3));
    const g = new THREE.BoxGeometry(2.75, h, 7 + r() * .8, 1, 2, 1).toNonIndexed(); const pa = g.attributes.position, ua = g.attributes.uv;
    const x0 = -13 + (c + .5) * 2.6, zj = (r() - .5) * 1.2;
    for (let i = 0; i < pa.count; i++) {
      let x = pa.getX(i) + x0, y = pa.getY(i) + h / 2, z = pa.getZ(i) + zj;
      if (y > h - .01) { y += (r() - .5) * Math.min(7, h * .4); x += (r() - .5) * 1.1; z += (r() - .5) * 1.4; }   // 깨진 윗면
      pa.setXYZ(i, x, y, z); ua.setXY(i, (x + 13) / 26 + (Math.abs(z) > 3 ? 0 : y / 120 * .2), y / 120);
    }
    cols.push(g);
  }
  return mergeGeos(cols);
}
let _rubbleGeo = null;
function rubbleGeo() {   // 돌무더기 하나(덩어리 40개 합친 한 메시) — 모든 돌파 지점이 같이 써요
  if (_rubbleGeo) return _rubbleGeo;
  let sd = 77; const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  const parts = [];
  for (let i = 0; i < (isPad ? 34 : 46); i++) {
    const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed(); const pa = g.attributes.position;
    const sx = 2 + r() * 5, sy = 1.2 + r() * 3.4, sz = 2 + r() * 4.5;
    const x = (r() - .5) * 40, z = (r() - .5) * 26, d = Math.min(1, Math.hypot(x / 22, z / 15)), y = (1 - d) * (4 + r() * 7);
    const ry = r() * 6, c = Math.cos(ry), sn = Math.sin(ry);
    const uv = new Float32Array(pa.count * 2);
    for (let k = 0; k < pa.count; k++) {
      const jx = pa.getX(k) * sx * (0.8 + r() * .4), jy = pa.getY(k) * sy, jz = pa.getZ(k) * sz * (0.8 + r() * .4);
      const X = jx * c - jz * sn + x, Z = jx * sn + jz * c + z, Y = Math.max(-.5, jy + y);
      pa.setXYZ(k, X, Y, Z); uv[k * 2] = X / 26; uv[k * 2 + 1] = (Y + Z) / 60;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); parts.push(g);
  }
  return (_rubbleGeo = mergeGeos(parts));
}
function wallSegM(idx) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), a = idx / 72 * Math.PI * 2; q.setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0)); return { m, q, a }; }
function setWallInst(idx, show) {   // 벽 본체·띠·턱 인스턴스 보이기/숨기기
  const { m, q, a } = wallSegM(idx), P = (y) => V3(Math.cos(a) * (WORLD - 8), y, Math.sin(a) * (WORLD - 8));
  const put = (mesh, i, y, sy) => { if (!mesh) return; m.compose(show ? P(y) : P(-400), q, V3(1, show ? sy : .001, 1)); mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; };
  put(townMeshes.wall, idx, 60, idx % 18 === 0 ? .25 : 1); put(townMeshes.wallBand, idx, 120.8, 1);
  put(townMeshes.wallLedge, idx * 2, 40, 1); put(townMeshes.wallLedge, idx * 2 + 1, 80, 1);
}
function setButtress(i, sy) { const mesh = townMeshes.wallButtress; if (!mesh) return; const m = new THREE.Matrix4(), ja = i / 72 * Math.PI * 2 + Math.PI / 72;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ja + Math.PI / 2, 0));
  m.compose(V3(Math.cos(ja) * (WORLD - 8), 60 * sy, Math.sin(ja) * (WORLD - 8)), q, V3(1, Math.max(.001, sy), 1)); mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; }
function breakSegmentVisual(idx, kind) {   // kind 2=가운데 붕괴, 1=왼쪽 단면(오른쪽으로 낮아짐), -1=오른쪽 단면
  idx = ((idx % 72) + 72) % 72;
  const prev = wallPartial[idx]; if (prev === 2 || (prev && kind !== 2)) return;
  if (prev && breachGroup.getObjectByName('notch' + idx)) breachGroup.remove(breachGroup.getObjectByName('notch' + idx));
  wallPartial[idx] = kind === 2 ? 2 : 1; setWallInst(idx, false);
  const { a } = wallSegM(idx), gate = idx % 18 === 0, full = gate ? 30 : 120;
  const prof = kind === 2 ? (u) => 5 + Math.abs(u - .5) * 14 : kind === 1 ? (u) => full * Math.pow(1 - u, .7) * .95 + 6 : (u) => full * Math.pow(u, .7) * .95 + 6;
  const mesh = new THREE.Mesh(notchGeo(prof, idx * 7 + (kind + 3)), townMeshes.wall.material);
  mesh.name = 'notch' + idx; mesh.castShadow = mesh.receiveShadow = !isPad;
  mesh.position.set(Math.cos(a) * (WORLD - 8), 0, Math.sin(a) * (WORLD - 8)); mesh.rotation.y = -a + Math.PI / 2;
  breachGroup.add(mesh);
  if (kind === 2) { setButtress(idx, .06); setButtress((idx + 71) % 72, .06); }
  else setButtress(kind === 1 ? idx : (idx + 71) % 72, .35);
}
function wallBreakFx(idx, at, big) {   // 돌덩이가 안쪽으로 쏟아지고, 먼지가 벽 높이만큼 피어올라요
  const a = idx / 72 * Math.PI * 2, inward = V3(-Math.cos(a), 0, -Math.sin(a)), tang = V3(-Math.sin(a), 0, Math.cos(a));
  const base = V3(Math.cos(a) * (WORLD - 8), 0, Math.sin(a) * (WORLD - 8));
  const nChunk = (isPad ? 22 : 34) * (big ? 1.4 : 1);
  for (let i = 0; i < nChunk; i++) {
    const p = base.clone().addScaledVector(tang, rand(-20, 20)).add(V3(0, rand(10, 110), 0));
    const v = inward.clone().multiplyScalar(rand(8, 30)).addScaledVector(tang, rand(-8, 8)).add(V3(0, rand(-2, 10), 0));
    spawnDebris(p, v, 'chunk', [0x9a8e7c, 0x857a6a, 0xb0a490][i % 3], rand(1.6, big ? 6.5 : 4.6), rand(5, 8));
  }
  if (REAL) for (let h = 8; h <= 110; h += isPad ? 22 : 14) smoke.burst(base.clone().addScaledVector(inward, 6).add(V3(0, h, 0)), isPad ? 6 : 10,
    { vel: inward.clone().multiplyScalar(5).add(V3(0, 2, 0)), spread: 14, size: 14 + h * .08, grow: 4.5, life: 4.5, alpha: .42, rise: 1.4, drag: .7, color: 0xb9ab95 });
  burst(base.clone().add(V3(0, 30, 0)), 0xcbb59a, 44, 18, 1.3, 3.4);
  // 돌무더기: 땅에서 밀려 올라오듯 커져요
  const rub = new THREE.Mesh(rubbleGeo(), townMeshes.wall.material); rub.name = 'rubble' + idx;
  rub.position.copy(base).addScaledVector(inward, 6); rub.rotation.y = -a + Math.PI / 2; rub.scale.set(big ? 1.4 : 1, .01, big ? 1.4 : 1);
  rub.receiveShadow = true; rubbleGroup.add(rub); breachAnims.push({ o: rub, t: 0, dur: 1.1, sy: big ? 1.3 : 1 });
  const d = camera.position.distanceTo(base); S.shake = Math.max(S.shake, clamp(2.6 - d / 260, .5, 2.4)); S.cameraKick = Math.max(S.cameraKick || 0, d < 300 ? .5 : .2);
  try { Sfx.fall && Sfx.fall(clamp(1.6 - d / 500, .4, 1.4)); } catch (e) {}
}
function tickBreach(dt) {
  for (let i = breachAnims.length - 1; i >= 0; i--) { const b = breachAnims[i]; b.t += dt; const k = clamp(b.t / b.dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
    b.o.scale.y = Math.max(.01, e * b.sy); if (k >= 1) breachAnims.splice(i, 1); }
}
function damageWallSegment(idx, power, at, wide = false) {
  if (wallBroken[idx]) return true;
  wallHp[idx] -= power;
  burst(at.clone().add(V3(0,18,0)), 0xd8c8ae, 22, 11, 1, 2.4); S.shake = Math.max(S.shake,.8);
  { const a = idx / 72 * Math.PI * 2, inward = V3(-Math.cos(a), 0, -Math.sin(a));   // 때릴 때마다 벽돌이 떨어지고 먼지가 일어요
    for (let i = 0; i < (isPad ? 5 : 8); i++) spawnDebris(at.clone().add(V3(rand(-10, 10), rand(20, 70), 0)), inward.clone().multiplyScalar(rand(3, 10)).add(V3(0, rand(0, 4), 0)), 'chunk', 0x968a78, rand(1, 2.4), 4);
    if (REAL) steamAt(at.clone().addScaledVector(inward, 4).add(V3(0, 26, 0)), isPad ? 6 : 10, 9, 3, .3, 1.5); }
  if (wallHp[idx] > 0) { toast(`🧱 거인이 성벽을 때리고 있어요! 벽 내구 ${Math.max(0,wallHp[idx])}`,1700); return false; }
  wallBroken[idx]=true; wallHp[idx] = 0;
  breakSegmentVisual(idx, 2); breakSegmentVisual(idx - 1, 1); breakSegmentVisual(idx + 1, -1);
  if (wide) { wallBroken[(idx + 71) % 72] = wallBroken[(idx + 1) % 72] = true;
    breakSegmentVisual(idx - 1, 2); breakSegmentVisual(idx + 1, 2); breakSegmentVisual(idx - 2, 1); breakSegmentVisual(idx + 2, -1); }
  wallBreakFx(idx, at, wide);
  if (wide) { wallBreakFx((idx + 71) % 72, at, false); wallBreakFx((idx + 1) % 72, at, false); }
  mangaWord('콰아앙 !',true); vibrate([70,40,90]);
  toast('💥 성벽이 무너졌어요! 뚫린 틈으로 거인들이 몰려옵니다!',2800);
  return true;
}
/* 열린 틈 찾기: 같은 방향에서 오는 거인은 이미 뚫린 틈으로 줄지어 들어와요 */
function openBreachNear(a, maxDa = .6) {
  let best = -1, bd = maxDa;
  for (let i = 0; i < 72; i++) if (wallBroken[i]) { let d = Math.abs(i / 72 * Math.PI * 2 - a) % (Math.PI * 2); d = Math.min(d, Math.PI * 2 - d); if (d < bd) { bd = d; best = i; } }
  return best;
}
function anyBreach() { return wallBroken.some(Boolean); }
function resetWall() { wallHp=new Array(72).fill(3); wallBroken=new Array(72).fill(false); wallPartial=new Array(72).fill(0);
  while (breachGroup.children.length) { const c = breachGroup.children.pop(); c.geometry.dispose(); }
  while (rubbleGroup.children.length) rubbleGroup.children.pop();
  breachAnims.length = 0;
  for (let i = 0; i < 72; i++) { setWallInst(i, true); setButtress(i, 1); }
}
/* .106 큰 새: 날개폭 14~22m 새 7마리가 성벽 위를 선회(절차 생성, 파일 0) */
const bigBirds=[];
function buildBigBirds(){ if(bigBirds.length) return;
  if (REAL) {   // .112 실사: 깃털 끝이 갈라진 날개 실루엣, 매끈한 몸, 갈색 맹금 색
    const P = birdParts(THREE), bodyM = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: .95 }),
      wingM = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, emissive: 0x1c1610, roughness: .95, side: THREE.DoubleSide }), headM = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: .9 });
    for (let i = 0; i < 7; i++) { const g = new THREE.Group();
      g.add(new THREE.Mesh(P.body, bodyM));
      const head = new THREE.Mesh(P.head, headM); head.position.set(0, .3, 2.1); g.add(head);
      const beak = new THREE.Mesh(P.beak, new THREE.MeshStandardMaterial({ color: 0xc89a3a, roughness: .6 })); beak.position.set(0, .2, 2.75); g.add(beak);
      const wings = [];
      for (const side of [-1, 1]) { const w = new THREE.Group(); w.position.set(side * .45, .25, .5);
        const wm = new THREE.Mesh(P.wg, wingM); wm.scale.set(side * .74, 1, .9); w.add(wm); g.add(w); wings.push(w); }
      const tail = new THREE.Mesh(P.tg, wingM); tail.position.set(0, .05, -1.7); g.add(tail);
      const sc = (1.15 + (i % 3) * .35) * 10; g.scale.setScalar(sc); scene.add(g);
      bigBirds.push({ g, wings, r: 240 + i * 36, h: 172 + (i % 4) * 30, sp: (.011 + i * .0016) * (i % 2 ? 1 : -1), ph: i * 1.7 }); }
    return;
  }
  const bodyM=mat(0x3a4a5a,.9), wingM=new THREE.MeshStandardMaterial({color:0x54687c,roughness:.9,side:THREE.DoubleSide});
  for(let i=0;i<7;i++){ const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.SphereGeometry(1.1,12,9),bodyM); body.scale.set(.8,.7,2.2); g.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.62,10,8),bodyM); head.position.set(0,.35,2.3); g.add(head);
    const beak=new THREE.Mesh(new THREE.ConeGeometry(.28,1.5,7),mat(0xe8a33a,.7)); beak.rotation.x=Math.PI/2; beak.position.set(0,.3,3.4); g.add(beak);
    const wings=[];
    for(const side of[-1,1]){ const w=new THREE.Group(); w.position.set(side*.7,.35,0);
      const wm=new THREE.Mesh(new THREE.PlaneGeometry(7.5,2.1,4,1),wingM);
      const pa=wm.geometry.attributes.position; for(let k=0;k<pa.count;k++){ const x=pa.getX(k); pa.setY(k,pa.getY(k)*(1-Math.abs(x)/9)); }
      wm.rotation.x=-Math.PI/2; wm.position.x=side*3.9; w.add(wm); g.add(w); wings.push(w); }
    const tail=new THREE.Mesh(new THREE.PlaneGeometry(2.2,2.6),wingM); tail.rotation.x=-Math.PI/2; tail.position.z=-2.7; g.add(tail);
    const sc=(1.15+(i%3)*.35)*10; g.scale.setScalar(sc); scene.add(g); // .108 날아다니는 몬스터(큰 새) 10배
    bigBirds.push({g,wings,r:240+i*36,h:172+(i%4)*30,sp:(.011+i*.0016)*(i%2?1:-1),ph:i*1.7}); }
}
function tickBigBirds(nowMs){ buildBigBirds(); const t=nowMs/1000;
  for(const b of bigBirds){ const a=t*b.sp+b.ph;
    b.g.position.set(Math.cos(a)*b.r,b.h+Math.sin(t*.22+b.ph)*14,Math.sin(a)*b.r);
    b.g.rotation.y=-a+(b.sp>0?0:Math.PI); b.g.rotation.z=(b.sp>0?-1:1)*.18;
    const flap=Math.sin(t*.85+b.ph*3)*.34; b.wings[0].rotation.z=flap; b.wings[1].rotation.z=-flap; } // 거대해서 날갯짓은 느리게
}
let _skinTex = null;
function titanSkinTex() {   // v93 거인 피부: 얼룩·핏줄·잔주름 (캔버스 1장 공유, 파일 0)
  if (_skinTex) return _skinTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'); g.fillStyle = '#57463e'; // v95 검은 바위 거인: 어두운 암석 바탕 g.fillRect(0, 0, 256, 256);
  let sd = 987654; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  for (let i = 0; i < 1100; i++) { g.fillStyle = `rgba(${120 + rnd() * 90 | 0},${70 + rnd() * 55 | 0},${45 + rnd() * 40 | 0},${.06 + rnd() * .13})`;
    g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 3 + rnd() * 20, 2 + rnd() * 9, rnd() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(255,${90 + rnd() * 70 | 0},24,${.35 + rnd() * .45})`; // v95 용암 균열 g.lineWidth = .8 + rnd() * 1.8;
    g.beginPath(); let x = rnd() * 256, y = rnd() * 256; g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (rnd() - .5) * 46; y += (rnd() - .3) * 34; g.lineTo(x, y); } g.stroke(); }   // 핏줄
  for (let i = 0; i < 130; i++) { g.strokeStyle = `rgba(90,58,40,${.10 + rnd() * .16})`; g.lineWidth = 1;
    const x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + 4, x + 30, y - 2); g.stroke(); }   // 주름
  _skinTex = new THREE.CanvasTexture(cv); _skinTex.wrapS = _skinTex.wrapT = THREE.RepeatWrapping; _skinTex.anisotropy = 4;
  return _skinTex;
}
function buildTitan(scale = 1, kind = 0) {
  if (REAL) return buildRealTitan(THREE, scene, scale, kind, { isPad });   // .110 실사 살 거인
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ map: titanSkinTex(), color: [0xb9a294, 0xa58d7e, 0xc2aa96, 0x94867c][kind % 4], roughness: .96 }); // v93 얼룩·핏줄 피부 질감
  const dark = mat(0x4a3428, 1);
  const H = 17 * scale;
  const hips = new THREE.Mesh(new THREE.SphereGeometry(2.5 * scale, 20, 14), skin); hips.scale.set(1.08, .92, .82); hips.position.y = H * .48; root.add(hips);
  const torso = capsuleMesh(2.55 * scale, 4.8 * scale, skin);
  torso.position.y = H * .68; torso.scale.z = .72; torso.rotation.x = .16; // 앞으로 굽은 위협 자세 torso.castShadow = !isPad; root.add(torso);
  const head = new THREE.Group(); head.position.y = H * .94; root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1.85 * scale, 24, 18), skin);
  skull.scale.set(.88, 1.08, .95); skull.castShadow = !isPad; head.add(skull);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(1.15 * scale, 18, 12), skin);   // v93 각진 턱 → 둥근 턱
  jaw.scale.set(.95, .55, .85); jaw.position.set(0, -1.3 * scale, .5 * scale); head.add(jaw);
  for (const side of [-1, 1]) { const cheek = new THREE.Mesh(new THREE.SphereGeometry(.62 * scale, 14, 10), skin);
    cheek.scale.set(.8, 1, .7); cheek.position.set(side * 1.05 * scale, -.55 * scale, 1.05 * scale); head.add(cheek); }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.9 * scale, .62 * scale, .18 * scale), flat(0x2a0d0d));
  mouth.position.set(0, -.82 * scale, 1.62 * scale); head.add(mouth);
  for (let i = 0; i < 7; i++) { // 들쭉날쭉한 이빨
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(.13 * scale, (i % 2 ? .62 : .42) * scale, 5), flat(0xf5ead2));
    tooth.position.set((-0.78 + i * .26) * scale, -.98 * scale, 1.74 * scale); tooth.rotation.x = Math.PI; head.add(tooth);
    const tooth2 = tooth.clone(); tooth2.position.y = -.66 * scale; tooth2.rotation.x = 0; tooth2.scale.y = .7; head.add(tooth2);
  }
  for (const side of [-1, 1]) { // 찡그린 눈썹
    const brow = capsuleMesh(.16 * scale, .72 * scale, dark);   // v93 둥근 눈썹
    brow.position.set(side * .62 * scale, .72 * scale, 1.66 * scale); brow.rotation.z = Math.PI / 2 + side * -.5; head.add(brow);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.30 * scale, 10, 8), flat(0xff1a1a)); // 항상 붉게 빛나는 눈
    eye.position.set(side * .62 * scale, .25 * scale, 1.62 * scale); head.add(eye);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.55 * scale, 14, 10), skin);   // v93 뾰족 귀 → 둥근 귀
    ear.scale.set(.45, 1.25, .8); ear.position.set(side * 1.68 * scale, .1 * scale, 0); ear.rotation.z = side * -.35; head.add(ear);
  }
  const hair = new THREE.Mesh(new THREE.SphereGeometry(1.92 * scale, 14, 8, 0, Math.PI * 2, 0, Math.PI * .48), dark);
  hair.position.y = .28 * scale; head.add(hair);
  // v95 태양 머리: 머리 뒤 불타는 태양 원반+광선 (릴스 보스 원리만 재해석, 원본 에셋 없음)
  const sun = new THREE.Group(); sun.position.set(0, .35 * scale, -.85 * scale); head.add(sun);
  const sunCore = new THREE.Mesh(new THREE.CircleGeometry(2.35 * scale, 36),
    new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: .92, side: THREE.DoubleSide, depthWrite: false }));
  sun.add(sunCore);
  const sunInner = new THREE.Mesh(new THREE.CircleGeometry(1.55 * scale, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .95, side: THREE.DoubleSide, depthWrite: false }));
  sunInner.position.z = .04 * scale; sun.add(sunInner);
  const sunRays = new THREE.Group(); sun.add(sunRays);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(.30 * scale, (i % 2 ? 1.5 : 2.2) * scale, 5), flat(i % 2 ? 0xff7a1a : 0xffc83a));
    ray.position.set(Math.cos(a) * 2.95 * scale, Math.sin(a) * 2.95 * scale, -.05 * scale);
    ray.rotation.z = a - Math.PI / 2; sunRays.add(ray);
  }
  const nape = new THREE.Mesh(new THREE.SphereGeometry(1.15 * scale, 18, 12),   // v93 둥근 목덜미 약점
    new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: .92 }));
  nape.scale.set(1.05, .55, .35);
  nape.position.set(0, -.72 * scale, -1.72 * scale); head.add(nape);
  for (let i = 0; i < 3; i++) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry((2.35 - i * .28) * scale, .10 * scale, 5, 22), mat(0x9b4a3a, 1));
    stripe.position.y = H * (.60 + i * .09); stripe.rotation.x = Math.PI / 2; stripe.scale.z = .72; root.add(stripe);
  }
  for (const side of [-1, 1]) { const pec = new THREE.Mesh(new THREE.SphereGeometry(1.35 * scale, 16, 12), skin);
    pec.scale.set(1, .78, .55); pec.position.set(side * 1.25 * scale, H * .745, 1.55 * scale); root.add(pec); }   // v93 가슴 근육
  const belly = new THREE.Mesh(new THREE.SphereGeometry(2.05 * scale, 18, 14), skin);
  belly.scale.set(1.02, 1.1, .78); belly.position.set(0, H * .575, .55 * scale); root.add(belly);
  const napeRing = new THREE.Mesh(new THREE.TorusGeometry(1.55 * scale, .09 * scale, 6, 28), flat(0xffdd55));
  napeRing.position.copy(nape.position); napeRing.position.z -= .18 * scale; head.add(napeRing);

  // 더 무서운 몸: 드러난 갈비뼈·등뼈 가시·어깨 뿔·가슴 붉은 균열·긴 머리칼
  const bone = mat(0xe8dcc4, .75);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry((2.75 - i * .22) * scale, .13 * scale, 6, 24, Math.PI * 1.15), bone);
    rib.position.y = H * (.60 + i * .065); rib.rotation.set(Math.PI / 2, 0, Math.PI * .92); rib.scale.z = .72; root.add(rib);
  }
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(.34 * scale, (1.7 - i * .14) * scale, 6), bone);
    spike.position.set(0, H * (.86 - i * .075), -(2.15 - i * .12) * scale); spike.rotation.x = -.85; root.add(spike);
  }
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.5 * scale, 2.6 * scale, 7), bone);
    horn.position.set(side * 3.25 * scale, H * .83, 0); horn.rotation.z = side * -1.05; root.add(horn);
    for (let i = 0; i < 3; i++) { // 얼굴 옆으로 늘어진 머리칼
      const strand = new THREE.Mesh(new THREE.ConeGeometry(.30 * scale, (2.6 + i * .5) * scale, 6), dark);
      strand.position.set(side * (1.55 + i * .22) * scale, -.9 * scale, (.5 - i * .45) * scale);
      strand.rotation.x = Math.PI; strand.rotation.z = side * .12; head.add(strand);
    }
    const socket = new THREE.Mesh(new THREE.SphereGeometry(.46 * scale, 10, 8), flat(0x180606));
    socket.position.set(side * .62 * scale, .25 * scale, 1.52 * scale); head.add(socket);
  }
  for (let i = 0; i < 5; i++) { // 가슴에서 빛나는 붉은 균열
    const crack = new THREE.Mesh(new THREE.BoxGeometry(.16 * scale, (1.5 + (i % 3) * .7) * scale, .12 * scale), flat(0xff2a1a));
    crack.position.set((i - 2) * .55 * scale, H * (.66 + (i % 2) * .045), 1.86 * scale);
    crack.rotation.z = (i - 2) * .38; root.add(crack);
  }
  const chinSpike = new THREE.Mesh(new THREE.ConeGeometry(.34 * scale, 1.5 * scale, 6), bone);
  chinSpike.position.set(0, -1.85 * scale, .8 * scale); chinSpike.rotation.x = Math.PI; head.add(chinSpike);
  // 맞으면 머리 위에 작게 뜨는 HP 바
  const hpBar = new THREE.Group(); hpBar.position.y = H + 3.4 * scale; hpBar.visible = false; root.add(hpBar);
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(6.2 * scale, .78 * scale),
    new THREE.MeshBasicMaterial({ color: 0x140a08, transparent: true, opacity: .78, depthTest: false }));
  hpBg.renderOrder = 40; hpBar.add(hpBg);
  const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(5.8 * scale, .48 * scale),
    new THREE.MeshBasicMaterial({ color: 0x59d977, transparent: true, opacity: .96, depthTest: false }));
  hpFill.position.z = .03; hpFill.renderOrder = 41; hpBar.add(hpFill);

  const limbs = { arms: [], legs: [], elbows: [], knees: [], cracks: {} };
  const mkCrack = (parent, y, sc = 1) => {   // .109 부위 파괴 균열 발광(평소 숨김)
    const g = new THREE.Group(); g.position.y = y; g.visible = false;
    const cm = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: .92, depthWrite: false });
    for (let i = 0; i < 4; i++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(.16 * scale, (1.1 + i * .35) * scale, .1 * scale), cm);
      seg.position.set((i - 1.5) * .34 * scale, -i * .55 * scale, .78 * scale); seg.rotation.z = (i - 1.5) * .5; g.add(seg); }
    g.scale.setScalar(sc); parent.add(g); return g;
  };
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 3.0 * scale, H * .79, 0); root.add(arm);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(1.18 * scale, 16, 12), skin);
    shoulder.scale.set(1, 1.15, 1); shoulder.position.y = -.6 * scale; arm.add(shoulder);
    const upper = capsuleMesh(.78 * scale, 5.6 * scale, skin);
    const bicep = new THREE.Mesh(new THREE.SphereGeometry(.95 * scale, 16, 12), skin);
    bicep.scale.set(.9, 1.5, .9); bicep.position.y = -2.2 * scale; arm.add(bicep);
    upper.position.y = -3.1 * scale; upper.castShadow = !isPad; arm.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -6.0 * scale; arm.add(elbow); limbs.elbows.push(elbow);
    const fore = capsuleMesh(.62 * scale, 3.4 * scale, skin); fore.position.y = -1.9 * scale; fore.castShadow = !isPad; elbow.add(fore); // v95 팔꿈치 아래 팔뚝 관절
    const hand = new THREE.Mesh(new THREE.SphereGeometry(1.22 * scale, 18, 14), skin);
    hand.position.y = -4.15 * scale; hand.scale.set(1.08, 1.18, 1.08); elbow.add(hand); // v95 바위 주먹
    for (let f = 0; f < 4; f++) { const knuckle = new THREE.Mesh(new THREE.SphereGeometry(.34 * scale, 10, 8), skin);
      knuckle.position.set((-0.66 + f * .44) * scale, -4.95 * scale, .55 * scale); elbow.add(knuckle); }
    for (let f = 0; f < 4; f++) { const claw = new THREE.Mesh(new THREE.ConeGeometry(.17 * scale, 1.85 * scale, 6), mat(0xe8dcc4, .6));
      claw.position.set((-0.55 + f * .37) * scale, -5.85 * scale, .25 * scale); claw.rotation.x = Math.PI; elbow.add(claw); }
    arm.rotation.z = side * .16; limbs.arms.push(arm);
    limbs.cracks[side < 0 ? 'armL' : 'armR'] = mkCrack(elbow, -1.2 * scale);

    const leg = new THREE.Group(); leg.position.set(side * 1.35 * scale, H * .48, 0); root.add(leg);
    const thigh = capsuleMesh(.92 * scale, 2.9 * scale, skin);
    const quad = new THREE.Mesh(new THREE.SphereGeometry(1.12 * scale, 16, 12), skin);
    quad.scale.set(.92, 1.55, .92); quad.position.y = -1.9 * scale; leg.add(quad);
    thigh.position.y = -2.35 * scale; thigh.castShadow = !isPad; leg.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -4.35 * scale; // v95 허벅지/정강이 비율 재배분(발이 땅에 닿게) leg.add(knee); limbs.knees.push(knee);
    const shin = capsuleMesh(.68 * scale, 3.6 * scale, skin); shin.position.y = -1.65 * scale; shin.castShadow = !isPad; knee.add(shin); // v95 무릎 아래 정강이 관절
    const calf = new THREE.Mesh(new THREE.SphereGeometry(.82 * scale, 14, 10), skin);
    calf.scale.set(.9, 1.45, .9); calf.position.set(0, -1.05 * scale, -.35 * scale); knee.add(calf);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1.05 * scale, 16, 12), skin);   // v93 각진 발 → 둥근 발+발가락
    foot.scale.set(.72, .38, 1.35); foot.position.set(0, -3.45 * scale, .7 * scale); knee.add(foot);
    for (let f = 0; f < 4; f++) { const toe = new THREE.Mesh(new THREE.SphereGeometry(.24 * scale, 10, 8), skin);
      toe.scale.set(1, .7, 1.3); toe.position.set((-0.48 + f * .32) * scale, -3.62 * scale, 2.0 * scale); knee.add(toe); }
    limbs.legs.push(leg);
    limbs.cracks[side < 0 ? 'legL' : 'legR'] = mkCrack(knee, -.6 * scale);
  }
  if (kind % 4 === 3) { // 네 팔 거인: 작은 팔 한 쌍이 더 달려요
    for (const side of [-1, 1]) {
      const arm2 = new THREE.Group(); arm2.position.set(side * 2.7 * scale, H * .66, -.6 * scale); root.add(arm2);
      const upper2 = capsuleMesh(.55 * scale, 4.0 * scale, skin); upper2.position.y = -2.3 * scale; arm2.add(upper2);
      const elbow2 = new THREE.Group(); elbow2.position.y = -4.4 * scale; arm2.add(elbow2); limbs.elbows.push(elbow2);
      const hand2 = new THREE.Mesh(new THREE.SphereGeometry(.8 * scale, 10, 8), skin);
      hand2.position.y = -.4 * scale; elbow2.add(hand2);
      for (let f = 0; f < 3; f++) { const claw2 = new THREE.Mesh(new THREE.ConeGeometry(.13 * scale, 1.3 * scale, 6), mat(0xe8dcc4, .6));
        claw2.position.set((-0.35 + f * .35) * scale, -1.4 * scale, .2 * scale); claw2.rotation.x = Math.PI; elbow2.add(claw2); }
      arm2.rotation.z = side * .5; limbs.arms.push(arm2);
    }
  }
  // ✏️ 라인 실루엣 다양화: 길쭉 / 네발 기는 자세 / 큰 머리 / 네 팔(기존) + 해칭 그림자·얼굴 해칭
  const variant = ['long', 'crawl', 'bighead', 'fourarm'][kind % 4];
  if (variant === 'long') { torso.scale.set(.72, 1.22, .6); head.scale.setScalar(.78); limbs.arms.forEach(a => a.scale.set(.8, 1.3, .8)); }
  else if (variant === 'crawl') { torso.rotation.x = .85; torso.position.y = H * .56; head.position.set(0, H * .72, 2.2 * scale); limbs.arms.forEach(a => { a.rotation.x = -.7; a.scale.set(1, 1.25, 1); }); }
  else if (variant === 'bighead') { head.scale.setScalar(1.45); torso.scale.set(.85, .9, .65); }
  const inkM = flat(inkTone(scene.fog.color.getHex(), 0x6f9a52));   // 🎨 거인 해칭도 맵 안개색 먹색으로
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {   // 볼 해칭 선
    const h = new THREE.Mesh(new THREE.BoxGeometry(.55 * scale, .07 * scale, .05 * scale), inkM);
    h.position.set(side * 1.25 * scale, (-.15 - i * .22) * scale, 1.55 * scale); h.rotation.z = side * -.5; head.add(h);
  }
  const hatch = new THREE.Group(); hatch.rotation.x = -Math.PI / 2; hatch.position.y = .06; root.add(hatch);
  const hatchM = new THREE.MeshBasicMaterial({ color: blendHex(0x3a2c1c, 0x6f9a52, 0.45), transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide });
  const softDisc = new THREE.Mesh(new THREE.CircleGeometry(4.6 * scale, 24), new THREE.MeshBasicMaterial({ color: blendHex(0x3a2c1c, 0x6f9a52, 0.45), transparent: true, opacity: .18, depthWrite: false }));
  softDisc.scale.y = .62; hatch.add(softDisc);   // 🎨 부드러운 접지 타원
  for (let i = -4; i <= 4; i++) {
    const h = new THREE.Mesh(new THREE.PlaneGeometry(.22 * scale, (7 - Math.abs(i) * .8) * scale), hatchM);
    h.position.set(i * .85 * scale, 0, 0); h.rotation.z = .6; hatch.add(h);
  }
  scene.add(root);
  return { root, head, nape, napeRing, limbs, scale, height: H, hpBar, hpFill, jaw, torso, variant, sun, sunRays };
}

/* 🐉 아스트라곤 거인: battle/astragon.js 몸을 거인 인터페이스(root/head/nape/limbs/hpBar…)로 감싸요 */
function buildAstragonTitan(scale = 1, kind = 0) {
  const A = createAstragon(THREE, kind);
  const root = A.root;
  const H = 15.5 * scale;
  A.body.scale.setScalar(H / 3.4);
  const hpBar = new THREE.Group(); hpBar.position.y = H + 3.2 * scale; hpBar.visible = false; root.add(hpBar);
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(6.2 * scale, .78 * scale),
    new THREE.MeshBasicMaterial({ color: 0x140a08, transparent: true, opacity: .78, depthTest: false }));
  hpBg.renderOrder = 40; hpBar.add(hpBg);
  const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(5.8 * scale, .48 * scale),
    new THREE.MeshBasicMaterial({ color: 0x59d977, transparent: true, opacity: .96, depthTest: false }));
  hpFill.position.z = .03; hpFill.renderOrder = 41; hpBar.add(hpFill);
  scene.add(root);
  return { root, head: A.head, nape: A.nape, napeRing: A.napeRing, limbs: A.limbs, scale, height: H,
    hpBar, hpFill, jaw: A.jaw, torso: A.torso, variant: 'astragon', sun: null, sunRays: null, astragon: A };
}

/* ---------- 상태 ---------- */
const S = {
  playing: false, over: false, wave: 1, stage: 1, kills: 0, spawnedTotal: 0, totalTitans: 28, grabbed: null, eaten: false, village: 1000, villageMax: 1000,
  hp: 100, gas: 100, blade: 100, pos: V3(0, 2, 58), vel: V3(), yaw: Math.PI, pitch: .18,
  wire: null, wireLen: 0, wireTension: 0, wirePhase: 0, lean: 0, squash: 0, squashV: 0, prevVel: V3(), gasHeld: false, handGas: false, slashAt: 0, hurtAt: 0, spawnLeft: 0, spawnAt: 0,
  joy: { x: 0, y: 0 }, keys: {}, camYaw: Math.PI, camPitch: .18, camYawT: Math.PI, camPitchT: .18, camPull: 1, shake: 0, last: performance.now(),
  ki: 75, kiCombo: 0, domainUsed: 0, waveInStage: 1, intermissionUntil: 0, waveSpawned: 0, barrierUntil: 0, skillCd: {}, gatherHeld: false, gatherHand: false, cameraKick: 0,
  tapMode: 'fly', linkA: null, flyTarget: null, rail: null, slowUntil: 0, slowCdUntil: 0, lockTitan: null, camZoom: 1, fp: false, wireReelUntil: 0, slashSide: 1, slashAnimAt: 0,
  transition: null, introUntil: 0, storyStage: 1, waveInStage: 1, intermissionUntil: 0, waveSpawned: 0,
};
let toastTimer = 0;
function toast(msg, ms = 1800) { setPolishToast(toast);
  const el = $('toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}
function damageText(text, crit = false) {
  const el = document.createElement('div');
  el.className = 'damage' + (crit ? ' crit' : ''); el.textContent = text;
  el.style.left = rand(42, 56) + '%'; el.style.top = rand(34, 46) + '%';
  $('damageLayer').appendChild(el); setTimeout(() => el.remove(), 900);
}
function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }

/* 가벼운 입자 풀 */
const particles = [];
const particleGeo = new THREE.SphereGeometry(.16, 6, 5);
function burst(pos, color, n = 18, speed = 9, life = .75, size = 1) {
  const cap = isPad ? 90 : 150;
  for (let i = 0; i < n && particles.length < cap; i++) {
    const mesh = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .95 }));
    mesh.position.copy(pos); mesh.scale.setScalar(size * rand(.7, 1.7));
    scene.add(mesh);
    particles.push({ mesh, vel: V3(rand(-1, 1), rand(-.4, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.35, 1)), life: life * rand(.6, 1.2), age: 0 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.age += dt;
    p.vel.y -= 7 * dt; p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = Math.max(0, .95 * (1 - p.age / p.life));
    if (p.age >= p.life) { scene.remove(p.mesh); p.mesh.material.dispose(); particles.splice(i, 1); }
  }
}


/* ---------- 스킬 모양 VFX: 입자만이 아니라 정확한 도형으로 ----------
   참고 릴들의 원리(마법진→궤적→착탄 섬광→파편/증기)만 재해석, 원본 에셋 복제 없음.
   리믹스 구조: 기존 스킬 정의/입자 풀 위에 모양 레이어를 얹어 가볍게 유지. */
const fxMeshes = [];
function fxMat(color, opacity = .95) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide }); } // 건물 뒤에서도 스킬 에셋이 보이게
function addFx(mesh, life = .8, grow = 1.6, spin = 0, vel = null, followPlayer = false) {
  mesh.renderOrder = 30; mesh.traverse((o) => { o.renderOrder = 30; }); scene.add(mesh);
  const firstMat = mesh.material || mesh.children.find((o) => o.material)?.material;
  fxMeshes.push({ mesh, life, age: 0, grow, spin, vel, followPlayer, baseScale: mesh.scale.clone(), baseOpacity: firstMat?.opacity ?? .95 });
  if (fxMeshes.length > (isPad ? 46 : 70)) { const old = fxMeshes.shift(); scene.remove(old.mesh); }
  return mesh;
}
function updateFx(dt) {
  for (let i = fxMeshes.length - 1; i >= 0; i--) {
    const f = fxMeshes[i]; f.age += dt; const k = f.age / f.life;
    if (f.followPlayer) f.mesh.position.copy(S.pos).add(V3(0, 1.7, 0));
    if (f.vel) { f.mesh.position.addScaledVector(f.vel, dt); f.vel.y -= 22 * dt; f.mesh.rotation.x += dt * 5; f.mesh.rotation.z += dt * 4; }
    const sc = 1 + (f.grow - 1) * Math.min(1, k * 1.6);
    f.mesh.scale.set(f.baseScale.x * sc, f.baseScale.y * sc, f.baseScale.z * sc);
    if (f.spin) f.mesh.rotation.z += f.spin * dt;
    f.mesh.traverse((o) => { if (o.material && o.material.transparent) o.material.opacity = f.baseOpacity * Math.max(0, 1 - k); });
    if (k >= 1) { scene.remove(f.mesh); fxMeshes.splice(i, 1); }
  }
}
function magicCircle(pos, col, radius = 4.2, flatGround = false) {
  const g = new THREE.Group(); g.position.copy(pos);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(radius, .14, 6, 40), fxMat(col));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(radius * .68, .10, 6, 36), fxMat(0xffffff));
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.18, .07, 6, 44), fxMat(col, .8));
  g.add(ring1, ring2, ring3);
  for (let i = 0; i < 10; i++) { // 룬 조각
    const a = i / 10 * Math.PI * 2;
    const rune = new THREE.Mesh(new THREE.BoxGeometry(.28, .85, .12), fxMat(i % 2 ? 0xffffff : col));
    rune.position.set(Math.cos(a) * radius * .84, Math.sin(a) * radius * .84, 0); rune.rotation.z = a + Math.PI / 2; g.add(rune);
  }
  if (flatGround) g.rotation.x = -Math.PI / 2; else g.lookAt(camera.position);
  return addFx(g, .95, 1.35, 2.6);
}
function beamFx(from, to, col, width = .55) {
  const dir = to.clone().sub(from), len = dir.length();
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(width * .45, width * .45, len, 8), fxMat(0xffffff));
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(width, width * 1.7, len, 10, 1, true), fxMat(col, .75));
  g.add(core, outer);
  g.position.copy(from).lerp(to, .5);
  g.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  return addFx(g, .55, 1.15);
}
function slashArcFx(pos, col = 0xff2222, radius = 6) {
  if (vfx.juicySwipe) vfx.juicySwipe(pos.clone(), radius * 1.15, { color: col });   // 🗡️ JUICY 스와이프 아크
  for (let i = 0; i < 3; i++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(radius * (1 + i * .22), .34 - i * .07, 6, 28, Math.PI * 1.25), fxMat(i === 1 ? 0xffffff : col));
    arc.position.copy(pos); arc.rotation.set(rand(-.5, .5), rand(0, 3), i * 1.05);
    addFx(arc, .5, 1.7, 3.5);
  }
}
function skillShapeFx(sk, point, col) {
  const from = S.pos.clone().add(V3(0, 2.2, 0));
  magicCircle(point, col, sk.n >= 5 ? 7.2 : 5.2, ['sinkhole','terra','firewave','tidal'].includes(sk.key)); // 착탄 마법진
  const key = sk.key;
  if (key === 'fire' || key === 'frost') { // 화살/고드름 모양 투사체 궤적
    beamFx(from, point, col, .8);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5, 10), fxMat(col));
    tip.position.copy(point); tip.lookAt(from); tip.rotateX(Math.PI / 2); addFx(tip, .6, 1.9);
    if (key === 'frost') for (let i = 0; i < 6; i++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(.55, 4.5, 6), fxMat(0xdff6ff)); ic.position.copy(point).add(V3(rand(-4,4), 2, rand(-4,4))); ic.rotation.x = Math.PI; addFx(ic, .8, 1.2); }
  } else if (key === 'meteor' || key === 'aptdrop') { // 하늘에서 떨어지는 큰 덩어리
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(key === 'aptdrop' ? 4.6 : 3.2, 0), fxMat(col));
    rock.position.copy(point).add(V3(0, 3, 0)); addFx(rock, .85, 1.5, 2);
    beamFx(point.clone().add(V3(-7, 30, -7)), point, col, 1.5);
    const shock = new THREE.Mesh(new THREE.TorusGeometry(5, .5, 8, 36), fxMat(0xffdd88)); shock.position.copy(point); shock.rotation.x = Math.PI/2; addFx(shock, .8, 3.2);
  } else if (key === 'blackhole') { // 하늘에 열리는 거대한 보라 눈·특이점: 빨아들이고 파편을 날려요
    const eye = new THREE.Group(); eye.position.copy(point).add(V3(0, 7, 0)); eye.lookAt(camera.position);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(4.8, 22, 14), fxMat(0x7a3cff, .92)); iris.scale.set(1.45, .72, .45); eye.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(2.15, 18, 12), fxMat(0x09030f, .98)); pupil.scale.set(.72, 1.25, .35); pupil.position.z = 1.65; eye.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(.62, 10, 8), fxMat(0xffffff)); glint.position.set(-1.15, 1.25, 2.15); eye.add(glint);
    for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(6.4 + i * 1.7, .34 - i * .06, 8, 44), fxMat(i % 2 ? 0xffffff : 0xb98cff, .9)); ring.rotation.z = i * .55; eye.add(ring); }
    addFx(eye, 1.35, 1.55, 2.2);
    beamFx(point.clone().add(V3(0, 7, 0)), point, 0x7a3cff, 2.2);
  } else if (key === 'sinkhole' || key === 'voidgrip') { // 소용돌이 구
    const orb = new THREE.Mesh(new THREE.SphereGeometry(3.8, 18, 12), fxMat(col, .86)); orb.position.copy(point); addFx(orb, 1.05, 1.9, 4);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.2, .5, 8, 40), fxMat(0xffffff, .88)); ring.position.copy(point); ring.rotation.x = 1.1; addFx(ring, 1.0, 1.6, 5);
  } else if (key === 'kon') { // 거대한 여우불/콘 실루엣 대신 뾰족한 화염 콘
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4.8, 13, 12), fxMat(col, .9)); cone.position.copy(point).add(V3(0, 5, 0)); addFx(cone, .95, 1.6, 2.5);
    slashArcFx(point, col, 7);
  } else if (key === 'bigslash') {
    slashArcFx(point, 0xff2222, 7.5); beamFx(from, point, 0xff3333, .5);
  } else if (key === 'tidal' || key === 'firewave' || key === 'terra') { // 앞으로 번지는 파도 벽
    const f = facing();
    for (let i = 0; i < 4; i++) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(13 + i * 3, 5.5, .7), fxMat(col, .72));
      wall.position.copy(S.pos).addScaledVector(f, 7 + i * 7).add(V3(0, 3, 0)); wall.rotation.y = Math.atan2(f.x, f.z); addFx(wall, .85, 1.45);
    }
  } else if (key === 'runebeam') {
    beamFx(from, point, col, 2.35); beamFx(from.clone().add(V3(0, .4, 0)), point, 0xffffff, 1.05);
  } else {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(2.7, 16, 12), fxMat(col, .9)); orb.position.copy(point); addFx(orb, .8, 2.0);
    beamFx(from, point, col, .7);
  }
}
/* ---------- 스킬 공격 에셋: 시전자에서 목표까지 실제로 날아가요 ----------
   다른 모드처럼 모양이 먼저 보이고, 착탄 뒤에야 피해·건물 파괴가 일어나요.
   큰 마법은 카메라 FOV·흔들림·파편으로 무게감을 줍니다(참고 영상의 연출 원리만 재해석). */
const skillShots = [];
function buildSkillAsset(sk, col) {
  const g = new THREE.Group();
  const core = (geo, color = col, opacity = .96) => { const m = new THREE.Mesh(geo, fxMat(color, opacity)); g.add(m); return m; };
  const tail = core(new THREE.ConeGeometry(1.05, 4.8, 10), 0xffffff, .72);
  tail.rotation.x = -Math.PI / 2; tail.position.z = -2.7;
  if (sk.key === 'fire') {
    core(new THREE.SphereGeometry(1.65, 16, 12), 0xff7a2a);
    core(new THREE.SphereGeometry(1.02, 14, 10), 0xffe36e).position.z = .65;
    for (let i = 0; i < 5; i++) { const f = core(new THREE.ConeGeometry(.48, 2.4, 7), i % 2 ? 0xffb04a : 0xff4a14, .9); f.rotation.x = -Math.PI / 2; f.position.set(rand(-.8, .8), rand(-.8, .8), -1.5); }
  } else if (sk.key === 'frost') {
    const c = core(new THREE.ConeGeometry(1.25, 5.2, 6), 0xbfeaff); c.rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) { const ic = core(new THREE.ConeGeometry(.38, 2.6, 5), 0xffffff, .9); ic.rotation.x = Math.PI / 2; ic.position.set(rand(-1, 1), rand(-1, 1), rand(-.8, .8)); }
  } else if (sk.key === 'meteor') {
    core(new THREE.IcosahedronGeometry(2.15, 0), 0x8a4a2a);
    core(new THREE.SphereGeometry(1.35, 14, 10), 0xff8f4a, .82).position.z = .8;
  } else if (sk.key === 'blackhole') {
    const orb = core(new THREE.SphereGeometry(2.25, 20, 14), 0x16082e, .98); orb.scale.set(1.35, .78, .7);
    core(new THREE.SphereGeometry(.82, 14, 10), 0xb98cff).position.z = 1.15;
    for (let i = 0; i < 3; i++) { const ring = core(new THREE.TorusGeometry(3 + i * .75, .22, 7, 36), i % 2 ? 0xffffff : 0x7a3cff, .9); ring.rotation.set(i * .55, i * .35, i * .8); }
  } else if (sk.key === 'voidgrip') {
    core(new THREE.SphereGeometry(1.7, 16, 12), 0x2a1a4a, .94);
    for (let i = 0; i < 5; i++) { const claw = core(new THREE.ConeGeometry(.42, 3.4, 6), 0x9b6bff); const a = i / 5 * Math.PI * 2; claw.position.set(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 1.25); claw.rotation.x = Math.PI / 2; }
  } else if (sk.key === 'kon') {
    const head = core(new THREE.ConeGeometry(2.25, 5.4, 10), 0xff5a4a, .94); head.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) { const ear = core(new THREE.ConeGeometry(.62, 2.5, 6), 0xff2a3a); ear.position.set(sx * 1.25, 1.75, -1.2); ear.rotation.z = -sx * .35; }
    core(new THREE.SphereGeometry(.42, 10, 8), 0xffffff).position.set(-.72, .55, 1.55);
    core(new THREE.SphereGeometry(.42, 10, 8), 0xffffff).position.set(.72, .55, 1.55);
  } else if (sk.key === 'sinkhole') {
    const disc = core(new THREE.TorusGeometry(2.5, .62, 8, 32), 0xb06bff, .92);
    core(new THREE.SphereGeometry(1.45, 16, 12), 0x1a0d2e, .96);
  } else if (sk.key === 'bigslash') {
    for (let i = 0; i < 3; i++) { const arc = core(new THREE.TorusGeometry(3.1 + i * .65, .34 - i * .06, 7, 30, Math.PI * 1.3), i === 1 ? 0xffffff : 0xff2222); arc.rotation.z = i * 1.05; }
  } else if (sk.key === 'aptdrop') {
    core(new THREE.BoxGeometry(3.8, 6.2, 3.2), 0xe8ddc8, .97);
    core(new THREE.BoxGeometry(4.2, .8, 3.6), 0x8a4a3a, .97).position.y = 3.45;
    for (let y = -2; y <= 2; y++) for (let x = -1; x <= 1; x++) core(new THREE.BoxGeometry(.62, .72, .12), (x + y) % 2 ? 0xffd98a : 0x31465c, .98).position.set(x * 1.05, y * 1.15, 1.66);
  } else if (sk.key === 'tidal') {
    for (let i = 0; i < 3; i++) { const wave = core(new THREE.TorusGeometry(2.7 + i * .55, .48, 8, 30, Math.PI * 1.25), i % 2 ? 0xbff2ff : 0x1a9fff, .9); wave.rotation.z = i * .65; }
  } else if (sk.key === 'runebeam') {
    const crystal = core(new THREE.OctahedronGeometry(2.15, 0), 0xd6b8ff, .96); crystal.scale.z = 1.65;
    for (let i = 0; i < 2; i++) { const ring = core(new THREE.TorusGeometry(2.8 + i * .7, .2, 7, 36), i ? 0xffd27a : 0x8a5cff, .92); ring.rotation.x = i * .8; }
  } else if (sk.key === 'firewave') {
    for (let i = 0; i < 5; i++) { const f = core(new THREE.ConeGeometry(1.05, 5.2, 8), i % 2 ? 0xffd27a : 0xff5a2a, .9); f.rotation.x = Math.PI / 2; f.position.set((i - 2) * 1.05, Math.sin(i) * .55, 0); }
  } else if (sk.key === 'shadow') {
    core(new THREE.SphereGeometry(1.9,16,12),0x1a1030,.96);
    for(let i=0;i<3;i++){ const arc=core(new THREE.TorusGeometry(2.6+i*.6,.28,7,30,Math.PI*1.25),i===1?0xffffff:0x8a5cff); arc.rotation.z=i*1.05; }
  } else if (sk.key === 'terra') {
    for (let i = 0; i < 6; i++) { const rock = core(new THREE.TetrahedronGeometry(rand(1, 1.9)), i % 2 ? 0x8a6a3a : 0xffa04a, .96); rock.position.set(rand(-1.8, 1.8), rand(-1.4, 1.4), rand(-1.2, 1.2)); rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); }
  } else {
    core(new THREE.SphereGeometry(1.8, 16, 12), col, .94);
  }
  g.traverse((o) => { o.renderOrder = 32; });
  return g;
}
function launchSkillShot(sk, from, point, col, titan) {
  const group = buildSkillAsset(sk, col);
  group.position.copy(from); group.lookAt(point); scene.add(group);
  const dist = from.distanceTo(point);
  skillShots.push({ sk, col, titan, group, from: from.clone(), point: point.clone(), age: 0,
    dur: clamp(dist / 62, .36, .95), arc: ['meteor', 'aptdrop'].includes(sk.key) ? 18 : sk.n >= 5 ? 7 : 3.5, trail: 0 });
  S.cameraKick = Math.max(S.cameraKick, sk.n >= 5 ? .75 : .38);
  burst(from, col, 18, 7, .45, 1.25);
}
function updateSkillShots(dt) {
  for (let i = skillShots.length - 1; i >= 0; i--) {
    const sh = skillShots[i]; sh.age += dt;
    if (sh.titan && !sh.titan.dead) sh.point.copy(sh.titan.pos).add(V3(0, sh.titan.mesh.height * .72, 0));
    const k = clamp(sh.age / sh.dur, 0, 1), ease = 1 - Math.pow(1 - k, 2.2);
    const pos = sh.from.clone().lerp(sh.point, ease);
    pos.y += Math.sin(k * Math.PI) * sh.arc;
    sh.group.position.copy(pos);
    sh.group.lookAt(sh.point);
    sh.group.rotation.z += dt * (sh.sk.key === 'bigslash' ? 13 : 5);
    sh.group.scale.setScalar(.82 + k * .55);
    sh.trail -= dt;
    if (sh.trail <= 0) { sh.trail = .028; burst(pos, sh.col, 3, 2.2, .42, 1.25); }
    if (k >= 1) {
      scene.remove(sh.group); skillShots.splice(i, 1);
      impactSkill(sh.sk, sh.point.clone(), sh.col, sh.titan);
    }
  }
}

/* 거인 파괴: 몸이 조각나 흩어지고 증기가 솟는 연출 */
function shatterTitan(t) {
  const center = t.pos.clone().add(V3(0, t.mesh.height * .62, 0));
  const cols = [0xb97a5c, 0x8f5a44, 0xd9a37e, 0xff3333, 0xffffff];
  for (let i = 0; i < (isPad ? 20 : 30); i++) {
    const chunk = new THREE.Mesh(new THREE.TetrahedronGeometry(rand(1.1, 2.9)), fxMat(cols[i % cols.length], .96));
    chunk.position.copy(center).add(V3(rand(-3.4, 3.4), rand(-6, 7), rand(-3.4, 3.4)));
    addFx(chunk, rand(1.0, 1.55), 1.05, 0, V3(rand(-17, 17), rand(7, 23), rand(-17, 17)));
  }
  slashArcFx(center, 0xff2222, 8.5);
  burst(center, 0xffffff, 46, 9, 1.5, 2.6);   // 증기
  burst(center, 0xff3333, 30, 15, .8, 1.5);   // 붉은 파편 섬광
  S.shake = Math.max(S.shake, .9); vibrate([50, 40, 90]);
}

/* ---------- 입력: 조이스틱/카메라/버튼/키보드 ---------- */
const joyEl = $('joy'), knob = $('joyKnob');
let joyPointer = null;
function setJoy(e) {
  const r = joyEl.getBoundingClientRect();
  let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
  let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
  const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
  S.joy.x = x; S.joy.y = y;
  knob.style.transform = `translate(${x * 34}px,${y * 34}px)`;
}
// v99 방향키(조이스틱)는 자기 포인터만 잡아요. 다른 손가락의 오른쪽 버튼·스킬 입력과 동시에 쓸 수 있어요.
joyEl.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); joyPointer = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch (_) {} setJoy(e); });
joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joyPointer) { e.preventDefault(); e.stopPropagation(); setJoy(e); } });
const joyEnd = (e) => { if (e.pointerId !== joyPointer) return; e.stopPropagation(); joyPointer = null; S.joy.x = S.joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd); joyEl.addEventListener('lostpointercapture', joyEnd);

let camPointer = null, camLast = null, camStart = null;
const titanAimRet = { x: 0, y: 0, tx: 0, ty: 0 };   // v77 오른손 스나이프 십자선
$('game').addEventListener('pointerdown', (e) => { camPointer = e.pointerId; camLast = { x: e.clientX, y: e.clientY }; camStart = { x: e.clientX, y: e.clientY, at: performance.now(), aim: e.clientX > innerWidth * .52 }; });
addEventListener('pointermove', (e) => {
  if (e.pointerId !== camPointer || !camLast) return;
  const dx = e.clientX - camLast.x, dy = e.clientY - camLast.y;
  if (camStart && camStart.aim) {   // v79 오른손 자유 시선전환, 하얀 점 중간 고정·영점 들어오면 빨강
    titanAimRet.tx = 0; titanAimRet.ty = 0;
    S.camYawT -= dx * .0075; S.camPitchT = clamp(S.camPitchT - dy * .0064, -1.28, 1.5); // .108 가벼운 시선: 목표만 움직이고 실제 시선은 부드럽게 따라가요
  } else {
    S.camYawT -= dx * .0066;
    S.camPitchT = clamp(S.camPitchT - dy * .0058, -1.28, 1.5);
  }
  camLast = { x: e.clientX, y: e.clientY };
});
addEventListener('pointerup', (e) => {
  if (e.pointerId !== camPointer) return;
  camPointer = null;
  if (camStart && performance.now() - camStart.at < 380 && Math.hypot(e.clientX - camStart.x, e.clientY - camStart.y) < 12) {
    const b = pickBuilding(e.clientX, e.clientY);
    if (b) tapBuilding(b);
  }
  camStart = null;
});
addEventListener('keydown', (e) => {
  S.keys[e.code] = true;
  if (e.repeat) return;   // 키 꾹 눌러도 스킬 한 번만
  if (e.code === 'KeyE' || e.code === 'KeyQ') toggleWire();
  if (e.code === 'KeyF' || e.code === 'KeyJ') slash();
  if (e.code === 'KeyX') dash(); // Shift=달리기
  if (e.code === 'KeyT' || e.code === 'KeyV' || e.code === 'ControlLeft') toggleSlow();
  if (e.code === 'Space') { S.gasHeld = true; e.preventDefault(); }
  if (/^Digit[0-9]$/.test(e.code)) { const n = Number(e.code.slice(5));
    if ((n === 1 || n === 2) && beginTitanCharge(n, 'key', e.code)) return;
    castSkill(n); }
  if (e.code === 'KeyR') castDomain();
  if (e.code === 'KeyC') S.gatherHeld = true;
});
addEventListener('keyup', (e) => { S.keys[e.code] = false; if (e.code === 'Space') S.gasHeld = false; if (e.code === 'KeyC') S.gatherHeld = false; if (titanChg && titanChg.src === 'key' && titanChg.pid === e.code) releaseTitanCharge('key'); });

function holdButton(id, down, up) {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.classList.add('held'); down(); });
  const end = () => { el.classList.remove('held'); up && up(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
}
// 🪝 v98 와이어 버튼: 누르면 줄을 빨리 감아 지정한 건물/앵커로 대시처럼 날아가요.
//    와이어가 없을 때 누르면 먼저 걸고 바로 감고, 감는 중 다시 누르면 해제해요.
function startWireReel() {
  if (!S.playing || S.over) return false;
  if (S.rail && S.rail.phase === 'ride') { S.wireReelUntil = performance.now() + 1100; toast('🪝 와이어 빨리 감기!', 900); vibrate([25, 30, 45]); return true; }
  if (!S.wire) toggleWire();
  if (!S.wire) return false;
  S.wireReelUntil = performance.now() + 1400;
  const to = S.wire.clone().sub(S.pos); const dist = Math.max(1, to.length());
  S.vel.addScaledVector(to.normalize(), clamp(dist * .9, 26, 46)); S.vel.y += 5;
  S.dashUntil = performance.now() + 900; S.cameraKick = Math.max(S.cameraKick, .9); // v105 감기 시작 순간 FOV 킥
  speedLines(true); burst(S.pos.clone().add(V3(0, .8, 0)), 0x9fe8ff, 18, 7, .55, 1.4);
  toast(S.flyTarget ? '🪝 와이어 감기 — 지정한 건물로 대시!' : '🪝 와이어 빨리 감기 대시!', 1000); vibrate([25, 30, 45]);
  return true;
}
{ const wb = $('wireBtn'); let wp = null;
  wb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); wb.classList.add('held');
    const reeling = performance.now() < (S.wireReelUntil || 0);
    wp = { pid: e.pointerId, x: e.clientX, y: e.clientY, boosted: false, released: false };
    try { wb.setPointerCapture(e.pointerId); } catch (_) {}
    if (reeling && S.wire && !S.flyTarget) { wp.released = true; S.wireReelUntil = 0; toggleWire(); toast('🪝 와이어 해제', 800); }
    else startWireReel();
  });
  wb.addEventListener('pointermove', (e) => { if (!wp || wp.pid !== e.pointerId) return;
    const dx = e.clientX - wp.x, dy = e.clientY - wp.y, d = Math.hypot(dx, dy);
    wb.style.transform = `translate(${Math.max(-16, Math.min(16, dx * .35))}px,${Math.max(-16, Math.min(16, dy * .35))}px)`;
    if (S.wire && !wp.boosted && !wp.released && d > 34) { wp.boosted = true; startWireReel(); } });
  const wEnd = (e) => { if (!wp || wp.pid !== e.pointerId) return; e.stopPropagation(); wp = null; wb.style.transform = ''; wb.classList.remove('held'); };
  wb.addEventListener('pointerup', wEnd); wb.addEventListener('pointercancel', wEnd);
}
// v99 오른쪽 버튼은 click(뗄 때)이 아니라 누르는 순간 발동해요. 방향키를 움직이는 중 다른 손가락으로 눌러도 바로 나가고, 손가락이 조금 미끄러져도 취소되지 않아요.
function bindActionButton(id, fn) {
  const el = $(id); if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (_) {} el.classList.add('held'); fn(); });
  const end = (e) => { e.stopPropagation(); el.classList.remove('held'); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) fn(); }); // 키보드 Enter/Space만 click으로
}
bindActionButton('slashBtn', slash);
bindActionButton('dashBtn', dash);
let jumpBufferUntil = 0;
function playerJump(){ if(!S.running||S.over) return; jumpBufferUntil = performance.now() + 220;
  const gy=groundHeight(S.pos);
  if(S.pos.y<=gy+1.25 && S.vel.y<=2.5 && !S.wire && !S.flyTarget){ jumpBufferUntil=0; S.pos.y=Math.max(S.pos.y,gy); S.vel.y=15.5; vibrate(18); burst(S.pos.clone().add(V3(0,.2,0)),0xffffff,12,3,.4,1.2);} }
bindActionButton('slowBtn', () => toggleSlow());
$('tapFlyBtn').addEventListener('click', () => setTapMode('fly'));
$('tapLinkBtn').addEventListener('click', () => setTapMode('link'));
/* 🔍 상단 줌 + 👁 1인칭 */
function setFp(on) {
  S.fp = !!on;
  const b = $('fpBtn');
  if (b) { b.textContent = S.fp ? '👁 1인칭' : '👁 3인칭'; b.classList.toggle('on', S.fp); }
  toast(S.fp ? '👁 1인칭 시점' : '👁 3인칭 시점');
}
function titanZoom(d) {
  if (S.fp && d > 0) { setFp(false); return; }
  S.camZoom = clamp(S.camZoom + d, .45, 1.9);
  if (S.camZoom <= .46 && d < 0) setFp(true);
}
$('zoomInBtn')?.addEventListener('click', () => titanZoom(-.22));
$('zoomOutBtn')?.addEventListener('click', () => titanZoom(.22));
$('fpBtn')?.addEventListener('click', () => setFp(!S.fp));
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat) setFp(!S.fp); });
$('game').addEventListener('wheel', (e) => { titanZoom(Math.sign(e.deltaY) * .12); }, { passive: true });
const pinchPtrs = new Map(); let pinchD0 = 0;
$('game').addEventListener('pointerdown', (e) => { pinchPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinchPtrs.size === 2) { const [a, b] = [...pinchPtrs.values()]; pinchD0 = Math.hypot(a.x - b.x, a.y - b.y); camPointer = null; } });
addEventListener('pointermove', (e) => {
  if (!pinchPtrs.has(e.pointerId)) return;
  pinchPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinchPtrs.size === 2 && pinchD0 > 0) {
    const [a, b] = [...pinchPtrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d > 0) { S.camZoom = clamp(S.camZoom * pinchD0 / d, .45, 1.9); pinchD0 = d; }
  }
});
const pinchEnd = (e) => { pinchPtrs.delete(e.pointerId); if (pinchPtrs.size < 2) pinchD0 = 0; };
addEventListener('pointerup', pinchEnd); addEventListener('pointercancel', pinchEnd);

/* ---------- 입체기동 ---------- */
function facing() { return V3(-Math.sin(S.camYaw), 0, -Math.cos(S.camYaw)).normalize(); }
function aimDir() { const cp = Math.cos(S.camPitch); return V3(-Math.sin(S.camYaw) * cp, Math.sin(S.camPitch), -Math.cos(S.camYaw) * cp).normalize(); }
function findAnchor() {
  const f = facing();
  let best = null, bestScore = -1;
  const consider = (point, bonus = 0, maxDist = 105) => {
    const to = point.clone().sub(S.pos); const dist = to.length();
    if (dist < 9 || dist > maxDist) return;
    const dot = to.clone().normalize().dot(V3(f.x, .25, f.z).normalize());
    const score = dot * 2 - dist / 130 + bonus;
    if (dot > .18 && score > bestScore) { bestScore = score; best = point.clone(); }
  };
  for (const b of buildings) {
    if (b.destroyed) continue;
    consider(V3(b.x, b.top, b.z), b.tower ? .05 : 0);
    consider(V3(b.x, Math.min(b.top, S.pos.y + 18), b.z));
  }
  { // 🧱 v98 바깥 큰 성벽: 바라보는 쪽 벽 꼭대기 여러 지점을 후보로, 멀리서도 걸 수 있게
    const wt = wallTopY(), baseA = Math.atan2(S.pos.z, S.pos.x);
    for (const da of [-.5, -.28, -.12, 0, .12, .28, .5]) {
      const a = baseA + da;
      consider(V3(Math.cos(a) * (WORLD - 8), wt + 1.5, Math.sin(a) * (WORLD - 8)), 1.15 - Math.abs(da) * .5, 190); // 꼭대기 우선
      consider(V3(Math.cos(a) * (WORLD - 8), wt * .72, Math.sin(a) * (WORLD - 8)), .12 - Math.abs(da) * .4, 170);
    } }
  for (const t of titans) if (!t.dead) {
    const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
    consider(nape, .65); // 거인 목덜미를 우선 조준
    consider(t.pos.clone().add(V3(0, t.mesh.height * .72, 0)), .3);
  }
  return best || S.pos.clone().addScaledVector(f, 58).add(V3(0, 24, 0));
}
function toggleWire() {
  if (!S.playing || S.over) return;
  try { Sfx.wire && Sfx.wire(); } catch (e) {}   // .111 와이어 발사음(작게)
  if (S.wire) {
    // 🪢 로블록스 거인전 조작감 원리: 놓는 순간 접선 속도를 살리고 가스 한 번 터뜨려 날아가요(목덜미로 파고들기)
    if (!S.flyTarget && S.vel.length() > 9) {
      const fwd = V3(Math.sin(S.yaw), 0, Math.cos(S.yaw));
      S.vel.addScaledVector(fwd, 5.5); S.vel.y += 3.2;
      burst(S.pos.clone().add(V3(0, .8, 0)), 0xffffff, 9, 4, .4, 1.3); vibrate(22);
    }
    S.wire = null; wireLine.visible = anchorMark.visible = false; $('wireBtn').classList.remove('held'); return;
  }
  S.wire = findAnchor(); S.wireLen = Math.max(9, S.wire.distanceTo(S.pos) * .94); S.wireTension = 0;
  wireLine.visible = anchorMark.visible = true;
  anchorMark.position.copy(S.wire);
  $('wireBtn').classList.add('held');
  burst(S.wire, 0xffdd55, 7, 4, .35, .8);
  vibrate(18);
}

/* ---------- 건물 터치 비행 + 건물↔건물 하늘 레일 ----------
   참신안: 단순 와이어보다, 두 지붕을 잇는 빛나는 하늘 레일+증기 부스터 링을 타면
   방향을 잃지 않고 빠르게 이동하고, 중간 링을 지나면 가스가 차요. */
const railGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 33 }, () => V3()));
const railLine = new THREE.Line(railGeo, new THREE.LineBasicMaterial({ color: 0xffd34d, transparent: true, opacity: .95 }));
railLine.frustumCulled = false; railLine.visible = false; scene.add(railLine);
const selectMark = new THREE.Mesh(new THREE.TorusGeometry(3.2, .22, 8, 32), flat(0xffd34d));
selectMark.rotation.x = Math.PI / 2; selectMark.visible = false; scene.add(selectMark);
const railRings = [0, 1].map(() => {
  const r = new THREE.Mesh(new THREE.TorusGeometry(3.4, .28, 8, 28), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .9 }));
  r.visible = false; scene.add(r); return r;
});
function buildingAnchor(b) { return V3(b.x, b.top + 2.5, b.z); }
function setTapMode(mode) {
  S.tapMode = mode; S.linkA = null; selectMark.visible = false;
  $('tapFlyBtn').classList.toggle('on', mode === 'fly');
  $('tapLinkBtn').classList.toggle('on', mode === 'link');
  toast(mode === 'fly' ? '🏠 건물 터치 = 그 건물로 날아가요' : '🪢 건물 두 개를 차례로 터치하면 하늘 레일이 생겨요', 2200);
}
function flyToBuilding(b, afterRail = false) {
  if (!b || b.destroyed) { toast('무너진 건물로는 날아갈 수 없어요'); return; }
  const anchor = buildingAnchor(b);
  S.flyTarget = { building: b, anchor, afterRail, startedAt: performance.now() };
  S.wire = anchor.clone(); S.wireLen = Math.max(9, anchor.distanceTo(S.pos) * .96); wireLine.visible = anchorMark.visible = true; anchorMark.position.copy(anchor);
  selectMark.position.copy(anchor); selectMark.visible = true;
  const dir = anchor.clone().sub(S.pos); const dist = dir.length();
  S.vel.addScaledVector(dir.normalize(), clamp(dist * .55, 18, 42)); S.vel.y += 7;
  burst(anchor, 0xffd34d, 16, 6, .6, 1.2); vibrate(25);
  toast(afterRail ? '하늘 레일 출발 건물로 이동 중…' : '🏠 선택한 건물로 날아갑니다');
}
function railPoint(rail, t) {
  const a = rail.a, b = rail.b;
  const mid = a.clone().lerp(b, .5); mid.y = Math.max(a.y, b.y) + 7 - Math.min(10, a.distanceTo(b) * .06);
  const p0 = a.clone().lerp(mid, t), p1 = mid.clone().lerp(b, t);
  const pt = p0.lerp(p1, t); if (rail.bend) pt.addScaledVector(rail.bend, Math.sin(Math.PI * t)); return pt; // 🪢 방향키로 레일 휘기
}
function startRail(aBuilding, bBuilding) {
  if (!aBuilding || !bBuilding || aBuilding.destroyed || bBuilding.destroyed) { toast('무너진 건물은 하늘 레일로 이을 수 없어요'); return; }
  const a = buildingAnchor(aBuilding), b = buildingAnchor(bBuilding);
  S.rail = { aBuilding, bBuilding, a, b, t: 0, phase: 'toA', length: a.distanceTo(b), ringHit: [false, false], bend: V3() };
  const pos = railGeo.attributes.position.array;
  for (let i = 0; i < 33; i++) { const pt = railPoint(S.rail, i / 32); pos.set([pt.x, pt.y, pt.z], i * 3); }
  railGeo.attributes.position.needsUpdate = true; railLine.visible = true;
  railRings.forEach((r, i) => { r.position.copy(railPoint(S.rail, i ? .68 : .32)); r.lookAt(railPoint(S.rail, (i ? .68 : .32) + .03)); r.visible = true; });
  selectMark.position.copy(b); selectMark.visible = true;
  toast('🪢 하늘 레일 연결! 증기 링을 지나면 가스가 차요', 2400); vibrate([30, 30, 50]);
  flyToBuilding(aBuilding, true);
}
function cancelRail(keepVelocity = true) {
  if (!S.rail) return;
  if (keepVelocity && S.rail.phase === 'ride') {
    const ahead = railPoint(S.rail, Math.min(1, S.rail.t + .04));
    S.vel.copy(ahead.sub(S.pos).normalize().multiplyScalar(38)); S.vel.y += 4;
  }
  S.rail = null; railLine.visible = false; railRings.forEach((r) => { r.visible = false; });
}
function pickBuilding(clientX, clientY) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1), camera);
  const hits = ray.intersectObjects(pickMeshes, false);
  if (!hits.length) return null;
  const hit = hits[0];
  if (hit.object.name === 'pick-tower') return buildings[buildings.length - 1];
  if (hit.instanceId != null && buildings[hit.instanceId] && !buildings[hit.instanceId].destroyed) return buildings[hit.instanceId];
  // 인스턴스 번호가 없을 때 가장 가까운 건물로 보정
  let best = null, bd = 1e9;
  for (const b of buildings) { if (b.destroyed) continue; const d = hit.point.distanceTo(buildingAnchor(b)); if (d < bd) { bd = d; best = b; } }
  return bd < 30 ? best : null;
}
function tapBuilding(b) {
  if (!S.playing || S.over || !b || b.destroyed) return;
  if (S.tapMode === 'fly') { cancelRail(false); flyToBuilding(b); return; }
  if (!S.linkA) {
    S.linkA = b; selectMark.position.copy(buildingAnchor(b)); selectMark.visible = true;
    burst(buildingAnchor(b), 0xffd34d, 18, 6, .6, 1.2);
    toast('첫 건물 선택 완료 · 도착할 건물을 터치하세요', 2200); vibrate(25); return;
  }
  if (S.linkA === b) { toast('다른 건물을 골라 주세요'); return; }
  const a = S.linkA; S.linkA = null; startRail(a, b);
}

/* ---------- 슬로우모션: 공중에서 버튼/키/음성 '슬로우' ----------
   세상(거인)은 0.26배, 플레이어는 0.72배로 느려져 조준할 시간이 생겨요.
   슬로우 중 마법은 가장 가까운 거인 목덜미를 자동 조준합니다. */
function isSlow() { return performance.now() < S.slowUntil; }
function toggleSlow(force) {
  if (!S.playing || S.over) return;
  const now = performance.now();
  if (isSlow() && force !== true) { S.slowUntil = 0; document.body.classList.remove('slowmo'); $('slowBtn')?.classList.remove('on'); toast('슬로우 해제'); return; }
  if (now < S.slowCdUntil) { toast('슬로우 충전 중…'); return; }
  S.slowUntil = now + 1000; S.slowCdUntil = now + 3000; // v98 1초만 순간 슬로우
  document.body.classList.add('slowmo'); $('slowBtn')?.classList.add('on');
  const t = nearestTitan(150); S.lockTitan = t;
  toast(t ? '🐌 1초 슬로우! 거인 자동 조준 — 지금!' : '🐌 1초 슬로우!', 1100);
  vibrate([25, 30, 25]);
  setTimeout(() => { if (!isSlow()) { document.body.classList.remove('slowmo'); $('slowBtn')?.classList.remove('on'); } }, 1050);
}
function nearestTitan(maxDist = 150) {
  let best = null, bd = maxDist;
  for (const t of titans) { if (t.dead) continue; const d = t.pos.distanceTo(S.pos); if (d < bd) { bd = d; best = t; } }
  return best;
}
function mangaOn() { try { return localStorage.getItem('farm-manga') !== 'off'; } catch (e) { return true; } }
function mangaWord(word, big = false) {
  if (!mangaOn()) return;
  let calm = 'normal'; try { calm = localStorage.getItem('mb-calm') || 'normal'; } catch (e) {}
  if (calm === 'quiet' && !big) return;   // 조용히: 큰 사건만
  const layer = $('damageLayer');
  const cap = calm === 'quiet' ? 1 : calm === 'flashy' ? 3 : 2;
  if (layer.querySelectorAll('.manga-word').length >= cap) return;
  const now = performance.now();
  if (now - (mangaWord._at || 0) < (calm === 'quiet' ? 900 : 340)) return;
  mangaWord._at = now;
  const el = document.createElement('div');
  el.className = 'manga-word' + (Math.random() < .5 ? ' inv' : ''); el.textContent = word;
  el.style.left = rand(24, 56) + '%'; el.style.top = rand(16, 38) + '%';
  el.style.transform = `rotate(${rand(-8, 8)}deg)`;
  layer.appendChild(el); setTimeout(() => el.remove(), 820);
}
function speedLines(on = true) {
  document.body.classList.toggle('speedlines', on);
  if (on) { clearTimeout(speedLines._t); speedLines._t = setTimeout(() => document.body.classList.remove('speedlines'), 650); }
}
function escapeGrab(kind) {
  if (!S.grabbed) return false;
  const t = S.grabbed.t; S.grabbed = null; t.stunUntil = performance.now() + 2400; t.mode = 'walk';
  const away = S.pos.clone().sub(t.pos).setY(0).normalize(); S.vel.copy(away).multiplyScalar(32); S.vel.y = 16;
  S.slowUntil = 0; document.body.classList.remove('slowmo');
  toast(kind === 'slash' ? '🗡️ 손가락을 베어 빠져나왔어요! 거인이 움찔해요' : '💨 대쉬로 손아귀에서 빠져나왔어요!', 2200);
  burst(S.pos.clone(), 0xffd34d, 26, 10, .7, 1.5); vibrate([40,30,60]); return true;
}
// 🏎️ v105 속도감(릴스 'How Fast Can You Go?!' 원리만): 속도 단계가 오를수록 FOV가 벌어지고
//    바람줄·비네트·게이지가 단계별로 세져요. 실제 속도 상한은 그대로라 조작감은 안 무너져요.
const SPEED_TIERS = [[16,'순항'],[26,'고속'],[36,'폭주'],[48,'한계돌파']]; // 실제 상한(와이어40·대시54·감기62)에 맞춘 단계
let spdSmooth = 0, spdTier = -1, whooshAt = 0, spdT = 0;
function speedFeel(dt, speed) {
  const nowS = performance.now(), rdt = spdT ? Math.min(.25, (nowS - spdT) / 1000) : dt; spdT = nowS;
  spdSmooth += (speed - spdSmooth) * Math.min(1, rdt * 4.5);   // 실제 시간 기준이라 저프레임에서도 늦지 않아요
  const k = clamp((spdSmooth - 10) / 44, 0, 1);                // 10~54 m/s 구간을 0~1로
  document.documentElement.style.setProperty('--spd', k.toFixed(3));
  let tier = -1; SPEED_TIERS.forEach((t, i) => { if (spdSmooth >= t[0]) tier = i; });
  const g = $('speedGauge');
  if (g) {
    g.classList.toggle('on', tier >= 0 && S.playing && !S.over);
    if (tier >= 0) { g.querySelector('b').textContent = Math.round(spdSmooth * 3.6) + ' km/h';
      g.querySelector('span').textContent = SPEED_TIERS[tier][1]; g.dataset.tier = tier; }
  }
  if (tier > spdTier && tier >= 2) { speedLines(true); vibrate(18); }  // 폭주 진입 순간 한 번만
  spdTier = tier;
  if (speed > 26 && Math.random() < dt * (6 + k * 22))          // 몸을 스치는 바람줄
    burst(S.pos.clone().add(V3(rand(-2.4,2.4), rand(.2,2.6), rand(-2.4,2.4))).addScaledVector(S.vel, -.06), 0xeaf6ff, 2, 3, .32, 2.2);
  // 건물·벽을 가까이 스치면 휙 지나가는 느낌(근접 통과)
  if (speed > 30 && performance.now() - whooshAt > 700) {
    for (const b of buildings) { if (b.destroyed) continue;
      const dx = S.pos.x - b.x, dz = S.pos.z - b.z, r = Math.max(b.w || 10, b.d || 10) * .62 + 3.2;
      if (dx*dx + dz*dz < r*r && S.pos.y < (b.top || b.h || 30)) { whooshAt = performance.now();
        S.cameraKick = Math.max(S.cameraKick, .55); speedLinesFx(.85, 300); vibrate(12); break; } }
  }
  return k;
}
function dash() {
  if (escapeGrab('dash')) return;
  if (titanChg) cancelTitanCharge();   // 대쉬하면 차징 취소
  if (!S.playing || S.over) return;
  cancelRail(true); S.flyTarget = null;
  const f = aimDir(); // 보는 방향으로 먼 거리 대시(하늘 쪽도 가능)
  S.vel.copy(f).multiplyScalar(52); S.vel.y += 3; S.dashUntil = performance.now() + 760;
  S.cameraKick = Math.max(S.cameraKick, .8);
  speedLines(true); mangaWord('푸슝 !');
  burst(S.pos.clone().add(V3(0, 1, 0)), 0xffffff, 26, 9, .55, 1.5);
  burst(S.pos.clone().addScaledVector(f, -3).add(V3(0, 1.2, 0)), 0x9fe8ff, 18, 6, .6, 1.8);
  gasPuff(9, 1.7);   // .110 가스 분사
  vibrate(35);
}
function slash() {
  if (!S.playing || S.over) return;
  if (escapeGrab('slash')) return;
  const now = performance.now();
  if (now - S.slashAt < 330) return;
  S.slashAt = now; S.slashAnimAt = now; S.slashSide = -(S.slashSide || 1); // v98 좌우 번갈아 칼질
  $('slashFlash').classList.remove('on'); void $('slashFlash').offsetWidth; $('slashFlash').classList.add('on'); mangaWord('서걱!');
  if (playerMesh.line && playerMesh.line.userData.motion) { playerMesh.line.userData.motion.castKey = 'bigslash'; playerMesh.line.userData.motion.castAt = now * .001; }
  if (!REAL) slashArcFx(S.pos.clone().addScaledVector(facing(), 3.2).add(V3(0, 1.6, 0)), 0xffffff, 4.6); // 팔 휘두르는 궤적
  else bladeTrails.arc(S.pos.clone().add(V3(0, 1.4, 0)), S.yaw, { side: S.slashSide, radius: 2.9, tilt: S.slashSide * .35 });   // .110 쌍칼 강철 궤적
  if (S.blade <= 0) { toast('칼날이 다 닳았어요 · 지붕에서 잠시 쉬면 교체돼요'); return; }
  S.blade = Math.max(0, S.blade - 4);

  let best = null, bestDist = 1e9, crit = false;
  for (const t of titans) {
    if (t.dead) continue;
    const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
    const nd = nape.distanceTo(S.pos.clone().add(V3(0, 1.4, 0)));
    const bodyDist = t.pos.clone().add(V3(0, t.mesh.height * .62, 0)).distanceTo(S.pos);
    if (nd < 8.5 * t.mesh.scale && nd < bestDist) { best = t; bestDist = nd; crit = true; }
    else if (!crit && bodyDist < 10 * t.mesh.scale && bodyDist < bestDist) { best = t; bestDist = bodyDist; crit = false; }
  }
  const hitPos = S.pos.clone().addScaledVector(facing(), 3).add(V3(0, 1.5, 0));
  if (!best) {
    // 멀리서도 마법 참격이 날아가 베어요 (8번 베기와 같은 연출)
    const aim = skillTargetPoint(); // v101 베기도 영점 지점 그대로
    const t = aim.titan || null;
    const point = aim.point.clone();
    const from = S.pos.clone().add(V3(0, 2.2, 0)).addScaledVector(facing(), 3);
    setTimeout(() => { if (!S.playing || S.over) return; // 팔이 다 휘둘러진 순간 참격이 나가요
      const f2 = S.pos.clone().add(V3(0, 2.2, 0)).addScaledVector(facing(), 3);
      vfxShots.push(vfx.slashWave(f2, point.clone().sub(f2).normalize(), { ...SKILL_BY_KEY.bigslash, col: 0xff3333, glow: 0xff6666, speed: 68, size: 2.4, range: Math.max(20, f2.distanceTo(point)) }, () => {}));
      slashArcFx(point, 0xff2222, 7); }, 150);
    Sfx.skill && Sfx.skill('slash');
    if (t) hurtTitan(t, 46, point, !!aim.crit);
    damageBuildings(point, 9, .5, '마법 베기');
    toast(t ? '🗡️ 마법 참격이 날아가 벴어요!' : '🗡️ 마법 참격!', 1000);
    return;
  }
  realStrike(best, crit);   // .110 목덜미로 파고드는 회전베기
  const speedBonus = clamp(S.vel.length() * 1.15, 0, 55);
  const dmg = Math.round(crit ? 115 + speedBonus : 24 + speedBonus * .35);
  counterBossTele(best, dmg, crit);   // .109 베기로도 예고 상쇄
  damageTitanPart(best, dmg, crit ? (() => { const v = new THREE.Vector3(); best.mesh.nape.getWorldPosition(v); return v; })() : hitPos, crit);
  best.hitCount = (best.hitCount || 0) + 1;
  { const away = best.pos.clone().sub(S.pos).setY(0).normalize();
    best.phys = { t: 0, dur: .9, dx: away.x, dz: away.z, kp: clamp(dmg / 80, .3, 1.3) };
    best.pos.addScaledVector(away, 1.3 * best.mesh.scale * clamp(dmg / 70, .3, 1.2));
  }
  best.hp -= dmg; showTitanHp(best);
  if (crit && best.colossus) best.hitCount++; // .107 보스는 목덜미 크리티컬도 2타분만 — 한 방에 안 죽어요
  else if (crit) best.hp = 0; // 일반 거인 목덜미 크리티컬 = 바로 파괴
  const nape = new THREE.Vector3(); best.mesh.nape.getWorldPosition(nape);
  if (REAL && best.mesh.real) { const at = crit ? nape : hitPos; woundFx(at, crit, best); slashFlesh(best, at, crit); }
  else burst(crit ? nape : hitPos, crit ? 0xff2222 : 0xff8866, crit ? 34 : 18, crit ? 13 : 8, .8, crit ? 1.5 : 1);
  damageText((crit ? '목덜미! ' : '') + dmg, crit);
  S.shake = Math.max(S.shake, crit ? .55 : .25);
  vibrate(crit ? [35, 30, 70] : 35);
  if (best.hp <= 0 || best.hitCount >= (best.hitsToKill || 2)) killTitan(best);
  else if (crit) toast(best.colossus ? `👑 보스 목덜미 크리티컬! ${best.hitCount}/${best.hitsToKill}타 — 계속 노리세요` : '깊게 벴어요! 한 번 더 목덜미를 노리세요');
}
function killTitan(t) {
  if (t.dead) return;
  polishRecord('titanKills', 1); polishRecord('kills', 1);
  t.dead = true; t.deathAt = performance.now(); clearBossTele(t);
  if (!t._netKill && !t.holeFoe && coop.linked) coop.emit('k', { i: t.idx });
  if (t.holeFoe) { S.holeKills = (S.holeKills || 0) + 1; S.ki = Math.min(100, S.ki + 8); } // .107 구멍 침입자는 13마리 카운트와 별개, 기 보상
  else S.kills++;
  burst(t.pos.clone().add(V3(0, t.mesh.height * .8, 0)), 0xffffff, 42, 10, 1.25, 2.0);
  burst(t.pos.clone().add(V3(0, t.mesh.height * .8, 0)), 0xff3333, 24, 12, .8, 1.3);
  if (t.mesh.real) realKill(t);   // .110 목덜미가 잘리면 김을 뿜으며 앞으로 쓰러져요
  else { shatterTitan(t); t.mesh.root.visible = false; }
  mangaWord('쿠와아 !', true);
  toast(t.holeFoe ? '🕳️ 구멍 침입자 처치! 기 +8 — 구멍이 또 열릴 수 있어요' : t.colossus ? `👑 ${t.bossName || '초대형 보스'} 격파!! 스테이지 보스를 쓰러뜨렸어요` : t.dragon ? '💥 아스트라곤 격추!' : '💥 거인 파괴! 증기가 피어오릅니다', t.colossus ? 3200 : 1800);
  if (!t.holeFoe) parent.postMessage({ type: 'hs-reward', gems: t.colossus ? 3 : 1 }, '*');
  updateHud();
}

/* ---------- .110 실사 공격 연출: 가스 분사·회전베기·핏안개→증기·쓰러져 증발 ----------
   핏안개는 붉게 튀었다가 곧 하얀 김으로 바뀌어 사라져요(잔혹 묘사 없이 손맛만). 조용히 모드면 양을 줄여요. */
const RFX = { gasAcc: 0, spin: null };
const _rv = V3(), _rv2 = V3();
function gasPuff(n = 3, power = 1) {
  if (n >= 4) try { Sfx.gas && Sfx.gas(Math.min(1.4, power)); } catch (e) {}
  const back = S.vel.lengthSq() > 4 ? S.vel.clone().normalize().negate() : facing().negate();
  const side = V3(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
  for (const sd of [-1, 1]) {
    const p = S.pos.clone().add(V3(0, 1.0, 0)).addScaledVector(side, sd * .45).addScaledVector(back, .7);
    smoke.burst(p, n, { vel: back.clone().multiplyScalar(10 * power).addScaledVector(S.vel, .3), spread: 2.4, size: .75, grow: 3.6, life: .7, alpha: .55, drag: 2.8, rise: .6, color: 0xffffff, color2: 0xd4d8dc });
  }
}
function steamAt(p, n, size = 2.6, life = 2.4, alpha = .3, up = 3.5) { smoke.burst(p, n, { vel: V3(0, up, 0), spread: 3.2, size, grow: 3.2, life, alpha, rise: 2.6, drag: 1.1 }); }
function bloodMist(p, dir, n = 16, k = 1) {
  if (titanCalm() === 'quiet') n = Math.ceil(n * .35);
  smoke.burst(p, n, { vel: dir.clone().multiplyScalar(9 * k), spread: 5.5 * k, size: .85 * k, grow: 2.6, life: .75, alpha: .78, drag: 3.2, rise: .5, color: 0x8a0c08, color2: 0xd8ccc8 });
}
function woundFx(point, crit, t) {   // 맞은 자리: 핏안개 + 김 (상처가 뜨겁게 증발)
  const sc = t ? t.mesh.scale : 1;
  const out = point.clone().sub(t ? t.pos.clone().setY(point.y) : S.pos).setY(.25).normalize();
  bloodMist(point, out, crit ? 26 : 12, clamp(sc * .7, .8, 2.2));
  steamAt(point, crit ? 14 : 7, 2.2 * clamp(sc * .6, .8, 2.4), 2.2);
}
function slashFlesh(t, at, crit) {   // .111 진짜 베인 감각: 깊은 칼자국 + 살점 + 화면 베기선 + 멈칫
  const sc = t.mesh.scale, side = S.slashSide || 1;
  cutMarks.add(t.mesh, at, (crit ? 4.2 : 2.6) * clamp(sc * .55, .8, 2.6), side * (crit ? .25 : .6) + rand(-.2, .2));
  if (crit) cutMarks.add(t.mesh, at.clone().add(V3(0, -.6 * sc, 0)), 3.2 * clamp(sc * .55, .8, 2.6), -side * .35);
  if (titanCalm() !== 'quiet') { const out = at.clone().sub(t.pos.clone().setY(at.y)).setY(.3).normalize();
    gibs.burst(at, out, crit ? 12 : 5, clamp(sc * .45, .7, 2.2), (p) => steamAt(p.clone().setY(.6), 2, 1.4, 1.6, .28, 2.5)); }
  slashScreen(side, crit); try { Sfx.cut && Sfx.cut(crit); } catch (e) {}
  titanHitstop = Math.max(titanHitstop, crit ? .12 : .06);
}
function slashScreen(side, crit) {   // 화면을 가로지르는 날카로운 베기선(0.18초)
  let el = document.getElementById('realSlashFx');
  if (!el) { el = document.createElement('div'); el.id = 'realSlashFx'; document.body.appendChild(el); }
  el.className = ''; void el.offsetWidth;
  el.style.setProperty('--rot', (side > 0 ? -18 : 18) + rand(-8, 8) + 'deg');
  el.className = crit ? 'on crit' : 'on';
}
const SKILL_SMOKE = { fire: [0x3a2a22, 0x8a7a70, 1], firewave: [0x3a2a22, 0x8a7a70, 1], meteor: [0x4a3a2e, 0xb0a08c, 1.4], terra: [0x8a7458, 0xc8b496, 1.3], aptdrop: [0x6a6058, 0xb8ada0, 1.5],
  frost: [0xe8f4ff, 0xffffff, .8], tidal: [0xdfeeff, 0xffffff, 1.1], blackhole: [0x1a1024, 0x4a3a5a, 1], sinkhole: [0x6a5a48, 0xb0a08a, 1.2], kon: [0x5a4a40, 0xa89888, 1.1], bigslash: [0xd8d0c8, 0xffffff, .7], runebeam: [0x3a3050, 0x9a90b0, .8] };
function realSkillImpact(key, point, radius, titan) {
  const sm = SKILL_SMOKE[key]; if (!sm) return;
  const k = sm[2] * clamp(radius / 9, .7, 2.4), q = isPad ? .6 : 1;
  const ground = point.clone(); ground.y = Math.max(.5, groundHeight(point) + .5);
  smoke.burst(point, Math.round(14 * q * k), { vel: V3(0, 6 * k, 0), spread: 6 * k, size: 2.6 * k, grow: 3.4, life: 2.4, alpha: .55, color: sm[0], color2: sm[1], rise: 3, drag: 1.4 });   // 연기 기둥
  for (let i = 0; i < Math.round(16 * q); i++) { const a = i / 16 * Math.PI * 2;   // 바닥을 쓸고 퍼지는 흙먼지 고리
    smoke.burst(ground, 1, { vel: V3(Math.cos(a) * 18 * k, .8, Math.sin(a) * 18 * k), spread: 1.5, size: 2.2 * k, grow: 3, life: 1.6, alpha: .42, color: sm[1], color2: sm[1], rise: .3, drag: 2.2 }); }
  if (key === 'fire' || key === 'firewave' || key === 'meteor') smoke.burst(point, Math.round(10 * q), { vel: V3(0, 10, 0), spread: 8 * k, size: .5, grow: .4, life: 1.1, alpha: .95, color: 0xffa040, color2: 0xff3a10, rise: 4, drag: .8 });   // 불씨
  if (titan && titan.mesh.real) steamAt(point, Math.round(8 * q), 2.4 * k, 2.4, .32, 4);
  const d = point.distanceTo(S.pos); if (d < 120) S.shake = Math.max(S.shake, clamp(.7 - d / 200, .15, .7) * sm[2]);
}
function realStrike(t, crit) {   // 회전베기: 몸을 두 바퀴 돌리며 목덜미로 파고들어요
  const now = performance.now();
  RFX.spin = { t0: now, side: S.slashSide || 1, dur: crit ? .46 : .3, turns: crit ? 2 : 1 };
  if (!REAL) return;
  bladeTrails.arc(S.pos.clone().add(V3(0, 1.3, 0)), S.yaw, { spin: true, side: S.slashSide || 1, radius: crit ? 4.4 : 3.4, tilt: crit ? .15 : .4, color: crit ? 0xffb0a0 : 0x9fd8ff });
  if (crit && t) { const nape = V3(); t.mesh.nape.getWorldPosition(nape);
    const to = nape.sub(S.pos); const d = to.length();
    if (d > 1.5) S.vel.addScaledVector(to.normalize(), clamp(d * 2.2, 6, 22));   // 파고드는 돌진
    gasPuff(6, 1.4); S.cameraKick = Math.max(S.cameraKick, 1); }
  Sfx.skill && Sfx.skill('slash');
}
function realKill(t) {
  const now = performance.now(), sc = t.mesh.scale;
  const nape = V3(); t.mesh.nape.getWorldPosition(nape);
  const back = V3(-Math.sin(t.yaw), .35, -Math.cos(t.yaw)).normalize();
  bloodMist(nape, back, 34, clamp(sc * .8, 1, 2.6));
  setTimeout(() => steamAt(nape, 20, 3 * clamp(sc * .6, 1, 2.6), 3.2, .38, 6), 160);   // 핏안개가 먼저 보이고, 뒤따라 김
  t.mesh.hpBar.visible = false; t.mesh.napeRing.visible = false;
  t.deathRoll = rand(-.35, .35); t.fell = false; t.deathY = t.mesh.root.position.y;
  t.mesh.root.rotation.order = 'YXZ'; t.mesh.root.rotation.set(0, t.yaw, 0);   // 자기 앞쪽으로 쓰러지게
  if (t.mesh.nape.material) { t.mesh.nape.material.emissive && t.mesh.nape.material.emissive.setHex(0x000000); t.mesh.nape.material.color.setHex(0x4a0a08); }
  S.slowUntil = Math.max(S.slowUntil || 0, now + (t.colossus ? 900 : 620));   // 처치 순간 슬로모션
  S.cameraKick = Math.max(S.cameraKick, 1.2); impactFrame(1.25);
  S.shake = Math.max(S.shake, .6); vibrate([40, 30, 90]);
}
function realDeath(t, k, dt) {   // 반환 true = 치워도 됨
  const m = t.mesh, sc = m.scale, H = m.height;
  const f = clamp(k / 1.45, 0, 1), fall = f * f * (1.6 - .6 * f);   // 무릎부터 꺾여 가속하며 쓰러짐
  m.root.rotation.x = fall * (Math.PI / 2 - .06);
  m.root.rotation.z = (t.deathRoll || 0) * fall;
  m.root.position.y = (t.deathY || 0) * (1 - f) + fall * .9 * sc;
  m.limbs.knees.forEach((kn) => { kn.rotation.x = .9 * Math.min(1, f * 2) * (1 - fall * .6); });
  m.limbs.arms.forEach((a, i) => { a.rotation.x = -.6 * fall; a.rotation.z = (i ? 1 : -1) * (.2 + fall * .5); });
  m.head.rotation.x = .3 * fall;
  const fwd = V3(Math.sin(t.yaw), 0, Math.cos(t.yaw));
  if (f >= 1 && !t.fell) {   // 땅에 부딪히는 순간: 흙먼지 파도 + 흔들림
    t.fell = true;
    for (let i = 0; i < 6; i++) { const u = i / 5; const p = t.pos.clone().addScaledVector(fwd, H * u * .9).add(V3(0, .6, 0));
      burst(p, 0xcbb59a, 10, 9 * clamp(sc * .5, .8, 2), .9, 2.2);
      smoke.burst(p, 4, { vel: V3(0, 2, 0), spread: 9, size: 3 * clamp(sc * .5, .8, 2.5), grow: 2.4, life: 2.2, alpha: .38, color: 0xb9a68c, color2: 0xcabba4, rise: .4, drag: 1.6 }); }
    if (t.pos.distanceTo(S.pos) < 90) S.shake = Math.max(S.shake, .9);
    if (t.pos.distanceTo(S.pos) < 220) try { Sfx.fall && Sfx.fall(); } catch (e) {}
    vibrate([60, 30, 60]);
  }
  // 증발: 쓰러진 몸 전체에서 김이 솟고, 살이 검붉게 타며 꺼져 가요
  const evap = clamp((k - 1.2) / 5, 0, 1);
  const rate = (isPad ? 14 : 24) * (1 - evap * .5) * clamp(sc * .6, .8, 2);
  t.steamAcc = (t.steamAcc || 0) + dt * rate;
  while (t.steamAcc >= 1) { t.steamAcc -= 1;
    const u = Math.random(), p = t.pos.clone().addScaledVector(fwd, H * (f > .5 ? u * .95 : u * .3)).add(V3(rand(-1.5, 1.5) * sc, (f > .5 ? 1.6 : H * (1 - u)) * (f > .5 ? sc : 1) * (f > .5 ? 1 : .9), rand(-1.5, 1.5) * sc));
    steamAt(p, 1, 2.4 * clamp(sc * .6, .8, 2.6), 2.6, .4, 4.5); }
  if (m.skin) {
    const c0 = new THREE.Color(m.skin.userData.c0 == null ? (m.skin.userData.c0 = m.skin.color.getHex()) : m.skin.userData.c0);
    m.skin.color.copy(c0).lerp(new THREE.Color(0x6a4034), evap * .8);
    m.skin.emissive.setHex(0x1c0806).lerp(new THREE.Color(0x3a0c04), Math.sin(evap * Math.PI) * .9); }
  if (k > 4.2) { const sink = (k - 4.2) / 3; m.root.position.y -= sink * 2.4 * sc; m.root.scale.setScalar(Math.max(.2, 1 - sink * .35)); }
  return k > 7.2;
}
function realTick(dt, now) {   // 매 프레임: 가스·거인 김·회전베기 자세·입자 갱신
  if (S.playing && !S.over) {
    const flying = !!(S.wire || S.flyTarget || (S.rail && S.rail.phase === 'ride'));
    const boosting = now < (S.dashUntil || 0) || now < (S.wireReelUntil || 0);
    if (flying || boosting) { RFX.gasAcc += dt * (boosting ? (isPad ? 26 : 40) : (isPad ? 9 : 15));
      while (RFX.gasAcc >= 1) { RFX.gasAcc -= 1; gasPuff(1, boosting ? 1.2 : .7); } }
    for (const t of titans) { if (t.dead || !t.mesh.real) continue;   // 거인 몸은 뜨거워 늘 김이 조금씩
      const hurt = 1 - clamp(t.hp / t.maxHp, 0, 1), broken = partBroken(t, 'arm') + partBroken(t, 'leg');
      t.steamAcc = (t.steamAcc || 0) + dt * (.7 + hurt * 4 + broken * 2.2) * (isPad ? .6 : 1);
      while (t.steamAcc >= 1) { t.steamAcc -= 1; t.mesh.head.getWorldPosition(_rv);
        _rv.y -= t.mesh.height * rand(.05, .35); _rv.x += rand(-2, 2) * t.mesh.scale; _rv.z += rand(-2, 2) * t.mesh.scale;
        steamAt(_rv, 1, 1.6 * clamp(t.mesh.scale * .6, .8, 2.4), 2.2, .22 + hurt * .2, 3); } }
  }
  if (RFX.spin) { const sp = RFX.spin, k = (now - sp.t0) / 1000 / sp.dur;
    if (k >= 1) RFX.spin = null;
    else { const e = 1 - Math.pow(1 - k, 3); playerMesh.root.rotation.y += sp.side * e * Math.PI * 2 * sp.turns;
      playerMesh.blades.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * 1.35; arm.rotation.x = -1.2; }); } }
  if (speedStreaks) speedStreaks.update(dt, S.playing && !S.over && !S.transition ? S.vel.length() : 0);
  if (gibs) gibs.update(dt * (isSlow() ? .45 : 1));
  for (const t of titans) { const eyes = t.mesh.eyes; if (!eyes || t.dead) continue;   // 깜빡임 + 플레이어를 노려보는 눈동자
    if (!t.blinkAt || now > t.blinkAt + 160) t.blinkAt = now + rand(1800, 5200);
    const bk = now > t.blinkAt && now < t.blinkAt + 160 ? Math.sin((now - t.blinkAt) / 160 * Math.PI) : 0;
    for (const eg of eyes) { eg.userData.lidT.rotation.x = .25 + bk * 1.05; eg.userData.lidB.rotation.x = -bk * .5;
      _rv.copy(S.pos); _rv.y += 1.2; eg.worldToLocal(_rv); const a = Math.atan2(_rv.x, _rv.z), b = Math.atan2(_rv.y, Math.hypot(_rv.x, _rv.z));
      eg.rotation.y = clamp(eg.rotation.y + clamp(a, -.5, .5) * .15, -.45, .45); eg.rotation.x = clamp(eg.rotation.x - clamp(b, -.4, .4) * .15, -.35, .35); } }
  smoke.update(dt * (isSlow() ? .45 : 1), camera, scene.fog);
  bladeTrails.update(dt * (isSlow() ? .5 : 1));
}

/* ---------- 원래 스킬 동기화: battle/skills.js 정의를 그대로 사용 ---------- */
const SKILL_KI = { barrier: 10, fire: 5, frost: 8, meteor: 12, blackhole: 20, voidgrip: 18, kon: 35, sinkhole: 20, bigslash: 20, aptdrop: 25, tidal: 25, runebeam: 20, firewave: 20, terra: 25, shadow: 12 };
const SKILL_COL = { barrier: 0x57b6ff, fire: 0xff7a2a, frost: 0x7fd0ff, meteor: 0xffb04a, blackhole: 0x7a3cff, voidgrip: 0x9b6bff, kon: 0xff2a3a, sinkhole: 0xb06bff, bigslash: 0xff3333, aptdrop: 0xff8a3a, tidal: 0x1a9fff, runebeam: 0x8a5cff, firewave: 0xff5a2a, terra: 0xffa04a, shadow: 0x8a5cff, domain: 0xff2a4a };
const skillButtons = new Map();
/* v102 차징 (거인 진격) — 하늘게임처럼 결계·그림자 이동을 뺀 전 공격 스킬을 꾹 눌러 차징해요.
   톡=빠른 약공격, 길게=위력·범위·건물 파괴가 chargeScale 공통표로 커지고, 떼는 순간 영점으로 재조준해요. */
const titanChargeable = (sk) => !!sk && !['barrier', 'shadow'].includes(sk.key);
let titanChg = null;
function titanChargeGauge() {
  let el = $('titanChargeGauge');
  if (!el) { el = document.createElement('div'); el.id = 'titanChargeGauge';
    el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 104px);transform:translateX(-50%);z-index:65;min-width:200px;max-width:74vw;padding:6px 12px;border-radius:15px;background:rgba(18,24,40,.66);border:1.5px solid rgba(255,255,255,.45);color:#fff8ea;text-align:center;pointer-events:none;display:none;font-weight:900;font-size:13px';
    el.innerHTML = '<b></b><div style="height:10px;border-radius:6px;background:rgba(255,255,255,.18);overflow:hidden;margin-top:5px"><i style="display:block;height:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#ffd27a,#ff8a3a,#fff3b0)"></i></div>';
    document.body.appendChild(el); }
  return el;
}
function beginTitanCharge(n, src, pid, ev) {
  const sk = TEN_SKILLS.find((x) => x.n === n);
  if (!sk || !titanChargeable(sk) || !S.playing || S.over) return false;
  if ((S.skillCd[sk.key] || 0) > performance.now()) { toast(`${skillNameLabel(sk)} · 쿨타임 중`); return false; }
  if (!canPaySkillKi(SKILL_KI[sk.key] ?? 50)) { toast(`기가 부족해요 · ${sk.kr}`); return false; }
  titanChg = { n, src, pid, t0: performance.now(), key: sk.key, x0: ev ? ev.clientX : 0, y0: ev ? ev.clientY : 0, dx: 0, dy: 0, aimOn: false };
  titanChargeGauge().style.display = 'block'; skillButtons.get(sk.key)?.classList.add('charging');
  return true;
}
let titanAimMark = null;
function titanChargeAim() {
  if (!titanChg || !titanChg.aimOn) return null;
  const base = skillTargetPoint();
  const point = base.point;
  const f = facing(), rx = -f.z, rz = f.x;   // 화면 오른쪽
  const baseDist = Math.hypot(point.x - S.pos.x, point.z - S.pos.z) || 42;
  const lat = clamp(titanChg.dx / 118, -1.4, 1.4) * (6 + baseDist * .42);
  const fwdOff = clamp(-titanChg.dy / 118, -1.4, 1.4) * 55;   // 위로 밀면 멀리, 아래로 당기면 가까이
  let x = point.x + rx * lat + f.x * fwdOff, z = point.z + rz * lat + f.z * fwdOff;
  const dd = Math.hypot(x - S.pos.x, z - S.pos.z);
  if (dd > 150) { x = S.pos.x + (x - S.pos.x) / dd * 150; z = S.pos.z + (z - S.pos.z) / dd * 150; }
  // v101 지정한 지점 그대로: 드래그 지점 근처 거인이 있으면 몸통 표면으로 붙고, 없으면 그 땅 지점에 정확히 떨어져요.
  let p = V3(x, 0, z); p.y = Math.max(0, groundHeight(p));
  let snapTitan = null, snapCrit = false, bestSnap = 1e9;
  for (const t of titans) {
    if (t.dead) continue;
    const baseY = t.pos.y + (t.jumpY || 0), H = t.mesh.height, r = Math.max(2.4, H * .17);
    const dxz = Math.hypot(t.pos.x - x, t.pos.z - z);
    if (dxz < r + 7 && dxz < bestSnap) {
      bestSnap = dxz; snapTitan = t;
      const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
      snapCrit = Math.hypot(nape.x - x, nape.z - z) < r * .8;
      p = snapCrit ? nape.clone() : V3(t.pos.x, baseY + H * .66, t.pos.z);
    }
  }
  return { point: p, titan: snapTitan, crit: snapCrit, locked: !!snapTitan, dist: Math.round(p.distanceTo(S.pos)) };
}
function cancelTitanCharge() { if (titanChg) skillButtons.get(titanChg.key)?.classList.remove('charging'); titanChg = null; const el = $('titanChargeGauge'); if (el) el.style.display = 'none'; if (titanAimMark) titanAimMark.visible = false; vfx.charge(0, null); }
function releaseTitanCharge(src, cancel) {
  const c = titanChg; if (!c || c.src !== src) return false;
  const held = (performance.now() - c.t0) / 1000, lv = clamp(held / 1.2, 0, 1);
  const aim = (!cancel && c.aimOn) ? titanChargeAim() : null;
  cancelTitanCharge();
  if (cancel) return true;
  return castSkill(c.n, held < .2 ? 0 : lv, aim ? aim.point : null, aim);
}
function stepTitanCharge(dt) {
  if (!titanChg) return;
  if (!S.playing || S.over) { cancelTitanCharge(); return; }
  const sk = TEN_SKILLS.find((x) => x.n === titanChg.n);
  const lv = clamp((performance.now() - titanChg.t0) / 1200, 0, 1), sc = chargeScale(lv);
  const aim = titanChargeAim(); titanChg.aimTitan = aim ? aim.titan : null;
  const _sp = aim ? null : skillTargetPoint(); titanChg.locked = !!(aim ? aim.titan : _sp.locked);
  const { point } = aim ? { point: aim.point } : _sp; // v101 마커=착탄 지점
  if (aim) {
    if (!titanAimMark) { titanAimMark = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 36), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); titanAimMark.rotation.x = -Math.PI / 2; scene.add(titanAimMark); }
    titanAimMark.visible = true; titanAimMark.position.copy(point); titanAimMark.lookAt(camera.position);
    titanAimMark.material.color.setHex(aim.titan ? 0xff2a2a : SKILL_COL[titanChg.key]); // v102 거인에 붙으면 마커도 빨강
    titanAimMark.scale.setScalar(1 + .12 * Math.sin(performance.now() / 140));
  } else if (titanAimMark) titanAimMark.visible = false;
  vfx.charge(dt, { on: true, key: titanChg.key, fp: S.fp ? 1 : 0, from: S.pos.clone(), to: point, level: lv,
    col: SKILL_COL[titanChg.key], radius: Math.max(3, (SKILL_BY_KEY[titanChg.key].splash || 3) * 1.35 * sc.splash) });
  const el = titanChargeGauge();
  el.querySelector('b').textContent = `${sk.em} ${sk.kr} ${sc.stage >= 3 ? '풀차징!' : sc.stage ? sc.stage + '단 ' : ''}${sc.stage >= 3 ? '' : Math.round(lv * 100) + '%'}${aim ? ' · 🎯' + aim.dist + 'm' + (aim.titan ? ' 🔴 거인 직격' : ' 지정 지점') : titanChg.locked ? ' · 🔴 영점 잠금' : ' · 영점 조준·드래그 지정'} · 떼면 발사`;
  el.querySelector('i').style.transform = `scaleX(${lv.toFixed(3)})`;
}
function bindQuickSkill(btn, fire) {
  // v100: 누른 뒤 90ms 안에 가로 드래그가 아니면 발동, 손을 떼면 즉시 발동.
  // 스킬 칸을 좌우로 굴리는 드래그는 취소돼서 스크롤과 겹치지 않고, 조이스틱을 잡은 채 다른 손가락으로도 돼요.
  let pend = null;
  btn.addEventListener('pointerdown', (e) => {
    if (pend) return;
    const p = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, timer: 0 };
    pend = p;
    p.timer = setTimeout(() => { if (pend === p) { pend = null; fire(); } }, 90);
  });
  btn.addEventListener('pointermove', (e) => {
    if (!pend || e.pointerId !== pend.pid) return;
    if (Math.abs(e.clientX - pend.x0) > 14 && Math.abs(e.clientX - pend.x0) > Math.abs(e.clientY - pend.y0)) { clearTimeout(pend.timer); pend = null; }
  });
  const up = (e) => { if (!pend || e.pointerId !== pend.pid) return; clearTimeout(pend.timer); pend = null; fire(); };
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', (e) => { if (pend && e.pointerId === pend.pid) { clearTimeout(pend.timer); pend = null; } });
  btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }); // pointer로 이미 발동, click 중복 방지
}
function buildSkillDock() {
  const dock = $('skillDock');
  // v99 아래 스킬 칸 좌우 드래그 이동. 전역 touchmove 차단 때문에 네이티브 스크롤이 막혀 있어 포인터로 직접 굴려요.
  // 가로로 끌면 스킬 목록이 따라오고(관성 포함), 끌고 뗀 뒤의 click은 막아 스킬 오발을 방지해요.
  // 세로 드래그는 차징 스킬(1·2번) 조준으로 그대로 둬요. 방향키를 잡은 다른 손가락과도 동시에 돼요.
  { let drag = null, suppressClickUntil = 0, momentum = 0;
    dock.addEventListener('pointerdown', (e) => {
      cancelAnimationFrame(momentum);
      drag = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, left0: dock.scrollLeft, moved: false, lastX: e.clientX, lastT: performance.now(), vel: 0 };
    });
    dock.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        drag.moved = true; dock.classList.add('dragging');
        if (titanChg && titanChg.src === 'button' && titanChg.pid === e.pointerId) cancelTitanCharge(); // 가로 드래그는 스크롤, 차징 발사 취소
      }
      if (!drag.moved) return;
      e.preventDefault(); e.stopPropagation();
      dock.scrollLeft = drag.left0 - dx;
      const now = performance.now(), dt = Math.max(1, now - drag.lastT);
      drag.vel = (drag.lastX - e.clientX) / dt; drag.lastX = e.clientX; drag.lastT = now;
    });
    const dragEnd = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const wasMoved = drag.moved, vel = drag.vel; drag = null; dock.classList.remove('dragging');
      if (!wasMoved) return;
      e.preventDefault(); e.stopPropagation();
      suppressClickUntil = performance.now() + 350;
      let v = Math.max(-2.4, Math.min(2.4, vel)) * 16; // px/frame 관성
      const glide = () => { if (Math.abs(v) < .35) return; dock.scrollLeft += v; v *= .92; momentum = requestAnimationFrame(glide); };
      if (Math.abs(v) >= .35) momentum = requestAnimationFrame(glide);
    };
    dock.addEventListener('pointerup', dragEnd); dock.addEventListener('pointercancel', dragEnd);
    dock.addEventListener('click', (e) => { if (performance.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
    dock.addEventListener('wheel', (e) => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0); if (d) { e.preventDefault(); dock.scrollLeft += d; } }, { passive: false });
  }
  for (const sk of TEN_SKILLS) {
    const b = document.createElement('button');
    b.innerHTML = `${sk.em}<small>${sk.key === 'barrier' ? '결계' : sk.n + ' ' + (sk.krShort || sk.kr)}</small>`;
    b.title = `${skillNameLabel(sk)} · 기 ${SKILL_KI[sk.key]} · 쿨 ${sk.cd}초`;
    if (titanChargeable(sk)) { // v102 전 공격 스킬 차징(톡=약공격)
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (beginTitanCharge(sk.n, 'button', e.pointerId, e)) { try { b.setPointerCapture(e.pointerId); } catch (_) {} } });
      b.addEventListener('pointermove', (e) => { if (titanChg && titanChg.src === 'button' && titanChg.pid === e.pointerId) { titanChg.dx = e.clientX - titanChg.x0; titanChg.dy = e.clientY - titanChg.y0; if (Math.hypot(titanChg.dx, titanChg.dy) > 10) titanChg.aimOn = true; } });
      b.addEventListener('pointerup', (e) => { if (titanChg && titanChg.src === 'button' && titanChg.pid === e.pointerId) { titanChg.dx = e.clientX - titanChg.x0; titanChg.dy = e.clientY - titanChg.y0; releaseTitanCharge('button'); } });
      b.addEventListener('pointercancel', (e) => { if (titanChg && titanChg.src === 'button' && titanChg.pid === e.pointerId) releaseTitanCharge('button', true); });
    } else bindQuickSkill(b, () => castSkill(sk.n)); // 결계·그림자는 즉시(방어·이동)
    dock.appendChild(b); skillButtons.set(sk.key, b);
  }
  // 💀 v98 영역전개도 스킬 칸 안에 같은 규격 버튼으로
  const db = document.createElement('button');
  db.id = 'domainBtn'; db.className = 'domain-skill';
  db.innerHTML = '💀<small>영역전개</small>';
  db.title = '영역전개 · 기 4칸(풀충전) · 게임당 2회';
  bindQuickSkill(db, castDomain); // v100 영역전개도 비행 중 톡 발동
  dock.appendChild(db); skillButtons.set('domain', db);
}
buildSkillDock();
/* 🎯 v101 영점 조준: 화면 중앙 하얀 점에서 나가는 실제 카메라 광선이 닿는 지점이 곧 착탄 지점이에요.
   거인 몸통(캡슐)·목덜미(구)를 건물·성벽·땅과 함께 가장 가까운 순으로 판정해서,
   건물 뒤 거인을 노리면 건물에, 거인을 노리면 거인 몸에 정확히 발생해요.
   와이어 비행·슬로우 중에는 영점 근처 거인을 더 넓게 붙잡아(자석 조준) 흔들려도 직격해요. */
function titanBodyPoint(t, ratio = .66) {
  return V3(t.pos.x, t.pos.y + (t.jumpY || 0) + t.mesh.height * ratio, t.pos.z);
}
function titanAimLive(direct) {
  if (!direct || !direct.titan || direct.titan.dead) return null;
  if (direct.crit) { const v = new THREE.Vector3(); direct.titan.mesh.nape.getWorldPosition(v); return v; }
  return titanBodyPoint(direct.titan, direct.ratio ?? .66);
}
function raySegClosest(o, d, a, b) {
  const u = d, v = b.clone().sub(a), w = o.clone().sub(a);
  const A = u.dot(u), B = u.dot(v), C = v.dot(v), D = u.dot(w), E = v.dot(w);
  const den = A * C - B * B;
  let sc = den > 1e-6 ? (B * E - C * D) / den : 0, tc = den > 1e-6 ? (A * E - B * D) / den : 0;
  sc = Math.max(0, sc); tc = clamp(tc, 0, 1);
  sc = Math.max(0, (tc * B - D) / A);
  const rp = o.clone().addScaledVector(u, sc), sp = a.clone().addScaledVector(v, tc);
  return { rayT: sc, segT: tc, rayPoint: rp, segPoint: sp, gap: rp.distanceTo(sp) };
}
function skillTargetPoint() {
  const flying = !!(S.wire || S.flyTarget || (S.rail && S.rail.phase === 'ride'));
  const slow = isSlow();
  camera.updateMatrixWorld();
  const origin = camera.position.clone();
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.normalize();
  const MAXD = flying ? 300 : 260;
  const minT = Math.max(2, origin.distanceTo(S.pos) - 2); // 카메라와 내 캐릭터 사이의 건물은 영점을 막지 않아요
  let best = null; // {t, point, titan, crit, kind}
  const consider = (t, point, extra = {}) => {
    if (!(t > minT) || t > MAXD) return;
    if (!best || t < best.t) best = { t, point: point.clone(), titan: null, crit: false, kind: 'point', ...extra };
  };
  // 거인: 목덜미 구 + 몸통 캡슐
  const magnet = flying ? 2.6 : slow ? 2.2 : 1.35; // 영점 자석 배율(와이어 중 강화)
  let magnetBest = null;
  for (const t of titans) {
    if (t.dead) continue;
    const H = t.mesh.height, r = Math.max(2.4, H * .17);
    const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
    const nr = Math.max(1.6, 1.5 * t.mesh.scale);
    { const to = nape.clone().sub(origin), tc = to.dot(dir);
      if (tc > minT && tc < MAXD) { const gap = origin.clone().addScaledVector(dir, tc).distanceTo(nape);
        if (gap <= nr) consider(tc - Math.sqrt(Math.max(0, nr * nr - gap * gap)), origin.clone().addScaledVector(dir, tc), { titan: t, crit: true, kind: 'nape', ratio: .88 });
        else if (gap <= nr * magnet * 1.6 && (!magnetBest || gap / nr < magnetBest.score)) magnetBest = { score: gap / nr, titan: t, point: nape.clone(), crit: true, ratio: .88, t: tc };
      } }
    const a = titanBodyPoint(t, .10), b = titanBodyPoint(t, .94);
    const hit = raySegClosest(origin, dir, a, b);
    if (hit.rayT > minT && hit.rayT < MAXD) {
      const ratio = .10 + hit.segT * .84;
      if (hit.gap <= r) consider(hit.rayT - Math.sqrt(Math.max(0, r * r - hit.gap * hit.gap)), hit.rayPoint, { titan: t, crit: false, kind: 'body', ratio });
      else if (hit.gap <= r * magnet && (!magnetBest || hit.gap / r < magnetBest.score))
        magnetBest = { score: hit.gap / r, titan: t, point: hit.segPoint.clone(), crit: false, ratio, t: hit.rayT };
    }
  }
  // 건물 상자(회전 반영) — 거인보다 앞이면 가려요
  for (const b of buildings) {
    if (b.destroyed) continue;
    const cos = Math.cos(-(b.rot || 0)), sin = Math.sin(-(b.rot || 0));
    const ox = origin.x - b.x, oz = origin.z - b.z;
    const lo = { x: ox * cos - oz * sin, y: origin.y, z: ox * sin + oz * cos };
    const ld = { x: dir.x * cos - dir.z * sin, y: dir.y, z: dir.x * sin + dir.z * cos };
    const mins = { x: -b.w / 2, y: 0, z: -b.d / 2 }, maxs = { x: b.w / 2, y: b.top, z: b.d / 2 };
    let t0 = 0, t1 = MAXD, ok = true;
    for (const ax of ['x', 'y', 'z']) {
      if (Math.abs(ld[ax]) < 1e-7) { if (lo[ax] < mins[ax] || lo[ax] > maxs[ax]) { ok = false; break; } }
      else { let ta = (mins[ax] - lo[ax]) / ld[ax], tb = (maxs[ax] - lo[ax]) / ld[ax];
        if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } }
    }
    if (ok && t0 > minT) consider(t0, origin.clone().addScaledVector(dir, t0), { kind: 'building', building: b });
  }
  // 성벽 원통(안쪽 면)
  { const R = WORLD - 8, wt = wallTopY();
    const A = dir.x * dir.x + dir.z * dir.z, B = 2 * (origin.x * dir.x + origin.z * dir.z), C = origin.x * origin.x + origin.z * origin.z - R * R;
    const disc = B * B - 4 * A * C;
    if (A > 1e-7 && disc > 0) { const t = (-B + Math.sqrt(disc)) / (2 * A);
      if (t > minT) { const p = origin.clone().addScaledVector(dir, t); if (p.y >= 0 && p.y <= wt + 14) consider(t, p, { kind: 'wall' }); } } }
  // 땅
  if (dir.y < -.015) { const t = -origin.y / dir.y; if (t > minT) consider(t, origin.clone().addScaledVector(dir, t), { kind: 'ground' }); }
  if (best && best.titan) { S.lockTitan = best.titan; return { titan: best.titan, point: best.point, dist: best.point.distanceTo(S.pos), locked: true, crit: best.crit, ratio: best.ratio, kind: best.kind, exact: true }; }
  // 자석 조준: 영점이 거인 근처를 스치면 몸통으로 붙어요. 단, 건물·벽이 확실히 앞을 가리면 붙지 않아요.
  if (magnetBest && (!best || magnetBest.t < best.t + 10)) {
    S.lockTitan = magnetBest.titan;
    return { titan: magnetBest.titan, point: magnetBest.point, dist: magnetBest.point.distanceTo(S.pos), locked: true, crit: magnetBest.crit, ratio: magnetBest.ratio, kind: 'magnet', exact: true };
  }
  if (slow) { // 슬로우 자동 조준은 유지하되 몸통 중심에 정확히
    const t = (S.lockTitan && !S.lockTitan.dead) ? S.lockTitan : nearestTitan(170);
    if (t) { const point = titanBodyPoint(t, .72); return { titan: t, point, dist: point.distanceTo(S.pos), locked: true, ratio: .72, kind: 'slow', exact: true }; }
  }
  if (best) return { titan: null, point: best.point, dist: best.point.distanceTo(S.pos), locked: false, kind: best.kind, building: best.building || null, exact: true };
  const point = origin.clone().addScaledVector(dir, flying ? 120 : 90);
  return { titan: null, point, dist: point.distanceTo(S.pos), locked: false, kind: 'air', exact: true };
}
function showTitanHp(t) {
  if (!t?.mesh?.hpBar) return;
  t.hpBarUntil = performance.now() + 4200;
  t.mesh.hpBar.visible = true;
  const ratio = clamp(t.hp / t.maxHp, 0, 1);
  t.mesh.hpFill.scale.x = Math.max(.001, ratio);
  t.mesh.hpFill.position.x = -(1 - ratio) * 2.9 * t.mesh.scale;
  t.mesh.hpFill.material.color.setHSL(ratio * .33, .92, .52);
}
let titanHitstop = 0;
/* .109 부위 파괴: 팔·다리·목덜미 부위별 상태. 보스는 또렷하게, 일반 거인은 가볍게.
   다리 파괴=넘어짐+느려짐, 팔 파괴=잡기/내려찍기 약화(양팔이면 잡기 봉인), 목덜미 크리티컬 유지.
   기존 보스 타격 수(4·5·6·6, 크리티컬 2타분)는 그대로예요 — 부위는 추가 약화일 뿐이에요. */
function initTitanParts(t) {
  const base = t.colossus ? 95 + t.stage * 28 : 58;
  t.parts = {
    armL: { hp: base, max: base, broken: false }, armR: { hp: base, max: base, broken: false },
    legL: { hp: base, max: base, broken: false }, legR: { hp: base, max: base, broken: false },
    nape: { hp: base * 1.4, max: base * 1.4, broken: false },
  };
  t.speedMul = 1; t.nextBossTele = performance.now() + 6500; t.bossTele = null;
  return t;
}
function partBroken(t, kind) {
  if (!t.parts) return 0;
  return (t.parts[kind + 'L']?.broken ? 1 : 0) + (t.parts[kind + 'R']?.broken ? 1 : 0);
}
function titanPartAt(t, point, crit) {
  if (crit) return 'nape';
  if (!point) return null;
  const dx = point.x - t.pos.x, dz = point.z - t.pos.z;
  const c = Math.cos(-t.yaw), sn = Math.sin(-t.yaw);
  const localX = dx * c - dz * sn;
  const ratio = (point.y - (t.pos.y + (t.jumpY || 0))) / Math.max(1, t.mesh.height);
  const side = localX < 0 ? 'L' : 'R';
  if (ratio < .42) return 'leg' + side;
  if (ratio > .58 && Math.abs(localX) > t.mesh.height * .13) return 'arm' + side;
  return null;   // 몸통은 부위 없음
}
const PART_KR = { armL: '왼팔', armR: '오른팔', legL: '왼다리', legR: '오른다리', nape: '목덜미' };
function damageTitanPart(t, dmg, point, crit) {
  if (!t.parts || t.holeFoe) return null;
  const key = titanPartAt(t, point, crit);
  if (!key) return null;
  const part = t.parts[key];
  if (!part || part.broken) return key;
  part.hp -= dmg * (crit ? 1.3 : 1);
  const crack = t.mesh.limbs?.cracks?.[key];
  if (crack && part.hp < part.max * .55) crack.visible = true;   // 깨지기 전부터 균열 발광으로 읽혀요
  if (part.hp <= 0) {
    part.broken = true;
    if (crack) crack.visible = true;
    const at = point ? point.clone() : t.pos.clone().add(V3(0, t.mesh.height * .6, 0));
    burst(at, 0xffffff, 26, 5, 1.3, 2.4);        // 김
    burst(at, 0xff7a2a, 18, 9, .8, 1.4);          // 균열 불티
    mangaWord('빠지직 !', true);
    if (key.startsWith('leg')) {
      const n = partBroken(t, 'leg');
      t.speedMul = n >= 2 ? .34 : .55;
      t.stunUntil = Math.max(t.stunUntil || 0, performance.now() + (t.colossus ? 1900 : 1500));   // 넘어짐
      t.nextJump = performance.now() + 9000; t.squashV -= 3;
      toast(`🦵 ${t.colossus ? '👑 보스 ' : ''}${PART_KR[key]} 파괴! 넘어져서 느려졌어요`, 2400);
    } else if (key.startsWith('arm')) {
      const n = partBroken(t, 'arm');
      toast(n >= 2 ? `💪 양팔 파괴! ${t.colossus ? '보스가 ' : '거인이 '}더는 잡지 못해요` : `💪 ${PART_KR[key]} 파괴! 잡기·내려찍기가 약해졌어요`, 2400);
    } else {
      toast(`🔥 목덜미 부위 파괴! 균열이 벌어졌어요`, 2000);
    }
    vibrate([45, 30, 70]);
  }
  return key;
}
/* .109 보스 예고·상쇄: 붉은 예고 원 → 내려찍기. 예고 중 강한 스킬/베기를 맞히면 상쇄돼요. */
function teleRingFx(x, y, z, r) {
  const g = new THREE.Group(); g.position.set(x, Math.max(.25, y), z);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 36),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; g.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .42, 8, 44),
    new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: .95, depthWrite: false }));
  ring.rotation.x = Math.PI / 2; ring.position.y = .3; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r * .62, .26, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .9, depthWrite: false }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = .3; g.add(ring2);
  g.renderOrder = 28; g.traverse((o) => { o.renderOrder = 28; });
  scene.add(g); return g;
}
function clearBossTele(t) {
  if (t.bossTele?.ring) scene.remove(t.bossTele.ring);
  t.bossTele = null;
  if (t.teleRing) { scene.remove(t.teleRing); t.teleRing = null; }
}
function counterBossTele(t, dmg, crit) {
  // 예고 중 강한 타격(스킬/베기)이 닿으면 상쇄: 패턴 캔슬+경직. 약한 톡으로는 안 끊겨요.
  const tele = t.bossTele || (t.dragon ? t.tele : null);
  if (!tele || t.dead) return false;
  if (!crit && dmg < 34) return false;
  const wasDragon = !!t.dragon && !t.bossTele;
  clearBossTele(t); t.tele = null;
  t.stunUntil = Math.max(t.stunUntil || 0, performance.now() + 1700);
  t.nextBossTele = performance.now() + 9500;
  if (wasDragon) t.breathAt = performance.now() + 9500;
  mangaWord('상쇄 !', true);
  damageText('⚡ 상쇄!', true);
  toast(`⚡ ${t.colossus ? '👑 보스' : '거인'} 예고 상쇄! 패턴이 끊기고 경직됐어요`, 2400);
  burst(t.pos.clone().add(V3(0, t.mesh.height * .75, 0)), 0xffd23a, 30, 11, .8, 1.5);
  vibrate([40, 30, 80]);
  return true;
}
function hurtTitan(t, dmg, point, crit = false) {
  if (dmg >= 26) impactFrame(crit ? 1.1 : 0.75);
  titanHitstop = Math.max(titanHitstop, crit ? 0.09 : 0.045);   // ① 히트스톱
  polishRecord('titanKills', 0);
  if (!t || t.dead) return;
  counterBossTele(t, dmg, crit);   // .109 예고 중 강한 타격이면 상쇄
  damageTitanPart(t, dmg, point, crit);   // .109 부위 파괴 판정
  t.hitCount = (t.hitCount || 0) + 1; t.lineHitAt = performance.now();   // ✏️ 피격 선 흔들림
  { const away = t.pos.clone().sub(S.pos).setY(0).normalize();   // 거인은 무게 커서 조금만 밀리고 비틀거려요
    t.phys = { t: 0, dur: .9, dx: away.x, dz: away.z, kp: clamp(dmg / 70, .25, 1.2) };
    t.pos.addScaledVector(away, 1.1 * t.mesh.scale * clamp(dmg / 60, .3, 1.2));
    if (t.dragon && t.mesh.astragon) t.mesh.astragon.hit(Math.min(1.5, dmg / 42));
    if (titanCalm() !== 'quiet') burst(t.pos.clone().add(V3(0, .4, 0)), 0xd8cbb2, 8, 7, .6, 1.8);
  }
  t.hp -= dmg;
  showTitanHp(t);
  const need = t.hitsToKill || 2; // .107 보스는 스테이지마다 4~6타, 구멍 침입자는 1타
  if (crit && t.colossus) t.hitCount++; // 보스 목덜미 크리티컬은 2타분
  if ((crit && !t.colossus) || t.hitCount >= need) {
    mangaWord(crit ? '빠지직 !' : '쾅 !', crit);
    damageText(crit && !t.colossus ? '💥 크리티컬 파괴!' : `💥 ${need}타 파괴!`, true);
    t.hp = 0; killTitan(t); return;
  }
  damageText(`${t.holeFoe ? '구멍 침입자' : t.colossus ? '👑 보스' : t.dragon ? '아스트라곤' : '거인'} ${t.hitCount}/${need}타`, false);
  if (REAL && t.mesh.real && point) woundFx(point, crit, t);
  else { burst(point, crit ? 0xff2222 : 0xffffff, crit ? 30 : 16, crit ? 12 : 8, .75, crit ? 1.4 : 1);
    burst(point.clone().add(V3(0, 2, 0)), 0xffffff, 12, 3.5, 1.1, 2.2); } // 증기
  damageText(String(Math.round(dmg)), crit);
  if (t.hp <= 0) killTitan(t);
}
const _titanCastGuard = {};
function armKiCombo(showToast = true) {
  if (S.ki < 99.5 || S.kiCombo > 0) return false;
  S.kiCombo = 3;
  if (showToast) toast('⚡ 기 풀충전! 스킬 연속 3회 가능 · 영역전개도 열렸어요', 2200);
  updateHud(); return true;
}
function canPaySkillKi(cost) { armKiCombo(); return S.kiCombo > 0 || S.ki >= cost; }
function paySkillKi(cost) {
  armKiCombo(false);
  if (S.kiCombo > 0) {
    S.kiCombo--; S.ki = S.kiCombo * 100 / 3;
    if (S.kiCombo > 0) toast(`⚡ 풀충전 연속 스킬 ${S.kiCombo}회 남았어요`, 1100);
  } else S.ki -= cost;
}
function impactSkill(sk, point, col, titan, chargeLv = 0, direct = null) {
  const def = SKILL_BY_KEY[sk.key] || {};
  const chSc = chargeScale(chargeLv); // v102 전 스킬 차징 배율(하늘 공통표)
  const radius = Math.max(7, (def.splash || 5) * 1.55 * (0.82 + 0.38 * chSc.splash));
  if (REAL) realSkillImpact(sk.key, point, radius, titan);
  if (coop.linked) coop.emit('fx', { k: sk.key, x: +point.x.toFixed(1), y: +point.y.toFixed(1), z: +point.z.toFixed(1), r: +radius.toFixed(1) });   // .111 실사 착탄: 흙먼지 파도·연기 기둥·불씨/서리 김·카메라 울림
  // 마법대결 착탄 연출 그대로 (차징할수록 크게)
  if (sk.key === 'fire') vfx.fireBurst(point, 1.6 * (chSc ? 0.75 + 0.85 * chSc.level : 1));
  else if (sk.key === 'frost') vfx.frostBurst(point, Math.max(6, radius * .8));
  else if (!['voidgrip','kon','sinkhole','bigslash','aptdrop','tidal','runebeam','firewave','terra','blackhole'].includes(sk.key)) {
    vfx.explosion(point, col, 1.5); vfx.burst(point, col, 30, 1.2); vfx.ring(point.clone().setY(Math.max(.12, point.y - 6)), col, radius * 1.2, .55);
  }
  const baseDmg = (def.dmg || 30) * (0.85 + 0.45 * chSc.dmg); // 톡도 기존 위력 유지, 풀차징 약 1.8배
  if (['meteor', 'aptdrop', 'runebeam'].includes(sk.key)) {
    for (let i = 0; i < 5; i++) burst(point.clone().add(V3(rand(-2, 2), 14 - i * 3, rand(-2, 2))), col, 10, 5, .55, 1.5);
  } else if (['tidal', 'firewave', 'terra'].includes(sk.key)) {
    const f = facing();
    for (let i = 0; i < 6; i++) burst(S.pos.clone().addScaledVector(f, 5 + i * 5).add(V3(0, 1.5, 0)), col, 12, 7, .7, 1.7);
  } else if (sk.key === 'bigslash') {
    $('slashFlash').classList.remove('on'); void $('slashFlash').offsetWidth; $('slashFlash').classList.add('on');
    burst(point, 0xff2222, 42, 16, .65, 1.5);
  } else if (sk.key === 'blackhole') {
    // 특이점이 거인과 건물 파편을 중심으로 끌어당긴 뒤 터뜨려요.
    for (const t of titans) {
      if (t.dead) continue;
      const d = t.pos.distanceTo(point);
      if (d < radius + 24) t.pos.lerp(point.clone().setY(0), clamp(.34 - d / 180, .08, .3));
    }
    for (let i = 0; i < 7; i++) burst(point.clone().add(V3(rand(-9, 9), rand(-2, 9), rand(-9, 9))), i % 2 ? 0xb98cff : 0xffffff, 14, 5, .95, 1.8);
  } else if (['sinkhole', 'voidgrip', 'kon'].includes(sk.key)) {
    for (let i = 0; i < 4; i++) burst(point.clone().add(V3(rand(-5, 5), rand(-2, 5), rand(-5, 5))), col, 14, 4, .9, 1.8);
  } else {
    burst(point, col, 38, 13, .8, 1.45);
    burst(point.clone().add(V3(0, 2, 0)), 0xffffff, 18, 7, .55, 1.2);
  }

  // 건물: 큰 공격 두 번이면 붕괴. 블랙홀은 파편까지 특이점으로 빨려 들어가요.
  // v100 내 스킬로 건물이 부서져요: 약한 스킬도 균열(.5~.75), 큰 스킬은 1~2방 붕괴, 풀차징은 한 방급.
  // 블랙홀은 기본 dmg가 낮아 burst로 계산해요. 결계(bld 0)만 건물 피해 없음.
  const bldBase = (def.bld || 0) * .75 + (sk.key === 'blackhole' ? .45 : 0);
  const buildingHits = def.bld ? clamp(bldBase + chSc.level * 1.15, .5, 2) : 0;
  damageBuildings(point, ((def.splash || 5) * 1.35 + 4) * (0.82 + 0.38 * chSc.splash), buildingHits, `${sk.n}번 ${sk.kr}`,
    sk.key === 'blackhole' ? point.clone().add(V3(0, 7, 0)) : null,
    { power: .55 + chSc.level * 1.35, glowColor: col });   // .109 차징할수록 파괴 범위·파편·잔광이 커져요

  let hit = 0;
  if (direct && direct.titan && !direct.titan.dead) {
    // v101 영점·지정 지점이 거인 몸에 닿았으면 범위 계산과 무관하게 그 거인에게 직접 들어가요.
    const t = direct.titan;
    const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
    hurtTitan(t, baseDmg * (direct.crit ? 1.45 : 1), direct.crit ? nape : point, !!direct.crit);
    if (sk.key === 'voidgrip') t.pos.lerp(point.clone().setY(0), .16);
    if (sk.key === 'frost') t.speed = Math.max(.45, t.speed * (0.72 - 0.3 * chSc.level));
    hit++;
  }
  for (const t of [...titans]) {
    if (direct && t === direct.titan) continue;
    if (t.dead) continue;
    const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
    const d = Math.min(nape.distanceTo(point), t.pos.clone().add(V3(0, t.mesh.height * .62, 0)).distanceTo(point));
    if (d <= radius + 7 * t.mesh.scale) {
      const crit = nape.distanceTo(point) < 4.2 * t.mesh.scale;
      hurtTitan(t, baseDmg * (crit ? 1.45 : 1), crit ? nape : point, crit);
      if (sk.key === 'voidgrip') t.pos.lerp(point.clone().setY(0), .16);
      if (sk.key === 'frost') t.speed = Math.max(.45, t.speed * (0.72 - 0.3 * chSc.level));   // 차징 얼음은 더 오래 느려져요
      hit++;
    }
  }
  // v101 닿지 않은 스킬은 거인에게 공짜 피해가 들어가지 않아요(지정 지점에 정확히 발생).
  S.shake = Math.max(S.shake, sk.n >= 5 ? .72 : .36);
  S.cameraKick = Math.max(S.cameraKick, sk.n >= 5 ? .9 : .45);
  vibrate(sk.n >= 5 ? [35, 25, 60] : 30);
  updateHud();
}
/* 🥊 피격·막기·반동 물리 (전 모드 공통 규칙, 거인은 무거워 덜 밀리고 비틀거려요) */
function titanCalm() { try { return localStorage.getItem('mb-calm') || 'normal'; } catch (e) { return 'normal'; } }
function playerBlockPush(dmg, srcPos) {
  const kp = clamp(dmg / 30, .25, 1.3);
  const dir = S.pos.clone().sub(srcPos).setY(0); if (dir.lengthSq() < .01) dir.copy(facing()).multiplyScalar(-1); dir.normalize();
  S.block = { t: 0, dur: .5 + .8 * kp, vx: dir.x * (7 + 13 * kp), vz: dir.z * (7 + 13 * kp), dx: dir.x, dz: dir.z, kp };
  S.phys = { tier: 1, t: 0, dur: S.block.dur, dx: dir.x, dz: dir.z, down: 0, block: true };
  burst(S.pos.clone().add(V3(0, .3, 0)), 0x9fe4ff, 10, 5, .5, 1.3);
}
function playerRecoil(strength) {
  if (strength < .55) return;
  const k = clamp((strength - .55) / .9, 0, 1), f = facing();
  const flyScale = (S.wire || S.flyTarget || (S.rail && S.rail.phase === 'ride')) ? .3 : 1; // v100 와이어 비행 중 반동으로 궤도가 깨지지 않게
  S.vel.addScaledVector(f, -(5 + 10 * k) * flyScale); S.recoilT = .55 + .3 * k;
  S.phys = S.phys && S.phys.t < S.phys.dur ? S.phys : { tier: 1, t: 0, dur: .55, dx: -f.x, dz: -f.z, down: 0, recoil: true };
  if (titanCalm() !== 'quiet') { burst(S.pos.clone().add(V3(0, .25, 0)), 0xe8dcc4, Math.round(5 + 8 * k), 6, .55, 1.4); vfx.ring(S.pos.clone().setY(Math.max(.1, S.pos.y)), 0xe8dcc4, 4 + 4 * k, .45); }
}
function castSkill(n, chargeLv = null, aimPoint = null, aimInfo = null) { if(n===18 && !((JSON.parse(localStorage.getItem('pot-story-v1')||'{}').unlocked||[]).includes('shadow'))){ toast('🔒 18번 그림자 이동 — 스토리 1장 보스를 깨야만 얻을 수 있어요'); return false; } polishRecord('skills', 1); if (n === 0) polishRecord('blocks', 1);
  if (!S.playing || S.over) return false;
  const _now = performance.now();
  if (_now - (_titanCastGuard[n] || 0) < 750) return false;   // 버튼+음성+키 동시 입력도 한 번만
  _titanCastGuard[n] = _now;
  const sk = TEN_SKILLS.find((x) => x.n === n);
  if (!sk) return false;
  const def = SKILL_BY_KEY[sk.key] || {};
  const now = performance.now();
  if ((S.skillCd[sk.key] || 0) > now) { toast(`${skillNameLabel(sk)} · ${Math.ceil((S.skillCd[sk.key] - now) / 1000)}초 뒤`); return false; }
  const ki = SKILL_KI[sk.key] ?? def.ki ?? 50;
  if (!canPaySkillKi(ki)) { toast(`기가 부족해요 · ${sk.kr} 기 ${ki} 필요 (지금 ${Math.floor(S.ki)}) — ⚡ 기 모으기`); return false; }
  paySkillKi(ki); S.skillCd[sk.key] = now + sk.cd * 1000; weave.burst(sk.key);   // 🧶 손이 밀어내듯 발사
  if (playerMesh.line && playerMesh.line.userData.motion) { playerMesh.line.userData.motion.castKey = sk.key; playerMesh.line.userData.motion.castAt = performance.now() * .001; }
  const col = SKILL_COL[sk.key] || def.glow || 0xffffff;
  const from = S.pos.clone().add(V3(0, 2.2, 0)).addScaledVector(facing(), 3.4);
  // 마법대결 cleanFx 마법진 + castRing 그대로
  const CLEAN_MODE = { barrier: 4, fire: 0, frost: 1, meteor: 0, blackhole: 2, voidgrip: 3, kon: 3, sinkhole: 2, bigslash: 3, aptdrop: 0, tidal: 2, runebeam: 2, firewave: 0, terra: 3 };
  const cl = chargeLv === null ? .3 : clamp(chargeLv, 0, 1); // v102 음성·키도 하늘처럼 기본 차징감
  toast(`${sk.em} ${skillNameLabel(sk)}${cl >= .999 ? ' 풀차징!' : cl >= .62 ? ' 차징 2단!' : ''}`, 1200); vibrate(35);
  // v102 하늘 동기화: 예고(시전 자세+마법진+조준선) → 발동 순간 영점 재조준 → 캐릭터에서 발사/거인 근처 형성.
  // 뻣뻣함 원인(목표 지점에 즉시 생성·예고 없음)을 없애요. 결계·그림자는 방어·이동이라 즉시.
  const _tele = aimInfo && aimInfo.titan ? aimInfo : skillTargetPoint();
  const _telePoint = aimPoint ? aimPoint.clone() : _tele.point;
  if (titanChargeable(sk)) {
    vfx.castRing(S.pos.clone().setY(Math.max(.06, S.pos.y)), col);
    vfx.ring(_telePoint.clone().setY(Math.max(.1, _telePoint.y)), _tele.titan ? 0xff2a2a : col, 5.2 + 3.4 * cl, .5);
    beamFx(from, _telePoint.clone(), col, .22 + .34 * cl); // 내 손에서 목표까지 이어지는 조준선
    burst(from, col, 10 + Math.round(14 * cl), 5, .45, 1.25);
  }
  const fireCast = () => {
  if (!S.playing || S.over) return false;
  if (playerMesh.line && playerMesh.line.userData.motion) { playerMesh.line.userData.motion.castKey = sk.key; playerMesh.line.userData.motion.castAt = performance.now() * .001; }
  const from = S.pos.clone().add(V3(0, 2.2, 0)).addScaledVector(facing(), 3.4); // 발사 순간 내 캐릭터 위치
  const _tgt = aimInfo ? aimInfo : skillTargetPoint(); // 예고 중 영점을 움직이면 그 지점·거인으로 재조준
  const titan = aimInfo ? (aimInfo.titan || null) : _tgt.titan;
  const point = aimPoint ? aimPoint.clone() : _tgt.point;   // 🎯 v101 영점/지정 지점 그대로 착탄
  const direct = titan ? { titan, crit: !!(_tgt.crit || (aimInfo && aimInfo.crit)), ratio: _tgt.ratio ?? .66 } : null;
  // 지연 스킬도 거인이 움직인 만큼 따라가 몸에 닿아요. 지정한 땅·건물 지점은 그대로 둬요.
  const livePoint = () => titanAimLive(direct) || point.clone();
  const ground = point.clone(); ground.y = direct ? Math.max(0, direct.titan.pos.y) : Math.max(0, groundHeight(point)); if (direct) { ground.x = direct.titan.pos.x; ground.z = direct.titan.pos.z; }
  vfx.cleanFx(ground, col, CLEAN_MODE[sk.key] ?? 0, ['kon','aptdrop','tidal','runebeam','firewave','terra'].includes(sk.key) ? 2.6 : ['voidgrip','bigslash'].includes(sk.key) ? 2.1 : 1.6, sk.key);
  vfx.castRing(S.pos.clone().setY(Math.max(.06, S.pos.y)), col);
  vfx.ring(S.pos.clone().setY(Math.max(.08, S.pos.y)), col, 3.4, .55); vfx.ring(point.clone().setY(Math.max(.1, point.y)), col, 4.2, .5); vfx.burst(point.clone().add(V3(0,1,0)), col, 14, .7);   // v79 하늘 밀도 동기화
  const hit = (pt = null, power = 1) => impactSkill(sk, direct ? livePoint() : (pt && pt.clone ? pt.clone() : point.clone()), col, titan, cl, direct);
  const R = Math.max(6, (def.splash || 6) * 1.15) * (0.88 + 0.5 * cl); // v102 차징할수록 형성 범위 확대
  if (sk.key === 'barrier') {
    S.barrierUntil = performance.now() + 3500;
    vfx.cleanFx(S.pos.clone().setY(Math.max(0, S.pos.y)), 0x57b6ff, 4, 2.4);
    vfx.castRing(S.pos.clone(), 0x9fe4ff); vfx.ring(S.pos.clone(), 0xffd27a, 5, .6);
    vfx.burst(S.pos.clone().add(V3(0, 1.1, 0)), 0x9fe4ff, 22, .9);
    const dome = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(3.1, 20, 14), fxMat(col, .2)); dome.add(shell);
    const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(3.22, 1), new THREE.MeshBasicMaterial({ color: 0xbfeaff, wireframe: true, transparent: true, opacity: .72, depthWrite: false, depthTest: false })); dome.add(wire);
    dome.position.copy(S.pos).add(V3(0, 1.7, 0)); addFx(dome, 3.5, 1.06, 1.4, null, true);
    Sfx.ward && Sfx.ward(true);
    toast('🛡️ 결계 · 3.5초 무적', 1600); updateHud(); return true;
  }
  // ── 마법대결 스킬 연출 그대로 (battle/vfx.js) ──
  if (sk.key === 'fire' || sk.key === 'frost') {
    Sfx.cast && Sfx.cast(sk.key);
    const chSc2 = chargeScale(cl);
    const scaled = { ...def, charge: cl, size: def.size * 2.6 * chSc2.size, speed: 72 * chSc2.speed, splash: def.splash * chSc2.splash };
    { const _shot = vfx.projectile(scaled, from, point.clone(), (pt) => hit(pt)); if (direct) _shot.aimDirect = direct; vfxShots.push(_shot); } // v101 거인이 움직여도 몸통을 따라가 직격
  } else if (sk.key === 'meteor') {
    Sfx.cast && Sfx.cast('meteor');
    beamFx(from, point.clone().add(V3(0, 16, 0)), col, .4 + .5 * cl); vfxShots.push(vfx.meteor({ ...def, size: def.size * 2.4 * (0.85 + .55 * cl), splash: R }, ground.clone(), (pt) => hit(point.clone())));
  } else if (sk.key === 'blackhole') {
    Sfx.cast && Sfx.cast('blackhole');
    const center = point.clone().add(V3(0, 4, 0)); beamFx(from, center.clone(), col, .4 + .5 * cl);
    const hole = vfx.blackhole(center, { ...def, size: def.size * 2.2, splash: R }, def.hold || 2.4,
      (dt, k) => { for (const t of titans) { if (!t.dead && t.pos.distanceTo(center) < R + 26) t.pos.lerp(center.clone().setY(0), clamp(dt * .55, 0, .06)); } },
      () => hit(center.clone()));
    if (hole) vfxShots.push(hole);
  } else if (sk.key === 'voidgrip') {
    Sfx.skill && Sfx.skill('portal');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.voidGrip(point.clone(), R * .8, { onGrip: (power) => { if (power >= 1) { Sfx.skill && Sfx.skill('grip'); hit(point.clone()); } } });
  } else if (sk.key === 'kon') {
    Sfx.skill && Sfx.skill('kon');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.konFox(ground.clone(), R, { onBite: () => hit(point.clone()), onBlast: () => { damageBuildings(point, R + 6, 1, '콘 폭발'); } });
  } else if (sk.key === 'sinkhole') {
    Sfx.skill && Sfx.skill('sinkhole');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.sinkhole(ground.clone(), R * .9, { dropPos: ground.clone().add(V3(6, 0, 5)), onSwallow: (loop) => burst(point, 0xb98cff, 10 + loop * 4, 5, .6, 1.4), onDrop: (loop) => { if (loop >= 3) { hit(point.clone()); damageBuildings(point, R + 4, 1, '싱크홀 포털 최종 낙하'); } else damageBuildings(point, R + 2, .5, '싱크홀 포털 낙하'); } });
  } else if (sk.key === 'bigslash') {
    Sfx.skill && Sfx.skill('slash');
    slashArcFx(from.clone(), col, 4.2 + 2.2 * cl); const yaw = Math.atan2(point.x - S.pos.x, point.z - S.pos.z);
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.bigSlash(point.clone(), R, { yaw, onCut: (stage) => { if (stage === 2) hit(point.clone()); } });
  } else if (sk.key === 'aptdrop') {
    Sfx.skill && Sfx.skill('meteor');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.aptDrop(ground.clone(), R, { onHit: () => hit(point.clone()) });
  } else if (sk.key === 'tidal') {
    Sfx.skill && Sfx.skill('portal');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.tidalWave(ground.clone(), R, { onHit: (stage) => { if (stage === 1) hit(point.clone()); else damageBuildings(point, R + 4, .5, '성벽 쓰나미'); } });
  } else if (sk.key === 'runebeam') {
    // 🌟 에너지파(거인): 양손 차징 뒤 굵은 빔 + 반동
    Sfx.skill && Sfx.skill('portal'); toast('🌟 에너지파 차징… 양손을 모아요!', 900);
    burst(from, col, 24, 6, .55, 1.5); vfx.ring(from.clone().setY(Math.max(.15, S.pos.y)), col, 3.4, .65);
    setTimeout(() => { if (!S.playing || S.over) return; const nowFrom = S.pos.clone().add(V3(0, 2.2, 0)).addScaledVector(facing(), 3.4); const nowPoint = livePoint(); beamFx(nowFrom, nowPoint, col, 1.9 + 1.5 * cl); beamFx(nowFrom.clone().add(V3(0,.4,0)), nowPoint, 0xffffff, .8 + .7 * cl); burst(nowPoint, col, 34, 10, .7, 1.7); playerRecoil(1.35); S.cameraKick = Math.max(S.cameraKick, 1.15); impactSkill(sk, nowPoint.clone(), col, titan, cl, direct); }, 380); // v100 비행 중 쏴도 발사 순간 위치·거인으로 다시 조준
  } else if (sk.key === 'firewave') {
    Sfx.cast && Sfx.cast('fire');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.fireWave(ground.clone(), R, { onHit: (stage) => { if (stage === 1) hit(point.clone()); } });
  } else if (sk.key === 'shadow') {
    Sfx.skill && Sfx.skill('slash');
    const fromPos=S.pos.clone(), dest=point.clone(); dest.y=Math.max(groundHeight(dest),S.pos.y);
    for(let i=0;i<5;i++){ const pp=fromPos.clone().lerp(dest,i/4); vfx.ring(pp.clone().setY(Math.max(.12,pp.y)),i%2?0x8a5cff:0x1a1030,3.2-i*.3,.55); vfx.burst(pp.clone().add(V3(0,1.2,0)),i%2?0xb98cff:0x2a1a4a,16,1.1); }
    S.pos.copy(dest); if(S.vel)S.vel.set(0,0,0);
    if (S.wire || S.flyTarget || S.rail) { S.wire = null; S.flyTarget = null; cancelRail(false); wireLine.visible = anchorMark.visible = false; } // v100 그림자 이동은 와이어를 풀고 이동
    mangaWord('스윽… 서걱!',true);
    setTimeout(()=>{ vfx.bigSlash(point.clone(),5,{yaw:Math.atan2(point.x-dest.x,point.z-dest.z),onCut:(st)=>{if(st===2)hit(point.clone());}}); },160);
  } else if (sk.key === 'terra') {
    Sfx.skill && Sfx.skill('portal');
    beamFx(from, point.clone(), col, .34 + .46 * cl); burst(point.clone(), col, 16, 7, .55, 1.4); vfx.terraSplit(ground.clone(), R, { onHit: (stage) => { if (stage === 1) hit(point.clone()); } });
  } else {
    launchSkillShot(sk, from, point, col, titan);
  }
  playerRecoil(((def.dmg || 30) / 62) + cl * .5 + (sk.n >= 9 ? .35 : sk.n >= 5 ? .15 : 0));
  S.cameraKick = Math.max(S.cameraKick, (sk.n >= 5 ? .8 : .4) + cl * .35);
  updateHud(); return true;
  };
  const windupMs = !titanChargeable(sk) ? 0 : (sk.key === 'fire' || sk.key === 'frost') ? 80 + 110 * cl : 210 + 170 * cl; // 하늘 0.3초 예고와 같은 결, 투사체는 짧게
  if (windupMs <= 0) return fireCast();
  setTimeout(fireCast, windupMs);
  updateHud(); return true;
}
function castDomain() {
  if (!S.playing || S.over) return false;
  if (S.ki < 100) { toast(`💀 영역전개는 기 풀충전(100)에서만 열려요 (지금 ${Math.floor(S.ki)}) — 기 모으기로 채워요`); return false; }
  let titan = null, dist = 1e9;
  for (const t of titans) { if (t.dead) continue; const d = t.pos.distanceTo(S.pos); if (d < dist) { dist = d; titan = t; } }
  const point = titan ? titan.pos.clone().add(V3(0, titan.mesh.height * .8, 0))
    : S.pos.clone().addScaledVector(facing(), 36).add(V3(0, 8, 0)); // 횟수·거리 제한 없음: 기 풀충전을 다 쓰면 발동
  S.ki = 0; S.kiCombo = 0; S.domainUsed++; S.cameraKick = 1.25; playerRecoil(1.6);
  mangaWord('두둥 !', true); speedLines(true); toast('💀 영역전개! 하늘이 조각납니다', 2400); vibrate([60, 40, 90, 40, 120]);
  S.shake = 1.1;
  const skull = new THREE.Group(); skull.position.copy(point).add(V3(0, 13, 0)); skull.lookAt(camera.position);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 14), fxMat(0xf2ead8, .96)); cranium.scale.set(.95, 1.05, .82); skull.add(cranium);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.8, 4.8), fxMat(0xf2ead8, .96)); jaw.position.set(0, -6.2, .8); skull.add(jaw);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 10), fxMat(0xff1a2a, .98)); eye.position.set(sx * 2.45, .35, 4.65); skull.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.8, 4.8, 7), fxMat(0xf2ead8, .96)); horn.position.set(sx * 4.7, 5.4, -.5); horn.rotation.z = -sx * .55; skull.add(horn);
  }
  for (let i = 0; i < 8; i++) { const tooth = new THREE.Mesh(new THREE.ConeGeometry(.48, i % 2 ? 2.2 : 3.2, 6), fxMat(0xffffff, .98)); tooth.position.set(-3.4 + i * .98, -4.55, 3.25); tooth.rotation.x = Math.PI; skull.add(tooth); }
  for (let i = 0; i < 10; i++) { const crack = new THREE.Mesh(new THREE.BoxGeometry(rand(7, 15), .22, .22), fxMat(0xff2a4a, .95)); const a = i / 10 * Math.PI * 2; crack.position.set(Math.cos(a) * 10, rand(4, 13), Math.sin(a) * 10); crack.rotation.set(rand(-.5, .5), -a, rand(-.7, .7)); skull.add(crack); }
  vfx.domainSkull(point.clone().setY(0), 13, { onBite: () => {}, onEnd: () => {} });
  vfx.cleanFx(point.clone().setY(0), 0xff2a4a, 4, 2.8);
  damageBuildings(point, DOMAIN_ULT.splash + 7, 2, '영역전개');
  for (let i = 0; i < 7; i++) burst(point.clone().add(V3(rand(-9, 9), rand(2, 16), rand(-9, 9))), i % 2 ? 0xff2a4a : 0xf2ead8, 24, 13, 1.1, 2.1);
  for (const t of [...titans]) {
    if (t.dead) continue;
    const d = t.pos.distanceTo(point.clone().setY(0));
    if (d < DOMAIN_ULT.splash + 10) hurtTitan(t, DOMAIN_ULT.dmg * (t === titan ? 1.25 : .65), t.pos.clone().add(V3(0, t.mesh.height * .8, 0)), t === titan);
  }
  updateHud(); return true;
}


/* ---------- 스토리 스테이지: 벽을 넘어 진격 (오리지널 세계관) ---------- */
const STAGES = [
  { name: '해질녘 첫 벽', town: '노을마을', intro: '주민은 벽 밖이 차원에 먹혔다고 믿는다. 거인이 성벽을 뚫고 보석 광장을 노린다 — 막으면 성문이 열린다.', clear: '노을마을을 지켰다! 성문이 열리고, 벽 너머 새벽 강마을이 보인다.',
    sky: 0xf2b879, fog: 0xd98d63, ground: 0x6f9a52, plaza: 0xb7a276, road: 0x9d8a68, wall: 0x8d8478, leaf: 0x5f9b52, sun: 0xffc98a, sunI: 1.18, hemiI: .82,
    body: [0xf2e3c2,0xe7cfae,0xd8c7a8,0xf0d2b8,0xe3d7bd,0xcdbb9d], roof: [0x9b4f35,0x7a3f2d,0x5f6d72,0xb06a42,0x8a5a3c], banner: [0x2f6b46,0xa33b32,0x315f8a,0xd9a441] },
  { name: '새벽 강마을 벽', town: '새벽 강마을', intro: '벽 밖에서 불빛이 보였다. 거짓 역사에 첫 금이 간 강마을 — 기록 조각이 어딘가 숨어 있다.', clear: '강마을을 지켰다! 주민들의 환호 속에 다음 벽, 황혼 도시로 진격한다.',
    sky: 0xbfe3f2, fog: 0xa8c8d8, ground: 0x5f9a6a, plaza: 0xc2b498, road: 0xa89878, wall: 0x9aa4a8, leaf: 0x4f9b62, sun: 0xfff2d8, sunI: 1.25, hemiI: .95,
    body: [0xeef2e4,0xdcead8,0xcfe0e8,0xf2ecd8,0xd8e4d0,0xc8d8e0], roof: [0x3f6d8a,0x2f5a72,0x5a7a8a,0x4a6d5a,0x6d8a9b], banner: [0x2f7a8a,0x3f9b6d,0x315f8a,0xe8c84a] },
  { name: '황혼 도시의 큰 벽', town: '황혼 도시', intro: '초대형 보스 거인이 온다. 한 번의 주먹으로 성벽이 무너진다 — 거인은 쫓겨 온 존재일지도 모른다.', clear: '황혼 도시를 지켰다! 마지막 벽 너머, 밤의 최종 벽이 기다린다.',
    sky: 0xe88a6a, fog: 0xc46a5a, ground: 0x7a8a4f, plaza: 0xb08a68, road: 0x8a6d52, wall: 0x8a6d62, leaf: 0x6d8a3f, sun: 0xff9a5a, sunI: 1.05, hemiI: .72,
    body: [0xf0d0b0,0xe0b898,0xd8a888,0xecc8a8,0xd0a078,0xc89878], roof: [0x8a2f22,0x6d2418,0xa33b32,0x7a3f2d,0x5f2a1a], banner: [0xa33b32,0xd95d28,0x6d2a4a,0xe8a33a] },
  { name: '밤의 최종 벽', town: '별빛 최종 마을', intro: '마지막 벽은 차원 균열 봉인의 뚜껑이었다. 아스트라곤 4마리의 붉은 목덜미 크리스털이 약점이다!', clear: '최종 벽을 지켰다! 벽 밖 세상이 열렸다.',
    sky: 0x2a3555, fog: 0x3a4466, ground: 0x3f5a4a, plaza: 0x6d6d7a, road: 0x55556a, wall: 0x5a5f72, leaf: 0x2f5a42, sun: 0xbcd2ff, sunI: .55, hemiI: .5,
    body: [0xc8cede,0xb8c0d4,0xaeb6cc,0xd0d4e4,0xb0b8c8,0x9aa4bc], roof: [0x2f3a5a,0x3a2f5a,0x24304a,0x4a3a6d,0x2a4a5a], banner: [0x8a5cff,0x3a9bff,0xffd34d,0x2fbf8a] },
];
/* .110 실사 팔레트: 질감 위에 곱해지는 색이라 거의 흰색에 가까운 은은한 틴트, 하늘은 위/지평선 그라데이션 */
const REAL_THEMES = [
  { skyTop: 0x5f7ea6, sky: 0xd9a983, fog: 0xd2a27e, ground: 0xe6dcc4, plaza: 0xf0e4d2, road: 0xe8dccb, wall: 0xd6cdc0, leaf: 0x4b6636, sun: 0xffc896, sunI: 1.55, hemiI: .62,
    body: [0xfff8ee, 0xf4e8d6, 0xebe3d6, 0xf8ecde, 0xeee6d8, 0xdfd5c4], roof: [0xffffff, 0xdccabe, 0x9ea4aa, 0xead2c2, 0xc4ae9e], banner: [0x3a4a3a, 0x6e2a24, 0x2c3e56, 0x8a6a30] },
  { skyTop: 0x7c9ec4, sky: 0xc6d4dc, fog: 0xbccbd4, ground: 0xdde6d8, plaza: 0xeeeae2, road: 0xe4e2dc, wall: 0xd8d8d4, leaf: 0x46663c, sun: 0xfff2de, sunI: 1.5, hemiI: .72,
    body: [0xfafaf4, 0xeef0e8, 0xe6eaec, 0xf6f2e6, 0xe8ece2, 0xdce2e4], roof: [0x9aa6b0, 0x8494a0, 0xb4bcc2, 0x8a9a92, 0xa8b2b8], banner: [0x2c4a56, 0x3a5a46, 0x2c3e56, 0x9a8240] },
  { skyTop: 0x464c70, sky: 0xc98468, fog: 0xbc7c66, ground: 0xe2cdb4, plaza: 0xecd6c2, road: 0xe0cab4, wall: 0xd2bcb0, leaf: 0x56603a, sun: 0xff9e6a, sunI: 1.4, hemiI: .55,
    body: [0xfff0e2, 0xf6dcc8, 0xeed2bc, 0xfae4d2, 0xe8ccb4, 0xdcc0a8], roof: [0xd89a88, 0xb47a6a, 0xe8b0a0, 0xc08a78, 0x9a6a5a], banner: [0x6e2a24, 0x8a3a20, 0x4a2238, 0x8a6430] },
  { skyTop: 0x0b1226, sky: 0x2c3654, fog: 0x2a3452, ground: 0x9aa8b4, plaza: 0xaab0bc, road: 0x9ca2b0, wall: 0x9ca4b4, leaf: 0x2c4434, sun: 0xa8bcf0, sunI: .7, hemiI: .42,
    body: [0xd6dcea, 0xc8d0e0, 0xbec6d8, 0xdadeea, 0xc2cad8, 0xb0bacc], roof: [0x7a86a0, 0x6c6c90, 0x5a6680, 0x86789c, 0x5c7a86], banner: [0x5a4a9a, 0x2c5a8a, 0x9a8a40, 0x2c7a5a] },
];
if (REAL) { STAGES.forEach((st, i) => Object.assign(st, REAL_THEMES[i])); realSky.set(STAGES[0].skyTop, STAGES[0].fog, STAGES[0].sun); scene.fog.color.setHex(STAGES[0].fog); scene.background.setHex(STAGES[0].sky); }
const PROGRESS_KEY = 'farmTitanStoryV1';
function loadProgress() {
  try { const v = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    return { unlocked: clamp(v.unlocked || 1, 1, 4), stage: clamp(v.stage || 1, 1, 4), cleared: !!v.cleared }; }
  catch (e) { return { unlocked: 1, stage: 1, cleared: false }; }
}
function saveProgress(patch) {
  const cur = loadProgress(); const next = { ...cur, ...patch };
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)); } catch (e) {}
  return next;
}
let storyTimer = 0;
function showStory(title, body, ms = 3200) {
  const el = $('storyCard'); if (!el) return;
  $('storyTitle').textContent = title; $('storyBody').textContent = body;
  $('storyDots').textContent = STAGES.map((_, i) => i + 1 < S.stage ? '●' : i + 1 === S.stage ? '◉' : '○').join(' ');
  el.classList.add('on'); clearTimeout(storyTimer);
  storyTimer = setTimeout(() => el.classList.remove('on'), ms);
}
function applyStageTheme(stage) {
  const th = STAGES[stage - 1]; if (!th) return;
  scene.background.setHex(th.sky); scene.fog.color.setHex(th.fog);
  if (realSky) realSky.set(th.skyTop || th.sky, th.fog, th.sun);
  if (townMeshes.edgeLines) townMeshes.edgeLines.material.color.setHex(inkTone(th.fog, th.ground));   // 🎨 스테이지 팔레트 먹선
  if (townMeshes.baseShadow) townMeshes.baseShadow.material.color.setHex(blendHex(0x3a2c1c, th.ground, 0.4));
  if (townMeshes.treeShadow) townMeshes.treeShadow.material.color.setHex(blendHex(0x2e4423, th.fog, 0.15));
  hemi.intensity = th.hemiI; sun.intensity = th.sunI; sun.color.setHex(th.sun);
  const set = (mesh, hex) => { if (mesh && mesh.material && mesh.material.color) mesh.material.color.setHex(hex); };
  set(townMeshes.ground, th.ground); set(townMeshes.plaza, th.plaza);
  if (townMeshes.roadMat) townMeshes.roadMat.color.setHex(th.road);
  set(townMeshes.wall, th.wall); set(townMeshes.wallTower, th.wall); set(townMeshes.leaf, th.leaf);
  set(townMeshes.wallBand, blendHex(th.wall, 0x2a241c, .28)); set(townMeshes.wallLedge, blendHex(th.wall, 0x2a241c, .18)); set(townMeshes.wallButtress, blendHex(th.wall, 0x2a241c, .10));
  set(townMeshes.sunBall, stage === 4 ? 0xe8efff : 0xffd98a);
  const wallScale = 1 + (stage - 1) * .05; // 기본 120m라 스테이지 증가폭 .05(4스테이지 약 138m)
  for (const k of ['wall', 'wallTower', 'wallRoof', 'wallBand', 'wallLedge', 'wallButtress', 'breachGroup']) if (townMeshes[k]) townMeshes[k].scale.y = wallScale;
  if (townMeshes.gateL) { townMeshes.gateL.position.x = -7.6; townMeshes.gateR.position.x = 7.6; }
  // 난이도: 스테이지가 오를수록 건물이 줄어 숨을 곳·와이어 걸 곳·지붕 피난처가 적어져요.
  // 최소 건물은 남기고(4스테이지도 약 1/4), 무너진 자리는 잔해로 남아 폐허 느낌을 줘요.
  const keepRatio = [1, .72, .48, .28][stage - 1];
  let aliveBuildings = 0;
  buildings.forEach((b, i) => {
    if (b.tower) return;
    const keep = ((i * 2654435761) % 1000) / 1000 < keepRatio;
    if (!keep && !b.destroyed) { b.destroyed = true; b.damageStage = 3; b.hp = 0; b.ruin = true; }
    if (keep && b.ruin) { b.destroyed = false; b.damageStage = 0; b.hp = b.maxHp || 2; b.ruin = false; }
    if (!b.destroyed) aliveBuildings++;
  });
  S.aliveBuildings = aliveBuildings;
  buildings.forEach((b, i) => {
    if (b.tower) return;
    b.bodyColor = th.body[i % th.body.length]; b.roofColor = th.roof[i % th.roof.length];
    setBuildingVisual(b);
    if (i % 3 === 0 && townMeshes.banner) townMeshes.banner.setColorAt(i / 3, new THREE.Color(th.banner[(i / 3) % 4]));
  });
  if (townMeshes.banner && townMeshes.banner.instanceColor) townMeshes.banner.instanceColor.needsUpdate = true;
  document.body.style.background = '#' + th.sky.toString(16).padStart(6, '0');
}
function cheer() { // 주민 환호·종소리 느낌의 가벼운 피드백
  try { Sfx.win && Sfx.win(); } catch (e) {}
  for (let i = 0; i < 5; i++) burst(V3(rand(-30, 30), rand(18, 42), rand(-30, 30)), [0xffd34d, 0x7dff9a, 0x9fe8ff, 0xff9ad5][i % 4], 16, 9, 1.1, 1.5);
  mangaWord('와아아!!');
}
function beginAdvance() {
  const from = S.stage;
  saveProgress({ unlocked: Math.min(4, from + 1), stage: Math.min(4, from + 1) });
  S.transition = { from, to: from + 1, until: performance.now() + 3600, t0: performance.now() };
  parent.postMessage({ type: 'hs-reward', gems: 2 }, '*');
  showStory(`✅ ${STAGES[from - 1].name} 클리어!`, STAGES[from - 1].clear, 3500);
  playScene(STORY[from] && STORY[from].clear);
  cheer(); vibrate([60, 40, 90]);
}
function finishAdvance() {
  const to = S.transition.to; S.transition = null;
  const keepHp = Math.min(100, S.hp + 35), keepVillage = Math.min(S.villageMax, S.village + 120);
  resetGame(to, { keepHp, keepVillage });
}

/* ---------- 거인 웨이브 ---------- */
function spawnTitan(sideArg = null) {
  const idx = S.spawnedTotal; if (idx >= S.totalTitans) return;
  const stage = stageOfIdx(idx); S.stage = stage;
  const plan = STAGE_PLAN[stage - 1], local = idx - stageStart(stage), last = local === stageCount(stage) - 1;
  const dragon = plan.dragonsFrom != null && local >= plan.dragonsFrom, di = dragon ? local - plan.dragonsFrom : 0;
  const wallTitan = !!plan.wallTitan && last;   // 🧱 성벽만 한 거인
  const side = sideArg != null ? sideArg : Math.floor(rand(0, 4));
  let a = side * Math.PI / 2 + rand(-.22, .22);
  // 스테이지마다 확실히 커져요: 1단계 ~0.95배 → 4단계 ~1.85배 (마지막이 가장 큼)
  const colossus = last; // 스테이지마다 마지막에 초대형 보스 1마리
  const bossScale = [0, 1.85, 2.0, 2.15, 1.45][stage];
  const bossName = wallTitan ? '성벽을 넘는 자' : ['', '노을 성벽 파괴자', '새벽 강마을 침공자', '황혼 초대형 보스', '별빛 아스트라곤 왕'][stage];
  const kind = plan.kinds[local % plan.kinds.length];
  const scale = wallTitan ? 8.4 : (0.72 + stage * 0.24 + (local % 3) * 0.07 + rand(-.03, .03)) * 1.6 * (colossus ? bossScale : 1);
  const mesh = dragon ? buildAstragonTitan((2.5 + di * .22) * (colossus ? bossScale : 1), di) : buildTitan(scale, colossus && !wallTitan ? 3 : wallTitan ? 3 : kind); // .108 비행 몬스터 확대
  // .112 같은 쪽에 이미 뚫린 틈이 있으면 그 틈을 향해 줄지어 들어와요(앞 거인 뒤에 28m씩 줄 서기)
  let bIdx = (!dragon && !wallTitan) ? openBreachNear(a) : -1, queue = 0;
  if (bIdx >= 0) { a = bIdx / 72 * Math.PI * 2 + rand(-.025, .025); queue = titans.filter((o) => !o.dead && o.breach && o.wallIdx === bIdx).length; }
  const outR = WORLD + (dragon ? -14 : wallTitan ? 80 : 46) + queue * 28;
  const pos = V3(Math.cos(a) * outR, dragon ? 20 + di * 6 : 0, Math.sin(a) * outR); // .106 벽 밖에서 등장
  mesh.root.position.copy(pos);
  const hp = Math.round((170 + stage * 95 + local * 12) * (wallTitan ? 5 : colossus ? [0, 2.6, 3.0, 3.4, 3.2][stage] : 1));
  titans.push({
    mesh, pos, hp, maxHp: hp, stage, idx,
    speed: (2.85 + stage * 0.46 + rand(0, .55)) * (dragon ? 1 : wallTitan ? .8 : [.85, 1.45, .95, 1][kind]), di, wallTitan, kind, phase: rand(0, 9), attackAt: 0, smashAt: 0, dead: false, deathAt: 0,
    hitCount: 0, aggro: false, roarAt: 0, mode: 'walk', climbB: null, stunUntil: 0, bornAt: performance.now(),   // 🎨 안개·땅에서 서서히 솟아 등장
    vel: V3(), yaw: Math.atan2(-pos.x, -pos.z), yawVel: 0, gait: rand(0, 9), seed: rand(0, 100), state: 'stalk', stateAt: 0,
    nextJump: performance.now() + rand(2600, 6200), vy: 0, jumpY: 0, squash: 0, squashV: 0, headYaw: 0, headPitch: 0, prevSpeed: 0,
    dragon, colossus, bossName: colossus ? bossName : '', hitsToKill: wallTitan ? 8 : colossus ? [0, 4, 5, 6, 6][stage] : 2, breach: !dragon, wallIdx: ((Math.round(a/(Math.PI*2)*72)%72)+72)%72, wallAt:0, breathAt: performance.now() + rand(5200, 9800), tele: null, orbitDir: (idx % 2 ? 1 : -1),
  });
  initTitanParts(titans[titans.length - 1]);   // .109 부위 파괴·보스 예고 상태
  { const nt = titans[titans.length - 1]; nt._nb = nt.hp; nt._nh = 0; }
  if (coop.linked && coop.isHost) coop.emit('sp', { i: idx, side, stage });   // 👥 친구 화면에도 같은 거인이 같은 쪽에서
  S.spawnedTotal++;
  burst(pos.clone().add(V3(0, 2, 0)), 0xd8c8ae, 16, 7, 1.1, 1.8);   // 🎨 등장 흙먼지
  const dirName = ['동쪽 벽', '남쪽 성문', '서쪽 벽', '북쪽 벽'][side];
  toast(colossus ? `👑 ${stage}스테이지 보스 「${bossName}」 등장! ${dirName}에서 옵니다 — ${wallTitan ? 8 : [0,4,5,6,6][stage]}타를 맞춰야 쓰러져요 (목덜미 크리티컬은 2타분)` : dragon ? `🐉 ${dirName} 하늘에서 아스트라곤 등장! 남은 적 ${S.totalTitans - S.kills}/${S.totalTitans}` : `👹 ${dirName} 벽 밖에서 거인 등장! 성벽을 뚫고 보석을 노립니다 — 남은 거인 ${S.totalTitans - S.kills}/${S.totalTitans}`, colossus ? 3400 : 2600);
  mangaWord(colossus ? '보스 !' : '두둥 !', true); S.spawnWarnUntil = performance.now() + 2600;
  if (colossus) { S.shake = Math.max(S.shake, .9); vibrate([70, 40, 110]); }
  if (wallTitan) wallTitanEntrance(titans[titans.length - 1], dirName);
}
/* 🌊 파도 시스템 (.104): 스테이지마다 파도로 나눠 오고, 파도 사이 정비 시간에 결계 수리·체력 회복 */
/* .111 스테이지가 오를수록 거인 수·종류가 늘고, 3스테이지 끝엔 성벽만 한 거인(약 125m)이 와요.
   kinds: 0 키다리(느림) 1 기는 형(빠름) 2 머리 큰 형 3 보통. 4스테이지 = 기는 거인 2 + 아스트라곤 4. */
const STAGE_PLAN = [
  { waves: [2, 3], kinds: [3, 0, 3, 2, 3] },
  { waves: [3, 4], kinds: [3, 1, 0, 2, 1, 3, 3] },
  { waves: [3, 3, 4], kinds: [1, 2, 0, 1, 3, 2, 1, 0, 1, 3], wallTitan: true },
  { waves: [2, 4], kinds: [1, 1], dragonsFrom: 2 },
];
const STAGE_WAVES = STAGE_PLAN.map((p) => p.waves);
const stageCount = (st) => STAGE_PLAN[st - 1].waves.reduce((a, b) => a + b, 0);
const stageStart = (st) => { let n = 0; for (let i = 1; i < st; i++) n += stageCount(i); return n; };
const TOTAL_FOES = stageStart(5);
function stageOfIdx(idx) { for (let st = 1; st <= 4; st++) if (idx < stageStart(st + 1)) return st; return 4; }
function stageWaves(stage) { return STAGE_WAVES[stage - 1] || [1]; }
function startWave() { startStage(); }
function wallTitanEntrance(t, dirName) {   // 🧱 성벽 너머로 머리가 솟는 순간: 땅울림 + 김 기둥 + 스토리 카드
  const now = performance.now();
  S.shake = Math.max(S.shake, 1.4); vibrate([120, 60, 160, 60, 200]);
  playScene(STORY[3].boss);
  showStory('🧱 성벽을 넘는 자', `${dirName} 너머로 벽보다 큰 머리가 솟았다. 120m 성벽이 허리춤에 닿는다 — 목덜미까지 와이어로 기어올라 베어라! (8타)`, 5200);
  mangaWord('쿠구구궁 !', true);
  if (REAL) for (let i = 0; i < 5; i++) setTimeout(() => steamAt(t.pos.clone().add(V3(rand(-12, 12), 20 + i * 18, rand(-12, 12))), 8, 9, 4.5, .35, 7), i * 260);
  S.spawnWarnUntil = now + 5200;
}
function startStage() {
  S.stage = stageOfIdx(Math.min(S.spawnedTotal, TOTAL_FOES - 1));
  S.waveInStage = 1; S.intermissionUntil = 0; S.waveSpawned = 0;
  S.spawnLeft = Math.min(stageWaves(S.stage)[0], S.totalTitans - S.spawnedTotal);
  S.spawnAt = performance.now() + 2600; // 스토리 카드·벽 너머 연출을 볼 시간
  S.holeAt = performance.now() + 15000; S.holeWarned = false; // .107 첫 구멍 침입은 파도 시작 15초 뒤
  S.introUntil = performance.now() + 2600;
  const th = STAGES[S.stage - 1];
  showStory(`🧱 ${S.stage}스테이지 · ${th.name}`, `${th.intro} (남은 건물 ${S.aliveBuildings || ''}채)`, 3600);
  try { Sfx.bgm && Sfx.bgm(true, 'battle', .55); } catch (e) {}   // .111 배경음악은 잔잔하게(평소의 절반 정도)
  playScene(STORY[S.stage] && STORY[S.stage].intro);   // .111 영화식 스토리 장면(끝나면 거인이 와요)
  toast(S.stage === 4 ? `🐉 ${th.town} · 1파도 기어 오는 거인 ${S.spawnLeft}마리 — 그 뒤엔 아스트라곤 — 보석 광장을 지켜라!` : `👹 ${th.town} · 1파도 거인 ${S.spawnLeft}마리 — 보석 광장으로 온다, 막아라!`, 3000);
  updateHud();
}
function playerBuilding() {
  if (S.pos.y < 11) return null;
  let best = null, bd = 1e9;
  for (const b of buildings) { if (b.destroyed || b.tower) continue;
    const d = Math.hypot(S.pos.x - b.x, S.pos.z - b.z);
    if (d < Math.max(b.w, b.d) / 2 + 7 && d < bd) { bd = d; best = b; } }
  return best;
}
function grabPlayer(t, now) {
  if (S.grabbed || S.over || now < S.barrierUntil) return;
  if (partBroken(t, 'arm') >= 2) return;   // .109 양팔 파괴 = 잡기 봉인
  S.grabbed = { t, until: now + 1700 }; t.mode = 'grab';
  S.slowUntil = now + 1700; document.body.classList.add('slowmo');
  toast('✋ 잡혔어요!! 대쉬나 베기로 빠져나오세요 — 안 그러면 잡아먹혀요!', 2400);
  mangaWord('꽉 !', true); S.shake = Math.max(S.shake, .8); vibrate([70, 40, 90]);
}
function angleDelta(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
function titanSteer(t, dir, targetSpeed, dt, now, accel = 1.15) {
  targetSpeed *= (t.speedMul ?? 1);   // .109 다리 파괴 시 느려짐
  // 기계처럼 방향을 꺾지 않아요: 속도 벡터가 서서히 돌고, 개체마다 다른 흔들림(호흡·망설임)이 섞여요.
  const side = V3(-dir.z, 0, dir.x);
  const wander = Math.sin(now * .00037 + t.seed) * .16 + Math.sin(now * .00113 + t.seed * 2.7) * .07;
  const desired = dir.clone().multiplyScalar(targetSpeed).addScaledVector(side, wander * targetSpeed);
  for (const o of titans) { if (o !== t && !o.dead) { const d = t.pos.distanceTo(o.pos); if (d > .1 && d < 17 * t.mesh.scale) desired.addScaledVector(t.pos.clone().sub(o.pos).setY(0).normalize(), (17 * t.mesh.scale - d) * .55); } }
  const k = 1 - Math.exp(-dt * accel);
  t.vel.lerp(desired, k);
  t.pos.addScaledVector(t.vel, dt);
  const sp = Math.hypot(t.vel.x, t.vel.z);
  if (sp > .35) {
    const wantYaw = Math.atan2(t.vel.x, t.vel.z);
    const turn = clamp(angleDelta(wantYaw, t.yaw), -dt * (t.state === 'jump' ? .55 : 1.05), dt * (t.state === 'jump' ? .55 : 1.05));
    t.yawVel = t.yawVel * .82 + (turn / Math.max(dt, .001)) * .18;
    t.yaw += turn;
  } else t.yawVel *= .9;
  return sp;
}
/* 🐉 아스트라곤 행동: 마을·플레이어 주위를 선회 비행하며 예고 후 브레스.
   약점은 붉은 목덜미 크리스털(nape) — 기존 조준·스킬·베기 판정을 그대로 써요. */
function updateDragon(t, dt, now) {
  const A = t.mesh.astragon;
  const playerDist = t.pos.distanceTo(S.pos);
  const rage = 1 + (1 - clamp(t.hp / t.maxHp, 0, 1)) * .5;
  /* 선회 중심: 플레이어가 가까우면 플레이어, 아니면 마을 중심 */
  const center = playerDist < 190 ? S.pos : V3(0, 0, 0);
  const toC = V3(center.x - t.pos.x, 0, center.z - t.pos.z);
  const distC = Math.max(1, toC.length()); toC.normalize();
  const orbitR = 92 + (t.di || 0) * 18;
  const tangent = V3(-toC.z * t.orbitDir, 0, toC.x * t.orbitDir);
  const radial = clamp((distC - orbitR) / 40, -1, 1);
  const desired = tangent.multiplyScalar(17 * rage * (t.speedMul ?? 1)).addScaledVector(toC, radial * 15 * rage * (t.speedMul ?? 1));   // .109 날개(다리) 파괴 시 선회 느려짐
  t.vel.lerp(desired, 1 - Math.exp(-dt * .85));
  t.pos.addScaledVector(t.vel, dt);
  const altT = 30 + (t.di || 0) * 9 + Math.sin(now * .0006 + t.seed) * 5 + clamp(S.pos.y * .35, 0, 26);
  t.pos.y += (altT - t.pos.y) * Math.min(1, dt * .8);
  const sp = Math.hypot(t.vel.x, t.vel.z); t.moveSpeed = sp;
  if (sp > 1) {
    const wantYaw = Math.atan2(t.vel.x, t.vel.z);
    t.yaw += clamp(angleDelta(wantYaw, t.yaw), -dt * .9, dt * .9);
  }
  /* 브레스: 예고(붉은 원) → 발사. 원 밖으로 나가거나 결계면 피해 없음 */
  let attack = 0;
  if (S.playing && !S.over && !S.grabbed) {
    if (!t.tele && now >= t.breathAt && playerDist < 210) {
      t.tele = { until: now + 950, x: S.pos.x, z: S.pos.z, y: S.pos.y };
      t.teleRing = teleRingFx(t.tele.x, Math.max(.4, t.tele.y), t.tele.z, 8.5);   // .109 예고 원(상쇄 가능)
      toast(t.colossus ? '👑 보스 브레스 예고! 붉은 원을 벗어나거나 강한 스킬로 상쇄하세요' : '🐉 아스트라곤 브레스 예고! 붉은 원을 벗어나세요', 1500); vibrate(40);
    } else if (t.tele) {
      attack = 1 - Math.max(0, t.tele.until - now) / 950;
      if (t.teleRing) { const pk = 1 + Math.sin(now * .03) * .07; t.teleRing.scale.set(pk, 1, pk); }
      if (now >= t.tele.until) {
        const mouth = new THREE.Vector3(); t.mesh.jaw.getWorldPosition(mouth);
        const to = V3(t.tele.x, t.tele.y + 1, t.tele.z);
        beamFx(mouth, to, t.mesh.astragon.palette.glow, 1.15);
        burst(to, t.mesh.astragon.palette.glow, 26, 11, .8, 1.6);
        const d = Math.hypot(S.pos.x - t.tele.x, S.pos.z - t.tele.z);
        if (d < 8.5 && Math.abs(S.pos.y - t.tele.y) < 13) {
          if (now < S.barrierUntil) { toast('🛡️ 결계로 브레스를 막았어요!'); playerBlockPush(30, t.pos); }
          else if (now - S.hurtAt > 700) {
            S.hurtAt = now; S.hp = Math.max(0, S.hp - 13);
            const away = S.pos.clone().sub(t.pos).setY(0).normalize();
            S.vel.addScaledVector(away, 24); S.vel.y += 7;
            burst(S.pos.clone().add(V3(0, 1.5, 0)), 0xff5555, 20, 9, .65, 1.3);
            toast('🐉 브레스에 맞았어요!'); mangaWord('화아악 !', true); vibrate([55, 30, 80]);
            updateHud(); if (S.hp <= 0) endGame(false);
          }
        } else { toast('🐉 브레스를 피했어요!', 900); }
        damageBuildings(to.clone().setY(0), 9, 1, '아스트라곤 브레스', null, { power: 1.1, glowColor: t.mesh.astragon.palette.glow });
        clearBossTele(t); t.tele = null; t.breathAt = now + rand(6800, 10800) / rage;
      }
    }
  }
  /* 몸짓·위치 반영 (소환 첫 1.4초는 소환진에서 솟아올라요) */
  const summonK = Math.min(1, (now - (t.bornAt || 0)) / 1400);
  t.mesh.root.position.copy(t.pos);
  t.mesh.root.rotation.set(clamp(sp * .006, 0, .22), t.yaw, clamp(-t.orbitDir * .16, -.2, .2));
  if (A) A.tick(now / 1000, { fly: true, attack, summon: summonK, dt, look: true });
  if (t.mesh.hpBar.visible) {
    if (now > (t.hpBarUntil || 0)) t.mesh.hpBar.visible = false;
    else t.mesh.hpBar.lookAt(camera.position.clone().sub(t.pos).add(V3(0, t.mesh.height + 3.2 * t.mesh.scale, 0)));
  }
}

/* 🕳️ .107 구멍 적 연속 침입: 마을 안에 검은 구멍이 열리고 모험 적(그림자 침입자)이 계속 들어와
   건물·보석 광장을 부숴요. 13마리 카운트와 별개(기 보상), 동시 상한으로 패드 쾌적함 유지.
   메인 파도가 끝나면 구멍이 닫혀 남은 침입자만 정리하면 스테이지가 넘어가요. */
const holePortals = [];
function holeCap() { return [0, 3, 3, 4, 4][S.stage] || 3; }
function holeInterval() { return [0, 26000, 22000, 18000, 15000][S.stage] || 22000; }
function openHolePortal(now) {
  const a = rand(0, Math.PI * 2), r = rand(70, 215);
  const pos = V3(Math.cos(a) * r, rand(15, 27), Math.sin(a) * r);
  const g = new THREE.Group(); g.position.copy(pos);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7.5, 36),
    new THREE.MeshBasicMaterial({ color: 0x05030a, transparent: true, opacity: .94, side: THREE.DoubleSide, depthWrite: false }));
  g.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(7.5, .85, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0x8a3cff, transparent: true, opacity: .95, depthWrite: false }));
  g.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(6.1, .38, 6, 36),
    new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: .9, depthWrite: false }));
  rim2.position.z = .3; g.add(rim2);
  for (let i = 0; i < 8; i++) { const aa = i / 8 * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(.7, 3.2, 5),
      new THREE.MeshBasicMaterial({ color: 0x2a1440, transparent: true, opacity: .95 }));
    shard.position.set(Math.cos(aa) * 9.2, Math.sin(aa) * 9.2, 0); shard.rotation.z = aa - Math.PI / 2; g.add(shard); }
  g.scale.setScalar(.01); g.lookAt(0, pos.y, 0); scene.add(g);
  holePortals.push({ g, pos, bornAt: now, spawned: false });
  burst(pos, 0x8a3cff, 26, 10, .9, 1.8);
  try { Sfx.skill && Sfx.skill('portal'); } catch (e) {}
  if (!S.holeWarned) { S.holeWarned = true;
    toast('🕳️ 검은 구멍이 열렸어요! 그림자 침입자가 계속 들어와 건물을 부숴요 — 1타로 처치, 기 +8', 3400);
    mangaWord('구멍 !', true); vibrate([50, 30, 80]); }
}
function spawnHoleFoe(portal, now) {
  const scale = .62 + S.stage * .07 + rand(-.04, .06);
  const mesh = buildTitan(scale, Math.floor(rand(0, 4)));
  const pos = V3(portal.pos.x, 0, portal.pos.z);
  mesh.root.position.copy(pos);
  const hp = 90 + S.stage * 30;
  titans.push({
    mesh, pos, hp, maxHp: hp, stage: S.stage, idx: -1, holeFoe: true, hitsToKill: 1,
    speed: 4.1 + S.stage * .42 + rand(0, .5), phase: rand(0, 9), attackAt: 0, smashAt: 0, dead: false, deathAt: 0,
    hitCount: 0, aggro: false, roarAt: 0, mode: 'walk', climbB: null, stunUntil: 0, bornAt: now,
    vel: V3(), yaw: Math.atan2(-pos.x, -pos.z), yawVel: 0, gait: rand(0, 9), seed: rand(0, 100), state: 'stalk', stateAt: 0,
    nextJump: now + rand(3000, 6500), vy: 0, jumpY: 0, squash: 0, squashV: 0, headYaw: 0, headPitch: 0, prevSpeed: 0,
    dragon: false, colossus: false, bossName: '', breach: false, wallIdx: 0, wallAt: 0,
    breathAt: 0, tele: null, orbitDir: 1,
  });
  S.holeSpawned = (S.holeSpawned || 0) + 1;
  burst(pos.clone().add(V3(0, 3, 0)), 0x8a3cff, 22, 9, .8, 1.7);
  burst(pos.clone().add(V3(0, 1, 0)), 0x1a0f2a, 14, 6, .9, 2.0);
}
function updateHoleInvasion(now) {
  for (let i = holePortals.length - 1; i >= 0; i--) {
    const p = holePortals[i], age = now - p.bornAt;
    const openK = Math.min(1, age / 800), closeK = age > 2100 ? Math.max(0, 1 - (age - 2100) / 700) : 1;
    p.g.scale.setScalar(Math.max(.01, (1 - Math.pow(1 - openK, 3)) * closeK));
    p.g.rotation.z += .012;
    if (!p.spawned && age >= 950) { p.spawned = true; spawnHoleFoe(p, now); }
    if (age > 2900) { scene.remove(p.g); holePortals.splice(i, 1); }
  }
  if (!S.playing || S.over || S.transition || S.intermissionUntil) return;
  const mainActive = S.spawnLeft > 0 || titans.some((t) => !t.dead && !t.holeFoe);
  if (!mainActive) return; // 파도 종료 → 구멍 닫힘, 남은 침입자만 정리
  if (now < (S.holeAt || 0)) return;
  const alive = titans.filter((t) => !t.dead && t.holeFoe).length;
  if (alive >= holeCap()) { S.holeAt = now + 4000; return; }
  openHolePortal(now);
  S.holeAt = now + holeInterval() * rand(.85, 1.15);
}

function updateTitans(dt, now) {
  if (S.grabbed) {
    const gt = S.grabbed.t;
    if (gt.dead) { S.grabbed = null; }
    else {
      const mouth = gt.pos.clone().add(V3(0, gt.mesh.height * .92, 0));
      S.pos.lerp(mouth, clamp(dt * 3.2, 0, 1)); S.vel.multiplyScalar(.6);
      gt.mesh.jaw.position.y = (-1.7 + Math.sin(now * .02) * .25) * gt.mesh.scale;
      if (now >= S.grabbed.until) { S.grabbed = null; S.eaten = true; S.hp = 0; endGame(false); return; }
    }
  }
  if (S.playing && S.spawnLeft > 0 && now >= S.spawnAt && !sceneActive() && !coop.isGuest && titans.filter((t) => !t.dead).length < (isPad ? 4 : 6)) {   // .111 동시에 걸어오는 거인 수 상한(태블릿은 4)
    spawnTitan(); S.spawnLeft--; S.waveSpawned++; S.spawnAt = now + (anyBreach() ? 1400 : Math.max(1300, 3600 - S.wave * 300));   // .112 틈이 열리면 쉬지 않고 몰려와요
  }
  updateHoleInvasion(now); // .107 구멍 연속 침입
  for (let i = titans.length - 1; i >= 0; i--) {
    const t = titans[i];
    if (t.dead) {
      const k = (now - t.deathAt) / 1000;
      if (t.mesh.real) { if (realDeath(t, k, dt)) { scene.remove(t.mesh.root); titans.splice(i, 1); } continue; }   // .110 쓰러져 증발
      t.mesh.root.rotation.x = -Math.min(Math.PI / 2, k * 1.5);
      t.mesh.root.position.y = -Math.max(0, k - .7) * 2.2;
      if (k > 2.4) { scene.remove(t.mesh.root); titans.splice(i, 1); }
      continue;
    }
    if (t.dragon) { updateDragon(t, dt, now); continue; } // 🐉 비행·브레스 전용 행동
    const toCenter = V3(-t.pos.x, 0, -t.pos.z);
    const dist = toCenter.length();
    const playerDist = t.pos.distanceTo(S.pos);
    // 플레이어를 보면(95m 안) 마을보다 먼저 향해 덤벼들어요.
    const seesPlayer = S.playing && playerDist < 78 && dist > 64; // 💎 광장 우선: 멀리선 광장으로 곧장, 가까이 붙어야 플레이어에게 반응
    if (seesPlayer && !t.aggro) { t.aggro = true; if (now - t.roarAt > 6000) { t.roarAt = now; toast('👹 거인이 당신을 봤어요! 덤벼듭니다!', 1500); vibrate(45); } }
    if (playerDist > 120 || dist <= 64) t.aggro = false; // 광장에 닿으면 결계부터 때려요
    let dir = S.pos.clone().sub(t.pos).setY(0);
    if (dir.lengthSq() < .01) dir.set(Math.sin(t.yaw), 0, Math.cos(t.yaw)); else dir.normalize();
    const pB = playerBuilding();
    const stunned = now < (t.stunUntil || 0);
    let moveSpeed = 0;
    /* .109 보스 예고·상쇄 패턴: 붉은 예고 원 → 양팔 내려찍기. 예고 중 강한 타격이면 상쇄돼요. */
    if (t.colossus && S.playing && !S.over && !t.breach && !stunned && t.mode !== 'grab' && t.state !== 'jump') {
      if (!t.bossTele && now >= (t.nextBossTele || 0) && (playerDist < 135 || dist < 75)) {
        const tx = dist < 60 ? rand(-14, 14) : S.pos.x + S.vel.x * .35;
        const tz = dist < 60 ? rand(-14, 14) : S.pos.z + S.vel.z * .35;
        const r = 15 * t.mesh.scale;
        t.bossTele = { until: now + 1250, x: tx, z: tz, r, ring: teleRingFx(tx, .3, tz, r) };
        t.smashAnimAt = now;
        toast('👑 보스 내려찍기 예고! 붉은 원을 벗어나거나 강한 스킬·베기로 상쇄하세요', 1900);
        mangaWord('예고 !', true); vibrate([45, 30, 60]);
      } else if (t.bossTele) {
        const bt = t.bossTele;
        if (bt.ring) { const pk = 1 + Math.sin(now * .028) * .06; bt.ring.scale.set(pk, 1, pk); }
        t.vel.multiplyScalar(Math.pow(.04, dt));   // 예고 중엔 멈춰서 힘을 모아요(읽히는 예고)
        if (now >= bt.until) {
          clearBossTele(t);
          t.nextBossTele = now + rand(7500, 10500);
          t.smashAnimAt = now;
          const at = V3(bt.x, 0, bt.z);
          burst(at.clone().add(V3(0, 2, 0)), 0xffaa55, 44, 15, 1, 2);
          burst(at.clone().add(V3(0, 1, 0)), 0xd8c8ae, 36, 12, 1.2, 2.4);
          impactGlow(at.clone().setY(1), 0xff7a2a, 2.1);
          mangaWord('콰아앙 !', true); S.shake = Math.max(S.shake, 1); vibrate([70, 40, 110]);
          const armWeak = partBroken(t, 'arm');   // 팔 파괴만큼 내려찍기 약화
          damageBuildings(at, bt.r * .8, armWeak >= 2 ? 1 : 2, '보스 내려찍기', null, { power: 1.9 - armWeak * .5, glowColor: 0xff7a2a });
          const pd = Math.hypot(S.pos.x - bt.x, S.pos.z - bt.z);
          if (pd < bt.r && S.pos.y < 16) {
            if (now < S.barrierUntil) { toast('🛡️ 결계로 보스 내려찍기를 막았어요!'); playerBlockPush(38, t.pos); }
            else if (now - S.hurtAt > 700) {
              S.hurtAt = now; S.hp = Math.max(0, S.hp - (armWeak >= 2 ? 10 : armWeak === 1 ? 15 : 20));
              const away = S.pos.clone().sub(at).setY(0).normalize();
              S.vel.addScaledVector(away, 30); S.vel.y += 12;
              S.phys = { tier: 2, t: 0, dur: 1.5, dx: away.x, dz: away.z, down: 0 };
              toast('👑 보스 내려찍기에 맞았어요!'); updateHud(); if (S.hp <= 0) endGame(false);
            }
          }
          if (Math.hypot(bt.x, bt.z) < 42) {   // 광장 근처면 결계 피해
            S.village = Math.max(0, S.village - (armWeak >= 2 ? 14 : 30));
            toast('💎 보스 내려찍기가 보석 광장 결계를 흔들었어요!'); updateHud();
            if (S.village <= 0) endGame(false);
          }
        }
      }
    } else if (t.bossTele && (stunned || t.mode === 'grab')) {
      clearBossTele(t); t.nextBossTele = now + 6000;   // 경직/잡기 중엔 예고 취소
    }
    if (t.breach && !stunned) { // .106 성벽 돌파: 벽까지 가서 구간을 부수고 들어와요
      const wa=t.wallIdx/72*Math.PI*2, wallPt=V3(Math.cos(wa)*(WORLD-8),0,Math.sin(wa)*(WORLD-8));
      const wd=t.pos.distanceTo(wallPt), rr=Math.hypot(t.pos.x,t.pos.z);
      if (rr < WORLD-24) t.breach=false;
      else if (wallBroken[t.wallIdx]) {   // .112 이미 무너진 틈: 멈추지 않고 돌무더기를 밟고 넘어 들어와요
        t.mode='walk'; const inPt=V3(Math.cos(wa)*(WORLD-40),0,Math.sin(wa)*(WORLD-40));
        const tgt = rr > WORLD+4 ? V3(Math.cos(wa)*(WORLD+2),0,Math.sin(wa)*(WORLD+2)).lerp(inPt,.35) : inPt;
        moveSpeed=titanSteer(t,tgt.sub(t.pos).setY(0).normalize(),t.speed*(t.colossus?1.15:1.5),dt,now,1.4);
        if (!t._crossFx && rr < WORLD+6) { t._crossFx=true; if (REAL) steamAt(V3(Math.cos(wa)*(WORLD-8),4,Math.sin(wa)*(WORLD-8)), isPad?5:9, 10, 2.6, .28, 1.2); }
      }
      else if (wd > 13*t.mesh.scale) { t.mode='walk'; moveSpeed=titanSteer(t,wallPt.clone().sub(t.pos).setY(0).normalize(),t.speed*(t.colossus?1.15:1.7),dt,now,.9); }
      else { t.mode='walk'; t.vel.multiplyScalar(Math.pow(.05,dt));
        if (now-t.wallAt>1600){ t.wallAt=now; t.smashAnimAt=now;
          if (damageWallSegment(t.wallIdx, t.colossus?3:1, wallPt, !!t.wallTitan)) { /* 뚫리면 다음 프레임부터 진입 */ }
        } }
      t.moveSpeed=moveSpeed;
      /* 아래 공통 몸짓/공격 판정은 그대로 타되 이동 분기는 건너뛰어요 */
      t._breachSkip=true;
    } else t._breachSkip=false;
    if (t._breachSkip) { /* 몸짓만 아래에서 */ }
    else if (stunned || t.mode === 'grab') {
      t.vel.multiplyScalar(Math.pow(.08, dt)); t.pos.addScaledVector(t.vel, dt);
    } else if (t.state === 'crouch') {
      // 덤벼들기 전 웅크림(예고 동작): 속도를 죽이고 몸을 눌러 힘을 모아요.
      t.mode = 'walk'; moveSpeed = titanSteer(t, dir, 0, dt, now, 3.2);
      if (now - t.stateAt > 430) {
        t.state = 'jump'; t.stateAt = now;
        const flight = clamp(playerDist / 34, .72, 1.45);
        const aim = t.roofJump ? V3(t.roofJump.x, t.roofJump.top, t.roofJump.z) : S.pos.clone().addScaledVector(S.vel, flight * ((S.wire || S.flyTarget) ? .95 : .72)); // .106 지붕 점프 목표
        const jumpDir = aim.sub(t.pos).setY(0); const jd = Math.max(1, jumpDir.length()); jumpDir.normalize();
        t.vel.copy(jumpDir).multiplyScalar(clamp(jd / flight, 16, 38));
        t.vy = 13.5 + t.stage * 1.2 + clamp(playerDist * .055, 0, 5) + clamp(S.pos.y * .12, 0, 6);   // 높은 와이어까지 닿게 t.jumpY = Math.max(t.jumpY, .01);
        t.squashV += 2.6; burst(t.pos.clone().add(V3(0, .5, 0)), 0xd8c8ae, 14, 7, .7, 1.6);
        mangaWord('쿵 !', false); vibrate(35);
      }
    } else if (t.state === 'jump') {
      t.mode = 'walk';
      t.vy -= 27 * dt; t.jumpY += t.vy * dt;
      t.pos.addScaledVector(t.vel, dt);
      const wantYaw = Math.atan2(t.vel.x, t.vel.z);
      t.yaw += clamp(angleDelta(wantYaw, t.yaw), -dt * .6, dt * .6);
      moveSpeed = Math.hypot(t.vel.x, t.vel.z);
      if ((S.wire || S.flyTarget) && !S.grabbed && playerDist < 13 * t.mesh.scale && Math.abs((t.pos.y + t.jumpY + t.mesh.height * .85) - S.pos.y) < 11 && now - t.attackAt > 1800 && now >= S.barrierUntil) {
        t.attackAt = now; S.hurtAt = now; S.hp = Math.max(0, S.hp - 12);
        const away = S.pos.clone().sub(t.pos).setY(0).normalize(); S.vel.addScaledVector(away, 26); S.vel.y -= 6;
        S.wire = null; wireLine.visible = anchorMark.visible = false;   // 와이어 끊고 떨어뜨려요
        burst(S.pos.clone().add(V3(0, 1.2, 0)), 0xff5555, 20, 9, .6, 1.3);
        toast('👹 거인이 점프해 와이어를 쳤어요!'); mangaWord('휘익 !', true); vibrate([50, 30, 70]); updateHud();
        if (S.hp <= 0) endGame(false);
      }
      if (t.roofJump && t.vy < 0 && t.jumpY <= t.roofJump.top && Math.hypot(t.pos.x-t.roofJump.x,t.pos.z-t.roofJump.z) < Math.max(t.roofJump.w,t.roofJump.d)/2+4) {
        t.pos.y=t.roofJump.top; t.jumpY=0; t.vy=0; t.state='stalk'; t.nextJump=now+rand(3500,6000);
        burst(t.pos.clone().add(V3(0,.6,0)),0xd8c8ae,26,10,.9,2.2); S.shake=Math.max(S.shake,.8);
        toast('🏢 거인이 건물 위에 올라왔어요!'); mangaWord('쿵 !',true); vibrate([50,30,70]);
        damageBuildings(t.pos.clone(),.1,1,'거인 지붕 착지'); t.roofJump=null;
      } else if (t.jumpY <= 0 && t.vy < 0) {
        t.jumpY = 0; t.vy = 0; t.state = 'stalk'; t.stateAt = now; t.nextJump = now + rand(3000, 5600);
        t.squashV -= 3.4; t.vel.multiplyScalar(.42);
        burst(t.pos.clone().add(V3(0, .6, 0)), 0xd8c8ae, 24, 9, .9, 2);
        if (playerDist < 55) S.shake = Math.max(S.shake, .75);
        mangaWord('쿠와앙 !', true); vibrate([45, 25, 60]);
        damageBuildings(t.pos.clone(), .1, 1, '거인 착지');
        if (playerDist < 12.5 * t.mesh.scale && S.pos.y < t.mesh.height * 1.05) grabPlayer(t, now);
      }
    } else if (t.aggro && pB && S.pos.y > t.mesh.height * .72 && playerDist>26 && playerDist<95 && now>=t.nextJump) {
      /* .106 건물 위로 점프: 지붕 위 플레이어를 향해 건물 꼭대기로 뛰어올라요 */
      t.state='crouch'; t.stateAt=now; t.roofJump=pB; toast('👹 거인이 건물 위로 뛰어오르려 웅크렸어요!',1300); vibrate(40);
    } else if (t.aggro && pB && S.pos.y > t.mesh.height * .72) {
      // 지붕 위 플레이어: 건물 벽을 기어 올라와 잡아먹으려 해요
      const toB = V3(pB.x - t.pos.x, 0, pB.z - t.pos.z); const bd = toB.length();
      dir = toB.normalize();
      const wallDist = Math.max(pB.w, pB.d) / 2 + 4.5 * t.mesh.scale;
      if (bd > wallDist) { t.mode = 'walk'; moveSpeed = titanSteer(t, dir, t.speed * 2.15, dt, now, 1.25); if (t.pos.y > 0) t.pos.y = Math.max(0, t.pos.y - dt * 9); }
      else {
        t.mode = 'climb'; t.climbB = pB; t.vel.multiplyScalar(Math.pow(.02, dt));
        const climbPulse = .78 + Math.max(0, Math.sin(t.gait * 1.7)) * .5;   // 한 팔씩 번갈아 당기는 맥동
        t.pos.y += dt * Math.max(7, pB.top * .16) * (0.85 + t.stage * .12) * climbPulse;
        if (Math.random() < dt * 2.2) burst(t.pos.clone().add(V3(rand(-3,3), t.mesh.height * .55, rand(-3,3))), 0xd8c8ae, 7, 5, .7, 1.4);
        if (t.pos.y + t.mesh.height * .88 >= S.pos.y && playerDist < 17 * t.mesh.scale) grabPlayer(t, now);
      }
    } else if (t.aggro) {
      t.mode = 'walk'; if (t.pos.y > 0) t.pos.y = Math.max(0, t.pos.y - dt * 11);
      // 거리마다 다른 리듬: 멀면 성큼성큼, 가까우면 달리고, 중간 거리에서는 웅크렸다 점프해 덤벼들어요.
      if (playerDist > 18 && playerDist < 88 && (S.pos.y < t.mesh.height * 1.7 || S.wire || S.flyTarget) && now >= t.nextJump) {   // v61 건물 사이 점프해 와이어 플레이어 추격
        t.state = 'crouch'; t.stateAt = now; toast('👹 거인이 웅크렸어요 — 점프해 덤벼듭니다!', 1300); vibrate(40);
      }
      const burstRun = .82 + Math.max(0, Math.sin(now * .00045 + t.seed * 3.1)) * .48;   // 계속 같은 속도가 아니라 몰아 달렸다 숨 고르기
      const rage = 1 + (1 - clamp(t.hp / t.maxHp, 0, 1)) * .55; // v95 체력 줄수록 빨라짐
      const target = playerDist > 8.5 * t.mesh.scale ? t.speed * (playerDist < 36 ? 3.05 : 2.25) * burstRun * rage : 0;
      moveSpeed = titanSteer(t, dir, target, dt, now, playerDist < 36 ? 1.7 : 1.15);
      if (playerDist < 7.2 * t.mesh.scale && S.pos.y < t.mesh.height * .8 && now - t.attackAt > 2600) { t.attackAt = now; grabPlayer(t, now); }
    } else {
      t.mode = 'walk'; if (t.pos.y > 0) t.pos.y = Math.max(0, t.pos.y - dt * 11);
      dir = toCenter.clone().normalize();
      moveSpeed = titanSteer(t, dir, dist > 25 ? t.speed * (.85 + Math.sin(now * .0003 + t.seed) * .18) * (dist > 170 ? 1.85 : dist > 90 ? 1.3 : 1) : 0, dt, now, .8); // 넓어진 전장: 멀리선 성큼성큼 접근
    }
    t.moveSpeed = moveSpeed;
    // 건물 부수기: 길목 건물을 두 번 때리면 붕괴(1타 균열·기울어짐, 2타 무너짐)
    if (!stunned && t.mode === 'walk' && now - t.smashAt > 1450) {
      for (const b of buildings) {
        if (b.destroyed || b.tower || b === pB) continue;
        if (Math.hypot(t.pos.x - b.x, t.pos.z - b.z) < Math.max(b.w, b.d) / 2 + 6.5 * t.mesh.scale) {
          t.smashAt = now; t.smashAnimAt = now;
          const r = damageBuildings(V3(b.x, 0, b.z), .1, t.holeFoe ? 1 : partBroken(t, 'arm') >= 2 ? 1 : 2, t.holeFoe ? '구멍 침입자' : '거인 주먹', null, { power: t.holeFoe ? .8 : 1.5 });   // .109 양팔 파괴 시 주먹 약화
          if (r.changed) { S.village = Math.max(0, S.village - (t.holeFoe ? 6 : 16)); S.shake = Math.max(S.shake, .65);
            toast(t.holeFoe ? '🕳️ 구멍 침입자가 건물을 부수고 있어요!' : r.collapsed ? '🏚️ 거인이 건물을 무너뜨렸어요! 막아야 해요!' : '🏚️ 거인이 건물을 부수고 있어요! 막아야 해요!', 1900); updateHud();
            if (S.village <= 0) endGame(false); }
          break;
        }
      }
    }
    // 걸음은 실제 속도에 맞춰요: 빨리 달릴수록 보폭·팔 흔들림·몸통 기울기가 커지고, 멈추면 서서히 가라앉아요.
    const spd = t.moveSpeed || 0;
    const stride = clamp(spd / 13, 0, 1.25);
    t.gait += dt * (1.6 + spd * .62) * (t.state === 'jump' ? .35 : 1);
    { const ph = Math.floor(t.gait / Math.PI); if (ph !== t._stepPh) { t._stepPh = ph;   // .111 거인 발소리: 가까울수록·클수록 크게(작게 깔림)
        const d = t.pos.distanceTo(S.pos); if (!t.dragon && spd > .5 && d < 160) try { Sfx.step && Sfx.step(clamp((1 - d / 160) * t.mesh.scale * .35, .1, 1)); } catch (e) {} } }
    t.phase = t.gait;
    // squash 스프링: 웅크림·착지·점프에서 눌렸다 튀는 탄성
    const squashTarget = t.state === 'crouch' ? -.55 : t.state === 'jump' ? .38 : 0;
    t.squashV += ((squashTarget - t.squash) * 42 - t.squashV * 7.5) * dt;
    t.squash = clamp(t.squash + t.squashV * dt, -.8, .8);
    const accelLean = clamp((spd - (t.prevSpeed || 0)) / Math.max(dt, .001) * .006, -.16, .22); t.prevSpeed = spd;
    t.mesh.root.position.copy(t.pos);
    const riseK = Math.min(1, (now - (t.bornAt || 0)) / 2200), riseE = 1 - Math.pow(1 - riseK, 3);
    const bob = t.mode === 'climb' || t.state === 'jump' ? 0 : Math.abs(Math.sin(t.gait)) * (.28 + stride * .75) * t.mesh.scale;
    t.mesh.root.position.y = t.pos.y + t.jumpY + bob - (1 - riseE) * t.mesh.height * .38;
    t.mesh.root.scale.set(1 - t.squash * .10, 1 + t.squash * .14, 1 - t.squash * .10);
    t.mesh.root.rotation.y = t.yaw;
    t.mesh.root.rotation.x = t.mode === 'climb' ? .38 : t.state === 'crouch' ? .34 : t.state === 'jump' ? clamp(-t.vy * .018, -.28, .34) : clamp(stride * .17 + accelLean, -.08, .42);
    t.mesh.root.rotation.z = Math.sin(t.gait + (t.seed||0)) * .055 * (0.4 + stride) + clamp(-t.yawVel * .12, -.22, .22) + Math.sin(now*.0009+(t.seed||0)*3)*.018; // v69 체중 이동·개체별 비대칭
    t.mesh.torso.rotation.y = Math.sin(t.gait + (t.seed||0)) * .14 * (0.3+stride); // 골반과 반대 몸통 비틀림
    // 다리: 허벅지→무릎 체인. 무릎은 다리가 앞으로 나갈 때만 굽어 자연스러운 보행이 돼요.
    t.mesh.limbs.legs.forEach((leg, li) => {
      const ph = t.gait + li * Math.PI;
      leg.rotation.x = t.state === 'jump' ? (li ? -.75 : .55) : t.state === 'crouch' ? -.55 : Math.sin(ph + (li?0.12:-0.05)) * (.28 + stride * .62) * (li?0.94:1.06); leg.rotation.z = (li?1:-1)*(.03+stride*.04);
      const knee = t.mesh.limbs.knees[li];
      if (knee) knee.rotation.x = t.state === 'jump' ? .85 : t.state === 'crouch' ? .95 : Math.max(0, -Math.cos(ph)) * (.25 + stride * .85);
    });
    // 팔: 다리와 반대 위상 + 팔꿈치 지연(follow-through)
    t.mesh.limbs.arms.forEach((arm, ai) => {
      const side = ai % 2 ? 1 : -1;
      arm.rotation.x += ((-Math.sin(t.gait + (ai % 2) * Math.PI + (ai?0.35:-0.15)) * (.22 + stride * .58) * (ai?0.9:1.1) + (t.aggro ? -.55 : 0)) - arm.rotation.x) * Math.min(1, dt*7); // 팔 지연
      arm.rotation.z = side * (.16 + Math.sin(t.gait * .5 + ai) * .07 + stride * .08);
      const elbow = t.mesh.limbs.elbows[ai];
      if (elbow) elbow.rotation.x = -.28 - Math.max(0, Math.sin(t.gait + (ai % 2) * Math.PI - .7)) * (.35 + stride * .55);
    });
    // .109 부위 파괴 자세: 부러진 팔은 축 늘어지고, 부러진 다리는 끌려요 + 김
    if (t.parts) {
      t.mesh.limbs.arms.forEach((arm, ai) => {
        if (t.parts[ai === 0 ? 'armL' : 'armR']?.broken) {
          arm.rotation.x = .95 + Math.sin(now * .004 + ai * 2) * .14; arm.rotation.z = (ai ? 1 : -1) * .42;
          const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = -.12;
        }
      });
      t.mesh.limbs.legs.forEach((leg, li) => {
        if (t.parts[li === 0 ? 'legL' : 'legR']?.broken) {
          leg.rotation.x = -.48 + Math.sin(t.gait * .5) * .08;
          const k = t.mesh.limbs.knees[li]; if (k) k.rotation.x = 1.05;
        }
      });
      if (Math.random() < dt * 1.6 && (partBroken(t, 'arm') + partBroken(t, 'leg')) > 0)
        burst(t.pos.clone().add(V3(rand(-3, 3), t.mesh.height * rand(.25, .8), rand(-3, 3))), 0xffffff, 4, 2.5, 1.1, 2.2);   // 부위 김
    }
    // 머리: 몸보다 늦게 따라오는 시선(플레이어를 노려보되 기계처럼 고정되지 않아요)
    const wantHeadYaw = clamp(angleDelta(Math.atan2(S.pos.x - t.pos.x, S.pos.z - t.pos.z), t.yaw), -.65, .65);
    const wantHeadPitch = clamp(Math.atan2((S.pos.y + 1) - (t.pos.y + t.jumpY + t.mesh.height * .9), Math.max(8, playerDist)), -.35, .45);
    t.headYaw += (wantHeadYaw - t.headYaw) * Math.min(1, dt * 3.2);
    t.headPitch += (wantHeadPitch - t.headPitch) * Math.min(1, dt * 2.6);
    t.mesh.head.rotation.y = t.headYaw;
    t.mesh.head.rotation.x = -t.headPitch + Math.sin(t.gait * 2) * .035 * stride;
    t.mesh.head.rotation.z = Math.sin(t.gait * .55) * .07 + Math.sin(now * .09) * .14 * Math.max(0, 1 - (now - (t.lineHitAt || 0)) / 420);
    t.mesh.napeRing.scale.setScalar(1 + Math.sin(now * .008) * .12);
    if (t.mesh.sun) { const hurt = 1 - clamp(t.hp / t.maxHp, 0, 1); // v95 태양 머리 회전·맥동, 다칠수록 격렬
      t.mesh.sunRays.rotation.z = now * (.00022 + hurt * .00055) * (t.aggro ? 1.7 : 1);
      t.mesh.sun.scale.setScalar(1 + Math.sin(now * .004 + t.seed) * .045 + hurt * .16); }
    if (t.mode === 'climb') {
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.x = -2.9 + (ai % 2 ? 1 : -1) * Math.sin(t.gait * 1.7) * .85; const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = -.7 + Math.max(0, Math.sin(t.gait * 1.7 + ai * Math.PI)) * .8; });
      t.mesh.limbs.legs.forEach((leg, li) => { leg.rotation.x = (li ? 1 : -1) * Math.sin(t.gait * 1.7) * .9; const k = t.mesh.limbs.knees[li]; if (k) k.rotation.x = .8 + Math.max(0, Math.cos(t.gait * 1.7 + li * Math.PI)) * .7; });
    } else if (t.state === 'crouch') {
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.x = .85 + Math.sin(now * .02 + ai) * .08; const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = -.9; });
    } else if (t.state === 'jump') {
      // 공중에서 두 팔을 뻗어 잡으려 해요
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.x = -2.55 + Math.sin(now * .012 + ai * 2) * .22; arm.rotation.z = (ai % 2 ? 1 : -1) * .34; const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = -.35; });
    } else if (t.bossTele) {   // .109 예고: 양팔을 높이 들어 올려요
      const raise = clamp(1 - (t.bossTele.until - now) / 1250, 0, 1);
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.x = -1.2 - raise * 1.7 + Math.sin(now * .02 + ai) * .06;
        const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = -.4 - raise * .5; });
    } else if (now - (t.smashAnimAt || 0) < 520) {
      const k = (now - t.smashAnimAt) / 520;
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.x = ai === 0 ? -2.6 + k * k * 2.7 : .4; const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = ai === 0 ? -.9 + k * .9 : -.3; });
    } else if (t.mode === 'grab' || (t.aggro && playerDist < 24)) {
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.x = -2.2 + (ai % 2 ? -1 : 1) * Math.sin(now * .007 + ai) * .42; const e = t.mesh.limbs.elbows[ai]; if (e) e.rotation.x = -.55 + Math.sin(now * .009 + ai * 2) * .3; });
    }
    // 발 디딜 때 먼지(보폭에 맞춰)
    const stepSin = Math.sin(t.gait);
    if (t.mode !== 'climb' && t.state !== 'jump' && spd > 4 && stepSin > .96 && (t.prevStepSin || 0) <= .96) { // v95 발 디딤 순간 먼지+근처 흔들림
      burst(t.pos.clone().add(V3(rand(-2, 2), .35, rand(-2, 2))), 0xcbb59a, 9, 6.5, .7, 1.8);
      if (playerDist < 55) S.shake = Math.max(S.shake, .22 * t.mesh.scale);
    }
    t.prevStepSin = stepSin;

    if (t.mesh.hpBar.visible) {
      if (now > (t.hpBarUntil || 0)) t.mesh.hpBar.visible = false;
      else t.mesh.hpBar.lookAt(camera.position.clone().sub(t.pos).add(V3(0, t.mesh.height + 3.4 * t.mesh.scale, 0)));
    }
    // 자연스러운 몸짓: 숨쉬기·턱 움직임·몸통 흔들림
    const breathe = Math.sin(now * .0022 + t.phase * 2);
    t.mesh.torso.scale.x = 1 + breathe * .035;
    t.mesh.jaw.position.y = (-1.25 + Math.max(0, Math.sin(now * .0035 + t.phase)) * .22) * t.mesh.scale;
    t.mesh.root.rotation.z += Math.sin(t.gait) * .012;
    if (t.phys) { t.phys.t += dt; const k = Math.sin(clamp(t.phys.t / t.phys.dur, 0, 1) * Math.PI);
      t.mesh.root.rotation.z += Math.sin(t.phys.t * 9) * .09 * k * t.phys.kp;   // 비틀거림
      t.mesh.root.rotation.x += (t.mode === 'climb' ? 0 : -.14 * k * t.phys.kp);
      t.mesh.limbs.arms.forEach((arm, ai) => { arm.rotation.z = (ai % 2 ? -1 : 1) * .8 * k * t.phys.kp; });
      if (Math.random() < dt * (titanCalm() === 'quiet' ? 4 : 10)) burst(t.pos.clone().add(V3(rand(-3, 3), .4, rand(-3, 3))), 0xd8cbb2, 3, 5, .55, 1.6);
      if (t.phys.t >= t.phys.dur) t.phys = null;
    }
    if (dist <= 27 && !t.aggro && now - t.attackAt > 1900) {
      t.attackAt = now;
      S.village = Math.max(0, S.village - Math.round((t.holeFoe ? 8 : t.colossus ? 34 + S.wave * 3 : 18 + S.wave * 3) * (partBroken(t, 'arm') >= 2 ? .45 : partBroken(t, 'arm') === 1 ? .7 : 1)));   // .109 팔 파괴 시 결계 타격 약화
      S.shake = Math.max(S.shake, .7);
      burst(V3(rand(-8, 8), rand(8, 24), rand(-8, 8)), 0xffaa55, 24, 10, .8, 1.5);
      toast('💎 거인이 보석 광장 결계를 때리고 있어요!'); mangaWord('쩌적 !', true);
      vibrate([60, 40, 60]);
      updateHud();
      if (S.village <= 0) endGame(false);
    }
    if (!S.grabbed && t.mode !== 'climb' && playerDist < (t.aggro ? 13.5 : 11) * t.mesh.scale && S.pos.y < t.pos.y + t.mesh.height * .9 && now - t.attackAt > 1500 && now - S.hurtAt > 900 && now < S.barrierUntil) {
      t.attackAt = now; S.hurtAt = now; playerBlockPush(34, t.pos);   // 🛡️ 결계로 막으면 데미지 없이 계속 밀려나요
      toast('🛡️ 결계로 막았어요 — 밀려나지만 피해는 없어요'); vibrate([30, 20, 50]);
    }
    if (!S.grabbed && t.mode !== 'climb' && playerDist < (t.aggro ? 13.5 : 11) * t.mesh.scale && S.pos.y < t.pos.y + t.mesh.height * .9 && now - t.attackAt > 1500 && now - S.hurtAt > 900 && now >= S.barrierUntil) {
      t.attackAt = now; S.hurtAt = now;
      S.hp = Math.max(0, S.hp - (partBroken(t, 'arm') >= 2 ? 7 : partBroken(t, 'arm') === 1 ? 11 : 16));   // .109 팔 파괴 약화
      const away = S.pos.clone().sub(t.pos).setY(0).normalize();
      S.vel.addScaledVector(away, 22); S.vel.y += 10;
      S.phys = { tier: 2, t: 0, dur: 1.5, dx: away.x, dz: away.z, down: 0 };   // 세게 맞으면 날아가 눕고 굴러 일어나요
      burst(S.pos.clone().add(V3(0, 1.5, 0)), 0xff5555, 18, 8, .6, 1.2);
      toast('거인 팔에 맞았어요!');
      vibrate([50, 30, 80]); updateHud();
      if (S.hp <= 0) endGame(false);
    }
  }
  if (S.playing && !S.over && !S.transition && S.spawnLeft === 0 && S.waveSpawned > 0 && titans.every((t) => t.dead)) {
    const waves = stageWaves(S.stage);
    if (S.waveInStage < waves.length) {
      if (!S.intermissionUntil) { // 🔧 정비 시간 시작: 결계 수리 + 체력 회복
        S.intermissionUntil = now + 12000;
        S.village = Math.min(S.villageMax, S.village + 90); S.hp = Math.min(100, S.hp + 22); S.ki = Math.min(100, S.ki + 30);
        showStory(`🌊 ${S.waveInStage}파도 방어 성공!`, `정비 시간 12초 — 보석 광장 결계 +90 수리, 체력 +22 회복. 다음 파도 ${waves[S.waveInStage]}마리가 온다.`, 4200);
        toast('🔧 정비 시간! 결계 수리·체력 회복 — 다음 파도를 준비하세요', 3600); cheer(); updateHud();
        if (S.waveInStage === 1 && STORY[S.stage] && STORY[S.stage].mid) playScene(STORY[S.stage].mid);
      } else if (now >= S.intermissionUntil) {
        S.intermissionUntil = 0; S.waveInStage++; S.waveSpawned = 0;
        S.spawnLeft = Math.min(waves[S.waveInStage - 1], S.totalTitans - S.spawnedTotal);
        S.spawnAt = now + 900;
        toast(`🌊 ${S.waveInStage}파도! ${S.stage === 4 && S.waveInStage > 1 ? '아스트라곤' : '거인'} ${S.spawnLeft}마리 — 보석 광장을 지켜라!`, 3000);
        mangaWord('두둥 !', true); updateHud();
      }
    } else if (S.kills >= S.totalTitans) { saveProgress({ unlocked: 4, stage: 4, cleared: true }); endGame(true); return; }
    else beginAdvance(); // 성문 열림 → 벽 넘어 다음 마을로 진격
  }
}

/* ---------- 플레이어 물리/카메라 ---------- */
function buildingLocal(b, pos) {
  const dx = pos.x - b.x, dz = pos.z - b.z, c = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0);
  return { x: dx * c - dz * sn, z: dx * sn + dz * c };
}
function roofHeightAt(b, pos) {
  const l = buildingLocal(b, pos);
  if (b.destroyed) return Math.abs(l.x) <= b.w / 2 + .4 && Math.abs(l.z) <= b.d / 2 + .4 ? 1.35 : 0;
  if (b.tower) {
    const q = Math.max(Math.abs(l.x), Math.abs(l.z)) / 9.19;
    return q <= 1 ? b.top - (b.top - b.roofBase) * q : 0;
  }
  const damaged = b.damageStage > 0;
  const hK = b.damageStage >= 2 ? .78 : b.damageStage === 1 ? .985 : 1;   // .109 단계별 지붕 높이
  const R = roofShape(b), drop = b.damageStage >= 2 ? 1.6 : damaged ? .3 : 0;
  const base = damaged ? b.h * hK - .1 - drop : b.roofBase;
  const apex = damaged ? base + R.rh * (b.damageStage >= 2 ? .82 : 1) : b.top;
  const along = R.ridgeX ? Math.abs(l.x) : Math.abs(l.z), across = R.ridgeX ? Math.abs(l.z) : Math.abs(l.x);
  const q = across / (R.span / 2);   // .111 맞배지붕: 용마루에서 처마까지 직선 경사
  if (q <= 1 && along <= R.len / 2) return apex - (apex - base) * q; // 지붕 경사면을 그대로 밟아 캐릭터가 지붕 속에 숨지 않아요
  if (Math.abs(l.x) <= b.w / 2 && Math.abs(l.z) <= b.d / 2) return damaged ? b.h * hK : b.h;
  return 0;
}
const WALL_IN = WORLD - 12.5, WALL_OUT = WORLD - 5;   // .113 벽(두께 7m, 중심 WORLD-8)의 안쪽·바깥 면 + 몸 여유
function wallGapAt(pos) { if (typeof wallBroken === 'undefined') return false; const a = (Math.atan2(pos.z, pos.x) + Math.PI * 2) % (Math.PI * 2); return !!wallBroken[Math.round(a / (Math.PI * 2) * 72) % 72]; }
function wallTopY() { return 120 * (1 + ((S.stage || 1) - 1) * .05); }
function groundHeight(pos) {
  let y = 0;
  for (const b of buildings) y = Math.max(y, roofHeightAt(b, pos));
  const rr = Math.hypot(pos.x, pos.z), wt = wallTopY();
  if (rr >= WALL_IN && rr <= WALL_OUT && pos.y > wt - 22 && !wallGapAt(pos)) y = Math.max(y, wt); // 🧱 .113 실제 벽 두께(안쪽~바깥 면) 위만 걸을 수 있어요. 무너진 틈 위는 떨어져요
  return y;
}
function resolveBuildingCollision(prevPos) {
  if (S.flyTarget || (S.rail && S.rail.phase === 'ride')) return;
  for (const b of buildings) {
    if (b.destroyed) continue;
    const roofY = roofHeightAt(b, S.pos), prevRoofY = roofHeightAt(b, prevPos);
    if (!roofY || S.pos.y >= roofY - .45 || prevPos.y >= prevRoofY - .45) continue; // 위에서 떨어지는 중이면 지붕 착지
    const l = buildingLocal(b, S.pos), hw = b.w / 2 + .55, hd = b.d / 2 + .55;
    if (Math.abs(l.x) >= hw || Math.abs(l.z) >= hd) continue;
    // 건물 옆면을 뚫고 들어가 지붕 속에 숨지 않게 가장 가까운 벽 밖으로 밀어내요.
    if (hw - Math.abs(l.x) < hd - Math.abs(l.z)) l.x = Math.sign(l.x || 1) * hw;
    else l.z = Math.sign(l.z || 1) * hd;
    const c = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0);
    S.pos.x = b.x + l.x * c + l.z * sn;
    S.pos.z = b.z - l.x * sn + l.z * c;
    const away = S.pos.clone().sub(b.x ? V3(b.x, S.pos.y, b.z) : S.pos).setY(0);
    if (away.lengthSq() > .01) {
      away.normalize();
      const into = S.vel.dot(away);
      if (into < 0) S.vel.addScaledVector(away, -into * 1.08);
    }
  }
}
function updatePlayer(dt) {
  const f = facing();
  const right = V3(-f.z, 0, f.x);
  const ix = S.joy.x + (S.keys.KeyD ? 1 : 0) - (S.keys.KeyA ? 1 : 0);
  const iz = -S.joy.y + (S.keys.KeyW ? 1 : 0) - (S.keys.KeyS ? 1 : 0);
  const move = f.clone().multiplyScalar(iz).addScaledVector(right, ix);
  if (move.lengthSq() > 1) move.normalize();
  const airborne = S.pos.y > groundHeight(S.pos) + .35;
  const gathering = (S.gatherHeld || S.gatherHand) && S.ki < 100;
  if (S.ki < 100) { const _bk = S.ki; S.ki = Math.min(100, S.ki + (gathering ? 55 : 14) * dt); if (_bk < 99.5 && S.ki >= 99.5) armKiCombo(true); } // v61 기 자동 회복 14/초 + 기 모으기 55/초
  if (gathering) {
    const beforeKi = S.ki;
    if (beforeKi < 99.5 && S.ki >= 99.5) armKiCombo(true);
    if (Math.random() < .5) burst(S.pos.clone().add(V3(rand(-1, 1), rand(.2, 2.4), rand(-1, 1))), 0xffd34d, 2, 2, .45, 1.1);
  }
  if (S.rail) { // 🪢 건물 잇기 와이어 방향 휘기: 입력 방향으로 레일 가운데가 휘고 줄 그림도 따라가요
    if (!S.rail.bend) S.rail.bend = V3();
    S.rail.bend.addScaledVector(move, dt * 34).multiplyScalar(Math.pow(.35, dt));
    if (S.rail.bend.length() > 30) S.rail.bend.setLength(30);
    const rp = railGeo.attributes.position.array;
    for (let i = 0; i < 33; i++) { const q = railPoint(S.rail, i / 32); rp.set([q.x, q.y, q.z], i * 3); }
    railGeo.attributes.position.needsUpdate = true;
    railRings.forEach((r, i) => { const tt = i ? .68 : .32; r.position.copy(railPoint(S.rail, tt)); r.lookAt(railPoint(S.rail, tt + .03)); });
  }
  if (S.rail && S.rail.phase === 'ride') {
    S.rail.t += dt * clamp(34 / Math.max(24, S.rail.length), .16, .62) * (performance.now() < (S.wireReelUntil || 0) ? 2.3 : 1); // v98 와이어 감으면 레일도 빨리
    const pt = railPoint(S.rail, Math.min(1, S.rail.t));
    S.vel.copy(pt.clone().sub(S.pos).multiplyScalar(7));
    S.pos.copy(pt).y -= 2.2;
    [0.32, 0.68].forEach((rt, i) => {
      if (!S.rail.ringHit[i] && S.rail.t >= rt) {
        S.rail.ringHit[i] = true; S.gas = 100;
        burst(pt, 0x9fe8ff, 24, 8, .65, 1.5); toast('💨 증기 링 통과 · 부스트!', 1100); vibrate(30);
      }
    });
    if (Math.random() < .65) burst(S.pos.clone().add(V3(0, 1.4, 0)), 0xffffff, 2, 2.5, .4, 1.4);
    if (S.rail.t >= 1) {
      const b = S.rail.bBuilding; cancelRail(true); S.pos.set(b.x + b.w * .18, 0, b.z + b.d * .12); S.pos.y = groundHeight(S.pos) + .15; S.vel.multiplyScalar(.35);
      toast('🏠 하늘 레일 도착!'); updateHud();
    }
  }
  S.vel.addScaledVector(move, (airborne ? 20 : 42) * (S.wire && !S.flyTarget ? .32 : 1) * dt * (gathering ? .25 : 1) * ((S.runHeld||S.keys.ShiftLeft||S.keys.ShiftRight) && !airborne ? 1.85 : 1)); // v69 달리기 버튼

  if (S.wire) {
    const hip = S.pos.clone().add(V3(0, 1.2, 0));
    const to = S.wire.clone().sub(hip);
    const dist = Math.max(.001, to.length());
    const radial = to.clone().divideScalar(dist);           // 앵커 방향
    if (!S.flyTarget) {
      // 🪢 진자 물리: 와이어는 늘어나면 당기고(탄성), 접선 방향 속도는 그대로 남아 흔들려요.
      // 줄 길이보다 멀어지면 스프링+감쇠, 안쪽이면 느슨해져 처지는 느낌.
      const reeling = performance.now() < (S.wireReelUntil || 0);
      S.wireLen = Math.max(6, (S.wireLen || dist) - dt * (reeling ? 42 : (S.gasHeld || S.handGas) ? 11.5 : 1.6));   // v98 감기=줄 빨리 짧아짐
      const stretch = dist - S.wireLen;
      S.wireTension = clamp(stretch / 9, -1, 1.6);
      const radialVel = S.vel.dot(radial);
      if (stretch > 0) {
        S.vel.addScaledVector(radial, (stretch * 7.2 - radialVel * 1.65) * dt * 3.4);   // 탄성 복원 + 감쇠
        if (radialVel < -2) S.vel.addScaledVector(radial, -radialVel * Math.min(1, dt * 5.5) * .82);  // 바깥으로 튕기는 성분만 흡수 → 진자
      } else {
        S.vel.addScaledVector(radial, stretch * 1.1 * dt);   // 느슨할 때는 약하게만
      }
      // 🕷️ v93 스파이더맨 조향: 방향키/조이스틱이 진자 궤도를 휘게 해요
      //   좌우 = 접선으로 밀며 속도 방향을 앵커 축 둘레로 회전(곡선 궤도), 앞 = 스윙 펌핑+줄 감기, 뒤 = 브레이크+줄 풀기
      S.wireSteer = { x: +ix.toFixed(2), z: +iz.toFixed(2) };
      const tangent = right.clone().addScaledVector(radial, -right.dot(radial));
      if (tangent.lengthSq() > .01) S.vel.addScaledVector(tangent.normalize(), ix * 52 * dt);
      const fwdTangent = f.clone().addScaledVector(radial, -f.dot(radial));
      if (fwdTangent.lengthSq() > .01) S.vel.addScaledVector(fwdTangent.normalize(), iz * (iz > 0 ? 34 : 20) * dt);
      // 🧭 v97 내가 움직이는 방향으로 와이어 궤도 틀기: 입력 방향 접선 쪽으로 속도 방향 자체를 돌려요
      if (move.lengthSq() > .04) { const want = move.clone().addScaledVector(radial, -move.dot(radial));
        if (want.lengthSq() > .01) { want.normalize(); const cur = S.vel.clone().addScaledVector(radial, -S.vel.dot(radial));
          const sp = cur.length(); if (sp > 3) { cur.normalize().lerp(want, Math.min(1, dt * 2.6)).normalize();
            const radialPart = radial.clone().multiplyScalar(S.vel.dot(radial));
            S.vel.copy(radialPart).addScaledVector(cur, sp); } } }
      if (ix) { const q = new THREE.Quaternion().setFromAxisAngle(radial, -ix * dt * .62); S.vel.applyQuaternion(q); }   // 궤도가 옆으로 휘어요
      if (iz > 0) S.wireLen = Math.max(7, S.wireLen - iz * 7.5 * dt);        // 앞으로: 줄 감아 가속
      else if (iz < 0) S.wireLen = Math.min(90, S.wireLen - iz * 11 * dt);   // 뒤로: 줄 풀어 크게 흔들기
      S.wirePhase += dt * (2.2 + Math.abs(S.wireTension) * 5);
    } else if (dist > 4) { const reeling2 = performance.now() < (S.wireReelUntil || 0); S.vel.addScaledVector(radial, (reeling2 ? 95 : 38) * dt); S.wireSteer = { x: +ix.toFixed(2), z: +iz.toFixed(2) }; S.vel.addScaledVector(move, 34 * dt); } // v98 건물로 날 때도 방향키로 궤도 조정
    if (S.flyTarget) {
      const desired = to.clone().normalize().multiplyScalar(clamp(dist * (performance.now() < (S.wireReelUntil || 0) ? 1.5 : 0.85), 16, performance.now() < (S.wireReelUntil || 0) ? 58 : 34)).addScaledVector(move, 16); // v98 감기 대시+방향 조정
      S.vel.lerp(desired, 1 - Math.pow(.0005, dt));   // 선택 건물로 확실히 끌려가요
      S.gas = 100; // 가스 무한
      if (dist < 7 || performance.now() - S.flyTarget.startedAt > 7000) {
        const ft = S.flyTarget; S.flyTarget = null; S.wire = null; wireLine.visible = anchorMark.visible = false;
        S.pos.set(ft.building.x + ft.building.w * .18, 0, ft.building.z + ft.building.d * .12); S.pos.y = groundHeight(S.pos) + .15; S.vel.multiplyScalar(.22);
        selectMark.visible = !!S.rail;
        if (ft.afterRail && S.rail) { S.rail.phase = 'ride'; S.rail.t = 0; toast('🪢 하늘 레일 출발!'); }
        else toast('🏠 건물 도착! 다른 건물을 터치하면 또 날아가요');
        vibrate(35); updateHud();
      }
    } else if (dist < 6.5) { const wt3 = wallTopY(), rr3 = Math.hypot(S.wire.x, S.wire.z);
      if (rr3 > WALL_IN - 2 && S.wire.y > wt3 - 4 && !wallGapAt(S.wire)) { const k3 = clamp(Math.hypot(S.pos.x, S.pos.z), WALL_IN + .5, WALL_OUT - .5) / Math.max(.001, Math.hypot(S.pos.x, S.pos.z)); S.pos.x *= k3; S.pos.z *= k3; S.pos.y = Math.max(S.pos.y, wt3); S.vel.multiplyScalar(.25); } // 성벽 꼭대기 착지
      S.wireReelUntil = 0; toggleWire(); }
  }
  const gasOn = (S.gasHeld || S.handGas); // 가스 안 떨어짐
  if (gasOn) {
    S.gas = 100;
    const boost = f.clone().multiplyScalar(24); boost.y = 17;
    if (S.wire) boost.add(S.wire.clone().sub(S.pos).normalize().multiplyScalar(18));
    S.vel.addScaledVector(boost, dt);
    if (Math.random() < .75) burst(S.pos.clone().add(V3(rand(-.4, .4), .7, rand(-.4, .4))), 0xffffff, 2, 2.5, .42, 1.5);
  }
  if (!S.flyTarget && !(S.rail && S.rail.phase === 'ride')) S.vel.y -= 27 * dt;
  if (!S.flyTarget) S.vel.multiplyScalar(Math.pow(performance.now() < (S.dashUntil || 0) ? .62 : airborne ? .24 : .015, dt)); // 대시 중엔 마찰을 줄여 먼 거리까지
  const maxSpeed = performance.now() < (S.wireReelUntil || 0) ? 62 : performance.now() < (S.dashUntil || 0) ? 54 : S.flyTarget ? 38 : S.wire || gasOn ? 44 : 46; // v105 대시·와이어 스윙 상한을 올려 속도 단계가 실제로 닿게
  if (S.vel.length() > maxSpeed) S.vel.setLength(maxSpeed);
  const prevPos = S.pos.clone();
  S.pos.addScaledVector(S.vel, dt);
  // 🧱 v97 성벽 통과 오류 수정: 벽은 원형(반경 WORLD-8)인데 이동 제한이 사각형이라 모서리·옆으로 벽을 뚫고 나갔어요.
  // 벽 높이(120m×스테이지 배율) 아래에서는 원 안쪽으로 막고, 벽 위로 날아오르면 넘어갈 수 있어요.
  { const wallH = wallTopY(), rr = Math.hypot(S.pos.x, S.pos.z);
    // 꼭대기에 가까워질수록 벽 위(반경 WORLD-8)까지 나갈 수 있게 허용 반경을 넓혀요
    // .113 벽 몸통 속으로 파고드는 오류 수정: 꼭대기 높이(±3m) 전에는 안쪽 면에서 막고, 꼭대기에서는 바깥 면까지만 걸어요
    const maxR = S.pos.y >= wallH - 3 && !wallGapAt(S.pos) ? WALL_OUT : WALL_IN;
    if (S.pos.y < wallH + 2 && rr > maxR) { const k = maxR / rr; S.pos.x *= k; S.pos.z *= k;
      const out = V3(S.pos.x, 0, S.pos.z).normalize(), ov = S.vel.dot(out); if (ov > 0) S.vel.addScaledVector(out, -ov * 1.05); } }
  S.pos.x = clamp(S.pos.x, -WORLD + 4, WORLD - 4);
  S.pos.z = clamp(S.pos.z, -WORLD + 4, WORLD - 4);
  resolveBuildingCollision(prevPos);
  { const rr2 = Math.hypot(S.pos.x, S.pos.z), wt2 = wallTopY(), maxR2 = S.pos.y >= wt2 - 3 && !wallGapAt(S.pos) ? (S.pos.y < wt2 + 2 ? WALL_OUT : WORLD - 4) : WALL_IN; if (rr2 > maxR2) { const k = maxR2 / rr2; S.pos.x *= k; S.pos.z *= k; } } // v98 성벽 위에서는 걷고, 아래에서는 통과 금지
  const gy = groundHeight(S.pos);
  if (S.pos.y <= gy) {
    S.pos.y = gy;
    if (jumpBufferUntil > performance.now() && !S.wire && !S.flyTarget) { jumpBufferUntil = 0; S.vel.y = 15.5; }   // v79 착지 직전 점프 입력 버퍼
    if (S.vel.y < -18) { S.hp = Math.max(0, S.hp - Math.round((-S.vel.y - 18) * .7)); toast('높은 곳에서 떨어졌어요'); updateHud(); if (S.hp <= 0) endGame(false); }
    S.vel.y = Math.max(0, S.vel.y);
    S.gas = 100;
    S.blade = Math.min(100, S.blade + 5 * dt);
  }
  S.pos.y = Math.min(S.pos.y, 165); // 성벽(120m+) 위까지 올라갈 수 있게

  { const rrW = Math.hypot(S.pos.x, S.pos.z), onWall = rrW >= WALL_IN && rrW <= WALL_OUT && Math.abs(S.pos.y - wallTopY()) < 2.5;
    if (onWall && !S.onWall) { S.camYawT = Math.atan2(S.pos.x, S.pos.z); S.camPitchT = -.28; toast('🧱 성벽 위! 마을이 한눈에 보여요', 2200); vibrate(25); }
    S.onWall = onWall; }
  const speed = Math.hypot(S.vel.x, S.vel.z);
  if (speed > 1.2) S.yaw = Math.atan2(S.vel.x, S.vel.z);
  playerMesh.root.position.copy(S.pos);
  playerMesh.root.rotation.y = S.yaw;
  const tNow = performance.now() * .001;
  const bob = airborne ? Math.sin(tNow * 3.1) * .06 : Math.abs(Math.sin(tNow * 9)) * clamp(speed / 14, 0, 1) * .14;
  playerMesh.body.position.y = bob + (sealPrep ? 0.16 + Math.sin(tNow * 3.2) * 0.02 : 0);
  if (playerMesh.line) { const f = hands && hands.followInfo ? hands.followInfo() : null;
    playerMesh.line.userData.handFollow = f && f.on ? { on: true, x: f.x, y: f.y, prepared: !!sealPrep } : null;
    playerMesh.line.userData.sealLev = sealPrep ? 1 : 0;
    if (playerMesh.line.userData.motion) playerMesh.line.userData.motion.chargeLv = titanChg ? clamp((performance.now() - titanChg.t0) / 1200, 0, 1) : 0; }
  // 유연한 몸: 가속·선회·와이어 장력에 늦게 따라오는 기울기(뱅킹)와 탄성 squash
  const accel = S.vel.clone().sub(S.prevVel || S.vel).divideScalar(Math.max(dt, .001)); S.prevVel = S.vel.clone();
  const latAccel = accel.dot(right), fwdAccel = accel.dot(f);
  const leanTarget = clamp(-ix * .24 - latAccel * .011 + (S.wire ? clamp(-S.vel.dot(right) * .016, -.5, .5) : 0), -.72, .72);
  S.lean = (S.lean || 0) + (leanTarget - (S.lean || 0)) * Math.min(1, dt * 5.2);
  const squashTarget = airborne ? clamp(S.vel.y * .010, -.16, .22) : clamp(-fwdAccel * .004, -.1, .12);
  S.squashV = (S.squashV || 0) + ((squashTarget - (S.squash || 0)) * 55 - (S.squashV || 0) * 8.5) * dt;
  S.squash = clamp((S.squash || 0) + S.squashV * dt, -.28, .34);
  playerMesh.body.scale.set(1 - S.squash * .45, 1 + S.squash, 1 - S.squash * .45);
  playerMesh.body.rotation.x = clamp(speed * .012, 0, .55) * (airborne ? 1 : .35) + Math.sin(tNow * 2.3) * .02 + clamp(fwdAccel * .006, -.22, .3) + (S.wire ? clamp(S.wireTension || 0, 0, 1) * .18 : 0);
  playerMesh.body.rotation.z = S.lean + Math.sin(tNow * 1.7) * .025;
  { // ⚔️ v98 베기 애니메이션: 팔을 뒤로 젖혔다 몸통을 비틀며 앞으로 크게 휘둘러요(좌우 번갈아)
    const age = performance.now() - (S.slashAnimAt || 0), DUR = 460;
    if (age < DUR) {
      const k = age / DUR, side = S.slashSide || 1;
      const wind = k < .28 ? (k / .28) : 1;                       // 예비동작
      const swingK = k < .28 ? 0 : Math.min(1, (k - .28) / .34);  // 휘두르기
      const ease = 1 - Math.pow(1 - swingK, 3);
      const recover = k > .72 ? (k - .72) / .28 : 0;
      playerMesh.blades.forEach((arm, i) => {
        const lead = (i === 0) === (side > 0);                    // 앞장서는 팔
        const back = lead ? 2.5 : 1.5, fwd = lead ? -2.7 : -1.8;
        arm.rotation.x = (back * wind + (fwd - back * wind) * ease) * (1 - recover * .85);
        arm.rotation.z = (i ? 1 : -1) * (.45 + (lead ? .75 : .3) * Math.sin(Math.min(1, k * 1.15) * Math.PI)) * (1 - recover * .6);
      });
      playerMesh.body.rotation.y = side * (wind * .55 - ease * 1.15) * (1 - recover);
      playerMesh.body.rotation.x += ease * .22 * (1 - recover);
      playerMesh.cape.rotation.z += side * Math.sin(k * Math.PI) * .5;
    } else {
      playerMesh.body.rotation.y *= Math.max(0, 1 - dt * 10);
      playerMesh.blades.forEach((arm, i) => {
        const swing = airborne ? Math.sin(tNow * 2.6 + i * Math.PI) * .38 - .5
          : Math.sin(tNow * 9 + i * Math.PI) * clamp(speed / 12, 0, 1) * .65;
        arm.rotation.x += (swing - arm.rotation.x) * Math.min(1, dt * 10);
        arm.rotation.z += ((i ? 1 : -1) * .45 - arm.rotation.z) * Math.min(1, dt * 8);
      });
    }
  }
  const run = performance.now() * .012;
  // 다리·망토는 몸보다 한 박자 늦게 흔들려요(follow-through)
  const legLag = Math.min(1, dt * 7.5);
  playerMesh.legs[0].rotation.x += ((airborne ? .55 + Math.sin(tNow * 2.4) * .22 : Math.sin(run) * clamp(speed / 12, 0, 1)) - playerMesh.legs[0].rotation.x) * legLag;
  playerMesh.legs[1].rotation.x += ((airborne ? -.35 + Math.cos(tNow * 2.1) * .22 : -Math.sin(run) * clamp(speed / 12, 0, 1)) - playerMesh.legs[1].rotation.x) * legLag;
  playerMesh.cape.rotation.x += ((.28 + clamp(speed * .018, 0, .85) + Math.sin(tNow * 7.3) * .09 + clamp(-S.vel.y * .02, -.25, .45)) - playerMesh.cape.rotation.x) * Math.min(1, dt * 4.6);
  playerMesh.cape.rotation.z += ((Math.sin(tNow * 5.1) * .12 - S.lean * .55) - playerMesh.cape.rotation.z) * Math.min(1, dt * 4.2);
  { // 🥊 피격·막기·반동 진행과 카툰 자세
    if (S.block) { const bl = S.block; bl.t += dt; const fade = Math.max(0, 1 - bl.t / bl.dur);
      S.pos.x += bl.vx * fade * dt; S.pos.z += bl.vz * fade * dt;
      if (Math.random() < dt * (titanCalm() === 'quiet' ? 7 : 18)) burst(S.pos.clone().add(V3(-bl.dx * .8, .25, -bl.dz * .8)), 0xd8cbb2, 2, 4, .45, 1.2);
      if (bl.t >= bl.dur) S.block = null; }
    if (S.recoilT > 0) S.recoilT = Math.max(0, S.recoilT - dt);
    const ph = S.phys;
    if (ph) { ph.t += dt;
      const gh = groundHeight(S.pos);
      if (ph.tier >= 1 && !ph.down && S.pos.y <= gh + .4 && Math.random() < dt * (titanCalm() === 'quiet' ? 6 : 16)) burst(S.pos.clone().add(V3(-ph.dx * .8, .25, -ph.dz * .8)), 0xe0d2b4, 2, 4, .45, 1.2);
      if (ph.tier === 2 && !ph.down && ph.t > .45 && S.pos.y <= gh + .5) { ph.down = .0001; ph.t = 0; if (titanCalm() !== 'quiet') burst(S.pos.clone().add(V3(0, .3, 0)), 0xe8dcc4, 12, 7, .6, 1.5); mangaWord('쿠당 !', false); }
      const rel = Math.atan2(ph.dx, ph.dz) - S.yaw, back = -Math.cos(rel), sideK = Math.sin(rel);
      if (ph.down) { ph.down += dt; const k = clamp(ph.down / .95, 0, 1), lie = Math.sin(Math.min(1, k * 1.25) * Math.PI * .5) * (k > .62 ? Math.max(0, 1 - (k - .62) / .38) : 1);
        playerMesh.body.rotation.x += back * 1.32 * lie; playerMesh.body.rotation.z += sideK * 1.1 * lie + Math.sin(k * Math.PI * 2) * .35 * lie;
        playerMesh.cape.rotation.x += 1.1 * lie;
        if (ph.down >= .95) S.phys = null; }
      else { const k = Math.sin(clamp(ph.t / Math.max(.01, ph.dur), 0, 1) * Math.PI);
        const lean = (ph.tier === 0 ? .22 : ph.block ? .5 : ph.recoil ? .42 : .55) * k;
        playerMesh.body.rotation.x += back * lean; playerMesh.body.rotation.z += sideK * lean * .8;
        playerMesh.cape.rotation.x += (ph.recoil ? 1.15 : .55) * k;   // 파동에 망토가 날려요
        playerMesh.blades.forEach((arm, i) => { arm.rotation.z += (i ? -1 : 1) * .7 * k; });
        if (ph.t >= ph.dur && !S.block) S.phys = null; }
    }
  }
  const spdK = speedFeel(dt, speed);   // v105 속도 단계 연출
  if (speed > 22) speedLinesFx(clamp(speed / 58, 0.35, 1), 380); // 빠르게 날면 속도선 (공통 모듈)
  if (speed > 38) speedLines(true);

  if (S.wire) {
    // 🪢 v93 베를레 로프 렌더: 시뮬레이션 마디를 그대로 이어 그려요(두 줄은 살짝 어긋나게)
    const a = wireGeo.attributes.position.array;
    const sideVec = V3(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
    const hipC = S.pos.clone().add(V3(0, 1.05, 0));
    const steerV = right.clone().multiplyScalar((S.wireSteer ? S.wireSteer.x : 0) * 260)
      .addScaledVector(f, (S.wireSteer ? S.wireSteer.z : 0) * 170);
    steerV.y = clamp(S.vel.y, -30, 30) * 1.6;
    const rest = Math.max(hipC.distanceTo(S.wire), (S.wireLen || hipC.distanceTo(S.wire)) * 1.04);
    ropeStep(dt, hipC, S.wire, steerV, rest);
    let ptr = 0;
    for (let w = 0; w < 2; w++) {
      const off = sideVec.clone().multiplyScalar(w ? .42 : -.42);
      for (let i = 0; i < WIRE_SEG; i++) {
        const p0 = rope.pts[i], p1 = rope.pts[i + 1];
        const fade0 = Math.sin(i / WIRE_SEG * Math.PI), fade1 = Math.sin((i + 1) / WIRE_SEG * Math.PI);
        a.set([p0.x + off.x * (1 - fade0 * .7), p0.y, p0.z + off.z * (1 - fade0 * .7),
               p1.x + off.x * (1 - fade1 * .7), p1.y, p1.z + off.z * (1 - fade1 * .7)], ptr); ptr += 6;
      }
    }
    wireGeo.attributes.position.needsUpdate = true;
    anchorMark.scale.setScalar(1 + Math.sin(performance.now() * .012) * .25 + Math.max(0, S.wireTension || 0) * .3);
  }

  if (performance.now() < S.barrierUntil && Math.random() < .7) burst(S.pos.clone().add(V3(rand(-1.6, 1.6), rand(.4, 3), rand(-1.6, 1.6))), 0x57b6ff, 2, 2, .45, 1.3);
  selectMark.rotation.z += dt * 1.6;
  { const k = 1 - Math.exp(-dt * 20); // .108 시선 스무딩(가볍게, 끊기지 않게)
    let dyaw = (S.camYawT - S.camYaw) % (Math.PI * 2); if (dyaw > Math.PI) dyaw -= Math.PI * 2; if (dyaw < -Math.PI) dyaw += Math.PI * 2;
    S.camYaw += dyaw * k; S.camPitch += (S.camPitchT - S.camPitch) * k; }
  const camDist0 = (14.5 + clamp(spdSmooth * .14, 0, 8)) * S.camZoom; // v105 빠를수록 카메라가 뒤로 빠져 속도감이 커져요
  playerMesh.root.visible = !S.fp;
  if (S.fp) {
    const eye = S.pos.clone().add(V3(0, 1.72, 0));
    camera.position.copy(eye);
    if (S.shake > 0) { camera.position.x += rand(-S.shake, S.shake) * .16; camera.position.y += rand(-S.shake, S.shake) * .1; S.shake = Math.max(0, S.shake - dt * 4); }
    const cp = Math.cos(S.camPitch);
    camera.lookAt(eye.clone().add(V3(-Math.sin(S.camYaw) * cp * 12, Math.sin(S.camPitch) * 12, -Math.cos(S.camYaw) * cp * 12)));
    S.cameraKick = Math.max(0, S.cameraKick - dt * 2.1);
    camera.fov = 62 + spdK * 20 + S.cameraKick * 9; camera.updateProjectionMatrix(); // v105
    return;
  }
  // 시선 방향은 모험·마법대결과 동일: 위로 끌면(camPitch↑) 카메라가 낮아지고 보는 곳이 올라가 하늘을 봐요.
  // 예전엔 camPitch↑일 때 카메라가 올라가 시선이 아래로 가는 반대 방향이었어요.
  const camEl = clamp(.49 - (S.camPitch - .18) * .88, -.72, 1.38);
  const camDir = V3(Math.sin(S.camYaw) * Math.cos(camEl), Math.sin(camEl), Math.cos(S.camYaw) * Math.cos(camEl));
  const head = S.pos.clone().add(V3(0, 2.6, 0));
  // .108 건물 카메라: 들어 올려 튀지 않고, 건물에 닿기 전 거리까지 부드럽게 당겨요(샘플 7개·할당 최소)
  let pullT = 1;
  for (let i = 2; i <= 7; i++) { const t = i / 7;
    const sx = head.x + camDir.x * camDist0 * t, sy = head.y + camDir.y * camDist0 * t, sz = head.z + camDir.z * camDist0 * t;
    const sr = Math.hypot(sx, sz);
    if (sy < groundHeight({ x: sx, y: sy, z: sz }) + 1.5 || (sr > WALL_IN - 1 && sy < wallTopY() + 1.5 && !wallGapAt({ x: sx, z: sz }))) { pullT = Math.max(.12, (i - 1) / 7); break; } }   // .113 성벽 몸통에 카메라가 묻히지 않게
  S.camPull += (pullT - S.camPull) * (1 - Math.exp(-dt * (pullT < S.camPull ? 26 : 7))); // 막히면 빨리 당기고, 풀리면 천천히 복귀
  const camDist = camDist0 * S.camPull;
  const camPos = head.clone().addScaledVector(camDir, camDist);
  camPos.y = Math.max(camPos.y, groundHeight(camPos) + 1.5);
  { const cr = Math.hypot(camPos.x, camPos.z), wt = wallTopY();   // .113 마지막 안전장치: 벽 높이 아래에서 벽 안쪽 면을 넘지 않게
    if (cr > WALL_IN - 1 && camPos.y < wt + 1.5 && !wallGapAt(camPos)) { const k = (WALL_IN - 1) / cr; camPos.x *= k; camPos.z *= k; } }
  if (camera.position.distanceTo(camPos) > 42) camera.position.copy(camPos);
  else camera.position.lerp(camPos, 1 - Math.exp(-dt * 14)); // 가볍고 부드럽게
  if (S.shake > 0) {
    camera.position.x += rand(-S.shake, S.shake) * .35; camera.position.y += rand(-S.shake, S.shake) * .2;
    S.shake = Math.max(0, S.shake - dt * 4); // v67
  }
  camera.lookAt(S.pos.clone().add(V3(0, 2.6 + (S.camPitch - .18) * 15, 0)).addScaledVector(f, 5.5));
  if (spdK > .25) camera.rotateZ(clamp(-(S.lean || 0), -1, 1) * .05 * spdK); // v105 고속 선회 때 화면이 살짝 기울어요
  S.cameraKick = Math.max(0, S.cameraKick - dt * 2.1);
  camera.fov = 60 + spdK * 24 + S.cameraKick * 11; // v105 속도 단계 FOV(예전엔 주석에 먹혀 적용이 안 됐어요)
  camera.updateProjectionMatrix();
}

function updateHud() {
  $('villageFill').style.width = (S.village / S.villageMax * 100) + '%';
  $('villageText').textContent = `${Math.ceil(S.village)} / ${S.villageMax}`;
  { const wv = stageWaves(S.stage), rest = S.intermissionUntil ? Math.max(0, Math.ceil((S.intermissionUntil - performance.now()) / 1000)) : 0;
    $('waveText').textContent = rest ? `🔧 정비 ${rest}초 · 다음 ${S.waveInStage + 1}파도` : `${S.stage}스테이지/4 · ${S.waveInStage}파도/${wv.length} · ${STAGES[S.stage - 1].name}`; }
  const alive = titans.filter((t) => !t.dead).length;
  { const boss = titans.find((t) => !t.dead && t.colossus), foes = titans.filter((t) => !t.dead && t.holeFoe).length;
    $('titanText').textContent = `남은 적 ${S.totalTitans - S.kills}/${S.totalTitans} · 처치 ${S.kills}` + (boss ? ` · 👑 보스 ${boss.hitCount}/${boss.hitsToKill}타` : '') + (foes ? ` · 🕳️ 침입자 ${foes}` : ''); }
  $('hpText').textContent = Math.ceil(S.hp);
  $('bladeFill').style.width = S.blade + '%';
  const cells = Math.floor(S.ki / 25);
  $('kiCells').textContent = '▰'.repeat(cells) + '▱'.repeat(4 - cells);
  $('kiText').textContent = `${Math.floor(S.ki)}/100${S.kiCombo > 0 ? ` · 연속 ${S.kiCombo}회` : ''}`;
  const db = $('domainBtn');
  if (db) { const sm = db.querySelector('small'); if (sm) sm.textContent = S.ki >= 100 ? '영역전개!' : '영역전개';
    db.classList.toggle('ready', S.ki >= 100); }
  const now = performance.now();
  updateMarkers(now);
  for (const sk of TEN_SKILLS) {
    const b = skillButtons.get(sk.key); if (!b) continue;
    b.classList.toggle('cd', (S.skillCd[sk.key] || 0) > now);
    b.classList.toggle('noKi', S.kiCombo <= 0 && S.ki < (SKILL_KI[sk.key] || 0));
  }
}


function updateMarkers(now) {
  const warn = $('spawnWarn'), mark = $('napeMark'); if (!warn || !mark) return;
  const t = (S.playing && !S.over && !S.transition) ? nearestTitan(999) : null;
  if (!t) { warn.classList.remove('on'); mark.classList.remove('on'); return; }
  // 거인 방향 화살표: 화면 기준 상대 방향
  const dx = t.pos.x - S.pos.x, dz = t.pos.z - S.pos.z;
  const bearing = Math.atan2(dx, dz), rel = bearing - (S.camYaw + Math.PI);
  const dist = Math.round(Math.hypot(dx, dz));
  warn.innerHTML = `<span style="display:inline-block;transform:rotate(${(-rel * 180 / Math.PI).toFixed(0)}deg)">⬆</span> 거인 ${dist}m`;
  warn.classList.toggle('on', dist > 55 || now < (S.spawnWarnUntil || 0));
  // 목덜미 약점 화면 마커
  const nape = new THREE.Vector3(); t.mesh.nape.getWorldPosition(nape);
  const v = nape.clone().project(camera);
  const onScreen = v.z < 1 && Math.abs(v.x) < .96 && Math.abs(v.y) < .92;
  mark.classList.toggle('on', onScreen && dist < 170);
  if (onScreen) { mark.style.left = ((v.x * .5 + .5) * innerWidth) + 'px'; mark.style.top = ((-v.y * .5 + .5) * innerHeight) + 'px';
    mark.textContent = dist < 26 ? '🎯 목덜미!' : '🎯'; }
}

/* ---------- 음성: 와이어/가스/베기/대시 ---------- */
let voiceOn = false, recognition = null, lastVoiceAt = 0, lastVoiceKey = '';
const TITAN_EXTRA = [
  ['gather', /기모으기|기모아|기모|충전/, '기모으기'], ['link', /건물잇기|잇기모드|잇기/, '건물 잇기'],
  ['flymode', /건물로날기|날기모드/, '건물로 날기'], ['wire', /와이어|갈고리|고정|와이야/, '와이어'],
  ['slash', /목덜미|참격/, '베기'], ['gas', /가스|분사|상승/, '가스'],
];
function voiceCommand(cands, isFinal = true) { // 후보 전부 점수화(공유 파서) — 반환: 실행 여부
  const list = (Array.isArray(cands) ? cands : [cands]).map((c) => typeof c === 'string' ? { text: c, confidence: 0 } : c).filter((c) => c && c.text);
  if (!list.length) return false;
  const allowed = ['barrier','fire','frost','meteor','blackhole','voidgrip','kon','sinkhole','bigslash','aptdrop','tidal','runebeam','firewave','terra','domain','dash','slow'];
  const r = parseVoiceCandidates(list, allowed);
  // 거인 전용 명령도 같은 점수판에 올려 비교해요
  let extra = null;
  list.forEach((c, rank) => { const t = String(c.text).replace(/\s/g, '');
    for (const [k, re, label] of TITAN_EXTRA) if (re.test(t)) {
      const score = 88 + Math.max(0, 4 - rank) * 1.5;
      if (!extra || score > extra.score) extra = { key: k, score, label, text: c.text };
    } });
  const useExtra = extra && (!r.key || extra.score > r.score + 4);
  const hit = useExtra ? extra : r;
  const shown = hit.text || list[0].text;
  $('voiceText').textContent = `🎙️ “${shown}”${hit.key ? ' → ' + (hit.label || VOICE_LABEL[hit.key] || hit.key) + (r.ambiguous && !useExtra ? ' ? 애매해요' : r.confirm && !useExtra ? ' ✓확인' : '') : ''}`;
  if (!hit.key || (r.ambiguous && !useExtra)) return false;
  if (!isFinal && hit.score < 68) return false;   // v61 부분 인식 더 빨리 실행
  if (isFinal && hit.score < 50) return false;
  const now = performance.now();
  if (hit.key === lastVoiceKey && now - lastVoiceAt < 450) return true; // 부분→최종 중복 방지
  lastVoiceKey = hit.key; lastVoiceAt = now;
  const NUM = { shadow:18, barrier:0, fire:1, frost:2, meteor:3, blackhole:4, voidgrip:5, kon:6, sinkhole:7, bigslash:8, aptdrop:9, tidal:10, runebeam:11, firewave:12, terra:13, shadow:18 };
  if (hands && hands.confirmSealVoice && sealPrep && sealPrep.key === hit.key && hands.confirmSealVoice(hit.key)) return true;
  if (hit.key === 'slow') toggleSlow(true);
  else if (hit.key === 'domain') castDomain();
  else if (hit.key === 'dash') dash();
  else if (hit.key === 'gather') { S.gatherHeld = true; setTimeout(() => { S.gatherHeld = false; }, 1600); }
  else if (hit.key === 'link') setTapMode('link');
  else if (hit.key === 'flymode') setTapMode('fly');
  else if (hit.key === 'wire') toggleWire();
  else if (hit.key === 'slash') slash();
  else if (hit.key === 'gas') { S.gasHeld = true; setTimeout(() => { S.gasHeld = false; }, 950); }
  else if (hit.key in NUM) castSkill(NUM[hit.key]);
  else return false;
  return true;
}
async function toggleVoice() {
  const btn = $('voiceBtn');
  if (voiceOn) {
    voiceOn = false; btn.classList.remove('on'); try { Sfx.setMicDuck(false); } catch (e) {}
    try { recognition && recognition.abort(); } catch (e) { try { recognition && recognition.stop(); } catch (e2) {} }
    try { (window.FarmNativeVoice || parent.FarmNativeVoice)?.stop(); } catch (e) {}
    $('voiceText').textContent = ''; return;
  }
  const native = window.FarmNativeVoice || (() => { try { return parent.FarmNativeVoice; } catch (e) { return null; } })();
  if (native) {
    window.__farmVoiceResult = (text, isFinal) => { if (voiceOn) voiceCommand(text, isFinal !== false); };
    try { parent.__farmVoiceResult = window.__farmVoiceResult; } catch (e) {}
    try {
      if (native.start() === false) throw new Error('unsupported');
      voiceOn = true; btn.classList.add('on'); try { Sfx.setMicDuck(true); } catch (e) {} toast('음성 켜짐 · “슬로우 / 결계·1번~13번 / 영역전개 / 와이어 / 베기”'); return;
    } catch (e) { /* 웹 인식으로 이어서 시도 */ }
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('이 기기에서는 음성 인식을 쓸 수 없어요 · 버튼/손으로 조작해 주세요', 2800); return; }
  // v65 음악 끊김 방지: getUserMedia로 마이크를 미리 열지 않아요(오디오 포커스/BT 전환으로 음악이 멈춤).
  // 인식기가 직접 권한을 묻고, 거부하면 onerror에서 알려요.
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
  recognition = new SR();
  recognition.lang = 'ko-KR'; recognition.continuous = true; recognition.interimResults = true; recognition.maxAlternatives = 5;
  recognition.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const cands = [...e.results[i]].map((r) => ({ text: r.transcript, confidence: r.confidence || 0 }));
      recognition._heard = true; voiceCommand(cands, e.results[i].isFinal); // 후보 5개 동시 점수화 + 부분 인식 조기 실행
    }
  };
  recognition.onend = () => { if (voiceOn) { const w = recognition._heard ? 150 : (recognition._wait || 400); recognition._heard = false; recognition._wait = Math.min(3200, (recognition._wait || 400) * 1.9 + 250); setTimeout(() => { if (voiceOn) try { recognition.start(); } catch (e) {} }, w); } }; // v68 조용하면 간격 늘려 띠롱 줄이기
  recognition.onerror = (e) => { if (e.error === 'not-allowed') { voiceOn = false; btn.classList.remove('on'); toast('마이크 권한이 꺼져 있어요'); } };
  voiceOn = true; btn.classList.add('on'); try { Sfx.setMicDuck(true); } catch (e) {} recognition.start();
  toast('음성 켜짐 · “슬로우 / 결계·1번~13번 / 영역전개 / 와이어 / 베기”');
}
$('voiceBtn').addEventListener('click', toggleVoice);

/* ---------- 손 조작: 기존 battle 손 인식 재사용 ---------- */
let hands = null, handOn = false, sealPrep = null;
function setupHands() {
  if (hands) return hands;
  hands = createHands({
    rightHandSkills: true,
    frameMs: () => 16,
    onLog: (msg) => { $('handState').textContent = msg; },
    onCam: (kind, msg) => { if (msg) toast(msg, 3000); },
    onLoad: (slot) => {
      if (!S.playing) return;
      if (slot === 0) toggleWire();
      else if (slot === 1) { S.handGas = true; setTimeout(() => { S.handGas = false; }, 900); }
      else if (slot === 2) slash();
      else if (slot === 3) dash();
    },
    onCast: () => slash(),
    onWard: () => toggleSlow(true), // 손 결계 동작 = 슬로우
    onDash: () => { if (!S.wire) toggleWire(); S.handGas = true; setTimeout(() => { S.handGas = false; }, 800); },
    onFly: (on) => { S.handGas = !!on; },
    onGather: (on) => { S.gatherHand = !!on; },
    onSeal: (e) => {
      const NUM = { barrier: 0, fire: 1, sinkhole: 7, bigslash: 8 };
      if (e.kind === 'prepare') { sealPrep = e; toast(`${e.pose} 수인 · ${e.em} ${e.kr} 준비 — 밀거나 이름 외치면 시전!`, 1500); if (window.mangaSfx) mangaSfx(`${e.kr} !`); }
      else if (e.kind === 'cast') { sealPrep = null; if (window.mangaFx) mangaFx(e.kr, e.power >= .85 ? 1 : .6); if (e.seal !== 'fist' && NUM[e.key] !== undefined) castSkill(NUM[e.key], e.power); }
      else if (e.kind === 'cancel' && sealPrep && sealPrep.seal === e.seal) sealPrep = null;
    },
    onState: (st) => {
      const r = st.right, l = st.left;
      const h = r.present ? r : l;
      $('handState').textContent = handOn
        ? (h.present ? `손가락 ${h.fingers}개 · 1와이어 ✌️가스 3베기 4대시` : '손을 보여 주세요')
        : '손 조작 꺼짐';
    },
  });
  hands.video($('handVideo'));
  hands.overlay($('handOverlay'));
  return hands;
}
$('handBtn').addEventListener('click', async () => {
  const h = setupHands();
  handOn = await h.toggle();
  $('handBtn').classList.toggle('on', handOn);
  $('handBox').classList.toggle('on', handOn);
  if (handOn) toast('손 켜짐 · 손가락 1 와이어 · ✌️ 브이 가스 비행 · 3 베기 · 4 대시 · 🤟 대시', 3200);
});

/* ---------- 시작/종료/루프 ---------- */
function resetGame(stageArg, opts = {}) {
  const stage = clamp(stageArg || loadProgress().stage || 1, 1, 4);
  for (const t of titans) { clearBossTele(t); scene.remove(t.mesh.root); }
  titans.length = 0;
  holePortals.forEach((p) => scene.remove(p.g)); holePortals.length = 0; particles.forEach((p) => scene.remove(p.mesh)); particles.length = 0;
  skillShots.forEach((sh) => scene.remove(sh.group)); skillShots.length = 0;
  vfxShots.forEach((sh) => sh.dispose && sh.dispose()); vfxShots.length = 0; vfx.clear();
  fxMeshes.forEach((f) => scene.remove(f.mesh)); fxMeshes.length = 0;
  resetBuildings();
  Object.assign(S, {
    playing: true, over: false, wave: stage, stage, storyStage: stage, transition: null,
    kills: stageStart(stage), spawnedTotal: stageStart(stage), totalTitans: TOTAL_FOES, grabbed: null, eaten: false,
    village: opts.keepVillage ?? S.villageMax, hp: opts.keepHp ?? 100, gas: 100, blade: 100,
    pos: V3(0, 2, 58), vel: V3(), wire: null, gasHeld: false, handGas: false, spawnLeft: 0, camYaw: Math.PI, camPitch: .18, camYawT: Math.PI, camPitchT: .18, camPull: 1,
    ki: 75, kiCombo: 0, domainUsed: 0, barrierUntil: 0, skillCd: {}, gatherHeld: false, gatherHand: false, cameraKick: 0, linkA: null, flyTarget: null, rail: null, slowUntil: 0, slowCdUntil: 0, lockTitan: null, wireReelUntil: 0,
    holeAt: 0, holeWarned: false, holeKills: 0, holeSpawned: 0, runStart: (opts.keepHp != null && S.runStart) ? S.runStart : Date.now(),
  });
  wireLine.visible = anchorMark.visible = false; railLine.visible = selectMark.visible = false; railRings.forEach((r) => { r.visible = false; });
  $('startPanel').style.display = 'none'; $('endPanel').hidden = true;
  applyStageTheme(stage); resetWall(); saveProgress({ stage });
  camera.position.set(0, 172, WORLD + 110); S.shake = 0; S.cameraKick = 0; S.last = performance.now(); // 벽 너머에서 새 마을을 보며 시작(떨림 방지 초기화)
  startWave(); updateHud(); refreshStageSelect();
}
function endRank(secs) { const box = $('endRank'); if (!box) return; box.hidden = false;
  const load = () => { try { return JSON.parse(localStorage.getItem('pot_rank') || '[]'); } catch (_) { return []; } };
  const fmt = (s) => Math.floor(s / 60) + '분 ' + String(Math.floor(s % 60)).padStart(2, '0') + '초';
  const paint = (me) => { $('endRankList').innerHTML = load().slice(0, 5).map((r, i) => '<li' + (r === me ? ' style="color:#b8860b"' : '') + '>' + (i + 1) + '위 ' + r.n.replace(/[<>&]/g, '') + ' · ' + fmt(r.t) + '</li>').join('') || '<li>아직 기록이 없어요</li>'; };
  $('endTime').textContent = '⏱ 걸린 시간 ' + fmt(secs); paint();
  $('endRankBtn').onclick = () => { const n = $('endRankName').value.trim().slice(0, 12) || '이름 없음'; const me = { n, t: Math.round(secs) }; const a = load(); a.push(me); a.sort((x, y) => x.t - y.t); try { localStorage.setItem('pot_rank', JSON.stringify(a.slice(0, 20))); } catch (_) {} $('endRankName').disabled = true; $('endRankBtn').disabled = true; paint(me); }; }
function endGame(won) {
  if (S.over) return;
  S.over = true; S.playing = false;
  $('endTitle').textContent = won ? '🏆 최종 벽을 지켰어요! 벽 밖 세상이 열렸어요!' : (S.eaten ? '👹 잡아먹혔어요…' : (S.hp <= 0 ? '쓰러졌어요…' : '💎 보석 광장 결계가 무너졌어요…'));
  $('endText').textContent = won ? `4개 마을·벽을 모두 지켰어요 · 거인·아스트라곤 ${S.totalTitans}마리 처치` : `${S.stage}스테이지 · ${STAGES[S.stage - 1].name}에서 멈췄어요 · 적 ${S.kills}/${S.totalTitans}마리 처치 — 이 스테이지부터 다시 도전할 수 있어요`;
  $('restartBtn').textContent = won ? '↻ 처음부터 다시 진격' : `↻ ${S.stage}스테이지 다시 도전`;
  if (won) { cheer(); playScene(STORY[4].clear); endRank(Math.max(1, (Date.now() - (S.runStart || Date.now())) / 1000)); } else if ($('endRank')) $('endRank').hidden = true; refreshStageSelect();
  $('endPanel').hidden = false;
  vibrate([80, 50, 120]);
}
function closeMode() {
  try { hands && hands.stop(); } catch (e) {}
  if (voiceOn) toggleVoice();
  try { Sfx.bgm && Sfx.bgm(false); } catch (e) {}
  parent.postMessage({ type: 'hs-close' }, '*');
}
function refreshStageSelect() {
  const prog = loadProgress(); const box = $('stageSelect'); if (!box) return;
  box.innerHTML = '';
  STAGES.forEach((th, i) => {
    const b = document.createElement('button'); const n = i + 1;
    b.textContent = n <= prog.unlocked ? `${n}. ${th.name}` : `🔒 ${n}. ???`;
    b.disabled = n > prog.unlocked; b.className = 'stage-btn' + (n === prog.stage ? ' cur' : '');
    b.addEventListener('click', () => resetGame(n));
    box.appendChild(b);
  });
  const cont = prog.cleared ? 4 : Math.max(prog.stage, prog.unlocked);
  $('startBtn').textContent = cont > 1 ? `▶ 이어하기 · ${cont}스테이지 ${STAGES[cont - 1].name}` : '▶ 진격 시작 · 1스테이지';
  $('startBtn').dataset.stage = cont;
}
$('startBtn').addEventListener('click', () => resetGame(Number($('startBtn').dataset.stage) || loadProgress().stage));
$('freshBtn')?.addEventListener('click', () => { saveProgress({ unlocked: 1, stage: 1, cleared: false }); resetGame(1); });
$('restartBtn').addEventListener('click', () => resetGame(S.over && S.kills >= S.totalTitans ? 1 : S.stage));
$('endFreshBtn')?.addEventListener('click', () => { saveProgress({ unlocked: 1, stage: 1, cleared: false }); resetGame(1); });
$('closeBtn').addEventListener('click', closeMode);
$('panelClose').addEventListener('click', closeMode);
$('endClose').addEventListener('click', closeMode);
addEventListener('message', (e) => { if (e.data && e.data.type === 'hs-join' && !S.playing) resetGame(loadProgress().stage); });

playerMesh.root.position.copy(S.pos);
camera.position.set(0, 11, 40); camera.lookAt(0, 5, 58);
updateHud();

/* ---------- .111 👥 친구와 온라인 협동 ---------- */
const autoRes = { n: 0, acc: 0, last: 0, max: renderer.getPixelRatio() };
const coop = createCoop({ onPeer(linked, nick, lost) {
  coopChip(); if (linked) { toast(`👥 ${nick || '친구'}님과 연결됐어요! 같은 거인을 같이 벱니다`, 2600); cheer(); }
  else if (lost) toast(`📶 ${nick || '친구'}님 연결이 잠시 끊겼어요 — 혼자 계속하다 다시 붙으면 이어서 해요`, 3200);
  else toast('👥 친구가 나갔어요 — 혼자 계속해요', 2400);
  if (!linked && partner) partner.root.visible = false;
} });

const NETC = { pAt: 0, dmAt: 0, tpAt: 0, stAt: 0, deadAt: 0, peerP: null, seen: 0 };
let partner = null;
function coopChip() {
  let el = document.getElementById('coopChip');
  if (!coop.enabled) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'coopChip'; document.body.appendChild(el); }
  const st = coop.state;
  el.textContent = st.status === 'linked' ? `👥 ${st.peerNick || '친구'} · 함께 방어 중${coop.isHost ? ' (방장)' : ''}` : st.status === 'lost' ? `📶 ${st.peerNick || '친구'} 재연결 중… (혼자 계속)` : '👥 친구 기다리는 중…';
  el.className = st.status;
}
function ensurePartner() {
  if (partner) return partner;
  partner = SOLDIER ? buildPlayerReal() : buildPlayer();
  partner.root.traverse((o) => { if (o.material && o.material.color && (o.material.color.getHex() === 0x476b4f || o.material.color.getHex() === 0x4f4b3e)) { o.material = o.material.clone(); o.material.color.setHex(0x6b4a7a); } });
  partner.cape.material = partner.cape.material.clone(); partner.cape.material.color.setHex(0x7a2f4a);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 8, 256, 48); g.fillStyle = '#ffe6c8'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText(coop.state.peerNick || '친구', 128, 43);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  tag.scale.set(3.2, .8, 1); tag.position.y = 3.1; partner.root.add(tag); partner.tag = tag; partner.tagNick = coop.state.peerNick;
  return partner;
}
const titanByIdx = (i) => titans.find((t) => t.idx === i && !t.holeFoe);
coop.on('sp', (d) => {
  if (!coop.isGuest) return;
  if (!S.playing || S.over || S.stage !== d.stage) { resetGame(d.stage, { keepHp: S.playing ? S.hp : 100 }); }
  if (titanByIdx(d.i)) return;
  S.spawnedTotal = d.i; spawnTitan(d.side); S.spawnLeft = Math.max(0, S.spawnLeft - 1); S.waveSpawned++;
});
coop.on('p', (d) => { NETC.peerP = d; NETC.seen = performance.now(); });
coop.on('dm', (d) => { for (const [i, dmg, hc] of d.l || []) { const t = titanByIdx(i); if (!t || t.dead) continue;
  t.hp -= dmg; t._nb -= dmg; t.hitCount = (t.hitCount || 0) + hc; t._nh += hc; showTitanHp(t);
  if (REAL && t.mesh.real && dmg > 0) { const hp = t.pos.clone(); hp.y += t.mesh.height * .6; woundFx(hp, dmg > 80, t); }
  if (t.hp <= 0 || t.hitCount >= (t.hitsToKill || 2)) { t._netKill = true; killTitan(t); } } });
coop.on('k', (d) => { const t = titanByIdx(d.i); if (t && !t.dead) { t._netKill = true; killTitan(t); } });
coop.on('dead', (d) => { for (const i of d.l || []) { const t = titanByIdx(i); if (t && !t.dead) { t._netKill = true; killTitan(t); } } });
coop.on('tp', (d) => { if (!coop.isGuest) return; for (const [i, x, z, yaw] of d.l || []) { const t = titanByIdx(i); if (t) t._np = { x, z, yaw }; } });
coop.on('st', (d) => {
  if (!coop.isGuest || S.transition) return;
  if (!S.playing || S.stage !== d.stage) resetGame(d.stage, { keepHp: S.playing ? S.hp : 100 });
});
coop.on('fx', (d) => { const pt = V3(d.x, d.y, d.z); if (REAL) realSkillImpact(d.k, pt, d.r || 8, null); else burst(pt, 0xffd28a, 16, 8, .8, 1.2); });
function coopTick(dt, now) {
  if (!coop.enabled) return;
  coop.tick(now);
  if (!coop.linked) return;
  if (now - (NETC.chipAt || 0) > 1000) { NETC.chipAt = now; coopChip(); if (partner && partner.tagNick !== coop.state.peerNick) { partner.root.remove(partner.tag); scene.remove(partner.root); partner = null; } }
  if (now - NETC.pAt > 100) { NETC.pAt = now;   // 내 위치 10번/초
    coop.emit('p', { x: +S.pos.x.toFixed(2), y: +S.pos.y.toFixed(2), z: +S.pos.z.toFixed(2), vx: +S.vel.x.toFixed(1), vy: +S.vel.y.toFixed(1), vz: +S.vel.z.toFixed(1), yaw: +S.yaw.toFixed(2), hp: S.hp | 0, st: S.stage, w: S.wire ? 1 : 0 }); }
  if (now - NETC.dmAt > 150) { NETC.dmAt = now;   // 내가 준 데미지(증분)
    const l = [];
    for (const t of titans) { if (t.holeFoe || t._nb == null) continue; const d = Math.max(0, t._nb - Math.max(t.hp, 0)), hc = Math.max(0, (t.hitCount || 0) - t._nh);
      if (d > 0 || hc > 0) { l.push([t.idx, Math.round(d), hc]); t._nb -= d; t._nh += hc; } }
    if (l.length) coop.emit('dm', { l }); }
  if (now - NETC.deadAt > 1000) { NETC.deadAt = now; const l = titans.filter((t) => t.dead && !t.holeFoe).map((t) => t.idx); if (l.length) coop.emit('dead', { l }); }
  if (coop.isHost && now - NETC.tpAt > 200) { NETC.tpAt = now; const l = titans.filter((t) => !t.dead && !t.holeFoe && !t.dragon).map((t) => [t.idx, +t.pos.x.toFixed(1), +t.pos.z.toFixed(1), +t.yaw.toFixed(2)]); if (l.length) coop.emit('tp', { l }); }
  if (coop.isHost && now - NETC.stAt > 2000 && S.playing) { NETC.stAt = now; coop.emit('st', { stage: S.stage }); }
  if (coop.isGuest) for (const t of titans) { if (!t._np || t.dead) continue;   // 방장 위치로 부드럽게 맞춤
    const k = 1 - Math.exp(-dt * 2.5); t.pos.x += (t._np.x - t.pos.x) * k; t.pos.z += (t._np.z - t.pos.z) * k;
    let dy = t._np.yaw - t.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); t.yaw += dy * k; t.mesh.root.position.x = t.pos.x; t.mesh.root.position.z = t.pos.z; }
  const P = NETC.peerP;
  if (P) { const pm = ensurePartner(); pm.root.visible = now - NETC.seen < 6000 && P.st === S.stage;
    const lead = Math.min(.25, (now - NETC.seen) / 1000);
    const tx = P.x + P.vx * lead, ty = P.y + P.vy * lead, tz = P.z + P.vz * lead, k = 1 - Math.exp(-dt * 12);
    pm.root.position.x += (tx - pm.root.position.x) * k; pm.root.position.y += (ty - pm.root.position.y) * k; pm.root.position.z += (tz - pm.root.position.z) * k;
    let dy = P.yaw - pm.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); pm.root.rotation.y += dy * k;
    if (REAL && Math.hypot(P.vx, P.vy, P.vz) > 18 && Math.random() < dt * 20) smoke.burst(pm.root.position.clone().add(V3(0, 1, 0)), 1, { vel: V3(-P.vx * .2, 0, -P.vz * .2), spread: 2, size: .7, grow: 3, life: .6, alpha: .45, drag: 2.6 }); }
}
coop.connect(); coopChip();
function loop(nowMs) {
  requestAnimationFrame(loop);
  let dt = clamp((nowMs - S.last) / 1000, 0, .05); S.last = nowMs;
  if (titanHitstop > 0) { titanHitstop -= dt; dt *= 0.18; }   // ① 히트스톱: 잠깐 멈칫
  S.shake *= shakeScale();
  if (S.transition) {
    const k = clamp((nowMs - S.transition.t0) / 3600, 0, 1);
    // 성문이 열리고 카메라가 벽을 넘어 다음 마을을 향해 날아가요
    if (townMeshes.gateL) { townMeshes.gateL.position.x = -7.6 - k * 16; townMeshes.gateR.position.x = 7.6 + k * 16; }
    const from = V3(0, 16, 120), over = V3(0, 172, WORLD + 40), to = V3(0, 30, WORLD + 130); // 진격 카메라도 벽 위로
    const p = k < .5 ? from.clone().lerp(over, k * 2) : over.clone().lerp(to, (k - .5) * 2);
    camera.position.lerp(p, .06); camera.lookAt(0, 14, 0);
    playerMesh.root.position.copy(S.pos);
    updateParticles(dt); vfx.update(dt); updateFx(dt);
    if (nowMs >= S.transition.until) finishAdvance();
    renderer.render(scene, camera); return;
  }
  if (S.playing && !S.over) {
    const slow = isSlow();
    updatePlayer(dt * (slow ? .72 : 1));       // 플레이어는 덜 느려져 조준 가능
    updateTitans(dt * (slow ? .26 : 1), nowMs); // 거인은 크게 느려짐
    updateSkillShots(dt * (slow ? .55 : 1));
    stepTitanCharge(dt);
    vfx.update(dt * (slow ? .55 : 1));
    for (let i = vfxShots.length - 1; i >= 0; i--) { const _lp = vfxShots[i].aimDirect && titanAimLive(vfxShots[i].aimDirect); if (_lp && vfxShots[i].to) vfxShots[i].to.copy(_lp); if (!vfxShots[i].update(dt * (slow ? .55 : 1))) { vfxShots[i].dispose && vfxShots[i].dispose(); vfxShots.splice(i, 1); } }
    updateFx(dt * (slow ? .55 : 1));
    if ((nowMs | 0) % 3 === 0) updateHud();
  } else {
    // 시작 화면에서도 큰 맵과 거인 실루엣이 보이게 천천히 둘러봐요.
    const a = nowMs * .000045;
    camera.position.set(Math.sin(a) * 92, 34 + Math.sin(nowMs * .0002) * 5, Math.cos(a) * 92);
    camera.lookAt(0, 12, 0);
    playerMesh.root.position.copy(S.pos);
  }
  if (S.playing && nowMs < S.introUntil) { // v61 인트로 떨림 수정: 프레임률 무관 고정 궤도 + 흔들림 0
    const raw = 1 - clamp((S.introUntil - nowMs) / 2600, 0, 1);
    const k = raw * raw * (3 - 2 * raw);
    S.shake = 0; S.cameraKick = 0;
    camera.position.set(0, 172 - k * 148, WORLD + 110 - k * (WORLD + 72));
    camera.lookAt(0, 16, 0);
  }
  if (S.playing && !S.transition && sceneActive() && nowMs >= S.introUntil) {   // .111 스토리 장면 동안: 도시를 크게 도는 영화 카메라
    const a = nowMs * .00006 + (S.stage || 1) * 1.3, r = WORLD * .82;
    camera.position.set(Math.sin(a) * r, 150 + Math.sin(nowMs * .00025) * 18, Math.cos(a) * r);
    camera.lookAt(Math.sin(a + 2.4) * 60, 30, Math.cos(a + 2.4) * 60);
  }
  weave.update(dt, { fp: S.fp && S.playing ? 1 : 0, charging: !!titanChg, key: titanChg ? titanChg.key : '',
    level: titanChg ? clamp((performance.now() - titanChg.t0) / 1200, 0, 1) : 0,
    hand: (handOn && hands && hands.chargeInfo && hands.chargeInfo()) ? (() => { const ci = hands.chargeInfo(); return { on: true, x: ci.ax || 0, y: ci.ay || 0, spread: clamp(0.5 + (ci.depth || 0) * 0.35, 0, 1) }; })() : null,
    moving: !!(S.vel && S.vel.length() > 4) });
  { const xh = $('titanXh'); if (xh) { const k = 1 - Math.exp(-dt * 14); titanAimRet.x += (titanAimRet.tx - titanAimRet.x) * k; titanAimRet.y += (titanAimRet.ty - titanAimRet.y) * k;
      xh.style.opacity = S.playing && !S.over ? '1' : '0';
      const _aimNow = S.playing ? skillTargetPoint() : null; xh.classList.toggle('lock', !!((_aimNow && _aimNow.locked) || (titanChg && titanChg.locked))); xh.classList.toggle('charging', !!titanChg); xh.classList.toggle('wire', !!(S.wire || S.flyTarget)); xh.title = _aimNow ? Math.round(_aimNow.dist) + 'm' : '';
      xh.style.transform = `translate(${Math.round(titanAimRet.x * innerWidth * .5)}px,${Math.round(titanAimRet.y * innerHeight * .5)}px)`; } }
  updateParticles(dt * (isSlow() ? .4 : 1)); updateDebris(dt * (isSlow() ? .4 : 1)); tickBreach(dt); tickBigBirds(nowMs);
  { const fc=new URLSearchParams(location.search).get('fixedcam'); // .106 고정 카메라 전/후 점검
    if(fc){ const P={plaza:[0,26,120,0,14,0],wall:[0,150,WORLD+90,0,40,0],village:[150,90,190,0,20,0]}[fc];
      if(P){ camera.position.set(P[0],P[1],P[2]); camera.lookAt(P[3],P[4],P[5]); window.__fixedCam=fc; } }
    if(window.__cam){ const c=window.__cam; camera.position.set(...c.pos); camera.lookAt(...c.look); } } // 점검용 임의 카메라
  { const jc = townMeshes.jewelCore; if (jc) { const t = nowMs / 1000, k = clamp(S.village / S.villageMax, 0, 1);
    jc.jewel.rotation.y = t * .55; jc.jewel.position.y = 10.5 + Math.sin(t * 1.4) * .8;
    jc.halo.rotation.z = t * .8; jc.shards.forEach((sh, i) => { const a = t * .5 + i / 6 * Math.PI * 2;
      sh.position.set(Math.cos(a) * 8.6, 6.5 + (i % 3) * 2.4 + Math.sin(t * 1.8 + i) * .7, Math.sin(a) * 8.6); sh.rotation.y = -t; });
    const danger = k < .35 ? (Math.sin(t * 7) * .5 + .5) : 0;
    jc.jewel.material.emissive.setHex(danger > .5 ? 0x9e1a0a : 0x0a6d9e);
    jc.dome.material.opacity = .03 + k * .07; jc.ring.material.opacity = .25 + k * .45;
    jc.beam.material.opacity = .05 + k * .14; } }
  if (!(S.playing && !S.over)) vfx.update(dt);
  if (!(S.playing && !S.over)) updateFx(dt);
  { const A = autoRes; A.n++; A.acc += (nowMs - (A.last || nowMs)); A.last = nowMs;   // .111 태블릿 자동 해상도: 2초 평균 프레임으로 화질 조절
    if (A.acc > 2000) { const fps = A.n * 1000 / A.acc; A.n = 0; A.acc = 0; const pr = renderer.getPixelRatio();
      if (fps < 42 && pr > .8) { renderer.setPixelRatio(Math.max(.8, pr - .15)); resize(); }
      else if (fps > 57 && pr < A.max - .01) { renderer.setPixelRatio(Math.min(A.max, pr + .1)); resize(); } } }
  coopTick(dt, nowMs);   // .111 친구와 온라인 협동
  realTick(dt, nowMs);   // .110 실사 연출
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

/* 테스트/디버그용 작은 문 */
window.TitanDebug = { renderer, coop: () => coop, wallHp:()=>wallHp, wallBroken:()=>wallBroken, damageWallSegment, openBreachNear, wallPartial: () => wallPartial, bigBirds, STAGES, STAGE_WAVES, stageWaves, applyStageTheme, loadProgress, saveProgress, beginAdvance, showStory, startStage, playerBuilding, grabPlayer, escapeGrab, MAP_SEED, S, camera, weave, setFp, titanZoom, titans, buildings, skillShots, vfxShots, fxMeshes, resetGame, resetBuildings, damageBuildings, groundHeight, roofHeightAt, toggleWire, rope, railPoint, wallTopY, slash, dash, spawnTitan, voiceCommand, castSkill, impactSkill, skillTargetPoint, beginTitanCharge, releaseTitanCharge, titanChargeable, getTitanChg: () => titanChg, castDomain, tapBuilding, flyToBuilding, startRail, setTapMode, pickBuilding, toggleSlow, isSlow, startWireReel, nearestTitan, hurtTitan, WORLD, holePortals, openHolePortal, spawnHoleFoe, updateHoleInvasion, holeCap, holeInterval, initTitanParts, damageTitanPart, titanPartAt, partBroken, counterBossTele, clearBossTele, teleRingFx, debrisPool, crackMeshes, impactGlow, updateDebris };
refreshStageSelect(); applyStageTheme(loadProgress().stage);
if (new URLSearchParams(location.search).has('autostart')) resetGame(Number(new URLSearchParams(location.search).get('stage')) || loadProgress().stage);
