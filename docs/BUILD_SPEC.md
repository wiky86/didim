# 구현 명세 (BUILD_SPEC)

> Antigravity 에이전트가 데일리 학습 앱을 구현할 때의 기술 명세.
> `reference/app_logic_reference.js`에 동작하는 로직이 있으니 **로직은 그대로 이식**하고,
> 데이터 로딩만 CSV 기반으로 바꾸는 것이 핵심.

---

## 1. 기술 방향

- **정적 웹앱**으로 시작(서버 불필요). 랜딩 `index.html` + 데일리 학습 앱.
- 프레임워크는 자유(Vanilla JS로도 충분). reference는 Vanilla JS 단일 파일 구현.
- 데이터: `content/*.csv` 를 `fetch()`로 읽고 CSV 파싱.
- 상태: `localStorage`에 영속 저장.
- 정적 호스팅 가능해야 함(Vercel/Netlify/GitHub Pages 등).

> 참고: `reference/mvp_daily_reference.html`은 콘텐츠를 JS에 인라인한 버전이다.
> 실제 앱에서는 CSV fetch 구조로 바꿔야 하므로 그대로 배포하지 말 것.

---

## 2. 데이터 로딩 계층 (새로 구현)

### 요구사항
1. 앱 시작 시 `content/`의 4개 CSV를 fetch → 파싱 → 메모리 캐시.
2. `status === "active"` 문항만 사용.
3. CSV 파싱은 표준 라이브러리 사용(예: PapaParse). 직접 split 금지.
4. 파싱 후 각 문항을 다음 형태로 정규화:

```js
{
  id, track, topic, difficulty: Number,
  passage,                       // 없으면 ""
  table: table_json ? JSON.parse(table_json) : null,
  word,                          // 없으면 ""
  question,
  choices: choices.split("||"),  // 배열로
  answer,
  explanation,
  status
}
```

5. `pickQuestions(trackKey, n)`: 해당 트랙 active 풀에서 무작위 n개(중복 없이).

### 트랙별 하루 출제 수
```
aptitude_language: 4
aptitude_math:     4
english_vocab:     5
it_general:        4
```

---

## 3. 상태 모델 (localStorage)

키: `didim_state_v1` (JSON)

```js
{
  character: null,            // 선택 전 null, 이후 "bearknight" 등
  streak: 0,                  // 연속 학습일
  bestStreak: 0,
  points: 0,
  lastStudyDate: null,        // "YYYY-MM-DD"
  totalDaysStudied: 0,
  todayProgress: { date: "YYYY-MM-DD", doneTracks: [] }  // 오늘 완료한 트랙 key
}
```

### 날짜 롤오버 규칙
- 앱 진입 시 오늘 날짜와 `todayProgress.date`가 다르면 `doneTracks` 초기화.
- `lastStudyDate`가 어제보다 이전이면(2일 이상 gap) `streak = 0`.

---

## 4. 게이미피케이션 로직

### 진화 단계 (연속 학습일 기준)
```
stage 1: streak < 8       (0~7일)
stage 2: 8 ≤ streak ≤ 15
stage 3: 16 ≤ streak ≤ 30
stage 4: 31 ≤ streak ≤ 50
stage 5: streak > 50
```
> reference의 `EVO_STAGES`, `stageForStreak()` 그대로 사용.

### 포인트
- 정답당 +10P
- 하루 세트(4트랙) 전체 완료 시 +30P (그 날 최초 1회)

### 스트릭 증가
- 하루 세트를 처음으로 전부 완료한 날에만:
  - `lastStudyDate`가 어제면 `streak += 1`, 아니면 `streak = 1`
  - `lastStudyDate = 오늘`, `totalDaysStudied += 1`
- 진화: 완료 후 stage가 이전보다 커지면 결과 화면에서 진화 축하 연출.

---

## 5. 화면 구성 (reference와 동일하게)

1. **캐릭터 선택** (최초 1회): 5종 카드 → 선택 → 저장.
2. **홈**: 현재 캐릭터(현 단계 이미지) + 스탯(연속일·포인트·총 학습일) + 오늘의 학습 세트(트랙별 완료 체크) + "오늘 학습 시작".
3. **퀴즈**: 진행바 + 트랙 태그 + (지문/표/단어) + 문제 + 선택지 → 답 선택 시 정오답 색상 + 해설 + 다음.
4. **결과**: 정답 수/정답률 + (진화 시 축하) + (스트릭 상승) + 포인트 내역 + 홈으로.
5. **성장 탭**: 큰 캐릭터 + 진화 사다리(1~5단계, 도달=체크/현재=별/미도달=잠금).
6. **더보기 탭**: 준비 중 기능(브리핑·스터디·마켓·진단·난이도·복습) SOON 미리보기.

### 캐릭터 이미지 로딩
- 경로: `public/characters/char_{characterId}_stage{stage}.{png|svg}`
- PNG/SVG 둘 다 지원(확장자 자동 탐색 or img 태그로 통일).
- 파일이 없을 때 깨지지 않도록 폴백 처리.

---

## 6. 랜딩 연결

- `index.html`(랜딩)은 완성본. 디자인 유지.
- 랜딩의 "무료로 시작하기"/"오늘 학습 시작" CTA → 데일리 학습 앱 진입(별도 라우트 or 페이지).
- 캐릭터 미선택 상태면 캐릭터 선택 화면으로.

---

## 7. 디자인 토큰 (일관성 유지)

```css
--ink:    #1B2A4A;   /* 배경 */
--ink-2:  #22335A;
--paper:  #F7F5F0;   /* 텍스트/밝은 면 */
--lime:   #B8E62D;   /* 포인트/성공 */
--amber:  #F2A65A;   /* 강조/스트릭 */
--slate:  #6B7A99;   /* 보조 텍스트 */
--card:   #233559;   /* 카드 */
--good:   #7DE0A0;   /* 정답 */
--bad:    #F2748C;   /* 오답 */
```
- 폰트: Space Grotesk(디스플레이) + Pretendard(본문).
- 모바일 우선(최대 폭 520px 컨테이너). 하단 탭 네비.

---

## 8. 검증 기준 (Antigravity가 스스로 확인할 것)

- [ ] 4개 CSV가 정상 로드되고 active 문항만 출제되는가
- [ ] 하루 세트 완료 시 스트릭 +1, 포인트 정확히 계산되는가
- [ ] 연속일에 따라 캐릭터 단계가 바뀌고 이미지가 교체되는가
- [ ] 진화 순간 축하 연출이 뜨는가
- [ ] 새로고침 후에도 상태가 유지되는가(localStorage)
- [ ] 랜딩 디자인이 유지되는가
- [ ] 모바일 화면에서 레이아웃이 깨지지 않는가
- [ ] 캐릭터 이미지/CSV를 교체해도 코드 수정 없이 반영되는가

---

## 9. 추후(2차) 작업 — 지금은 하지 말 것

명세만 남겨둠. MVP 검증 후 착수.
- 직무 진단 → 맞춤 코스
- 난이도 적응(difficulty 컬럼 활용)
- 복습 관리(SRS)
- 스트릭 프리즈(휴식권) 등 부드러운 정책
- 주간 브리핑 / 스터디 매칭 / 패스 마켓
- 추리 영역 추가
