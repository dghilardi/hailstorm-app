#![cfg_attr(
all(not(debug_assertions), target_os = "windows"),
windows_subsystem = "windows"
)]

use std::env;
use std::path::PathBuf;
use std::sync::Mutex;

use tauri::menu::{Menu, MenuBuilder, MenuItemBuilder, SubmenuBuilder};
use tauri::{App, AppHandle, Emitter, Manager, State, Wry};
use tauri_plugin_cli::{CliExt, Matches};
use tauri_plugin_fs::FsExt;

mod engine;

/// Project the system asked to open, for a page that was not ready to receive the event.
#[derive(Default)]
struct ProjectToOpen(Mutex<Option<PathBuf>>);

fn main() {
    env_logger::init();

    let engine = env::current_exe()
        .and_then(|app| engine::start(&app.with_file_name(format!("hailstorm{}", env::consts::EXE_SUFFIX))));
    // Without a port the page explains that there is no engine. Other backends still work.
    let port = match &engine {
        Ok(engine) => engine.port.to_string(),
        Err(err) => {
            log::error!("Error starting the engine - {err}");
            String::from("null")
        }
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_cli::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(ProjectToOpen::default())
        .invoke_handler(tauri::generate_handler![project_to_open])
        .append_invoke_initialization_script(format!("window.hailstormEnginePort = {port};"))
        .menu(build_window_menu)
        .on_menu_event(|app, event| {
            if let Err(err) = app.emit("menu_event", event.id().as_ref()) {
                log::error!("Error emitting menu event - {err}");
            }
        })
        .setup(|app| {
            handle_args(&app);
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|_app, _event| {
            // Windows and Linux pass the file as an argument, macOS sends it as an event.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                for path in urls.iter().filter_map(|url| url.to_file_path().ok()) {
                    open_project(_app, path);
                }
            }
        });
}

fn handle_args(app: &App<Wry>) {
    match app.cli().matches() {
        // `matches` here is a Struct with { args, subcommand }.
        // `args` is `HashMap<String, ArgData>` where `ArgData` is a struct with { value, occurances }.
        // `subcommand` is `Option<Box<SubcommandMatches>>` where `SubcommandMatches` is a struct with { name, matches }.
        Ok(Matches { args, .. }) => {
            let maybe_project = ["file", "project"].iter()
                .find_map(|name| args.get(*name)?.value.as_str())
                .map(PathBuf::from);
            if let Some(project_path) = maybe_project {
                open_project(app.handle(), project_path);
            }
        }
        Err(err) => {
            log::error!("Error parsing args - {err}")
        }
    }
}

/// Lets the page read a project and asks it to open it.
fn open_project(app: &AppHandle, path: PathBuf) {
    if let Err(err) = app.fs_scope().allow_file(&path) {
        log::error!("Error adding project to allowlist - {err}");
    }
    *app.state::<ProjectToOpen>().0.lock().unwrap() = Some(path.clone());
    if let Err(err) = app.emit("open_project", path) {
        log::error!("Error emitting open project event - {err}");
    }
}

#[tauri::command]
fn project_to_open(project: State<ProjectToOpen>) -> Option<PathBuf> {
    project.0.lock().unwrap().clone()
}

fn build_window_menu(handle: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let file_new = MenuItemBuilder::with_id("new", "New").build(handle)?;
    let file_open = MenuItemBuilder::with_id("open", "Open")
        .accelerator("CmdOrControl+O")
        .build(handle)?;
    let file_save = MenuItemBuilder::with_id("save", "Save")
        .accelerator("CmdOrControl+S")
        .build(handle)?;
    let file_save_as = MenuItemBuilder::with_id("save-as", "Save As...")
        .accelerator("CmdOrControl+Shift+S")
        .build(handle)?;
    let file_menu = SubmenuBuilder::new(handle, "File")
        .item(&file_new)
        .item(&file_open)
        .item(&file_save)
        .item(&file_save_as)
        .build()?;

    MenuBuilder::new(handle)
        .item(&file_menu)
        .build()
}
