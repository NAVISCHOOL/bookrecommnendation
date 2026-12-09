# server/ — 전문가 패널 프록시 (배포 전 단계)

이 폴더의 코드는 **아직 어디에도 배포되지 않았다.** 저장소에 있는 것은 코드와 설정뿐이고,
비밀값(Anthropic API 키)은 저장소·브라우저 어디에도 없다.

## 왜 필요한가

앱의 AI 분석은 Anthropic API를 호출한다. 그 호출을 브라우저에서 직접 하면 키가 방문자 브라우저에
남고, 공개 페이지에 키를 넣는 순간 유출 = 곧바로 과금 피해가 된다.
그래서 이 Worker가 브라우저 대신 호출하고, 키는 Worker의 시크릿(환경변수)에만 둔다.

- 프록시가 없으면 앱은 **오프라인 추천 모드**로 정상 동작한다(현재 기본값).
- 프록시가 있으면 AI 분석을 시도하고, 실패하면 오프라인 모드로 되돌아간다.

## 배포 절차 (사용자 승인 후)

1. Cloudflare 계정으로 `npx wrangler login` (브라우저 로그인 — 사용자가 직접 한다)
2. 이 폴더에서 `npx wrangler deploy`
3. 시크릿 넣기: `npx wrangler secret put ANTHROPIC_API_KEY` → 값은 사용자가 직접 입력
4. `wrangler.toml` 의 `ALLOWED_ORIGINS` 에 배포된 페이지 출처를 넣는다.
   - 예: `ALLOWED_ORIGINS = "https://navischool.github.io"`
   - 비워 두면 브라우저 요청은 전부 403으로 막힌다(fail-closed).
5. `js/config.js` 의 `proxyUrl` 에 Worker 주소를 넣는다. (예: `https://chaekchunam-book-panel.<계정>.workers.dev`)
6. 확인: `curl https://<worker>/health` → `{"ok":true}` / 앱에서 설문을 끝까지 진행 → 결과 화면 안내가 "AI 패널"로 바뀌는지 확인

## 비용·되돌리기

- Worker 무료 한도는 요청 수 기준이며, **실제 비용은 Anthropic API 호출량**에서 나온다(호출당 과금).
  → 배포 전에 1회 호출당 대략 얼마인지 Anthropic 콘솔에서 확인하고, 월 상한을 정하는 것이 좋다.
- 되돌리기: `js/config.js` 의 `proxyUrl` 을 비우면 즉시 오프라인 모드로 돌아간다(코드 수정 1줄).
  Worker 자체는 Cloudflare 대시보드에서 삭제할 수 있다.
- `MAX_REQUESTS_PER_MIN`(기본 10)은 Worker 인스턴스별 메모리 제한이라 정밀하지 않다.
  공개적으로 넓게 알릴 때는 Cloudflare 대시보드의 Rate limiting 규칙을 함께 거는 것이 안전하다.

## 보안 체크(배포 전에 눈으로 확인)

- [ ] 저장소에 `sk-ant-` 로 시작하는 문자열이 없다
- [ ] `js/` 어디에도 `localStorage` 로 키를 저장하는 코드가 없다
- [ ] `js/config.js` 의 `proxyUrl` 말고 다른 서버 주소가 하드코딩되어 있지 않다
- [ ] Worker 응답에 키·업스트림 원문 오류 메시지가 들어가지 않는다

자동 검사: 저장소 루트에서 `node tests/security.test.mjs`
