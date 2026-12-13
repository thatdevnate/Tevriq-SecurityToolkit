# Security Policy

## Supported versions

Tevriq is in early development. Security fixes are made on the latest release
only.

## Reporting a vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Use GitHub's private vulnerability reporting instead:
**Security → Report a vulnerability** on this repository.

Please include:

- A description of the issue and its impact
- Steps to reproduce or a proof of concept
- The Tevriq and Windows versions affected

You can expect an acknowledgement within 7 days. Once a fix is available, the
advisory is published with credit to the reporter unless you prefer otherwise.

## Scope

In scope: the Tevriq application, its installer, its update mechanism, and the
GitHub Actions workflows in this repository.

Out of scope: vulnerabilities in Windows, Microsoft Defender, or third-party
services (report those to their vendors), and detection misses or false
positives (please open a regular issue).

## Design

Tevriq's security design is documented in
[docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) and the
[architecture decision records](docs/adr/README.md).
