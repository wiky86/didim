/* ============================================================
   디딤 MVP — 데일리 학습
   실제 앱 구조 가정: 상태는 localStorage에 영속 저장
   ============================================================ */
(function(){
"use strict";

// ---------- 데이터 로드 ----------
const CONTENT = JSON.parse(document.getElementById("content-data").textContent);
const CHAR_SVG = JSON.parse(document.getElementById("char-data").textContent);

// ---------- 트랙 정의 ----------
const TRACKS = [
  { key:"aptitude_language", name:"인적성 · 언어", short:"언어", icon:"🧠", perDay:4 },
  { key:"aptitude_math",     name:"인적성 · 수리", short:"수리", icon:"🔢", perDay:4 },
  { key:"english_vocab",     name:"영어 · 어휘",   short:"어휘", icon:"🔤", perDay:5 },
  { key:"it_general",        name:"IT 상식",       short:"IT",  icon:"💡", perDay:4 },
];

// ---------- 캐릭터 정의 ----------
const CHARACTERS = [
  { id:"bearknight", name:"디딤 기사", desc:"견습에서 성기사까지" },
  { id:"flame",   name:"불꽃이", desc:"열정 가득" },
  { id:"droplet", name:"물방울", desc:"차분한 성장" },
  { id:"star",    name:"별이",   desc:"빛나는 목표" },
  { id:"moon",    name:"달이",   desc:"묵묵한 노력" },
];

// ---------- 진화 단계 (연속 학습일 기준) ----------
// 1단계 <7일, 2단계 8~15, 3단계 16~30, 4단계 31~50, 5단계 50일 초과
const EVO_STAGES = [
  { stage:1, min:0,  label:"씨앗",   range:"0~7일" },
  { stage:2, min:8,  label:"떡잎",   range:"8~15일" },
  { stage:3, min:16, label:"성장기", range:"16~30일" },
  { stage:4, min:31, label:"만개",   range:"31~50일" },
  { stage:5, min:51, label:"결실",   range:"50일 초과" },
];
function stageForStreak(streak){
  let s = EVO_STAGES[0];
  for(const e of EVO_STAGES){ if(streak >= e.min) s = e; }
  return s.stage;
}
function evoMetaForStreak(streak){
  let m = EVO_STAGES[0];
  for(const e of EVO_STAGES){ if(streak >= e.min) m = e; }
  return m;
}

// ---------- 포인트 ----------
const PT_CORRECT = 10;   // 정답당
const PT_COMPLETE = 30;  // 하루 세트 완료 보너스

// ---------- 상태 (localStorage) ----------
const LS_KEY = "didim_mvp_state_v1";
function todayStr(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function daysBetween(a,b){ const d1=new Date(a), d2=new Date(b); return Math.round((d2-d1)/86400000); }

function defaultState(){
  return {
    character: null,          // 선택 전 null
    streak: 0,                // 연속 학습일
    bestStreak: 0,
    points: 0,
    lastStudyDate: null,      // 마지막 학습 완료일
    totalDaysStudied: 0,
    todayProgress: { date:null, doneTracks:[] }, // 오늘 완료한 트랙 key 목록
  };
}
function loadState(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(!raw) return defaultState();
    const s = JSON.parse(raw);
    return Object.assign(defaultState(), s);
  }catch(e){ return defaultState(); }
}
function saveState(){ try{ localStorage.setItem(LS_KEY, JSON.stringify(state)); }catch(e){} }
let state = loadState();

// 날짜가 바뀌면 오늘 진행상황 초기화 + 스트릭 유효성 체크
function rolloverCheck(){
  const t = todayStr();
  if(state.todayProgress.date !== t){
    state.todayProgress = { date:t, doneTracks:[] };
  }
  // 스트릭 만료: 마지막 학습일이 어제보다 이전이면 리셋
  if(state.lastStudyDate){
    const gap = daysBetween(state.lastStudyDate, t);
    if(gap >= 2){ state.streak = 0; } // 하루 이상 건너뜀 → 리셋 (부드러운 정책은 추후)
  }
  saveState();
}
rolloverCheck();

// ---------- 유틸 ----------
function svgFor(charId, stage){
  const key = "char_"+charId+"_stage"+stage;
  const asset = CHAR_SVG[key];
  if(!asset) return "";
  // PNG(base64)면 img 태그로, SVG면 인라인으로
  if(asset.startsWith("data:image")){
    return '<img src="'+asset+'" alt="" style="width:100%;height:100%;object-fit:contain" draggable="false">';
  }
  return asset;
}
function shuffle(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function pickQuestions(trackKey, n){
  const pool = CONTENT[trackKey].filter(q=>q.status==="active");
  return shuffle(pool).slice(0, n);   // MVP: 랜덤 출제, 복습 관리 없음
}
const app = document.getElementById("app");
const toastEl = document.getElementById("toast");
let toastTimer=null;
function toast(msg){
  toastEl.textContent=msg; toastEl.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>toastEl.classList.remove("show"),1800);
}

// ---------- 라우팅 ----------
let route = state.character ? "home" : "select";
let navTab = "home";
function go(r){ route=r; render(); window.scrollTo(0,0); }

// ============================================================
//  화면: 캐릭터 선택
// ============================================================
let pendingChar = null;
function screenSelect(){
  pendingChar = pendingChar || null;
  return `
  <div class="topbar">
    <div class="logo display">${logoSvg()} 디딤</div>
  </div>
  <div class="screen">
    <div class="select-intro">
      <h1>함께 자랄 캐릭터를 골라요</h1>
      <p>매일 학습하면 캐릭터가 단계별로 진화해요.<br>연속 학습일이 쌓일수록 더 크게 성장합니다.</p>
    </div>
    <div class="char-grid">
      ${CHARACTERS.map(c=>`
        <button class="char-opt ${pendingChar===c.id?'sel':''}" data-char="${c.id}">
          <div>${svgFor(c.id, pendingChar===c.id?2:1)}</div>
          <div class="cn">${c.name}</div>
          <div class="cd">${c.desc}</div>
        </button>`).join("")}
    </div>
    <button class="btn-cta" id="confirmChar" ${pendingChar?'':'disabled'}>이 캐릭터로 시작하기</button>
  </div>`;
}
function bindSelect(){
  app.querySelectorAll("[data-char]").forEach(b=>b.onclick=()=>{ pendingChar=b.dataset.char; render(); });
  const cf=app.querySelector("#confirmChar");
  if(cf) cf.onclick=()=>{
    if(!pendingChar) return;
    state.character=pendingChar; saveState();
    go("home");
  };
}

// ============================================================
//  화면: 홈
// ============================================================
function screenHome(){
  const streak = state.streak;
  const stage = stageForStreak(streak);
  const evo = evoMetaForStreak(streak);
  const char = state.character;
  const doneToday = state.todayProgress.doneTracks;
  const allDone = TRACKS.every(t=>doneToday.includes(t.key));
  return `
  ${topbar()}
  <div class="screen">
    <div class="hero-card">
      <div class="char-stage floaty">${svgFor(char, stage)}</div>
      <div class="char-name">${charName(char)}</div>
      <div class="char-evo">${evo.label} · ${evo.range}</div>
      <div class="evo-track">
        ${EVO_STAGES.map(e=>`<div class="evo-dot ${e.stage<stage?'on':''} ${e.stage===stage?'cur':''}"></div>`).join("")}
      </div>
    </div>

    <div class="stat-row">
      <div class="stat-box"><div class="n amber">${streak}</div><div class="l">연속 학습일</div></div>
      <div class="stat-box"><div class="n lime">${state.points.toLocaleString()}</div><div class="l">포인트</div></div>
      <div class="stat-box"><div class="n">${state.totalDaysStudied}</div><div class="l">총 학습일</div></div>
    </div>

    <div class="today-title">📅 오늘의 학습 세트</div>
    <div class="track-list">
      ${TRACKS.map(t=>{
        const done=doneToday.includes(t.key);
        return `<div class="track-item ${done?'done':''}">
          <div class="track-ic">${t.icon}</div>
          <div class="track-meta"><div class="t">${t.name}</div><div class="d">${t.perDay}문항</div></div>
          <div class="track-check">${done?'✓':''}</div>
        </div>`;
      }).join("")}
    </div>

    ${allDone
      ? `<div class="btn-ghost" style="cursor:default">오늘 학습 완료! 내일 또 만나요 🎉</div>`
      : `<button class="btn-cta" id="startBtn">${doneToday.length>0?'이어서 학습하기':'오늘 학습 시작하기'}</button>`}
  </div>
  ${botnav()}`;
}
function bindHome(){
  const sb=app.querySelector("#startBtn");
  if(sb) sb.onclick=()=>startSession();
  bindNav();
}

// ============================================================
//  화면: 성장(캐릭터 진화 상세)
// ============================================================
function screenGrowth(){
  const streak=state.streak, stage=stageForStreak(streak), char=state.character;
  return `
  ${topbar()}
  <div class="screen">
    <div class="growth-char">
      <div class="char-stage floaty">${svgFor(char, stage)}</div>
      <div class="char-name">${charName(char)}</div>
      <div class="char-evo">현재 ${evoMetaForStreak(streak).label} 단계</div>
    </div>
    <div class="section-label">진화 단계</div>
    <div class="evo-ladder">
      ${EVO_STAGES.map(e=>{
        const reached=streak>=e.min;
        const cur=e.stage===stage;
        return `<div class="evo-step ${reached?'reached':''} ${cur?'current':''}">
          <div class="mini">${svgFor(char,e.stage)}</div>
          <div class="info"><div class="t">${e.label}</div><div class="r">연속 ${e.range}</div></div>
          <div class="lock">${reached?(cur?'⭐':'✓'):'🔒'}</div>
        </div>`;
      }).join("")}
    </div>
    <div class="info-note">연속 학습일이 끊기면 단계가 내려갈 수 있어요.<br>매일 조금씩, 캐릭터를 키워보세요.</div>
  </div>
  ${botnav()}`;
}

// ============================================================
//  화면: 더보기(다른 기능 미리보기 - MVP는 데모)
// ============================================================
function screenMore(){
  return `
  ${topbar()}
  <div class="screen">
    <div class="section-label">준비 중인 기능</div>
    <p style="color:#B0BBCE;font-size:.92rem;margin-bottom:6px">디딤은 데일리 학습부터 시작합니다. 아래 기능들이 곧 추가돼요.</p>
    ${[
      ["📰","주간 브리핑","면접 예상 질문·최신 트렌드를 정기 제공"],
      ["👥","스터디 매칭","목표 직무별 그룹 스터디"],
      ["🛍️","패스 마켓","합격생이 만든 자료·후기 거래"],
      ["🧭","직무 진단","맞춤 학습 코스 자동 편성"],
      ["🎯","난이도 적응","실력에 맞춘 문항 자동 조정"],
      ["🔁","복습 관리","틀린 문제 간격 반복(SRS)"],
    ].map(([ic,t,d])=>`
      <div class="preview-card">
        <div class="pt">${ic} ${t}<span class="soon">SOON</span></div>
        <div class="pd">${d}</div>
      </div>`).join("")}
    <button class="btn-ghost" id="landingLink" style="margin-top:16px">서비스 전체 소개 보기</button>
    <div class="info-note">이 MVP에서는 데일리 학습과 캐릭터 성장만 동작합니다.</div>
  </div>
  ${botnav()}`;
}
function bindMore(){
  bindNav();
  const l=app.querySelector("#landingLink");
  if(l) l.onclick=()=>toast("전체 소개는 랜딩 페이지(index.html)에서 볼 수 있어요");
}

// ============================================================
//  퀴즈 세션
// ============================================================
let session=null; // {queue:[{track,q}], idx, correct, answered, results:[]}
function startSession(){
  const done=state.todayProgress.doneTracks;
  const queue=[];
  TRACKS.forEach(t=>{
    if(done.includes(t.key)) return; // 이미 완료한 트랙 제외
    pickQuestions(t.key, t.perDay).forEach(q=>queue.push({track:t, q}));
  });
  if(queue.length===0){ toast("오늘 학습을 이미 완료했어요"); return; }
  session={ queue, idx:0, correct:0, answered:false, picked:null, results:[] };
  go("quiz");
}
function screenQuiz(){
  const cur=session.queue[session.idx];
  const q=cur.q, track=cur.track;
  const total=session.queue.length;
  const choices=q.choices.split("||");
  const isOX = choices.length===2 && choices.includes("O") && choices.includes("X");
  const keys=["A","B","C","D"];

  let media="";
  if(q.passage) media+=`<div class="q-passage">${escapeHtml(q.passage)}</div>`;
  if(q.table){
    media+=`<table class="q-table"><thead><tr>${q.table.header.map(h=>`<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
      <tbody>${q.table.rows.map(r=>`<tr>${r.map(c=>`<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  if(q.word) media+=`<div class="q-word">${escapeHtml(q.word)}</div>`;

  return `
  ${topbar(true)}
  <div class="screen">
    <div class="quiz-head">
      <button class="quiz-back" id="quizBack">‹</button>
      <div class="progress"><span style="width:${(session.idx/total*100)}%"></span></div>
      <div class="q-count">${session.idx+1}/${total}</div>
    </div>
    <div class="q-track-tag">${track.icon} ${track.name}</div>
    ${media}
    <div class="q-text">${escapeHtml(stripLead(q.question))}</div>
    <div class="options">
      ${choices.map((c,i)=>`
        <button class="opt ${isOX?'ox':''}" data-opt="${escapeAttr(c)}">
          ${isOX?'':`<span class="key">${keys[i]}</span>`}<span>${escapeHtml(c)}</span>
        </button>`).join("")}
    </div>
    <div id="explainSlot"></div>
    <div class="quiz-foot" id="footSlot"></div>
  </div>`;
}
function bindQuiz(){
  const cur=session.queue[session.idx];
  const q=cur.q;
  app.querySelector("#quizBack").onclick=()=>{
    if(confirm("학습을 중단할까요? 지금까지 푼 문제는 저장되지 않아요.")) go("home");
  };
  app.querySelectorAll(".opt").forEach(btn=>{
    btn.onclick=()=>{
      if(session.answered) return;
      session.answered=true;
      const picked=btn.dataset.opt;
      const correct = picked===q.answer;
      if(correct) session.correct++;
      session.results.push({correct});
      // 시각 표시
      app.querySelectorAll(".opt").forEach(o=>{
        o.classList.add("locked");
        const val=o.dataset.opt;
        if(val===q.answer) o.classList.add("correct");
        else if(val===picked) o.classList.add("wrong");
        else o.classList.add("dim");
      });
      // 해설
      const isCorrect=correct;
      app.querySelector("#explainSlot").innerHTML=`
        <div class="explain">
          <span class="verdict ${isCorrect?'o':'x'}">${isCorrect?'정답이에요! +'+PT_CORRECT+'P':'아쉬워요'}</span>
          ${escapeHtml(q.explanation)}
        </div>`;
      const last = session.idx>=session.queue.length-1;
      app.querySelector("#footSlot").innerHTML=`<button class="btn-cta" id="nextBtn">${last?'결과 보기':'다음 문제'}</button>`;
      app.querySelector("#nextBtn").onclick=()=>{
        if(last){ finishSession(); }
        else { session.idx++; session.answered=false; go("quiz"); }
      };
      // 진행바 갱신
      const total=session.queue.length;
      app.querySelector(".progress span").style.width=((session.idx+1)/total*100)+"%";
    };
  });
}

// ---------- 세션 종료: 포인트/스트릭/진화 처리 ----------
let lastResult=null;
function finishSession(){
  const total=session.queue.length;
  const correct=session.correct;
  const earnedQ = correct*PT_CORRECT;

  // 완료한 트랙 기록
  const trackKeys=[...new Set(session.queue.map(x=>x.track.key))];
  trackKeys.forEach(k=>{ if(!state.todayProgress.doneTracks.includes(k)) state.todayProgress.doneTracks.push(k); });

  // 하루 세트 전체 완료 여부
  const allDoneNow = TRACKS.every(t=>state.todayProgress.doneTracks.includes(t.key));
  let completeBonus=0, streakUp=false, evolved=false, prevStage=stageForStreak(state.streak);

  if(allDoneNow){
    // 오늘 처음으로 전체 완료한 경우에만 스트릭/보너스
    const t=todayStr();
    if(state.lastStudyDate!==t){
      // 스트릭 증가
      if(state.lastStudyDate && daysBetween(state.lastStudyDate,t)===1){ state.streak+=1; }
      else { state.streak=1; }
      state.lastStudyDate=t;
      state.totalDaysStudied+=1;
      state.bestStreak=Math.max(state.bestStreak,state.streak);
      completeBonus=PT_COMPLETE; streakUp=true;
      const newStage=stageForStreak(state.streak);
      if(newStage>prevStage) evolved=true;
    }
  }
  state.points += earnedQ + completeBonus;
  saveState();

  lastResult={ total, correct, earnedQ, completeBonus, streakUp, streak:state.streak, evolved,
    newStage:stageForStreak(state.streak), allDoneNow };
  go("result");
}

function screenResult(){
  const r=lastResult;
  const char=state.character;
  const pct=Math.round(r.correct/r.total*100);
  return `
  ${topbar()}
  <div class="screen result">
    <div class="big pop">${r.correct}/${r.total}</div>
    <h2>${pct>=80?'훌륭해요!':pct>=50?'잘했어요!':'수고했어요!'}</h2>
    <div class="sub">정답률 ${pct}%</div>

    ${r.evolved ? `
      <div class="evo-up">
        <div class="char-stage pop">${svgFor(char, r.newStage)}</div>
        <div class="msg">🎉 ${charName(char)}가 진화했어요!</div>
        <div style="color:var(--amber);font-weight:600;margin-top:4px">${evoMetaForStreak(state.streak).label} 단계 도달</div>
      </div>` : ""}

    ${r.streakUp ? `
      <div class="streak-up">
        <div class="fire">🔥</div>
        <div class="msg"><span class="days">${r.streak}일</span> 연속 학습 중!</div>
      </div>` : ""}

    <div class="reward">
      <div class="row"><span>정답 보상 (${r.correct} × ${PT_CORRECT}P)</span><span class="v">+${r.earnedQ}P</span></div>
      ${r.completeBonus?`<div class="row"><span>하루 세트 완료 보너스</span><span class="v">+${r.completeBonus}P</span></div>`:""}
      <div class="row"><span>보유 포인트</span><span class="v">${state.points.toLocaleString()}P</span></div>
    </div>

    <button class="btn-cta" id="resHome">홈으로</button>
    ${!r.allDoneNow?`<button class="btn-ghost" id="resMore" style="margin-top:10px">남은 트랙 이어서</button>`:""}
  </div>`;
}
function bindResult(){
  app.querySelector("#resHome").onclick=()=>go("home");
  const rm=app.querySelector("#resMore");
  if(rm) rm.onclick=()=>startSession();
}

// ============================================================
//  공통 컴포넌트
// ============================================================
function logoSvg(){
  return `<svg viewBox="0 0 26 26" fill="none"><rect x="1" y="18" width="7" height="7" rx="1.5" fill="#B8E62D"/><rect x="9.5" y="11" width="7" height="14" rx="1.5" fill="#F2A65A"/><rect x="18" y="4" width="7" height="21" rx="1.5" fill="#F7F5F0"/></svg>`;
}
function topbar(inQuiz){
  const lit = state.streak>0 ? "lit":"";
  return `<div class="topbar">
    <div class="logo display">${logoSvg()} 디딤</div>
    ${inQuiz?"":`<div class="streak-pill ${lit}"><span class="fire">🔥</span> ${state.streak}일</div>`}
  </div>`;
}
function botnav(){
  const tab=navTab;
  return `<div class="botnav">
    <button data-nav="home" class="${tab==='home'?'active':''}"><span class="bi">🏠</span>홈</button>
    <button data-nav="growth" class="${tab==='growth'?'active':''}"><span class="bi">🌱</span>성장</button>
    <button data-nav="more" class="${tab==='more'?'active':''}"><span class="bi">⋯</span>더보기</button>
  </div>`;
}
function bindNav(){
  app.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{
    navTab=b.dataset.nav;
    if(navTab==="home") go("home");
    else if(navTab==="growth") go("growth");
    else go("more");
  });
}
function charName(id){ const c=CHARACTERS.find(x=>x.id===id); return c?c.name:""; }

// 질문 앞머리(지시문) 제거 — 이미 지문/표로 안내됨
function stripLead(text){
  return text
    .replace(/^다음 지문을 읽고[^\n]*\n\n/, "")
    .replace(/^다음 표를 보고[^\n]*\n\n/, "")
    // 어휘 뜻맞히기: 단어 카드(q-word)가 이미 단어를 보여주므로 질문 끝의 중복 단어 줄 제거
    .replace(/(다음 영어 단어의 뜻으로 알맞은 것은\?)\n\n.+$/, "$1");
}
function escapeHtml(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function escapeAttr(s){ return escapeHtml(s).replace(/"/g,"&quot;"); }

// ============================================================
//  렌더러
// ============================================================
function render(){
  rolloverCheck();
  if(route==="select"){ app.innerHTML=screenSelect(); bindSelect(); return; }
  if(route==="home"){ navTab="home"; app.innerHTML=screenHome(); bindHome(); return; }
  if(route==="growth"){ navTab="growth"; app.innerHTML=screenGrowth(); bindNav(); return; }
  if(route==="more"){ navTab="more"; app.innerHTML=screenMore(); bindMore(); return; }
  if(route==="quiz"){ app.innerHTML=screenQuiz(); bindQuiz(); return; }
  if(route==="result"){ app.innerHTML=screenResult(); bindResult(); return; }
}
render();

// 디버그용: 콘솔에서 상태 리셋
window.didimReset=function(){ localStorage.removeItem(LS_KEY); state=defaultState(); route="select"; render(); };
window.didimState=()=>state;
})();
