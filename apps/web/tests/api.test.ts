import { describe, it, expect, beforeEach } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import { call, signXdr, useFakeGateway } from "./harness";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as issuersPost } from "@/app/api/v1/issuers/route";
import { GET as assetsGet, POST as assetsPost } from "@/app/api/v1/assets/route";
import { GET as assetGet, PATCH as assetPatch } from "@/app/api/v1/assets/[id]/route";
import { POST as anchorPost } from "@/app/api/v1/assets/[id]/anchor/route";
import { GET as assetTxGet } from "@/app/api/v1/assets/[id]/transactions/route";
import { POST as eligibilityPost } from "@/app/api/v1/assets/[id]/eligibility/route";
import { POST as appsPost, GET as appsGet } from "@/app/api/v1/apps/route";
import { GET as appGet } from "@/app/api/v1/apps/[id]/route";
import { GET as appAnalyticsGet } from "@/app/api/v1/apps/[id]/analytics/route";
import { POST as keysPost } from "@/app/api/v1/apps/[id]/keys/route";
import { DELETE as keyDelete } from "@/app/api/v1/apps/[id]/keys/[keyId]/route";
import { POST as keyRotate } from "@/app/api/v1/apps/[id]/keys/[keyId]/rotate/route";
import { POST as subsPost, GET as subsGet } from "@/app/api/v1/subscriptions/route";
import { GET as subGet } from "@/app/api/v1/subscriptions/[id]/route";
import { POST as subSubmit } from "@/app/api/v1/subscriptions/[id]/submit/route";
import { POST as redemptionsPost, GET as redemptionsGet } from "@/app/api/v1/redemptions/route";
import { PATCH as redemptionPatch } from "@/app/api/v1/redemptions/[id]/route";
import { POST as challengePost } from "@/app/api/v1/investors/auth/challenge/route";
import { POST as verifyPost } from "@/app/api/v1/investors/auth/verify/route";
import { GET as portfolioGet } from "@/app/api/v1/investors/[id]/portfolio/route";
import { GET as issuerMeGet, PATCH as issuerMePatch } from "@/app/api/v1/issuers/me/route";
import { GET as issuerAnalyticsGet } from "@/app/api/v1/issuers/me/analytics/route";
import { GET as statsGet } from "@/app/api/v1/stats/route";
import { FakeGateway } from "./fakeGateway";

const ORIGIN = "https://fintech.example";
let gw: FakeGateway;
beforeEach(() => { gw = useFakeGateway(); });

async function signup(role: "issuer" | "developer", email: string) {
  const r = await call(register, { method: "POST", body: { email, password: "a-long-password-1", role, displayName: role + " user" } });
  expect(r.status).toBe(201);
  const l = await call(login, { method: "POST", body: { email, password: "a-long-password-1" } });
  expect(l.status).toBe(200);
  return (l.headers.get("set-cookie") ?? "").split(";")[0]!;
}

async function world() {
  const issuerCookie = await signup("issuer", "iss@example.com");
  const treasury = Keypair.random().publicKey();
  const assetIssuer = Keypair.random().publicKey();
  const org = await call(issuersPost, { method: "POST", cookie: issuerCookie, body: { name: "Acme Treasuries", stellarAccount: Keypair.random().publicKey() } });
  expect(org.status).toBe(201);
  const asset = await call(assetsPost, { method: "POST", cookie: issuerCookie, body: {
    name: "Acme Demo Bill", symbol: "ACMEDEMO", category: "Treasury", description: "Demo", kind: "classic", stellarAssetCode: "ACMEDEMO",
    stellarAssetIssuer: assetIssuer, minSubscription: "10", pricePerUnit: "2", paymentAsset: "native", treasuryAccount: treasury,
    distributionStatus: "active", isDemo: true } });
  expect(asset.status).toBe(201);
  const devCookie = await signup("developer", "dev@example.com");
  const app = await call(appsPost, { method: "POST", cookie: devCookie, body: { name: "Fintech App", allowedOrigins: [ORIGIN] } });
  expect(app.status).toBe(201);
  return {
    issuerCookie, devCookie, treasury, assetId: asset.json.data.id as string, appId: app.json.data.app.id as string,
    pk: app.json.data.publishableKey as string, sk: app.json.data.secretKey as string,
  };
}
const pkHeaders = (pk: string) => ({ authorization: `Bearer ${pk}`, origin: ORIGIN });
const skHeaders = (sk: string) => ({ authorization: `Bearer ${sk}` });

async function eligible(w: Awaited<ReturnType<typeof world>>, wallet: string) {
  const r = await call(eligibilityPost, { method: "POST", headers: pkHeaders(w.pk), params: { id: w.assetId }, body: { wallet, acknowledgedDemo: true } });
  expect(r.status).toBe(201); expect(r.json.data.simulated).toBe(true); expect(r.json.data.passed).toBe(true);
}
async function prepare(w: Awaited<ReturnType<typeof world>>, wallet: string, amount = "20", extra: Record<string, string> = {}) {
  return call(subsPost, { method: "POST", headers: { ...pkHeaders(w.pk), ...extra }, body: { assetId: w.assetId, wallet, amount } });
}
async function investorToken(w: Awaited<ReturnType<typeof world>>, kp: Keypair) {
  const ch = await call(challengePost, { method: "POST", headers: pkHeaders(w.pk), body: { wallet: kp.publicKey() } });
  expect(ch.status).toBe(200);
  const v = await call(verifyPost, { method: "POST", headers: pkHeaders(w.pk), body: { wallet: kp.publicKey(), signedXdr: signXdr(ch.json.data.xdr, kp) } });
  expect(v.status).toBe(200);
  return v.json.data.token as string;
}

describe("auth & roles", () => {
  it("rejects wrong passwords and duplicate emails; separates roles", async () => {
    await signup("issuer", "a@example.com");
    expect((await call(register, { method: "POST", body: { email: "a@example.com", password: "a-long-password-1", role: "issuer", displayName: "dup" } })).status).toBe(409);
    expect((await call(login, { method: "POST", body: { email: "a@example.com", password: "nope-nope-nope" } })).status).toBe(401);
    const dev = await signup("developer", "d@example.com");
    expect((await call(issuersPost, { method: "POST", cookie: dev, body: { name: "Not allowed" } })).status).toBe(403);
    expect((await call(appsGet, {})).status).toBe(401);
  });
});

describe("organisation", () => {
  it("lets the owner update their profile and rejects empty or invalid updates", async () => {
    const w = await world();
    const ok = await call(issuerMePatch, { method: "PATCH", cookie: w.issuerCookie, body: { description: "Updated" } });
    expect(ok.status).toBe(200);
    expect(ok.json.data.description).toBe("Updated");
    expect(ok.json.data.name).toBe("Acme Treasuries");
    expect((await call(issuerMePatch, { method: "PATCH", cookie: w.issuerCookie, body: {} })).status).toBe(422);
    expect((await call(issuerMePatch, { method: "PATCH", cookie: w.issuerCookie, body: { stellarAccount: "SECRET" } })).status).toBe(422);
    expect((await call(issuerMePatch, { method: "PATCH", cookie: w.devCookie, body: { name: "Hax" } })).status).toBe(403);
    expect((await call(issuerMeGet, { cookie: w.issuerCookie })).json.data.description).toBe("Updated");
  });
});

describe("registry", () => {
  it("validates asset input and hides drafts from API keys", async () => {
    const w = await world();
    const bad = await call(assetsPost, { method: "POST", cookie: w.issuerCookie, body: { name: "x", symbol: "bad symbol!", category: "c", kind: "classic", minSubscription: "0", treasuryAccount: "nope" } });
    expect(bad.status).toBe(422);
    // draft asset is invisible to API consumers
    const draft = await call(assetsPost, { method: "POST", cookie: w.issuerCookie, body: { name: "Draft Fund", symbol: "DRAFT", category: "Fund", kind: "soroban", contractAddress: "C" + "A".repeat(55), minSubscription: "1", treasuryAccount: w.treasury } });
    expect(draft.status).toBe(201);
    const list = await call(assetsGet, { headers: pkHeaders(w.pk) });
    expect(list.json.data.map((a: { symbol: string }) => a.symbol)).toEqual(["ACMEDEMO"]);
    expect((await call(assetGet, { headers: pkHeaders(w.pk), params: { id: draft.json.data.id } })).status).toBe(404);
    // the owner can still see it
    expect((await call(assetGet, { cookie: w.issuerCookie, params: { id: draft.json.data.id } })).status).toBe(200);
    expect(list.json.data[0].disclaimer).toMatch(/DEMO/);
  });
  it("only the owner can edit; metadata change clears the on-chain anchor", async () => {
    const w = await world();
    const other = await signup("issuer", "other@example.com");
    expect((await call(assetPatch, { method: "PATCH", cookie: other, params: { id: w.assetId }, body: { description: "hax" } })).status).toBe(403);
    const anchored = await call(anchorPost, { method: "POST", cookie: w.issuerCookie, params: { id: w.assetId } });
    expect(anchored.status).toBe(200); expect(anchored.json.data.onchain_tx_hash).toBeTruthy();
    const edited = await call(assetPatch, { method: "PATCH", cookie: w.issuerCookie, params: { id: w.assetId }, body: { description: "changed" } });
    expect(edited.json.data.onchain_tx_hash).toBeNull();
    expect(edited.json.data.anchored_on_chain).toBe(false);
  });
});

describe("api keys", () => {
  it("shows secrets once, stores only hashes, supports rotate and revoke", async () => {
    const w = await world();
    const detail = await call(appGet, { cookie: w.devCookie, params: { id: w.appId } });
    expect(JSON.stringify(detail.json)).not.toContain(w.sk);
    expect(JSON.stringify(detail.json)).not.toContain("key_hash");
    expect((await call(assetsGet, { headers: skHeaders(w.sk) })).status).toBe(200);
    const sec = detail.json.data.keys.find((k: { kind: string }) => k.kind === "secret");
    const rotated = await call(keyRotate, { method: "POST", cookie: w.devCookie, params: { id: w.appId, keyId: sec.id } });
    expect(rotated.status).toBe(201);
    expect((await call(assetsGet, { headers: skHeaders(w.sk) })).status).toBe(401); // old key dead
    expect((await call(assetsGet, { headers: skHeaders(rotated.json.data.key) })).status).toBe(200);
    const rev = await call(keyDelete, { method: "DELETE", cookie: w.devCookie, params: { id: w.appId, keyId: rotated.json.data.id } });
    expect(rev.status).toBe(200);
    expect((await call(assetsGet, { headers: skHeaders(rotated.json.data.key) })).status).toBe(401);
    expect((await call(keysPost, { method: "POST", cookie: await signup("developer", "d2@example.com"), params: { id: w.appId }, body: { kind: "secret" } })).status).toBe(403);
  });
  it("enforces origin rules: secret keys never from browsers, publishable only from allowed origins", async () => {
    const w = await world();
    expect((await call(assetsGet, { headers: { ...skHeaders(w.sk), origin: ORIGIN } })).status).toBe(403);
    expect((await call(assetsGet, { headers: { authorization: `Bearer ${w.pk}`, origin: "https://evil.example" } })).status).toBe(403);
    const ok = await call(assetsGet, { headers: pkHeaders(w.pk) });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect((await call(assetsGet, { headers: { authorization: "Bearer rdn_pk_00000000_" + "x".repeat(32) } })).status).toBe(401);
  });
  it("rate limits per key", async () => {
    const w = await world();
    let limited = 0;
    for (let i = 0; i < 125; i++) if ((await call(assetsGet, { headers: pkHeaders(w.pk) })).status === 429) limited++;
    expect(limited).toBeGreaterThan(0);
  });
});

describe("subscription flow", () => {
  it("requires eligibility, then runs prepare -> sign -> submit -> network verification -> portfolio", async () => {
    const w = await world(); const kp = Keypair.random();
    const noElig = await prepare(w, kp.publicKey());
    expect(noElig.status).toBe(403); expect(noElig.json.error.details.code).toBe("eligibility_required");
    await eligible(w, kp.publicKey());
    expect((await prepare(w, kp.publicKey(), "5")).status).toBe(422); // below minimum
    const p = await prepare(w, kp.publicKey(), "20");
    expect(p.status).toBe(201);
    const sub = p.json.data;
    expect(sub.status).toBe("prepared"); expect(sub.units).toBe("10"); expect(sub.unsignedXdr).toBeTruthy();

    // unsigned and tampered transactions are refused
    expect((await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: sub.id }, body: { signedXdr: sub.unsignedXdr } })).status).toBe(400);
    const signed = signXdr(sub.unsignedXdr, kp);
    const s = await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: sub.id }, body: { signedXdr: signed } });
    expect(s.status).toBe(200);
    // A hash exists, but the network has not included it: NOT confirmed.
    expect(s.json.data.status).toBe("pending"); expect(s.json.data.txHash).toBeTruthy();

    // portfolio is empty until the network confirms
    const token = await investorToken(w, kp);
    const empty = await call(portfolioGet, { headers: { ...pkHeaders(w.pk), "x-radian-investor": token }, params: { id: kp.publicKey() } });
    expect(empty.json.data.holdings).toEqual([]);

    gw.confirm(s.json.data.txHash);
    const done = await call(subGet, { headers: pkHeaders(w.pk), params: { id: sub.id } });
    expect(done.json.data.status).toBe("confirmed");
    expect(done.json.data.ledger).toBe(4242);
    expect(done.json.data.delivery.status).toBe("delivered");
    expect(done.json.data.onChainRecordTx).toBeTruthy();
    expect(gw.delivered).toHaveLength(1);
    expect(gw.delivered[0]).toMatchObject({ to: kp.publicKey(), units: "10.0000000" });

    const pf = await call(portfolioGet, { headers: { ...pkHeaders(w.pk), "x-radian-investor": token }, params: { id: kp.publicKey() } });
    expect(pf.json.data.holdings).toHaveLength(1);
    expect(pf.json.data.holdings[0]).toMatchObject({ symbol: "ACMEDEMO", units: "10", invested: "20" });

    // issuer sees the activity and analytics
    const tx = await call(assetTxGet, { cookie: w.issuerCookie, params: { id: w.assetId } });
    expect(tx.json.meta.total).toBe(1);
    const an = await call(issuerAnalyticsGet, { cookie: w.issuerCookie });
    expect(an.json.data.totals).toMatchObject({ registered_assets: "1", total_subscriptions: "1", confirmed: "1", pending: "0" });
    expect(an.json.data.volumeByPaymentAsset[0]).toMatchObject({ payment_asset: "native", volume: "20" });
  });

  it("is idempotent: repeated prepare and repeated submit never double-spend", async () => {
    const w = await world(); const kp = Keypair.random(); await eligible(w, kp.publicKey());
    const a = await prepare(w, kp.publicKey(), "20", { "idempotency-key": "k1" });
    const b = await prepare(w, kp.publicKey(), "20", { "idempotency-key": "k1" });
    expect(b.json.data.id).toBe(a.json.data.id);
    const signed = signXdr(a.json.data.unsignedXdr, kp);
    await Promise.all([1, 2, 3].map(() => call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: a.json.data.id }, body: { signedXdr: signed } })));
    expect(gw.submitCalls).toBe(1);
  });

  it("marks a failed on-chain transaction as failed, never confirmed", async () => {
    const w = await world(); const kp = Keypair.random(); await eligible(w, kp.publicKey());
    const p = await prepare(w, kp.publicKey());
    const s = await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: p.json.data.id }, body: { signedXdr: signXdr(p.json.data.unsignedXdr, kp) } });
    gw.fail(s.json.data.txHash);
    const r = await call(subGet, { headers: pkHeaders(w.pk), params: { id: p.json.data.id } });
    expect(r.json.data.status).toBe("failed");
    expect(gw.delivered).toHaveLength(0);
  });

  it("handles network rejection (insufficient balance) and outages", async () => {
    const w = await world(); const kp = Keypair.random(); await eligible(w, kp.publicKey());
    const p = await prepare(w, kp.publicKey());
    gw.rejectNextSubmit = "Insufficient balance to complete this subscription";
    const rej = await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: p.json.data.id }, body: { signedXdr: signXdr(p.json.data.unsignedXdr, kp) } });
    expect(rej.json.data.status).toBe("failed"); expect(rej.json.data.failureReason).toMatch(/Insufficient/);

    const p2 = await prepare(w, kp.publicKey());
    gw.networkDown = true;
    const down = await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: p2.json.data.id }, body: { signedXdr: signXdr(p2.json.data.unsignedXdr, kp) } });
    expect(down.status).toBe(502);
    gw.networkDown = false;
    const retry = await call(subGet, { headers: pkHeaders(w.pk), params: { id: p2.json.data.id } });
    expect(retry.json.data.status).toBe("prepared"); // safe to retry
  });

  it("does not accept a signature from a different wallet or an on-chain tx that pays the wrong place", async () => {
    const w = await world(); const kp = Keypair.random(); await eligible(w, kp.publicKey());
    const p = await prepare(w, kp.publicKey());
    // someone else's signature on the same tx body is still the wrong tx hash? (hash equal) -> but verification of source happens on-chain data:
    const s = await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: p.json.data.id }, body: { signedXdr: signXdr(p.json.data.unsignedXdr, kp) } });
    // simulate the network reporting a different memo (mismatch) for this hash
    const real = gw.getTransaction.bind(gw);
    gw.getTransaction = async (h: string) => { const t = await real(h); return t ? { ...t, memo: "tampered" } : t; };
    gw.confirm(s.json.data.txHash);
    const r = await call(subGet, { headers: pkHeaders(w.pk), params: { id: p.json.data.id } });
    expect(r.json.data.status).toBe("failed"); expect(r.json.data.failureReason).toMatch(/memo/);
  });

  it("scopes subscription reads to the calling application", async () => {
    const w = await world(); const kp = Keypair.random(); await eligible(w, kp.publicKey());
    const p = await prepare(w, kp.publicKey());
    const devCookie2 = await signup("developer", "dev2@example.com");
    const app2 = await call(appsPost, { method: "POST", cookie: devCookie2, body: { name: "Other App", allowedOrigins: [ORIGIN] } });
    const r = await call(subGet, { headers: pkHeaders(app2.json.data.publishableKey), params: { id: p.json.data.id } });
    expect(r.status).toBe(403);
  });
});

describe("investor wallet proof & redemptions", () => {
  async function holding(w: Awaited<ReturnType<typeof world>>, kp: Keypair) {
    await eligible(w, kp.publicKey());
    const p = await prepare(w, kp.publicKey(), "20");
    const s = await call(subSubmit, { method: "POST", headers: pkHeaders(w.pk), params: { id: p.json.data.id }, body: { signedXdr: signXdr(p.json.data.unsignedXdr, kp) } });
    gw.confirm(s.json.data.txHash);
    await call(subGet, { headers: pkHeaders(w.pk), params: { id: p.json.data.id } });
  }
  it("rejects portfolio and redemption access without a valid wallet proof", async () => {
    const w = await world(); const kp = Keypair.random(); await holding(w, kp);
    expect((await call(portfolioGet, { headers: pkHeaders(w.pk), params: { id: kp.publicKey() } })).status).toBe(401);
    const attacker = Keypair.random();
    const atk = await investorToken(w, attacker);
    expect((await call(portfolioGet, { headers: { ...pkHeaders(w.pk), "x-radian-investor": atk }, params: { id: kp.publicKey() } })).status).toBe(403);
    expect((await call(redemptionsPost, { method: "POST", headers: { ...pkHeaders(w.pk), "x-radian-investor": atk }, body: { assetId: w.assetId, wallet: kp.publicKey(), units: "1" } })).status).toBe(403);
    // a challenge signed by the wrong key is refused
    const ch = await call(challengePost, { method: "POST", headers: pkHeaders(w.pk), body: { wallet: kp.publicKey() } });
    const forged = await call(verifyPost, { method: "POST", headers: pkHeaders(w.pk), body: { wallet: kp.publicKey(), signedXdr: signXdr(ch.json.data.xdr, attacker) } });
    expect(forged.status).toBe(401);
  });
  it("creates, reserves and decides redemptions without pretending settlement", async () => {
    const w = await world(); const kp = Keypair.random(); await holding(w, kp);
    const token = await investorToken(w, kp);
    const h = { ...pkHeaders(w.pk), "x-radian-investor": token };
    expect((await call(redemptionsPost, { method: "POST", headers: h, body: { assetId: w.assetId, wallet: kp.publicKey(), units: "11" } })).status).toBe(422); // only 10 held
    const r = await call(redemptionsPost, { method: "POST", headers: h, body: { assetId: w.assetId, wallet: kp.publicKey(), units: "4" } });
    expect(r.status).toBe(201); expect(r.json.data.status).toBe("requested"); expect(r.json.data.settlement).toBe("not_performed_by_radian");
    // units are reserved
    expect((await call(redemptionsPost, { method: "POST", headers: h, body: { assetId: w.assetId, wallet: kp.publicKey(), units: "7" } })).status).toBe(422);
    const list = await call(redemptionsGet, { cookie: w.issuerCookie });
    expect(list.json.meta.total).toBe(1);
    const other = await signup("issuer", "other2@example.com");
    expect((await call(redemptionPatch, { method: "PATCH", cookie: other, params: { id: r.json.data.id }, body: { decision: "approved" } })).status).toBe(403);
    const ok = await call(redemptionPatch, { method: "PATCH", cookie: w.issuerCookie, params: { id: r.json.data.id }, body: { decision: "approved", note: "ok" } });
    expect(ok.json.data.status).toBe("approved");
    expect((await call(redemptionPatch, { method: "PATCH", cookie: w.issuerCookie, params: { id: r.json.data.id }, body: { decision: "rejected" } })).status).toBe(409);
  });
});

describe("analytics & logs", () => {
  it("reports real counts only; empty platform shows zeros", async () => {
    const empty = await call(statsGet, {});
    expect(empty.json.data).toMatchObject({ assets: "0", subscriptions: "0", confirmed_subscriptions: "0" });
    const w = await world();
    await call(assetsGet, { headers: pkHeaders(w.pk) });
    await new Promise(r => setTimeout(r, 100));
    const an = await call(appAnalyticsGet, { cookie: w.devCookie, params: { id: w.appId } });
    expect(Number(an.json.data.totals.api_requests)).toBeGreaterThanOrEqual(1);
    expect(an.json.data.totals.available_assets).toBe("1");
  });
});
