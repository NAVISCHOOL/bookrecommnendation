// 5인 전문가 패널 — 서버 프록시를 통한 AI 분석 모듈
//
// 원칙: 브라우저에는 API 키를 두지 않는다.
//  - 키는 서버(프록시)의 환경변수(ANTHROPIC_API_KEY)에만 있다. (server/proxy-worker.js)
//  - 프록시 주소는 js/config.js 의 APP_CONFIG.proxyUrl 에서 읽는다. 비어 있으면 오프라인 모드.
//  - 프록시가 없거나 실패하면 app.js 가 오프라인 엔진(buildOfflineResult)으로 되돌아간다.

const OFFLINE_MODE_ERROR_CODE = 'OFFLINE_MODE';

class ExpertPanel {
  constructor(proxyUrl) {
    if (proxyUrl !== undefined && proxyUrl !== null) {
      this.proxyUrl = String(proxyUrl);
    } else if (typeof APP_CONFIG !== 'undefined' && APP_CONFIG && APP_CONFIG.proxyUrl) {
      this.proxyUrl = String(APP_CONFIG.proxyUrl);
    } else {
      this.proxyUrl = '';
    }
  }

  // AI 분석이 가능한 상태인가(프록시 주소만 확인한다 — 키는 서버가 갖는다)
  isOnlineMode() {
    return this.proxyUrl.trim().length > 0;
  }

  // 서버 프록시에 분석을 요청한다.
  async analyze(profile, candidateBooks) {
    if (!this.isOnlineMode()) {
      const err = new Error('프록시가 설정되지 않아 AI 분석을 쓸 수 없습니다.');
      err.code = OFFLINE_MODE_ERROR_CODE;
      throw err;
    }
    if (!Array.isArray(candidateBooks) || candidateBooks.length === 0) {
      throw new Error('분석할 후보 도서가 없습니다.');
    }

    const payload = {
      profile: {
        lifeStage: profile.lifeStage,
        emotion: profile.emotion,
        changeDesire: profile.changeDesire,
        interests: profile.interests || [],
        readingStyle: profile.readingStyle
      },
      candidates: candidateBooks.map(({ book }) => ({
        id: book.id,
        title: book.title,
        author: book.author,
        category: book.category,
        coreMessage: book.coreMessage
      }))
    };

    const response = await fetch(this.endpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`전문가 패널 서버 응답 오류 (HTTP ${response.status})`);
    }

    const data = await response.json();
    return sanitizePanelResult(data, payload.candidates);
  }

  endpoint() {
    return this.proxyUrl.replace(/\/+$/, '') + '/analyze';
  }
}

// 서버 응답 검증: 후보 목록에 없는 책 ID는 버린다(없는 책을 추천하지 않게).
function sanitizePanelResult(data, candidates) {
  if (!data || typeof data !== 'object') {
    throw new Error('전문가 패널 응답이 비어 있습니다.');
  }
  const knownIds = new Set(candidates.map(c => Number(c.id)));

  const top3 = (Array.isArray(data.top3) ? data.top3 : [])
    .map((item, idx) => ({
      bookId: Number(item && item.bookId),
      rank: Number(item && item.rank) || idx + 1,
      consensusReason: (item && item.consensusReason) || ''
    }))
    .filter(item => knownIds.has(item.bookId));

  if (top3.length === 0) {
    throw new Error('전문가 패널 응답에 쓸 수 있는 추천이 없습니다.');
  }

  const opinions = data.expertOpinions && typeof data.expertOpinions === 'object' ? data.expertOpinions : {};
  const expertOpinions = {};
  Object.keys(opinions).forEach(id => {
    const o = opinions[id] || {};
    expertOpinions[id] = {
      diagnosis: o.diagnosis || '',
      recommendation: o.recommendation || '',
      reason: o.reason || ''
    };
  });

  const debate = (Array.isArray(data.debate) ? data.debate : [])
    .filter(m => m && m.expertId && m.message)
    .map(m => ({ expertId: String(m.expertId), message: String(m.message) }));

  const roadmap = (Array.isArray(data.roadmap) ? data.roadmap : [])
    .filter(r => r && r.title)
    .map(r => ({ title: String(r.title), desc: String(r.desc || '') }));

  return {
    userTypeName: data.userTypeName || '탐구하는 독자',
    userTypeEmoji: data.userTypeEmoji || '🧭',
    source: 'ai',
    top3: top3,
    expertOpinions: expertOpinions,
    debate: debate,
    roadmap: roadmap
  };
}

// node에서 검사할 수 있게 내보낸다(브라우저에서는 무시됨)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ExpertPanel, sanitizePanelResult, OFFLINE_MODE_ERROR_CODE };
}
