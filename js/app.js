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

    document.getElementById('btn-settings').addEventListener('click', () => {
        ui.openModal('modal-settings');
        // 기존 키 로드
        document.getElementById('api-key').value = expertPanel.apiKey || '';
    });

    document.querySelectorAll('.btn-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) modal.classList.remove('active');
        });
    });

    document.getElementById('btn-save-key').addEventListener('click', () => {
        const key = document.getElementById('api-key').value.trim();
        expertPanel.setApiKey(key);
        alert('API 키가 저장되었습니다.');
        ui.closeModal('modal-settings');
    });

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

            if (expertPanel.hasApiKey()) {
                // API 사용 시도
                console.log("Using Claude API for analysis...");
                resultData = await expertPanel.analyzeWithSuperClaude(profile, candidateBooks);
            } else {
                // Fallback: 로컬 추천 알고리즘 결과 조립
                console.log("Using Local Algorithm (Fallback)...");
                resultData = generateLocalResultData(candidateBooks, profile);
            }

            // 분석 완료 후 렌더링
            setTimeout(() => {
                clearInterval(statusInterval);
                ui.renderResults(resultData, profile, candidateBooks, !expertPanel.hasApiKey());
                ui.showScreen('result-screen');
            }, 3000); // 로딩 시각적 효과를 위해 최소 3초 지연

        } catch (error) {
            console.error("Analysis Failed:", error);
            alert("분석 중 오류가 발생했습니다. 로컬 추천 모드로 전환합니다.");
            const fallbackData = generateLocalResultData(candidateBooks, profile);
            ui.renderResults(fallbackData, profile, candidateBooks, true);
            ui.showScreen('result-screen');
        }
    }

    // 로컬 결과 데이터 조립 도우미 (API 없을 때용)
    function generateLocalResultData(candidateBooks, profile) {
        const top3 = candidateBooks.slice(0, 3).map((c, i) => ({
            bookId: c.book.id,
            rank: i + 1,
            consensusReason: `${c.book.title}은 당신의 [${profile.emotion}] 상태를 극복하고 [${profile.changeDesire}]를 달성하는 데 가장 이상적인 균형을 제공합니다.`
        }));

        const expertOpinions = {};
        const debate = [];
        
        // 각 전문가용 fallback 코멘트 생성 (recommender 에 있음)
        ['mind', 'growth', 'research', 'humanities', 'strategy'].forEach(expertId => {
            const firstBook = candidateBooks[0].book; // 1위 책 활용
            const secondBook = candidateBooks[1].book;
            
            const opinion = {
                diagnosis: `당신은 ${profile.lifeStage}단계에서 ${profile.emotion}에 직면해 있습니다.`,
                recommendation: `${firstBook.title}`,
                reason: recommender.getFallbackComment(expertId, firstBook, profile)
            };
            expertOpinions[expertId] = opinion;

            debate.push({
                expertId: expertId,
                message: `${expertId === 'mind' ? '내면의 평화' : '실천적 변화'} 관점에서 볼 때, ${firstBook.title}과 ${secondBook.title}의 조화가 이상적이라고 생각합니다.`
            });
        });

        const roadmap = [
          { title: "1단계: 중심 잡기", desc: `먼저 「${candidateBooks[0].book.title}」을 통해 내면의 안정을 회복하세요.` },
          { title: "2단계: 실천과 습관", desc: `이후 「${candidateBooks[1].book.title}」으로 구체적인 실행 방안을 설계하세요.` },
          { title: "3단계: 확장", desc: `꾸준한 성장을 위해 「${candidateBooks[2].book.title}」으로 넘어가며 균형을 잡으세요.` }
        ];

        return {
            userTypeName: "지속 가능한 성장가",
            userTypeEmoji: "🌱",
            top3: top3,
            expertOpinions: expertOpinions,
            debate: debate,
            roadmap: roadmap
        };
    }
});
