import { getRedisClient } from "./connection.redis.js";

// Key Naming Helpers (Module 11: 1-Revision_and_handle_keys & Module 10: 9-Cash_token)
export const redisKeys = {
    otp: ({ email, type }) => `otp::${type}::${email.toLowerCase()}`,
    otpCooldown: ({ email, type }) => `otp_cooldown::${type}::${email.toLowerCase()}`,
    otpRequestCount: ({ email, type }) => `otp_count::${type}::${email.toLowerCase()}`,
    otpBlock: ({ email, type }) => `otp_block::${type}::${email.toLowerCase()}`,
    otpVerifyAttempts: ({ email, type }) => `otp_attempts::${type}::${email.toLowerCase()}`,
    revokeToken: ({ userId, jti }) => `revoke_token::${userId}::${jti}`,
    revokeTokenPatternByUser: ({ userId }) => `revoke_token::${userId}::*`,
    userProfileCache: ({ userId }) => `user_profile::${userId}`,
};

// String & Number Operations
export const set = async ({ key, value, ttlSeconds = null } = {}) => {
    const client = getRedisClient();
    const serialized = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (ttlSeconds && ttlSeconds > 0) {
        return await client.set(key, serialized, { EX: Math.ceil(ttlSeconds) });
    }
    return await client.set(key, serialized);
};

export const get = async (key, { parseJson = false } = {}) => {
    const client = getRedisClient();
    const val = await client.get(key);
    if (val === null || val === undefined) return null;
    if (parseJson) {
        try {
            return JSON.parse(val);
        } catch {
            return val;
        }
    }
    return val;
};

export const del = async (keys) => {
    if (!keys || (Array.isArray(keys) && keys.length === 0)) return 0;
    const client = getRedisClient();
    return await client.del(keys);
};

export const exists = async (key) => {
    const client = getRedisClient();
    return (await client.exists(key)) === 1;
};

export const expire = async (key, ttlSeconds) => {
    const client = getRedisClient();
    return await client.expire(key, Math.ceil(ttlSeconds));
};

export const ttl = async (key) => {
    const client = getRedisClient();
    return await client.ttl(key);
};

export const incr = async (key) => {
    const client = getRedisClient();
    return await client.incr(key);
};

export const keys = async (pattern = "*") => {
    const client = getRedisClient();
    return await client.keys(pattern);
};

// Hash Operations
export const hSet = async (key, fieldOrObj, value) => {
    const client = getRedisClient();
    if (typeof fieldOrObj === "object" && fieldOrObj !== null) {
        return await client.hSet(key, fieldOrObj);
    }
    return await client.hSet(key, fieldOrObj, value);
};

export const hGet = async (key, field) => {
    const client = getRedisClient();
    return await client.hGet(key, field);
};

export const hGetAll = async (key) => {
    const client = getRedisClient();
    return await client.hGetAll(key);
};

export const hDel = async (key, field) => {
    const client = getRedisClient();
    return await client.hDel(key, field);
};

// List Operations
export const lPush = async (key, values) => {
    const client = getRedisClient();
    const arr = Array.isArray(values) ? values : [values];
    return await client.lPush(key, arr);
};

export const rPush = async (key, values) => {
    const client = getRedisClient();
    const arr = Array.isArray(values) ? values : [values];
    return await client.rPush(key, arr);
};

export const lRange = async (key, start = 0, stop = -1) => {
    const client = getRedisClient();
    return await client.lRange(key, start, stop);
};

// Set Operations
export const sAdd = async (key, members) => {
    const client = getRedisClient();
    const arr = Array.isArray(members) ? members : [members];
    return await client.sAdd(key, arr);
};

export const sRem = async (key, members) => {
    const client = getRedisClient();
    const arr = Array.isArray(members) ? members : [members];
    return await client.sRem(key, arr);
};

export const sMembers = async (key) => {
    const client = getRedisClient();
    return await client.sMembers(key);
};

export const sIsMember = async (key, member) => {
    const client = getRedisClient();
    const res = await client.sIsMember(key, member);
    return Boolean(res);
};
