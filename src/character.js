/* ============================================================
   디딤(Didim) 데일리 학습 웹앱 — 캐릭터 및 진화 모듈 (src/character.js)
   5종 캐릭터 정의, 진화 메타데이터, 동적 이미지 로더
   ============================================================ */

(function(global) {
  "use strict";

  // 캐릭터 정의
  const CHARACTERS = [
    { id: "bearknight", name: "디딤 기사", desc: "견습에서 성기사까지", ext: "png" },
    { id: "flame",      name: "불꽃이",   desc: "열정 가득",         ext: "svg" },
    { id: "droplet",    name: "물방울",   desc: "차분한 성장",       ext: "svg" },
    { id: "star",       name: "별이",     desc: "빛나는 목표",       ext: "svg" },
    { id: "moon",       name: "달이",     desc: "묵묵한 노력",       ext: "svg" },
  ];

  // 캐릭터별 진화 단계 호칭/설명 (디딤 기사 전용 호칭 + 일반 호칭)
  const CHAR_STAGE_LABELS = {
    bearknight: {
      1: "견습",
      2: "방패병",
      3: "기사",
      4: "황금기사",
      5: "성기사"
    }
  };

  // 진화 5단계 기준 (연속 학습일)
  // 1단계 <8일, 2단계 8~15, 3단계 16~30, 4단계 31~50, 5단계 >50
  const EVO_STAGES = [
    { stage: 1, min: 0,  defaultLabel: "씨앗",   range: "0~7일" },
    { stage: 2, min: 8,  defaultLabel: "떡잎",   range: "8~15일" },
    { stage: 3, min: 16, defaultLabel: "성장기", range: "16~30일" },
    { stage: 4, min: 31, defaultLabel: "만개",   range: "31~50일" },
    { stage: 5, min: 51, defaultLabel: "결실",   range: "50일 초과" },
  ];

  // 상대 경로 결정 (루트 app.html 또는 src/index.html 모두 대응)
  function getCharactersBasePath() {
    const path = window.location.pathname;
    if (path.includes("/src/")) {
      return "../public/characters/";
    }
    return "public/characters/";
  }

  // 스트릭에 따른 단계 번호 (1~5)
  function stageForStreak(streak) {
    let s = EVO_STAGES[0];
    for (const e of EVO_STAGES) {
      if (streak >= e.min) s = e;
    }
    return s.stage;
  }

  // 스트릭에 따른 메타데이터 반환 (캐릭터별 고유 라벨 반영)
  function evoMetaForStreak(streak, charId) {
    let m = EVO_STAGES[0];
    for (const e of EVO_STAGES) {
      if (streak >= e.min) m = e;
    }
    const customLabel = (charId && CHAR_STAGE_LABELS[charId] && CHAR_STAGE_LABELS[charId][m.stage]) || m.defaultLabel;
    return {
      stage: m.stage,
      min: m.min,
      label: customLabel,
      range: m.range
    };
  }

  // 특정 단계의 메타데이터
  function stageMeta(stageNum, charId) {
    const m = EVO_STAGES.find(e => e.stage === stageNum) || EVO_STAGES[0];
    const customLabel = (charId && CHAR_STAGE_LABELS[charId] && CHAR_STAGE_LABELS[charId][stageNum]) || m.defaultLabel;
    return {
      stage: m.stage,
      min: m.min,
      label: customLabel,
      range: m.range
    };
  }

  function charName(charId) {
    const c = CHARACTERS.find(x => x.id === charId);
    return c ? c.name : "";
  }

  function charDesc(charId) {
    const c = CHARACTERS.find(x => x.id === charId);
    return c ? c.desc : "";
  }

  // 캐릭터 이미지 파일 기본 URL (PNG 또는 SVG)
  function getCharacterImageUrl(charId, stage) {
    const basePath = getCharactersBasePath();
    const c = CHARACTERS.find(x => x.id === charId);
    const ext = (c && c.ext) ? c.ext : "png";
    return `${basePath}char_${charId}_stage${stage}.${ext}`;
  }

  // 캐릭터 이미지 HTML 태그 생성 (PNG/SVG fallback 자동 처리)
  function renderCharacterImg(charId, stage, extraClass = "") {
    if (!charId) return "";
    const primaryUrl = getCharacterImageUrl(charId, stage);
    const basePath = getCharactersBasePath();
    const altUrl = primaryUrl.endsWith(".png")
      ? `${basePath}char_${charId}_stage${stage}.svg`
      : `${basePath}char_${charId}_stage${stage}.png`;

    const name = charName(charId);

    return `<img src="${primaryUrl}" alt="${name} ${stage}단계" class="${extraClass}" draggable="false" onerror="if(!this.dataset.tried){this.dataset.tried='1';this.src='${altUrl}';}">`;
  }

  global.DidimCharacter = {
    CHARACTERS,
    EVO_STAGES,
    stageForStreak,
    evoMetaForStreak,
    stageMeta,
    charName,
    charDesc,
    getCharacterImageUrl,
    renderCharacterImg
  };

})(window);
