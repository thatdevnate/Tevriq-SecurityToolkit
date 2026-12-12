# 0001. Tauri 2 + Rust + React/TypeScript

- Status: Accepted
- Date: 2026-12-12

## Context

Tevriq needs low-level Windows API access (processes, network tables,
Authenticode, WMI, registry), fast file hashing, and a polished desktop UI.
Candidates considered: Electron + Node, .NET (WinUI 3 / WPF), and Tauri.

## Decision

Use **Tauri 2** with a **Rust** back end and a **React + TypeScript** front
end styled with Tailwind CSS. IPC types are generated from Rust with
`tauri-specta`.

## Consequences

- Small installer and memory footprint (system WebView2, no bundled Chromium).
- Rust gives memory safety for code that parses untrusted files, plus direct
  access to the official `windows` crate.
- Tauri's capability system lets us restrict exactly what the WebView can call.
- Two languages to maintain; mitigated by generated IPC bindings and keeping
  all logic in Rust crates.
- Depends on WebView2, which ships with Windows 11 and is bootstrapped by the
  installer on Windows 10.
