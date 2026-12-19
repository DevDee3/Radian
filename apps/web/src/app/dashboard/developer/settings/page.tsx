"use client";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ErrorState, Skeleton } from "@/components/ui/state";
import type { Me } from "@/components/dashboard/shell";

export default function Settings() {
  const router = useRouter();
  const { data, loading, error, reload } = useApi<Me>("/api/auth/me");
  async function signOut() { await api("/api/auth/logout", { method: "POST" }).catch(() => {}); router.replace("/login"); }
  return (
    <>
      <PageHeader title="Settings" description="Your developer account." />
      {error ? <ErrorState message={error} onRetry={reload} /> : loading || !data ? <Skeleton className="h-48" /> : (
        <div className="max-w-2xl space-y-6">
          <Card>
            <CardHeader><CardTitle>Account</CardTitle><CardDescription>Sign-in uses an httpOnly session cookie that lasts 7 days.</CardDescription></CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-xs uppercase tracking-wider text-muted">Name</dt><dd>{data.user.display_name}</dd></div>
                <div><dt className="text-xs uppercase tracking-wider text-muted">Email</dt><dd className="break-all">{data.user.email}</dd></div>
                <div><dt className="text-xs uppercase tracking-wider text-muted">Role</dt><dd><Badge tone="info">{data.user.role}</Badge></dd></div>
                <div><dt className="text-xs uppercase tracking-wider text-muted">User ID</dt><dd className="break-all font-mono text-xs">{data.user.id}</dd></div>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Network</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted">Radian currently runs on <span className="text-foreground">Stellar Testnet</span> only. Assets, balances and transactions have no real-world value.</CardContent>
          </Card>
          <Button variant="secondary" onClick={signOut}>Sign out</Button>
        </div>
      )}
    </>
  );
}
