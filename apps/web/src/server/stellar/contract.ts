// Soroban invocation helper: simulate -> prepare -> sign -> send -> poll. Uses only documented stellar-sdk APIs.
import { Address, BASE_FEE, Contract, Keypair, nativeToScVal, rpc, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import { env } from "../env";
import { GatewayError } from "./gateway";

export const uuidBytes = (uuid: string) => Buffer.from(uuid.replace(/-/g, ""), "hex"); // 16 bytes
export const hexBytes = (hex: string) => Buffer.from(hex, "hex");

export const scBytes = (b: Buffer) => nativeToScVal(b, { type: "bytes" });
export const scAddress = (a: string) => new Address(a).toScVal();
export const scI128 = (v: bigint) => nativeToScVal(v, { type: "i128" });
export const scString = (s: string) => nativeToScVal(s, { type: "string" });
export const scBool = (b: boolean) => nativeToScVal(b, { type: "bool" });
export const scU32 = (n: number) => nativeToScVal(n, { type: "u32" });

export async function invokeContract(contractId: string, method: string, args: xdr.ScVal[]): Promise<string> {
  const e = env();
  if (!e.RADIAN_CONTRACT_ADMIN_SECRET) throw new GatewayError("config", "RADIAN_CONTRACT_ADMIN_SECRET is not configured");
  const server = new rpc.Server(e.STELLAR_RPC_URL, { allowHttp: /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(e.STELLAR_RPC_URL) });
  const kp = Keypair.fromSecret(e.RADIAN_CONTRACT_ADMIN_SECRET);
  try {
    const account = await server.getAccount(kp.publicKey());
    const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: e.STELLAR_NETWORK_PASSPHRASE })
      .addOperation(new Contract(contractId).call(method, ...args))
      .setTimeout(60)
      .build();
    const prepared = await server.prepareTransaction(tx); // simulates, adds footprint + resource fee, or throws
    prepared.sign(kp);
    const sent = await server.sendTransaction(prepared);
    if (sent.status === "ERROR") throw new GatewayError("rejected", `Contract call ${method} rejected by the network`);
    const done = await server.pollTransaction(sent.hash, { attempts: 20 });
    if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new GatewayError("rejected", `Contract call ${method} did not succeed (${done.status})`);
    return sent.hash;
  } catch (err) {
    if (err instanceof GatewayError) throw err;
    throw new GatewayError("network", err instanceof Error ? err.message : "Soroban RPC error");
  }
}
