import {
  Cpu,
  History,
  LayoutDashboard,
  Lock,
  type LucideIcon,
  Network,
  Power,
  ScanSearch,
  Settings,
  ShieldCheck,
} from "lucide-react";

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** One-line page description shown in the page header. */
  description: string;
  /** Roadmap milestone that delivers the feature, if not yet available. */
  plannedFor?: string;
  /** What the page will do, shown until the feature ships. */
  planned?: string[];
  section: "overview" | "inspect" | "protect" | "app";
}

export const navigation: NavItem[] = [
  {
    path: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    section: "overview",
    description: "An overview of your PC's security posture and what needs your attention.",
  },
  {
    path: "/scan",
    label: "Scan",
    icon: ScanSearch,
    section: "overview",
    description: "Check files against known malware hashes and YARA rules.",
    plannedFor: "v0.3",
    planned: [
      "Quick, full, and custom folder scans",
      "SHA-256 matching against curated known-malware hash sets",
      "YARA rule matching with the evidence behind every result",
      "Clear separation between suspicious findings and confirmed threats",
    ],
  },
  {
    path: "/processes",
    label: "Processes",
    icon: Cpu,
    section: "inspect",
    description: "Every running program, who signed it, and where it was launched from.",
    plannedFor: "v0.1",
    planned: [
      "Live process list and parent/child tree",
      "Digital signature (Authenticode) verification for every executable",
      "Flags for unsigned programs running from user-writable folders",
      "CPU, memory, command line, and file location details",
    ],
  },
  {
    path: "/network",
    label: "Network",
    icon: Network,
    section: "inspect",
    description: "Active connections and listening ports, mapped to the program that owns them.",
    plannedFor: "v0.1",
    planned: [
      "TCP and UDP connections for IPv4 and IPv6",
      "Owning process for every connection",
      "Listening ports exposed on your network",
    ],
  },
  {
    path: "/startup",
    label: "Startup",
    icon: Power,
    section: "inspect",
    description: "Programs and tasks that run automatically when Windows starts.",
    plannedFor: "v0.1",
    planned: [
      "Registry Run and RunOnce keys",
      "Startup folders, scheduled tasks, and auto-start services",
      "Signer and enabled state for every entry",
    ],
  },
  {
    path: "/health",
    label: "Security Health",
    icon: ShieldCheck,
    section: "protect",
    description: "How Windows' built-in protections are configured on this PC.",
    plannedFor: "v0.2",
    planned: [
      "Microsoft Defender real-time protection and signature age",
      "Firewall status for each network profile",
      "UAC, SmartScreen, BitLocker, and Windows Update checks",
      "A transparent security score with the reasoning behind each point",
    ],
  },
  {
    path: "/quarantine",
    label: "Quarantine",
    icon: Lock,
    section: "protect",
    description:
      "Files you've isolated. Quarantined files are encrypted and can always be restored.",
    plannedFor: "v0.4",
    planned: [
      "Encrypted, reversible quarantine — never automatic",
      "One-click restore to the original location",
      "Permanent deletion only after explicit confirmation",
    ],
  },
  {
    path: "/history",
    label: "History",
    icon: History,
    section: "protect",
    description: "Past scans, findings, and the actions you've taken.",
    plannedFor: "v0.5",
    planned: [
      "Timeline of scans and findings",
      "What changed since your last scan",
      "Exportable HTML, PDF, and JSON reports",
    ],
  },
  {
    path: "/settings",
    label: "Settings",
    icon: Settings,
    section: "app",
    description: "Preferences, privacy controls, and application details.",
  },
];

export const sectionLabels: Record<NavItem["section"], string | null> = {
  overview: null,
  inspect: "Inspect",
  protect: "Protect",
  app: null,
};
