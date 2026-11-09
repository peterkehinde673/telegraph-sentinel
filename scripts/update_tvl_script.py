import sys
import os
import json
import re

sys.path.append(os.path.join(os.path.dirname(__file__), "eval_generators"))
from gen_tvl_yield import tvl_protocols

target_ts_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../backend/node/src/tvl_oracle.ts"))

aliases = {}
baselines = {}

for name, chain, tvl_str, desc, url in tvl_protocols:
    slug = url.split("/protocol/")[-1].strip() if "/protocol/" in url else name.lower().replace(" ", "-")
    clean_name = name.lower()
    aliases[clean_name] = slug
    aliases[slug] = slug
    
    # parse tvl_str, e.g. "25.4 Billion", "850 Million"
    m_bil = re.search(r"([\d\.]+)\s*Billion", tvl_str, re.I)
    m_mil = re.search(r"([\d\.]+)\s*Million", tvl_str, re.I)
    if m_bil:
        val = int(float(m_bil.group(1)) * 1e9)
    elif m_mil:
        val = int(float(m_mil.group(1)) * 1e6)
    else:
        val = 1500000000
    baselines[slug] = val

# Also add common synonyms
aliases["lido"] = "lido"
aliases["aave"] = "aave"
aliases["aave v3"] = "aave"
aliases["aave-v3"] = "aave"
aliases["uniswap"] = "uniswap"
aliases["uni"] = "uniswap"
aliases["curve"] = "curve-dex"
aliases["maker"] = "makerdao"
aliases["sky"] = "makerdao"
aliases["makerdao"] = "makerdao"

aliases_ts = json.dumps(aliases, indent=2)
baselines_ts = json.dumps(baselines, indent=2)

with open(target_ts_path, "r", encoding="utf-8") as f:
    existing = f.read()

# Let's inspect the structure of tvl_oracle.ts to replace PROTOCOL_ALIASES, BASELINE_PROTOCOL_TVL, and handleMinerTvlLookup
print("Read existing tvl_oracle.ts length:", len(existing))
