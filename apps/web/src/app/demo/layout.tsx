import type { Metadata } from "next";
import { DemoShell } from "@/components/demo/shell";

export const metadata: Metadata = { title: "Northwind Wallet — sample app powered by Radian", description: "A fictional fintech app that embeds Radian's SDK to offer tokenized-asset distribution on Stellar Testnet." };

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return <DemoShell>{children}</DemoShell>;
}
