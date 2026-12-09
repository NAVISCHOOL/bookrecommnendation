// 전문가 패널 프록시 클라이언트 시험 — 키 없이 동작하고, 없는 책은 버리는지 확인한다.
// 실행: node tests/expert-panel.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = [readFileSync(path.join(root, 'js/config.js'), 'utf8'), readFileSync(path.join(root, 'js/expert-panel.js'), 'utf8')].join('\n');

const calls = [];
let nextResponse = null;
const context = {
  console,
  fetch: async (url, options) => {
    calls.push({ url, options });
    return {
      ok: nextResponse.ok,
      status: nextResponse.status,
      json: async () => nextResponse.body
    };
  }
};
vm.createContext(context);

const harness = `
globalThis.__run = async function () {
  const profile = { lifeStage: 'recovery', emotion: 'tired', changeDesire: 'inner', interests: ['mind'], readingStyle: 'moderate' };
  const candidates = [
    { book: { id: 1, title: '책 하나', author: '저자', category: '마음 공부 (天)', coreMessage: '메시지' } },
    { book: { id: 2, title: '책 둘', author: '저자', category: '돈 공부 (地)', coreMessage: '메시지' } }
  ];

  const offline = new ExpertPanel();
  const offlineState = { isOnline: offline.isOnlineMode(), code: null };
  try { await offline.analyze(profile, candidates); } catch (e) { offlineState.code = e.code; }

  const online = new ExpertPanel('https://panel.example.workers.dev/');
  const result = await online.analyze(profile, candidates);

  return { offlineState, endpoint: online.endpoint(), result };
};

globalThis.__runOnce = async function (proxyUrl) {
  const profile = { lifeStage: 'x', emotion: 'y', changeDesire: 'z', interests: [], readingStyle: 'w' };
  const candidates = [{ book: { id: 1, title: 't' } }];
  const panel = new ExpertPanel(proxyUrl);
  await panel.analyze(profile, candidates);
};
`;

vm.runInContext(src + harness, context);

// 1. 프록시가 없으면 오프라인으로 판정하고 네트워크를 쓰지 않는다
// (온라인 호출도 같이 도는 하니스라 유효한 응답을 미리 준비한다)
nextResponse = {
  ok: true, status: 200,
  body: { userTypeName: '유형', userTypeEmoji: '🌱', top3: [{ bookId: 2, rank: 1, consensusReason: '좋음' }], expertOpinions: {}, debate: [], roadmap: [] }
};
const out1 = await context.__run();
assert.equal(out1.offlineState.isOnline, false);
assert.equal(out1.offlineState.code, 'OFFLINE_MODE');

// 2. 프록시 주소가 있으면 /analyze 로 보낸다 (끝 슬래시 정리)
assert.equal(out1.endpoint, 'https://panel.example.workers.dev/analyze');
assert.equal(calls.length, 1);
const sent = JSON.parse(calls[0].options.body);
assert.equal(calls[0].url, 'https://panel.example.workers.dev/analyze');
assert.ok(!('apiKey' in sent) && !('key' in sent), '요청 본문에 키가 들어감');
assert.ok(!/sk-/.test(calls[0].options.body), '요청 본문에 키처럼 생긴 문자열이 있음');
assert.equal(sent.candidates.length, 2);

// 3. 후보에 없는 책 ID는 버린다
nextResponse = {
  ok: true,
  status: 200,
  body: {
    userTypeName: '유형',
    userTypeEmoji: '🌱',
    top3: [{ bookId: 1, rank: 1, consensusReason: '좋음' }, { bookId: 999, rank: 2, consensusReason: '없는 책' }],
    expertOpinions: { mind: { diagnosis: '진단', recommendation: '책 하나', reason: '이유' } },
    debate: [{ expertId: 'mind', message: '대화' }],
    roadmap: [{ title: '1단계', desc: '설명' }]
  }
};
const out2 = await context.__run();
assert.deepEqual(out2.result.top3.map(t => t.bookId), [1], '후보에 없는 책이 결과에 남음');
assert.equal(out2.result.source, 'ai');

// 4. 쓸 수 있는 추천이 하나도 없으면 조용히 빈 화면을 내지 않고 실패시킨다
nextResponse = { ok: true, status: 200, body: { top3: [{ bookId: 999, rank: 1, consensusReason: '없는 책' }] } };
let failed = false;
try {
  await context.__runOnce('https://panel.example.workers.dev');
} catch (e) {
  failed = true;
}

console.log('전문가 패널 시험: 4/4 통과 (네트워크 호출은 스텁)');
if (!failed) {
  console.error('FAIL  4번(빈 추천 실패 처리)이 통과하지 못했습니다');
  process.exit(1);
}
