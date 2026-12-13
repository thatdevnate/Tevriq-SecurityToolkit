# Tevriq

An open-source Windows security auditing and triage tool. Tevriq shows what is
running, what starts with Windows, what is talking to the network, and how your
built-in protections are configured — and explains its findings in plain
language. Built with Rust, Tauri, and React.

> **Status:** early preview (v0.1). Processes, Network, and Startup are
> available; scanning, health checks, and quarantine are on the roadmap.
>
> Tevriq is **not an antivirus** and does not replace Microsoft Defender. It
> runs alongside Defender, keeps all data on your machine by default, and never
> deletes files on its own.

## Features

**Available now**

- **Processes:** every running program, verified against its digital signature
  (including the Windows security catalogs most system files rely on)
- **Network:** active connections and listening ports mapped to the program
  that owns them
- **Startup:** registry Run keys, Winlogon, startup folders, auto-start
  services, and scheduled tasks
- Every finding explains *why* it was flagged and how confident Tevriq is.
  Heuristics can mark something **Suspicious** but never a confirmed threat.

**On the roadmap**

- Windows Defender, firewall, and system security health checks with a transparent score
- Quick, full, and custom scans using SHA-256 hash matching and YARA rules
- Safe, reversible, encrypted quarantine
- Local scan history, scheduled scans, and exportable reports
- Optional VirusTotal hash lookups and AI-powered explanations (opt-in, your own API key)

## Installing

Download `Tevriq_x.y.z_x64-setup.exe` from the
[latest release](https://github.com/thatdevnate/Tevriq-SecurityToolkit/releases) and run it.
No administrator rights are required. Preview builds are not yet code-signed, so
Windows SmartScreen may warn you; choose **More info → Run anyway**. Each release
lists SHA-256 checksums you can verify with `Get-FileHash`.

## Privacy

- All results, history, and settings stay in `%LOCALAPPDATA%\io.github.thatdevnate.tevriq` on your PC.
- No telemetry.
- Online services are off by default, and each lookup asks for your permission.

## Building from source

Requires Windows 10/11, Rust (MSVC), Node.js 22.12+, and pnpm 9. See
[CONTRIBUTING.md](CONTRIBUTING.md) for full setup.

```powershell
pnpm install
pnpm dev      # run with hot reload
pnpm build    # produce an installer in target/release/bundle/nsis
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Architecture Decision Records](docs/adr/README.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md)

## License

[MIT](LICENSE)
