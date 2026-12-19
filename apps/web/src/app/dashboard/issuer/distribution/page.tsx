"use client";
import Link from "next/link";
import { useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import { AnchorButton, StatusSelect } from "@/components/issuer/asset-actions";
import type { MyAsset } from "@/components/issuer/types";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";

function Body() {
  const { data, error, reload } = useApi<MyAsset[]>("/api/v1/assets?scope=mine&limit=100");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-48" />;
  if (!data.length) return <EmptyState title="Nothing to distribute yet">Register an asset first.</EmptyState>;
  const active = data.filter(a => a.distribution_status === "active").length;
  return (
    <>
      <p className="mb-4 text-sm text-muted">{active} of {data.length} assets are visible to integrated apps. Draft and paused assets are hidden and cannot be subscribed to.</p>
      <TableWrap><Table><thead><tr><Th>Asset</Th><Th>Availability</Th><Th>Registry anchor</Th><Th>Eligibility</Th></tr></thead><tbody>
        {data.map(a => (
          <tr key={a.id}>
            <Td><Link href={`/dashboard/issuer/assets/${a.id}`} className="font-medium hover:text-primary">{a.name}</Link><p className="text-xs text-muted">{a.symbol}{a.is_demo && <> · <Badge tone="warning">DEMO</Badge></>}</p></Td>
            <Td><StatusSelect asset={a} onChanged={reload} /></Td>
            <Td><div className="flex flex-col items-start gap-2"><Badge tone={a.anchored_on_chain ? "success" : "neutral"}>{a.anchored_on_chain ? "Anchored" : "Not anchored"}</Badge><AnchorButton asset={a} onChanged={reload} /></div></Td>
            <Td className="text-xs text-muted">{a.eligibility.requireDemoKyc ? "Simulated check" : "None"}{a.eligibility.allowedRegions.length ? ` · ${a.eligibility.allowedRegions.join(", ")}` : ""}</Td>
          </tr>
        ))}
      </tbody></Table></TableWrap>
    </>
  );
}
export default function Distribution() { return (<><PageHeader title="Distribution" description="Control which of your assets applications can discover and subscribe to." /><OrgGate>{() => <Body />}</OrgGate></>); }
