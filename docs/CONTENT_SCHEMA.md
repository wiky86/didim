# 문제 CSV 스키마

> `didim/content/*.csv` 의 형식 정의. 사용자가 이 형식으로 문제를 직접 작성/관리한다.
> 모든 트랙이 **동일한 컬럼**을 공유해 로더를 단순하게 유지한다(트랙별로 안 쓰는 컬럼은 빈 값).

## 파일 목록

| 파일 | 트랙 | ID 접두사 |
|---|---|---|
| `aptitude_language.csv` | 인적성·언어 | `LANG-` |
| `aptitude_math.csv` | 인적성·수리 | `MATH-` |
| `english_vocab.csv` | 영어·어휘 | `VOCA-` |
| `it_general.csv` | IT 상식 | `ITGK-` |

## 컬럼 정의

| 컬럼 | 필수 | 설명 | 예시 |
|---|---|---|---|
| `id` | ✅ | **불변** 고유 ID. 절대 바꾸지 말 것(사용자 학습기록의 앵커). `접두사-4자리` | `LANG-0001` |
| `track` | ✅ | 트랙 key | `aptitude_language` |
| `topic` | | 세부 유형(분류·통계용) | `독해_진위판단` |
| `difficulty` | | 난이도 1~5. **MVP에선 미사용**, 데이터에만 기록 | `2` |
| `passage` | | 지문(언어 트랙). 없으면 빈 값 | `최근 여러 기업이...` |
| `table_json` | | 표(수리 자료해석). JSON 문자열. 없으면 빈 값 | `{"header":["구분","1분기"],"rows":[["A","120"]]}` |
| `word` | | 제시 단어(어휘 트랙). 없으면 빈 값 | `abandon` |
| `question` | ✅ | 문제 텍스트. 줄바꿈은 `\n` 대신 실제 개행 허용(CSV 따옴표로 감쌈) | `다음 단어의 뜻은?` |
| `choices` | ✅ | 선택지. **`\|\|`(파이프 2개)로 구분** | `버리다\|\|채택하다\|\|보존하다\|\|강화하다` |
| `answer` | ✅ | 정답. **choices 중 하나와 정확히 일치**해야 함 | `버리다` |
| `explanation` | ✅ | 해설(오답 시 노출, 학습 효과의 핵심) | `abandon: 버리다, 포기하다` |
| `status` | ✅ | `active` 또는 `retired`. 로더는 `active`만 출제 | `active` |

## 트랙별 사용 컬럼

- **언어**: `passage` + `question`(진술) + `choices`("O||X") + `answer`("O"/"X")
- **수리**: (자료해석) `table_json` + question + O/X / (그 외) question + 숫자 선택지
- **어휘**: `word` + question + 뜻 4지선다
- **IT 상식**: question + 4지선다

## 작성 규칙 (중요)

1. **인코딩**: UTF-8 (BOM 없이).
2. **파싱**: 반드시 표준 CSV 라이브러리 사용. 지문·해설에 쉼표·따옴표·줄바꿈이 들어가므로 `split(',')` 금지.
3. **choices 구분자**: 쉼표가 아니라 `||`. (선택지 내용에 쉼표가 흔하기 때문)
4. **정답 검증**: `answer`는 반드시 `choices` 안에 존재해야 함.
5. **ID 불변**: 한 번 부여한 `id`는 절대 바꾸지 않는다. 문제를 고쳐도 id 유지.
6. **삭제 금지**: 문제를 빼려면 행을 지우지 말고 `status`를 `retired`로.
7. **추가**: 파일 맨 뒤에 append. 새 id는 마지막 번호 +1.

## 검증 스크립트

`reference/`가 아니라 별도로, 커밋 전 아래를 통과시키는 것을 권장(Antigravity에 작성 요청 가능):
- id 중복 없음
- answer가 choices에 존재
- 필수 컬럼 비어있지 않음
- choices 항목 중복 없음
- table_json이 있으면 유효한 JSON

## 예시 (1행씩)

**언어**
```
id,track,topic,difficulty,passage,table_json,word,question,choices,answer,explanation,status
LANG-0001,aptitude_language,독해_진위판단,1,"최근 여러 기업이 재택근무를...",,,"[진술] 재택근무는 통근 시간을 늘린다.",O||X,X,"지문 내용에 근거할 때 틀린 진술입니다.",active
```

**어휘**
```
VOCA-0001,english_vocab,어휘_뜻맞히기,1,,,abandon,"다음 영어 단어의 뜻으로 알맞은 것은?",버리다·포기하다||채택하다||보존하다||강화하다,버리다·포기하다,"abandon: 버리다, 포기하다",active
```

**수리(자료해석)**
```
MATH-0081,aptitude_math,자료해석,3,,"{""header"":[""과목"",""중간"",""기말""],""rows"":[[""국어"",""80"",""85""]]}",,"[진술] 국어는 기말에 점수가 올랐다.",O||X,O,"80 → 85로 상승.",active
```
