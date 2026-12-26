//! Starts the `hailstorm` program the way the app does.

#[path = "../src/engine.rs"]
mod engine;

use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::Path;
use std::thread;
use std::time::{Duration, Instant};

const PROGRAM: &str = env!("CARGO_BIN_EXE_hailstorm");

/// Sends a request like the page of the app does. None if nobody answers in ten seconds.
fn request(port: u16, method: &str, path: &str, body: &str) -> Option<String> {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(10))).unwrap();
    write!(
        stream,
        "{method} /hailstorm/{path} HTTP/1.1\r\nhost: localhost\r\norigin: tauri://localhost\r\nconnection: close\r\ncontent-type: application/json\r\ncontent-length: {}\r\n\r\n{body}",
        body.len()
    ).ok()?;
    let mut answer = String::new();
    stream.read_to_string(&mut answer).ok()?;
    Some(answer)
}

fn wait_until(what: &str, condition: impl Fn() -> bool) {
    let start = Instant::now();
    while !condition() {
        assert!(start.elapsed() < Duration::from_secs(30), "still waiting: {what}");
        thread::sleep(Duration::from_millis(100));
    }
}

#[test]
fn the_engine_answers_the_page_and_ends_with_the_app() {
    let engine = engine::start(Path::new(PROGRAM)).unwrap();
    let port = engine.port;
    let status = request(port, "GET", "simulation/status", "").unwrap();
    assert!(status.starts_with("HTTP/1.1 200"), "{status}");
    assert!(status.contains("access-control-allow-origin: tauri://localhost"), "{status}");

    drop(engine);
    wait_until("the engine ends", || TcpStream::connect(("127.0.0.1", port)).is_err());
}

#[test]
fn scripts_can_print_more_than_a_pipe_holds() {
    let engine = engine::start(Path::new(PROGRAM)).unwrap();
    let long_line = " ".repeat(200_000);
    let script = format!(r#"struct Bot; impl Bot {{ pub fn new(bot) {{ Self }} pub fn register_bot(bot) {{ println(\"{long_line}\"); }} }}"#);
    let load = format!(r#"{{ "script": "{script}", "users": [{{ "model": "Bot", "shape": "1" }}] }}"#);
    let loaded = request(engine.port, "POST", "simulation/load", &load).unwrap();
    assert!(loaded.starts_with("HTTP/1.1 200"), "{loaded}");
    wait_until("the script is ready", || {
        request(engine.port, "GET", "simulation/status", "")
            .is_some_and(|status| status.contains(r#""outcome":"ready""#))
    });
}

#[test]
fn a_program_that_is_missing_or_ends_at_once_is_an_error() {
    assert!(engine::start(Path::new("no-such-program")).is_err());
    // Cargo does not know the arguments of the engine.
    assert!(engine::start(Path::new(env!("CARGO"))).is_err());
}
