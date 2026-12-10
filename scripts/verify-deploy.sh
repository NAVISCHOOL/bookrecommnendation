#!/bin/sh
# 배포된(또는 로컬) 정적 HTML·JS에 API 키와 위험 패턴이 0건인지 검증한다.
# 사용법:
#   sh scripts/verify-deploy.sh                                       # 기본 GitHub Pages URL 검사
#   sh scripts/verify-deploy.sh https://navischool.github.io/bookrecommnendation/
#   sh scripts/verify-deploy.sh --local                               # 로컬 파일(.) 검사

set -eu

DEFAULT_URL="https://navischool.github.io/bookrecommnendation/"
JS_FILES="js/config.js js/data.js js/survey.js js/recommender.js js/offline-engine.js js/expert-panel.js js/ui.js js/app.js"

# 금지 패턴 (확장 정규식, 대소문자 무시)
FORBIDDEN_REGEX='sk-ant-[A-Za-z0-9_-]{10,}|localStorage|api\.anthropic\.com|X-API-Key|anthropic-dangerous-direct-browser-access|claude_api_key'

MODE="remote"
TARGET="$DEFAULT_URL"

if [ "${1:-}" = "--local" ]; then
  MODE="local"
  TARGET="${2:-.}"
elif [ -n "${1:-}" ]; then
  TARGET="$1"
fi

FAIL=0

check_content() {
  label="$1"
  content="$2"
  matches=$(printf '%s' "$content" | grep -E -i -n "$FORBIDDEN_REGEX" || true)
  if [ -n "$matches" ]; then
    echo "FAIL [$label]: 금지 패턴 발견"
    printf '%s\n' "$matches"
    FAIL=1
  else
    echo "PASS [$label]: 키·위험 패턴 0건"
  fi
}

if [ "$MODE" = "local" ]; then
  if [ ! -f "$TARGET/index.html" ]; then
    echo "FAIL: $TARGET/index.html 파일이 없습니다."
    exit 1
  fi
  check_content "index.html" "$(cat "$TARGET/index.html")"
  for f in $JS_FILES; do
    if [ ! -f "$TARGET/$f" ]; then
      echo "FAIL: $TARGET/$f 파일이 없습니다."
      FAIL=1
      continue
    fi
    check_content "$f" "$(cat "$TARGET/$f")"
  done
else
  if ! command -v curl >/dev/null 2>&1; then
    echo "FAIL: curl 명령이 필요합니다."
    exit 1
  fi
  base="${TARGET%/}"
  html_status=$(curl -sS -L -o /dev/null -w '%{http_code}' "$base/")
  if [ "$html_status" != "200" ]; then
    echo "FAIL [$base/]: HTTP $html_status (200 아님 — Pages가 꺼져 있거나 배포 전입니다)"
    exit 1
  fi
  echo "PASS [$base/]: HTTP 200"
  html_body=$(curl -sS -L "$base/")
  check_content "index.html" "$html_body"

  for f in $JS_FILES; do
    url="$base/$f"
    js_status=$(curl -sS -L -o /dev/null -w '%{http_code}' "$url")
    if [ "$js_status" != "200" ]; then
      echo "FAIL [$url]: HTTP $js_status"
      FAIL=1
      continue
    fi
    js_body=$(curl -sS -L "$url")
    check_content "$f" "$js_body"
  done
fi

if [ "$FAIL" -ne 0 ]; then
  echo "검증 실패: 위 항목을 확인하세요."
  exit 1
fi

echo "전체 검증 통과: HTTP 200 및 키·위험 패턴 0건"
