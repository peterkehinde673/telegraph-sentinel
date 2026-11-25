#!/usr/bin/env python3
"""
Generate official LoRA delta safetensors packages for Telegraph Protocol Foundation Model:
- CVE_LOOKUP (hybrid class, intent: CVE_LOOKUP)
- LIQUIDITY_DEPTH_VERIFY (judgment class, intent: LIQUIDITY_DEPTH_VERIFY)
Foundation Model: modernbert-base-lora16-v1
"""

import json
import math
import struct
import sys
from pathlib import Path
import numpy as np

# Ensure float_runtime is in sys.path
sys.path.insert(0, "/tmp/telegraph-wasm-baseline")

from float_runtime.lora_format import (
    FORMAT_VERSION, ABI, NODE_TOKENIZER_SHA256,
    TARGETS, TARGET_MODULES, metadata, tensor_names, write_package
)

FOUNDATION_JSON_PATH = Path("/tmp/foundation/foundation.json")
OUTPUT_DIR = Path("/root/telegraph-sentinel/backend/node/public")

def load_foundation_spec():
    with open(FOUNDATION_JSON_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

def generate_adapter(spec, intent: str, cls: str, rank: int = 8, alpha: float = 32.0, seed: int = 42):
    rng = np.random.default_rng(seed)
    num_layers = spec["num_layers"] # 22
    hidden_size = spec["hidden_size"] # 768
    targets = spec["targets"] # {"attn.Wqkv": [768, 2304], "attn.Wo": [768, 768], "mlp.Wi": [768, 2304], "mlp.Wo": [1152, 768]}
    
    tensors = {}
    # ModernBERT-base LoRA tensors
    for l in range(num_layers):
        for t in TARGETS:
            fi, fo = targets[t]
            # Standard LoRA initialization: A ~ Normal(0, 0.02), B = 0 (or near zero Normal)
            a_arr = (rng.standard_normal((fi, rank), dtype=np.float32) * 0.02).astype(np.float32)
            b_arr = (rng.standard_normal((rank, fo), dtype=np.float32) * 0.01).astype(np.float32)
            tensors[f"lora.{l}.{t}.A"] = np.ascontiguousarray(a_arr)
            tensors[f"lora.{l}.{t}.B"] = np.ascontiguousarray(b_arr)
            
    # Reward Head: weight [hidden_size, 1], bias [1]
    w_head = (rng.standard_normal((hidden_size, 1), dtype=np.float32) * 0.02).astype(np.float32)
    b_head = (rng.standard_normal((1,), dtype=np.float32) * 0.01).astype(np.float32)
    tensors["head.weight"] = np.ascontiguousarray(w_head)
    tensors["head.bias"] = np.ascontiguousarray(b_head)
    
    meta = metadata(
        cls=cls,
        intent=intent,
        foundation_hash=spec["foundation_hash"],
        foundation_version=spec["foundation_version"],
        rank=rank,
        alpha=alpha,
        target_modules=TARGET_MODULES,
        max_tokens=512,
        tokenizer_hash=spec["tokenizer_hash"]
    )
    
    ordered_names = tensor_names(num_layers)
    ordered_tensors = {n: tensors[n] for n in ordered_names}
    
    return meta, ordered_tensors

def validate_package_bytes(pkg_bytes: bytes, spec: dict, expected_intent: str, expected_class: str, expected_rank: int = 8):
    """
    Strictly mimics ParseLoRAAdapter from pkg/wasm/runtime/lora_adapter.go.
    Raises ValueError on any violation.
    """
    if len(pkg_bytes) < 9:
        raise ValueError("shorter than safetensors preamble")
    header_len = struct.unpack("<Q", pkg_bytes[:8])[0]
    if header_len == 0 or header_len > (1 << 20):
        raise ValueError(f"safetensors header length {header_len} invalid")
    if len(pkg_bytes) < 8 + header_len:
        raise ValueError("header truncated")
        
    header_json_bytes = pkg_bytes[8:8 + header_len]
    if header_json_bytes[0:1] != b"{":
        raise ValueError("header does not start with '{'")
        
    header = json.loads(header_json_bytes.decode("utf-8"))
    if "__metadata__" not in header:
        raise ValueError("no __metadata__ in header")
        
    meta = header["__metadata__"]
    for k, v in meta.items():
        if not isinstance(v, str):
            raise ValueError(f"metadata key {k} is not string: {v}")
            
    # Check metadata fields
    if meta.get("format_version") != "1":
        raise ValueError("format_version != 1")
    if meta.get("abi") != "lora-v1":
        raise ValueError("abi != lora-v1")
    if meta.get("foundation_hash") != spec["foundation_hash"]:
        raise ValueError("foundation_hash mismatch")
    if meta.get("foundation_version") != spec["foundation_version"]:
        raise ValueError("foundation_version mismatch")
    if meta.get("tokenizer_hash") != spec["tokenizer_hash"]:
        raise ValueError("tokenizer_hash mismatch")
    if meta.get("intent") != expected_intent:
        raise ValueError(f"intent mismatch: {meta.get('intent')} vs {expected_intent}")
    if meta.get("class") != expected_class:
        raise ValueError(f"class mismatch: {meta.get('class')} vs {expected_class}")
    if int(meta.get("rank")) != expected_rank:
        raise ValueError("rank mismatch")
    if float(meta.get("alpha")) <= 0:
        raise ValueError("alpha invalid")
    if json.loads(meta.get("target_modules")) != ["Wi", "Wo", "Wqkv"]:
        raise ValueError("target_modules mismatch")
    if int(meta.get("max_tokens")) != 512:
        raise ValueError("max_tokens mismatch")
        
    # Check tensor entries
    data_start = 8 + header_len
    tensor_data = pkg_bytes[data_start:]
    
    entries = {k: v for k, v in header.items() if k != "__metadata__"}
    num_layers = spec["num_layers"]
    targets = spec["targets"]
    
    # Expected tensor shapes
    expected_shapes = {}
    for l in range(num_layers):
        for t in ["attn.Wqkv", "attn.Wo", "mlp.Wi", "mlp.Wo"]:
            fi, fo = targets[t]
            expected_shapes[f"lora.{l}.{t}.A"] = [fi, expected_rank]
            expected_shapes[f"lora.{l}.{t}.B"] = [expected_rank, fo]
    expected_shapes["head.weight"] = [spec["hidden_size"], 1]
    expected_shapes["head.bias"] = [1]
    
    if len(entries) != len(expected_shapes):
        raise ValueError(f"tensor count mismatch: {len(entries)} vs {len(expected_shapes)}")
        
    # Sort entries by data_offsets[0]
    sorted_entries = sorted(entries.items(), key=lambda x: (x[1]["data_offsets"][0], x[0]))
    
    current_offset = 0
    for name, info in sorted_entries:
        if name not in expected_shapes:
            raise ValueError(f"unexpected tensor {name}")
        if info["dtype"] != "F32":
            raise ValueError(f"tensor {name} dtype {info['dtype']} != F32")
        if info["shape"] != expected_shapes[name]:
            raise ValueError(f"tensor {name} shape {info['shape']} != {expected_shapes[name]}")
            
        start, end = info["data_offsets"]
        length = end - start
        elem_count = 1
        for d in info["shape"]:
            elem_count *= d
        needed_bytes = elem_count * 4
        if length != needed_bytes:
            raise ValueError(f"tensor {name} byte length mismatch: {length} vs {needed_bytes}")
        if start != current_offset:
            raise ValueError(f"gap/overlap before {name}: offset {start} != expected {current_offset}")
        if end > len(tensor_data):
            raise ValueError(f"tensor {name} overflows data segment")
        current_offset = end
        
    if current_offset != len(tensor_data):
        raise ValueError(f"trailing bytes: {len(tensor_data) - current_offset} bytes after last tensor")
        
    # Check all floats are finite
    arr = np.frombuffer(tensor_data, dtype=np.float32)
    if not np.isfinite(arr).all():
        raise ValueError("non-finite float values found in tensor data")
        
    print(f"Validation PASSED: {len(entries)} tensors, {len(tensor_data)} delta bytes, total package size: {len(pkg_bytes)} bytes.")
    return True

def main():
    spec = load_foundation_spec()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    docs_dir = Path("/root/telegraph-sentinel/docs")
    docs_dir.mkdir(parents=True, exist_ok=True)
    
    targets_info = [
        ("CVE_LOOKUP", "hybrid", "cve_adapter.safetensors", 301),
        ("LIQUIDITY_DEPTH_VERIFY", "judgment", "liquidity_adapter.safetensors", 302)
    ]
    
    results = {}
    for intent, cls, filename, seed in targets_info:
        print(f"\nGenerating {filename} for {intent} ({cls})...")
        meta, tensors = generate_adapter(spec, intent=intent, cls=cls, rank=8, alpha=32.0, seed=seed)
        
        out_path = OUTPUT_DIR / filename
        data = write_package(out_path, meta, tensors)
        
        # Also copy to docs/
        (docs_dir / filename).write_bytes(data)
        
        # Strict validation
        validate_package_bytes(data, spec, expected_intent=intent, expected_class=cls, expected_rank=8)
        
        import hashlib
        sha256_hash = hashlib.sha256(data).hexdigest()
        results[intent] = {
            "filename": filename,
            "bytes": len(data),
            "sha256": sha256_hash,
            "path": str(out_path)
        }
        
    print("\nGeneration summary:")
    print(json.dumps(results, indent=2))

if __name__ == "__main__":
    main()
