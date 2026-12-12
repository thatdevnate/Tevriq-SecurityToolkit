//! IPC commands exposed to the front end.
//!
//! Each command must also be listed in `build.rs` and granted in
//! `capabilities/default.json`. Commands validate input, delegate to the
//! `tevriq-*` crates, and run blocking work off the async runtime.

use serde::Serialize;
use specta::Type;
use tauri::State;
use tevriq_core::Settings;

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
    blocking(move || Ok(db.load_settings()?)).await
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
