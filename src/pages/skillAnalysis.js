import { LEARNING_JOURNEY_DATA, QUIZ_QUESTIONS } from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';

const EFFORT_LABELS = {
  1: 'Very Low Effort',
  2: 'Low Effort',
  3: 'Moderate Effort',
  4: 'High Effort',
  5: 'Overloaded',
};

export function renderSkillAnalysisPage(state) {
  const completedSteps = state.completedJourneySteps || [];
  const quiz = state.quizState || { answers: {}, submitted: false, score: null, attempts: [] };
  const effort = state.cognitiveEffortRating || 2;
  const journeyPct = Math.round((completedSteps.length / LEARNING_JOURNEY_DATA.length) * 100);

  const isLive = Boolean(state.authUser);
  const liveProgress = state.liveProgress;
  const liveQuiz = state.liveQuiz;
  const liveQuizResult = state.liveQuizResult;
  const quizQuestions = isLive && liveQuiz ? liveQuiz.questions : isLive ? [] : QUIZ_QUESTIONS;

  const activeAnswers = isLive ? state.liveQuizAnswers || {} : quiz.answers || {};
  const isSubmitted = isLive ? Boolean(liveQuizResult) : quiz.submitted;

  const topicMastery = isLive && liveProgress?.topics?.length
    ? liveProgress.topics.map((t) => ({
        name: t.topic_name,
        pct: Math.round(t.estimated_mastery_score),
        status: `${t.attempts} attempt${t.attempts === 1 ? '' : 's'} (Est.)`,
      }))
    : [
        {
          name: 'Cognitive Schema & Topic Skimming',
          pct: completedSteps.includes('step-1') ? 85 : 40,
          status: completedSteps.includes('step-1') ? 'Proficient (Demo)' : 'Developing (Demo)',
        },
        {
          name: 'Attention & Long-Context Scaling',
          pct: completedSteps.includes('step-2') ? 80 : 45,
          status: completedSteps.includes('step-2') ? 'Proficient (Demo)' : 'Developing (Demo)',
        },
        {
          name: 'Hybrid Retrieval & Citation Grounding',
          pct: completedSteps.includes('step-3') ? 78 : 35,
          status: completedSteps.includes('step-3') ? 'Proficient (Demo)' : 'Foundational (Demo)',
        },
        {
          name: 'Contradiction & Decision Analysis',
          pct: completedSteps.includes('step-4') ? 75 : 25,
          status: completedSteps.includes('step-4') ? 'Proficient (Demo)' : 'Knowledge Gap (Demo)',
        },
      ];

  const gaps = topicMastery.filter((t) => t.pct < 60);

  return `
    <div class="kf-container">
      <div class="kf-page-header">
        <div>
          <h1 class="kf-page-title">Skill Analysis &amp; Understanding Check</h1>
          <p class="kf-page-subtitle">
            ${
              isLive
                ? 'Generate grounded quizzes from your processed documents, submit answers for server-side grading, and log self-reported cognitive effort.'
                : 'Track explored topics, verify active recall through the simulated quiz, and log your self-reported cognitive effort.'
            }
          </p>
        </div>
        ${
          isLive
            ? `<button type="button" class="kf-btn kf-btn-primary btn-sm" id="kf-generate-live-quiz" ${state.loadingFlags?.quiz ? 'disabled' : ''}>
                ${icon('sparkles', 15)}
                <span>${state.loadingFlags?.quiz ? 'Generating Quiz...' : 'Generate New Quiz'}</span>
              </button>`
            : ''
        }
      </div>

      ${
        state.backendErrors?.quiz
          ? `<div class="kf-surface-compact" style="margin-bottom: 14px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(state.backendErrors.quiz)}</div>`
          : ''
      }

      <div class="kf-demo-banner">
        <div class="kf-demo-banner-left">
          ${icon('info', 15)}
          <span>${
            isLive
              ? liveProgress?.mastery_note || 'Topic mastery scores are estimated from completed quiz attempts, not guaranteed cognitive measurement.'
              : 'Demo Learning Telemetry · Mastery scores and cognitive effort reflect simulated progress and your self-reported rating only.'
          }</span>
        </div>
      </div>

      <div class="kf-grid-4" style="margin-bottom: 18px;">
        <div class="kf-surface-compact">
          <div class="kf-kpi-label">${isLive ? 'Quizzes Completed' : 'Topics Explored'}</div>
          <div class="kf-kpi-value tabular-nums">${isLive ? liveProgress?.quizzes_completed ?? 0 : 5}</div>
        </div>
        <div class="kf-surface-compact">
          <div class="kf-kpi-label">${isLive ? 'Avg Accuracy' : 'Journey Completion'}</div>
          <div class="kf-kpi-value tabular-nums">${isLive ? `${liveProgress?.average_accuracy_pct ?? 0}%` : `${journeyPct}%`}</div>
        </div>
        <div class="kf-surface-compact">
          <div class="kf-kpi-label">Latest Quiz Score</div>
          <div class="kf-kpi-value tabular-nums">
            ${
              isLive && liveQuizResult
                ? `${liveQuizResult.score} / ${liveQuizResult.total_questions}`
                : !isLive && quiz.score !== null && quiz.score !== undefined
                ? `${quiz.score} / ${QUIZ_QUESTIONS.length}`
                : 'Not taken'
            }
          </div>
        </div>
        <div class="kf-surface-compact">
          <div class="kf-kpi-label">Self-Reported Effort</div>
          <div class="kf-kpi-value tabular-nums" style="font-size: 18px;">${effort}/5 · ${escapeHtml(EFFORT_LABELS[effort])}</div>
        </div>
      </div>

      <div class="kf-grid-2" style="margin-bottom: 18px;">
        <section class="kf-surface">
          <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 14px;">Topic Mastery Indicators ${isLive ? '(Estimated)' : '(Demo)'}</h2>
          <div class="kf-stack" style="gap: 14px;">
            ${topicMastery
              .map(
                (topic) => `
                  <div>
                    <div style="display: flex; justify-content: space-between; gap: 10px; font-size: 13.5px; margin-bottom: 6px;">
                      <span style="font-weight: 500;">${escapeHtml(topic.name)}</span>
                      <span class="tabular-nums" style="color: var(--text-muted); font-size: 12.5px;">
                        ${escapeHtml(topic.status)} · ${topic.pct}%
                      </span>
                    </div>
                    <div class="kf-progress-track">
                      <div class="kf-progress-fill" style="width: ${topic.pct}%;"></div>
                    </div>
                  </div>
                `
              )
              .join('')}
          </div>
        </section>

        <section class="kf-surface" style="display: flex; flex-direction: column; gap: 14px;">
          <div>
            <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Identified Knowledge Gaps &amp; Next Topics</h2>
            ${
              gaps.length === 0
                ? `<p style="font-size: 13.5px; color: var(--status-success);">All tracked topic areas currently score above 60%.</p>`
                : `
                  <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; color: var(--text-secondary);">
                    ${gaps.map((g) => `<li>Revisit <strong>${escapeHtml(g.name)}</strong> in the Learning Journey tab.</li>`).join('')}
                  </ul>
                `
            }
          </div>

          <hr class="kf-divider" style="margin: 2px 0;" />

          <div>
            <div style="font-size: 14px; font-weight: 600; margin-bottom: 4px;">
              Self-Reported Cognitive Effort
            </div>
            <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 10px;">
              Rate how mentally demanding the current material feels. Does not measure physiological cognitive load.
            </p>
            <div class="kf-effort-scale" role="radiogroup" aria-label="Self-reported cognitive effort">
              ${[1, 2, 3, 4, 5]
                .map(
                  (val) => `
                    <button
                      type="button"
                      class="kf-effort-btn ${effort === val ? 'active' : ''}"
                      data-effort-val="${val}"
                      aria-checked="${effort === val ? 'true' : 'false'}"
                    >
                      <div class="font-mono" style="font-weight: 600;">${val}</div>
                      <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 2px;">${val === 1 ? 'Easy' : val === 5 ? 'Heavy' : '—'}</div>
                    </button>
                  `
                )
                .join('')}
            </div>
          </div>
        </section>
      </div>

      <section class="kf-surface">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
          <div>
            <h2 style="font-size: 17px; font-weight: 700;">${
              isLive ? escapeHtml(liveQuiz?.title || 'AI Understanding Check Quiz') : 'Understanding Check Quiz (Simulated)'
            }</h2>
            <p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 2px;">
              ${
                isLive
                  ? 'Questions are generated from your documents and graded on the server—answer keys are never sent prior to submission.'
                  : 'Test comprehension across topic skimming, sparse attention, retrieval grounding, and decision calibration.'
              }
            </p>
          </div>
          ${
            !isLive && isSubmitted
              ? `<button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-reset-quiz">${icon('rotate-ccw', 14)}<span>Retake Quiz</span></button>`
              : ''
          }
        </div>

        ${
          isLive && quizQuestions.length === 0
            ? `<div class="kf-empty-state">
                ${icon('help-circle', 28)}
                <div style="font-weight: 600;">No active backend quiz yet</div>
                <p style="font-size: 13.5px; max-width: 44ch;">Click <strong>Generate New Quiz</strong> above once at least one uploaded document has completed processing.</p>
              </div>`
            : `
              ${
                isSubmitted
                  ? (() => {
                      const scoreVal = isLive ? liveQuizResult.score : quiz.score;
                      const totalVal = isLive ? liveQuizResult.total_questions : QUIZ_QUESTIONS.length;
                      const pctVal = isLive ? liveQuizResult.percentage : Math.round((scoreVal / totalVal) * 100);
                      return `
                        <div class="kf-surface-compact" style="margin-bottom: 18px; border-color: var(--accent-border); background-color: var(--bg-active);">
                          <div style="font-size: 15px; font-weight: 700;">
                            Score: <span class="tabular-nums">${scoreVal} / ${totalVal} (${pctVal}%)</span>
                          </div>
                          ${
                            isLive && liveQuizResult.recommended_revision_topics?.length
                              ? `<p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 4px;">Recommended revision topics: ${escapeHtml(liveQuizResult.recommended_revision_topics.join(', '))}</p>`
                              : `<p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 4px;">Review explanations below for each question.</p>`
                          }
                        </div>
                      `;
                    })()
                  : ''
              }

              <div class="kf-stack" style="gap: 18px;">
                ${quizQuestions
                  .map((q, qIdx) => {
                    const qText = isLive ? q.question_text : q.question;
                    const qTopic = isLive ? q.topic_name : q.topic;
                    const chosen = activeAnswers[q.id];
                    const graded = isLive && liveQuizResult
                      ? liveQuizResult.results.find((r) => r.question_id === q.id)
                      : null;
                    const correctIdx = isLive ? graded?.correct_answer : q.correctIndex;
                    const explanation = isLive ? graded?.explanation : q.explanation;

                    return `
                      <div style="display: flex; flex-direction: column; gap: 8px;">
                        <div class="kf-meta-line">
                          <span class="font-mono">Question ${qIdx + 1}</span>
                          <span>·</span>
                          <span>${escapeHtml(qTopic)}</span>
                        </div>
                        <div style="font-size: 14.5px; font-weight: 600;">${escapeHtml(qText)}</div>
                        <div class="kf-stack" style="gap: 6px;">
                          ${q.options
                            .map((opt, oIdx) => {
                              const isSelected = chosen === oIdx;
                              let stateClass = isSelected ? 'selected' : '';
                              if (isSubmitted) {
                                if (oIdx === correctIdx) stateClass = 'correct';
                                else if (isSelected && oIdx !== correctIdx) stateClass = 'incorrect';
                              }
                              return `
                                <button
                                  type="button"
                                  class="kf-quiz-option ${stateClass}"
                                  data-quiz-q="${escapeHtml(q.id)}"
                                  data-quiz-opt="${oIdx}"
                                  ${isSubmitted ? 'disabled' : ''}
                                >
                                  <span class="font-mono" style="font-size: 12px; color: var(--text-muted); margin-top: 1px;">
                                    ${String.fromCharCode(65 + oIdx)}.
                                  </span>
                                  <span>${escapeHtml(opt)}</span>
                                </button>
                              `;
                            })
                            .join('')}
                        </div>
                        ${
                          isSubmitted && explanation
                            ? `
                              <div style="font-size: 13px; color: var(--text-secondary); padding: 8px 12px; border-radius: 8px; background: var(--bg-surface-subtle);">
                                <strong>Explanation:</strong> ${escapeHtml(explanation)}
                              </div>
                            `
                            : ''
                        }
                      </div>
                    `;
                  })
                  .join('')}
              </div>

              ${
                !isSubmitted
                  ? `
                    <div style="display: flex; justify-content: flex-end; margin-top: 20px;">
                      <button
                        type="button"
                        class="kf-btn kf-btn-primary"
                        id="kf-submit-quiz"
                        ${Object.keys(activeAnswers).length < quizQuestions.length ? 'disabled' : ''}
                      >
                        <span>Submit Understanding Check</span>
                      </button>
                    </div>
                  `
                  : ''
              }
            `
        }
      </section>
    </div>
  `;
}

export function bindSkillAnalysisEvents(root, state, actions) {
  const genBtn = root.querySelector('#kf-generate-live-quiz');
  if (genBtn) {
    genBtn.addEventListener('click', () => actions.generateLiveQuiz());
  }

  root.querySelectorAll('[data-effort-val]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setCognitiveEffort(Number(btn.getAttribute('data-effort-val')));
    });
  });

  root.querySelectorAll('[data-quiz-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.selectQuizAnswer(
        btn.getAttribute('data-quiz-q'),
        Number(btn.getAttribute('data-quiz-opt'))
      );
    });
  });

  const submitBtn = root.querySelector('#kf-submit-quiz');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => actions.submitQuiz());
  }

  const resetBtn = root.querySelector('#kf-reset-quiz');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => actions.resetQuiz());
  }
}
