// 보안 검사 — API 키가 브라우저·저장소로 새지 않는 구조인지 정적으로 확인한다.
// 실행: node tests/security.test.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

const browserJs = readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js'));
const keyPattern = /sk-(ant-)?[A-Za-z0-9_-]{8,}/;   // 실제 키처럼 생긴 문자열
const checks = [];
const check = (name, fn) => checks.push({ name, fn });

// 1. 브라우저 코드에 localStorage 가 없다 (키를 브라우저에 저장하지 않는다)
check('js/ 어디에도 localStorage 없음', () => {
  for (const f of browserJs) {
    assert.ok(!read(`js/${f}`).includes('localStorage'), `js/${f} 에 localStorage 사용이 남아 있음`);
  }
});

// 2. 브라우저 코드가 Anthropic API 를 직접 부르지 않는다
check('js/ 어디에도 api.anthropic.com 없음', () => {
  for (const f of browserJs) {
    assert.ok(!read(`js/${f}`).includes('api.anthropic.com'), `js/${f} 가 Anthropic API 를 직접 호출함`);
  }
});

// 3. 브라우저 코드에 키 헤더·키 저장 함수가 없다
check('js/ 에 X-API-Key·setApiKey 없음', () => {
  for (const f of browserJs) {
    const src = read(`js/${f}`);
    assert.ok(!src.includes('X-API-Key'), `js/${f} 에 X-API-Key 헤더가 남아 있음`);
    assert.ok(!src.includes('setApiKey'), `js/${f} 에 setApiKey(키 저장)가 남아 있음`);
  }
});

// 4. index.html 에 키 입력칸이 없다
check('index.html 에 키 입력 UI 없음', () => {
  const html = read('index.html');
  assert.ok(!html.includes('id="api-key"'), 'index.html 에 API 키 입력칸이 남아 있음');
  assert.ok(!html.includes('btn-save-key'), 'index.html 에 키 저장 버튼이 남아 있음');
  assert.ok(!html.includes('localStorage'), 'index.html 이 localStorage 를 안내함');
});

// 5. 저장소 어디에도 실제 키처럼 생긴 문자열이 없다
check('저장소 전체에 키 패턴 없음', () => {
  const targets = [
    ...browserJs.map(f => `js/${f}`),
    'index.html',
    'css/style.css',
    'server/proxy-worker.js',
    'server/wrangler.toml'
  ];
  for (const rel of targets) {
    assert.ok(!keyPattern.test(read(rel)), `${rel} 에 키처럼 생긴 문자열이 있음`);
  }
});

// 6. 프록시는 키를 환경변수에서만 읽는다
check('프록시가 env.ANTHROPIC_API_KEY 를 쓴다', () => {
  const src = read('server/proxy-worker.js');
  assert.ok(src.includes('env.ANTHROPIC_API_KEY'), '프록시가 키를 환경변수에서 읽지 않음');
  assert.ok(!src.includes('localStorage'), '프록시에 localStorage 가 있음');
});

// 7. 프록시는 허용 출처가 없으면 막는다 (fail-closed)
check('프록시 출처 차단 기본값', () => {
  const src = read('server/proxy-worker.js');
  assert.ok(src.includes("origin_not_allowed"), '허용 출처 밖 요청을 막는 코드가 없음');
});

// 8. config.js 는 기본값이 오프라인(proxyUrl 비어 있음)이다
check('config.js 기본값은 오프라인', () => {
  const src = read('js/config.js');
  assert.ok(/proxyUrl:\s*''/.test(src), 'config.js 의 proxyUrl 기본값이 비어 있지 않음');
});

// 9. index.html 이 불러오는 스크립트 파일이 모두 존재한다
check('index.html 스크립트 경로 존재', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.length >= 6, '스크립트 태그 수가 예상보다 적음');
  for (const s of scripts) {
    assert.ok(existsSync(path.join(root, s)), `index.html 이 부르는 ${s} 가 없음`);
  }
  const order = scripts.findIndex(s => s.includes('offline-engine.js'));
  const appAt = scripts.findIndex(s => s.endsWith('app.js'));
  assert.ok(order >= 0 && order < appAt, 'offline-engine.js 가 app.js 보다 먼저 로드되어야 함');
});

// 10. 앱은 AI 실패 시 오프라인 결과로 되돌아간다
check('app.js 가 오프라인 fallback 을 갖는다', () => {
  const src = read('js/app.js');
  assert.ok(src.includes('buildOfflineResult'), 'app.js 가 오프라인 엔진을 부르지 않음');
  assert.ok(src.includes('isOnlineMode'), 'app.js 가 프록시 설정 여부를 확인하지 않음');
});

let passed = 0;
const failures = [];
for (const { name, fn } of checks) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
    console.log(`FAIL  ${name} — ${err.message}`);
  }
}

console.log(`보안 검사: ${passed}/${checks.length} 통과`);
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
