//! Application state shared across IPC commands.

use std::path::PathBuf;
use std::sync::Arc;

use tauri::Manager;
use tevriq_core::APP_NAME;
use tevriq_storage::Database;
use tevriq_system::Inventory;
use tracing_appender::non_blocking::WorkerGuard;

/// Filesystem locations used by Tevriq. Everything lives under
/// `%LOCALAPPDATA%\Tevriq` and stays on this machine.
#[derive(Debug, Clone)]
pub struct AppPaths {
    pub data_dir: PathBuf,
    pub log_dir: PathBuf,
    pub database: PathBuf,
}

impl AppPaths {
    pub fn resolve(app: &tauri::AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        let data_dir = app.path().local_data_dir()?.join(APP_NAME);
        let log_dir = data_dir.join("logs");
        std::fs::create_dir_all(&log_dir)?;
        Ok(Self {
            database: data_dir.join("tevriq.db"),
            data_dir,
            log_dir,
        })
    }
}

/// State managed by Tauri and injected into commands.
#[derive(Debug)]
pub struct AppState {
    pub db: Arc<Database>,
    pub inventory: Arc<Inventory>,
    pub paths: AppPaths,
    /// Keeps the background log writer alive for the app's lifetime.
    pub _log_guard: WorkerGuard,
}
