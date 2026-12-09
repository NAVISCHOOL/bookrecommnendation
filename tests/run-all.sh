#!/usr/bin/env sh
# 모든 시험을 한 줄로 돌린다.  node tests/run-all.sh  (NODE 환경변수로 실행 파일 지정 가능)
set -e

NODE="${NODE:-node}"
if ! command -v "$NODE" >/dev/null 2>&1; then
  echo "node를 찾을 수 없습니다. NODE=/path/to/node 로 지정해 실행하세요." >&2
  exit 127
fi

echo "== 문법 검사 (node --check)"
for f in js/*.js server/proxy-worker.js; do
  "$NODE" --check "$f"
  echo "  OK $f"
done

echo "== 동작 시험"
for t in tests/*.test.mjs; do
  "$NODE" "$t"
done

echo "전체 시험 통과"
