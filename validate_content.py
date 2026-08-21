#!/usr/bin/env python3
# 문제 CSV 검증. 커밋 전 실행 권장: python3 validate_content.py
import csv, json, glob, sys

if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

REQUIRED = ["id","track","question","choices","answer","explanation","status"]
issues = 0

for path in sorted(glob.glob("content/*.csv")):
    with open(path, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    ids = set()
    for i, r in enumerate(rows, 1):
        loc = f"{path}:{i} ({r.get('id','?')})"
        for k in REQUIRED:
            if not r.get(k, "").strip():
                print(f"[필수누락] {loc} → {k}"); issues += 1
        if r["id"] in ids:
            print(f"[ID중복] {loc}"); issues += 1
        ids.add(r["id"])
        choices = r["choices"].split("||")
        if r["answer"] not in choices:
            print(f"[정답불일치] {loc} answer='{r['answer']}' not in {choices}"); issues += 1
        if len(choices) != len(set(choices)):
            print(f"[보기중복] {loc} {choices}"); issues += 1
        if r.get("table_json","").strip():
            try: json.loads(r["table_json"])
            except Exception as e:
                print(f"[table_json 오류] {loc} {e}"); issues += 1
    print(f"{path}: {len(rows)}행 검사")

print(f"\n총 이슈: {issues} → {'통과 ✓' if issues==0 else '수정 필요 ✗'}")
sys.exit(1 if issues else 0)
