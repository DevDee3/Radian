#![no_std]
//! Radian Asset Distribution Registry.
//!
//! An on-chain, curated index of issuers and the assets they make available for distribution.
//! It anchors *references and metadata hashes*; it does NOT issue, back or custody assets and a
//! registry entry is not evidence of legal ownership, backing, redemption rights or compliance.
//!
//! IDs are 16-byte UUIDs from the Radian database. Metadata is committed as a SHA-256 hash so the
//! off-chain record can be verified against the chain without storing it on-chain.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    BytesN, Env, String,
};

pub const STATUS_DRAFT: u32 = 0;
pub const STATUS_ACTIVE: u32 = 1;
pub const STATUS_PAUSED: u32 = 2;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 90 * DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    IssuerNotFound = 4,
    AssetNotFound = 5,
    InvalidStatus = 6,
    EmptyReference = 7,
    IssuerMismatch = 8,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Admin,
    IssuerCount,
    AssetCount,
    Issuer(BytesN<16>),
    Asset(BytesN<16>),
    Authorization(BytesN<16>, BytesN<16>),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IssuerRecord {
    pub owner: Address,
    pub metadata_hash: BytesN<32>,
    pub registered_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AssetRecord {
    pub issuer_id: BytesN<16>,
    /// "CODE:ISSUER" for classic Stellar assets, or a C... contract address.
    pub reference: String,
    pub metadata_hash: BytesN<32>,
    pub status: u32,
    pub registered_at: u64,
}

#[contractevent(topics = ["issuer_registered"])]
pub struct IssuerRegistered {
    #[topic]
    pub issuer_id: BytesN<16>,
    pub owner: Address,
    pub metadata_hash: BytesN<32>,
}

#[contractevent(topics = ["asset_registered"])]
pub struct AssetRegistered {
    #[topic]
    pub asset_id: BytesN<16>,
    pub issuer_id: BytesN<16>,
    pub metadata_hash: BytesN<32>,
}

#[contractevent(topics = ["metadata_updated"])]
pub struct MetadataUpdated {
    #[topic]
    pub asset_id: BytesN<16>,
    pub metadata_hash: BytesN<32>,
}

#[contractevent(topics = ["status_changed"])]
pub struct StatusChanged {
    #[topic]
    pub asset_id: BytesN<16>,
    pub status: u32,
}

#[contractevent(topics = ["distribution_authorized"])]
pub struct DistributionAuthorized {
    #[topic]
    pub asset_id: BytesN<16>,
    #[topic]
    pub app_id: BytesN<16>,
    pub allowed: bool,
}

#[contractevent(topics = ["admin_changed"])]
pub struct AdminChanged {
    pub new_admin: Address,
}

#[contract]
pub struct RadianRegistry;

fn admin(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&Key::Admin)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotInitialized))
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn get_issuer_rec(env: &Env, id: &BytesN<16>) -> IssuerRecord {
    let key = Key::Issuer(id.clone());
    let rec: IssuerRecord = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| panic_with_error!(env, Error::IssuerNotFound));
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    rec
}

fn get_asset_rec(env: &Env, id: &BytesN<16>) -> AssetRecord {
    let key = Key::Asset(id.clone());
    let rec: AssetRecord = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| panic_with_error!(env, Error::AssetNotFound));
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    rec
}

fn put_asset(env: &Env, id: &BytesN<16>, rec: &AssetRecord) {
    let key = Key::Asset(id.clone());
    env.storage().persistent().set(&key, rec);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn bump_count(env: &Env, key: Key) {
    let n: u32 = env.storage().instance().get(&key).unwrap_or(0);
    env.storage().instance().set(&key, &(n + 1));
}

/// The caller must be the registry admin or the owner of the asset's issuer, and must have authorised the call.
fn require_admin_or_owner(env: &Env, caller: &Address, asset: &AssetRecord) {
    caller.require_auth();
    if *caller == admin(env) {
        return;
    }
    let issuer = get_issuer_rec(env, &asset.issuer_id);
    if issuer.owner != *caller {
        panic_with_error!(env, Error::Unauthorized);
    }
}

#[contractimpl]
impl RadianRegistry {
    pub fn initialize(env: Env, admin_addr: Address) {
        if env.storage().instance().has(&Key::Admin) {
            panic_with_error!(&env, Error::AlreadyInitialized);
        }
        admin_addr.require_auth();
        env.storage().instance().set(&Key::Admin, &admin_addr);
        bump_instance(&env);
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    pub fn transfer_admin(env: Env, new_admin: Address) {
        admin(&env).require_auth();
        new_admin.require_auth();
        env.storage().instance().set(&Key::Admin, &new_admin);
        bump_instance(&env);
        AdminChanged { new_admin }.publish(&env);
    }

    /// Admin-only upsert. Re-registering an issuer updates its owner and metadata hash.
    pub fn register_issuer(
        env: Env,
        issuer_id: BytesN<16>,
        owner: Address,
        metadata_hash: BytesN<32>,
    ) {
        admin(&env).require_auth();
        let key = Key::Issuer(issuer_id.clone());
        let is_new = !env.storage().persistent().has(&key);
        let registered_at = if is_new {
            env.ledger().timestamp()
        } else {
            get_issuer_rec(&env, &issuer_id).registered_at
        };
        let rec = IssuerRecord {
            owner: owner.clone(),
            metadata_hash: metadata_hash.clone(),
            registered_at,
        };
        env.storage().persistent().set(&key, &rec);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        if is_new {
            bump_count(&env, Key::IssuerCount);
        }
        bump_instance(&env);
        IssuerRegistered {
            issuer_id,
            owner,
            metadata_hash,
        }
        .publish(&env);
    }

    /// Admin-only upsert. New assets start in `draft`; re-registering keeps the current status.
    pub fn register_asset(
        env: Env,
        asset_id: BytesN<16>,
        issuer_id: BytesN<16>,
        reference: String,
        metadata_hash: BytesN<32>,
    ) {
        admin(&env).require_auth();
        if reference.is_empty() {
            panic_with_error!(&env, Error::EmptyReference);
        }
        get_issuer_rec(&env, &issuer_id); // must exist
        let key = Key::Asset(asset_id.clone());
        let existing: Option<AssetRecord> = env.storage().persistent().get(&key);
        let rec = match existing {
            Some(prev) => {
                if prev.issuer_id != issuer_id {
                    panic_with_error!(&env, Error::IssuerMismatch);
                }
                AssetRecord {
                    reference,
                    metadata_hash: metadata_hash.clone(),
                    ..prev
                }
            }
            None => {
                bump_count(&env, Key::AssetCount);
                AssetRecord {
                    issuer_id: issuer_id.clone(),
                    reference,
                    metadata_hash: metadata_hash.clone(),
                    status: STATUS_DRAFT,
                    registered_at: env.ledger().timestamp(),
                }
            }
        };
        put_asset(&env, &asset_id, &rec);
        bump_instance(&env);
        AssetRegistered {
            asset_id,
            issuer_id,
            metadata_hash,
        }
        .publish(&env);
    }

    pub fn update_metadata(
        env: Env,
        caller: Address,
        asset_id: BytesN<16>,
        metadata_hash: BytesN<32>,
    ) {
        let mut rec = get_asset_rec(&env, &asset_id);
        require_admin_or_owner(&env, &caller, &rec);
        rec.metadata_hash = metadata_hash.clone();
        put_asset(&env, &asset_id, &rec);
        MetadataUpdated {
            asset_id,
            metadata_hash,
        }
        .publish(&env);
    }

    pub fn set_status(env: Env, caller: Address, asset_id: BytesN<16>, status: u32) {
        if status > STATUS_PAUSED {
            panic_with_error!(&env, Error::InvalidStatus);
        }
        let mut rec = get_asset_rec(&env, &asset_id);
        require_admin_or_owner(&env, &caller, &rec);
        rec.status = status;
        put_asset(&env, &asset_id, &rec);
        StatusChanged { asset_id, status }.publish(&env);
    }

    /// Lets an issuer (or the admin) allow or revoke a specific application for an asset.
    pub fn authorize_distribution(
        env: Env,
        caller: Address,
        asset_id: BytesN<16>,
        app_id: BytesN<16>,
        allowed: bool,
    ) {
        let rec = get_asset_rec(&env, &asset_id);
        require_admin_or_owner(&env, &caller, &rec);
        let key = Key::Authorization(asset_id.clone(), app_id.clone());
        env.storage().persistent().set(&key, &allowed);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        DistributionAuthorized {
            asset_id,
            app_id,
            allowed,
        }
        .publish(&env);
    }

    // ---- reads ----
    pub fn get_issuer(env: Env, issuer_id: BytesN<16>) -> IssuerRecord {
        get_issuer_rec(&env, &issuer_id)
    }
    pub fn get_asset(env: Env, asset_id: BytesN<16>) -> AssetRecord {
        get_asset_rec(&env, &asset_id)
    }
    pub fn is_distributable(env: Env, asset_id: BytesN<16>) -> bool {
        match env
            .storage()
            .persistent()
            .get::<Key, AssetRecord>(&Key::Asset(asset_id))
        {
            Some(r) => r.status == STATUS_ACTIVE,
            None => false,
        }
    }
    pub fn is_authorized(env: Env, asset_id: BytesN<16>, app_id: BytesN<16>) -> bool {
        env.storage()
            .persistent()
            .get(&Key::Authorization(asset_id, app_id))
            .unwrap_or(false)
    }
    pub fn issuer_count(env: Env) -> u32 {
        env.storage().instance().get(&Key::IssuerCount).unwrap_or(0)
    }
    pub fn asset_count(env: Env) -> u32 {
        env.storage().instance().get(&Key::AssetCount).unwrap_or(0)
    }
}

#[cfg(test)]
mod test;
