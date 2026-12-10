# GitHub Pages 배포 안내 (`bookrecommnendation`)

이 문서는 브라우저에서 API 키를 걷어낸 `bookrecommnendation`을 GitHub Pages로 1회 공개 배포하고, 확인하고, 필요하면 되돌리는 방법을 정리한 1장 안내서입니다.

## 0. 무엇이 공개되나요?

- 공개되는 것: `index.html`, `css/`, `js/`(오프라인 추천 모드 기본값, API 키 0건)
- 공개되지 않는 것: API 키(`ANTHROPIC_API_KEY`)와 서버 프록시 실행(`server/`는 코드만 있고 배포되지 않음)
- 비용: **0원** (공개 저장소의 GitHub Pages는 무료이며, 오프라인 모드는 외부 API를 호출하지 않습니다)

## 1. 배포 전 로컬 확인

저장소 루트에서 기존 시험이 통과하는지 확인합니다.

```sh
sh tests/run-all.sh
sh scripts/verify-deploy.sh --local
```

둘 다 통과해야 다음 단계로 넘어갑니다.

## 2. GitHub Pages 켜기 (1회)

저장소에는 이미 `.github/workflows/deploy.yml`이 들어 있어서, `main` 브랜치에 새 커밋이 올라갈 때마다 자동 배포가 실행됩니다. 지금은 Pages 설정이 꺼져 있어 실패만 나는 상태입니다.

1. GitHub에서 `NAVISCHOOL/bookrecommnendation` 저장소를 엽니다.
2. 상단 **Settings** → 왼쪽 메뉴 **Pages**로 들어갑니다.
3. **Build and deployment**의 **Source**를 **GitHub Actions**로 바꿉니다.
4. 상단 **Actions** 탭 → **Deploy to GitHub Pages** 워크플로우에서 **Run workflow** 또는 `main`에 빈 커밋/새 push를 올립니다.
5. 완료되면 `https://navischool.github.io/bookrecommnendation/` 주소가 열립니다.

## 3. 배포 직후 검증 (키 0건 확인)

배포가 끝나면 아래 명령으로 실제 공개 URL에 키와 위험 패턴이 0건인지 확인합니다.

```sh
sh scripts/verify-deploy.sh https://navischool.github.io/bookrecommnendation/
```

`전체 검증 통과: HTTP 200 및 키·위험 패턴 0건`이 나오면 성공입니다. 브라우저로 주소를 열어 설문 5단계를 눌러 결과 화면까지 뜨는지 확인하면 끝입니다.

## 4. 되돌리는 법 (1분)

공개 배포를 바로 내리고 싶을 때:

1. `NAVISCHOOL/bookrecommnendation` → **Settings** → **Pages**로 이동합니다.
2. **Source**를 **None**(또는 Unpublish site)으로 바꿉니다.
3. 즉시 페이지가 내려갑니다.

## 5. (선택) AI 전문가 패널까지 켜고 싶다면

오프라인 추천 모드만 쓸 때는 이 단계가 필요 없습니다. AI 전문가 분석까지 켜려면 [`server/README.md`](../server/README.md) 순서대로 Cloudflare Worker를 배포하고, `ANTHROPIC_API_KEY` 시크릿은 계정 소유자가 직접 입력해야 합니다(Anthropic 호출량에 따라 과금).
