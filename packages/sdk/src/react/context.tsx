import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RadianClient } from "../client";
import { WalletRejectedError } from "../errors";
import type { Network, RadianTheme, WalletAdapter } from "../types";
import { createWalletsKitAdapter } from "../wallets";
import { CSS, STYLE_ID } from "./styles";

export interface RadianContextValue {
  client: RadianClient;
  network: Network;
  address: string | null;
  connecting: boolean;
  walletError: string | null;
  connect(): Promise<string | null>;
  disconnect(): Promise<void>;
  signTransaction(xdr: string, networkPassphrase: string): Promise<string>;
  /** Makes the connected wallet sign a one-time challenge so Radian can show private holdings. */
  ensureWalletProof(): Promise<string>;
}

const Ctx = createContext<RadianContextValue | null>(null);

export interface RadianProviderProps {
  apiKey: string;
  network?: Network;
  baseUrl?: string;
  /** Custom wallet integration. Defaults to Stellar Wallets Kit (needs the optional peer dependency). */
  wallet?: WalletAdapter;
  theme?: RadianTheme;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function RadianProvider({ apiKey, network = "testnet", baseUrl, wallet, theme, className, style, children }: RadianProviderProps) {
  const client = useMemo(() => new RadianClient({ apiKey, network, baseUrl }), [apiKey, network, baseUrl]);
  const adapter = useMemo<WalletAdapter>(() => wallet ?? createWalletsKitAdapter({ network }), [wallet, network]);
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const passphrase = useRef("Test SDF Network ; September 2015");

  useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
    const el = document.createElement("style");
    el.id = STYLE_ID; el.textContent = CSS; document.head.appendChild(el);
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true); setWalletError(null);
    try { const a = await adapter.connect(); setAddress(a); return a; }
    catch (e) { setWalletError(e instanceof Error ? e.message : "Could not connect wallet"); return null; }
    finally { setConnecting(false); }
  }, [adapter]);

  const disconnect = useCallback(async () => {
    try { await adapter.disconnect?.(); } finally { client.clearWalletProof(); setAddress(null); }
  }, [adapter, client]);

  const signTransaction = useCallback(async (xdr: string, networkPassphrase: string) => {
    if (!address) throw new Error("Connect a wallet first");
    passphrase.current = networkPassphrase;
    try { return await adapter.signTransaction(xdr, { networkPassphrase, address }); }
    catch (e) { throw new WalletRejectedError(e instanceof Error ? e.message : undefined); }
  }, [adapter, address]);

  const ensureWalletProof = useCallback(async () => {
    const a = address ?? (await connect());
    if (!a) throw new Error("Wallet not connected");
    await client.proveWallet(a, { signTransaction: (xdr, o) => adapter.signTransaction(xdr, o) });
    return a;
  }, [address, connect, client, adapter]);

  const value = useMemo<RadianContextValue>(() => ({ client, network, address, connecting, walletError, connect, disconnect, signTransaction, ensureWalletProof }),
    [client, network, address, connecting, walletError, connect, disconnect, signTransaction, ensureWalletProof]);

  const vars: Record<string, string> = {};
  if (theme?.accent) vars["--rdn-primary"] = theme.accent;
  if (theme?.radius !== undefined) vars["--rdn-radius"] = `${theme.radius}px`;

  return (
    <Ctx.Provider value={value}>
      <div className={`rdn-root${className ? " " + className : ""}`} data-mode={theme?.mode ?? "dark"} data-density={theme?.density ?? "comfortable"} style={{ ...vars, ...style } as CSSProperties}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

export function useRadian(): RadianContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRadian must be used inside <RadianProvider>");
  return v;
}
