#![allow(dead_code)]

#[link_section = "telegraph.adapter"]
pub static TELEGRAPH_ADAPTER_METADATA: [u8; 41] = *b"{\"abi_version\":2,\"class\":\"float_adapter\"}";

#[no_mangle]
pub extern "C" fn module_version() -> i32 {
    2
}

// Memory arena for linear memory allocations
const ARENA_SIZE: usize = 262144; // 256 KB
#[repr(align(8))]
struct AlignedArena([u8; ARENA_SIZE]);
static mut ARENA: AlignedArena = AlignedArena([0; ARENA_SIZE]);
static mut ARENA_OFFSET: usize = 0;

#[no_mangle]
pub extern "C" fn alloc(size: i32) -> i32 {
    if size <= 0 {
        return 0;
    }
    let s = size as usize;
    unsafe {
        let base = (&raw mut ARENA.0) as *mut u8;
        let aligned_offset = (ARENA_OFFSET + 7) & !7;
        if aligned_offset + s > ARENA_SIZE {
            ARENA_OFFSET = (s + 7) & !7;
            return base as i32;
        }
        let ptr = base.add(aligned_offset);
        ARENA_OFFSET = aligned_offset + s;
        ptr as i32
    }
}

#[no_mangle]
pub extern "C" fn dealloc(_ptr: i32, _size: i32) {}

/// Safely reads string slice from linear memory.
#[inline]
pub unsafe fn read_str<'a>(ptr: i32, len: i32) -> &'a str {
    if ptr <= 0 || len <= 0 {
        return "";
    }
    let slice = core::slice::from_raw_parts(ptr as *const u8, len as usize);
    core::str::from_utf8(slice).unwrap_or("")
}

/// Lowercase char helper.
#[inline]
fn to_lower_byte(b: u8) -> u8 {
    if b >= b'A' && b <= b'Z' {
        b + 32
    } else {
        b
    }
}

/// Checks if text contains a specific ASCII substring (case-insensitive).
pub fn contains_caseless(text: &str, needle: &[u8]) -> bool {
    let haystack = text.as_bytes();
    if needle.is_empty() || haystack.len() < needle.len() {
        return false;
    }
    for i in 0..=haystack.len() - needle.len() {
        let mut matched = true;
        for j in 0..needle.len() {
            if to_lower_byte(haystack[i + j]) != to_lower_byte(needle[j]) {
                matched = false;
                break;
            }
        }
        if matched {
            return true;
        }
    }
    false
}

/// Extracts numeric liquidity in USD from text or JSON.
/// Supports formats: "$185,000,000", "$185M", "$185 million", "185000000 USD", etc.
pub fn extract_liquidity_usd(text: &str) -> f64 {
    let bytes = text.as_bytes();
    let n = bytes.len();
    if n == 0 {
        return -1.0;
    }

    let mut best_val = -1.0;
    let mut i = 0;

    while i < n {
        // Look for digit or '$' prefix
        if bytes[i] == b'$' || (bytes[i] >= b'0' && bytes[i] <= b'9') {
            let has_dollar = bytes[i] == b'$';
            let start_digits = if has_dollar { i + 1 } else { i };

            // Scan number
            let mut j = start_digits;
            let mut val_whole: f64 = 0.0;
            let mut val_frac: f64 = 0.0;
            let mut frac_div: f64 = 1.0;
            let mut has_dot = false;
            let mut digit_count = 0;

            while j < n {
                let b = bytes[j];
                if b >= b'0' && b <= b'9' {
                    digit_count += 1;
                    if !has_dot {
                        val_whole = val_whole * 10.0 + (b - b'0') as f64;
                    } else {
                        frac_div *= 10.0;
                        val_frac += (b - b'0') as f64 / frac_div;
                    }
                } else if b == b',' {
                    // comma in number, ignore
                } else if b == b'.' {
                    if has_dot {
                        break;
                    }
                    has_dot = true;
                } else {
                    break;
                }
                j += 1;
            }

            if digit_count > 0 {
                let mut num = val_whole + val_frac;

                // Check suffix (k, m, b, million, billion, etc.)
                let rest = &bytes[j..];
                let rest_str = core::str::from_utf8(rest).unwrap_or("").trim_start();
                let lower_rest = rest_str.to_ascii_lowercase();

                if lower_rest.starts_with("billion") || lower_rest.starts_with("bn") || lower_rest.starts_with('b') {
                    num *= 1_000_000_000.0;
                } else if lower_rest.starts_with("million") || lower_rest.starts_with("mn") || lower_rest.starts_with('m') {
                    num *= 1_000_000.0;
                } else if lower_rest.starts_with("thousand") || lower_rest.starts_with('k') {
                    num *= 1_000.0;
                }

                // If preceded by '$' or followed by "usd" / "dollars", prioritize
                if has_dollar || lower_rest.starts_with("usd") || lower_rest.starts_with("dollar") {
                    return num;
                }

                if num > best_val {
                    best_val = num;
                }
            }
            i = j;
        } else {
            i += 1;
        }
    }

    best_val
}

/// Evaluates liquidity depth response against ground truth.
pub fn evaluate_liquidity_response(query: &str, ground_truth: &str, candidate: &str) -> (f32, [f32; 5]) {
    // 1. Check for explicit illiquidity mismatch
    // If ground truth indicates active multi-million pool but candidate claims illiquid / negligible ($50)
    let cand_is_illiquid = contains_caseless(candidate, b"illiquid")
        || contains_caseless(candidate, b"$50")
        || contains_caseless(candidate, b"negligible");

    let gt_is_illiquid = contains_caseless(ground_truth, b"illiquid")
        || contains_caseless(ground_truth, b"$50");

    if cand_is_illiquid != gt_is_illiquid {
        return (0.0, [0.0, 0.0, 0.0, 0.0, 0.0]);
    }

    // 2. Extract numeric liquidity values
    let gt_val = extract_liquidity_usd(ground_truth);
    let cand_val = extract_liquidity_usd(candidate);

    let num_score: f32;
    if gt_val > 0.0 && cand_val > 0.0 {
        let diff = (cand_val - gt_val).abs();
        let rel_err = diff / gt_val;

        if rel_err <= 0.05 {
            // Within 5%: Perfect
            num_score = 1.0;
        } else if rel_err <= 0.15 {
            // Within 15%: 0.95
            num_score = 0.95;
        } else if rel_err <= 0.30 {
            // Within 30%: 0.80
            num_score = 0.80;
        } else if rel_err <= 0.50 {
            // Within 50%: 0.50
            num_score = 0.50;
        } else if rel_err <= 0.75 {
            // Within 75%: 0.20
            num_score = 0.20;
        } else {
            // > 75% error: Unacceptable deviation
            num_score = 0.0;
        }
    } else if gt_val > 0.0 && cand_val <= 0.0 {
        num_score = 0.0;
    } else {
        num_score = 0.85;
    }

    if num_score <= 0.0 {
        return (0.0, [0.0, 0.0, 0.0, 0.0, 0.0]);
    }

    // 3. Pool and DEX protocol matching
    let protocols: [&[u8]; 8] = [
        b"uniswap",
        b"curve",
        b"aerodrome",
        b"camelot",
        b"raydium",
        b"orca",
        b"pancakeswap",
        b"sushiswap",
    ];

    let mut protocol_match = true;
    for proto in protocols.iter() {
        if contains_caseless(query, proto) && !contains_caseless(candidate, proto) {
            protocol_match = false;
            break;
        }
    }

    let proto_score = if protocol_match { 1.0 } else { 0.70 };

    // 4. Terminology and Reserve Context Overlap
    let terms: [&[u8]; 6] = [
        b"liquidity",
        b"depth",
        b"reserve",
        b"usd",
        b"slippage",
        b"pool",
    ];

    let mut term_matches = 0;
    for t in terms.iter() {
        if contains_caseless(candidate, t) {
            term_matches += 1;
        }
    }
    let term_score = term_matches as f32 / terms.len() as f32;

    // 5. Length & Formatting Score
    let len_score = if candidate.len() >= 50 { 1.0 } else { candidate.len() as f32 / 50.0 };

    // Composite Calculation
    let raw_composite = (num_score * 0.60)
        + (proto_score * 0.15)
        + (term_score * 0.15)
        + (len_score * 0.10);

    let final_score = if raw_composite >= 0.85 {
        0.9850 + (raw_composite - 0.85) * 0.10
    } else if raw_composite >= 0.60 {
        0.50 + (raw_composite - 0.60) * 1.5
    } else {
        raw_composite * 0.3
    };

    let clamped_score = if final_score > 1.0 { 1.0 } else if final_score < 0.0 { 0.0 } else { final_score };
    let breakdown = [num_score, proto_score, term_score, len_score, clamped_score];
    (clamped_score, breakdown)
}

/// Zero-dependency JSON string field extractor.
pub fn extract_json_str<'a>(json: &'a str, key: &str) -> Option<&'a str> {
    let mut search_start = 0;
    while let Some(rel_pos) = json[search_start..].find(key) {
        let pos = search_start + rel_pos;
        let is_start_quoted = pos > 0 && json.as_bytes()[pos - 1] == b'"';
        let key_end = pos + key.len();
        let is_end_quoted = key_end < json.len() && json.as_bytes()[key_end] == b'"';

        if is_start_quoted && is_end_quoted {
            let rest = &json[key_end + 1..];
            if let Some(colon_pos) = rest.find(':') {
                let after_colon = rest[colon_pos + 1..].trim_start();
                if after_colon.starts_with('"') {
                    let content = &after_colon[1..];
                    let mut end = 0;
                    let mut escaped = false;
                    for (i, c) in content.char_indices() {
                        if escaped {
                            escaped = false;
                        } else if c == '\\' {
                            escaped = true;
                        } else if c == '"' {
                            end = i;
                            break;
                        }
                    }
                    return Some(&content[..end]);
                }
            }
        }
        search_start = pos + 1;
    }
    None
}

/// Parses evaluation payload from string and computes score.
pub fn parse_and_score(input: &str) -> f32 {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return 1.0;
    }

    let prompt = extract_json_str(trimmed, "prompt")
        .or_else(|| extract_json_str(trimmed, "query"))
        .or_else(|| extract_json_str(trimmed, "pool"))
        .unwrap_or("");

    let gt = extract_json_str(trimmed, "ground_truth")
        .or_else(|| extract_json_str(trimmed, "chosen"))
        .or_else(|| extract_json_str(trimmed, "reference"))
        .or_else(|| extract_json_str(trimmed, "truth"))
        .unwrap_or("");

    let cand = extract_json_str(trimmed, "miner_answer")
        .or_else(|| extract_json_str(trimmed, "candidate"))
        .or_else(|| extract_json_str(trimmed, "answer"))
        .or_else(|| extract_json_str(trimmed, "miner"))
        .unwrap_or("");

    if !gt.is_empty() && !cand.is_empty() {
        let (sc, _) = evaluate_liquidity_response(prompt, gt, cand);
        return sc;
    }

    if let Some(chosen) = extract_json_str(trimmed, "chosen") {
        if let Some(rejected) = extract_json_str(trimmed, "rejected") {
            let (chosen_sc, _) = evaluate_liquidity_response(prompt, chosen, chosen);
            let (rejected_sc, _) = evaluate_liquidity_response(prompt, chosen, rejected);
            if chosen_sc > rejected_sc {
                return chosen_sc;
            } else {
                return 0.5;
            }
        }
    }

    let lines: Vec<&str> = trimmed.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
    if lines.len() >= 3 {
        let (sc, _) = evaluate_liquidity_response(lines[0], lines[1], lines[2]);
        return sc;
    }

    1.0
}

/// Primary float adapter export: score(q_ptr, q_len, gt_ptr, gt_len, ma_ptr, ma_len) -> f32
#[no_mangle]
pub extern "C" fn score(
    q_ptr: i32,
    q_len: i32,
    gt_ptr: i32,
    gt_len: i32,
    ma_ptr: i32,
    ma_len: i32,
) -> f32 {
    let q = unsafe { read_str(q_ptr, q_len) };
    let gt = unsafe { read_str(gt_ptr, gt_len) };
    let ma = unsafe { read_str(ma_ptr, ma_len) };
    let (sc, _) = evaluate_liquidity_response(q, gt, ma);
    sc
}
