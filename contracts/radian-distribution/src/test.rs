extern crate std;

/// Contract errors surface through the generated client as host errors; compare by contract error code.
fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(e as u32)
}

use super::*;
use radian_registry::{RadianRegistry, RadianRegistryClient, STATUS_ACTIVE};
use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Env, String};

struct F<'a> {
    env: Env,
    dist: RadianDistributionClient<'a>,
    registry: RadianRegistryClient<'a>,
    investor: Address,
}

fn id16(env: &Env, n: u8) -> BytesN<16> {
    BytesN::from_array(env, &[n; 16])
}
fn h32(env: &Env, n: u8) -> BytesN<32> {
    BytesN::from_array(env, &[n; 32])
}

fn setup<'a>() -> F<'a> {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let owner = Address::generate(&env);
    let reg_id = env.register(RadianRegistry, ());
    let registry = RadianRegistryClient::new(&env, &reg_id);
    registry.initialize(&admin);
    registry.register_issuer(&id16(&env, 1), &owner, &h32(&env, 1));
    registry.register_asset(
        &id16(&env, 2),
        &id16(&env, 1),
        &String::from_str(&env, "RDNDEMO:GABC"),
        &h32(&env, 2),
    );
    let dist_id = env.register(RadianDistribution, ());
    let dist = RadianDistributionClient::new(&env, &dist_id);
    dist.initialize(&admin, &reg_id);
    let investor = Address::generate(&env);
    F {
        env,
        dist,
        registry,
        investor,
    }
}

#[test]
fn records_subscription_for_active_asset_and_updates_totals() {
    let f = setup();
    f.registry
        .set_status(&f.dist.admin(), &id16(&f.env, 2), &STATUS_ACTIVE);
    f.dist.record_subscription(
        &id16(&f.env, 10),
        &id16(&f.env, 2),
        &f.investor,
        &200_000_000,
        &h32(&f.env, 50),
    );
    f.dist.record_subscription(
        &id16(&f.env, 11),
        &id16(&f.env, 2),
        &f.investor,
        &50_000_000,
        &h32(&f.env, 51),
    );
    let rec = f.dist.get_subscription(&id16(&f.env, 10));
    assert_eq!(rec.amount, 200_000_000);
    assert_eq!(rec.investor, f.investor);
    assert_eq!(rec.payment_tx, h32(&f.env, 50));
    let t = f.dist.totals_for_asset(&id16(&f.env, 2));
    assert_eq!((t.count, t.volume), (2, 250_000_000));
}

#[test]
fn refuses_assets_that_are_not_distributable() {
    let f = setup(); // asset is draft
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 10),
            &id16(&f.env, 2),
            &f.investor,
            &1,
            &h32(&f.env, 50)
        ),
        Err(Ok(err(Error::AssetNotDistributable)))
    );
    // unknown asset
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 10),
            &id16(&f.env, 77),
            &f.investor,
            &1,
            &h32(&f.env, 50)
        ),
        Err(Ok(err(Error::AssetNotDistributable)))
    );
}

#[test]
fn a_payment_or_subscription_can_only_be_counted_once() {
    let f = setup();
    f.registry
        .set_status(&f.dist.admin(), &id16(&f.env, 2), &STATUS_ACTIVE);
    f.dist.record_subscription(
        &id16(&f.env, 10),
        &id16(&f.env, 2),
        &f.investor,
        &5,
        &h32(&f.env, 50),
    );
    // same subscription id
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 10),
            &id16(&f.env, 2),
            &f.investor,
            &5,
            &h32(&f.env, 51)
        ),
        Err(Ok(err(Error::DuplicateSubscription)))
    );
    // same payment tx under a different subscription id
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 12),
            &id16(&f.env, 2),
            &f.investor,
            &5,
            &h32(&f.env, 50)
        ),
        Err(Ok(err(Error::DuplicateSubscription)))
    );
    assert_eq!(f.dist.totals_for_asset(&id16(&f.env, 2)).count, 1);
}

#[test]
fn rejects_non_positive_amounts_and_unknown_lookups() {
    let f = setup();
    f.registry
        .set_status(&f.dist.admin(), &id16(&f.env, 2), &STATUS_ACTIVE);
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 10),
            &id16(&f.env, 2),
            &f.investor,
            &0,
            &h32(&f.env, 50)
        ),
        Err(Ok(err(Error::InvalidAmount)))
    );
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 10),
            &id16(&f.env, 2),
            &f.investor,
            &-5,
            &h32(&f.env, 50)
        ),
        Err(Ok(err(Error::InvalidAmount)))
    );
    assert_eq!(
        f.dist.try_get_subscription(&id16(&f.env, 99)),
        Err(Ok(err(Error::SubscriptionNotFound)))
    );
    let t = f.dist.totals_for_asset(&id16(&f.env, 99));
    assert_eq!((t.count, t.volume), (0, 0));
}

#[test]
fn cannot_initialize_twice() {
    let f = setup();
    let other = Address::generate(&f.env);
    assert_eq!(
        f.dist.try_initialize(&other, &other),
        Err(Ok(err(Error::AlreadyInitialized)))
    );
}

#[test]
fn pausing_an_asset_stops_new_records() {
    let f = setup();
    f.registry
        .set_status(&f.dist.admin(), &id16(&f.env, 2), &STATUS_ACTIVE);
    f.dist.record_subscription(
        &id16(&f.env, 10),
        &id16(&f.env, 2),
        &f.investor,
        &5,
        &h32(&f.env, 50),
    );
    f.registry.set_status(
        &f.dist.admin(),
        &id16(&f.env, 2),
        &radian_registry::STATUS_PAUSED,
    );
    assert_eq!(
        f.dist.try_record_subscription(
            &id16(&f.env, 11),
            &id16(&f.env, 2),
            &f.investor,
            &5,
            &h32(&f.env, 51)
        ),
        Err(Ok(err(Error::AssetNotDistributable)))
    );
}
