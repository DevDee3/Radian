"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AssetDetails } from "@radian/stellar-sdk";
import { PoweredBy } from "@/components/demo/shell";

export default function AssetPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <>
      <Link href="/demo/explore" className="mb-4 inline-block text-sm text-slate-600 hover:text-slate-900">← All assets</Link>
      <AssetDetails assetId={id} />
      <PoweredBy className="mt-5" />
    </>
  );
}
