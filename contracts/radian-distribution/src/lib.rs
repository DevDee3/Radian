#![no_std]
//! Radian Distribution Tracker.
//!
//! Records, on-chain, that a subscription's Stellar payment was verified by Radian. It stores
//! references (subscription id, asset id, investor, amount, payment transaction hash) and running
//! totals per asset. It does not hold funds and cannot move assets. Records are written by the Radian
//! admin key ONLY after the backend verified the payment against the network, and only for assets the
//! registry currently marks as distributable.

use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, Address, BytesN, Env,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 90 * DAY_IN_LEDGERS;

/// Minimal view of the registry contract (avoids linking the registry crate into this wasm).
#[contractclient(name = "RegistryClient")]
pub trait RegistryInterface {
    fn is_distributable(env: Env, asset_id: BytesN<16>) -> bool;
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    AssetNotDistributable = 4,
    DuplicateSubscription = 5,
    SubscriptionNotFound = 6,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Admin,
    Registry,
    Subscription(BytesN<16>),
    Totals(BytesN<16>),
    PaymentTx(BytesN<32>),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SubscriptionRecord {
    pub asset_id: BytesN<16>,
    pub investor: Address,
    /// Amount paid in stroops (7 decimals) of the asset's payment currency.
    pub amount: i128,
    pub payment_tx: BytesN<32>,
    pub recorded_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AssetTotals {
    pub count: u32,
    pub volume: i128,
}

#[contractevent(topics = ["subscription_recorded"])]
pub struct SubscriptionRecorded {
    #[topic]
    pub asset_id: BytesN<16>,
    #[topic]
    pub subscription_id: BytesN<16>,
    pub investor: Address,
    pub amount: i128,
    pub payment_tx: BytesN<32>,
}

#[contract]
pub struct RadianDistribution;

fn admin(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&Key::Admin)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotInitialized))
}

#[contractimpl]
impl RadianDistribution {
    pub fn initialize(env: Env, admin_addr: Address, registry: Address) {
        if env.storage().instance().has(&Key::Admin) {
            panic_with_error!(&env, Error::AlreadyInitialized);
        }
        admin_addr.require_auth();
        env.storage().instance().set(&Key::Admin, &admin_addr);
        env.storage().instance().set(&Key::Registry, &registry);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    pub fn record_subscription(
        env: Env,
        subscription_id: BytesN<16>,
        asset_id: BytesN<16>,
        investor: Address,
        amount: i128,
        payment_tx: BytesN<32>,
    ) {
        admin(&env).require_auth();
        if amount <= 0 {
            panic_with_error!(&env, Error::InvalidAmount);
        }
        let registry: Address = env
            .storage()
            .instance()
            .get(&Key::Registry)
            .unwrap_or_else(|| panic_with_error!(&env, Error::NotInitialized));
        if !RegistryClient::new(&env, &registry).is_distributable(&asset_id) {
            panic_with_error!(&env, Error::AssetNotDistributable);
        }
        let sub_key = Key::Subscription(subscription_id.clone());
        let tx_key = Key::PaymentTx(payment_tx.clone());
        // One record per subscription AND one per payment transaction: a payment can never be counted twice.
        if env.storage().persistent().has(&sub_key) || env.storage().persistent().has(&tx_key) {
            panic_with_error!(&env, Error::DuplicateSubscription);
        }
        let rec = SubscriptionRecord {
            asset_id: asset_id.clone(),
            investor: investor.clone(),
            amount,
            payment_tx: payment_tx.clone(),
            recorded_at: env.ledger().timestamp(),
        };
        env.storage().persistent().set(&sub_key, &rec);
        env.storage()
            .persistent()
            .extend_ttl(&sub_key, TTL_THRESHOLD, TTL_EXTEND_TO);
        env.storage().persistent().set(&tx_key, &true);
        env.storage()
            .persistent()
            .extend_ttl(&tx_key, TTL_THRESHOLD, TTL_EXTEND_TO);

        let tot_key = Key::Totals(asset_id.clone());
        let prev: AssetTotals = env
            .storage()
            .persistent()
            .get(&tot_key)
            .unwrap_or(AssetTotals {
                count: 0,
                volume: 0,
            });
        let next = AssetTotals {
            count: prev.count + 1,
            volume: prev
                .volume
                .checked_add(amount)
                .unwrap_or_else(|| panic_with_error!(&env, Error::InvalidAmount)),
        };
        env.storage().persistent().set(&tot_key, &next);
        env.storage()
            .persistent()
            .extend_ttl(&tot_key, TTL_THRESHOLD, TTL_EXTEND_TO);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        SubscriptionRecorded {
            asset_id,
            subscription_id,
            investor,
            amount,
            payment_tx,
        }
        .publish(&env);
    }

    pub fn get_subscription(env: Env, subscription_id: BytesN<16>) -> SubscriptionRecord {
        env.storage()
            .persistent()
            .get(&Key::Subscription(subscription_id))
            .unwrap_or_else(|| panic_with_error!(&env, Error::SubscriptionNotFound))
    }

    pub fn totals_for_asset(env: Env, asset_id: BytesN<16>) -> AssetTotals {
        env.storage()
            .persistent()
            .get(&Key::Totals(asset_id))
            .unwrap_or(AssetTotals {
                count: 0,
                volume: 0,
            })
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }
}

#[cfg(test)]
mod test;
