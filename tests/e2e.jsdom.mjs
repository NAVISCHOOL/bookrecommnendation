// 실제 index.html 을 jsdom으로 열어 랜딩 → 설문 5단계 → 결과 화면까지 한 번 돌려 본다.
//
// 이 검사만 jsdom이 필요하다(저장소 기본 시험 4종은 의존성 0).
//   npm install jsdom && node tests/e2e.jsdom.mjs
// (run-all.sh 는 이 파일을 돌리지 않는다 — 이름이 *.test.mjs 가 아니다.)
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = readFileSync(`${ROOT}/index.html`, 'utf8');
const scriptSrcs = [...raw.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const html = raw.replace(/<script src="[^"]+"><\/script>/g, '');

const dom = new JSDOM(html, { url: 'https://example.test/index.html', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

// 브라우저와 같이 모든 스크립트를 같은 전역 스코프에서 실행한다.
window.eval(scriptSrcs.map(src => readFileSync(`${ROOT}/${src}`, 'utf8')).join('\n;\n'));

// jsdom이 스스로 DOMContentLoaded를 쏘면 그걸 기다리고, 이미 지나갔으면 한 번만 직접 쏜다.
// (두 번 쏘면 이벤트가 두 번 걸려 분석이 두 번 도는 것처럼 보인다 — 앱 버그가 아니라 검사기 함정)
if (window.document.readyState === 'loading') {
  await new Promise(res => window.document.addEventListener('DOMContentLoaded', res, { once: true }));
} else {
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
}

const $ = (sel) => window.document.querySelector(sel);
const text = (sel) => ($(sel) ? $(sel).textContent.trim() : '');
const count = (sel) => window.document.querySelectorAll(sel).length;

// 1) 랜딩: 오프라인 안내가 보이고, 키 설정 UI는 없다
assert.equal($('#landing-screen').classList.contains('active'), true, '랜딩 화면이 active가 아님');
const landingNotice = text('#landing-screen [data-mode-notice]');
assert.ok(landingNotice.includes('오프라인 추천 모드'), `랜딩 안내 문구 없음: "${landingNotice}"`);
assert.equal($('#btn-settings') === null, true, '키 설정 버튼이 아직 남아 있음');
assert.equal($('#api-key') === null, true, '키 입력칸이 아직 남아 있음');

// 2) 설문 5단계를 실제 클릭으로 통과
$('#btn-start').click();
assert.equal($('#survey-screen').classList.contains('active'), true, '설문 화면으로 넘어가지 않음');

for (let step = 1; step <= 5; step++) {
  const cards = [...window.document.querySelectorAll('.option-card')];
  assert.ok(cards.length > 0, `${step}단계 선택지가 없음`);
  cards[0].click();
  await wait(60);
  if (step === 4) {
    const second = window.document.querySelectorAll('.option-card')[1];
    if (second) second.click();
    await wait(60);
    $('#btn-next-step').click();
  }
  await wait(450); // 단일 선택은 300ms 뒤 자동으로 다음 단계로 넘어간다
}

// 3) 분석(3초) 뒤 결과 화면
await wait(3800);
assert.equal($('#result-screen').classList.contains('active'), true, '결과 화면이 열리지 않음');
const resultNotice = text('#result-screen [data-mode-notice]');
assert.ok(resultNotice.includes('오프라인 추천 모드'), `결과 안내 문구 없음: "${resultNotice}"`);

assert.equal(count('#top-recommendations .book-card'), 3, 'TOP3 카드 수가 3이 아님');
assert.equal(count('#expert-comments .expert-comment-card'), 5, '전문가 카드 수가 5가 아님');
assert.equal(count('#debate-container .chat-bubble'), 5, '토론 줄 수가 5가 아님');
assert.equal(count('#roadmap-timeline .timeline-item'), 3, '로드맵 단계 수가 3이 아님');

// 4) 다시하기 → 랜딩
$('#btn-restart').click();
assert.equal($('#landing-screen').classList.contains('active'), true, '다시하기가 동작하지 않음');

console.log('브라우저 시험(jsdom): 4/4 통과');
console.log(`  안내: "${landingNotice}"`);
console.log(`  결과: TOP3 ${count('#top-recommendations .book-card')} · 전문가 ${count('#expert-comments .expert-comment-card')} · 토론 ${count('#debate-container .chat-bubble')} · 로드맵 ${count('#roadmap-timeline .timeline-item')}`);

window.close();
