//! IPC commands exposed to the front end.
//!
//! Each command must also be listed in `build.rs` and granted in
//! `capabilities/default.json`. Commands validate input, delegate to the
//! `tevriq-*` crates, and run blocking work off the async runtime.

use serde::Serialize;
use specta::Type;
use tauri::State;
use tevriq_core::Settings;
use tevriq_core::system::{ConnectionInfo, ProcessInfo, StartupItem, SystemContext};

use crate::error::{IpcError, IpcResult};
use crate::state::AppState;

/// Basic information about the running application.
#[derive(Debug, Serialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub data_dir: String,
    pub log_dir: String,
    pub schema_version: u32,
}

/// Runs a blocking closure on Tauri's blocking thread pool.
async fn blocking<T, F>(f: F) -> IpcResult<T>
where
    F: FnOnce() -> IpcResult<T> + Send + 'static,
    T: Send + 'static,
{
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| {
        tracing::error!(error = %e, "blocking task failed");
        IpcError::internal("An internal task failed unexpectedly.")
    })?
}

#[tauri::command]
#[specta::specta]
pub async fn get_app_info(state: State<'_, AppState>) -> IpcResult<AppInfo> {
    let db = state.db.clone();
    let schema_version = blocking(move || Ok(db.schema_version()?)).await?;
    Ok(AppInfo {
        name: tevriq_core::APP_NAME.into(),
        version: env!("CARGO_PKG_VERSION").into(),
        data_dir: state.paths.data_dir.display().to_string(),
        log_dir: state.paths.log_dir.display().to_string(),
        schema_version: u32::try_from(schema_version).unwrap_or_default(),
    })
}

#[tauri::command]
#[specta::specta]
pub async fn get_settings(state: State<'_, AppState>) -> IpcResult<Settings> {
    let db = state.db.clone();
    let force_hide = state.force_hide_personal;
    blocking(move || {
        let mut settings = db.load_settings()?;
        if force_hide {
            settings.privacy.hide_personal_details = true;
        }
        Ok(settings)
    })
    .await
}

#[tauri::command]
#[specta::specta]
pub async fn update_settings(
    state: State<'_, AppState>,
    settings: Settings,
) -> IpcResult<Settings> {
    let db = state.db.clone();
    blocking(move || {
        db.save_settings(&settings)?;
        tracing::info!("settings updated");
        Ok(settings)
    })
    .await
}

#[tauri::command]
#[specta::specta]
pub async fn get_system_context() -> IpcResult<SystemContext> {
    blocking(|| Ok(tevriq_system::privilege::system_context())).await
}

#[tauri::command]
#[specta::specta]
pub async fn list_processes(state: State<'_, AppState>) -> IpcResult<Vec<ProcessInfo>> {
    let inventory = state.inventory.clone();
    blocking(move || Ok(inventory.processes()?)).await
}

#[tauri::command]
#[specta::specta]
pub async fn list_connections(state: State<'_, AppState>) -> IpcResult<Vec<ConnectionInfo>> {
    let inventory = state.inventory.clone();
    blocking(move || Ok(inventory.connections()?)).await
}

#[tauri::command]
#[specta::specta]
pub async fn list_startup_items(state: State<'_, AppState>) -> IpcResult<Vec<StartupItem>> {
    let inventory = state.inventory.clone();
    blocking(move || Ok(inventory.startup_items())).await
}

/// Opens File Explorer with `path` selected. Read-only: it only shows the
/// file. The path is validated so the front end cannot pass arbitrary
/// arguments to Explorer.
#[tauri::command]
#[specta::specta]
pub async fn reveal_in_explorer(path: String) -> IpcResult<()> {
    blocking(move || {
        let p = std::path::Path::new(&path);
        if !p.is_absolute() || path.contains('"') || !p.exists() {
            return Err(IpcError::invalid_input("That file no longer exists."));
        }
        reveal(&path)
    })
    .await
}

#[cfg(windows)]
fn reveal(path: &str) -> IpcResult<()> {
    use std::os::windows::process::CommandExt;
    let windir = std::env::var("WINDIR").unwrap_or_else(|_| r"C:\Windows".into());
    // Explorer expects `/select,"<path>"`; the path is validated above to
    // contain no quotes, so it cannot break out of the argument.
    std::process::Command::new(format!(r"{windir}\explorer.exe"))
        .raw_arg(format!("/select,\"{path}\""))
        .spawn()
        .map(|_| ())
        .map_err(|e| {
            tracing::warn!(error = %e, "failed to open Explorer");
            IpcError::internal("Could not open File Explorer.")
        })
}

#[cfg(not(windows))]
fn reveal(_path: &str) -> IpcResult<()> {
    Err(IpcError::internal("Only supported on Windows."))
}
