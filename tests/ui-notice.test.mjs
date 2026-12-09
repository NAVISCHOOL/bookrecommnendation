// 화면 시험 — 오프라인 안내가 실제로 화면 요소에 들어가는지 확인한다(가짜 DOM).
// 실행: node tests/ui-notice.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

// 최소 DOM 스텁 — 브라우저 없이도 렌더링 결과를 확인하기 위한 것
function makeEl(id) {
  const classes = new Set();
  return {
    id,
    textContent: '',
    innerHTML: '',
    hidden: true,
    scrollTop: 0,
    style: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c)
    },
    addEventListener: () => {},
    closest: () => null
  };
}

const notices = [makeEl('notice-landing'), makeEl('notice-result')];
const byId = new Map();
const getEl = (id) => {
  if (!byId.has(id)) byId.set(id, makeEl(id));
  return byId.get(id);
};

const document = {
  getElementById: getEl,
  querySelectorAll: (sel) => (sel === '[data-mode-notice]' ? notices : [])
};

const context = { console, document };
vm.createContext(context);

const harness = `
globalThis.__out = (function () {
  const ui = new UIManager();
  const noticeTexts = [];
  ui.renderModeNotice('offline');
  const offlineText = document.querySelectorAll('[data-mode-notice]').map(e => e.textContent);
  const offlineHidden = document.querySelectorAll('[data-mode-notice]').map(e => e.hidden);

  const profile = { lifeStage: 'recovery', emotion: 'tired', changeDesire: 'inner', interests: ['mind'], readingStyle: 'moderate' };
  const data = {
    userTypeName: '차분히 실행하는 독자',
    userTypeEmoji: '🌱',
    source: 'offline',
    top3: [{ bookId: BOOKS[0].id, rank: 1, consensusReason: '이유' }, { bookId: BOOKS[1].id, rank: 2, consensusReason: '이유' }, { bookId: BOOKS[2].id, rank: 3, consensusReason: '이유' }],
    expertOpinions: { mind: { diagnosis: '진단', recommendation: BOOKS[0].title, reason: '이유' } },
    debate: [{ expertId: 'mind', message: '대화' }],
    roadmap: [{ title: '1단계', desc: '설명' }]
  };
  ui.renderResults(data, profile, [], 'offline');
  const offlineRenderText = document.querySelectorAll('[data-mode-notice]').map(e => e.textContent);
  const top3Html = document.getElementById('top-recommendations').innerHTML;
  const roadmapHtml = document.getElementById('roadmap-timeline').innerHTML;

  ui.renderModeNotice('ai');
  const aiText = document.querySelectorAll('[data-mode-notice]').map(e => e.textContent);

  return { offlineText, offlineHidden, offlineRenderText, top3Html, roadmapHtml, aiText, expectations: [BOOKS[0].title, BOOKS[1].title] };
})();
`;

vm.runInContext([read('js/config.js'), read('js/data.js'), read('js/ui.js')].join('\n') + harness, context);
const out = context.__out;

// 1. 두 곳(랜딩·결과) 모두 오프라인 안내가 보인다
assert.equal(out.offlineText.length, 2);
for (const t of out.offlineText) assert.ok(t.includes('오프라인 추천 모드'), `안내 문구가 아님: ${t}`);
assert.deepEqual(Array.from(out.offlineHidden), [false, false]);

// 2. 결과 화면 렌더링 뒤에도 안내가 유지된다
for (const t of out.offlineRenderText) assert.ok(t.includes('오프라인 추천 모드'));

// 3. 결과 화면에 책 제목과 로드맵이 실제로 그려진다
assert.ok(out.top3Html.includes(out.expectations[0]), 'TOP3 에 1순위 책 제목이 없음');
assert.ok(out.top3Html.includes(out.expectations[1]), 'TOP3 에 2순위 책 제목이 없음');
assert.ok(out.roadmapHtml.includes('1단계'), '로드맵이 그려지지 않음');

// 4. 프록시를 켰을 때는 AI 안내로 바뀐다
for (const t of out.aiText) assert.ok(t.includes('AI'), `AI 안내 문구가 아님: ${t}`);

console.log('화면 시험: 4/4 통과');
console.log(`  오프라인 안내: "${out.offlineText[0]}"`);
