import { createClient } from "redis";
import envConfig from "../../config/env.config.js";

class InMemoryRedisFallback {
    constructor() {
        this.store = new Map();
        this.expiries = new Map();
    }

    _isExpired(key) {
        const expiresAt = this.expiries.get(key);
        if (expiresAt !== undefined && Date.now() >= expiresAt) {
            this.store.delete(key);
            this.expiries.delete(key);
            return true;
        }
        return false;
    }

    _getEntry(key, expectedType = null) {
        if (this._isExpired(key)) return undefined;
        const entry = this.store.get(key);
        if (!entry) return undefined;
        if (expectedType && entry.type !== expectedType) {
            throw new Error(`WRONGTYPE Operation against a key holding ${entry.type}`);
        }
        return entry;
    }

    async set(key, value, options = {}) {
        this.store.set(key, { type: "string", value: String(value) });
        if (options?.EX) {
            this.expiries.set(key, Date.now() + Number(options.EX) * 1000);
        } else if (options?.PX) {
            this.expiries.set(key, Date.now() + Number(options.PX));
        } else {
            this.expiries.delete(key);
        }
        return "OK";
    }

    async get(key) {
        const entry = this._getEntry(key, "string");
        return entry ? entry.value : null;
    }

    async del(keys) {
        const list = Array.isArray(keys) ? keys : [keys];
        let deleted = 0;
        for (const k of list) {
            this._isExpired(k);
            if (this.store.delete(k)) deleted++;
            this.expiries.delete(k);
        }
        return deleted;
    }

    async exists(key) {
        if (this._isExpired(key)) return 0;
        return this.store.has(key) ? 1 : 0;
    }

    async expire(key, seconds) {
        if (this._isExpired(key) || !this.store.has(key)) return 0;
        this.expiries.set(key, Date.now() + Number(seconds) * 1000);
        return 1;
    }

    async ttl(key) {
        if (this._isExpired(key) || !this.store.has(key)) return -2;
        const expiresAt = this.expiries.get(key);
        if (expiresAt === undefined) return -1;
        return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
    }

    async incr(key) {
        const entry = this._getEntry(key, "string");
        const nextVal = entry ? Number(entry.value) + 1 : 1;
        if (Number.isNaN(nextVal)) {
            throw new Error("ERR value is not an integer or out of range");
        }
        this.store.set(key, { type: "string", value: String(nextVal) });
        return nextVal;
    }

    async keys(pattern = "*") {
        const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
        const regex = new RegExp(`^${escaped}$`);
        const matches = [];
        for (const key of this.store.keys()) {
            if (!this._isExpired(key) && regex.test(key)) {
                matches.push(key);
            }
        }
        return matches;
    }

    // Hash commands
    async hSet(key, fieldOrObj, value) {
        let entry = this._getEntry(key, "hash");
        if (!entry) {
            entry = { type: "hash", value: new Map() };
            this.store.set(key, entry);
        }
        let added = 0;
        if (typeof fieldOrObj === "object" && fieldOrObj !== null) {
            for (const [f, v] of Object.entries(fieldOrObj)) {
                if (!entry.value.has(f)) added++;
                entry.value.set(f, String(v));
            }
        } else {
            if (!entry.value.has(String(fieldOrObj))) added++;
            entry.value.set(String(fieldOrObj), String(value));
        }
        return added;
    }

    async hGet(key, field) {
        const entry = this._getEntry(key, "hash");
        if (!entry) return null;
        return entry.value.get(String(field)) ?? null;
    }

    async hGetAll(key) {
        const entry = this._getEntry(key, "hash");
        if (!entry) return {};
        return Object.fromEntries(entry.value.entries());
    }

    async hDel(key, field) {
        const entry = this._getEntry(key, "hash");
        if (!entry) return 0;
        return entry.value.delete(String(field)) ? 1 : 0;
    }

    // List commands
    async lPush(key, ...values) {
        let entry = this._getEntry(key, "list");
        if (!entry) {
            entry = { type: "list", value: [] };
            this.store.set(key, entry);
        }
        const flat = values.flat().map(String);
        for (const v of flat) {
            entry.value.unshift(v);
        }
        return entry.value.length;
    }

    async rPush(key, ...values) {
        let entry = this._getEntry(key, "list");
        if (!entry) {
            entry = { type: "list", value: [] };
            this.store.set(key, entry);
        }
        const flat = values.flat().map(String);
        entry.value.push(...flat);
        return entry.value.length;
    }

    async lRange(key, start, stop) {
        const entry = this._getEntry(key, "list");
        if (!entry) return [];
        const len = entry.value.length;
        const s = start < 0 ? Math.max(len + start, 0) : start;
        const e = stop < 0 ? len + stop : stop;
        return entry.value.slice(s, e + 1);
    }

    // Set commands
    async sAdd(key, ...members) {
        let entry = this._getEntry(key, "set");
        if (!entry) {
            entry = { type: "set", value: new Set() };
            this.store.set(key, entry);
        }
        let added = 0;
        for (const m of members.flat().map(String)) {
            if (!entry.value.has(m)) {
                entry.value.add(m);
                added++;
            }
        }
        return added;
    }

    async sRem(key, ...members) {
        const entry = this._getEntry(key, "set");
        if (!entry) return 0;
        let removed = 0;
        for (const m of members.flat().map(String)) {
            if (entry.value.delete(m)) removed++;
        }
        return removed;
    }

    async sMembers(key) {
        const entry = this._getEntry(key, "set");
        return entry ? Array.from(entry.value) : [];
    }

    async sIsMember(key, member) {
        const entry = this._getEntry(key, "set");
        return entry && entry.value.has(String(member)) ? 1 : 0;
    }
}

const fallbackClient = new InMemoryRedisFallback();
let activeClient = fallbackClient;
let isRealRedisConnected = false;

export const connectRedis = async () => {
    try {
        const client = createClient({
            url: envConfig.REDIS_URL,
            socket: {
                connectTimeout: 2000,
                reconnectStrategy: false,
            },
        });

        client.on("error", () => {
            // Handled gracefully by fallback if connection drops or fails
        });

        await client.connect();
        activeClient = client;
        isRealRedisConnected = true;
        console.log(`[Redis] Connected successfully to ${envConfig.REDIS_URL}`);
    } catch (error) {
        activeClient = fallbackClient;
        isRealRedisConnected = false;
        console.warn(
            `[Redis] Could not connect to ${envConfig.REDIS_URL} (${error.message}). Using local in-memory TTL cache fallback.`
        );
    }
    return activeClient;
};

export const getRedisClient = () => activeClient;
export const isRedisLive = () => isRealRedisConnected;
