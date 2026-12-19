"use client";
import { AssetExplorer } from "@radian/stellar-sdk";
import { useRouter } from "next/navigation";
import { PageTitle, PoweredBy } from "@/components/demo/shell";

export default function Explore() {
  const router = useRouter();
  return (
    <>
      <PageTitle title="Explore assets" sub="Tokenized assets available to subscribe to on Stellar Testnet." />
      <AssetExplorer onAssetSelect={(a) => router.push(`/demo/assets/${a.id}`)} />
      <PoweredBy className="mt-5" />
    </>
  );
}
