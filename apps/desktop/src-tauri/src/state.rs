//! Application state shared across IPC commands.

use std::path::PathBuf;
use std::sync::Arc;

use tauri::Manager;
use tevriq_storage::Database;
use tevriq_system::Inventory;
use tracing_appender::non_blocking::WorkerGuard;

/// Filesystem locations used by Tevriq. Everything lives under
/// `%LOCALAPPDATA%\io.github.thatdevnate.tevriq` and stays on this machine.
///
/// Not `%LOCALAPPDATA%\Tevriq`: the per-user installer puts the program files
/// there. The bundle-identifier folder keeps data separate from the program
/// and is what the uninstaller's "delete application data" option removes.
#[derive(Debug, Clone)]
pub struct AppPaths {
    pub data_dir: PathBuf,
    pub log_dir: PathBuf,
    pub database: PathBuf,
}

impl AppPaths {
    pub fn resolve(app: &tauri::AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        let data_dir = app.path().app_local_data_dir()?;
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
    /// Debug builds only: forces "hide personal details" on without saving
    /// it, so `scripts/capture-screenshots.ps1` never captures personal data.
    /// Always false in release builds.
    pub force_hide_personal: bool,
    /// Keeps the background log writer alive for the app's lifetime.
    pub _log_guard: WorkerGuard,
}
