// UI 렌더링 컨트롤러
// EXPERTS, CATEGORIES, BOOKS are loaded from data.js

class UIManager {
  constructor() {
    this.screens = ['landing-screen', 'survey-screen', 'analyzing-screen', 'result-screen'];
  }

  showScreen(screenId) {
    this.screens.forEach(id => {
      document.getElementById(id).classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
    document.getElementById(screenId).scrollTop = 0;
  }

  // 📝 설문 단계 렌더링
  renderSurveyStep(step) {
    const container = document.getElementById('survey-content');
    if (!container) return;

    let html = `
      <div class="survey-step-header animate-fade-in">
        <div class="icon">${step.icon}</div>
        <h2>${step.title}</h2>
        <p class="subtitle">${step.subtitle}</p>
      </div>
      <div class="option-grid">
    `;

    step.options.forEach(opt => {
      html += `
        <div class="option-card" data-step-id="${step.id}" data-opt-id="${opt.id}">
          <div class="emoji">${opt.emoji}</div>
          <div class="info">
            <h4>${opt.label}</h4>
            <p>${opt.desc}</p>
          </div>
        </div>
      `;
    });

    html += `</div>`;
    container.innerHTML = html;

    // 단계 표시기 업데이트
    document.getElementById('step-indicator').textContent = `${step.id} / 5`;
    
    // 프로그레스 바는 호출하는 쪽에서 업데이트하게 함
  }

  // 🎯 결과 화면 렌더링 (전체)
  // mode: 'offline' = 오프라인 추천 모드, 'ai' = 서버 프록시를 통한 AI 패널 분석
  renderResults(resultData, profile, recommendationList, mode = 'offline') {
    // 0. 동작 모드 안내(오프라인/AI)
    this.renderModeNotice(mode);

    // 1. 헤더 업데이트
    document.getElementById('user-type-emoji').textContent = resultData.userTypeEmoji || "🧭";
    document.getElementById('user-type-name').textContent = resultData.userTypeName || "탐구하는 치유자";

    // 2. TOP 3 렌더링
    this.renderTop3(resultData.top3);

    // 3. 전문가 개별 코멘트 렌더링
    this.renderExpertComments(resultData.expertOpinions);

    // 4. 전문가 토론 뷰 렌더링
    this.renderDebate(resultData.debate);

    // 5. 독서 로드맵 렌더링
    this.renderRoadmap(resultData.roadmap);

    // 6. 영상 큐레이션 렌더링 (TOP 3 + 추가 도서)
    this.renderVideos(resultData.top3);
  }

  // 동작 모드 안내 — 같은 문구를 랜딩과 결과 화면 두 곳에 보여 준다
  renderModeNotice(mode = 'offline') {
    const isAi = mode === 'ai';
    const text = isAi
      ? (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.aiNotice ? APP_CONFIG.aiNotice : '5인 전문가 AI 패널이 분석한 결과입니다.')
      : (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.offlineNotice ? APP_CONFIG.offlineNotice : '오프라인 추천 모드로 동작 중입니다.');

    document.querySelectorAll('[data-mode-notice]').forEach(el => {
      el.textContent = text;
      el.classList.toggle('is-ai', isAi);
      el.hidden = false;
    });
  }

  renderTop3(top3) {
    const container = document.getElementById('top-recommendations');
    if (!container) return;

    let html = '';
    
    top3.forEach((item, index) => {
      const bookId = item.bookId || Number(item.id);
      const book = BOOKS.find(b => b.id === Number(bookId));
      if (!book) return;

      const category = CATEGORIES[book.category] || { color: '#7C3AED' };

      html += `
        <div class="book-card" data-book-id="${book.id}">
          <div class="book-rank">${index + 1}</div>
          <div class="book-cover">${book.coverEmoji || '📚'}</div>
          <div class="book-info">
            <h4>${book.title}</h4>
            <p class="author">${book.author}</p>
            <p class="reason"><i class="fa-solid fa-quote-left"></i> ${item.consensusReason || "패널 추천의 합의 의견"}</p>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  renderExpertComments(opinions) {
    const container = document.getElementById('expert-comments');
    if (!container) return;

    let html = '';
    
    // opinions 가 객체 형태 { mind: {}, growth: {} } 일 때 순회
    for (const [expertId, opinion] of Object.entries(opinions)) {
      const expert = EXPERTS.find(e => e.id === expertId);
      if (!expert) continue;

      html += `
        <div class="expert-comment-card" style="--color: ${expert.color}">
          <div class="avatar">${expert.emoji}</div>
          <div class="comment-body">
            <div class="expert-meta">
              <h4>${expert.name}</h4>
              <span>${expert.title}</span>
            </div>
            <p class="diagnosis">“${opinion.diagnosis || "상황 진단 코멘트"}”</p>
            <p class="recommendation">
              <strong>💡 추천:</strong> 「${opinion.recommendation || "추천 도서"}」 
              ${opinion.reason || "이유 코멘트"}
            </p>
          </div>
        </div>
      `;
    }

    container.innerHTML = html;
  }

  renderDebate(debate) {
    const container = document.getElementById('debate-container');
    if (!container) return;

    let html = '';
    debate.forEach((msg, idx) => {
        const expert = EXPERTS.find(e => e.id === msg.expertId);
        const emoji = expert ? expert.emoji : "👤";
        const name = expert ? expert.name : "전문가";

        html += `
          <div class="chat-bubble left animate-fade-in" style="animation-delay: ${idx * 0.2}s">
            <div class="char-icon">${emoji}</div>
            <div class="message-content">
              <span class="expert-name">${name}</span>
              ${msg.message}
            </div>
          </div>
        `;
    });

    container.innerHTML = html;
  }

  renderRoadmap(roadmap) {
    const container = document.getElementById('roadmap-timeline');
    if (!container) return;

    let html = '';
    roadmap.forEach(item => {
        html += `
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-content">
              <h4>${item.title}</h4>
              <p class="desc">${item.desc}</p>
            </div>
          </div>
        `;
    });

    container.innerHTML = html;
  }

  renderVideos(top3) {
    const container = document.getElementById('video-grid');
    if (!container) return;

    let html = '';
    
    top3.forEach(item => {
        const bookId = item.bookId || Number(item.id);
        const book = BOOKS.find(b => b.id === Number(bookId));
        if (!book) return;

        html += `
          <div class="video-card">
            <div class="video-thumb">
              <i class="fa-brands fa-youtube play-btn"></i>
            </div>
            <div class="video-info">
              <span class="book-tag">${book.title}</span>
              <h4>[책추남] ${book.title} 핵심 인사이트 요약 및 추천</h4>
              <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(book.youtubeKeyword || '책추남 ' + book.title)}" target="_blank" class="btn-youtube">
                 <i class="fa-brands fa-youtube"></i> 유튜브에서 영상 보기
              </a>
            </div>
          </div>
        `;
    });

    container.innerHTML = html;
  }

  // 모달 제어
  openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
  }

  closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
  }
}

// UIManager is global
