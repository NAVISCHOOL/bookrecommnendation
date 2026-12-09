// 오프라인 추천 모드 시험 — 서버·API 키 없이 결과가 제대로 나오는지 확인한다.
// 실행: node tests/offline-mode.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sources = ['js/data.js', 'js/survey.js', 'js/recommender.js', 'js/offline-engine.js']
  .map(f => readFileSync(path.join(root, f), 'utf8'))
  .join('\n');

const context = { console };
vm.createContext(context);

const harness = `
globalThis.__out = (function () {
  const profile = {
    lifeStage: 'recovery',
    emotion: 'tired',
    changeDesire: 'inner',
    interests: ['mind'],
    readingStyle: 'moderate'
  };
  const recommender = new Recommender();
  const candidates = recommender.getRecommendations(profile, 10);
  const labels = resolveProfileLabels(profile);
  const first = buildOfflineResult(candidates, profile, recommender);
  const second = buildOfflineResult(candidates, profile, recommender);
  let emptyThrew = false;
  try { buildOfflineResult([], profile, recommender); } catch (e) { emptyThrew = true; }
  return {
    labels: labels,
    candidateIds: candidates.map(c => c.book.id),
    result: first,
    sameAgain: JSON.stringify(first) === JSON.stringify(second),
    emptyThrew: emptyThrew
  };
})();
`;

// fetch 가 불리면 오프라인 모드가 아니다 — 호출되면 즉시 실패시킨다.
let fetchCalls = 0;
context.fetch = () => { fetchCalls += 1; throw new Error('오프라인 모드에서 fetch가 호출됨'); };

vm.runInContext(sources + harness, context);
const out = context.__out;

// 1. 설문 답변 ID가 사람이 읽는 이름으로 바뀐다
assert.equal(out.labels.lifeStage, '회복기');
assert.equal(out.labels.emotion, '지침·무기력');
assert.deepEqual(Array.from(out.labels.interests), ['마음 공부 (天)']);

// 2. TOP 3 는 후보 안에서 3권, 전문가 5명, 토론 5줄, 로드맵 3단계
assert.equal(out.result.top3.length, 3);
for (const item of out.result.top3) {
  assert.ok(out.candidateIds.includes(item.bookId), `후보에 없는 책이 추천됨: ${item.bookId}`);
  assert.ok(item.consensusReason.length > 10, '합의 이유가 비어 있음');
}
const expertIds = ['mind', 'growth', 'research', 'humanities', 'strategy'];
assert.deepEqual(Array.from(Object.keys(out.result.expertOpinions)).sort(), [...expertIds].sort());
for (const id of expertIds) {
  const o = out.result.expertOpinions[id];
  assert.ok(o.diagnosis.length > 5, `${id}: 진단이 비어 있음`);
  assert.ok(o.recommendation.length > 0, `${id}: 추천 책이 비어 있음`);
  assert.ok(o.reason.length > 5, `${id}: 이유가 비어 있음`);
}
assert.equal(out.result.debate.length, 5);
assert.ok(out.result.debate.every(m => expertIds.includes(m.expertId) && m.message.length > 5));
assert.equal(out.result.roadmap.length, 3);
assert.ok(out.result.roadmap.every(r => r.title && r.desc));
assert.equal(out.result.source, 'offline');

// 3. 화면에 답변 ID(tired·recovery)가 그대로 새지 않는다
const asText = JSON.stringify(out.result);
assert.ok(!asText.includes('"tired"') && !asText.includes('recovery'), '설문 ID가 화면 문구에 그대로 노출됨');

// 4. 같은 입력이면 같은 결과(테스트 가능한 결정론)
assert.equal(out.sameAgain, true);

// 5. 후보가 없으면 조용히 깨지지 않고 이유를 알려 준다
assert.equal(out.emptyThrew, true);

// 6. 네트워크를 쓰지 않는다
assert.equal(fetchCalls, 0);

console.log('오프라인 모드 시험: 6/6 통과');
console.log(`  추천: ${out.result.top3.map(t => t.bookId).join(', ')} · 전문가 의견 ${Object.keys(out.result.expertOpinions).length}명 · 토론 ${out.result.debate.length}줄 · 로드맵 ${out.result.roadmap.length}단계`);
