//! Prints a summary of the local system inventory. Useful for calibrating
//! assessment rules against a real machine:
//!
//! ```text
//! cargo run -p tevriq-system --example inventory --release
//! ```

use std::collections::BTreeMap;
use std::time::Instant;

use tevriq_system::{locations, network, process, signature, startup};

fn main() {
    let locations = locations::known_locations();
    let cache = signature::SignatureCache::new();

    let t = Instant::now();
    let monitor = process::ProcessMonitor::new().expect("process monitor");
    let processes =
        process::assess_processes(&monitor.snapshot().expect("snapshot"), &cache, &locations);
    println!("processes: {} in {:?}", processes.len(), t.elapsed());
    let mut reasons: BTreeMap<String, usize> = BTreeMap::new();
    for p in &processes {
        let key = format!(
            "{:?} / path={}",
            p.assessment.reasons.first().map(|r| r.label.clone()),
            p.path.is_some()
        );
        *reasons.entry(key).or_default() += 1;
    }
    println!("  reasons: {reasons:#?}");
    let names: Vec<_> = processes
        .iter()
        .filter(|p| p.path.is_none())
        .map(|p| p.name.as_str())
        .take(30)
        .collect();
    println!("  no path: {names:?}");
    summarize(processes.iter().map(|p| {
        (
            format!("{:?}", p.assessment.verdict),
            p.name.clone(),
            p.path.clone(),
        )
    }));

    let t = Instant::now();
    let sockets = network::list_sockets().expect("sockets");
    println!("\nsockets: {} in {:?}", sockets.len(), t.elapsed());

    let t = Instant::now();
    let items = startup::assess_entries(startup::collect(), &cache, &locations);
    println!("\nstartup items: {} in {:?}", items.len(), t.elapsed());
    let mut by_source: BTreeMap<String, usize> = BTreeMap::new();
    for i in &items {
        let key = format!("{:?}", i.source)
            .split_whitespace()
            .next()
            .unwrap_or("?")
            .to_string();
        *by_source.entry(key).or_default() += 1;
    }
    println!("  by source: {by_source:?}");
    summarize(items.iter().map(|i| {
        (
            format!("{:?}", i.assessment.verdict),
            i.name.clone(),
            i.executable.clone(),
        )
    }));
}

fn summarize(rows: impl Iterator<Item = (String, String, Option<String>)>) {
    let mut counts: BTreeMap<String, usize> = BTreeMap::new();
    let mut attention = Vec::new();
    for (verdict, name, path) in rows {
        *counts.entry(verdict.clone()).or_default() += 1;
        if verdict == "Suspicious" {
            attention.push(format!("  ! {name}  {}", path.unwrap_or_default()));
        }
    }
    println!("  verdicts: {counts:?}");
    for line in attention.iter().take(25) {
        println!("{line}");
    }
}
