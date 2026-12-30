
import { Database } from "bun:sqlite";
import { randomUUID } from "node:crypto";
import {
    existsSync,
    mkdirSync,
    readFileSync,
    writeFileSync,
    readdirSync,
    rmSync
} from "node:fs";
import { dirname, join } from "node:path";
import { hostname } from "node:os";

const ACCOUNTS_FILE =
    (typeof Bun !== "undefined" && Bun.env.ACCOUNTS_FILE) || "./accounts.json";

const DATABASE_FILE =
    (typeof Bun !== "undefined" && Bun.env.ACCOUNTS_DB) ||
    "/var/lib/floof/accounts.sqlite";

const MODERATION_KEY = "$moderation";
const PLAYER_SUFFIX = "#player";
const PROFILES = new Set(["owner", "player"]);

const SESSION_HEARTBEAT_INTERVAL = 10_000;
const SESSION_TIMEOUT = 90_000;

const PERMANENT = Infinity;
const MAX_BAN_SECONDS = 10 * 365 * 24 * 3600;
const MAX_MUTE_SECONDS = 30 * 24 * 3600;

function saveKey(discordId, profile) {
    return profile === "player"
        ? String(discordId) + PLAYER_SUFFIX
        : String(discordId);
}

function normalizeName(name) {
    return String(name).toLowerCase();
}

function toDiscordId(value) {
    if (value && typeof value === "object") {
        value = value.id ?? value.userId ?? value.discordId;
    }

    const id = String(value ?? "").trim();

    return /^[A-Za-z0-9_-]{3,64}$/.test(id) ? id : "";
}

function sanitizeSlots(slots) {
    if (!Array.isArray(slots)) return [];

    return Array.from(
        { length: slots.length },
        (_, i) => slots[i] ?? { index: 0, rarity: 0 }
    );
}

function snapshot(client) {
    const inventory = {};

    for (const tier in (client.inventory || {})) {
        const petals = client.inventory[tier];
        const positive = {};

        for (const id in petals) {
            const count = Math.floor(+petals[id] || 0);
            if (count > 0) positive[id] = count;
        }

        inventory[tier] = positive;
    }

    return {
        level: Math.min(9999, Math.max(1, Math.floor(+client.level || 1))),
        xp: Math.min(1e21, Math.max(1, +client.xp || 1)),
        slots: sanitizeSlots(client.slots),
        secondarySlots: sanitizeSlots(client.secondarySlots),
        inventory,
        craftAttempts: structuredClone(client.craftAttempts || {}),
        mobsKilled: structuredClone(client.mobsKilled || {}),
        oracleCooldownUntil: Math.max(
            0,
            Math.floor(+client.oracleCooldownUntil || 0)
        ),
    };
}

function parseDuration(arg, max) {
    const seconds = Math.floor(Number(arg));

    if (!Number.isFinite(seconds) || seconds < 0) return null;

    return seconds === 0 ? PERMANENT : Math.min(max, seconds);
}

function remaining(until) {
    if (until === PERMANENT) return PERMANENT;
    return Math.max(0, until - Date.now());
}

class Accounts {
    constructor() {
        this.db = null;
        this.loaded = false;
        this.lastError = null;
        this.pending = Promise.resolve();
        this.ready = this.load();
        this.deletingAccounts = new Set();
    }

    get saves() {
        const result = new Map();

        if (!this.db) return result;

        for (const row of this.db.query("SELECT * FROM saves").all()) {
            result.set(saveKey(row.discord_id, row.profile), this.rowToSave(row));
        }

        return result;
    }

    get moderation() {
        const result = new Map();

        if (!this.db) return result;

        for (const row of this.db.query("SELECT * FROM moderation").all()) {
            result.set(row.discord_id, {
                playerName: row.player_name,
                bannedUntil: row.banned_until,
                mutedUntil: row.muted_until
            });
        }

        return result;
    }
    /*
    startAutomaticBackups() {
        this.backup().catch(err => {
            console.error("[Accounts] Initial backup failed:", err);
        });
    
        const timer = setInterval(() => {
            this.backup().catch(err => {
                console.error("[Accounts] Automatic backup failed:", err);
            });
        }, 24 * 60 * 60 * 1000);
    
        timer.unref?.();
    }*/

    rowToSave(row) {
        return {
            username: row.username,
            data: row.data ? JSON.parse(row.data) : null,
            createdAt: row.created_at,
            lastSeen: row.last_seen,
            discordId: row.discord_id,
            profile: row.profile,
            ...(row.active_profile === "player"
                ? { activeProfile: "player" }
                : {})
        };
    }

    getSave(discordId, profile = "owner") {
        const row = this.db.query(`
            SELECT * FROM saves
            WHERE discord_id = ? AND profile = ?
        `).get(String(discordId), profile);

        return row ? this.rowToSave(row) : null;
    }

    writeSave(discordId, profile, save) {
        this.db.query(`
            INSERT INTO saves (
                discord_id, profile, username, data,
                created_at, last_seen, active_profile
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(discord_id, profile) DO UPDATE SET
                username = excluded.username,
                data = excluded.data,
                last_seen = excluded.last_seen,
                active_profile = excluded.active_profile
        `).run(
            String(discordId),
            profile,
            save.username || "",
            save.data ? JSON.stringify(save.data) : null,
            save.createdAt || Date.now(),
            save.lastSeen || Date.now(),
            save.activeProfile || null
        );
    }

    load() {
        try {
            mkdirSync(dirname(DATABASE_FILE), { recursive: true });

            this.db = new Database(DATABASE_FILE);

            this.db.exec(`
                PRAGMA busy_timeout = 10000;
                PRAGMA journal_mode = WAL;
                PRAGMA synchronous = NORMAL;
                PRAGMA foreign_keys = ON;

                CREATE TABLE IF NOT EXISTS saves (
                    discord_id TEXT NOT NULL,
                    profile TEXT NOT NULL,
                    username TEXT NOT NULL DEFAULT '',
                    data TEXT,
                    created_at INTEGER NOT NULL,
                    last_seen INTEGER NOT NULL,
                    active_profile TEXT,
                    PRIMARY KEY (discord_id, profile)
                );

                CREATE INDEX IF NOT EXISTS idx_saves_username
                ON saves(username COLLATE NOCASE);

                CREATE TABLE IF NOT EXISTS moderation (
                    discord_id TEXT PRIMARY KEY,
                    player_name TEXT NOT NULL DEFAULT '',
                    banned_until INTEGER NOT NULL DEFAULT 0,
                    muted_until INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    discord_id TEXT PRIMARY KEY,
                    token TEXT NOT NULL,
                    server_id TEXT NOT NULL,
                    pid INTEGER NOT NULL,
                    heartbeat_at INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS metadata (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
            `);

            this.migrateJSON();

            this.loaded = true;

            console.log(`[Accounts] SQLite database ready: ${DATABASE_FILE}`);
        } catch (err) {
            console.error("[Accounts] Database initialization failed:", err);
            throw err;
        }
    }

    migrateJSON() {
        const migrate = this.db.transaction(() => {
            const marker = this.db.query(`
                SELECT value FROM metadata WHERE key = 'json_migration'
            `).get();

            if (marker) {
                console.log("[Accounts] JSON migration already completed.");
                return;
            }

            if (!existsSync(ACCOUNTS_FILE)) {
                console.log("[Accounts] No JSON file found; starting with an empty database.");
                this.db.query(`
                    INSERT INTO metadata (key, value)
                    VALUES ('json_migration', 'empty')
                `).run();
                return;
            }

            const raw = readFileSync(ACCOUNTS_FILE, "utf8");
            const data = JSON.parse(raw);

            // Preserve an untouched copy before importing anything.
            const backup = ACCOUNTS_FILE + ".sqlite-migration-backup";

            if (!existsSync(backup)) {
                writeFileSync(backup, raw);
            }

            let migrated = 0;

            for (const [key, entry] of Object.entries(data)) {
                if (key === MODERATION_KEY) {
                    for (const [discordId, record] of Object.entries(entry || {})) {
                        if (!record) continue;

                        const playerName = record.playerName ?? record.accountName ?? "";

                        this.db.query(`
                            INSERT INTO moderation (
                                discord_id, player_name, banned_until, muted_until
                            )
                            VALUES (?, ?, ?, ?)
                            ON CONFLICT(discord_id) DO UPDATE SET
                                player_name = excluded.player_name,
                                banned_until = excluded.banned_until,
                                muted_until = excluded.muted_until
                        `).run(
                            String(discordId),
                            playerName,
                            +record.bannedUntil || 0,
                            +record.mutedUntil || 0
                        );
                    }

                    continue;
                }

                // Legacy account layout.
                if (entry?.password) {
                    const discordId = toDiscordId(entry.discordId);

                    if (!discordId) continue;

                    this.writeSave(discordId, "owner", {
                        username: entry.username || key,
                        data: entry.data || null,
                        createdAt: +entry.createdAt || Date.now(),
                        lastSeen: +entry.lastLogin || Date.now(),
                        discordId,
                        profile: "owner"
                    });

                    migrated++;
                    continue;
                }

                const isPlayer = key.endsWith(PLAYER_SUFFIX);
                const profile = isPlayer ? "player" : "owner";
                const discordId = toDiscordId(
                    isPlayer ? key.slice(0, -PLAYER_SUFFIX.length) : key
                );

                if (!discordId) continue;

                this.writeSave(discordId, profile, {
                    username: entry?.username || "",
                    data: entry?.data || null,
                    createdAt: +entry?.createdAt || Date.now(),
                    lastSeen: +entry?.lastSeen || Date.now(),
                    discordId,
                    profile,
                    ...(profile === "owner" && entry?.activeProfile === "player"
                        ? { activeProfile: "player" }
                        : {})
                });

                migrated++;
            }

            this.db.query(`
                INSERT INTO metadata (key, value)
                VALUES ('json_migration', ?)
            `).run(String(migrated));

            console.log(`[Accounts] Imported ${migrated} save record(s) from JSON.`);
        });

        migrate.immediate();
    }

    find(discordId) {
        return this.getSave(String(discordId ?? ""), "owner");
    }

    async deleteAccount(discordId) {
        const id = String(discordId ?? "").trim();
        if (!id) return false;

        // Prevent further saves for this Discord ID on this server.
        this.deletingAccounts.add(id);

        // Delete both account profiles directly from SQLite.
        const result = this.db.query(`
        DELETE FROM saves
        WHERE discord_id = ?
    `).run(id);

        // Remove the account's active session record.
        this.db.query(`
        DELETE FROM sessions
        WHERE discord_id = ?
    `).run(id);

        console.log(
            `[Accounts] Deleted account ${id} (${result.changes} profile(s) removed).`
        );

        return result.changes > 0;
    }

    /** which account the next connection loads, "owner" unless the player switched */
    activeProfile(discordId) {
        const owner = this.getSave(String(discordId ?? ""), "owner");
        return owner?.activeProfile === "player" ? "player" : "owner";
    }

    profileRecord(discordId, profile = "owner") {
        return this.getSave(discordId, profile) || this.blank(discordId, profile);
    }

    findByName(query) {
        const trimmed = String(query ?? "").trim();
        const asNumber = Number(trimmed);
        let fallback = null;

        const saves = this.saves;

        if (Number.isFinite(asNumber) && trimmed !== "") {
            for (const save of saves.values()) {
                if (Number(save.discordId) !== asNumber) continue;

                if (save.profile === this.activeProfile(save.discordId)) {
                    return { discordId: save.discordId, save };
                }

                fallback ??= { discordId: save.discordId, save };
            }

            if (fallback) return fallback;
        }

        const lower = normalizeName(query);

        for (const save of saves.values()) {
            if (normalizeName(save.username) !== lower) continue;

            if (save.profile === this.activeProfile(save.discordId)) {
                return { discordId: save.discordId, save };
            }

            fallback ??= { discordId: save.discordId, save };
        }

        return fallback;
    }

    blank(discordId, profile = "owner") {
        return {
            username: "",
            data: null,
            createdAt: Date.now(),
            lastSeen: Date.now(),
            discordId: String(discordId ?? ""),
            profile
        };
    }

    attach(client) {
        const id = toDiscordId(client.userId);
        if (!id) return null;

        const profile = this.activeProfile(id);
        client.accountProfile = profile;

        if (profile === "player") {
            this.setActiveProfile(id, "player");
        }

        const save = this.profileRecord(id, profile);

        save.username = client.discordName || client.username || save.username;
        save.lastSeen = Date.now();

        this.writeSave(id, profile, save);

        if (save.data) {
            client.restoreFromData(save.data);
        }

        client.sendMobsKilled();

        return save;
    }

    setActiveProfile(discordId, profile) {
        const id = toDiscordId(discordId);

        if (!id || !PROFILES.has(profile)) return false;

        const owner = this.profileRecord(id, "owner");

        if (profile === "player") {
            owner.activeProfile = "player";
        } else {
            delete owner.activeProfile;
        }

        this.writeSave(id, "owner", owner);
        return true;
    }

    saveClient(client) {
        const id = String(client?.userId ?? "");
        if (!id || this.deletingAccounts.has(id) || client.deletingAccount) return;

        const profile = client.accountProfile === "player" ? "player" : "owner";
        const save = this.profileRecord(id, profile);

        save.username = client.discordName || client.username || save.username;
        save.lastSeen = Date.now();
        save.data = snapshot(client);

        this.writeSave(id, profile, save);
    }

    static toStored(until) {
        return until === PERMANENT ? -1 : until;
    }

    static fromStored(stored) {
        const value = +stored;

        if (value === -1) return PERMANENT;
        if (!Number.isFinite(value) || value <= 0) return 0;

        return value;
    }

    record(discordId, playerName = "") {
        const id = toDiscordId(discordId);
        if (!id) return null;

        this.db.query(`
            INSERT OR IGNORE INTO moderation (
                discord_id, player_name, banned_until, muted_until
            )
            VALUES (?, ?, 0, 0)
        `).run(id, playerName);

        if (playerName) {
            this.db.query(`
                UPDATE moderation SET player_name = ?
                WHERE discord_id = ? AND player_name = ''
            `).run(playerName, id);
        }

        return this.moderation.get(id);
    }

    banRemaining(discordId) {
        const entry = this.db.query(`
            SELECT banned_until FROM moderation WHERE discord_id = ?
        `).get(String(discordId ?? ""));

        return entry ? remaining(Accounts.fromStored(entry.banned_until)) : 0;
    }

    muteRemaining(discordId) {
        const entry = this.db.query(`
            SELECT muted_until FROM moderation WHERE discord_id = ?
        `).get(String(discordId ?? ""));

        return entry ? remaining(Accounts.fromStored(entry.muted_until)) : 0;
    }

    isBanned(discordId) {
        return this.banRemaining(discordId) > 0;
    }

    isMuted(discordId) {
        return this.muteRemaining(discordId) > 0;
    }

    async ban(discordId, seconds, playerName = "") {
        const id = toDiscordId(discordId);
        if (!id) return { ok: false, error: "Missing Discord ID." };

        const duration = parseDuration(seconds, MAX_BAN_SECONDS);
        if (duration === null) {
            return { ok: false, error: "Duration must be a positive number of seconds (0 for permanent)." };
        }

        const until = Accounts.toStored(
            duration === PERMANENT ? PERMANENT : Date.now() + duration * 1000
        );

        this.record(id, playerName);

        this.db.query(`
            UPDATE moderation SET banned_until = ? WHERE discord_id = ?
        `).run(until, id);

        return { ok: true, entry: this.record(id, playerName), duration };
    }

    async mute(discordId, seconds, playerName = "") {
        const id = toDiscordId(discordId);
        if (!id) return { ok: false, error: "Missing Discord ID." };

        const duration = parseDuration(seconds, MAX_MUTE_SECONDS);
        if (duration === null) {
            return { ok: false, error: "Duration must be a positive number of seconds (0 for permanent)." };
        }

        const until = Accounts.toStored(
            duration === PERMANENT ? PERMANENT : Date.now() + duration * 1000
        );

        this.record(id, playerName);

        this.db.query(`
            UPDATE moderation SET muted_until = ? WHERE discord_id = ?
        `).run(until, id);

        return { ok: true, entry: this.record(id, playerName), duration };
    }

    async unmute(discordId) {
        const id = String(discordId ?? "");
        const entry = this.db.query(`
            SELECT * FROM moderation WHERE discord_id = ?
        `).get(id);

        if (!entry) return { ok: false, error: "That player has no mute on record." };

        this.db.query(`
            UPDATE moderation SET muted_until = 0 WHERE discord_id = ?
        `).run(id);

        return { ok: true, entry: this.record(id) };
    }

    async muteAll(ownerDiscordId) {
        this.db.query(`
            UPDATE moderation SET muted_until = -1
            WHERE discord_id != ?
        `).run(String(ownerDiscordId));

        return { ok: true };
    }

    async unmuteAll() {
        this.db.query(`
            UPDATE moderation SET muted_until = 0
        `).run();

        return { ok: true };
    }

    async unban(discordId) {
        const id = String(discordId ?? "");
        const entry = this.db.query(`
            SELECT * FROM moderation WHERE discord_id = ?
        `).get(id);

        if (!entry) return { ok: false, error: "That player has no ban on record." };

        this.db.query(`
            UPDATE moderation SET banned_until = 0 WHERE discord_id = ?
        `).run(id);

        return { ok: true, entry: this.record(id) };
    }

    findModerated(query) {
        const lower = normalizeName(query);
        let fallback = null;

        const entries = this.db.query(`
            SELECT * FROM moderation
        `).all();

        for (const entry of entries) {
            if (normalizeName(entry.player_name) !== lower) continue;

            if (
                Accounts.fromStored(entry.banned_until) > 0 ||
                Accounts.fromStored(entry.muted_until) > 0
            ) {
                return entry.discord_id;
            }

            fallback ??= entry.discord_id;
        }

        for (const save of this.saves.values()) {
            if (
                normalizeName(save.username) === lower &&
                entries.some(entry => entry.discord_id === save.discordId)
            ) {
                return save.discordId;
            }
        }

        return fallback;
    }

    processIsAlive(pid) {
        if (!Number.isInteger(pid) || pid <= 0) return false;

        try {
            const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
            const state = stat.slice(stat.lastIndexOf(")") + 2)[0];

            // Zombie or dead process.
            if (state === "Z" || state === "X") return false;

            return true;
        } catch {
            try {
                process.kill(pid, 0);
                return true;
            } catch (err) {
                return err.code === "EPERM";
            }
        }
    }

    claimSession(client) {
        const id = toDiscordId(client.userId);
        if (!id) return false;

        const token = randomUUID();
        const serverId =
            (typeof Bun !== "undefined" && Bun.env.ACCOUNT_SERVER_ID) ||
            hostname();

        try {
            const claim = this.db.transaction(() => {
                const existing = this.db.query(`
                    SELECT * FROM sessions WHERE discord_id = ?
                `).get(id);

                if (existing) {
                    const stale =
                        Date.now() - existing.heartbeat_at > SESSION_TIMEOUT;

                    if (this.processIsAlive(existing.pid) && !stale) {
                        return false;
                    }

                    this.db.query(`
                        DELETE FROM sessions
                        WHERE discord_id = ? AND token = ?
                    `).run(id, existing.token);
                }

                this.db.query(`
                    INSERT INTO sessions (
                        discord_id, token, server_id, pid, heartbeat_at
                    )
                    VALUES (?, ?, ?, ?, ?)
                `).run(id, token, serverId, process.pid, Date.now());

                return true;
            });

            if (!claim.immediate()) return false;
        } catch (err) {
            console.warn("[Accounts] Session claim failed:", err);
            return false;
        }

        const timer = setInterval(() => {
            try {
                this.db.query(`
                    UPDATE sessions SET heartbeat_at = ?
                    WHERE discord_id = ? AND token = ?
                `).run(Date.now(), id, token);
            } catch (err) {
                console.warn("[Accounts] Session heartbeat failed:", err);
            }
        }, SESSION_HEARTBEAT_INTERVAL);

        timer.unref?.();

        client.accountSession = { id, token, timer };

        return true;
    }

    releaseSession(client) {
        const session = client?.accountSession;
        if (!session) return;

        clearInterval(session.timer);
        delete client.accountSession;

        try {
            this.db.query(`
                DELETE FROM sessions
                WHERE discord_id = ? AND token = ?
            `).run(session.id, session.token);
        } catch (err) {
            console.warn("[Accounts] Session release failed:", err);
        }
    }

    async persist() {
        // SQLite writes are committed immediately by each operation.
        return this.pending;
    }

    async flush() {
        await this.pending;

        if (this.lastError) throw this.lastError;

        this.db?.exec("PRAGMA wal_checkpoint(FULL)");
    }

    async backup() {
        if (!this.db) return null;

        await this.flush();

        const stamp = new Date().toISOString()
            .slice(0, 19)
            .replace(/[:.]/g, "-")
            .replace("T", "-");

        const name = `${DATABASE_FILE}.auto-${stamp}`;

        // VACUUM INTO creates a consistent SQLite snapshot.
        const escaped = name.replaceAll("'", "''");
        this.db.exec(`VACUUM INTO '${escaped}'`);

        const prefix = `${DATABASE_FILE}.auto-`;

        const backups = readdirSync(dirname(DATABASE_FILE))
            .filter(file => file.startsWith(prefix.split("/").pop()))
            .sort();

        while (backups.length > 48) {
            const oldest = backups.shift();
            rmSync(join(dirname(DATABASE_FILE), oldest), { force: true });
        }

        return name;
    }
}

export default new Accounts();
