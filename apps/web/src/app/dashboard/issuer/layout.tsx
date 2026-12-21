"use client";
import type { ReactNode } from "react";
import { BarChart3, Building2, Layers, LayoutDashboard, PackagePlus, ReceiptText, Send, Undo2 } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/dashboard/shell";

const nav: NavItem[] = [
  { href: "/dashboard/issuer", label: "Overview", icon: LayoutDashboard, exact: true, group: "Workspace" },
  { href: "/dashboard/issuer/assets", label: "My Assets", icon: Layers, group: "Assets" },
  { href: "/dashboard/issuer/register", label: "Register Asset", icon: PackagePlus, group: "Assets" },
  { href: "/dashboard/issuer/distribution", label: "Distribution", icon: Send, group: "Operations" },
  { href: "/dashboard/issuer/subscriptions", label: "Subscriptions", icon: ReceiptText, group: "Operations" },
  { href: "/dashboard/issuer/redemptions", label: "Redemptions", icon: Undo2, group: "Operations" },
  { href: "/dashboard/issuer/analytics", label: "Analytics", icon: BarChart3, group: "Insights" },
  { href: "/dashboard/issuer/settings", label: "Organization Settings", icon: Building2, group: "Manage" },
];

export default function IssuerLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="issuer" nav={nav}>{children}</DashboardShell>;
}
