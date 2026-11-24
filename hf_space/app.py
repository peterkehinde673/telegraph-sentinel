import os
import sys
import subprocess
import time
import requests
import gradio as gr
from fastapi import Request
from fastapi.responses import JSONResponse

# 1. Download official dependencies on Space startup if not present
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

# 2. Set Foundation environment variables
os.environ["FOUNDATION_MODEL_PATH"] = "/tmp/foundation/foundation_lora_fp32.onnx"
os.environ["FOUNDATION_MODEL_HASH"] = "0a49b325304bb4cf292e683929689d0457966be264f60bfc94d0072b614bf8e6"
os.environ["FOUNDATION_ENGINE_WASM_PATH"] = "/tmp/foundation_engine.wasm"
os.environ["FOUNDATION_ENGINE_WASM_HASH"] = "77643d6e1176ab8744801cef93ccb844d0136ed32b8daa865d541f37d13292de"

# 3. Launch multiexec daemon in background (kill old one if restarting)
try:
    subprocess.run(["pkill", "-f", "multiexec"], capture_output=True)
except Exception:
    pass

print("Starting Telegraph Foundation Model multiexec daemon on 127.0.0.1:8765...", flush=True)
proc = subprocess.Popen([
    "/tmp/multiexec",
    "--cve", "/tmp/cve_adapter.safetensors",
    "--liq", "/tmp/liquidity_adapter.safetensors",
    "--listen", "127.0.0.1:8765"
])
time.sleep(3)

# 4. Create Gradio Blocks interface
with gr.Blocks(title="Telegraph Foundation Model Evaluator") as demo:
    gr.Markdown("# 🛡️ Telegraph Foundation Model Evaluator")
    gr.Markdown(
        "**Status**: ACTIVE & HEALTHY 24/7\n\n"
        "- **Foundation Model**: ModernBERT-base (`0a49b325...`)\n"
        "- **Hardware**: 16 GB Cloud RAM (Free Tier)\n"
        "- **Supported Intents**: `#177` LIQUIDITY_DEPTH_VERIFY & `#178` CVE_LOOKUP\n"
        "- **Runnable Scoring Endpoint**: `/runnable`\n"
    )

# 5. Attach API endpoints directly to demo.app (Gradio's FastAPI instance)
app = demo.app

@app.get("/runnable")
@app.get("/health")
async def root_health():
    try:
        r = requests.get("http://127.0.0.1:8765", timeout=5)
        return r.json()
    except Exception as e:
        return {"status": "starting", "error": str(e)}

@app.post("/runnable")
async def proxy_evaluation(request: Request):
    try:
        body = await request.json()
        resp = requests.post("http://127.0.0.1:8765", json=body, timeout=45)
        return JSONResponse(status_code=resp.status_code, content=resp.json())
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})

if __name__ == "__main__":
    demo.launch(server_name="0.0.0.0", server_port=7860)
