//! Error type returned across the IPC boundary.
//!
//! Internal errors are logged in full but reach the front end only as a
//! stable code plus a user-safe message.

use serde::Serialize;
use specta::Type;
use tevriq_storage::StorageError;
use tevriq_system::SystemError;

#[derive(Debug, Clone, Copy, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    Storage,
    System,
    InvalidInput,
    Internal,
}

#[derive(Debug, Serialize, Type, thiserror::Error)]
#[error("{message}")]
pub struct IpcError {
    pub code: ErrorCode,
    pub message: String,
}

impl IpcError {
    pub fn internal(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::Internal,
            message: message.into(),
        }
    }
}

impl From<StorageError> for IpcError {
    fn from(err: StorageError) -> Self {
        tracing::error!(error = %err, "storage error");
        Self {
            code: ErrorCode::Storage,
            message: "Tevriq could not read or write its local database. See the log for details."
                .into(),
        }
    }
}

impl From<SystemError> for IpcError {
    fn from(err: SystemError) -> Self {
        tracing::error!(error = %err, "system inventory error");
        Self {
            code: ErrorCode::System,
            message:
                "Tevriq could not read this information from Windows. See the log for details."
                    .into(),
        }
    }
}

impl IpcError {
    pub fn invalid_input(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::InvalidInput,
            message: message.into(),
        }
    }
}

pub type IpcResult<T> = Result<T, IpcError>;
