# Contributing to Tevriq

Thanks for your interest in Tevriq. This guide covers setting up a development
environment and the conventions the project follows.

## Prerequisites

Windows 10 or 11, plus:

| Tool | Install |
|---|---|
| Visual Studio 2022 C++ build tools + Windows SDK | `winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"` |
| Rust (stable, MSVC) | `winget install Rustlang.Rustup` |
| Node.js 22.12 or newer | `winget install OpenJS.NodeJS.22` |
| pnpm 9 | `npm install -g pnpm@9` |

WebView2 ships with Windows 11. Clone the repository **outside** of OneDrive or
other synced folders; build output contains many thousands of files.

## Getting started

```powershell
git clone https://github.com/thatdevnate/Tevriq-SecurityToolkit.git
cd Tevriq-SecurityToolkit
pnpm install
pnpm dev          # launches the desktop app with hot reload
```

## Checks

Run these before opening a pull request; CI runs the same ones.

```powershell
pnpm lint                                         # Biome lint + format check
pnpm typecheck
pnpm test                                         # Vitest
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace                            # also regenerates TS bindings
```

`cargo test` regenerates `apps/desktop/src/lib/bindings.ts` from the Rust
command signatures. Commit the result; CI fails if it is out of date.

## Project layout

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). In short:

- `crates/` — Rust libraries containing all logic
- `apps/desktop/src-tauri/` — thin Tauri shell exposing IPC commands
- `apps/desktop/src/` — React front end, organized by feature

## Adding an IPC command

1. Implement logic in the appropriate `crates/tevriq-*` crate, with tests.
2. Add a `#[tauri::command] #[specta::specta]` function in `src-tauri/src/commands.rs`.
3. Register it in `specta_builder()` (`lib.rs`) and in the `commands` list in `build.rs`.
4. Grant `allow-<command-name>` in `capabilities/default.json`.
5. Run `cargo test` to regenerate the TypeScript bindings.

## Commit messages

Tevriq uses [Conventional Commits](https://www.conventionalcommits.org/), which
drive the changelog and version numbers:

```
feat(processes): show Authenticode signer for each process
fix(storage): handle a locked database on startup
docs: add ADR for quarantine encryption
```

Common types: `feat`, `fix`, `docs`, `refactor`, `test`, `ci`, `chore`, `perf`.

## Ground rules

These are non-negotiable for any contribution:

- No automatic deletion of files or termination of processes.
- No new outbound network access without explicit, per-action user consent.
- Suspicious findings must never be presented as confirmed threats.
- Never commit real malware samples. Use the harmless fixtures in `fixtures/`.
- Never require contributors or users to add Windows Defender exclusions.

## Security issues

Please report vulnerabilities privately; see [SECURITY.md](SECURITY.md).
