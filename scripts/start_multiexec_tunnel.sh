#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="/root/telegraph-sentinel"
TMP_DIR="/tmp"

export FOUNDATION_MODEL_PATH="/tmp/foundation/foundation_lora_fp32.onnx"
export FOUNDATION_MODEL_HASH="0a49b325304bb4cf292e683929689d0457966be264f60bfc94d0072b614bf8e6"
export FOUNDATION_ENGINE_WASM_PATH="/tmp/telegraph-wasm-baseline/float_runtime/testdata/foundation_engine.wasm"
export FOUNDATION_ENGINE_WASM_HASH="77643d6e1176ab8744801cef93ccb844d0136ed32b8daa865d541f37d13292de"

# Kill existing instances if any
pkill -f "/tmp/multiexec" || true
pkill -f "/tmp/cloudflared tunnel" || true
sleep 1

echo "Starting multiexec..."
/tmp/multiexec \
  --cve "$BASE_DIR/backend/node/public/cve_adapter.safetensors" \
  --liq "$BASE_DIR/backend/node/public/liquidity_adapter.safetensors" \
  --listen 127.0.0.1:8765 > /tmp/multiexec.log 2>&1 &
MULTI_PID=$!
echo "multiexec PID: $MULTI_PID"

echo "Waiting for multiexec to initialize Foundation Model..."
for i in {1..40}; do
  if grep -q "multiexec listening on" /tmp/multiexec.log 2>/dev/null; then
    echo "multiexec ready!"
    break
  fi
  sleep 1
done

echo "Starting Cloudflare tunnel..."
/tmp/cloudflared tunnel --url http://127.0.0.1:8765 > /tmp/cloudflared.log 2>&1 &
CF_PID=$!
echo "cloudflared PID: $CF_PID"

echo "Waiting for Cloudflare tunnel URL..."
TUNNEL_URL=""
for i in {1..25}; do
  TUNNEL_URL=$(grep -oE "https://[a-zA-Z0-9-]+\.trycloudflare\.com" /tmp/cloudflared.log 2>/dev/null | head -n 1 || true)
  if [ -n "$TUNNEL_URL" ]; then
    echo "Tunnel URL: $TUNNEL_URL"
    echo "$TUNNEL_URL" > /tmp/current_tunnel_url.txt
    break
  fi
  sleep 1
done

if [ -z "$TUNNEL_URL" ]; then
  echo "Failed to retrieve Cloudflare tunnel URL."
  exit 1
fi

echo "=========================================================="
echo "  TELEGRAPH MULTI-EXECUTOR IS LIVE"
echo "  Tunnel URL: $TUNNEL_URL"
echo "=========================================================="

# Test self
echo "Testing local endpoint through tunnel..."
curl -s "$TUNNEL_URL" | grep -o "Telegraph Foundation Model LoRA Multi-Executor" || true
