"use client";
import { TransactionHistory } from "@radian/stellar-sdk";
import { PageTitle, PoweredBy } from "@/components/demo/shell";

export default function Transactions() {
  return (
    <>
      <PageTitle title="Activity" sub="Every subscription with its status and Stellar transaction." />
      <TransactionHistory />
      <PoweredBy className="mt-5" />
    </>
  );
}
