/* ============================================================
   디딤(Didim) 데일리 학습 웹앱 — 메인 앱 컨트롤러 (src/app.js)
   화면 렌더링, 이벤트 라우팅, 퀴즈 세션 흐름 제어
   ============================================================ */

(function() {
  "use strict";

  // DOM 요소
  const appEl = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  // 라우트 및 네비게이션 상태
  let route = "loading"; // 'loading' | 'select' | 'home' | 'growth' | 'more' | 'quiz' | 'result'
  let navTab = "home";   // 'home' | 'growth' | 'more'
  let pendingChar = null; // 캐릭터 선택 화면 임시 선택
  let toastTimer = null;

  // 퀴즈 세션 객체
  let session = null; // { queue: [{track, q}], idx: 0, correct: 0, answered: false, results: [] }
  let lastResult = null; // 세션 완료 후 결과 데이터

  // ---------- 토스트 알림 ----------
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 1800);
  }

  // ---------- 문자열 이스케이프 및 가공 ----------
  function escapeHtml(s) {
    if (s === null || s === undefined) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, "&quot;");
  }

  // 지시문 앞머리 정리 (지문/표/단어 카드가 이미 안내하므로 깔끔하게 처리)
  function cleanQuestionText(text) {
    if (!text) return "";
    return text
      .replace(/^다음 지문을 읽고[^\n]*\n\n/, "")
      .replace(/^다음 표를 보고[^\n]*\n\n/, "")
      .replace(/(다음 영어 단어의 뜻으로 알맞은 것은\?)\n\n.+$/, "$1");
  }

  // ---------- 공통 컴포넌트: 로고 & 상단바 & 하단 네비 ----------
  function logoSvg() {
    return `<svg viewBox="0 0 26 26" fill="none">
      <rect x="1" y="18" width="7" height="7" rx="1.5" fill="#B8E62D"/>
      <rect x="9.5" y="11" width="7" height="14" rx="1.5" fill="#F2A65A"/>
      <rect x="18" y="4" width="7" height="21" rx="1.5" fill="#F7F5F0"/>
    </svg>`;
  }

  function renderTopbar(inQuiz = false) {
    const state = DidimState.getState();
    const lit = state.streak > 0 ? "lit" : "";
    return `
    <div class="topbar">
      <a href="javascript:void(0)" class="logo display" id="topLogo">${logoSvg()} 디딤</a>
      ${inQuiz ? "" : `<div class="streak-pill ${lit}"><span class="fire">🔥</span> ${state.streak}일</div>`}
    </div>`;
  }

  function renderBotnav() {
    const tab = navTab;
    return `
    <div class="botnav">
      <button data-nav="home" class="${tab === 'home' ? 'active' : ''}"><span class="bi">🏠</span>홈</button>
      <button data-nav="growth" class="${tab === 'growth' ? 'active' : ''}"><span class="bi">🌱</span>성장</button>
      <button data-nav="more" class="${tab === 'more' ? 'active' : ''}"><span class="bi">⋯</span>더보기</button>
    </div>`;
  }

  function bindNav() {
    appEl.querySelectorAll("[data-nav]").forEach(btn => {
      btn.onclick = () => {
        navTab = btn.dataset.nav;
        if (navTab === "home") go("home");
        else if (navTab === "growth") go("growth");
        else go("more");
      };
    });

    const topLogo = appEl.querySelector("#topLogo");
    if (topLogo) {
      topLogo.onclick = () => {
        if (route !== "quiz") go("home");
      };
    }
  }

  // ---------- 화면 이동 (라우터) ----------
  function go(newRoute) {
    route = newRoute;
    render();
    window.scrollTo(0, 0);
  }

  // ============================================================
  //  1. 로딩 화면
  // ============================================================
  function screenLoading() {
    return `
    <div class="loading-screen">
      <div class="spinner"></div>
      <div class="display" style="font-size:1.2rem;font-weight:600;margin-bottom:6px">디딤 불러오는 중...</div>
      <div style="color:var(--slate);font-size:0.88rem">오늘의 데일리 문제와 캐릭터를 준비하고 있어요.</div>
    </div>`;
  }

  // ============================================================
  //  2. 캐릭터 선택 화면
  // ============================================================
  function screenSelect() {
    const characters = DidimCharacter.CHARACTERS;
    return `
    <div class="topbar">
      <div class="logo display">${logoSvg()} 디딤</div>
    </div>
    <div class="screen">
      <div class="select-intro">
        <h1>함께 자랄 캐릭터를 골라요</h1>
        <p>매일 학습하면 캐릭터가 단계별로 진화해요.<br>연속 학습일이 쌓일수록 더 멋지게 성장합니다.</p>
      </div>
      <div class="char-grid">
        ${characters.map(c => `
          <button class="char-opt ${pendingChar === c.id ? 'sel' : ''}" data-char="${c.id}">
            <div class="img-box">
              ${DidimCharacter.renderCharacterImg(c.id, pendingChar === c.id ? 2 : 1)}
            </div>
            <div class="cn">${c.name}</div>
            <div class="cd">${c.desc}</div>
          </button>
        `).join("")}
      </div>
      <button class="btn-cta" id="confirmChar" ${pendingChar ? '' : 'disabled'}>이 캐릭터로 시작하기</button>
    </div>`;
  }

  function bindSelect() {
    appEl.querySelectorAll("[data-char]").forEach(btn => {
      btn.onclick = () => {
        pendingChar = btn.dataset.char;
        render();
      };
    });

    const confirmBtn = appEl.querySelector("#confirmChar");
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        if (!pendingChar) return;
        DidimState.setCharacter(pendingChar);
        go("home");
      };
    }
  }

  // ============================================================
  //  3. 홈 화면
  // ============================================================
  function screenHome() {
    const state = DidimState.getState();
    const streak = state.streak;
    const charId = state.character;
    const stage = DidimCharacter.stageForStreak(streak);
    const evoMeta = DidimCharacter.evoMetaForStreak(streak, charId);
    const doneToday = state.todayProgress.doneTracks || [];
    const tracks = DidimData.TRACKS;
    const allDone = tracks.every(t => doneToday.includes(t.key));

    return `
    ${renderTopbar()}
    <div class="screen">
      <div class="hero-card">
        <div class="char-stage floaty">
          ${DidimCharacter.renderCharacterImg(charId, stage)}
        </div>
        <div class="char-name">${DidimCharacter.charName(charId)}</div>
        <div class="char-evo">${evoMeta.label} · ${evoMeta.range}</div>
        <div class="evo-track">
          ${DidimCharacter.EVO_STAGES.map(e => `
            <div class="evo-dot ${e.stage < stage ? 'on' : ''} ${e.stage === stage ? 'cur' : ''}"></div>
          `).join("")}
        </div>
      </div>

      <div class="stat-row">
        <div class="stat-box">
          <div class="n amber">${streak}</div>
          <div class="l">연속 학습일</div>
        </div>
        <div class="stat-box">
          <div class="n lime">${state.points.toLocaleString()}</div>
          <div class="l">포인트</div>
        </div>
        <div class="stat-box">
          <div class="n">${state.totalDaysStudied}</div>
          <div class="l">총 학습일</div>
        </div>
      </div>

      <div class="today-title">📅 오늘의 학습 세트</div>
      <div class="track-list">
        ${tracks.map(t => {
          const done = doneToday.includes(t.key);
          return `
          <div class="track-item ${done ? 'done' : ''}">
            <div class="track-ic">${t.icon}</div>
            <div class="track-meta">
              <div class="t">${t.name}</div>
              <div class="d">${t.perDay}문항</div>
            </div>
            <div class="track-check">${done ? '✓' : ''}</div>
          </div>`;
        }).join("")}
      </div>

      ${allDone
        ? `<div class="btn-ghost" style="cursor:default">오늘 학습 완료! 내일 또 만나요 🎉</div>`
        : `<button class="btn-cta" id="startBtn">${doneToday.length > 0 ? '이어서 학습하기' : '오늘 학습 시작하기'}</button>`
      }
    </div>
    ${renderBotnav()}`;
  }

  function bindHome() {
    const startBtn = appEl.querySelector("#startBtn");
    if (startBtn) {
      startBtn.onclick = () => startSession();
    }
    bindNav();
  }

  // ============================================================
  //  4. 성장 화면 (캐릭터 진화 사다리)
  // ============================================================
  function screenGrowth() {
    const state = DidimState.getState();
    const streak = state.streak;
    const charId = state.character;
    const stage = DidimCharacter.stageForStreak(streak);
    const evoMeta = DidimCharacter.evoMetaForStreak(streak, charId);

    return `
    ${renderTopbar()}
    <div class="screen">
      <div class="growth-char">
        <div class="char-stage floaty">
          ${DidimCharacter.renderCharacterImg(charId, stage)}
        </div>
        <div class="char-name">${DidimCharacter.charName(charId)}</div>
        <div class="char-evo">현재 ${evoMeta.label} (${stage}단계)</div>
      </div>

      <div class="section-label">진화 단계</div>
      <div class="evo-ladder">
        ${DidimCharacter.EVO_STAGES.map(e => {
          const meta = DidimCharacter.stageMeta(e.stage, charId);
          const reached = streak >= e.min;
          const isCur = e.stage === stage;
          return `
          <div class="evo-step ${reached ? 'reached' : ''} ${isCur ? 'current' : ''}">
            <div class="mini">
              ${DidimCharacter.renderCharacterImg(charId, e.stage)}
            </div>
            <div class="info">
              <div class="t">${meta.label}</div>
              <div class="r">연속 ${meta.range}</div>
            </div>
            <div class="lock">${reached ? (isCur ? '⭐' : '✓') : '🔒'}</div>
          </div>`;
        }).join("")}
      </div>

      <div class="info-note">
        연속 학습일이 끊기면 단계가 내려갈 수 있어요.<br>매일 조금씩 디딤돌을 밟아 캐릭터를 키워보세요.
      </div>
    </div>
    ${renderBotnav()}`;
  }

  // ============================================================
  //  5. 더보기 화면 (2차 기능 프리뷰)
  // ============================================================
  function screenMore() {
    const previews = [
      ["📰", "주간 브리핑", "면접 예상 질문·최신 트렌드를 정기 제공"],
      ["👥", "스터디 매칭", "목표 직무별 그룹 스터디 실시간 매칭"],
      ["🛍️", "패스 마켓", "합격생이 직접 만든 자료·자소서·후기 거래"],
      ["🧭", "직무 진단", "맞춤 학습 코스 및 영역별 약점 자동 분석"],
      ["🎯", "난이도 적응", "실력에 맞춘 문항 자동 레벨링"],
      ["🔁", "복습 관리", "오답 간격 반복(SRS) 시스템"],
    ];

    return `
    ${renderTopbar()}
    <div class="screen">
      <div class="section-label">준비 중인 기능</div>
      <p style="color:#B0BBCE;font-size:0.92rem;margin-bottom:12px">디딤은 데일리 학습부터 시작합니다. 아래 기능들이 곧 순차적으로 오픈됩니다.</p>
      ${previews.map(([ic, t, d]) => `
        <div class="preview-card">
          <div class="pt">${ic} ${t}<span class="soon">SOON</span></div>
          <div class="pd">${d}</div>
        </div>
      `).join("")}

      <a href="index.html" class="btn-ghost" style="margin-top:16px;display:block;text-decoration:none">서비스 전체 소개(랜딩) 보기</a>
      <div class="info-note">현재 버전에서는 데일리 학습과 캐릭터 성장이 동작합니다.</div>
    </div>
    ${renderBotnav()}`;
  }

  // ============================================================
  //  6. 퀴즈 세션
  // ============================================================
  function startSession() {
    const state = DidimState.getState();
    const doneToday = state.todayProgress.doneTracks || [];
    const queue = [];

    DidimData.TRACKS.forEach(track => {
      if (doneToday.includes(track.key)) return; // 오늘 이미 푼 트랙은 건너뜀
      const picked = DidimData.pickQuestions(track.key, track.perDay);
      picked.forEach(q => {
        queue.push({ track, q });
      });
    });

    if (queue.length === 0) {
      toast("오늘 학습을 이미 모두 완료했어요! 🎉");
      return;
    }

    session = {
      queue,
      idx: 0,
      correct: 0,
      answered: false,
      picked: null,
      results: []
    };

    go("quiz");
  }

  function screenQuiz() {
    if (!session || !session.queue[session.idx]) {
      go("home");
      return "";
    }

    const cur = session.queue[session.idx];
    const q = cur.q;
    const track = cur.track;
    const total = session.queue.length;
    const choices = q.choices;
    const isOX = choices.length === 2 && choices.includes("O") && choices.includes("X");
    const optionKeys = ["A", "B", "C", "D"];

    let mediaHtml = "";
    if (q.passage) {
      mediaHtml += `<div class="q-passage">${escapeHtml(q.passage)}</div>`;
    }
    if (q.table && q.table.header && q.table.rows) {
      mediaHtml += `
      <table class="q-table">
        <thead>
          <tr>${q.table.header.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${q.table.rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>`;
    }
    if (q.word) {
      mediaHtml += `<div class="q-word">${escapeHtml(q.word)}</div>`;
    }

    return `
    ${renderTopbar(true)}
    <div class="screen">
      <div class="quiz-head">
        <button class="quiz-back" id="quizBack" aria-label="뒤로가기">‹</button>
        <div class="progress"><span style="width:${(session.idx / total * 100)}%"></span></div>
        <div class="q-count">${session.idx + 1}/${total}</div>
      </div>

      <div class="q-track-tag">${track.icon} ${track.name}</div>
      ${mediaHtml}
      <div class="q-text">${escapeHtml(cleanQuestionText(q.question))}</div>

      <div class="options">
        ${choices.map((c, i) => `
          <button class="opt ${isOX ? 'ox' : ''}" data-opt="${escapeAttr(c)}">
            ${isOX ? '' : `<span class="key">${optionKeys[i] || (i + 1)}</span>`}
            <span>${escapeHtml(c)}</span>
          </button>
        `).join("")}
      </div>

      <div id="explainSlot"></div>
      <div class="quiz-foot" id="footSlot"></div>
    </div>`;
  }

  function bindQuiz() {
    const cur = session.queue[session.idx];
    const q = cur.q;

    const backBtn = appEl.querySelector("#quizBack");
    if (backBtn) {
      backBtn.onclick = () => {
        if (confirm("학습을 중단할까요? 지금까지 푼 진행상황은 저장되지 않습니다.")) {
          go("home");
        }
      };
    }

    appEl.querySelectorAll(".opt").forEach(btn => {
      btn.onclick = () => {
        if (session.answered) return;
        session.answered = true;
        const picked = btn.dataset.opt;
        const isCorrect = (picked === q.answer);

        if (isCorrect) session.correct++;
        session.results.push({ q, picked, isCorrect });

        // 선택지 시각 피드백
        appEl.querySelectorAll(".opt").forEach(optEl => {
          optEl.classList.add("locked");
          const val = optEl.dataset.opt;
          if (val === q.answer) {
            optEl.classList.add("correct");
          } else if (val === picked) {
            optEl.classList.add("wrong");
          } else {
            optEl.classList.add("dim");
          }
        });

        // 해설 슬롯 노출
        const explainSlot = appEl.querySelector("#explainSlot");
        if (explainSlot) {
          explainSlot.innerHTML = `
          <div class="explain pop">
            <span class="verdict ${isCorrect ? 'o' : 'x'}">
              ${isCorrect ? '정답이에요! +' + DidimState.PT_CORRECT + 'P' : '아쉬워요!'}
            </span>
            ${escapeHtml(q.explanation || (isCorrect ? '정답입니다.' : `정답은 "${q.answer}" 입니다.`))}
          </div>`;
        }

        // 하단 버튼 슬롯 (다음 문제 / 결과 보기)
        const isLast = (session.idx >= session.queue.length - 1);
        const footSlot = appEl.querySelector("#footSlot");
        if (footSlot) {
          footSlot.innerHTML = `<button class="btn-cta" id="nextBtn">${isLast ? '결과 보기' : '다음 문제'}</button>`;
          const nextBtn = footSlot.querySelector("#nextBtn");
          if (nextBtn) {
            nextBtn.onclick = () => {
              if (isLast) {
                finishSession();
              } else {
                session.idx++;
                session.answered = false;
                go("quiz");
              }
            };
          }
        }

        // 진행바 업데이트
        const total = session.queue.length;
        const progressSpan = appEl.querySelector(".progress span");
        if (progressSpan) {
          progressSpan.style.width = (((session.idx + 1) / total) * 100) + "%";
        }
      };
    });
  }

  // ---------- 세션 완료 및 상태 갱신 ----------
  function finishSession() {
    const total = session.queue.length;
    const correct = session.correct;
    const earnedQ = correct * DidimState.PT_CORRECT;

    // 완료된 트랙 key 목록
    const completedTrackKeys = [...new Set(session.queue.map(item => item.track.key))];

    // 상태 저장 및 정산
    const resultSummary = DidimState.recordSessionCompletion(completedTrackKeys, earnedQ);

    lastResult = {
      total,
      correct,
      earnedQ,
      completeBonus: resultSummary.completeBonus,
      streakUp: resultSummary.streakUp,
      streak: resultSummary.streak,
      evolved: resultSummary.evolved,
      newStage: resultSummary.newStage,
      allDoneNow: resultSummary.allDoneNow
    };

    go("result");
  }

  // ============================================================
  //  7. 결과 화면
  // ============================================================
  function screenResult() {
    if (!lastResult) {
      go("home");
      return "";
    }

    const r = lastResult;
    const state = DidimState.getState();
    const charId = state.character;
    const pct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;
    const evoMeta = DidimCharacter.evoMetaForStreak(state.streak, charId);

    return `
    ${renderTopbar()}
    <div class="screen result">
      <div class="big pop">${r.correct}/${r.total}</div>
      <h2>${pct >= 80 ? '훌륭해요! 👏' : pct >= 50 ? '잘했어요! 👍' : '수고했어요! 💪'}</h2>
      <div class="sub">정답률 ${pct}% (${r.total}문항 중 ${r.correct}문항 정답)</div>

      ${r.evolved ? `
        <div class="evo-up pop">
          <div class="char-stage pop">
            ${DidimCharacter.renderCharacterImg(charId, r.newStage)}
          </div>
          <div class="msg">🎉 ${DidimCharacter.charName(charId)}가 진화했어요!</div>
          <div style="color:var(--amber);font-weight:600;margin-top:4px">${evoMeta.label} 단계 도달</div>
        </div>` : ""}

      ${r.streakUp ? `
        <div class="streak-up pop">
          <div class="fire">🔥</div>
          <div class="msg"><span class="days">${r.streak}일</span> 연속 학습 달성!</div>
        </div>` : ""}

      <div class="reward">
        <div class="row">
          <span>정답 보상 (${r.correct} × ${DidimState.PT_CORRECT}P)</span>
          <span class="v">+${r.earnedQ}P</span>
        </div>
        ${r.completeBonus ? `
          <div class="row">
            <span>하루 세트 완료 보너스</span>
            <span class="v">+${r.completeBonus}P</span>
          </div>` : ""
        }
        <div class="row">
          <span>현재 보유 포인트</span>
          <span class="v">${state.points.toLocaleString()}P</span>
        </div>
      </div>

      <button class="btn-cta" id="resHome">홈으로 가기</button>
      ${!r.allDoneNow ? `
        <button class="btn-ghost" id="resMore" style="margin-top:10px">남은 트랙 이어서 학습하기</button>
      ` : ""}
    </div>`;
  }

  function bindResult() {
    const resHomeBtn = appEl.querySelector("#resHome");
    if (resHomeBtn) resHomeBtn.onclick = () => go("home");

    const resMoreBtn = appEl.querySelector("#resMore");
    if (resMoreBtn) resMoreBtn.onclick = () => startSession();
  }

  // ============================================================
  //  메인 렌더러
  // ============================================================
  function render() {
    DidimState.rolloverCheck();
    const state = DidimState.getState();

    if (route === "loading") {
      appEl.innerHTML = screenLoading();
      return;
    }

    // 캐릭터 미선택 상태면 강제로 선택 화면으로
    if (!state.character && route !== "select") {
      route = "select";
    }

    if (route === "select") {
      appEl.innerHTML = screenSelect();
      bindSelect();
      return;
    }

    if (route === "home") {
      navTab = "home";
      appEl.innerHTML = screenHome();
      bindHome();
      return;
    }

    if (route === "growth") {
      navTab = "growth";
      appEl.innerHTML = screenGrowth();
      bindNav();
      return;
    }

    if (route === "more") {
      navTab = "more";
      appEl.innerHTML = screenMore();
      bindNav();
      return;
    }

    if (route === "quiz") {
      appEl.innerHTML = screenQuiz();
      bindQuiz();
      return;
    }

    if (route === "result") {
      appEl.innerHTML = screenResult();
      bindResult();
      return;
    }
  }

  // ============================================================
  //  앱 초기화 진입점
  // ============================================================
  async function init() {
    render(); // 로딩 화면 표시

    try {
      // 4개 CSV 병렬 로드
      await DidimData.loadAllContent();
      const state = DidimState.getState();

      if (!state.character) {
        route = "select";
      } else {
        route = "home";
      }
    } catch (err) {
      console.error("[초기화 에러]:", err);
      toast("문제를 불러오는 중 오류가 발생했습니다.");
      route = "home";
    }

    render();
  }

  // 디버깅 및 콘솔용 유틸 노출
  window.didimReset = function() {
    DidimState.resetState();
    pendingChar = null;
    session = null;
    route = "select";
    render();
  };
  window.didimState = () => DidimState.getState();
  window.didimGo = go;
  window.didimSetSession = function(customQueue) {
    session = { queue: customQueue, idx: 0, correct: 0, answered: false, picked: null, results: [] };
    go("quiz");
  };
  window.didimSetResult = function(resultObj) {
    lastResult = resultObj;
    go("result");
  };

  // DOM 로드 완료 시 앱 시작
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
