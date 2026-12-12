//! Information about the current session's privileges.

use tevriq_core::system::SystemContext;

/// Returns whether the current process token is elevated (running as
/// administrator).
#[cfg(windows)]
pub fn is_elevated() -> bool {
    use windows::Win32::Foundation::{CloseHandle, HANDLE};
    use windows::Win32::Security::{
        GetTokenInformation, TOKEN_ELEVATION, TOKEN_QUERY, TokenElevation,
    };
    use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};

    let mut token = HANDLE::default();
    // SAFETY: GetCurrentProcess returns a pseudo-handle; `token` is an out-param.
    if unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &raw mut token) }.is_err() {
        return false;
    }
    let mut elevation = TOKEN_ELEVATION::default();
    let mut len = 0u32;
    // SAFETY: `elevation` is a correctly sized out-buffer for TokenElevation.
    let ok = unsafe {
        GetTokenInformation(
            token,
            TokenElevation,
            Some((&raw mut elevation).cast()),
            u32::try_from(size_of::<TOKEN_ELEVATION>()).unwrap_or(0),
            &raw mut len,
        )
    }
    .is_ok();
    // SAFETY: `token` was opened above and is closed exactly once.
    unsafe {
        let _ = CloseHandle(token);
    }
    ok && elevation.TokenIsElevated != 0
}

#[cfg(not(windows))]
pub fn is_elevated() -> bool {
    false
}

/// Describes the current session.
pub fn system_context() -> SystemContext {
    SystemContext {
        is_elevated: is_elevated(),
        computer_name: std::env::var("COMPUTERNAME").ok(),
        user_name: std::env::var("USERNAME").ok(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn reports_a_context() {
        // Value depends on how tests are run; this checks the call succeeds.
        let ctx = super::system_context();
        let _ = ctx.is_elevated;
    }
}
