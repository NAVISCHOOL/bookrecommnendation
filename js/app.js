// 메인 앱 컨트롤러
// All classes (SurveyManager, Recommender, ExpertPanel, UIManager) are loaded from other script files

document.addEventListener('DOMContentLoaded', () => {
    const survey = new SurveyManager();
    const recommender = new Recommender();
    const expertPanel = new ExpertPanel();
    const ui = new UIManager();

    // 1. 이벤트 바인딩
    document.getElementById('btn-start').addEventListener('click', () => {
        survey.reset();
        ui.showScreen('survey-screen');
        renderStep();
    });

    document.querySelectorAll('.btn-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) modal.classList.remove('active');
        });
    });

    // 동작 모드 안내 (오프라인 추천 / AI 패널)
    ui.renderModeNotice(expertPanel.isOnlineMode() ? 'ai' : 'offline');

    document.getElementById('btn-prev-step').addEventListener('click', () => {
        if (survey.prevStep()) {
            renderStep();
        } else {
            ui.showScreen('landing-screen');
        }
    });

    document.getElementById('btn-next-step').addEventListener('click', () => {
        if (survey.nextStep()) {
            renderStep();
        } else {
            // 설문 완료 -> 분석 중 화면
            ui.showScreen('analyzing-screen');
            startAnalysis();
        }
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
        survey.reset();
        ui.showScreen('landing-screen');
    });

    // 탭 메뉴 전환
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const target = btn.getAttribute('data-target');
            
            // 기존 서브 탭 비활성화
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            // 현재 탭 활성화
            btn.classList.add('active');
            document.getElementById(target).classList.add('active');
        });
    });

    // 📝 설문 단계 렌더링 도우미
    function renderStep() {
        const step = survey.getCurrentStep();
        ui.renderSurveyStep(step);

        // 이전 선택값 복원
        const answer = survey.answers[step.id];
        if (answer) {
            if (Array.isArray(answer)) {
                answer.forEach(id => {
                    document.querySelector(`[data-opt-id="${id}"]`)?.classList.add('selected');
                });
            } else {
                document.querySelector(`[data-opt-id="${answer}"]`)?.classList.add('selected');
            }
        }

        // 프로그레스 바 업데이트
        document.getElementById('progress-bar').style.width = `${survey.getProgress()}%`;
        
        // 버튼 텍스트 변경 (마지막 단계)
        const nextBtn = document.getElementById('btn-next-step');
        if (survey.currentStep === survey.getTotalSteps() - 1) {
            nextBtn.innerHTML = '결과 보기 <i class="fa-solid fa-check"></i>';
        } else {
            nextBtn.innerHTML = '다음 단계 <i class="fa-solid fa-arrow-right"></i>';
        }

        // 이벤트 다시 바인딩 (동적 생성되므로)
        document.querySelectorAll('.option-card').forEach(card => {
            card.addEventListener('click', () => {
                const stepId = Number(card.getAttribute('data-step-id'));
                const optId = card.getAttribute('data-opt-id');

                survey.selectAnswer(stepId, optId);

                // UI 갱신 (단일 선택일 때만 하이라이트 전환)
                const currentStepObj = survey.getCurrentStep();
                if (!currentStepObj.multiple) {
                    document.querySelectorAll('.option-card').forEach(c => c.classList.remove('selected'));
                    card.classList.add('selected');
                    
                    // 단일 선택이면 바로 다음으로 넘어가게 해도 됨 (딜레이)
                    setTimeout(() => {
                        document.getElementById('btn-next-step').click();
                    }, 300);
                } else {
                    card.classList.toggle('selected');
                }

                nextBtn.disabled = !survey.canProceed();
            });
        });

        nextBtn.disabled = !survey.canProceed();
    }

    // 🔄 분석 시작 도우미
    async function startAnalysis() {
        const profile = survey.getProfile();
        const candidateBooks = recommender.getRecommendations(profile, 10); // 상위 10권

        // 로딩 텍스트 애니메이션
        const statusItems = document.querySelectorAll('.status-item');
        let statusIdx = 0;
        const statusInterval = setInterval(() => {
            statusItems.forEach(i => i.classList.remove('active'));
            if (statusIdx < statusItems.length) {
                statusItems[statusIdx].classList.add('active');
                statusIdx++;
            } else {
                clearInterval(statusInterval);
            }
        }, 1500);

        try {
            let resultData;
            let mode = 'offline';

            if (expertPanel.isOnlineMode()) {
                // 서버 프록시를 통한 AI 분석 (키는 서버에만 있다)
                console.log("AI 전문가 패널 분석 요청 중...");
                resultData = await expertPanel.analyze(profile, candidateBooks);
                mode = 'ai';
            } else {
                // 오프라인 추천 모드 (키·서버·비용 0원)
                console.log("오프라인 추천 모드로 결과를 만듭니다.");
                resultData = buildOfflineResult(candidateBooks, profile, recommender);
            }

            // 분석 완료 후 렌더링
            setTimeout(() => {
                clearInterval(statusInterval);
                ui.renderResults(resultData, profile, candidateBooks, mode);
                ui.showScreen('result-screen');
            }, 3000); // 로딩 시각적 효과를 위해 최소 3초 지연

        } catch (error) {
            console.error("Analysis Failed:", error);
            // AI 분석이 실패해도 추천은 나온다 — 오프라인 모드로 되돌아간다.
            const fallbackData = buildOfflineResult(candidateBooks, profile, recommender);
            setTimeout(() => {
                clearInterval(statusInterval);
                ui.renderResults(fallbackData, profile, candidateBooks, 'offline');
                ui.showScreen('result-screen');
            }, 3000);
        }
    }

    // 오프라인 결과 조립은 js/offline-engine.js 의 buildOfflineResult() 가 맡는다.
});
