"use client";
import type { ReactNode } from "react";
import { BarChart3, Building2, Layers, LayoutDashboard, PackagePlus, ReceiptText, Send, Undo2 } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/dashboard/shell";

const nav: NavItem[] = [
  { href: "/dashboard/issuer", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/issuer/assets", label: "My Assets", icon: Layers },
  { href: "/dashboard/issuer/register", label: "Register Asset", icon: PackagePlus },
  { href: "/dashboard/issuer/distribution", label: "Distribution", icon: Send },
  { href: "/dashboard/issuer/subscriptions", label: "Subscriptions", icon: ReceiptText },
  { href: "/dashboard/issuer/redemptions", label: "Redemptions", icon: Undo2 },
  { href: "/dashboard/issuer/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/issuer/settings", label: "Organization Settings", icon: Building2 },
];

export default function IssuerLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="issuer" nav={nav}>{children}</DashboardShell>;
}
