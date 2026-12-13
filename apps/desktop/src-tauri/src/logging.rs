//! Structured logging to rotating files under `%LOCALAPPDATA%\io.github.thatdevnate.tevriq\logs`.
//!
//! Log level defaults to `info` and can be overridden with the `TEVRIQ_LOG`
//! environment variable (e.g. `TEVRIQ_LOG=debug`). Logs must never contain
//! file contents or secrets.

use std::path::Path;

use tracing_appender::non_blocking::WorkerGuard;
use tracing_appender::rolling::{Builder, Rotation};
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;
use tracing_subscriber::{EnvFilter, fmt};

const RETAINED_LOG_FILES: usize = 14;

pub fn init(log_dir: &Path) -> Result<WorkerGuard, Box<dyn std::error::Error>> {
    let appender = Builder::new()
        .rotation(Rotation::DAILY)
        .filename_prefix("tevriq")
        .filename_suffix("log")
        .max_log_files(RETAINED_LOG_FILES)
        .build(log_dir)?;
    let (writer, guard) = tracing_appender::non_blocking(appender);

    let filter = EnvFilter::try_from_env("TEVRIQ_LOG").unwrap_or_else(|_| EnvFilter::new("info"));
    let file_layer = fmt::layer().with_writer(writer).with_ansi(false);

    let registry = tracing_subscriber::registry().with(filter).with(file_layer);
    #[cfg(debug_assertions)]
    let registry = registry.with(fmt::layer().with_writer(std::io::stderr));
    registry.try_init()?;

    install_panic_hook();
    Ok(guard)
}

/// Routes panics to the log file so crashes in release builds (which have no
/// console) are still diagnosable.
fn install_panic_hook() {
    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        tracing::error!(panic = %info, "unrecoverable panic");
        default_hook(info);
    }));
}
