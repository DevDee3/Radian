"use client";
import { useState } from "react";
import { AssetDetails, AssetExplorer, PortfolioWidget, RadianProvider, TransactionHistory, type Asset } from "@radian/stellar-sdk";

// A fintech with its own accounts, cards and transfers. The "Invest" tab below is the ONLY Radian code:
// it has no asset discovery, no distribution logic and no Stellar transaction code of its own.
export default function Home() {
  const [tab, setTab] = useState<"home" | "invest">("invest");
  const [selected, setSelected] = useState<Asset | null>(null);
  const key = process.env.NEXT_PUBLIC_RADIAN_KEY;

  return (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: 24 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <strong style={{ fontSize: 20 }}>Northwind Wallet</strong>
        <nav style={{ display: "flex", gap: 8 }}>
          {(["home", "invest"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #d0d5dd", background: tab === t ? "#101828" : "#fff", color: tab === t ? "#fff" : "#101828", cursor: "pointer" }}>
              {t === "home" ? "Home" : "Invest"}
            </button>
          ))}
        </nav>
      </header>

      {tab === "home" ? (
        <section style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 12, padding: 24 }}>
          <h2 style={{ marginTop: 0 }}>Balance</h2>
          <p style={{ fontSize: 32, margin: 0 }}>$0.00</p>
          <p style={{ color: "#667085" }}>Cards, transfers and bill pay live here. This tab has no tokenized assets.</p>
        </section>
      ) : !key ? (
        <p role="alert">Set NEXT_PUBLIC_RADIAN_KEY (see .env.example) to load assets from Radian.</p>
      ) : (
        <RadianProvider apiKey={key} baseUrl={process.env.NEXT_PUBLIC_RADIAN_URL} network="testnet" theme={{ mode: "light", accent: "#101828", radius: 12 }}>
          <div style={{ display: "grid", gap: 20 }}>
            {selected ? (
              <>
                <button onClick={() => setSelected(null)} style={{ justifySelf: "start" }}>← All assets</button>
                <AssetDetails assetId={selected.id} />
              </>
            ) : (
              <AssetExplorer onAssetSelect={setSelected} />
            )}
            <PortfolioWidget />
            <TransactionHistory />
          </div>
        </RadianProvider>
      )}
    </main>
  );
}
