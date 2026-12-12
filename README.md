# Tevriq

An open-source Windows security auditing and triage tool. Tevriq shows what is
running, what starts with Windows, what is talking to the network, and how your
built-in protections are configured — and explains its findings in plain
language. Built with Rust, Tauri, and React.

> **Status:** early development. No release is available yet.
>
> Tevriq is **not an antivirus** and does not replace Microsoft Defender. It
> runs alongside Defender, keeps all data on your machine by default, and never
> deletes files on its own.

## Planned features

- Running process inspection with digital signature verification
- Active network connections mapped to the owning process
- Startup and persistence analysis (registry, startup folders, scheduled tasks, services)
- Windows Defender, firewall, and system security health checks with a transparent score
- Quick, full, and custom scans using SHA-256 hash matching and YARA rules
- Safe, reversible, encrypted quarantine
- Local scan history, scheduled scans, and exportable reports
- Optional VirusTotal hash lookups and AI-powered explanations (opt-in, your own API key)

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Architecture Decision Records](docs/adr/README.md)

## License

[MIT](LICENSE)
