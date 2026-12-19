import { z } from "zod";
import { one, query } from "../db";
import { conflict, notFound } from "../errors";

export const stellarAccount = z.string().regex(/^G[A-Z2-7]{55}$/, "Must be a Stellar public key (G...)");

export const issuerInput = z.object({
  name: z.string().trim().min(2).max(120),
  website: z.url().optional(),
  description: z.string().trim().max(1000).optional(),
  stellarAccount: stellarAccount.optional(),
});

export interface IssuerRow { id: string; owner_user_id: string; name: string; website: string | null; description: string | null; stellar_account: string | null; status: string; onchain_tx_hash: string | null; created_at: string }

export async function createIssuer(userId: string, input: z.infer<typeof issuerInput>) {
  if (await one("select 1 from issuers where owner_user_id = $1", [userId])) throw conflict("This account already has an organisation");
  return (await one<IssuerRow>(
    `insert into issuers(owner_user_id, name, website, description, stellar_account) values ($1,$2,$3,$4,$5) returning *`,
    [userId, input.name, input.website ?? null, input.description ?? null, input.stellarAccount ?? null],
  ))!;
}

export const issuerPatch = issuerInput.partial().refine(o => Object.keys(o).length > 0, "Nothing to update");
export async function updateIssuer(userId: string, p: z.infer<typeof issuerPatch>) {
  const cur = await one<IssuerRow>("select * from issuers where owner_user_id = $1", [userId]);
  if (!cur) throw notFound("Organisation");
  return (await one<IssuerRow>(
    "update issuers set name=$2, website=$3, description=$4, stellar_account=$5 where id=$1 returning *",
    [cur.id, p.name ?? cur.name, p.website ?? cur.website, p.description ?? cur.description, p.stellarAccount ?? cur.stellar_account],
  ))!;
}

export const issuerByOwner = (userId: string) => one<IssuerRow>("select * from issuers where owner_user_id = $1", [userId]);

export async function getIssuer(id: string) {
  const r = await one<IssuerRow>("select * from issuers where id = $1", [id]);
  if (!r) throw notFound("Issuer");
  return r;
}

const PUBLIC = "id, name, website, description, stellar_account, status, onchain_tx_hash, created_at";
export async function listIssuers(limit: number, offset: number, ownerId?: string) {
  const where = ownerId ? "where owner_user_id = $3" : "";
  const params: unknown[] = ownerId ? [limit, offset, ownerId] : [limit, offset];
  const rows = await query(`select ${PUBLIC} from issuers ${where} order by created_at desc limit $1 offset $2`, params);
  const total = await one<{ n: string }>(`select count(*)::text n from issuers ${ownerId ? "where owner_user_id = $1" : ""}`, ownerId ? [ownerId] : []);
  return { rows: rows.rows, total: Number(total?.n ?? 0) };
}
export const publicIssuer = async (id: string) => {
  const r = await one(`select ${PUBLIC} from issuers where id = $1`, [id]);
  if (!r) throw notFound("Issuer");
  return r;
};
