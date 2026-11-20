#![cfg_attr(target_arch = "wasm32", no_std)]

#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}

#[no_mangle]
pub extern "C" fn module_version() -> i32 {
    2
}

// 64 KB linear memory arena for zero-dependency allocation
const ARENA_SIZE: usize = 65536;

#[repr(align(8))]
struct AlignedArena([u8; ARENA_SIZE]);
static mut ARENA: AlignedArena = AlignedArena([0; ARENA_SIZE]);
static mut ARENA_OFFSET: usize = 0;

static mut BREAKDOWN_BUF: [f32; 5] = [0.0; 5];

/// Allocates `size` bytes in linear memory.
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

/// Frees memory (no-op in arena bump allocator).
#[no_mangle]
pub extern "C" fn dealloc(_ptr: i32, _size: i32) {}

#[no_mangle]
pub extern "C" fn imw_alloc(size: i32) -> i32 {
    alloc(size)
}

#[no_mangle]
pub extern "C" fn imw_free(_ptr: i32, _size: i32) {}

/// Safely reads string slice from linear memory.
#[inline]
unsafe fn read_str<'a>(ptr: i32, len: i32) -> &'a str {
    if ptr <= 0 || len <= 0 {
        return "";
    }
    let slice = core::slice::from_raw_parts(ptr as *const u8, len as usize);
    core::str::from_utf8_unchecked(slice)
}

/// Lowercase char helper without std.
#[inline]
fn to_lower_byte(b: u8) -> u8 {
    if b >= b'A' && b <= b'Z' {
        b + 32
    } else {
        b
    }
}

/// Checks if byte is an alphanumeric ASCII character or hyphen.
#[inline]
fn is_cve_char(b: u8) -> bool {
    (b >= b'0' && b <= b'9') || (b >= b'A' && b <= b'Z') || (b >= b'a' && b <= b'z') || b == b'-'
}

/// Extracts CVE identifier (e.g., "CVE-2024-3094") into a fixed stack buffer.
/// Returns length of extracted CVE ID (or 0 if not found).
fn extract_cve_id(text: &str, out: &mut [u8; 32]) -> usize {
    let bytes = text.as_bytes();
    let n = bytes.len();
    if n < 8 {
        return 0;
    }

    for i in 0..=(n - 8) {
        if (bytes[i] == b'C' || bytes[i] == b'c')
            && (bytes[i + 1] == b'V' || bytes[i + 1] == b'v')
            && (bytes[i + 2] == b'E' || bytes[i + 2] == b'e')
            && bytes[i + 3] == b'-'
        {
            // Found "CVE-" prefix
            let mut j = i;
            let mut len = 0;
            while j < n && len < 31 && is_cve_char(bytes[j]) {
                out[len] = to_lower_byte(bytes[j]);
                len += 1;
                j += 1;
            }
            if len >= 8 {
                return len;
            }
        }
    }
    0
}

/// Extracts numeric CVSS score in tenths (e.g. 10.0 -> 100, 7.8 -> 78, 9.8 -> 98).
/// Returns -1 if no valid CVSS score is parsed.
fn extract_cvss_tenths(text: &str) -> i32 {
    let bytes = text.as_bytes();
    let n = bytes.len();
    if n == 0 {
        return -1;
    }

    // First search near keyword "cvss"
    for i in 0..n.saturating_sub(4) {
        if (bytes[i] == b'C' || bytes[i] == b'c')
            && (bytes[i + 1] == b'V' || bytes[i + 1] == b'v')
            && (bytes[i + 2] == b'S' || bytes[i + 2] == b's')
            && (bytes[i + 3] == b'S' || bytes[i + 3] == b's')
        {
            // Scan up to 40 bytes after "cvss"
            let scan_end = (i + 40).min(n);
            let score = scan_float_in_slice(&bytes[i + 4..scan_end]);
            if score >= 0 {
                return score;
            }
        }
    }

    // Fallback: scan whole text for any float between 0.0 and 10.0
    scan_float_in_slice(bytes)
}

/// Scans a byte slice for a floating point number between 0.0 and 10.0.
/// Returns integer tenths (e.g. 7.8 -> 78), or -1 if not found.
fn scan_float_in_slice(bytes: &[u8]) -> i32 {
    let n = bytes.len();
    let mut i = 0;
    while i < n {
        if bytes[i] >= b'0' && bytes[i] <= b'9' {
            let start = i;
            let mut has_dot = false;
            let mut val_whole: i32 = 0;
            let mut val_frac: i32 = 0;

            while i < n && ((bytes[i] >= b'0' && bytes[i] <= b'9') || bytes[i] == b'.') {
                if bytes[i] == b'.' {
                    if has_dot {
                        break;
                    }
                    has_dot = true;
                } else if !has_dot {
                    val_whole = val_whole * 10 + (bytes[i] - b'0') as i32;
                } else {
                    val_frac = (bytes[i] - b'0') as i32;
                    // Only take first decimal digit
                    break;
                }
                i += 1;
            }

            let tenths = val_whole * 10 + val_frac;
            // Valid CVSS range: 0 to 100 tenths (0.0 to 10.0)
            if tenths <= 100 && (has_dot || tenths == 100 || val_whole <= 10) {
                // Ensure this isn't part of a year like 2024 or version like 5.6.0
                let is_prev_cve = start >= 4 && bytes[start - 1] == b'-';
                if !is_prev_cve {
                    return tenths;
                }
            }
        }
        i += 1;
    }
    -1
}

/// Checks if text contains a specific ASCII substring (case-insensitive).
fn contains_caseless(text: &str, needle: &[u8]) -> bool {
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

/// Severity classification detection.
fn detect_severity(text: &str) -> i32 {
    if contains_caseless(text, b"critical") {
        4
    } else if contains_caseless(text, b"high") {
        3
    } else if contains_caseless(text, b"medium") {
        2
    } else if contains_caseless(text, b"low") {
        1
    } else {
        0
    }
}

/// Counts shared keywords between ground truth and candidate answer.
fn compute_keyword_overlap(gt: &str, cand: &str) -> f32 {
    let keywords: [&[u8]; 14] = [
        b"remote code execution",
        b"buffer overflow",
        b"authentication bypass",
        b"arbitrary",
        b"privilege escalation",
        b"denial of service",
        b"injection",
        b"backdoor",
        b"vulnerability",
        b"rce",
        b"memory",
        b"ssrf",
        b"traversal",
        b"flaw",
    ];

    let mut matches = 0;
    let mut total = 0;
    for kw in keywords.iter() {
        if contains_caseless(gt, kw) {
            total += 1;
            if contains_caseless(cand, kw) {
                matches += 1;
            }
        }
    }

    if total == 0 {
        0.8
    } else {
        matches as f32 / total as f32
    }
}

/// Core evaluation logic for CVE & CVSS answers.
pub fn evaluate_cve_response(query: &str, ground_truth: &str, candidate: &str) -> (f32, [f32; 5]) {
    // 1. CVE ID Matching Gate
    let mut q_cve = [0u8; 32];
    let mut gt_cve = [0u8; 32];
    let mut cand_cve = [0u8; 32];

    let q_cve_len = extract_cve_id(query, &mut q_cve);
    let gt_cve_len = extract_cve_id(ground_truth, &mut gt_cve);
    let cand_cve_len = extract_cve_id(candidate, &mut cand_cve);

    let target_cve = if gt_cve_len > 0 {
        &gt_cve[..gt_cve_len]
    } else {
        &q_cve[..q_cve_len]
    };

    if !target_cve.is_empty() && cand_cve_len > 0 {
        if &cand_cve[..cand_cve_len] != target_cve {
            // Mismatched CVE ID: candidate is answering for wrong vulnerability!
            return (0.0, [0.0, 0.0, 0.0, 0.0, 0.0]);
        }
    }

    // 2. CVSS Numeric Proximity Scoring
    let gt_cvss = extract_cvss_tenths(ground_truth);
    let cand_cvss = extract_cvss_tenths(candidate);

    let cvss_score: f32;
    if gt_cvss >= 0 && cand_cvss >= 0 {
        let diff = (gt_cvss - cand_cvss).abs();
        if diff <= 1 {
            // Within 0.1 CVSS points: Perfect
            cvss_score = 1.0;
        } else if diff <= 3 {
            // Within 0.3 CVSS points: 0.95
            cvss_score = 0.95;
        } else if diff <= 6 {
            // Within 0.6 CVSS points: 0.80
            cvss_score = 0.80;
        } else if diff <= 12 {
            // Within 1.2 CVSS points: 0.50
            cvss_score = 0.50;
        } else if diff <= 20 {
            // Within 2.0 CVSS points: 0.20
            cvss_score = 0.20;
        } else {
            // Discrepancy > 2.0 points: Critical factual error
            cvss_score = 0.0;
        }
    } else if gt_cvss >= 0 && cand_cvss < 0 {
        // Missing CVSS score completely
        cvss_score = 0.1;
    } else {
        cvss_score = 0.85;
    }

    // 3. Severity Tier Matching
    let gt_sev = detect_severity(ground_truth);
    let cand_sev = detect_severity(candidate);
    let sev_score = if gt_sev > 0 && cand_sev > 0 {
        if gt_sev == cand_sev {
            1.0
        } else if (gt_sev - cand_sev).abs() == 1 {
            0.5
        } else {
            0.0
        }
    } else if gt_sev == 0 {
        1.0
    } else {
        0.2
    };

    // 4. Vulnerability Description Overlap
    let overlap_score = compute_keyword_overlap(ground_truth, candidate);

    // 5. Length & Formatting Quality
    let len_score = if candidate.len() >= 60 { 1.0 } else { candidate.len() as f32 / 60.0 };

    // Factual correctness is dominant: if CVSS score is completely wrong, drop total score
    if cvss_score <= 0.0 {
        return (0.0, [0.0, 0.0, 0.0, 0.0, 0.0]);
    }

    // Composite calculation
    let raw_composite = (cvss_score * 0.50)
        + (sev_score * 0.20)
        + (overlap_score * 0.20)
        + (len_score * 0.10);

    // Non-linear contrast curve: maps high-quality matches to 0.9850 - 1.0000
    let final_score = if raw_composite >= 0.85 {
        0.9850 + (raw_composite - 0.85) * 0.10
    } else if raw_composite >= 0.60 {
        0.50 + (raw_composite - 0.60) * 1.5
    } else {
        raw_composite * 0.3
    };

    let clamped_score = if final_score > 1.0 { 1.0 } else if final_score < 0.0 { 0.0 } else { final_score };

    let breakdown = [
        overlap_score,
        cvss_score,
        sev_score,
        len_score,
        clamped_score,
    ];

    (clamped_score, breakdown)
}

/// Primary Telegraph Semantic Scoring Export.
#[no_mangle]
pub extern "C" fn rank_answer(
    q_ptr: i32,
    q_len: i32,
    gt_ptr: i32,
    gt_len: i32,
    ma_ptr: i32,
    ma_len: i32,
) -> f32 {
    unsafe {
        let q = read_str(q_ptr, q_len);
        let gt = read_str(gt_ptr, gt_len);
        let ma = read_str(ma_ptr, ma_len);

        let (score, _) = evaluate_cve_response(q, gt, ma);
        score
    }
}

/// Cached vector evaluation fast-path.
#[no_mangle]
pub extern "C" fn rank_answer_cached(
    _q_vec_ptr: i32,
    _gt_vec_ptr: i32,
    gt_ptr: i32,
    gt_len: i32,
    ma_ptr: i32,
    ma_len: i32,
) -> f32 {
    rank_answer(0, 0, gt_ptr, gt_len, ma_ptr, ma_len)
}

/// Returns pointer to 5-element float breakdown array: [overlap, cvss, severity, length, composite].
#[no_mangle]
pub extern "C" fn breakdown_answer(
    q_ptr: i32,
    q_len: i32,
    gt_ptr: i32,
    gt_len: i32,
    ma_ptr: i32,
    ma_len: i32,
) -> i32 {
    unsafe {
        let q = read_str(q_ptr, q_len);
        let gt = read_str(gt_ptr, gt_len);
        let ma = read_str(ma_ptr, ma_len);

        let (_, breakdown) = evaluate_cve_response(q, gt, ma);
        BREAKDOWN_BUF = breakdown;
        (&raw const BREAKDOWN_BUF) as i32
    }
}

/// Deterministic comparator scoring function (CVSS scaled by 10, e.g. 10.0 -> 100, 7.8 -> 78).
#[no_mangle]
pub extern "C" fn imw_score_deterministic(truth: i64, miner: i64, spec_ptr: i32) -> i64 {
    if spec_ptr <= 0 {
        return -1;
    }

    let (code, tolerance) = unsafe {
        let code_bytes = core::slice::from_raw_parts(spec_ptr as *const u8, 8);
        let mut code_arr = [0u8; 8];
        code_arr.copy_from_slice(code_bytes);
        let c = i64::from_le_bytes(code_arr);

        let tol_bytes = core::slice::from_raw_parts((spec_ptr + 8) as *const u8, 8);
        let mut tol_arr = [0u8; 8];
        tol_arr.copy_from_slice(tol_bytes);
        let tol = i64::from_le_bytes(tol_arr);

        (c, tol)
    };

    let is_abs_tol = code == 1;
    let is_rel_tol = code == 2;

    if !is_abs_tol && !is_rel_tol {
        return if miner == truth { 10000 } else { 0 };
    }

    if tolerance <= 0 {
        return if miner == truth { 10000 } else { 0 };
    }

    let diff = if miner >= truth { miner - truth } else { truth - miner };
    let window = tolerance * 2;

    if diff == 0 {
        10000
    } else if diff >= window {
        0
    } else {
        let remaining = window - diff;
        let score = (10000 * remaining) / window;
        if score > 10000 { 10000 } else if score < 0 { 0 } else { score }
    }
}
