# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] 2026-12-26

### Added
- Say in the page when the engine of the app did not start, instead of failing without a reason.

### Changed
- Run the tests in a program of their own, `hailstorm`, installed next to the app. It ends with the app, and if it crashes the window stays open.
- Update the engine to the latest Hailstorm. It was still at 0.5.
- Use the colors and the fonts of the website, also for the scripts. Line numbers and the load curve are easier to read, and color-blind people can tell the curves apart.

### Removed
- Drop the script that built the Debian package in Docker. It did not work since October, and every release already has that package.

### Fixed
- Ask for Rust 1.90 to build the app. It said 1.88, which Tauri does not accept any more.
- Keep the color of each curve. With more than one bot they were mixed again at every change of a formula.
- Count the running agents during a test, instead of saying `1 agents · 0 ready`.
- Color the scripts as Rune in the editor. They were colored as Rust: template strings looked like mistakes, and `is`, `not` and `select` like plain names.

## [0.5.0] 2026-12-26

### Added
- Open `.hsp` files with a double click on Windows and macOS, and from the RPM package, and show them with their own icon.
- Open a project by its path alone: `hailstorm-app test.hsp`.

### Changed
- Run an engine in each app, so that two windows can run two tests at the same time. A second one used to share the engine of the first, and stopped working when that was closed. The port is now the first free one from 18515 instead of 54321, and the settings call this engine `baseUrl: self`.
- Name the Linux file type `application/hailstorm-hsp`. It was missing a letter.

### Fixed
- Build the Arch package again: it took the code from a repository that stopped in 2022.
- Name the author, describe the app and link the website in the installers.
- Start from the Linux applications menu without an error message.
- Show one editor, with the right script, when a project opens while the app is starting.

## [0.4.0] 2026-12-26

### Changed
- New icons for the app, the web frontend and `.hsp` files, including a 16 pixel version for file managers.

### Fixed
- Let scripts running on the embedded agent call HTTP services and read JSON.

## [0.3.1] 2026-12-14

### Added
- Show the parse error of invalid curve expressions in the chart view; the desktop embedded backend reports them and rejects resolutions outside 2–10000.
- License the project under MIT.

### Changed
- Resolve the browser controller APIs relative to the page (`../hailstorm/`), so the bundle served at `<REST base path>/ui/` also works behind reverse proxies that add a path prefix.
- Accept desktop embedded backend requests only from the app webview origins instead of any website.
- Drop the unused `tauricon` and `web-vitals` packages, move test and type packages to development dependencies and update `yaml`, `lodash` and `@babel/runtime` to fixed releases.

## [0.3.0] 2026-10-11

### Added
- Package a self-contained web frontend with local Monaco assets, source metadata and checksums, and attach it to desktop draft releases.
- Support browser startup, project import/export, same-origin controller APIs under `/api` and agent status with visible load errors, reporting controller error messages, with guarded simulation controls while retaining desktop configuration and surfacing file-loading errors.

### Changed
- Refresh desktop build workflows, authenticate Protoc downloads and run the agent integration test on Linux, macOS and Windows.
- Run the Hailstorm 0.5 controller in process for the desktop embedded backend, providing live status, load errors and Stop with the same API as the service, and upgrade to Tauri 2 (webkit2gtk-4.1) with CLI, dialog and file system plugins for current Linux builds.

## [0.2.2] 2022-10-05
