/* ============================================================
   디딤(Didim) 데일리 학습 웹앱 — 상태 관리 모듈 (src/state.js)
   localStorage(didim_state_v1), 날짜 롤오버, 스트릭, 포인트 관리
   ============================================================ */

(function(global) {
  "use strict";

  const LS_KEY = "didim_state_v1";

  // 포인트 상수
  const PT_CORRECT = 10;   // 문제 정답당
  const PT_COMPLETE = 30;  // 하루 세트 전체 완료 보너스

  // 오늘 날짜 YYYY-MM-DD 반환 (로컬 타임 기준)
  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  // 두 날짜 문자열 사이의 일수 차이 계산
  function daysBetween(dateStrA, dateStrB) {
    if (!dateStrA || !dateStrB) return 0;
    const d1 = new Date(dateStrA + "T00:00:00");
    const d2 = new Date(dateStrB + "T00:00:00");
    const diffMs = d2.getTime() - d1.getTime();
    return Math.round(diffMs / 86400000);
  }

  // 기본 상태 객체
  function defaultState() {
    return {
      character: null,          // 선택 전 null, 이후 "bearknight" 등
      streak: 0,                // 연속 학습일
      bestStreak: 0,            // 최고 연속 학습일
      points: 0,                // 누적 포인트
      lastStudyDate: null,      // 마지막 학습 완료일 "YYYY-MM-DD"
      totalDaysStudied: 0,      // 총 학습 완료일 수
      todayProgress: {          // 오늘 진행 상황
        date: todayStr(),
        doneTracks: []          // 완료한 트랙 key 목록
      }
    };
  }

  // localStorage에서 상태 로드
  function loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const state = Object.assign(defaultState(), parsed);
      // todayProgress 내부 속성 보장
      if (!state.todayProgress || typeof state.todayProgress !== "object") {
        state.todayProgress = { date: todayStr(), doneTracks: [] };
      }
      return state;
    } catch (e) {
      console.error("[상태 로드 실패] 기본 상태로 초기화:", e);
      return defaultState();
    }
  }

  let currentState = loadState();

  // localStorage에 상태 저장
  function saveState() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(currentState));
    } catch (e) {
      console.error("[상태 저장 실패]:", e);
    }
  }

  // 날짜 롤오버 체크 (날짜 변경 시 오늘 진행상황 초기화 + 스트릭 만료 판정)
  function rolloverCheck() {
    const today = todayStr();
    let stateChanged = false;

    // 날짜가 바뀌었으면 오늘 진행 트랙 초기화
    if (currentState.todayProgress.date !== today) {
      currentState.todayProgress = { date: today, doneTracks: [] };
      stateChanged = true;
    }

    // 스트릭 만료 판정: 마지막 완료일이 어제 이전(2일 이상 차이)이면 스트릭 리셋
    if (currentState.lastStudyDate) {
      const gap = daysBetween(currentState.lastStudyDate, today);
      if (gap >= 2 && currentState.streak > 0) {
        currentState.streak = 0;
        stateChanged = true;
      }
    }

    if (stateChanged) {
      saveState();
    }
    return currentState;
  }

  // 캐릭터 설정
  function setCharacter(charId) {
    currentState.character = charId;
    saveState();
    return currentState;
  }

  // 완료한 트랙들 기록 및 하루 세트 전체 완료 처리
  function recordSessionCompletion(completedTrackKeys, earnedQuestionsPoint) {
    rolloverCheck();
    const today = todayStr();
    const tracksDef = global.DidimData ? global.DidimData.TRACKS : [];

    // 신규 완료 트랙 추가
    for (const key of completedTrackKeys) {
      if (!currentState.todayProgress.doneTracks.includes(key)) {
        currentState.todayProgress.doneTracks.push(key);
      }
    }

    // 전체 트랙 완료 여부 확인
    const allDoneNow = tracksDef.length > 0 && tracksDef.every(t => currentState.todayProgress.doneTracks.includes(t.key));

    let completeBonus = 0;
    let streakUp = false;
    let evolved = false;

    const prevStreak = currentState.streak;
    const prevStage = global.DidimCharacter ? global.DidimCharacter.stageForStreak(prevStreak) : 1;

    if (allDoneNow) {
      // 오늘 아직 완료 처리되지 않은 경우 (오늘 최초 1회 전체 완료)
      if (currentState.lastStudyDate !== today) {
        if (currentState.lastStudyDate && daysBetween(currentState.lastStudyDate, today) === 1) {
          currentState.streak += 1;
        } else {
          currentState.streak = 1;
        }

        currentState.lastStudyDate = today;
        currentState.totalDaysStudied += 1;
        currentState.bestStreak = Math.max(currentState.bestStreak, currentState.streak);

        completeBonus = PT_COMPLETE;
        streakUp = true;

        const newStage = global.DidimCharacter ? global.DidimCharacter.stageForStreak(currentState.streak) : 1;
        if (newStage > prevStage) {
          evolved = true;
        }
      }
    }

    currentState.points += earnedQuestionsPoint + completeBonus;
    saveState();

    return {
      earnedQuestionsPoint,
      completeBonus,
      streakUp,
      streak: currentState.streak,
      evolved,
      newStage: global.DidimCharacter ? global.DidimCharacter.stageForStreak(currentState.streak) : 1,
      allDoneNow,
      totalPoints: currentState.points
    };
  }

  // 디버그 및 테스트용 리셋 함수
  function resetState() {
    localStorage.removeItem(LS_KEY);
    currentState = defaultState();
    return currentState;
  }

  // 초기 롤오버 실행
  rolloverCheck();

  global.DidimState = {
    getState: () => currentState,
    saveState,
    rolloverCheck,
    setCharacter,
    recordSessionCompletion,
    resetState,
    PT_CORRECT,
    PT_COMPLETE,
    todayStr,
    daysBetween
  };

})(window);
