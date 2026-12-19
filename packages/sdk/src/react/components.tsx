import { useEffect, useState, type ReactNode } from "react";
import type { Asset, Holding, Subscription } from "../types";
import { useRadian } from "./context";
import { useAsset, useAssets, usePortfolio, useSubscription, useTransactions } from "./hooks";

const EXPLORER = "https://stellar.expert/explorer/testnet";
export const shortAddr = (a: string) => `${a.slice(0, 5)}…${a.slice(-5)}`;
const pay = (a: string) => (a === "native" ? "XLM" : a.split(":")[0]);
const TxLink = ({ hash, label }: { hash: string; label?: string }) => (
  <a className="rdn-link rdn-mono" href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">{label ?? `${hash.slice(0, 8)}…${hash.slice(-6)}`}</a>
);

function State({ kind, children }: { kind: "loading" | "empty" | "error"; children?: ReactNode }) {
  if (kind === "loading") return <div className="rdn-grid" aria-busy="true" aria-label="Loading"><div className="rdn-skel" /><div className="rdn-skel" /></div>;
  return <div className={`rdn-state${kind === "error" ? " rdn-err" : ""}`} role={kind === "error" ? "alert" : undefined}>{children}</div>;
}

function WalletBar() {
  const { address, connect, disconnect, connecting, walletError } = useRadian();
  return (
    <div className="rdn-row">
      <span className="rdn-sub">{address ? <>Wallet <span className="rdn-mono">{shortAddr(address)}</span> · Stellar Testnet</> : "No wallet connected"}</span>
      {address
        ? <button className="rdn-btn ghost" onClick={() => void disconnect()}>Disconnect</button>
        : <button className="rdn-btn" onClick={() => void connect()} disabled={connecting}>{connecting ? "Connecting…" : "Connect wallet"}</button>}
      {walletError && <span className="rdn-err">{walletError}</span>}
    </div>
  );
}

export function AssetBadges({ asset }: { asset: Asset }) {
  return (
    <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
      {asset.isDemo && <span className="rdn-badge demo" title={asset.disclaimer}>DEMO · Testnet</span>}
      <span className={`rdn-badge ${asset.anchoredOnChain ? "live" : ""}`} title="Whether the Soroban registry write for this asset was confirmed on-chain">
        {asset.anchoredOnChain ? "Anchored on-chain" : "Not anchored on-chain"}
      </span>
    </span>
  );
}

export interface AssetExplorerProps {
  onAssetSelect?: (asset: Asset) => void;
  category?: string;
  issuerId?: string;
  /** Shown when there are no distributable assets. */
  emptyMessage?: string;
}

export function AssetExplorer({ onAssetSelect, category, issuerId, emptyMessage }: AssetExplorerProps) {
  const { assets, loading, error, refetch } = useAssets({ category, issuerId });
  if (loading) return <State kind="loading" />;
  if (error) return <State kind="error">{error} <button className="rdn-btn ghost" onClick={refetch}>Retry</button></State>;
  if (assets.length === 0) return <State kind="empty">{emptyMessage ?? "No assets are available for distribution yet."}</State>;
  return (
    <div className="rdn-grid" role="list">
      {assets.map(a => (
        <button key={a.id} role="listitem" className="rdn-card rdn-click" onClick={() => onAssetSelect?.(a)} aria-label={`${a.name}, ${a.symbol}`}>
          <div className="rdn-stack">
            <div className="rdn-row"><span className="rdn-sym">{a.symbol}</span><span className="rdn-sub">{a.category}</span></div>
            <h3 className="rdn-title">{a.name}</h3>
            <p className="rdn-sub">{a.issuerName ?? "Issuer"}</p>
            <AssetBadges asset={a} />
            <dl className="rdn-kv">
              <dt>Min. subscription</dt><dd>{a.minSubscription} {pay(a.paymentAsset)}</dd>
              <dt>Price per unit</dt><dd>{a.pricePerUnit} {pay(a.paymentAsset)}</dd>
            </dl>
          </div>
        </button>
      ))}
    </div>
  );
}

export interface AssetDetailsProps {
  assetId: string;
  /** Renders the SubscriptionWidget below the details. */
  showSubscription?: boolean;
  onSubscriptionComplete?: (s: Subscription) => void;
}

export function AssetDetails({ assetId, showSubscription = true, onSubscriptionComplete }: AssetDetailsProps) {
  const { client } = useRadian();
  const { asset, loading, error } = useAsset(assetId);
  const [issuer, setIssuer] = useState<{ name: string; website: string | null; description: string | null; stellarAccount: string | null; onchainTxHash: string | null } | null>(null);
  useEffect(() => { if (asset) client.getIssuer(asset.issuerId).then(setIssuer).catch(() => setIssuer(null)); }, [asset, client]);
  if (loading) return <State kind="loading" />;
  if (error || !asset) return <State kind="error">{error ?? "Asset not found"}</State>;
  const ref = asset.kind === "classic" ? `${asset.stellarAssetCode}:${asset.stellarAssetIssuer}` : asset.contractAddress;
  return (
    <div className="rdn-stack">
      <div className="rdn-card rdn-stack">
        <div className="rdn-row"><span className="rdn-sym">{asset.symbol}</span><AssetBadges asset={asset} /></div>
        <h2 className="rdn-h2">{asset.name}</h2>
        <p className="rdn-sub">{asset.description || "No description provided."}</p>
        <div className="rdn-note warn" role="note">{asset.disclaimer}</div>
        <dl className="rdn-kv">
          <dt>Category</dt><dd>{asset.category}</dd>
          <dt>Network</dt><dd>Stellar {asset.network}</dd>
          <dt>Type</dt><dd>{asset.kind === "classic" ? "Classic issued asset" : "Soroban token contract"}</dd>
          <dt>Identifier</dt><dd className="rdn-mono">{ref}</dd>
          <dt>Min. subscription</dt><dd>{asset.minSubscription} {pay(asset.paymentAsset)}</dd>
          <dt>Price per unit</dt><dd>{asset.pricePerUnit} {pay(asset.paymentAsset)}</dd>
          {asset.eligibility.allowedRegions.length > 0 && (<><dt>Regions</dt><dd>{asset.eligibility.allowedRegions.join(", ")}</dd></>)}
          {asset.referenceUrl && (<><dt>Reference</dt><dd><a className="rdn-link" href={asset.referenceUrl} target="_blank" rel="noreferrer">Issuer documentation</a></dd></>)}
          {asset.onchainTxHash && (<><dt>Registry record</dt><dd><TxLink hash={asset.onchainTxHash} /></dd></>)}
        </dl>
      </div>
      {issuer && (
        <div className="rdn-card rdn-stack">
          <h3 className="rdn-title">Issuer</h3>
          <p className="rdn-sub">{issuer.name}{issuer.description ? ` — ${issuer.description}` : ""}</p>
          {issuer.website && <a className="rdn-link" href={issuer.website} target="_blank" rel="noreferrer">{issuer.website}</a>}
        </div>
      )}
      {showSubscription && asset.distributionStatus === "active" && <SubscriptionWidget assetId={asset.id} onComplete={onSubscriptionComplete} />}
    </div>
  );
}

const STEP_ORDER = ["submitted", "pending", "confirmed"] as const;

export function SubscriptionWidget({ assetId, onComplete }: { assetId: string; onComplete?: (s: Subscription) => void }) {
  const sub = useSubscription(assetId);
  const { asset } = useAsset(assetId);
  const [amount, setAmount] = useState("");
  const [region, setRegion] = useState("");
  const [ack, setAck] = useState(false);
  useEffect(() => { if (sub.phase === "confirmed" && sub.subscription) onComplete?.(sub.subscription); }, [sub.phase, sub.subscription, onComplete]);
  if (!asset) return <State kind="loading" />;

  const busy = ["checking", "preparing", "awaiting_signature", "submitting"].includes(sub.phase);
  const eligible = sub.eligibility?.passed === true;
  const needsEligibility = (asset.eligibility.requireDemoKyc || asset.eligibility.allowedRegions.length > 0) && !eligible;
  const s = sub.subscription;
  const tracking = ["submitting", "pending", "confirmed", "failed"].includes(sub.phase) && s;

  return (
    <section className="rdn-card rdn-stack" aria-label={`Subscribe to ${asset.symbol}`}>
      <h3 className="rdn-title">Subscribe to {asset.symbol}</h3>
      <WalletBar />

      {tracking ? (
        <div className="rdn-stack" aria-live="polite">
          <ol className="rdn-steps">
            <li className="done"><span className="rdn-dot" />Signed in your wallet</li>
            <li className={s.txHash ? "done" : "active"}><span className="rdn-dot" />Submitted to Stellar Testnet{s.txHash && <> · <TxLink hash={s.txHash} /></>}</li>
            <li className={sub.phase === "failed" ? "fail" : s.status === "confirmed" ? "done" : "active"}>
              <span className="rdn-dot" />
              {s.status === "confirmed" ? <>Verified on the network (ledger {s.ledger})</> : sub.phase === "failed" ? <>Not confirmed: {s.failureReason ?? sub.error ?? "failed"}</> : "Waiting for the network to confirm…"}
            </li>
            {s.status === "confirmed" && (
              <li className={s.delivery.status === "delivered" ? "done" : s.delivery.status === "failed" ? "fail" : "active"}>
                <span className="rdn-dot" />
                {s.delivery.status === "delivered" ? <>{s.units} {asset.symbol} delivered to your wallet{s.delivery.txHash && <> · <TxLink hash={s.delivery.txHash} /></>}</>
                  : s.delivery.status === "failed" ? "Payment verified; delivery failed and will be retried by the issuer" : asset.isDemo ? "Delivering demo units…" : "Payment verified. Units are delivered by the issuer."}
              </li>
            )}
          </ol>
          {(sub.phase === "confirmed" || sub.phase === "failed") && <button className="rdn-btn ghost" onClick={sub.reset}>{sub.phase === "confirmed" ? "Subscribe again" : "Try again"}</button>}
        </div>
      ) : sub.phase === "review" || sub.phase === "awaiting_signature" ? (
        <div className="rdn-stack">
          <dl className="rdn-kv">
            <dt>You pay</dt><dd>{s?.amount} {pay(asset.paymentAsset)}</dd>
            <dt>You receive</dt><dd>{s?.units} {asset.symbol}</dd>
            <dt>Network</dt><dd>Stellar Testnet</dd>
            <dt>Reference (memo)</dt><dd className="rdn-mono">{s?.memo}</dd>
            {s?.review?.trustlineAdded && (<><dt>Also</dt><dd>Adds a trustline for {asset.symbol}</dd></>)}
          </dl>
          <div className="rdn-note">Review the transaction details in your wallet before you sign. Radian never holds your keys.</div>
          <button className="rdn-btn block" onClick={() => void sub.authorize()} disabled={busy}>{sub.phase === "awaiting_signature" ? "Waiting for your wallet…" : "Authorize in wallet"}</button>
          <button className="rdn-btn ghost" onClick={sub.reset} disabled={busy}>Cancel</button>
        </div>
      ) : (
        <div className="rdn-stack">
          {needsEligibility && (
            <div className="rdn-stack">
              <div className="rdn-note warn" role="note"><strong>Simulated check.</strong> {sub.eligibility?.notice ?? "This demo eligibility step is not identity verification, KYC or AML screening."}</div>
              {asset.eligibility.allowedRegions.length > 0 && (
                <div><label className="rdn-label" htmlFor={`rdn-region-${assetId}`}>Region (self-declared)</label>
                  <select id={`rdn-region-${assetId}`} className="rdn-input" value={region} onChange={e => setRegion(e.target.value)}>
                    <option value="">Select…</option>{asset.eligibility.allowedRegions.map(r => <option key={r} value={r}>{r}</option>)}
                  </select></div>
              )}
              <label className="rdn-sub"><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} /> I understand this is a Testnet demo asset and the check is simulated.</label>
              <button className="rdn-btn" disabled={!ack || busy} onClick={() => void sub.checkEligibility({ region: region || undefined, acknowledgedDemo: ack })}>{sub.phase === "checking" ? "Checking…" : "Run simulated eligibility check"}</button>
            </div>
          )}
          {!needsEligibility && (
            <div className="rdn-stack">
              {eligible && <span className="rdn-badge ok">Simulated eligibility passed</span>}
              <div><label className="rdn-label" htmlFor={`rdn-amt-${assetId}`}>Amount ({pay(asset.paymentAsset)}) · min {asset.minSubscription}</label>
                <input id={`rdn-amt-${assetId}`} className="rdn-input" inputMode="decimal" placeholder={asset.minSubscription} value={amount} onChange={e => setAmount(e.target.value.trim())} /></div>
              {/^\d+(\.\d{1,7})?$/.test(amount) && <p className="rdn-sub">≈ {unitsPreview(amount, asset.pricePerUnit)} {asset.symbol} at {asset.pricePerUnit} {pay(asset.paymentAsset)} per unit</p>}
              <button className="rdn-btn" disabled={busy || !/^\d+(\.\d{1,7})?$/.test(amount)} onClick={() => void sub.prepare(amount)}>{sub.phase === "preparing" ? "Preparing…" : sub.address ? "Review subscription" : "Connect wallet to continue"}</button>
            </div>
          )}
        </div>
      )}
      {sub.error && sub.phase !== "failed" && <p className="rdn-err" role="alert">{sub.error}</p>}
      {sub.phase === "failed" && sub.error && !s?.failureReason && <p className="rdn-err" role="alert">{sub.error}</p>}
    </section>
  );
}

function unitsPreview(amount: string, price: string): string {
  const S = 10_000_000n;
  const toS = (v: string) => { const [i = "0", f = ""] = v.split("."); return BigInt(i) * S + BigInt(f.padEnd(7, "0").slice(0, 7)); };
  const p = toS(price); if (p === 0n) return "0";
  const u = (toS(amount) * S) / p;
  const frac = (u % S).toString().padStart(7, "0").replace(/0+$/, "");
  return `${u / S}${frac ? "." + frac : ""}`;
}

export function PortfolioWidget() {
  const p = usePortfolio();
  const [form, setForm] = useState<{ assetId: string; units: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const { connect, connecting } = useRadian();
  if (!p.address) return <State kind="empty"><p>Connect your Stellar Testnet wallet to see your holdings.</p><button className="rdn-btn" onClick={() => void connect()} disabled={connecting}>Connect wallet</button></State>;
  return (
    <section className="rdn-stack" aria-label="Portfolio">
      <div className="rdn-row"><h3 className="rdn-title">Portfolio</h3><button className="rdn-btn ghost" onClick={() => void p.load()} disabled={p.loading}>{p.loading ? "Loading…" : p.holdings.length || p.redemptions.length ? "Refresh" : "Load holdings"}</button></div>
      <div className="rdn-note">Showing your holdings asks your wallet to sign a free proof-of-ownership challenge. It is not a transaction.</div>
      {p.error && <p className="rdn-err" role="alert">{p.error}</p>}
      {!p.loading && p.holdings.length === 0 && <State kind="empty">No verified holdings yet. A holding appears only after its payment is confirmed on Stellar.</State>}
      {p.holdings.map((h: Holding) => {
        const avail = (Number(h.units) - Number(h.redemptionRequested) - Number(h.redemptionApproved)).toString();
        return (
          <div key={h.assetId} className="rdn-card rdn-stack">
            <div className="rdn-row"><div><span className="rdn-sym">{h.symbol}</span><h4 className="rdn-title">{h.name}</h4></div>{h.isDemo && <span className="rdn-badge demo">DEMO</span>}</div>
            <dl className="rdn-kv">
              <dt>Units</dt><dd>{h.units}</dd><dt>Invested</dt><dd>{h.invested} {pay(h.paymentAsset)}</dd>
              <dt>Redemption requested</dt><dd>{h.redemptionRequested}</dd><dt>Redemption approved</dt><dd>{h.redemptionApproved}</dd>
            </dl>
            {form?.assetId === h.assetId ? (
              <div className="rdn-stack">
                <div className="rdn-note">Redemption requests record intent only. The issuer settles redemptions off-platform; Radian does not move funds.</div>
                <input className="rdn-input" inputMode="decimal" placeholder={`Units (available ${avail})`} aria-label="Units to redeem" value={form.units} onChange={e => setForm({ assetId: h.assetId, units: e.target.value.trim() })} />
                <div className="rdn-row">
                  <button className="rdn-btn" disabled={!/^\d+(\.\d{1,7})?$/.test(form.units)} onClick={async () => { try { await p.redeem(h.assetId, form.units); setMsg("Redemption request sent to the issuer. Status: requested."); setForm(null); } catch (e) { setMsg(e instanceof Error ? e.message : "Request failed"); } }}>Send request</button>
                  <button className="rdn-btn ghost" onClick={() => setForm(null)}>Cancel</button>
                </div>
              </div>
            ) : <button className="rdn-btn ghost" onClick={() => { setMsg(null); setForm({ assetId: h.assetId, units: "" }); }}>Request redemption</button>}
          </div>
        );
      })}
      {msg && <p className="rdn-sub" role="status">{msg}</p>}
      {p.redemptions.length > 0 && (
        <div className="rdn-card rdn-scroll"><table className="rdn-table"><thead><tr><th>Asset</th><th>Units</th><th>Status</th><th>Requested</th></tr></thead><tbody>
          {p.redemptions.map(r => (<tr key={r.id}><td>{r.symbol ?? r.assetId.slice(0, 6)}</td><td>{r.units}</td>
            <td><span className={`rdn-badge ${r.status === "approved" ? "ok" : r.status === "rejected" ? "bad" : ""}`}>{r.status}</span>{r.status === "approved" && <div className="rdn-sub">Approved for off-platform settlement; not yet paid out.</div>}</td>
            <td>{new Date(r.createdAt).toLocaleDateString()}</td></tr>))}
        </tbody></table></div>
      )}
    </section>
  );
}

const statusTone = (s: string) => (s === "confirmed" ? "ok" : s === "failed" || s === "expired" ? "bad" : "");

export function TransactionHistory() {
  const t = useTransactions();
  const { connect, connecting } = useRadian();
  if (!t.address) return <State kind="empty"><p>Connect your wallet to see transactions.</p><button className="rdn-btn" onClick={() => void connect()} disabled={connecting}>Connect wallet</button></State>;
  return (
    <section className="rdn-stack" aria-label="Transactions">
      <div className="rdn-row"><h3 className="rdn-title">Transactions</h3><button className="rdn-btn ghost" onClick={() => void t.load()} disabled={t.loading}>{t.loading ? "Loading…" : t.items.length ? "Refresh" : "Load transactions"}</button></div>
      {t.error && <p className="rdn-err" role="alert">{t.error}</p>}
      {!t.loading && t.items.length === 0 && <State kind="empty">No transactions yet.</State>}
      {t.items.length > 0 && (
        <div className="rdn-card rdn-scroll"><table className="rdn-table"><thead><tr><th>Date</th><th>Asset</th><th>Amount</th><th>Status</th><th>Network tx</th></tr></thead><tbody>
          {t.items.map(s => (
            <tr key={s.id}><td>{new Date(s.createdAt).toLocaleString()}</td><td>{s.symbol ?? "—"}<div className="rdn-sub">{s.units} units</div></td><td>{s.amount}</td>
              <td><span className={`rdn-badge ${statusTone(s.status)}`}>{s.status}</span>{s.failureReason && <div className="rdn-sub">{s.failureReason}</div>}{s.status === "confirmed" && <div className="rdn-sub">delivery: {s.delivery.status.replace("_", " ")}</div>}</td>
              <td>{s.txHash ? <TxLink hash={s.txHash} /> : "—"}{s.status !== "confirmed" && s.txHash && <div className="rdn-sub">{STEP_ORDER.includes(s.status as never) ? "awaiting network confirmation" : ""}</div>}</td></tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  );
}
