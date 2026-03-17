// 5단계 심층 프로파일링 설문 시스템 (천지인행 카테고리 적용)

const SURVEY_STEPS = [
  {
    id: 1,
    title: "인생 단계",
    subtitle: "지금 어떤 시기에 있나요?",
    icon: "🌱",
    options: [
      { id: "transition", label: "전환기", desc: "새로운 시작을 앞두고 있어요", emoji: "🔄", weights: { emotionTags: ["각성", "동기부여"], transformType: ["영감", "실천가이드"] } },
      { id: "growth", label: "성장기", desc: "열심히 나아가고 있어요", emoji: "📈", weights: { emotionTags: ["동기부여", "각성"], transformType: ["실천가이드", "과학적접근"] } },
      { id: "stability", label: "안정기", desc: "안정적이지만 깊이를 원해요", emoji: "🏡", weights: { emotionTags: ["영감", "평온"], transformType: ["내면탐구", "과학적접근"] } },
      { id: "recovery", label: "회복기", desc: "힘든 시기를 보내고 있어요", emoji: "🌧️", weights: { emotionTags: ["치유", "위로"], transformType: ["내면탐구", "영감"] } },
      { id: "exploration", label: "탐색기", desc: "방향을 찾고 있어요", emoji: "🧭", weights: { emotionTags: ["영감", "각성"], transformType: ["영감", "내면탐구"] } }
    ]
  },
  {
    id: 2,
    title: "감정 상태",
    subtitle: "요즘 가장 많이 느끼는 감정은?",
    icon: "💭",
    options: [
      { id: "anxious", label: "불안·걱정", desc: "미래가 걱정되고 마음이 불안해요", emoji: "😰", weights: { emotionTags: ["치유", "평온"], categories: ["마음 공부 (天)"] } },
      { id: "tired", label: "지침·무기력", desc: "에너지가 바닥나 힘이 없어요", emoji: "😔", weights: { emotionTags: ["위로", "동기부여"], categories: ["마음 공부 (天)", "실행 공부 (行)"] } },
      { id: "motivated", label: "의욕·열정", desc: "뭔가 해내고 싶은 열정이 있어요", emoji: "🔥", weights: { emotionTags: ["동기부여", "각성"], categories: ["돈 공부 (地)", "실행 공부 (行)"] } },
      { id: "peaceful", label: "평온·안정", desc: "마음이 차분하고 여유가 있어요", emoji: "😌", weights: { emotionTags: ["영감", "평온"], categories: ["마음 공부 (天)"] } },
      { id: "confused", label: "혼란·방황", desc: "무엇을 해야 할지 모르겠어요", emoji: "🌀", weights: { emotionTags: ["각성", "영감"], categories: ["마음 공부 (天)", "돈 공부 (地)"] } },
      { id: "angry", label: "분노·답답", desc: "억울하거나 화가 나는 일이 있어요", emoji: "😤", weights: { emotionTags: ["치유", "각성"], categories: ["마음 공부 (天)", "사람 공부 (人)"] } }
    ]
  },
  {
    id: 3,
    title: "변화 욕구",
    subtitle: "책을 통해 어떤 변화를 원하시나요?",
    icon: "✨",
    options: [
      { id: "inner", label: "내면의 평화", desc: "마음의 안정과 자기 이해", emoji: "🧘", weights: { transformType: ["내면탐구"], expertBoost: ["mind", "humanities"] } },
      { id: "action", label: "실천과 변화", desc: "구체적 행동과 습관 개선", emoji: "🎯", weights: { transformType: ["실천가이드"], expertBoost: ["growth", "strategy"] } },
      { id: "knowledge", label: "지식และ 이해", desc: "세상을 더 깊이 이해하고 싶어요", emoji: "📚", weights: { transformType: ["과학적접근"], expertBoost: ["research", "humanities"] } },
      { id: "inspiration", label: "영감과 동기", desc: "새로운 관점과 에너지를 얻고 싶어요", emoji: "💡", weights: { transformType: ["영감"], expertBoost: ["humanities", "growth"] } }
    ]
  },
  {
    id: 4,
    title: "관심 분야",
    subtitle: "지금 가장 끌리는 공부는? (천지인행)",
    icon: "🎯",
    multiple: true,
    maxSelect: 2,
    options: [
      { id: "mind", label: "마음 공부 (天)", desc: "명상·치유·영적성장", emoji: "🧘", weights: { categories: ["마음 공부 (天)"] } },
      { id: "money", label: "돈 공부 (地)", desc: "경제·투자·성공·행운", emoji: "💰", weights: { categories: ["돈 공부 (地)"] } },
      { id: "people", label: "사람 공부 (人)", desc: "심리·관계·인문·철학", emoji: "🤝", weights: { categories: ["사람 공부 (人)"] } },
      { id: "action", label: "실행 공부 (行)", desc: "자기계발·건강·습관·코칭", emoji: "🏃", weights: { categories: ["실행 공부 (行)"] } }
    ]
  },
  {
    id: 5,
    title: "독서 스타일",
    subtitle: "어떤 종류의 책을 좋아하시나요?",
    icon: "📖",
    options: [
      { id: "easy", label: "쉽고 가볍게", desc: "부담 없이 읽을 수 있는 책", emoji: "🌸", weights: { difficulty: [1, 2] } },
      { id: "moderate", label: "적당한 깊이", desc: "생각을 자극하는 중간 수준", emoji: "📘", weights: { difficulty: [2, 3] } },
      { id: "deep", label: "깊고 전문적", desc: "전문적이고 깊이 탐구하는 책", emoji: "📕", weights: { difficulty: [4, 5] } },
      { id: "practical", label: "실용적·행동 중심", desc: "바로 실천할 수 있는 책", emoji: "⚡", weights: { transformType: ["실천가이드"], difficulty: [2, 3] } }
    ]
  }
];

class SurveyManager {
  constructor() {
    this.currentStep = 0;
    this.answers = {};
  }

  getCurrentStep() {
    return SURVEY_STEPS[this.currentStep];
  }

  getTotalSteps() {
    return SURVEY_STEPS.length;
  }

  getProgress() {
    return ((this.currentStep) / SURVEY_STEPS.length) * 100;
  }

  selectAnswer(stepId, answerId) {
    const step = SURVEY_STEPS.find(s => s.id === stepId);
    if (!step) return;

    if (step.multiple) {
      if (!this.answers[stepId]) this.answers[stepId] = [];
      const idx = this.answers[stepId].indexOf(answerId);
      if (idx >= 0) {
        this.answers[stepId].splice(idx, 1);
      } else if (this.answers[stepId].length < (step.maxSelect || 3)) {
        this.answers[stepId].push(answerId);
      }
    } else {
      this.answers[stepId] = answerId;
    }
  }

  isAnswered(stepId) {
    const answer = this.answers[stepId];
    if (Array.isArray(answer)) return answer.length > 0;
    return !!answer;
  }

  canProceed() {
    const step = this.getCurrentStep();
    return this.isAnswered(step.id);
  }

  nextStep() {
    if (this.currentStep < SURVEY_STEPS.length - 1) {
      this.currentStep++;
      return true;
    }
    return false;
  }

  prevStep() {
    if (this.currentStep > 0) {
      this.currentStep--;
      return true;
    }
    return false;
  }

  isComplete() {
    return SURVEY_STEPS.every(step => this.isAnswered(step.id));
  }

  getProfile() {
    const profile = {
      lifeStage: this.answers[1],
      emotion: this.answers[2],
      changeDesire: this.answers[3],
      interests: this.answers[4] || [],
      readingStyle: this.answers[5],
      raw: { ...this.answers }
    };
    return profile;
  }

  reset() {
    this.currentStep = 0;
    this.answers = {};
  }
}

// SURVEY_STEPS, SurveyManager are global
