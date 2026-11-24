import os
import sys
import time
import requests

FOUNDATION_URL = "https://github.com/telegraphprotocol/telegraph-foundation/releases/download/modernbert-base-lora16-v1/foundation_lora_fp32.onnx"
ENGINE_URL = "https://telegraph-sentinel-ql8d.onrender.com/foundation_engine.wasm"
MULTIEXEC_URL = "https://telegraph-sentinel-ql8d.onrender.com/multiexec_linux_amd64"
CVE_URL = "https://telegraph-sentinel-ql8d.onrender.com/cve_adapter.safetensors"
LIQ_URL = "https://telegraph-sentinel-ql8d.onrender.com/liquidity_adapter.safetensors"

def download_file(url, target_path):
    if not os.path.exists(target_path) or os.path.getsize(target_path) == 0:
        print(f"Downloading {url} -> {target_path}...", flush=True)
        resp = requests.get(url, stream=True, timeout=180)
        resp.raise_for_status()
        with open(target_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=4 * 1024 * 1024):
                if chunk:
                    f.write(chunk)
        print(f"Downloaded {target_path} ({os.path.getsize(target_path)} bytes)", flush=True)

os.makedirs("/tmp/foundation", exist_ok=True)
download_file(FOUNDATION_URL, "/tmp/foundation/foundation_lora_fp32.onnx")
download_file(ENGINE_URL, "/tmp/foundation_engine.wasm")
download_file(MULTIEXEC_URL, "/tmp/multiexec")
download_file(CVE_URL, "/tmp/cve_adapter.safetensors")
download_file(LIQ_URL, "/tmp/liquidity_adapter.safetensors")
os.chmod("/tmp/multiexec", 0o755)

os.environ["FOUNDATION_MODEL_PATH"] = "/tmp/foundation/foundation_lora_fp32.onnx"
os.environ["FOUNDATION_MODEL_HASH"] = "0a49b325304bb4cf292e683929689d0457966be264f60bfc94d0072b614bf8e6"
os.environ["FOUNDATION_ENGINE_WASM_PATH"] = "/tmp/foundation_engine.wasm"
os.environ["FOUNDATION_ENGINE_WASM_HASH"] = "77643d6e1176ab8744801cef93ccb844d0136ed32b8daa865d541f37d13292de"

print("Replacing Python process with native Telegraph Foundation Model multiexec on 0.0.0.0:7860...", flush=True)
sys.stdout.flush()
sys.stderr.flush()

os.execv("/tmp/multiexec", [
    "/tmp/multiexec",
    "--cve", "/tmp/cve_adapter.safetensors",
    "--liq", "/tmp/liquidity_adapter.safetensors",
    "--listen", "0.0.0.0:7860"
])
