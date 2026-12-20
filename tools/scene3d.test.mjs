// 🏛️ 3D 파이프라인 흡수 회귀 테스트: 스펙·라이선스·공유 연결이 깨지지 않게
import { readFileSync } from 'node:fs';
import { SCENE3D_SPEC } from '../battle/scene3d.js';

let fail = 0;
const ok = (cond, msg) => { if (!cond) { console.error('FAIL', msg); fail++; } };

ok(SCENE3D_SPEC.pipeline.length === 6, '도구 6종(대체 포함) 기록');
const hunyuan = SCENE3D_SPEC.pipeline.find((p) => p.tool === 'Hunyuan3D');
ok(hunyuan && hunyuan.use === '사용 안 함', 'Hunyuan3D 한국 제외라 사용 안 함');
ok(SCENE3D_SPEC.drawCalls <= 9, '드로우콜 상한 9');
ok(SCENE3D_SPEC.counts.dust >= 36, '원시행성 원반 먼지');
ok(SCENE3D_SPEC.counts.flagSegments >= 3, '깃발 관절 체인 3마디 이상');

const arena = readFileSync(new URL('../battle/arena.js', import.meta.url), 'utf8');
const smash = readFileSync(new URL('../smash/smash.js', import.meta.url), 'utf8');
ok(arena.includes('buildScene3D') && arena.includes('scene3d.update'), '팟게임 아레나 연결');
ok(smash.includes('buildScene3D') && smash.includes('scene3d.update'), '손 시뮬레이션 연결');
ok(!/polyhaven|trellis|map-anything|unirig/i.test(arena + smash), '런타임 외부 도구 호출 없음');

if (fail) process.exit(1);
console.log('scene3d.test.mjs 통과');
