use std::io::Read;
use liquidity_evaluator_lib::{parse_and_score, TELEGRAPH_ADAPTER_METADATA};

fn main() {
    // Keep custom section alive in binary
    let _meta = &TELEGRAPH_ADAPTER_METADATA;

    let mut input = String::new();
    let _ = std::io::stdin().read_to_string(&mut input);

    if input.trim().is_empty() {
        // Check command-line arguments as fallback
        let args: Vec<String> = std::env::args().collect();
        if args.len() >= 4 {
            let (sc, _) = liquidity_evaluator_lib::evaluate_liquidity_response(&args[1], &args[2], &args[3]);
            println!("{:.6}", sc);
            return;
        }
    }

    let final_score = parse_and_score(&input);
    println!("{:.6}", final_score);
}
