# 디딤 (Didim)

취업준비생 대상 습관형 학습·커뮤니티 플랫폼. Antigravity로 개발을 이어가기 위한 프로젝트입니다.

## 여기서부터 시작하세요

1. **`docs/HANDOFF.md`** — 프로젝트 전체 맥락과 확정 스펙 (가장 먼저 읽기)
2. **`docs/AGENT_PROMPT.md`** — Antigravity에 붙여넣을 프롬프트
3. **`docs/BUILD_SPEC.md`** — 구현 상세 명세
4. **`docs/CONTENT_SCHEMA.md`** — 문제 CSV 형식

## 무엇이 들어있나

| 경로 | 내용 | 상태 |
|---|---|---|
| `index.html` | 랜딩 페이지 | ✅ 완성 (디자인 유지) |
| `content/*.csv` | 문제 4트랙 × 100문항 | 샘플 제공 (사용자가 교체·추가) |
| `public/characters/` | 캐릭터 진화 이미지 | 곰기사 완성, 4종은 교체 예정 |
| `reference/` | 동작하는 MVP 참고 구현 | 참고용 (그대로 배포 금지) |
| `src/` | 앱 소스 | 🔨 Antigravity가 개발 |
| `docs/기획안/` | 서비스·트랙 기획서 (docx) | 참고 |

## 내가(사용자) 직접 관리하는 것

- **문제**: `content/*.csv` — `docs/CONTENT_SCHEMA.md` 형식으로 직접 작성/교체.
- **캐릭터 이미지**: `public/characters/char_{id}_stage{1-5}.{png|svg}` — 직접 넣음.

→ Antigravity 에이전트는 이 둘을 **생성하지 않고 읽어들이는 코드만** 작성합니다.

## 콘텐츠 검증

문제 CSV를 수정한 뒤:
```
python3 validate_content.py
```
(id 중복·정답 일치·필수 컬럼·table_json 유효성 검사)

## 랜딩 미리보기

`index.html` 을 브라우저로 열면 완성된 랜딩을 볼 수 있습니다.

## 참고 구현 미리보기

`reference/mvp_daily_reference.html` 을 브라우저로 열면 데일리 학습 흐름(캐릭터 선택→학습→진화)을 볼 수 있습니다. 단, 콘텐츠가 코드에 인라인된 버전이라 실제 개발은 CSV 기반 구조로 재구성합니다(BUILD_SPEC 참고).
