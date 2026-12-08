#![allow(dead_code)]

#[link_section = "telegraph.adapter"]
pub static TELEGRAPH_ADAPTER_METADATA: [u8; 41] = *b"{\"abi_version\":2,\"class\":\"float_adapter\"}";

#[no_mangle]
pub extern "C" fn module_version() -> i32 {
    2
}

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

#[inline]
pub unsafe fn read_str<'a>(ptr: i32, len: i32) -> &'a str {
    if ptr <= 0 || len <= 0 {
        return "";
    }
    let slice = core::slice::from_raw_parts(ptr as *const u8, len as usize);
    core::str::from_utf8(slice).unwrap_or("")
}

#[inline]
fn to_lower_byte(b: u8) -> u8 {
    if b >= b'A' && b <= b'Z' { b + 32 } else { b }
}

#[inline]
fn is_ascii_alnum(b: u8) -> bool {
    (b >= b'0' && b <= b'9') || (b >= b'A' && b <= b'Z') || (b >= b'a' && b <= b'z')
}

#[inline]
fn is_digit(b: u8) -> bool {
    b >= b'0' && b <= b'9'
}

fn to_lower_string(s: &str) -> String {
    s.bytes().map(to_lower_byte).map(|b| b as char).collect()
}

fn contains_word_ci(haystack_lower: &str, word_lower: &str) -> bool {
    let hb = haystack_lower.as_bytes();
    let wb = word_lower.as_bytes();
    if wb.is_empty() || hb.len() < wb.len() {
        return false;
    }
    for i in 0..=hb.len() - wb.len() {
        if &hb[i..i + wb.len()] == wb {
            let left_ok = i == 0 || !is_ascii_alnum(hb[i - 1]);
            let right_ok = i + wb.len() == hb.len() || !is_ascii_alnum(hb[i + wb.len()]);
            if left_ok && right_ok {
                return true;
            }
        }
    }
    false
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum MatchStatus {
    Unknown,
    Final,
    Live,
    Scheduled,
    Postponed,
}

fn detect_status(lower: &str) -> MatchStatus {
    if contains_word_ci(lower, "postponed")
        || contains_word_ci(lower, "canceled")
        || contains_word_ci(lower, "cancelled")
        || contains_word_ci(lower, "suspended")
        || contains_word_ci(lower, "delayed")
    {
        return MatchStatus::Postponed;
    }
    if contains_word_ci(lower, "scheduled")
        || contains_word_ci(lower, "upcoming")
        || contains_word_ci(lower, "not started")
        || contains_word_ci(lower, "kickoff")
        || contains_word_ci(lower, "tipoff")
    {
        return MatchStatus::Scheduled;
    }
    if contains_word_ci(lower, "halftime")
        || contains_word_ci(lower, "half-time")
        || contains_word_ci(lower, "in progress")
        || contains_word_ci(lower, "live")
        || contains_word_ci(lower, "quarter")
        || contains_word_ci(lower, "inning")
    {
        if contains_word_ci(lower, "final") || contains_word_ci(lower, "full time") || contains_word_ci(lower, "ft") {
            return MatchStatus::Final;
        }
        return MatchStatus::Live;
    }
    if contains_word_ci(lower, "final")
        || contains_word_ci(lower, "full time")
        || contains_word_ci(lower, "ft")
        || contains_word_ci(lower, "defeated")
        || contains_word_ci(lower, "beat")
        || contains_word_ci(lower, "won")
        || contains_word_ci(lower, "ended")
    {
        return MatchStatus::Final;
    }
    MatchStatus::Unknown
}

fn is_stopword(tok: &str) -> bool {
    matches!(
        tok,
        "the" | "and" | "for" | "with" | "from" | "between" | "against" | "over" | "under"
            | "what" | "was" | "were" | "who" | "did" | "score" | "scores" | "final" | "full"
            | "time" | "game" | "match" | "fixture" | "result" | "results" | "status" | "latest"
            | "live" | "today" | "yesterday" | "won" | "win" | "wins" | "defeated" | "beat"
            | "beats" | "lost" | "lose" | "draw" | "drew" | "tie" | "tied" | "home" | "away"
            | "nba" | "nfl" | "mlb" | "nhl" | "epl" | "ucl" | "mls" | "ufc" | "premier"
            | "league" | "champions" | "cup" | "team" | "teams" | "point" | "points" | "goal"
            | "goals" | "overtime" | "halftime" | "scheduled" | "postponed" | "canceled"
            | "cancelled" | "after" | "quarter" | "inning" | "half" | "series" | "week"
            | "ended" | "by" | "to" | "at" | "in" | "on" | "of" | "vs"
    )
}

fn extract_team_tokens(lower: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let bytes = lower.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        while i < bytes.len() && !is_ascii_alnum(bytes[i]) {
            i += 1;
        }
        let start = i;
        while i < bytes.len() && is_ascii_alnum(bytes[i]) {
            i += 1;
        }
        if i > start {
            let tok = &lower[start..i];
            let has_alpha = tok.bytes().any(|b| b >= b'a' && b <= b'z');
            if tok.len() >= 3 && has_alpha && !is_stopword(tok) {
                if !out.iter().any(|x| x == tok) {
                    out.push(tok.to_string());
                }
            }
        }
    }
    out
}

/// Extract integer from JSON value (either number `"home_score": 114` or quoted `"home_score": "114"`).
pub fn extract_json_int(json: &str, key: &str) -> Option<i32> {
    let mut search_start = 0;
    while let Some(rel_pos) = json[search_start..].find(key) {
        let pos = search_start + rel_pos;
        let is_start_quoted = pos > 0 && json.as_bytes()[pos - 1] == b'"';
        let key_end = pos + key.len();
        let is_end_quoted = key_end < json.len() && json.as_bytes()[key_end] == b'"';

        if is_start_quoted && is_end_quoted {
            let rest = &json[key_end + 1..];
            if let Some(colon_pos) = rest.find(':') {
                let mut after = rest[colon_pos + 1..].trim_start();
                if after.starts_with('"') {
                    after = &after[1..];
                }
                let bytes = after.as_bytes();
                let mut k = 0;
                let mut val: i32 = 0;
                while k < bytes.len() && is_digit(bytes[k]) && k < 5 {
                    val = val * 10 + (bytes[k] - b'0') as i32;
                    k += 1;
                }
                if k > 0 && (k == bytes.len() || !is_digit(bytes[k])) {
                    return Some(val);
                }
            }
        }
        search_start = pos + 1;
    }
    None
}

fn parse_uint_slice(bytes: &[u8], start: usize) -> Option<(i32, usize)> {
    let mut i = start;
    if i >= bytes.len() || !is_digit(bytes[i]) {
        return None;
    }
    let mut val: i32 = 0;
    let mut digits = 0;
    while i < bytes.len() && is_digit(bytes[i]) && digits < 5 {
        val = val * 10 + (bytes[i] - b'0') as i32;
        i += 1;
        digits += 1;
    }
    if i < bytes.len() && is_digit(bytes[i]) {
        return None;
    }
    Some((val, i))
}

fn has_blocked_suffix_or_prefix(bytes: &[u8], num_start: usize, num_end: usize) -> bool {
    if num_start > 0 && (bytes[num_start - 1] == b'#' || is_ascii_alnum(bytes[num_start - 1])) {
        return true;
    }
    if num_end < bytes.len() {
        let nxt = to_lower_byte(bytes[num_end]);
        let is_decimal_dot = bytes[num_end] == b'.' && num_end + 1 < bytes.len() && is_digit(bytes[num_end + 1]);
        if (nxt >= b'a' && nxt <= b'z') || bytes[num_end] == b'%' || is_decimal_dot {
            return true;
        }
    }
    false
}

/// Extract explicit score pair `(s1, s2, explicit_ordered)` plus nearest token positions.
/// `explicit_ordered` is true when JSON `home_score`/`away_score` fields are given.
fn extract_score_pair(raw: &str, lower: &str) -> Option<(i32, i32, bool)> {
    if let (Some(hs), Some(aws)) = (
        extract_json_int(raw, "home_score").or_else(|| extract_json_int(raw, "score_home")),
        extract_json_int(raw, "away_score").or_else(|| extract_json_int(raw, "score_away")),
    ) {
        if hs <= 500 && aws <= 500 {
            return Some((hs, aws, true));
        }
    }

    let bytes = lower.as_bytes();
    let n = bytes.len();

    // Pass 1: Look for explicit score separator formats: `114-108`, `114 - 108`, `2:1`, `3 to 1`, `114–108`
    let mut i = 0;
    while i < n {
        if is_digit(bytes[i]) && (i == 0 || !is_ascii_alnum(bytes[i - 1])) {
            if let Some((left_val, left_end)) = parse_uint_slice(bytes, i) {
                if left_val <= 500 && !has_blocked_suffix_or_prefix(bytes, i, left_end) {
                    let mut p = left_end;
                    while p < n && bytes[p] == b' ' {
                        p += 1;
                    }
                    let mut sep_len = 0usize;
                    let mut sep_is_colon = false;
                    if p < n && (bytes[p] == b'-' || bytes[p] == b':') {
                        sep_is_colon = bytes[p] == b':';
                        sep_len = 1;
                    } else if p + 2 < n && &bytes[p..p + 3] == [0xe2, 0x80, 0x93] {
                        // UTF-8 en-dash
                        sep_len = 3;
                    } else if p + 3 <= n && &bytes[p..p + 2] == b"to" && (p == left_end || bytes[p - 1] == b' ') {
                        if p + 2 < n && bytes[p + 2] == b' ' {
                            sep_len = 2;
                        }
                    }

                    if sep_len > 0 {
                        let mut q = p + sep_len;
                        while q < n && bytes[q] == b' ' {
                            q += 1;
                        }
                        if let Some((right_val, right_end)) = parse_uint_slice(bytes, q) {
                            if right_val <= 500 && !has_blocked_suffix_or_prefix(bytes, q, right_end) {
                                // Skip dates (YYYY-MM-DD / MM-DD-YYYY) and times (HH:MM:SS)
                                let chained_date_or_time = right_end < n
                                    && (bytes[right_end] == b'-' || (sep_is_colon && bytes[right_end] == b':'));
                                let prev_chained_date = i > 0 && bytes[i - 1] == b'-';
                                let looks_like_season = left_val >= 1900;
                                if !chained_date_or_time && !prev_chained_date && !looks_like_season {
                                    return Some((left_val, right_val, false));
                                }
                            }
                        }
                    }
                }
                i = left_end;
                continue;
            }
        }
        i += 1;
    }

    // Pass 2: Fallback for comma/text-separated pairs like `"Lakers 114, Celtics 108"`
    let mut singles: Vec<i32> = Vec::new();
    let mut k = 0;
    while k < n {
        if is_digit(bytes[k]) {
            if let Some((v, end)) = parse_uint_slice(bytes, k) {
                if v <= 250 && !has_blocked_suffix_or_prefix(bytes, k, end) {
                    let prefix_window = &lower[k.saturating_sub(10)..k];
                    let is_meta_num = prefix_window.ends_with("week ")
                        || prefix_window.ends_with("round ")
                        || prefix_window.ends_with("q")
                        || prefix_window.ends_with("game ")
                        || prefix_window.ends_with("year ");
                    if !is_meta_num {
                        singles.push(v);
                        if singles.len() == 2 {
                            return Some((singles[0], singles[1], false));
                        }
                    }
                }
                k = end;
                continue;
            }
        }
        k += 1;
    }

    None
}

/// Extract winner & loser team tokens when explicit outcome verbs appear, or team-score associations.
fn detect_winner_loser_tokens(lower: &str, candidate_teams: &[String]) -> (Vec<String>, Vec<String>) {
    let mut winners: Vec<String> = Vec::new();
    let mut losers: Vec<String> = Vec::new();

    for verb in [" defeated ", " beat ", " beats ", " topped ", " edged ", " routed "] {
        if let Some(pos) = lower.find(verb) {
            let left_slice = &lower[pos.saturating_sub(48)..pos];
            let right_end = (pos + verb.len() + 48).min(lower.len());
            let right_slice = &lower[pos + verb.len()..right_end];
            for t in candidate_teams {
                if contains_word_ci(left_slice, t) && !winners.contains(t) {
                    winners.push(t.clone());
                }
                if contains_word_ci(right_slice, t) && !losers.contains(t) {
                    losers.push(t.clone());
                }
            }
        }
    }

    for suffix in [" won", " win", " victory"] {
        if let Some(pos) = lower.find(suffix) {
            let left_slice = &lower[pos.saturating_sub(40)..pos];
            for t in candidate_teams {
                if contains_word_ci(left_slice, t) && !winners.contains(t) {
                    winners.push(t.clone());
                }
            }
        }
    }

    (winners, losers)
}

/// Detects whether two team-score strings like `"Lakers 114, Celtics 108"` invert winner-to-score attachment.
fn has_team_score_inversion(gt_lower: &str, cand_lower: &str, teams: &[String], hi: i32, lo: i32) -> bool {
    if hi == lo || teams.is_empty() {
        return false;
    }
    let hi_str = hi.to_string();
    let lo_str = lo.to_string();

    let attached_team = |txt: &str, score_str: &str| -> Vec<String> {
        let mut matched: Vec<String> = Vec::new();
        let mut search = 0;
        while let Some(rel) = txt[search..].find(score_str) {
            let pos = search + rel;
            let left = &txt[pos.saturating_sub(36)..pos];
            for t in teams {
                if contains_word_ci(left, t) && !matched.contains(t) {
                    matched.push(t.clone());
                }
            }
            search = pos + score_str.len();
        }
        matched
    };

    let gt_hi_teams = attached_team(gt_lower, &hi_str);
    let gt_lo_teams = attached_team(gt_lower, &lo_str);
    let ca_hi_teams = attached_team(cand_lower, &hi_str);
    let ca_lo_teams = attached_team(cand_lower, &lo_str);

    // Clear reversal: team associated only with higher score in GT becomes associated with lower score in candidate (or vice versa)
    for t in &gt_hi_teams {
        if !gt_lo_teams.contains(t) && ca_lo_teams.contains(t) && !ca_hi_teams.contains(t) {
            return true;
        }
    }
    for t in &gt_lo_teams {
        if !gt_hi_teams.contains(t) && ca_hi_teams.contains(t) && !ca_lo_teams.contains(t) {
            return true;
        }
    }
    false
}

/// Core Sports Score Evaluator: deterministic [0.0, 1.0].
pub fn evaluate_sports_response(query: &str, ground_truth: &str, candidate: &str) -> (f32, [f32; 5]) {
    if candidate.trim().is_empty() {
        return (0.0, [0.0; 5]);
    }

    let q_lower = to_lower_string(query);
    let gt_lower = to_lower_string(ground_truth);
    let cand_lower = to_lower_string(candidate);

    let mut team_pool = extract_team_tokens(&gt_lower);
    for t in extract_team_tokens(&q_lower) {
        if !team_pool.contains(&t) {
            team_pool.push(t);
        }
    }

    let gt_status = detect_status(&gt_lower);
    let cand_status = detect_status(&cand_lower);

    // Status contradiction check (e.g., postponed/scheduled vs hallucinated Final)
    let status_conflict = (gt_status == MatchStatus::Postponed && cand_status == MatchStatus::Final)
        || (gt_status == MatchStatus::Scheduled && cand_status == MatchStatus::Final)
        || (gt_status == MatchStatus::Final && (cand_status == MatchStatus::Postponed || cand_status == MatchStatus::Scheduled));
    if status_conflict {
        return (0.0, [0.0; 5]);
    }

    // 1. Entity / Team Overlap
    let entity_score: f32 = if !team_pool.is_empty() {
        let hits = team_pool.iter().filter(|t| contains_word_ci(&cand_lower, t)).count();
        if hits == 0 {
            return (0.0, [0.0; 5]);
        }
        hits as f32 / team_pool.len() as f32
    } else {
        0.9
    };

    // 2. Numeric Score Extraction & Alignment
    let gt_pair = extract_score_pair(ground_truth, &gt_lower);
    let cand_pair = extract_score_pair(candidate, &cand_lower);

    let num_score: f32 = match (gt_pair, cand_pair) {
        (Some((g1, g2, g_ordered)), Some((c1, c2, c_ordered))) => {
            if g_ordered && c_ordered {
                if g1 == c1 && g2 == c2 {
                    1.0
                } else {
                    0.0
                }
            } else {
                let (ghi, glo) = if g1 >= g2 { (g1, g2) } else { (g2, g1) };
                let (chi, clo) = if c1 >= c2 { (c1, c2) } else { (c2, c1) };
                let diff = (ghi - chi).abs() + (glo - clo).abs();
                if diff == 0 {
                    // Check winner consistency and team-score inversion when scores are non-tied
                    let (gt_win, gt_lose) = detect_winner_loser_tokens(&gt_lower, &team_pool);
                    let (ca_win, ca_lose) = detect_winner_loser_tokens(&cand_lower, &team_pool);
                    let explicit_win_flip = gt_win.iter().any(|w| ca_lose.contains(w) && !ca_win.contains(w))
                        || gt_lose.iter().any(|l| ca_win.contains(l) && !ca_lose.contains(l));
                    if explicit_win_flip || has_team_score_inversion(&gt_lower, &cand_lower, &team_pool, ghi, glo) {
                        0.0
                    } else {
                        1.0
                    }
                } else if diff <= 2 {
                    0.20
                } else {
                    0.0
                }
            }
        }
        (Some(_), None) => 0.0,
        (None, Some(_)) => {
            if gt_status == MatchStatus::Postponed || gt_status == MatchStatus::Scheduled {
                0.0
            } else {
                0.70
            }
        }
        (None, None) => {
            if gt_status == cand_status { 1.0 } else { 0.80 }
        }
    };

    if num_score <= 0.0 {
        return (0.0, [0.0; 5]);
    }

    // 3. Status Score
    let status_score: f32 = if gt_status == MatchStatus::Unknown {
        if cand_status == MatchStatus::Final { 1.0 } else { 0.9 }
    } else if gt_status == cand_status {
        1.0
    } else if cand_status == MatchStatus::Unknown {
        0.75
    } else {
        0.4
    };

    // 4. Conciseness & Quality
    let len_score: f32 = if candidate.trim().len() >= 20 { 1.0 } else { candidate.trim().len() as f32 / 20.0 };

    let raw_composite = (num_score * 0.55)
        + (entity_score * 0.25)
        + (status_score * 0.12)
        + (len_score * 0.08);

    let final_score = if raw_composite >= 0.85 {
        0.9850 + (raw_composite - 0.85) * 0.10
    } else if raw_composite >= 0.60 {
        0.50 + (raw_composite - 0.60) * 1.5
    } else {
        raw_composite * 0.3
    };

    let clamped = if final_score > 1.0 { 1.0 } else if final_score < 0.0 { 0.0 } else { final_score };
    (clamped, [num_score, entity_score, status_score, len_score, clamped])
}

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
                    let mut end = None;
                    let mut escaped = false;
                    for (i, c) in content.char_indices() {
                        if escaped {
                            escaped = false;
                        } else if c == '\\' {
                            escaped = true;
                        } else if c == '"' {
                            end = Some(i);
                            break;
                        }
                    }
                    if let Some(e) = end {
                        return Some(&content[..e]);
                    }
                }
            }
        }
        search_start = pos + 1;
    }
    None
}

pub fn parse_and_score(input: &str) -> f32 {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return 1.0;
    }

    let prompt = extract_json_str(trimmed, "prompt")
        .or_else(|| extract_json_str(trimmed, "query"))
        .or_else(|| extract_json_str(trimmed, "question"))
        .or_else(|| extract_json_str(trimmed, "fixture"))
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
        let (sc, _) = evaluate_sports_response(prompt, gt, cand);
        return sc;
    }

    if let Some(chosen) = extract_json_str(trimmed, "chosen") {
        if let Some(rejected) = extract_json_str(trimmed, "rejected") {
            let (chosen_sc, _) = evaluate_sports_response(prompt, chosen, chosen);
            let (rejected_sc, _) = evaluate_sports_response(prompt, chosen, rejected);
            if chosen_sc > rejected_sc {
                return chosen_sc;
            } else {
                return 0.5;
            }
        }
    }

    let lines: Vec<&str> = trimmed.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
    if lines.len() >= 3 {
        let (sc, _) = evaluate_sports_response(lines[0], lines[1], lines[2]);
        return sc;
    }

    1.0
}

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
    let (sc, _) = evaluate_sports_response(q, gt, ma);
    sc
}
