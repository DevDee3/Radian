"use client";
import { PortfolioWidget } from "@radian/stellar-sdk";
import { PageTitle, PoweredBy } from "@/components/demo/shell";

export default function Portfolio() {
  return (
    <>
      <PageTitle title="Portfolio" sub="Holdings from confirmed Testnet subscriptions. Connect your wallet to view them." />
      <PortfolioWidget />
      <PoweredBy className="mt-5" />
    </>
  );
}
