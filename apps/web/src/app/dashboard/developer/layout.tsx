"use client";
import type { ReactNode } from "react";
import { BookOpen, Boxes, Code2, KeyRound, LayoutDashboard, ScrollText, Settings, Store } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/dashboard/shell";

const nav: NavItem[] = [
  { href: "/dashboard/developer", label: "Overview", icon: LayoutDashboard, exact: true, group: "Workspace" },
  { href: "/dashboard/developer/applications", label: "Applications", icon: Boxes, group: "Build" },
  { href: "/dashboard/developer/assets", label: "Asset Explorer", icon: Store, group: "Build" },
  { href: "/dashboard/developer/keys", label: "API Keys", icon: KeyRound, group: "Build" },
  { href: "/dashboard/developer/sdk", label: "SDK Integration", icon: Code2, group: "Build" },
  { href: "/dashboard/developer/logs", label: "API Logs", icon: ScrollText, group: "Observe" },
  { href: "/docs", label: "Documentation", icon: BookOpen, group: "Resources" },
  { href: "/dashboard/developer/settings", label: "Settings", icon: Settings, group: "Manage" },
];

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="developer" nav={nav}>{children}</DashboardShell>;
}
