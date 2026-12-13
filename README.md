<div align="center">

<img src="apps/desktop/assets/logo.svg" alt="" width="88" height="88">

# Tevriq

**See what's running, what starts with Windows, and what's talking to the internet,<br>with every finding explained.**

[![CI](https://github.com/thatdevnate/Tevriq-SecurityToolkit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thatdevnate/Tevriq-SecurityToolkit/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/thatdevnate/Tevriq-SecurityToolkit?include_prereleases&label=release&color=7ce35a)](https://github.com/thatdevnate/Tevriq-SecurityToolkit/releases)
[![License: MIT](https://img.shields.io/github/license/thatdevnate/Tevriq-SecurityToolkit?color=121411)](LICENSE)
![Platform: Windows 10 | 11](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078d6)
![Built with Rust and Tauri](https://img.shields.io/badge/built%20with-Rust%20%C2%B7%20Tauri%202%20%C2%B7%20React-5d6259)

<img src="docs/screenshots/dashboard.png" alt="Tevriq dashboard: a program-trust gauge showing 81% of running programs verified, counts of trusted, unknown, and suspicious programs, per-area status bars for programs, startup entries, and connections, and an empty needs-attention list" width="900">

</div>

Tevriq is an open-source security auditing and triage tool for Windows. It
inventories running processes, network connections, and auto-start
persistence, verifies who signed each program, and flags patterns worth a
closer look, explaining *why* in plain language.

> [!IMPORTANT]
> Tevriq is **not an antivirus** and does not replace Microsoft Defender. It
> runs alongside Defender as a standard user, keeps all data on your PC, and
> never changes, stops, or deletes anything on its own.

## Features

**Available now (v0.1)**

- **Processes:** every running program with its digital signature, verified
  against both embedded Authenticode signatures and the Windows security
  catalogs most system files rely on.
- **Network:** TCP and UDP connections (IPv4 and IPv6) mapped to the program
  that owns them, with filters for internet-bound and listening sockets.
- **Startup:** registry Run keys, Winlogon, startup folders, auto-start
  services (verifying the real DLL behind `svchost.exe` services), and
  scheduled tasks.
- **Explained verdicts:** every finding lists its reasons and a confidence
  level. Heuristics such as encoded PowerShell or unsigned programs in
  user-writable folders can mark something **Suspicious**, never a confirmed
  threat.
- **Privacy mode:** hides your user name, PC name, profile folder, and public
  IP address for screenshots and screen sharing.

**On the roadmap:** Defender and firewall health checks with a transparent
security score · hash and YARA scanning · encrypted, reversible quarantine ·
scan history and reports · opt-in VirusTotal lookups and AI explanations.
See the [architecture and roadmap](docs/ARCHITECTURE.md#roadmap).

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/processes.png" alt="Processes page listing running programs with their publisher, CPU, memory, and a Trusted status badge"></td>
    <td><img src="docs/screenshots/startup.png" alt="Startup page listing auto-start entries by type with publisher, enabled state, and status"></td>
  </tr>
  <tr>
    <td align="center"><b>Processes</b>: who signed every running program</td>
    <td align="center"><b>Startup</b>: everything that runs automatically</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/network.png" alt="Network page listing connections with local and remote endpoints, whether they reach the internet, and the owning process's status"></td>
    <td><img src="docs/screenshots/settings.png" alt="Settings page with appearance options, privacy controls including Hide personal details, and application details"></td>
  </tr>
  <tr>
    <td align="center"><b>Network</b>: which program talks to whom</td>
    <td align="center"><b>Settings</b>: offline by default, privacy mode</td>
  </tr>
</table>

<sub>Screenshots are captured from a real PC with privacy mode on, using
<a href="scripts/capture-screenshots.ps1"><code>scripts/capture-screenshots.ps1</code></a>.</sub>

## Installing

1. Download `Tevriq_x.y.z_x64-setup.exe` and `SHA256SUMS.txt` from the
   [latest release](https://github.com/thatdevnate/Tevriq-SecurityToolkit/releases).
2. **Verify the download before running it.** In PowerShell:

   ```powershell
   Get-FileHash .\Tevriq_0.1.0_x64-setup.exe -Algorithm SHA256
   ```

   The hash must match the line for the installer in `SHA256SUMS.txt`. If it
   does not, delete the file and do not run it.
3. Run the installer. It installs for your account only and needs no
   administrator rights.

> [!NOTE]
> Preview builds are **not yet code-signed**, so Windows SmartScreen will
> report an unknown publisher. That warning is appropriate for unsigned
> software: only proceed if the checksum matches, or
> [build Tevriq from source](#building-from-source). Code signing is planned
> before version 1.0.

## Privacy

- All results, history, and settings stay in
  `%LOCALAPPDATA%\io.github.thatdevnate.tevriq` on your PC.
- No telemetry and no network access by default.
- Optional online services are off until you enable them, and each lookup
  asks first. Files are never uploaded without explicit consent.

## Building from source

Requires Windows 10/11, Rust (MSVC), Node.js 22.12+, and pnpm 9. See
[CONTRIBUTING.md](CONTRIBUTING.md) for full setup.

```powershell
pnpm install
pnpm dev      # run with hot reload
pnpm build    # produce an installer in target/release/bundle/nsis
```

## How it's built

A Rust workspace does all the work. The Tauri shell exposes a small set of
typed, explicitly permitted commands to a React + TypeScript front end.

| Crate | Responsibility |
|---|---|
| `tevriq-core` | Domain types and pure assessment rules |
| `tevriq-system` | Read-only Windows inventory: processes, sockets, startup, signatures |
| `tevriq-storage` | Local SQLite storage with transactional migrations |
| `apps/desktop` | Tauri shell and React UI |

Read more in the [architecture overview](docs/ARCHITECTURE.md), the
[architecture decision records](docs/adr/README.md), and the
[threat model](docs/THREAT_MODEL.md).

## Contributing and security

Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Please
report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
