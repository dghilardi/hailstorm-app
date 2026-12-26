#![cfg_attr(
all(not(debug_assertions), target_os = "windows"),
windows_subsystem = "windows"
)]

use std::collections::HashMap;
use std::net::{Ipv4Addr, TcpListener};
use std::path::PathBuf;
use std::sync::Mutex;

use actix::Addr;
use axum::{Extension, Router};
use axum::http::{header, HeaderValue, Method, Request, StatusCode};
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{get, post};
use hailstorm::agent::builder::{AgentBuilder, SimulationParams};
use hailstorm::controller::embedded::{EmbeddedUpstream, StartEmbeddedController};
use hailstorm::simulation::rune::extension;
use hailstorm::simulation::rune::extension::env::EnvModuleConf;
use hailstorm::simulation::rune::extension::storage::initializer::empty::EmptyInitializer;
use hailstorm::simulation::rune::extension::storage::StorageModuleArgs;
use tauri::menu::{Menu, MenuBuilder, MenuItemBuilder, SubmenuBuilder};
use tauri::{App, AppHandle, Emitter, Manager, State, Wry};
use tauri_plugin_cli::{CliExt, Matches};
use tauri_plugin_fs::FsExt;
use tower_http::cors::{AllowOrigin, CorsLayer};

mod rest;

pub(crate) const LOCAL_AGENT_ID: u32 = 1998186;

/// First port the engine tries: 18515, the letters HS in ASCII.
const FIRST_ENGINE_PORT: u16 = u16::from_be_bytes(*b"HS");

/// Project the system asked to open, for a page that was not ready to receive the event.
#[derive(Default)]
struct ProjectToOpen(Mutex<Option<PathBuf>>);

fn main() {
    env_logger::init();

    log::debug!("Initializing agent runtime");
    let (exit_snd, exit_rcv) = tokio::sync::oneshot::channel();
    let handler = AgentBuilder::default()
        .agent_id(LOCAL_AGENT_ID)
        .upstream([(String::from("embedded"), ())].into_iter().collect())
        .rune_context_builder(|_sim| script_context())
        .simulation_params(SimulationParams::default().max_running(1000).max_rate(100))
        .spawn::<EmbeddedUpstream>(exit_rcv);

    let client = handler.runtime.clients_ref().first()
        .expect("At least one client was expected")
        .clone();
    let listener = bind_engine();
    let port = listener.local_addr().expect("Error reading the port of the engine").port();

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

            log::debug!("Initializing axum server");
            tauri::async_runtime::spawn(spawn_http_server(client, listener));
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

    exit_snd.send(()).expect("Error sending exit signal");
    handler.handle.join().expect("Error joining agent thread");

}

/// Everything a script can use when it runs on the embedded agent.
fn script_context() -> rune::Context {
    let mut ctx = rune::Context::with_default_modules().expect("Error loading default rune modules");
    ctx.install(extension::storage::module(StorageModuleArgs::default().with_initializer(EmptyInitializer)).expect("Error initializing storage extension module")).expect("Error loading storage extension module");
    ctx.install(extension::env::module(EnvModuleConf::default().with_prefix("hsa")).expect("Error initializing env extension module")).expect("Error loading env extension module");
    ctx.install(rune_modules::http::module(true).expect("Error initializing http module")).expect("Error loading http module");
    ctx.install(rune_modules::json::module(true).expect("Error initializing json module")).expect("Error loading json module");
    ctx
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

/// Every app has an engine of its own, on the first free port.
fn bind_engine() -> TcpListener {
    (FIRST_ENGINE_PORT..=u16::MAX)
        .find_map(|port| TcpListener::bind((Ipv4Addr::LOCALHOST, port)).ok())
        .expect("No free local port for the engine")
}

fn spawn_http_server(client: Addr<EmbeddedUpstream>, listener: TcpListener) -> impl std::future::Future<Output=()> + Send + 'static {
    Box::pin(async move {
        log::info!("Starting axum server");
        let controller = client.send(StartEmbeddedController).await
            .expect("Error starting the embedded controller");
        let cors = CorsLayer::new()
            .allow_origin(AllowOrigin::list(allowed_origins()))
            .allow_methods([Method::GET, Method::POST])
            .allow_headers([header::CONTENT_TYPE]);

        // Same routes, responses and errors as the hailstorm service controller.
        let app = Router::new()
            .route("/hailstorm/shape/compute", post(rest::expression::compute_shape))
            .route("/hailstorm/simulation/load", post(rest::simulation::load_simulation))
            .route("/hailstorm/simulation/start", post(rest::simulation::start_simulation))
            .route("/hailstorm/simulation/stop", post(rest::simulation::stop_simulation))
            .route("/hailstorm/simulation/status", get(rest::simulation::simulation_status))
            .layer(Extension(controller))
            .layer(middleware::from_fn(reject_foreign_origins))
            .layer(cors);

        axum::Server::from_tcp(listener)
            .expect("Error starting the local server")
            .serve(app.into_make_service())
            .await
            .unwrap();
    })
}

/// Origins of the app webview (Linux/macOS, Windows) and, in debug builds, of `tauri dev`.
fn allowed_origins() -> Vec<HeaderValue> {
    let mut origins = vec!["tauri://localhost", "http://tauri.localhost", "https://tauri.localhost"];
    if cfg!(debug_assertions) {
        origins.push("http://localhost:3000");
    }
    origins.into_iter().map(HeaderValue::from_static).collect()
}

fn is_allowed_origin(origin: Option<&HeaderValue>) -> bool {
    origin.map_or(true, |origin| allowed_origins().contains(origin))
}

/// CORS headers alone do not stop simple cross-site requests, such as a bodiless POST to stop,
/// sent to the local backend by other pages open in a browser.
async fn reject_foreign_origins<B>(req: Request<B>, next: Next<B>) -> Result<Response, StatusCode> {
    if !is_allowed_origin(req.headers().get(header::ORIGIN)) {
        return Err(StatusCode::FORBIDDEN);
    }
    Ok(next.run(req).await)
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

#[cfg(test)]
mod tests {
    use super::*;
    use actix::Actor;
    use hailstorm::agent::metrics::manager::actor::MetricsManagerActor;
    use hailstorm::simulation::bot::registry::BotRegistry;

    #[test]
    fn a_second_app_gets_an_engine_of_its_own() {
        let (first, second) = (bind_engine(), bind_engine());
        assert_ne!(first.local_addr().unwrap(), second.local_addr().unwrap());
    }

    #[actix::test]
    async fn scripts_can_call_http_services_and_read_json() {
        let mut registry = BotRegistry::new(script_context(), MetricsManagerActor::start_default()).unwrap();
        registry.load_script(r#"
            use hailstorm::bot::ActionTrigger;

            struct Shopper;

            impl Shopper {
                pub fn new(bot) { Self }

                pub fn register_bot(bot) {
                    bot.register_action(ActionTrigger::alive(1.0), Self::browse);
                }

                pub async fn browse(self) {
                    let response = http::get("http://localhost:7878/products").await?;
                    json::from_string(response.text().await?)?;
                }
            }
        "#).unwrap();
    }

    #[test]
    fn only_the_app_webview_may_call_the_embedded_backend() {
        assert!(is_allowed_origin(None));
        assert!(is_allowed_origin(Some(&HeaderValue::from_static("tauri://localhost"))));
        assert!(is_allowed_origin(Some(&HeaderValue::from_static("http://tauri.localhost"))));
        assert!(!is_allowed_origin(Some(&HeaderValue::from_static("https://example.com"))));
        assert!(!is_allowed_origin(Some(&HeaderValue::from_static("null"))));
    }
}
