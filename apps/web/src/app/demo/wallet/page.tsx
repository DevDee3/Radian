"use client";
import { useRadian } from "@radian/stellar-sdk";
import { PageTitle } from "@/components/demo/shell";

export default function WalletPage() {
  const { address, connect, disconnect, connecting, walletError, network } = useRadian();
  return (
    <>
      <PageTitle title="Wallet" sub="Connect a Stellar Testnet wallet to subscribe and see your holdings." />
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Network</p>
        <p className="mt-1 text-sm font-medium capitalize">{network}</p>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Connected account</p>
        {address ? (
          <>
            <p className="mt-1 break-all font-mono text-sm">{address}</p>
            <button onClick={() => void disconnect()} className="mt-4 cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Disconnect</button>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-600">No wallet connected.</p>
            <button onClick={() => void connect()} disabled={connecting} className="mt-4 cursor-pointer rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
              {connecting ? "Opening wallet picker…" : "Connect wallet"}
            </button>
          </>
        )}
        {walletError ? <p role="alert" className="mt-3 text-sm text-red-700">{walletError}</p> : null}
      </section>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
        <h2 className="font-semibold text-slate-900">Supported wallets</h2>
        <p className="mt-2">
          The picker is provided by Stellar Wallets Kit. Its default set includes browser-extension wallets (such as Freighter, now branded Varial, and xBull), Lobstr, and WalletConnect, which lets you pair a wallet app on your phone by scanning a QR code or opening a deep link. Exactly which options appear depends on your device and the installed wallets.
        </p>
        <h2 className="mt-5 font-semibold text-slate-900">Get Testnet funds</h2>
        <p className="mt-2">
          Your account needs to exist on Testnet before you can subscribe. Fund it with the Stellar Friendbot at{" "}
          <a className="text-teal-700 underline" href="https://friendbot.stellar.org" target="_blank" rel="noreferrer">friendbot.stellar.org</a>{" "}
          or through <a className="text-teal-700 underline" href="https://lab.stellar.org" target="_blank" rel="noreferrer">Stellar Lab</a>. Make sure your wallet is switched to Testnet.
        </p>
        <p className="mt-3 text-xs text-slate-500">Testnet only. Radian never holds your keys: your wallet signs every transaction.</p>
      </section>
    </>
  );
}
