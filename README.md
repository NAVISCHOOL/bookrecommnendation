# 책추남TV 구독자 맞춤형 도서 추천

설문 5문항으로 독자 성향을 파악하고, 5인 전문가 패널 관점에서 TOP 3 책과 독서 로드맵을 보여 주는 정적 웹 앱입니다.
빌드 도구 없이 `index.html` 만 열면 동작합니다.

## 두 가지 동작 모드

| 모드 | 조건 | 무엇이 도나 | 비용 |
|---|---|---|---|
| **오프라인 추천 모드**(기본값) | `js/config.js` 의 `proxyUrl` 이 비어 있음 | 설문 결과 + 책 데이터베이스 + 전문가 규칙으로 결과 생성 | 0원 |
| **AI 전문가 패널** | `proxyUrl` 에 서버 주소를 넣음 | 서버 프록시가 Anthropic API를 호출해 결과 생성, 실패하면 오프라인으로 되돌아감 | Anthropic 호출량만큼 과금 |

**API 키는 브라우저에 두지 않습니다.** 키는 서버(프록시)의 환경변수에만 있습니다. → [`server/README.md`](server/README.md)

## 실행

```sh
# 로컬에서 열기 (정적 파일이라 서버 없이도 됨)
open index.html        # macOS  /  Windows는 더블클릭

# 시험 (node 필요)
node tests/run-all.sh
```

## 시험

| 파일 | 확인하는 것 |
|---|---|
| `tests/offline-mode.test.mjs` | 키·서버 없이 TOP3·전문가 의견 5명·토론·로드맵 3단계가 나오고, 네트워크를 쓰지 않는가 |
| `tests/ui-notice.test.mjs` | 오프라인 안내가 랜딩·결과 화면에 실제로 그려지는가 |
| `tests/expert-panel.test.mjs` | 프록시가 없으면 오프라인으로 판정하고, 후보에 없는 책은 버리는가 |
| `tests/security.test.mjs` | 키가 브라우저·저장소로 새지 않는가(정적 검사 10건) |
| `tests/e2e.jsdom.mjs` | 진짜 `index.html` 을 열어 설문 5단계 → 결과 화면까지 클릭으로 통과하는가 (jsdom 필요) |

`tests/e2e.jsdom.mjs` 만 jsdom을 쓴다:

```sh
npm install jsdom && node tests/e2e.jsdom.mjs
```

## 배포

GitHub Pages 배포는 **아직 하지 않았습니다**(승인 대기). 배포 전에 `node tests/run-all.sh` 가 통과해야 합니다.
AI 패널을 켜려면 `server/` 의 프록시를 먼저 배포해야 하고, 그때도 시크릿은 계정 소유자가 직접 넣습니다.

## 파일 구조

```
index.html            화면 뼈대(랜딩·설문·분석중·결과)
css/style.css         스타일
js/config.js          설정(프록시 주소). 비밀값 없음
js/data.js            도서 40권·카테고리·전문가 5인 정의
js/survey.js          설문 5단계 정의와 응답 관리
js/recommender.js     1차 추천 점수 계산(감정·변화·관심·난이도·인생단계)
js/offline-engine.js  오프라인 결과 조립(TOP3·의견·토론·로드맵)
js/expert-panel.js    서버 프록시 호출 + 응답 검증
js/ui.js              결과 화면 렌더링
js/app.js             이벤트 연결·분석 흐름
server/               프록시 코드(배포 안 함)
tests/                시험 4종
```
