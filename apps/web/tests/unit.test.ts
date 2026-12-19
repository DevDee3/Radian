import { describe, it, expect } from "vitest";
import { toStroops, fromStroops, unitsFor, cmp, add, sub, isDecimal } from "@/lib/decimal";
import { verifySubscriptionPayment } from "@/server/stellar/verify";
import { rateLimit } from "@/server/ratelimit";
import { parseKeyPrefix } from "@/server/auth/apikeys";
import { hashPassword, verifyPassword } from "@/server/crypto";

const G1 = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const G2 = "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H";

describe("decimal", () => {
  it("round-trips 7dp values exactly", () => {
    expect(fromStroops(toStroops("12.3456789"))).toBe("12.3456789");
    expect(fromStroops(toStroops("5"))).toBe("5");
    expect(fromStroops(toStroops("0.1"))).toBe("0.1");
  });
  it("rejects bad input", () => {
    for (const bad of ["", "-1", "1.12345678", "abc", "1e5", " 1"]) expect(isDecimal(bad)).toBe(false);
    expect(() => toStroops("1.123456789")).toThrow();
  });
  it("computes units rounding down, without float error", () => {
    expect(unitsFor("10", "2")).toBe("5");
    expect(unitsFor("0.3", "0.1")).toBe("3"); // floats would give 2.9999999999999996
    expect(unitsFor("1", "3")).toBe("0.3333333");
  });
  it("compares and adds", () => {
    expect(cmp("1.5", "1.50")).toBe(0);
    expect(cmp("2", "1.9999999")).toBe(1);
    expect(add("0.1", "0.2")).toBe("0.3");
    expect(sub("1", "0.25")).toBe("0.75");
  });
});

describe("verifySubscriptionPayment", () => {
  const exp = { investor: G1, treasury: G2, paymentAsset: "native", amount: "10", memo: "rdn:abc" };
  const good = { hash: "h", successful: true, ledger: 1, sourceAccount: G1, memo: "rdn:abc", operations: [{ type: "payment", to: G2, amount: "10.0000000", assetType: "native" }] };
  it("accepts a matching, successful payment", () => expect(verifySubscriptionPayment(good, exp).ok).toBe(true));
  it("accepts overpayment but not underpayment", () => {
    expect(verifySubscriptionPayment({ ...good, operations: [{ ...good.operations[0]!, amount: "11" }] }, exp).ok).toBe(true);
    expect(verifySubscriptionPayment({ ...good, operations: [{ ...good.operations[0]!, amount: "9.9999999" }] }, exp).ok).toBe(false);
  });
  it("rejects a failed transaction even if everything else matches", () => expect(verifySubscriptionPayment({ ...good, successful: false }, exp).ok).toBe(false));
  it("rejects wrong source, memo, destination and asset", () => {
    expect(verifySubscriptionPayment({ ...good, sourceAccount: G2 }, exp).ok).toBe(false);
    expect(verifySubscriptionPayment({ ...good, memo: "other" }, exp).ok).toBe(false);
    expect(verifySubscriptionPayment({ ...good, operations: [{ ...good.operations[0]!, to: G1 }] }, exp).ok).toBe(false);
    expect(verifySubscriptionPayment({ ...good, operations: [{ ...good.operations[0]!, assetType: "credit_alphanum4", assetCode: "USDC", assetIssuer: G2 }] }, exp).ok).toBe(false);
  });
  it("matches issued payment assets by code AND issuer", () => {
    const e2 = { ...exp, paymentAsset: `USDC:${G2}` };
    const t = { ...good, operations: [{ type: "payment", to: G2, amount: "10", assetType: "credit_alphanum4", assetCode: "USDC", assetIssuer: G2 }] };
    expect(verifySubscriptionPayment(t, e2).ok).toBe(true);
    expect(verifySubscriptionPayment({ ...t, operations: [{ ...t.operations[0]!, assetIssuer: G1 }] }, e2).ok).toBe(false);
  });
});

describe("rateLimit", () => {
  it("allows the limit then blocks, then refills", () => {
    const k = "t:" + Math.random();
    for (let i = 0; i < 3; i++) expect(rateLimit(k, 3, 1000).ok).toBe(true);
    const blocked = rateLimit(k, 3, 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(rateLimit(k, 3, 1000 + 21_000).ok).toBe(true);
  });
});

describe("crypto + keys", () => {
  it("hashes and verifies passwords", async () => {
    const h = await hashPassword("correct horse battery");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
  it("parses key prefixes strictly", () => {
    expect(parseKeyPrefix("rdn_pk_ab12cd34_" + "x".repeat(32))).toEqual({ prefix: "rdn_pk_ab12cd34", kind: "publishable" });
    expect(parseKeyPrefix("rdn_sk_ab12cd34_" + "x".repeat(32))?.kind).toBe("secret");
    expect(parseKeyPrefix("nope")).toBeNull();
    expect(parseKeyPrefix("rdn_pk_zz_short")).toBeNull();
  });
});
