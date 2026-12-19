extern crate std;

/// Contract errors surface through the generated client as host errors; compare by contract error code.
fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(e as u32)
}

use super::*;
use soroban_sdk::testutils::{Address as _, Events as _, MockAuth, MockAuthInvoke};
use soroban_sdk::{Env, IntoVal, String};

struct Fixture<'a> {
    env: Env,
    client: RadianRegistryClient<'a>,
    admin: Address,
    owner: Address,
}

fn id16(env: &Env, n: u8) -> BytesN<16> {
    BytesN::from_array(env, &[n; 16])
}
fn hash32(env: &Env, n: u8) -> BytesN<32> {
    BytesN::from_array(env, &[n; 32])
}

fn setup<'a>() -> Fixture<'a> {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let owner = Address::generate(&env);
    let id = env.register(RadianRegistry, ());
    let client = RadianRegistryClient::new(&env, &id);
    client.initialize(&admin);
    Fixture {
        env,
        client,
        admin,
        owner,
    }
}

fn with_asset(f: &Fixture) {
    f.client
        .register_issuer(&id16(&f.env, 1), &f.owner, &hash32(&f.env, 9));
    f.client.register_asset(
        &id16(&f.env, 2),
        &id16(&f.env, 1),
        &String::from_str(&f.env, "RDNDEMO:GABC"),
        &hash32(&f.env, 7),
    );
}

#[test]
fn initializes_once() {
    let f = setup();
    assert_eq!(f.client.admin(), f.admin);
    assert_eq!(
        f.client.try_initialize(&f.owner),
        Err(Ok(err(Error::AlreadyInitialized)))
    );
}

#[test]
fn uninitialized_contract_rejects_calls() {
    let env = Env::default();
    env.mock_all_auths();
    let id = env.register(RadianRegistry, ());
    let c = RadianRegistryClient::new(&env, &id);
    assert_eq!(c.try_admin(), Err(Ok(err(Error::NotInitialized))));
}

#[test]
fn registers_issuer_and_asset_with_draft_status() {
    let f = setup();
    with_asset(&f);
    assert_eq!(f.client.issuer_count(), 1);
    assert_eq!(f.client.asset_count(), 1);
    let a = f.client.get_asset(&id16(&f.env, 2));
    assert_eq!(a.status, STATUS_DRAFT);
    assert_eq!(a.metadata_hash, hash32(&f.env, 7));
    assert_eq!(f.client.get_issuer(&id16(&f.env, 1)).owner, f.owner);
    assert!(!f.client.is_distributable(&id16(&f.env, 2)));
}

#[test]
fn registration_is_an_idempotent_upsert_that_keeps_status() {
    let f = setup();
    with_asset(&f);
    f.client
        .set_status(&f.admin, &id16(&f.env, 2), &STATUS_ACTIVE);
    f.client.register_asset(
        &id16(&f.env, 2),
        &id16(&f.env, 1),
        &String::from_str(&f.env, "RDNDEMO:GABC"),
        &hash32(&f.env, 8),
    );
    assert_eq!(f.client.asset_count(), 1);
    let a = f.client.get_asset(&id16(&f.env, 2));
    assert_eq!(a.metadata_hash, hash32(&f.env, 8));
    assert_eq!(a.status, STATUS_ACTIVE);
}

#[test]
fn rejects_asset_for_unknown_issuer_empty_reference_and_issuer_swap() {
    let f = setup();
    let r = String::from_str(&f.env, "X:Y");
    assert_eq!(
        f.client
            .try_register_asset(&id16(&f.env, 2), &id16(&f.env, 1), &r, &hash32(&f.env, 1)),
        Err(Ok(err(Error::IssuerNotFound)))
    );
    f.client
        .register_issuer(&id16(&f.env, 1), &f.owner, &hash32(&f.env, 1));
    f.client
        .register_issuer(&id16(&f.env, 5), &f.owner, &hash32(&f.env, 1));
    assert_eq!(
        f.client.try_register_asset(
            &id16(&f.env, 2),
            &id16(&f.env, 1),
            &String::from_str(&f.env, ""),
            &hash32(&f.env, 1)
        ),
        Err(Ok(err(Error::EmptyReference)))
    );
    f.client
        .register_asset(&id16(&f.env, 2), &id16(&f.env, 1), &r, &hash32(&f.env, 1));
    assert_eq!(
        f.client
            .try_register_asset(&id16(&f.env, 2), &id16(&f.env, 5), &r, &hash32(&f.env, 1)),
        Err(Ok(err(Error::IssuerMismatch)))
    );
}

#[test]
fn owner_and_admin_can_manage_but_strangers_cannot() {
    let f = setup();
    with_asset(&f);
    let stranger = Address::generate(&f.env);
    f.client
        .set_status(&f.owner, &id16(&f.env, 2), &STATUS_ACTIVE);
    assert!(f.client.is_distributable(&id16(&f.env, 2)));
    f.client
        .set_status(&f.admin, &id16(&f.env, 2), &STATUS_PAUSED);
    assert!(!f.client.is_distributable(&id16(&f.env, 2)));
    assert_eq!(
        f.client
            .try_set_status(&stranger, &id16(&f.env, 2), &STATUS_ACTIVE),
        Err(Ok(err(Error::Unauthorized)))
    );
    assert_eq!(
        f.client
            .try_update_metadata(&stranger, &id16(&f.env, 2), &hash32(&f.env, 3)),
        Err(Ok(err(Error::Unauthorized)))
    );
    f.client
        .update_metadata(&f.owner, &id16(&f.env, 2), &hash32(&f.env, 3));
    assert_eq!(
        f.client.get_asset(&id16(&f.env, 2)).metadata_hash,
        hash32(&f.env, 3)
    );
}

#[test]
fn rejects_invalid_status_and_unknown_asset() {
    let f = setup();
    with_asset(&f);
    assert_eq!(
        f.client.try_set_status(&f.admin, &id16(&f.env, 2), &3),
        Err(Ok(err(Error::InvalidStatus)))
    );
    assert_eq!(
        f.client.try_set_status(&f.admin, &id16(&f.env, 99), &1),
        Err(Ok(err(Error::AssetNotFound)))
    );
    assert!(!f.client.is_distributable(&id16(&f.env, 99)));
}

#[test]
fn distribution_authorization_toggles_per_app() {
    let f = setup();
    with_asset(&f);
    let app = id16(&f.env, 4);
    assert!(!f.client.is_authorized(&id16(&f.env, 2), &app));
    f.client
        .authorize_distribution(&f.owner, &id16(&f.env, 2), &app, &true);
    assert!(f.client.is_authorized(&id16(&f.env, 2), &app));
    f.client
        .authorize_distribution(&f.admin, &id16(&f.env, 2), &app, &false);
    assert!(!f.client.is_authorized(&id16(&f.env, 2), &app));
    let stranger = Address::generate(&f.env);
    assert_eq!(
        f.client
            .try_authorize_distribution(&stranger, &id16(&f.env, 2), &app, &true),
        Err(Ok(err(Error::Unauthorized)))
    );
}

#[test]
fn writes_require_the_admin_signature() {
    // No blanket auth mocking: only a stranger "signs", so admin-only writes must fail.
    let env = Env::default();
    let admin = Address::generate(&env);
    let stranger = Address::generate(&env);
    let id = env.register(RadianRegistry, ());
    let c = RadianRegistryClient::new(&env, &id);
    env.mock_auths(&[MockAuth {
        address: &admin,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "initialize",
            args: (admin.clone(),).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    c.initialize(&admin);
    env.mock_auths(&[MockAuth {
        address: &stranger,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "register_issuer",
            args: (id16(&env, 1), stranger.clone(), hash32(&env, 1)).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    assert!(c
        .try_register_issuer(&id16(&env, 1), &stranger, &hash32(&env, 1))
        .is_err());
    assert_eq!(c.issuer_count(), 0);
}

#[test]
fn emits_events() {
    let f = setup();
    with_asset(&f);
    f.client
        .set_status(&f.admin, &id16(&f.env, 2), &STATUS_ACTIVE);
    assert!(!f.env.events().all().events().is_empty());
}

#[test]
fn admin_transfer_moves_control() {
    let f = setup();
    let new_admin = Address::generate(&f.env);
    f.client.transfer_admin(&new_admin);
    assert_eq!(f.client.admin(), new_admin);
}
