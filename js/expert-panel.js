// 슈퍼 클로드 전문가 패널 모듈 (Claude API 연동)
// EXPERTS is loaded from data.js

class ExpertPanel {
  constructor() {
    this.apiKey = localStorage.getItem('claude_api_key') || '';
  }

  setApiKey(key) {
    this.apiKey = key;
    localStorage.setItem('claude_api_key', key);
  }

  hasApiKey() {
    return !!this.apiKey && this.apiKey.startsWith('sk-');
  }

  // Claude API 호출
  async analyzeWithSuperClaude(profile, candidateBooks) {
    if (!this.hasApiKey()) {
      throw new Error("API 키가 설정되지 않았습니다.");
    }

    const prompt = this.generatePrompt(profile, candidateBooks);

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': this.apiKey,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true' // 브라우저 호출 허용
            },
            body: JSON.stringify({
                model: "claude-3-haiku-20240307", // 속도와 비용을 위해 Haiku 사용
                max_tokens: 3000,
                temperature: 0.5,
                system: `당신은 세계 최고의 도서 전문가 패널 시뮬레이터입니다. 
아래 정의된 5명의 전문가 페르소나를 완벽히 연기하여, 구독자 프로파일과 추천 후보 도서를 분석하고 상호작용하는 결과를 제공해야 합니다.

[전문가 패널]
1. Dr. 마음 (🧘): 심리학·명상·치유 전문. 감정 상태 진단 및 내면의 평화/치유 관점.
2. Coach 성장 (💪): 자기계발·행동 전문. 실천적 변화, 습관, 목표달성 관점.
3. Dr. 리서치 (🔬): 과학·건강·뇌과학 전문. 근거 기반, 데이터, 신체 건강 관점.
4. Prof. 인문 (📖): 철학·영성·인문학 전문. 깊은 통찰, 삶의 의미, 지혜 관점.
5. Mr. 전략 (💰): 경제·투자·성공학 전문. 현실적 성과, 전략, 부와 성공 관점.

반드시 다음 JSON 구조로만 응답하세요. 백틱(\`\`\`)이나 다른 텍스트를 포함하지 마세요.
{
  "userTypeName": "사용자의 독서 성향을 대표하는 멋진 이름 (예: 탐구하는 치유자)",
  "userTypeEmoji": "관련된 이모지",
  "top3": [
    { "bookId": 1, "rank": 1, "consensusReason": "전체 패널의 합의로 선정한 이유 한 줄" }
  ],
  "expertOpinions": {
    "mind": { "diagnosis": "Dr.마음의 상황 진단", "recommendation": "책제목", "reason": "추천 이유" },
    "growth": { "diagnosis": "...", "recommendation": "...", "reason": "..." },
    "research": { "diagnosis": "...", "recommendation": "...", "reason": "..." },
    "humanities": { "diagnosis": "...", "recommendation": "...", "reason": "..." },
    "strategy": { "diagnosis": "...", "recommendation": "...", "reason": "..." }
  },
  "debate": [
    { "expertId": "mind", "message": "채팅 스타일의 대화 내용. 다른 전문가 의견에 대한 보완이나 첫 의견 제시." }
  ],
  "roadmap": [
    { "title": "1단계: 제목", "desc": "이 단계에서 이 책을 읽어야 하는 구체적인 이유 시각적 타임라인용" }
  ]
}`,
                messages: [
                    { role: "user", content: prompt }
                ]
            })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || "API 호출 실패");
        }

        const data = await response.json();
        const contentText = data.content[0].text;
        
        // JSON 파싱 (가끔 백틱이 포함될 수 있으므로 전처리)
        const jsonStr = contentText.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(jsonStr);

    } catch (error) {
        console.error("Super Claude Error:", error);
        throw error;
    }
  }

  // 프롬프트 생성용 도우미
  generatePrompt(profile, candidateBooks) {
      const bookListStr = candidateBooks.map(c => 
          `- [ID: ${c.book.id}] ${c.book.title} (저자: ${c.book.author}, 카테고리: ${c.book.category}, 핵심메시지: "${c.book.coreMessage}")`
      ).join('\n');

      return `다음은 구독자의 프로파일과 추천할 만한 도서 후보 10권입니다.

[구독자 프로파일]
- 인생 단계: ${profile.lifeStage}단계
- 최근 감정: ${profile.emotion} 상태
- 변화 욕구: ${profile.changeDesire}
- 관심사: ${profile.interests.join(', ')}
- 읽기 스타일: ${profile.readingStyle}

[추천 후보 도서 목록]
${bookListStr}

위 후보 목록에서만 활용하여:
1. 전체 합의로 TOP 3 도서 선정 (ID로 매핑)
2. 각 전문가별 개별 진단 및 추천 (ID로 매핑)
3. 전문가들이 서로 의견을 주고받는 4-5회차의 '토론 엿보기' 대화 생성 (Dr. 마음부터 시작하여 의견 보완)
4. 최종 독서 로드맵 3단계 구성 (타임라인용)`;
  }
}

// ExpertPanel is global
