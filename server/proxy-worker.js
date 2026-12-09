// 책추남TV 도서 추천 — 전문가 패널 프록시 (Cloudflare Worker)
//
// 역할: 브라우저 대신 Anthropic API를 호출한다. API 키는 이 Worker의 환경변수(시크릿)에만 있다.
// 배포는 하지 않았다. 배포에는 사용자 승인이 필요하다(무료 한도 내에서도 계정·비밀값 설정이 필요).
//
// 환경변수
//   ANTHROPIC_API_KEY  (시크릿, 필수)  — 사용자가 직접 넣는다. 코드·저장소·응답에 남기지 않는다.
//   ALLOWED_ORIGINS    (일반 변수)      — 쉼표로 구분한 허용 출처. 예: https://navischool.github.io
//                                        비어 있으면 브라우저(교차 출처) 요청을 막는다(fail-closed).
//   MODEL              (선택)           — 사용할 모델 이름. 기본값은 기존 앱이 쓰던 모델.
//   MAX_REQUESTS_PER_MIN(선택)          — 같은 출처에서 1분에 허용할 요청 수. 기본 10.
//
// 응답은 앱이 기대하는 JSON 한 덩어리다(js/expert-panel.js 의 sanitizePanelResult 참고).

const DEFAULT_MODEL = 'claude-3-haiku-20240307';
const MAX_BODY_BYTES = 20000;
const MAX_CANDIDATES = 20;

const SYSTEM_PROMPT = `당신은 세계 최고의 도서 전문가 패널 시뮬레이터입니다.
아래 정의된 5명의 전문가 페르소나를 완벽히 연기하여, 구독자 프로파일과 후보 도서를 분석하세요.

[전문가 패널]
1. Dr. 마음 (mind): 심리학·명상·치유. 감정 상태 진단과 내면의 평화.
2. Coach 성장 (growth): 자기계발·행동. 실천적 변화·습관·목표달성.
3. Dr. 리서치 (research): 과학·건강·뇌과학. 근거·데이터·신체 건강.
4. Prof. 인문 (humanities): 철학·영성·인문학. 깊은 통찰·삶의 의미.
5. Mr. 전략 (strategy): 경제·투자·성공학. 현실적 성과·전략.

반드시 아래 JSON 구조로만 응답하세요. 백틱이나 다른 텍스트를 넣지 마세요.
{
  "userTypeName": "독서 성향을 대표하는 이름",
  "userTypeEmoji": "이모지",
  "top3": [{ "bookId": 1, "rank": 1, "consensusReason": "패널 합의 이유 한 줄" }],
  "expertOpinions": {
    "mind": { "diagnosis": "", "recommendation": "책제목", "reason": "" },
    "growth": { "diagnosis": "", "recommendation": "", "reason": "" },
    "research": { "diagnosis": "", "recommendation": "", "reason": "" },
    "humanities": { "diagnosis": "", "recommendation": "", "reason": "" },
    "strategy": { "diagnosis": "", "recommendation": "", "reason": "" }
  },
  "debate": [{ "expertId": "mind", "message": "전문가 대화 한 줄" }],
  "roadmap": [{ "title": "1단계: 제목", "desc": "이 단계에서 이 책을 읽어야 하는 이유" }]
}
top3의 bookId는 반드시 후보 목록에 있는 ID만 쓰세요.`;

// 간단한 메모리 기반 요청 제한 (Worker 인스턴스별 — 정밀 제한은 Cloudflare Rate limiting 규칙을 쓴다)
const hits = new Map();

function rateLimited(key, limit) {
  const now = Date.now();
  const windowStart = now - 60000;
  const list = (hits.get(key) || []).filter(t => t > windowStart);
  if (list.length >= limit) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  return false;
}

function corsHeaders(origin, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const headers = { 'Vary': 'Origin' };
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

function json(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(extraHeaders || {}) }
  });
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function validateBody(body) {
  if (!body || typeof body !== 'object') return '요청 본문이 비어 있습니다.';
  const candidates = Array.isArray(body.candidates) ? body.candidates : null;
  if (!candidates || candidates.length === 0) return '후보 도서가 없습니다.';
  if (candidates.length > MAX_CANDIDATES) return `후보 도서는 ${MAX_CANDIDATES}권까지만 받습니다.`;
  for (const c of candidates) {
    if (!c || !Number.isFinite(Number(c.id)) || !isNonEmptyString(c.title)) return '후보 도서 형식이 올바르지 않습니다.';
  }
  const p = body.profile;
  if (!p || typeof p !== 'object') return '프로파일이 없습니다.';
  if (!Array.isArray(p.interests)) return '관심사 목록이 없습니다.';
  return null;
}

function buildUserPrompt(profile, candidates) {
  const bookList = candidates
    .map(c => `- [ID: ${c.id}] ${c.title} (저자: ${c.author || '미상'}, 카테고리: ${c.category || '미분류'}, 핵심메시지: "${c.coreMessage || ''}")`)
    .join('\n');

  return `다음은 구독자 프로파일과 추천 후보 도서 ${candidates.length}권입니다.

[구독자 프로파일]
- 인생 단계: ${profile.lifeStage}
- 최근 감정: ${profile.emotion}
- 변화 욕구: ${profile.changeDesire}
- 관심사: ${(profile.interests || []).join(', ')}
- 읽기 스타일: ${profile.readingStyle}

[추천 후보 도서 목록]
${bookList}

위 후보 목록만 활용하여:
1. 패널 합의로 TOP 3 선정 (bookId로 매핑)
2. 전문가별 진단·추천·이유
3. 전문가 토론 4~5회차
4. 독서 로드맵 3단계`;
}

function extractJson(text) {
  const cleaned = String(text || '').replace(/```json/g, '').replace(/```/g, '').trim();
  return JSON.parse(cleaned);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/health') {
      return json({ ok: true }, 200, headers);
    }

    if (url.pathname !== '/analyze') {
      return json({ error: 'not_found' }, 404, headers);
    }
    if (request.method !== 'POST') {
      return json({ error: 'method_not_allowed' }, 405, headers);
    }

    // 출처 확인 (ALLOWED_ORIGINS 비어 있으면 교차 출처 요청 차단)
    if (!headers['Access-Control-Allow-Origin']) {
      return json({ error: 'origin_not_allowed' }, 403, headers);
    }

    const limit = Number(env.MAX_REQUESTS_PER_MIN || 10) || 10;
    if (rateLimited(origin, limit)) {
      return json({ error: 'rate_limited' }, 429, headers);
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return json({ error: 'body_too_large' }, 413, headers);
    }

    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: 'invalid_json' }, 400, headers);
    }

    const problem = validateBody(body);
    if (problem) {
      return json({ error: 'invalid_request', detail: problem }, 400, headers);
    }

    const apiKey = env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      // 키가 없으면 앱은 오프라인 모드로 돌아간다. 키 값은 절대 응답에 넣지 않는다.
      return json({ error: 'server_not_configured' }, 503, headers);
    }

    const model = env.MODEL || DEFAULT_MODEL;

    const apiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model,
        max_tokens: 3000,
        temperature: 0.5,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserPrompt(body.profile, body.candidates) }]
      })
    });

    if (!apiResponse.ok) {
      // 상태 코드만 돌려준다(키·원문 오류 메시지 노출 금지)
      return json({ error: 'upstream_error', status: apiResponse.status }, 502, headers);
    }

    const data = await apiResponse.json();
    const text = data && data.content && data.content[0] ? data.content[0].text : '';
    let result;
    try {
      result = extractJson(text);
    } catch {
      return json({ error: 'invalid_upstream_json' }, 502, headers);
    }

    return json(result, 200, headers);
  }
};
