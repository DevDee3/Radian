import { Keypair, Transaction } from "@stellar/stellar-sdk";
import { setGatewayForTests } from "@/server/stellar/gateway";
import { FakeGateway } from "./fakeGateway";

export const PASS = "Test SDF Network ; September 2015";

export type Handler = (req: Request, ctx?: { params?: Promise<Record<string, string>> }) => Promise<Response>;

export async function call(handler: Handler, opts: { method?: string; path?: string; body?: unknown; headers?: Record<string, string>; cookie?: string; params?: Record<string, string>; query?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json", ...(opts.headers ?? {}) };
  if (opts.cookie) headers.cookie = opts.cookie;
  const req = new Request(`http://localhost${opts.path ?? "/api/x"}${opts.query ?? ""}`, {
    method: opts.method ?? "GET", headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const res = await handler(req, { params: Promise.resolve(opts.params ?? {}) });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, headers: res.headers };
}

export function useFakeGateway() {
  const gw = new FakeGateway();
  setGatewayForTests(gw);
  return gw;
}

export function signXdr(xdr: string, kp: Keypair): string {
  const tx = new Transaction(xdr, PASS);
  tx.sign(kp);
  return tx.toXDR();
}
