import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocsFrame } from "@/components/developer/docs-nav";

export const metadata: Metadata = { title: "Documentation · Radian", description: "Radian API, SDK and deployment documentation." };
export default function DocsLayout({ children }: { children: ReactNode }) { return <DocsFrame>{children}</DocsFrame>; }
