use std::io::Read;
use telegraph_sports_evaluator::{evaluate_sports_response, parse_and_score, TELEGRAPH_ADAPTER_METADATA};

fn main() {
    let _meta = &TELEGRAPH_ADAPTER_METADATA;

    let args: Vec<String> = std::env::args().collect();
    if args.len() >= 4 {
        let (sc, _) = evaluate_sports_response(&args[1], &args[2], &args[3]);
        println!("{:.6}", sc);
        return;
    }

    let mut input = String::new();
    let _ = std::io::stdin().read_to_string(&mut input);

    let final_score = parse_and_score(&input);
    println!("{:.6}", final_score);
}
