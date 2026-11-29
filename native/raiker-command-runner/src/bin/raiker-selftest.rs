//! The probe's contained child for boundaries that run it from a copy (RU-05).
//!
//! The runner itself links the MXC engine, whose system DLLs (COM, the shell,
//! event tracing) cannot initialise inside a ProcessContainer. This binary
//! carries only the selftest, with the same `--selftest <json>` and
//! `--linger <marker>` arguments as the runner, so a contained run measures
//! the boundary rather than a loader failure.

// The runner uses the rest of the module; this binary needs only run/linger.
#[allow(dead_code)]
#[path = "../selftest.rs"]
mod selftest;

use std::path::Path;

fn main() {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    match arguments.first().map(String::as_str) {
        Some("--selftest") => {
            let Some(test) = arguments
                .get(1)
                .and_then(|text| serde_json::from_str::<serde_json::Value>(text).ok())
                .as_ref()
                .and_then(selftest::SelfTest::from_value)
            else {
                std::process::exit(2);
            };
            selftest::run(&test);
        }
        Some("--linger") => {
            if let Some(marker) = arguments.get(1) {
                selftest::linger(Path::new(marker));
            }
        }
        _ => std::process::exit(2),
    }
}
