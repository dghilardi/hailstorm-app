//! Starts the `hailstorm` program, which runs the tests of this app.

use std::io::{self, BufRead, BufReader};
use std::path::Path;
use std::process::{ChildStdin, Command, Stdio};
use std::thread;

/// A running engine. It ends when this is dropped, or when the app ends in any way.
pub struct Engine {
    pub port: u16,
    /// The engine stops when this pipe closes.
    _alive: ChildStdin,
}

/// Starts the engine and waits until it answers.
pub fn start(program: &Path) -> io::Result<Engine> {
    let mut command = Command::new(program);
    command.arg("--exit-with-stdin").stdin(Stdio::piped()).stdout(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = command.spawn()?;
    let alive = child.stdin.take().expect("stdin is piped");
    let mut output = BufReader::new(child.stdout.take().expect("stdout is piped"));

    // The first line is its address, as in http://127.0.0.1:18515
    let mut address = String::new();
    output.read_line(&mut address)?;
    let port = address.trim().rsplit(':').next().and_then(|port| port.parse().ok())
        .ok_or_else(|| io::Error::other("it ended without giving its address"))?;

    // The rest is what the scripts print. Someone has to read it to the end, or the engine stops
    // as soon as the pipe is full.
    thread::spawn(move || {
        let _ = io::copy(&mut output, &mut io::stdout());
        let _ = io::copy(&mut output, &mut io::sink());
        // shortcut: an engine that crashes is not started again, do it here if it happens for real
        let _ = child.wait();
    });
    Ok(Engine { port, _alive: alive })
}
