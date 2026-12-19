// Wallet-proof auth for investors (SEP-10 style, no server key needed).
// 1) GET challenge: a never-submittable tx (sequence 0) with a manage_data op bound to the wallet + expiry.
// 2) The wallet signs it. 3) We verify the signature and issue a short-lived HMAC token.
import { Account, Keypair, Operation, TransactionBuilder, Transaction } from "@stellar/stellar-sdk";
import { env } from "../env";
import { hmacHex, safeEqualHex } from "../crypto";
import { ApiError, unauthorized } from "../errors";

const CHALLENGE_SECONDS = 300;
const TOKEN_SECONDS = 3600;
const DATA_KEY = "radian auth";

const nonce = (wallet: string, expires: number) => hmacHex(env().SESSION_SECRET, `challenge|${wallet}|${expires}`).slice(0, 32);

export function buildChallenge(wallet: string, nowSec = Math.floor(Date.now() / 1000)) {
  const expires = nowSec + CHALLENGE_SECONDS;
  const tx = new TransactionBuilder(new Account(wallet, "-1"), {
    fee: "100",
    networkPassphrase: env().STELLAR_NETWORK_PASSPHRASE,
    timebounds: { minTime: nowSec - 1, maxTime: expires },
  })
    .addOperation(Operation.manageData({ name: DATA_KEY, value: nonce(wallet, expires) }))
    .build();
  return { xdr: tx.toXDR(), expiresAt: expires, networkPassphrase: env().STELLAR_NETWORK_PASSPHRASE };
}

export function verifyChallenge(signedXdr: string, wallet: string, nowSec = Math.floor(Date.now() / 1000)): string {
  let tx: Transaction;
  try { tx = new Transaction(signedXdr, env().STELLAR_NETWORK_PASSPHRASE); } catch { throw new ApiError("bad_request", "Invalid challenge transaction"); }
  if (tx.source !== wallet) throw unauthorized("Challenge was not issued for this wallet");
  if (tx.sequence !== "0") throw unauthorized("Challenge sequence mismatch");
  const maxTime = Number(tx.timeBounds?.maxTime ?? 0);
  if (!maxTime || nowSec > maxTime) throw unauthorized("Challenge expired");
  const op = tx.operations[0];
  if (tx.operations.length !== 1 || !op || op.type !== "manageData" || op.name !== DATA_KEY) throw unauthorized("Malformed challenge");
  const value = op.value ? Buffer.from(op.value).toString("utf8") : "";
  if (value !== nonce(wallet, maxTime)) throw unauthorized("Challenge nonce mismatch");
  const kp = Keypair.fromPublicKey(wallet);
  const hash = tx.hash();
  const signed = tx.signatures.some(s => { try { return kp.verify(hash, s.signature); } catch { return false; } });
  if (!signed) throw unauthorized("Challenge is not signed by this wallet");
  return issueToken(wallet, nowSec + TOKEN_SECONDS);
}

export function issueToken(wallet: string, exp: number): string {
  return `rdn_inv.${wallet}.${exp}.${hmacHex(env().SESSION_SECRET, `inv|${wallet}|${exp}`)}`;
}

export function verifyToken(token: string | null, nowSec = Math.floor(Date.now() / 1000)): string | null {
  if (!token) return null;
  const [tag, wallet, expStr, sig] = token.split(".");
  if (tag !== "rdn_inv" || !wallet || !expStr || !sig) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || nowSec > exp) return null;
  return safeEqualHex(sig, hmacHex(env().SESSION_SECRET, `inv|${wallet}|${exp}`)) ? wallet : null;
}
