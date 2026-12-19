"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import type { Org } from "./types";

/** Renders children only once the issuer has an organisation; otherwise guides them to create one. */
export function OrgGate({ children }: { children: (org: Org) => ReactNode }) {
  const { data, loading, error, reload } = useApi<Org | null>("/api/v1/issuers/me");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && data === null) return <Skeleton className="h-40" />;
  if (!data) return (
    <EmptyState title="Create your organization first" action={<Button asChild><Link href="/dashboard/issuer/settings">Set up organization</Link></Button>}>
      Assets are registered under an organization. It takes one minute and nothing is published until you open an asset for distribution.
    </EmptyState>
  );
  return <>{children(data)}</>;
}
