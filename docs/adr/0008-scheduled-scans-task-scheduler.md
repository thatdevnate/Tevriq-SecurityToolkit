# 0008. Scheduled scans via Task Scheduler + CLI

- Status: Accepted
- Date: 2026-12-12

## Context

Scheduled scans need to run whether or not the GUI is open. Options: keep the
GUI resident in the tray, install a Windows service, or use Windows Task
Scheduler.

## Decision

Create a **per-user Task Scheduler task** that runs `tevriq-cli scan --profile
<name>`. The CLI writes results to the same SQLite database and can raise a
Windows notification. The GUI manages the task (create, edit, remove).

## Consequences

- No always-running process and no admin rights required.
- Scans run with the user's privileges, consistent with ADR 0003.
- Task Scheduler handles missed runs, power conditions, and idle triggers.
- The CLI becomes a first-class, tested entry point.
