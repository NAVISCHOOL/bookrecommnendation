// 오프라인 추천 엔진 — 서버도 API 키도 없이 결과를 만든다.
// 설문 프로파일 + 1차 추천 후보(Recommender 결과)로 TOP3·전문가 의견·토론·로드맵을 조립한다.
// 이 파일은 DOM을 건드리지 않는다(브라우저·node 양쪽에서 검사할 수 있게).

// 설문 답변 ID → 사람이 읽는 이름. 설문 정의(SURVEY_STEPS)에서 찾고, 없으면 ID를 그대로 쓴다.
function resolveProfileLabels(profile) {
  const findStep = (id) => (typeof SURVEY_STEPS !== 'undefined' ? SURVEY_STEPS.find(s => s.id === id) : null);
  const labelOf = (stepId, optionId) => {
    const step = findStep(stepId);
    const option = step && step.options ? step.options.find(o => o.id === optionId) : null;
    return option && option.label ? option.label : optionId;
  };

  return {
    lifeStage: labelOf(1, profile.lifeStage),
    emotion: labelOf(2, profile.emotion),
    changeDesire: labelOf(3, profile.changeDesire),
    readingStyle: labelOf(5, profile.readingStyle),
    interests: (profile.interests || []).map(id => labelOf(4, id))
  };
}

// 전문가별 오프라인 진단·토론 문장 틀
const OFFLINE_EXPERT_VOICE = {
  mind: {
    name: 'Dr. 마음',
    diagnosis: (p) => `지금은 "${p.emotion}" 상태에 가깝습니다. 그 마음을 먼저 인정하는 것이 출발점입니다.`,
    debate: (first, second) => `먼저 「${first}」으로 마음을 가라앉히고, 「${second}」은 그다음에 읽는 편이 좋겠습니다.`
  },
  growth: {
    name: 'Coach 성장',
    diagnosis: (p) => `"${p.changeDesire}"를 원한다면 오늘 할 수 있는 한 가지 행동으로 쪼개야 합니다.`,
    debate: (first) => `마음만 편해지고 끝나면 변화는 없습니다. 「${first}」에서 바로 실행할 항목 하나를 뽑아야 합니다.`
  },
  research: {
    name: 'Dr. 리서치',
    diagnosis: () => `주장의 근거를 확인하며 읽는 습관이 필요합니다. 데이터가 있는 책을 우선하세요.`,
    debate: (first) => `「${first}」의 주장은 근거 수준을 함께 보세요. 연구 기반 부분과 경험담 부분을 나눠 읽으면 좋습니다.`
  },
  humanities: {
    name: 'Prof. 인문',
    diagnosis: (p) => `${p.lifeStage} 시기는 오래된 지혜가 오히려 실용적일 때입니다.`,
    debate: (first) => `「${first}」은 시대를 넘는 질문을 던집니다. 서두르지 말고 한 문장씩 곱씹어 읽으시길 권합니다.`
  },
  strategy: {
    name: 'Mr. 전략',
    diagnosis: () => `읽는 시간도 자원입니다. 목표에 가장 가까운 책부터 읽어야 합니다.`,
    debate: (second) => `시간 대비 효과로 보면 「${second}」을 먼저 읽는 편이 낫습니다. 순서를 바꾸는 것도 전략입니다.`
  }
};

// 오프라인 결과 조립 (API 없을 때)
// candidateBooks: [{ book, score }, ...] 형태 (Recommender.getRecommendations 결과)
function buildOfflineResult(candidateBooks, profile, recommender) {
  if (!Array.isArray(candidateBooks) || candidateBooks.length === 0) {
    throw new Error('추천 후보가 없어 오프라인 결과를 만들 수 없습니다.');
  }

  const labels = resolveProfileLabels(profile);
  const bookAt = (i) => candidateBooks[Math.min(i, candidateBooks.length - 1)].book;
  const first = bookAt(0);
  const second = bookAt(1);
  const third = bookAt(2);

  const top3 = candidateBooks.slice(0, 3).map((c, i) => ({
    bookId: c.book.id,
    rank: i + 1,
    consensusReason: `「${c.book.title}」은 지금의 "${labels.emotion}" 상태에서 "${labels.changeDesire}"로 가는 데 가장 균형 잡힌 선택입니다.`
  }));

  const expertOpinions = {};
  const debate = [];
  const expertIds = ['mind', 'growth', 'research', 'humanities', 'strategy'];

  expertIds.forEach((expertId, idx) => {
    const voice = OFFLINE_EXPERT_VOICE[expertId];
    const picksFirst = idx % 2 === 0;
    const picked = picksFirst ? first : second;
    const reason = (recommender && typeof recommender.getFallbackComment === 'function')
      ? recommender.getFallbackComment(expertId, picked, profile)
      : '';

    expertOpinions[expertId] = {
      diagnosis: voice.diagnosis(labels),
      recommendation: picked.title,
      reason: reason
    };

    debate.push({
      expertId: expertId,
      message: voice.debate(first.title, second.title)
    });
  });

  const roadmap = [
    { title: '1단계: 중심 잡기', desc: `먼저 「${first.title}」을 통해 지금의 "${labels.emotion}" 상태를 정리합니다. 하루 10분, 2주.` },
    { title: '2단계: 실천과 습관', desc: `이어서 「${second.title}」으로 "${labels.changeDesire}"를 행동으로 옮깁니다. 실행 항목 3개를 뽑아 4주간 반복.` },
    { title: '3단계: 확장', desc: `마지막으로 「${third.title}」으로 시야를 넓혀 균형을 잡습니다. 읽은 내용을 한 편의 글로 정리.` }
  ];

  return {
    userTypeName: '차분히 실행하는 독자',
    userTypeEmoji: '🌱',
    source: 'offline',
    top3: top3,
    expertOpinions: expertOpinions,
    debate: debate,
    roadmap: roadmap
  };
}

// node에서 검사할 수 있게 내보낸다(브라우저에서는 무시됨)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildOfflineResult, resolveProfileLabels, OFFLINE_EXPERT_VOICE };
}
