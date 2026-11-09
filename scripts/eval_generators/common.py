import os
import json

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../local_eval_data"))
os.makedirs(OUT_DIR, exist_ok=True)

def write_jsonl(filename, rows):
    path = os.path.join(OUT_DIR, filename)
    with open(path, "w", encoding="utf-8") as f:
        for i, r in enumerate(rows):
            assert "prompt" in r and r["prompt"], f"Missing prompt in row {i} of {filename}"
            assert "chosen" in r and r["chosen"], f"Missing chosen in row {i} of {filename}"
            assert "rejected" in r and r["rejected"], f"Missing rejected in row {i} of {filename}"
            assert r.get("label_kind") == "preference_pair", f"Invalid label_kind in row {i} of {filename}"
            assert "intent_id" in r and r["intent_id"], f"Missing intent_id in row {i} of {filename}"
            assert isinstance(r.get("provenance"), dict), f"Missing provenance in row {i} of {filename}"
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"✓ {filename:<45} : {len(rows)} rows ({os.path.getsize(path)} bytes)")
