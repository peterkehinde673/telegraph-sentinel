#!/usr/bin/env bash
set -e

export FOUNDATION_MODEL_PATH="/tmp/foundation/foundation_lora_fp32.onnx"
export FOUNDATION_MODEL_HASH="0a49b325304bb4cf292e683929689d0457966be264f60bfc94d0072b614bf8e6"
export FOUNDATION_ENGINE_WASM_PATH="/tmp/telegraph-wasm-baseline/float_runtime/testdata/foundation_engine.wasm"
export FOUNDATION_ENGINE_WASM_HASH="77643d6e1176ab8744801cef93ccb844d0136ed32b8daa865d541f37d13292de"

BASE_DIR="/root/telegraph-sentinel"

pkill -f "/tmp/multiexec" || true
pkill -f "/tmp/cloudflared tunnel" || true
sleep 1

echo "Starting multiexec on 127.0.0.1:8765..."
/tmp/multiexec \
  --cve "$BASE_DIR/backend/node/public/cve_adapter.safetensors" \
  --liq "$BASE_DIR/backend/node/public/liquidity_adapter.safetensors" \
  --listen 127.0.0.1:8765 > /tmp/multiexec.log 2>&1 &
MULTI_PID=$!

echo "Waiting for multiexec to be ready..."
for i in {1..35}; do
  if grep -q "multiexec listening on" /tmp/multiexec.log 2>/dev/null; then
    echo "multiexec is READY on port 8765!"
    break
  fi
  sleep 1
done

echo "Starting Cloudflare tunnel..."
/tmp/cloudflared tunnel --url http://127.0.0.1:8765 > /tmp/cloudflared.log 2>&1 &
CF_PID=$!

for i in {1..30}; do
  URL=$(grep -oE "https://[a-zA-Z0-9-]+\.trycloudflare\.com" /tmp/cloudflared.log 2>/dev/null | head -n 1 || true)
  if [ -n "$URL" ]; then
    echo "$URL" > /tmp/current_tunnel_url.txt
    echo "=========================================================="
    echo "  OFFICIAL TELEGRAPH FOUNDATION EXECUTOR LIVE AT:"
    echo "  $URL"
    echo "=========================================================="
    break
  fi
  sleep 1
done

# Keep script running to keep daemon alive
wait
