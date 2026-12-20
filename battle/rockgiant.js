/* 🪨 암석 거인 더미 — 기술연습 전용 움직임 미리보기 (v95)
   원본 모델·에셋 복제 없음. 절차 지오메트리만으로 어깨 넓은 암석 거인 +
   가슴 등불 코어 + 관절 8개(어깨·팔꿈치·고관절·무릎)로 걷기/예고/피격을 보여줘요.
   새 텍스처·모델 파일 0, 라이트 추가 0. */
export function createRockGiant(THREE) {
  const g = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({ color: 0x35302b, roughness: .95, flatShading: true });
  const rock2 = new THREE.MeshStandardMaterial({ color: 0x453c33, roughness: .9, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 1, flatShading: true });
  const crack = new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: 0xff6a1a, emissiveIntensity: .7, roughness: .6 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xff8c2a, emissiveIntensity: 1.6, roughness: .3 });
  const chunk = (mat, sx, sy, sz, x=0, y=0, z=0, rz=0) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.5, 0), mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.z = rz;
    m.castShadow = true; return m;
  };
  const crackLine = (parent, x, y, z, len, rz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.07, len, .07), crack);
    m.position.set(x, y, z); m.rotation.z = rz; parent.add(m); return m;
  };

  const hips = new THREE.Group(); hips.position.y = 2.35; g.add(hips);
  hips.add(chunk(dark, 1.7, 1.0, 1.15, 0, .1, 0));                    // 골반
  const torso = new THREE.Group(); torso.position.y = .35; hips.add(torso);
  torso.add(chunk(rock, 3.1, 2.5, 1.7, 0, 1.05, 0));                  // 넓은 가슴
  torso.add(chunk(rock2, 2.2, 1.5, 1.35, 0, .15, .08));               // 배
  torso.add(chunk(rock2, 1.15, .95, 1.0, 0, 2.55, 0));                // 머리(작게, 어깨 강조)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), coreMat);
  eye.position.set(0, 2.62, .52); torso.add(eye);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 12), coreMat);
  core.position.set(0, 1.15, .88); torso.add(core);                   // 가슴 등불 코어
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(.58, .09, 6, 14), dark);
  coreRing.position.copy(core.position); torso.add(coreRing);
  crackLine(torso, -.75, 1.5, .86, 1.1, .5); crackLine(torso, .8, .75, .8, .9, -.6);
  crackLine(torso, .25, 1.85, .84, .7, .25); crackLine(torso, -1.15, .55, .72, .65, -.35);
  for (const s of [-1, 1]) torso.add(chunk(rock2, .5, 1.15, .5, s * 1.35, 2.15, -.15, s * -.35)); // 등 가시

  function arm(side) {
    const sh = new THREE.Group(); sh.position.set(side * 1.62, 1.95, 0); torso.add(sh);
    sh.add(chunk(rock, 1.45, 1.35, 1.35, side * .18, .12, 0));        // 어깨 바위
    sh.add(chunk(rock2, .95, 1.7, .95, side * .28, -.85, 0));         // 위팔
    crackLine(sh, side * .62, -.8, .42, .8, side * .3);
    const el = new THREE.Group(); el.position.set(side * .3, -1.65, 0); sh.add(el);
    el.add(chunk(rock, 1.05, 1.85, 1.05, 0, -.85, 0));                // 아래팔(굵게)
    el.add(chunk(dark, 1.15, .95, 1.15, 0, -1.95, .05));              // 주먹
    for (let i = -1; i <= 1; i++) el.add(chunk(dark, .34, .62, .34, i * .36, -2.5, .12));
    return { sh, el };
  }
  function leg(side) {
    const hip = new THREE.Group(); hip.position.set(side * .62, -.25, 0); hips.add(hip);
    hip.add(chunk(rock, 1.05, 1.55, 1.05, 0, -.7, 0));                // 허벅지
    crackLine(hip, side * .4, -.7, .5, .7, side * -.3);
    const knee = new THREE.Group(); knee.position.set(0, -1.42, 0); hip.add(knee);
    knee.add(chunk(rock2, .85, 1.35, .85, 0, -.58, -.05));            // 정강이
    knee.add(chunk(dark, .95, .45, 1.45, 0, -1.32, .28));             // 발
    return { hip, knee };
  }
  const aL = arm(-1), aR = arm(1), lL = leg(-1), lR = leg(1);
  /* .106 장갑 판(어깨·가슴·정강이) — 균열 3단계 약점 퍼즐, 새 파일 0 */
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, roughness: .55, metalness: .35, flatShading: true });
  const armorCrack = new THREE.MeshStandardMaterial({ color: 0x1c0f08, emissive: 0xff5a1a, emissiveIntensity: 0, roughness: .8 });
  const plates = [];
  const plate = (parent,x,y,z,sx,sy,sz,rz=0)=>{ const m=chunk(armorMat,sx,sy,sz,x,y,z,rz); parent.add(m);
    const cr=new THREE.Mesh(new THREE.BoxGeometry(.09,sy*.8,.09),armorCrack); cr.position.set(x,y,z+sz*.42); cr.rotation.z=.5; parent.add(cr);
    plates.push({m,cr,baseY:y}); return m; };
  plate(torso,0,1.35,.92,2.5,1.7,.55); plate(aL.sh,-.25,.35,.25,1.7,1.5,1.5); plate(aR.sh,.25,.35,.25,1.7,1.5,1.5);
  plate(lL.knee,0,-.6,.48,1.05,1.35,.5); plate(lR.knee,0,-.6,.48,1.05,1.35,.5);
  /* .106 단차 스텝: Foot IK 검증용 3단 돌계단(해석적 높이) */
  const steps = new THREE.Group(); g.add(steps);
  [[-4.6,.42],[-1.6,.84],[1.4,1.26],[4.4,.84]].forEach(([x,h])=>{
    const st=new THREE.Mesh(new THREE.BoxGeometry(3,h,4.6),rock2); st.position.set(x,h/2,0); st.receiveShadow=true; steps.add(st); });
  const groundAt = x => x<-3.1?.42:x<-0.1?.84:x<2.9?1.26:x<5.9?.84:0;
  /* .106 피격 수증기: 소프트 스프라이트 풀 12장(캔버스 1장) */
  const scv=document.createElement('canvas'); scv.width=scv.height=64;
  { const sg=scv.getContext('2d'); const gr=sg.createRadialGradient(32,32,2,32,32,30);
    gr.addColorStop(0,'rgba(255,255,255,.95)'); gr.addColorStop(.55,'rgba(235,240,245,.45)'); gr.addColorStop(1,'rgba(235,240,245,0)');
    sg.fillStyle=gr; sg.fillRect(0,0,64,64); }
  const steamTex=new THREE.CanvasTexture(scv), steams=[];
  for(let i=0;i<12;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:steamTex,transparent:true,opacity:0,depthWrite:false}));
    sp.visible=false; g.add(sp); steams.push({sp,t:9,life:1,vx:0,vy:0}); }
  let steamN=0;
  function emitSteam(x,y,z,n=6,power=1){ for(let i=0;i<n;i++){ const s=steams[steamN++%steams.length];
    s.t=0; s.life=.9+Math.random()*.7; s.sp.visible=true;
    s.sp.position.set(x+(Math.random()-.5)*.7,y+(Math.random()-.5)*.5,z+.4);
    s.vx=(Math.random()-.5)*.8; s.vy=1.6+Math.random()*1.4*power; s.sp.scale.setScalar(.8); } }
  let armorStage=0, pelvisY=0; // 0 멀쩡 1 금 2 깨짐(코어 노출)
  // 발밑 그림자 고리 — 땅에 붙어 높이감을 줘요
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.25, 28),
    new THREE.MeshBasicMaterial({ color: 0x1a140e, transparent: true, opacity: .32, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .04; g.add(ring);

  let hitT = 0, hitV = 0, phase = 'walk', phaseT = 0;
  const baseX = 0, baseZ = -14;
  g.position.set(baseX, 0, baseZ);

  function hit(power = 1) {
    // 약한 타격은 장갑에 튕기고, 강한 타격(풀차징급 power>=1.6)만 균열을 진행시켜요.
    if (armorStage < 2 && power >= 1.6) { armorStage++; emitSteam(0,3.6,.9,armorStage===2?10:5,armorStage); }
    else if (armorStage >= 2) emitSteam(0,3.6,.9,8,power);       // 깨진 부위에서만 김
    else emitSteam(0,3.9,.9,2,.6);                                 // 튕김: 김 조금만
    armorCrack.emissiveIntensity = armorStage * 1.1;
    plates.forEach((pl,i)=>{ if(armorStage===2 && i===0){ pl.m.position.y=pl.baseY-1.15; pl.m.rotation.z=.5; } });
    hitV += 5.2 * power * (armorStage<2?.55:1); phase = 'hit';
    return armorStage;
  }
  function tick(t, dt, aim = null) {
    dt = Math.min(dt || .016, .05);
    const cyc = t % 10;   // 10초 순환: 걷기 → 예고 웅크림 → 내려찍기 → 회복
    let crouch = 0, slam = 0, glow = .7, walkK = 0;
    if (cyc < 5) { phase = 'walk'; walkK = 1; }
    else if (cyc < 6.4) { phase = 'telegraph'; crouch = (cyc - 5) / 1.4; glow = .7 + crouch * 2.4; }
    else if (cyc < 7.1) { phase = 'slam'; slam = Math.sin((cyc - 6.4) / .7 * Math.PI); crouch = 1 - slam; glow = 3.1 - slam * 1.6; }
    else { phase = 'recover'; crouch = Math.max(0, 1 - (cyc - 7.1) / .8); }
    if (hitV !== 0 || hitT !== 0) {   // 피격 스프링: 뒤로 젖혀졌다 찌그러지며 복귀
      hitT += hitV * dt; hitV += (-hitT * 42 - hitV * 6.5) * dt;
      if (Math.abs(hitT) < .001 && Math.abs(hitV) < .01) { hitT = 0; hitV = 0; }
    }
    const stride = t * 2.15;   // 걷기 속도와 발 속도 맞춤(미끄러짐 방지): 순찰 진폭·주기와 동기
    const patrol = Math.sin(t * .42) * 5.2;
    g.position.x = baseX + patrol * walkK + (1 - walkK) * Math.sin(5 * .42) * 5.2;
    g.position.z = baseZ;
    g.rotation.y = walkK ? (Math.cos(t * .42) >= 0 ? Math.PI / 2.6 : -Math.PI / 2.6) : .35;
    const sw = Math.sin(stride) * .52 * walkK, sw2 = Math.sin(stride + Math.PI) * .52 * walkK;
    /* .106 Foot IK: 발 목표(단차 높이+보폭) → two-bone(허벅지1.42/정강이1.32) 코사인 법칙,
       골반은 낮은 발 쪽으로 보상(클램프+보간), 발 피치는 단차 기울기. */
    const patrolX = g.position.x;
    const footIK = (leg, ph, side) => {
      const lift = Math.max(0, Math.sin(ph)) * .55 * walkK;
      const fwd = Math.cos(ph) * 1.05 * walkK;              // 발 앞뒤 목표(로컬 z 근사)
      const gy = groundAt(patrolX + side * .62) + lift;
      const hipY = 2.1 + pelvisY, dy = Math.max(.7, hipY - gy);
      const d = Math.min(2.68, Math.hypot(dy, fwd));
      const L1=1.42, L2=1.32;
      const kneeA = Math.acos(Math.max(-1,Math.min(1,(L1*L1+L2*L2-d*d)/(2*L1*L2))));
      const hipA = Math.atan2(fwd, dy) + Math.acos(Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d))));
      leg.hip.rotation.x = -hipA * walkK + (1-walkK)*(-.12) + crouch*.35;
      leg.knee.rotation.x = (Math.PI - kneeA) * walkK + crouch * .55;
      return gy - lift;
    };
    const gL = footIK(lL, stride, -1), gR = footIK(lR, stride + Math.PI, 1);
    const pelvisTarget = -Math.max(0, Math.min(.5, (Math.min(gL,gR)) * .55)) + Math.min(gL,gR)*.35;
    pelvisY += (pelvisTarget - pelvisY) * Math.min(1, dt*7);
    aL.sh.rotation.x = sw2 * .8 - crouch * 1.15 + slam * 1.5;
    aR.sh.rotation.x = sw * .8 - crouch * 1.3 + slam * 1.65;
    aL.el.rotation.x = -.35 - Math.max(0, sw) * .4 - crouch * .5 + slam * .3;
    aR.el.rotation.x = -.35 - Math.max(0, sw2) * .4 - crouch * .6 + slam * .3;
    aL.sh.rotation.z = .16 + crouch * .22; aR.sh.rotation.z = -.16 - crouch * .22;
    hips.position.y = 2.35 + pelvisY + Math.abs(Math.cos(stride)) * .1 * walkK - crouch * .62 + slam * .1;
    torso.rotation.x = crouch * .38 - slam * .22 - hitT * .16;
    torso.rotation.z = Math.sin(stride) * .05 * walkK + hitT * .05;
    const squash = 1 - Math.abs(hitT) * .045 - crouch * .06;
    g.scale.set(1 + (1 - squash) * .7, squash, 1 + (1 - squash) * .7);
    crack.emissiveIntensity = glow + Math.abs(hitT) * 1.4;
    coreMat.emissiveIntensity = 1.5 + (glow - .7) * .9 + Math.sin(t * 3.2) * .25;
    const cs = 1 + crouch * .35 + slam * .2; core.scale.setScalar(cs);
    /* .106 조준 손 IK: 예고 중 오른팔이 목표(플레이어)를 실제로 겨눠요. two-bone 팔꿈치 굽힘. */
    if (aim && (phase==='telegraph' || phase==='slam')) {
      const local = g.worldToLocal(aim.clone ? aim.clone() : new THREE.Vector3(aim.x,aim.y,aim.z));
      const shY = 4.65, dx = local.x - 1.62, dy = local.y - shY, dz = local.z;
      const dist = Math.max(1.2, Math.hypot(dx,dy,dz));
      const L1=1.65,L2=1.95,d=Math.min(L1+L2-.08,dist);
      const elbowA = Math.PI - Math.acos(Math.max(-1,Math.min(1,(L1*L1+L2*L2-d*d)/(2*L1*L2))));
      const k = phase==='slam' ? .35 : Math.min(1,crouch*1.4);
      aR.sh.rotation.x += ((-Math.atan2(dz, -dy) - .4) - aR.sh.rotation.x) * k;
      aR.sh.rotation.z += ((-.16 - Math.atan2(dx, Math.max(2,dist))*.7) - aR.sh.rotation.z) * k;
      aR.el.rotation.x += ((-elbowA*.8) - aR.el.rotation.x) * k;
    }
    for (const s of steams) { if (s.t > s.life) { s.sp.visible=false; continue; }
      s.t += dt; const kk = s.t / s.life;
      s.sp.position.x += s.vx*dt; s.sp.position.y += s.vy*dt; s.vy *= (1-dt*.7);
      s.sp.scale.setScalar(.8 + kk*2.6); s.sp.material.opacity = .75*(1-kk)*Math.min(1,kk*6); }
    phaseT = cyc;
    return phase;
  }
  return { group: g, tick, hit, groundAt, state: () => ({ phase, phaseT, hitT, x: g.position.x, glow: crack.emissiveIntensity, armorStage, pelvisY:+pelvisY.toFixed(3), steam: steams.filter(s=>s.sp.visible).length }) };
}
