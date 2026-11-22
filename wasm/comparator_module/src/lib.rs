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

#[link_section = "telegraph.adapter"]
pub static TELEGRAPH_ADAPTER_METADATA: [u8; 38] = *b"{\"abi_version\":1,\"class\":\"comparator\"}";

// Internal static memory arena for node input buffer allocations (zero OS imports)
const ARENA_SIZE: usize = 65536; // 64 KB

#[repr(align(8))]
struct AlignedArena([u8; ARENA_SIZE]);
static mut ARENA: AlignedArena = AlignedArena([0; ARENA_SIZE]);
static mut ARENA_OFFSET: usize = 0;

/// Allocates `size` bytes in linear memory for the Telegraph node to write comparison specs into.
#[no_mangle]
pub extern "C" fn imw_alloc(size: i32) -> i32 {
    if size <= 0 {
        return 0;
    }
    let s = size as usize;
    unsafe {
        // Align to 8 bytes
        let base = (&raw mut ARENA.0) as *mut u8;
        let aligned_offset = (ARENA_OFFSET + 7) & !7;
        if aligned_offset + s > ARENA_SIZE {
            // Synchronous execution: reset offset if arena fills
            ARENA_OFFSET = (s + 7) & !7;
            return base as i32;
        }
        let ptr = base.add(aligned_offset);
        ARENA_OFFSET = aligned_offset + s;
        ptr as i32
    }
}

/// Frees previously allocated memory (no-op in arena bump model).
#[no_mangle]
pub extern "C" fn imw_free(_ptr: i32, _size: i32) {
    // Arena model: individual frees are no-ops
}

/// Core deterministic scoring function required by Telegraph Protocol & Anjoman.
/// 
/// Parameters:
/// - `truth`: Ground-truth integer from reference truth sources.
/// - `miner`: Integer value parsed from miner's response.
/// - `spec_ptr`: Pointer to 16 bytes: [code: i64 (LE), tolerance: i64 (LE)]
/// 
/// Returns score in basis points: 0 to 10000 (10000 = perfect match).
#[no_mangle]
pub extern "C" fn imw_score_deterministic(truth: i64, miner: i64, spec_ptr: i32) -> i64 {
    if spec_ptr <= 0 {
        return -1;
    }

    // Read comparison code and tolerance (16 bytes)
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

    score_rule(truth, miner, code, tolerance)
}

/// Computes the Telegraph reference rule across all deterministic intent codes.
#[inline]
pub fn score_rule(truth: i64, miner: i64, code: i64, tolerance: i64) -> i64 {
    // Anjoman Reference Rule:
    // Code 0: Exact (10000 if miner == truth, else 0. Tolerance ignored)
    // Code 1: AbsTol (error = abs(miner - truth))
    // Code 2: RelTol (error = abs(miner - truth) * 10000 / abs(truth))
    // Code 3: PassFail (Same as Exact)
    // Unknown code: Treated as Exact
    let is_abs_tol = code == 1;
    let is_rel_tol = code == 2;

    if !is_abs_tol && !is_rel_tol {
        // Codes 0, 3, or unknown -> Exact Match
        return if miner == truth { 10000 } else { 0 };
    }

    // If tolerance is 0 or less, only exact match scores
    if tolerance <= 0 {
        return if miner == truth { 10000 } else { 0 };
    }

    let t = truth as i128;
    let m = miner as i128;
    let diff = if m >= t { m - t } else { t - m };

    let error = if is_abs_tol {
        diff
    } else {
        // RelTol: compute in 128 bits to prevent overflow at Wei scale (1e18)
        let t_abs = if t >= 0 { t } else { -t };
        if t_abs == 0 {
            if diff == 0 { 0 } else { 2 * (tolerance as i128) }
        } else {
            (diff.saturating_mul(10000)) / t_abs
        }
    };

    let tol = tolerance as i128;
    let window = tol.saturating_mul(2);

    if error == 0 {
        10000
    } else if error >= window {
        0
    } else {
        // Linear decay: 10000 * (2 * tolerance - error) / (2 * tolerance)
        let remaining = window - error;
        let score = (10000_i128.saturating_mul(remaining)) / window;
        if score > 10000 {
            10000
        } else if score < 0 {
            0
        } else {
            score as i64
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_exact_matches() {
        // Code 0: Exact
        assert_eq!(score_rule(42, 42, 0, 100), 10000);
        assert_eq!(score_rule(42, 43, 0, 100), 0);

        // Code 3: PassFail
        assert_eq!(score_rule(100, 100, 3, 50), 10000);
        assert_eq!(score_rule(100, 99, 3, 50), 0);

        // Unknown code: defaults to Exact
        assert_eq!(score_rule(999, 999, 99, 50), 10000);
        assert_eq!(score_rule(999, 1000, 99, 50), 0);
    }

    #[test]
    fn test_zero_or_negative_tolerance() {
        // Tolerance <= 0 requires exact match even for AbsTol/RelTol
        assert_eq!(score_rule(100, 100, 1, 0), 10000);
        assert_eq!(score_rule(100, 101, 1, 0), 0);
        assert_eq!(score_rule(100, 100, 1, -5), 10000);
        assert_eq!(score_rule(100, 101, 1, -5), 0);

        assert_eq!(score_rule(100, 100, 2, 0), 10000);
        assert_eq!(score_rule(100, 101, 2, 0), 0);
    }

    #[test]
    fn test_abs_tol_linear_decay() {
        let truth = 1000;
        let tol = 100; // window = 200

        // Exact match
        assert_eq!(score_rule(truth, 1000, 1, tol), 10000);

        // Halfway point (error = 100) -> score = 5000
        assert_eq!(score_rule(truth, 1100, 1, tol), 5000);
        assert_eq!(score_rule(truth, 900, 1, tol), 5000);

        // Edge of 2x tolerance window (error = 200) -> score = 0
        assert_eq!(score_rule(truth, 1200, 1, tol), 0);
        assert_eq!(score_rule(truth, 800, 1, tol), 0);

        // Past window (error = 250) -> score = 0
        assert_eq!(score_rule(truth, 1250, 1, tol), 0);
        assert_eq!(score_rule(truth, 750, 1, tol), 0);

        // Quarter point (error = 50) -> score = 7500
        assert_eq!(score_rule(truth, 1050, 1, tol), 7500);
        assert_eq!(score_rule(truth, 950, 1, tol), 7500);
    }

    #[test]
    fn test_rel_tol_basis_points() {
        let truth = 10000;
        let tol = 1000; // 10% tolerance (1000 bps), window = 2000 bps

        // Exact match
        assert_eq!(score_rule(truth, 10000, 2, tol), 10000);

        // 5% error (500 bps) -> error = 500, remaining = 1500, score = 10000 * 1500 / 2000 = 7500
        assert_eq!(score_rule(truth, 10500, 2, tol), 7500);
        assert_eq!(score_rule(truth, 9500, 2, tol), 7500);

        // 10% error (1000 bps) -> halfway -> score = 5000
        assert_eq!(score_rule(truth, 11000, 2, tol), 5000);
        assert_eq!(score_rule(truth, 9000, 2, tol), 5000);

        // 20% error (2000 bps) -> edge -> score = 0
        assert_eq!(score_rule(truth, 12000, 2, tol), 0);
        assert_eq!(score_rule(truth, 8000, 2, tol), 0);

        // >20% error -> score = 0
        assert_eq!(score_rule(truth, 13000, 2, tol), 0);
    }

    #[test]
    fn test_wei_scale_1e18_no_overflow() {
        let truth: i64 = 1_000_000_000_000_000_000; // 1 ETH in Wei
        let tol: i64 = 500; // 5% tolerance (500 bps)

        // Exact match
        assert_eq!(score_rule(truth, truth, 2, tol), 10000);

        // 2.5% error -> error = 250 bps, score = 7500
        let miner_2_5_pct = 1_025_000_000_000_000_000;
        assert_eq!(score_rule(truth, miner_2_5_pct, 2, tol), 7500);

        // 5% error -> halfway point -> score = 5000
        let miner_5_pct = 1_050_000_000_000_000_000;
        assert_eq!(score_rule(truth, miner_5_pct, 2, tol), 5000);

        // 10% error -> edge of window -> score = 0
        let miner_10_pct = 1_100_000_000_000_000_000;
        assert_eq!(score_rule(truth, miner_10_pct, 2, tol), 0);
    }

    #[test]
    fn test_negative_values() {
        let truth: i64 = -500;
        let tol: i64 = 100;

        assert_eq!(score_rule(truth, -500, 1, tol), 10000);
        assert_eq!(score_rule(truth, -450, 1, tol), 7500);
        assert_eq!(score_rule(truth, -550, 1, tol), 7500);
        assert_eq!(score_rule(truth, -400, 1, tol), 5000);
        assert_eq!(score_rule(truth, -600, 1, tol), 5000);
        assert_eq!(score_rule(truth, -300, 1, tol), 0);
        assert_eq!(score_rule(truth, -700, 1, tol), 0);
    }

    #[test]
    #[cfg(target_arch = "wasm32")]
    fn test_alloc_and_memory_call() {
        let spec_ptr = imw_alloc(16);
        assert!(spec_ptr > 0);

        unsafe {
            core::ptr::write_unaligned(spec_ptr as *mut i64, 1); // AbsTol
            core::ptr::write_unaligned((spec_ptr + 8) as *mut i64, 100); // Tolerance = 100
        }

        let score = imw_score_deterministic(500, 550, spec_ptr);
        assert_eq!(score, 7500); // 50 off -> 7500 bps

        imw_free(spec_ptr, 16);
    }
}
