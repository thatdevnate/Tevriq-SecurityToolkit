fn main() {
    // Every IPC command must be listed here. Tauri then generates an
    // `allow-<command>` permission for each, and the WebView may only call
    // commands granted in `capabilities/`. Unlisted commands are unreachable.
    let commands = &[
        "get_app_info",
        "get_settings",
        "update_settings",
        "get_system_context",
        "list_processes",
        "list_connections",
        "list_startup_items",
        "reveal_in_explorer",
    ];
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(commands)),
    )
    .expect("failed to run tauri build script");
}
