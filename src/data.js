/* ============================================================
   디딤(Didim) 데일리 학습 웹앱 — 데이터 로더 모듈 (src/data.js)
   content/*.csv 동적 fetch, PapaParse 파싱 및 정규화
   ============================================================ */

(function(global) {
  "use strict";

  // 트랙 정의
  const TRACKS = [
    { key: "aptitude_language", name: "인적성 · 언어", short: "언어", icon: "🧠", perDay: 4, file: "aptitude_language.csv" },
    { key: "aptitude_math",     name: "인적성 · 수리", short: "수리", icon: "🔢", perDay: 4, file: "aptitude_math.csv" },
    { key: "english_vocab",     name: "영어 · 어휘",   short: "어휘", icon: "🔤", perDay: 5, file: "english_vocab.csv" },
    { key: "it_general",        name: "IT 상식",       short: "IT",   icon: "💡", perDay: 4, file: "it_general.csv" },
  ];

  // 메모리 캐시
  const contentCache = {
    aptitude_language: [],
    aptitude_math: [],
    english_vocab: [],
    it_general: []
  };

  let isLoaded = false;

  // 상대 경로 결정 (루트 app.html 또는 src/index.html 모두 대응)
  function getContentBasePath() {
    const path = window.location.pathname;
    if (path.includes("/src/")) {
      return "../content/";
    }
    return "content/";
  }

  // 단일 CSV 로드 및 파싱 (PapaParse 사용)
  function fetchAndParseCsv(track) {
    const basePath = getContentBasePath();
    const url = basePath + track.file;

    return new Promise((resolve, reject) => {
      if (typeof Papa === "undefined") {
        return reject(new Error("PapaParse 라이브러리가 로드되지 않았습니다."));
      }

      Papa.parse(url, {
        download: true,
        header: true,
        skipEmptyLines: true,
        encoding: "UTF-8",
        complete: function(results) {
          const rawRows = results.data || [];
          const normalized = [];

          for (const r of rawRows) {
            const status = (r.status || "").trim().toLowerCase();
            // active 문항만 선별
            if (status !== "active") continue;
            if (!r.id || !r.question || !r.choices || !r.answer) continue;

            let parsedTable = null;
            if (r.table_json && r.table_json.trim()) {
              try {
                parsedTable = JSON.parse(r.table_json);
              } catch (e) {
                console.warn(`[table_json 파싱 오류] ${r.id}:`, e);
              }
            }

            const choicesArr = r.choices.split("||").map(c => c.trim()).filter(Boolean);

            normalized.push({
              id: r.id.trim(),
              track: r.track ? r.track.trim() : track.key,
              topic: r.topic ? r.topic.trim() : "",
              difficulty: Number(r.difficulty) || 1,
              passage: r.passage ? r.passage.trim() : "",
              table: parsedTable,
              word: r.word ? r.word.trim() : "",
              question: r.question.trim(),
              choices: choicesArr,
              rawChoices: r.choices, // 원본 필요 시
              answer: r.answer.trim(),
              explanation: r.explanation ? r.explanation.trim() : "",
              status: "active"
            });
          }

          contentCache[track.key] = normalized;
          resolve({ track: track.key, count: normalized.length });
        },
        error: function(err) {
          console.error(`[CSV 로드 실패] ${url}:`, err);
          reject(err);
        }
      });
    });
  }

  // 전체 CSV 병렬 로드
  async function loadAllContent() {
    if (isLoaded) return contentCache;
    const promises = TRACKS.map(track => fetchAndParseCsv(track));
    await Promise.all(promises);
    isLoaded = true;
    return contentCache;
  }

  // 배열 셔플 (Fisher-Yates)
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 문항 랜덤 선택 (n개)
  function pickQuestions(trackKey, n) {
    const pool = contentCache[trackKey] || [];
    if (pool.length === 0) {
      console.warn(`[출제 경고] 트랙 '${trackKey}'의 active 문항이 없습니다.`);
      return [];
    }
    return shuffle(pool).slice(0, n);
  }

  // 전역 export
  global.DidimData = {
    TRACKS,
    contentCache,
    loadAllContent,
    pickQuestions,
    shuffle,
    isLoaded: () => isLoaded
  };

})(window);
