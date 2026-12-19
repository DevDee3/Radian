import { one, query } from "../db";
import { norm } from "@/lib/decimal";

/** Everything here is computed from stored records; nothing is estimated or invented. */
export async function issuerAnalytics(userId: string) {
  const totals = await one<Record<string, string>>(`
    select
      (select count(*) from assets a join issuers i on i.id=a.issuer_id where i.owner_user_id=$1)::text as registered_assets,
      (select count(distinct s.application_id) from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1)::text as active_applications,
      (select count(*) from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1)::text as total_subscriptions,
      (select count(*) from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1 and s.status='confirmed')::text as confirmed,
      (select count(*) from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1 and s.status in ('prepared','submitted','pending'))::text as pending,
      (select count(*) from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1 and s.status in ('failed','expired'))::text as failed,
      (select count(*) from redemptions r join assets a on a.id=r.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1)::text as redemption_requests,
      (select count(*) from redemptions r join assets a on a.id=r.asset_id join issuers i on i.id=a.issuer_id where i.owner_user_id=$1 and r.status='requested')::text as redemptions_open`, [userId]);
  const volume = await query<{ payment_asset: string; volume: string }>(`
    select a.payment_asset, coalesce(sum(s.amount),0)::text as volume from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id
    where i.owner_user_id=$1 and s.status='confirmed' group by a.payment_asset`, [userId]);
  const daily = await query<{ day: string; confirmed: string; total: string }>(`
    select to_char(date_trunc('day', s.created_at), 'YYYY-MM-DD') as day, count(*) filter (where s.status='confirmed')::text as confirmed, count(*)::text as total
    from subscriptions s join assets a on a.id=s.asset_id join issuers i on i.id=a.issuer_id
    where i.owner_user_id=$1 and s.created_at > now() - interval '30 days' group by 1 order by 1`, [userId]);
  return { totals, volumeByPaymentAsset: volume.rows.map(v => ({ ...v, volume: norm(v.volume) })), daily: daily.rows };
}

export async function appAnalytics(appId: string) {
  const totals = await one<Record<string, string>>(`
    select
      (select count(*) from api_logs where application_id=$1)::text as api_requests,
      (select count(*) from api_logs where application_id=$1 and created_at > now() - interval '24 hours')::text as api_requests_24h,
      (select count(*) from api_logs where application_id=$1 and status >= 400)::text as api_errors,
      (select count(*) from assets where distribution_status='active')::text as available_assets,
      (select count(*) from subscriptions where application_id=$1)::text as subscriptions,
      (select count(*) from subscriptions where application_id=$1 and status='confirmed')::text as confirmed,
      (select count(*) from subscriptions where application_id=$1 and status in ('prepared','submitted','pending'))::text as pending,
      (select count(*) from subscriptions where application_id=$1 and status in ('failed','expired'))::text as failed,
      (select count(*) from redemptions where application_id=$1)::text as redemptions`, [appId]);
  const daily = await query<{ day: string; requests: string }>(`
    select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day, count(*)::text as requests
    from api_logs where application_id=$1 and created_at > now() - interval '14 days' group by 1 order by 1`, [appId]);
  return { totals, daily: daily.rows };
}

export async function platformStats() {
  return (await one<Record<string, string>>(`
    select
      (select count(*) from issuers)::text as issuers,
      (select count(*) from assets)::text as assets,
      (select count(*) from assets where distribution_status='active')::text as active_assets,
      (select count(*) from applications)::text as applications,
      (select count(*) from subscriptions)::text as subscriptions,
      (select count(*) from subscriptions where status='confirmed')::text as confirmed_subscriptions,
      (select count(*) from subscriptions where status in ('prepared','submitted','pending'))::text as pending_subscriptions,
      (select count(*) from redemptions)::text as redemption_requests`))!;
}

export async function recentLogs(appId: string, limit: number, offset: number) {
  const rows = await query("select id, method, path, status, duration_ms, created_at from api_logs where application_id=$1 order by id desc limit $2 offset $3", [appId, limit, offset]);
  const total = await one<{ n: string }>("select count(*)::text n from api_logs where application_id=$1", [appId]);
  return { rows: rows.rows, total: Number(total?.n ?? 0) };
}
