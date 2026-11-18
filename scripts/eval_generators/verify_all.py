import os
import glob
import json

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../local_eval_data"))
files = sorted(glob.glob(os.path.join(OUT_DIR, "*.jsonl")))

print(f"Verifying {len(files)} JSONL files in {OUT_DIR}...\n")
total_rows = 0
all_valid = True

header = f"{'Filename':<42} | {'Rows':<5} | {'Size (KB)':<10} | {'Intent ID':<35} | Status"
print(header)
print("-" * len(header))

for filepath in files:
    fname = os.path.basename(filepath)
    size_kb = os.path.getsize(filepath) / 1024.0
    rows = []
    prompts = set()
    file_intent = None

    with open(filepath, "r", encoding="utf-8") as f:
        for idx, line in enumerate(f):
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except Exception as e:
                print(f"ERROR: {fname} line {idx+1} invalid JSON: {e}")
                all_valid = False
                continue

            for field in ["prompt", "chosen", "rejected", "label_kind", "intent_id", "provenance"]:
                if field not in obj or not obj[field]:
                    print(f"ERROR: {fname} line {idx+1} missing or empty field: {field}")
                    all_valid = False

            if obj.get("label_kind") != "preference_pair":
                print(f"ERROR: {fname} line {idx+1} label_kind != 'preference_pair'")
                all_valid = False

            prov = obj.get("provenance", {})
            if not isinstance(prov, dict) or prov.get("source_kind") != "human" or not prov.get("source_url", "").startswith("http"):
                print(f"ERROR: {fname} line {idx+1} invalid provenance")
                all_valid = False

            prompt = obj.get("prompt", "")
            if prompt in prompts:
                print(f"WARNING: {fname} duplicate prompt: {prompt[:40]}...")
            prompts.add(prompt)

            if file_intent is None:
                file_intent = obj.get("intent_id")
            elif file_intent != obj.get("intent_id"):
                print(f"ERROR: {fname} mismatched intent_id: {obj.get('intent_id')} vs {file_intent}")
                all_valid = False

            rows.append(obj)

    total_rows += len(rows)
    status = "OK" if len(rows) == 65 and len(prompts) == 65 else "FAIL"
    if status == "FAIL":
        all_valid = False
    print(f"{fname:<42} | {len(rows):<5} | {size_kb:<10.1f} | {file_intent:<35} | {status}")

print("-" * len(header))
print(f"Total Rows: {total_rows} across {len(files)} files.")
if all_valid and len(files) == 31 and total_rows == 2015:
    print("ALL 31 FILES PASSED STRICT EVALUATION DATA VALIDATION (65 ROWS EACH, 2015 TOTAL)!")
elif all_valid and len(files) == 19 and total_rows == 1235:
    print("ALL 19 INITIAL FILES PASSED STRICT EVALUATION DATA VALIDATION!")
else:
    print("VALIDATION FAILED - CHECK ERRORS ABOVE.")
    exit(1)
