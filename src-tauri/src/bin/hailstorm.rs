//! The engine that the app starts: the official `hailstorm` program, installed next to it.

use hailstorm::cli::{run, Build};

fn main() {
    run(Build::default(), |_agent| Ok(()))
}
