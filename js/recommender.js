// 로컬 추천 알고리즘 (1차 필터)
// BOOKS, CATEGORIES, SURVEY_STEPS are loaded from other script files

class Recommender {
  constructor() {
    this.books = BOOKS;
  }

  // 사용자 프로파일을 기반으로 1차 추천 후보 선정
  getRecommendations(profile, topN = 10) {
    const scoredBooks = this.books.map(book => {
      const score = this.calculateScore(book, profile);
      return { book, score };
    });

    scoredBooks.sort((a, b) => b.score - a.score);
    return scoredBooks.slice(0, topN);
  }

  calculateScore(book, profile) {
    let score = 0;

    // 1. 감정 태그 매칭 (가중치: 25%)
    score += this.emotionScore(book, profile) * 25;

    // 2. 변화 욕구 → 변환 유형 매칭 (가중치: 20%)
    score += this.transformScore(book, profile) * 20;

    // 3. 관심 분야 → 카테고리 매칭 (가중치: 25%)
    score += this.categoryScore(book, profile) * 25;

    // 4. 독서 스타일 → 난이도 매칭 (가중치: 15%)
    score += this.difficultyScore(book, profile) * 15;

    // 5. 인생 단계 매칭 (가중치: 15%)
    score += this.lifeStageScore(book, profile) * 15;

    return score;
  }

  emotionScore(book, profile) {
    const emotionStep = SURVEY_STEPS.find(s => s.id === 2);
    const selected = emotionStep?.options.find(o => o.id === profile.emotion);
    if (!selected) return 0;

    const targetEmotions = selected.weights.emotionTags || [];
    const matches = book.emotionTags.filter(t => targetEmotions.includes(t));
    return matches.length / Math.max(targetEmotions.length, 1);
  }

  transformScore(book, profile) {
    const changeStep = SURVEY_STEPS.find(s => s.id === 3);
    const selected = changeStep?.options.find(o => o.id === profile.changeDesire);
    if (!selected) return 0;

    const targetTypes = selected.weights.transformType || [];
    return targetTypes.includes(book.transformType) ? 1 : 0;
  }

  categoryScore(book, profile) {
    if (!profile.interests || profile.interests.length === 0) return 0;

    const interestStep = SURVEY_STEPS.find(s => s.id === 4);
    const targetCategories = [];
    profile.interests.forEach(intId => {
      const opt = interestStep?.options.find(o => o.id === intId);
      if (opt?.weights?.categories) {
        targetCategories.push(...opt.weights.categories);
      }
    });

    return targetCategories.includes(book.category) ? 1 : 0.1;
  }

  difficultyScore(book, profile) {
    const styleStep = SURVEY_STEPS.find(s => s.id === 5);
    const selected = styleStep?.options.find(o => o.id === profile.readingStyle);
    if (!selected) return 0;

    const targetDiff = selected.weights.difficulty || [2, 3];
    if (targetDiff.includes(book.difficulty)) return 1;
    
    const minDiff = Math.min(...targetDiff);
    const maxDiff = Math.max(...targetDiff);
    const distance = Math.min(
      Math.abs(book.difficulty - minDiff),
      Math.abs(book.difficulty - maxDiff)
    );
    return Math.max(0, 1 - distance * 0.3);
  }

  lifeStageScore(book, profile) {
    const lifeStep = SURVEY_STEPS.find(s => s.id === 1);
    const selected = lifeStep?.options.find(o => o.id === profile.lifeStage);
    if (!selected) return 0;

    const targetEmotions = selected.weights.emotionTags || [];
    const targetTransforms = selected.weights.transformType || [];

    let emotionMatch = book.emotionTags.filter(t => targetEmotions.includes(t)).length;
    let transformMatch = targetTransforms.includes(book.transformType) ? 1 : 0;

    return (emotionMatch / Math.max(targetEmotions.length, 1) + transformMatch) / 2;
  }

  // Fallback 전문가 코멘트 생성 (API 없을 때)
  generateFallbackExpertComments(book, profile) {
    const comments = {
      mind: this.getFallbackComment('mind', book, profile),
      growth: this.getFallbackComment('growth', book, profile),
      research: this.getFallbackComment('research', book, profile),
      humanities: this.getFallbackComment('humanities', book, profile),
      strategy: this.getFallbackComment('strategy', book, profile)
    };
    return comments;
  }

  getFallbackComment(expertId, book, profile) {
    const relevance = book.expertRelevance[expertId];
    
    const templates = {
      mind: {
        high: `이 책은 내면의 평화를 찾는 데 깊은 도움을 줄 것입니다. "${book.coreMessage}" — 이 핵심 메시지가 당신의 마음에 직접적인 치유를 가져다줄 것입니다.`,
        medium: `심리적 관점에서 이 책은 자기 이해를 넓히는 데 기여합니다. ${book.title}의 통찰이 내면의 성장을 촉진할 것입니다.`,
        low: `직접적인 심리 치유서는 아니지만, 이 분야의 지식도 마음의 여유에 도움이 됩니다.`
      },
      growth: {
        high: `실천과 변화를 이끄는 강력한 책입니다! ${book.title}에서 제시하는 방법론을 일상에 적용하면 확실한 변화를 체감하실 겁니다.`,
        medium: `성장의 관점에서 유용한 인사이트를 얻을 수 있습니다. 핵심 메시지를 실천 항목으로 전환해보세요.`,
        low: `자기계발 도서는 아니지만, 다양한 관점의 간접적 성장도 중요합니다.`
      },
      research: {
        high: `과학적 근거가 탄탄한 책입니다. 연구 데이터에 기반한 주장들이 신뢰를 줍니다. 특히 ${book.tags[0] || '핵심'} 분야의 최신 연구 결과가 반영되어 있습니다.`,
        medium: `일부 과학적 뒷받침이 있는 내용입니다. 주장에 대한 근거를 확인하면서 읽으면 더 유익합니다.`,
        low: `과학적 접근보다는 경험과 지혜에 기반한 책입니다. 보완적으로 관련 연구를 찾아보시면 좋겠습니다.`
      },
      humanities: {
        high: `시대를 초월한 지혜가 담긴 깊이 있는 책입니다. "${book.coreMessage}" — 이 메시지는 인류의 오랜 지혜와 맥을 같이 합니다.`,
        medium: `인문학적 관점에서 의미 있는 통찰을 제공합니다. 저자의 사유를 깊이 읽어보시기를 권합니다.`,
        low: `실용적 내용이 중심이지만, 인문학적 사유를 더하면 더 깊은 이해가 가능합니다.`
      },
      strategy: {
        high: `성공과 성과 관점에서 매우 실용적인 책입니다. 바로 적용 가능한 전략을 얻을 수 있으며, 현실적인 결과를 기대하셔도 좋습니다.`,
        medium: `전략적 관점에서 부분적으로 활용할 수 있습니다. 핵심 아이디어를 실질적 액션 플랜으로 연결해보세요.`,
        low: `비즈니스/전략 서적은 아니지만, 큰 그림에서 보면 내면의 안정이 궁극적 성과로 이어집니다.`
      }
    };

    const level = relevance >= 4 ? 'high' : relevance >= 2 ? 'medium' : 'low';
    return templates[expertId]?.[level] || '';
  }
}

// Recommender is global
