/* 🐉 아스트라곤 — 오리지널 입체 몬스터 (절차 생성, 외부 모델·이미지 0)
   1대1 소환수와 거인 진격 마지막 스테이지(4마리)가 같은 몸을 공유해요.
   단위 높이 약 3.4 · 날개폭 약 6.8. tick(t,{fly,attack,hit,summon})으로 관절이 움직여요. */
const PALETTES = [
  { body: 0x146b6e, dark: 0x0b3d47, belly: 0xd8e6c8, wing: 0x1b8a8f, glow: 0x54f2e8, horn: 0xe8dcc0 },
  { body: 0x4a2a7a, dark: 0x2a1748, belly: 0xe2d4f2, wing: 0x6a3fb8, glow: 0xb98cff, horn: 0xf0e6ff },
  { body: 0x7a2222, dark: 0x471212, belly: 0xf2d8b8, wing: 0xa83a2a, glow: 0xff7a3a, horn: 0xf5ead2 },
  { body: 0x8a6a1e, dark: 0x54400f, belly: 0xf7ecc8, wing: 0xb8912e, glow: 0xffd34d, horn: 0xfff6da },
];
let _scaleTex = null;
function scaleTexture(THREE) {
  if (_scaleTex) return _scaleTex;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) {
      const cx = x * 18 + (y % 2) * 9, cy = y * 15;
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy + 8, 15);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.75, 'rgba(190,200,205,.75)'); gr.addColorStop(1, 'rgba(90,105,110,.9)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI); g.fill();
      g.strokeStyle = 'rgba(40,55,60,.55)'; g.lineWidth = 1.4; g.stroke();
    }
    _scaleTex = new THREE.CanvasTexture(cv);
    _scaleTex.wrapS = _scaleTex.wrapT = THREE.RepeatWrapping; _scaleTex.repeat.set(3, 3);
  } catch (e) { _scaleTex = null; }
  return _scaleTex;
}
export function createAstragon(THREE, variant = 0) {
  const P = PALETTES[Math.abs(variant | 0) % PALETTES.length];
  const tex = scaleTexture(THREE);
  const bodyM = new THREE.MeshStandardMaterial({ color: P.body, map: tex || undefined, roughness: .62, metalness: .08, flatShading: true });
  const darkM = new THREE.MeshStandardMaterial({ color: P.dark, roughness: .78, flatShading: true });
  const bellyM = new THREE.MeshStandardMaterial({ color: P.belly, roughness: .7, flatShading: true });
  const wingM = new THREE.MeshStandardMaterial({ color: P.wing, roughness: .55, metalness: .05, transparent: true, opacity: .92, side: THREE.DoubleSide, flatShading: true });
  const hornM = new THREE.MeshStandardMaterial({ color: P.horn, roughness: .45, flatShading: true });
  const glowM = new THREE.MeshBasicMaterial({ color: P.glow });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  const root = new THREE.Group();          // 바깥: 위치·회전·찌그러짐
  const g = new THREE.Group(); root.add(g); // 안쪽: 몸 전체
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = g) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
  };
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = g) => {
    const m = mesh(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z, parent); m.scale.set(sx, sy, sz); return m;
  };
  const cone = (r, h, mat, x, y, z, parent = g, seg = 7) => mesh(new THREE.ConeGeometry(r, h, seg), mat, x, y, z, parent);
  const bone = (a, b, r, mat, parent) => { // 두 점을 잇는 뼈대 원통
    const d = new THREE.Vector3().subVectors(b, a), len = Math.max(.01, d.length());
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .72, r, len, 7), mat);
    m.position.copy(a).addScaledVector(d, .5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    parent.add(m); return m;
  };

  /* 몸통: 골반→가슴→목으로 이어지는 근육 덩어리 + 배 갑옷판 */
  const hips = new THREE.Group(); hips.position.y = 1.18; g.add(hips);
  ball(.46, bodyM, 0, 0, 0, 1.02, .9, .82, hips);
  const torso = new THREE.Group(); torso.position.y = .28; hips.add(torso);
  ball(.55, bodyM, 0, .52, 0, 1.12, 1.18, .84, torso);                 // 넓은 가슴
  ball(.42, bodyM, 0, .05, .08, .95, 1.05, .78, torso);                // 배
  for (const s of [-1, 1]) ball(.30, bodyM, s * .34, .72, .34, 1, .82, .62, torso); // 가슴 근육
  for (let i = 0; i < 4; i++) {                                        // 배 갑옷판
    const plate = ball(.34 - i * .025, bellyM, 0, .42 - i * .24, .40 - i * .015, 1.05, .52, .42, torso);
    plate.rotation.x = .28;
  }
  const crystal = mesh(new THREE.OctahedronGeometry(.20, 0), glowM, 0, .66, .55, torso);
  crystal.scale.set(.75, 1.35, .55);
  const crystalRing = mesh(new THREE.TorusGeometry(.30, .035, 6, 20), hornM, 0, .66, .50, torso);
  for (let i = 0; i < 5; i++) {                                        // 등가시
    const sp = cone(.10 - i * .012, .52 - i * .05, hornM, 0, 1.02 - i * .30, -.42 + i * .03, torso);
    sp.rotation.x = -.72;
  }
  /* 목·머리 */
  const neck = new THREE.Group(); neck.position.set(0, 1.02, .10); torso.add(neck);
  ball(.30, bodyM, 0, .10, .02, .92, 1.05, .9, neck);
  ball(.25, bodyM, 0, .36, .10, .9, 1, .92, neck);
  const head = new THREE.Group(); head.position.set(0, .62, .20); neck.add(head);
  ball(.34, bodyM, 0, .08, 0, .92, .95, 1.05, head);                    // 두개골
  const snout = ball(.24, bodyM, 0, -.02, .34, .82, .68, 1.25, head);  // 주둥이
  ball(.17, darkM, 0, .13, .42, 1.05, .55, .9, head);                  // 콧등 갑옷
  const jaw = new THREE.Group(); jaw.position.set(0, -.16, .08); head.add(jaw);
  ball(.20, bellyM, 0, -.05, .26, .78, .48, 1.2, jaw);
  for (let i = 0; i < 5; i++) {                                        // 송곳니
    const x = (i - 2) * .11;
    const t1 = cone(.032, i % 2 ? .17 : .12, hornM, x, -.20, .52 - Math.abs(i - 2) * .05, head, 5); t1.rotation.x = Math.PI;
    const t2 = cone(.028, .10, hornM, x, .02, .50 - Math.abs(i - 2) * .05, jaw, 5);
  }
  for (const s of [-1, 1]) {
    const eye = ball(.065, eyeM, s * .19, .16, .27, 1, 1.25, .6, head);
    const brow = cone(.07, .34, darkM, s * .22, .30, .22, head, 5);
    brow.rotation.set(.5, 0, s * -1.15);
    /* 굽은 뿔: 마디 3개를 이어 뒤로 휘어요 */
    let p = new THREE.Vector3(s * .24, .34, -.08);
    for (let i = 0; i < 3; i++) {
      const q = p.clone().add(new THREE.Vector3(s * .10, .20 - i * .045, -.24 - i * .05));
      bone(p, q, .085 - i * .022, hornM, head); p = q;
    }
    const cheek = cone(.055, .42, hornM, s * .34, -.06, -.05, head, 5);
    cheek.rotation.z = s * 1.25;
    const fin = cone(.16, .5, wingM, s * .36, .12, -.16, head, 4);     // 볼 지느러미
    fin.scale.z = .22; fin.rotation.z = s * 1.5;
  }
  const nape = ball(.17, new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: .94 }), 0, .30, -.34, 1.15, .8, .5, head);
  const napeRing = mesh(new THREE.TorusGeometry(.26, .035, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffdd55 }), 0, .30, -.40, head);

  /* 팔: 어깨→팔꿈치→손+발톱 */
  function arm(side) {
    const sh = new THREE.Group(); sh.position.set(side * .58, .82, .02); torso.add(sh);
    ball(.30, bodyM, side * .08, .02, 0, 1, 1.08, 1, sh);              // 어깨 근육
    for (let i = 0; i < 3; i++) { const pa = ball(.24 - i * .035, darkM, side * (.10 + i * .035), .16 - i * .10, -.05, 1.05, .55, 1, sh); pa.rotation.z = side * -.35; } // 어깨 갑옷 3겹
    const up = ball(.20, bodyM, side * .14, -.34, .02, .92, 1.55, .92, sh);
    const el = new THREE.Group(); el.position.set(side * .18, -.66, .04); sh.add(el);
    ball(.17, bodyM, 0, -.26, .03, .95, 1.5, .95, el);
    ball(.16, darkM, 0, -.56, .08, 1.05, .9, 1.1, el);                 // 손
    for (let f = -1; f <= 1; f++) {
      const claw = cone(.045, .34, hornM, f * .11, -.78, .16, el, 5);
      claw.rotation.x = 2.55; claw.rotation.z = f * .22;
    }
    const spur = cone(.05, .4, hornM, side * .16, -.18, -.16, el, 5); spur.rotation.x = -.9;
    sh.rotation.z = side * .28;
    return { sh, el };
  }
  /* 다리: 고관절→무릎→발+발톱 */
  function leg(side) {
    const hip = new THREE.Group(); hip.position.set(side * .30, -.18, 0); hips.add(hip);
    ball(.27, bodyM, side * .05, -.30, .02, .98, 1.5, .98, hip);       // 허벅지
    const knee = new THREE.Group(); knee.position.set(side * .07, -.62, .03); hip.add(knee);
    ball(.19, bodyM, 0, -.26, -.03, .92, 1.45, .92, knee);             // 정강이
    ball(.17, darkM, 0, -.56, .14, .95, .55, 1.5, knee);               // 발
    for (let f = -1; f <= 1; f++) {
      const claw = cone(.05, .30, hornM, f * .12, -.62, .40, knee, 5);
      claw.rotation.x = 1.85; claw.rotation.z = f * .2;
    }
    return { hip, knee };
  }
  const aL = arm(-1), aR = arm(1), lL = leg(-1), lR = leg(1);

  /* 날개: 어깨뼈→팔꿈치뼈→손가락뼈 3개 + 물결 가장자리 막 */
  function wing(side) {
    const w = new THREE.Group(); w.position.set(side * .42, .92, -.34); torso.add(w);
    const A = new THREE.Vector3(0, 0, 0);
    const B = new THREE.Vector3(side * 1.25, .78, -.28);
    const C = new THREE.Vector3(side * 2.55, 1.02, -.52);
    const tips = [
      new THREE.Vector3(side * 3.35, .62, -.78),
      new THREE.Vector3(side * 3.05, -.28, -.88),
      new THREE.Vector3(side * 2.35, -1.02, -.82),
      new THREE.Vector3(side * 1.35, -1.28, -.62),
      new THREE.Vector3(side * .45, -1.05, -.40),
    ];
    bone(A, B, .11, darkM, w); bone(B, C, .085, darkM, w);
    ball(.17, bodyM, B.x, B.y, B.z, 1, 1, 1, w);
    const claw = cone(.06, .42, hornM, C.x, C.y + .16, C.z, w, 5); claw.rotation.z = side * -.5;
    for (const tip of tips.slice(0, 3)) bone(C, tip, .045, darkM, w);
    /* 막: C에서 부채꼴로 펼치고 가장자리를 처지게(스캘럽) */
    const pts = [A, B, C, ...tips];
    const pos = [];
    const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    tri(A, B, tips[4]); tri(B, tips[3], tips[4]); tri(B, C, tips[3]);
    for (let i = 0; i < tips.length - 1; i++) tri(C, tips[i + 1], tips[i]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const membrane = new THREE.Mesh(geo, wingM); w.add(membrane);
    w.rotation.z = side * .18; w.rotation.y = side * -.12;
    return w;
  }
  const wL = wing(-1), wR = wing(1);

  /* 꼬리: 마디 체인 + 지느러미·크리스털 칼날 */
  const tailSegs = [];
  let tailParent = hips, tailPos = new THREE.Vector3(0, .02, -.42);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group(); seg.position.copy(tailPos); tailParent.add(seg);
    const r = .30 - i * .038;
    ball(r, bodyM, 0, -.02, -.30, .92, .9, 1.25, seg);
    const spike = cone(r * .42, .42 - i * .045, hornM, 0, r * .85, -.30, seg, 5); spike.rotation.x = -.55;
    tailSegs.push(seg); tailParent = seg; tailPos = new THREE.Vector3(0, -.03, -.58);
  }
  const tailBlade = mesh(new THREE.OctahedronGeometry(.30, 0), glowM, 0, .05, -.72, tailParent);
  tailBlade.scale.set(.28, 1.15, 1.7);
  for (const s of [-1, 1]) { const fin = cone(.20, .72, wingM, s * .18, 0, -.55, tailParent, 4); fin.scale.z = .2; fin.rotation.z = s * 1.35; }

  /* 소환진: 발밑 회전 링 2개 (summon 중에만 보여요) */
  const summonRing = new THREE.Group(); summonRing.position.y = .06; root.add(summonRing);
  const ringM = new THREE.MeshBasicMaterial({ color: P.glow, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const r1 = mesh(new THREE.TorusGeometry(1.55, .05, 6, 44), ringM, 0, 0, 0, summonRing); r1.rotation.x = Math.PI / 2;
  const r2 = mesh(new THREE.TorusGeometry(1.10, .04, 6, 36), ringM, 0, .05, 0, summonRing); r2.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const rune = mesh(new THREE.BoxGeometry(.09, .05, .30), ringM, Math.cos(a) * 1.33, .03, Math.sin(a) * 1.33, summonRing);
    rune.rotation.y = -a;
  }
  summonRing.visible = false;

  let hitV = 0, hitX = 0;
  function hit(power = 1) { hitV += 4.6 * power; }
  function tick(t, o = {}) {
    const fly = o.fly ? 1 : 0, atk = Math.max(0, Math.min(1, o.attack || 0));
    const summon = Math.max(0, Math.min(1, o.summon || 0)); // 0→1 소환 진행
    /* 피격 스프링 */
    const dt = Math.min(o.dt || .016, .05);
    if (hitV || hitX) { hitX += hitV * dt; hitV += (-hitX * 46 - hitV * 7) * dt; if (Math.abs(hitX) < .002 && Math.abs(hitV) < .01) { hitX = 0; hitV = 0; } }
    const breathe = Math.sin(t * 2.1 + variant);
    const flap = Math.sin(t * (fly ? 5.2 : 1.7) + variant * 1.7) * (fly ? .62 : .16) + atk * .35;
    wL.rotation.z = -(.18 + flap); wR.rotation.z = .18 + flap;
    wL.rotation.x = wR.rotation.x = Math.sin(t * (fly ? 5.2 : 1.7) + variant * 1.7 - .7) * (fly ? .22 : .05);
    hips.position.y = 1.18 + breathe * .035 + (fly ? Math.sin(t * 5.2 + variant * 1.7 - 1.1) * .09 : 0) - atk * .10;
    torso.rotation.x = .10 + breathe * .025 + fly * .16 + atk * .30 - hitX * .10;
    torso.scale.set(1 + breathe * .03, 1, 1 + breathe * .02);
    neck.rotation.x = -.12 - atk * .38 + Math.sin(t * 1.4 + variant) * .05;
    head.rotation.y = Math.sin(t * .8 + variant * 2.3) * (o.look ? .06 : .22);
    head.rotation.x = atk * .34 + hitX * .12;
    jaw.rotation.x = .06 + atk * .62 + Math.max(0, Math.sin(t * 1.1 + variant)) * .05;
    aL.sh.rotation.x = Math.sin(t * 1.9 + variant) * .16 - atk * .9;
    aR.sh.rotation.x = Math.sin(t * 1.9 + variant + Math.PI) * .16 - atk * .9;
    aL.el.rotation.x = -.45 - atk * .5; aR.el.rotation.x = -.45 - atk * .5;
    const legSwing = fly ? .55 : Math.sin(t * 2.2 + variant) * .10;
    lL.hip.rotation.x = legSwing; lR.hip.rotation.x = fly ? .48 : -legSwing;
    lL.knee.rotation.x = fly ? .75 : .18; lR.knee.rotation.x = fly ? .68 : .18;
    tailSegs.forEach((seg, i) => {
      seg.rotation.y = Math.sin(t * 2.4 - i * .62 + variant) * (.13 + fly * .08);
      seg.rotation.x = .10 + Math.sin(t * 1.8 - i * .5 + variant) * .05 + fly * .06;
    });
    const pulse = 1 + Math.sin(t * 3.4 + variant) * .14 + atk * .55;
    crystal.scale.set(.75 * pulse, 1.35 * pulse, .55 * pulse);
    crystalRing.rotation.z = t * 1.6; crystalRing.rotation.x = Math.sin(t * 2.2) * .35;
    napeRing.scale.setScalar(1 + Math.sin(t * 6) * .13);
    const squash = 1 - Math.abs(hitX) * .05;
    g.scale.set(1 + (1 - squash) * .7, squash, 1 + (1 - squash) * .7);
    g.rotation.z = hitX * .07;
    if (summon > 0 && summon < 1) {
      summonRing.visible = true;
      summonRing.rotation.y = t * 2.6;
      const s = .55 + summon * .65; summonRing.scale.set(s, 1, s);
      ringM.opacity = .95 * (1 - summon * .55);
      g.position.y = -(1 - summon) * 1.5;
      g.rotation.y = (1 - summon) * 2.4;
    } else {
      summonRing.visible = false; g.position.y = 0; g.rotation.y = 0;
    }
    return { flap, breathe };
  }
  root.userData.astragon = true;
  return {
    group: root, root, body: g, head, neck, jaw, torso, hips, nape, napeRing, crystal,
    limbs: { arms: [aL.sh, aR.sh], legs: [lL.hip, lR.hip], elbows: [aL.el, aR.el], knees: [lL.knee, lR.knee] },
    wings: [wL, wR], tick, hit, palette: P, variant,
    mouthWorld(THREEref, out) { return jaw.getWorldPosition(out || new THREEref.Vector3()); },
  };
}
