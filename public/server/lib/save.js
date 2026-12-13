import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { listRooms } from "./rooms.js";

export function getSavePath() {
    if (typeof Bun !== "undefined" && Bun.env && Bun.env.SAVE_FILE) return Bun.env.SAVE_FILE;
    if (typeof Bun !== "undefined" && Bun.main) {
        return path.join(path.dirname(Bun.main), "..", "..", "saves.json");
    }
    return path.join(process.cwd(), "saves.json");
}

function safeName(username) {
    return String(username || "unknown").toLowerCase().replace(/[^a-z0-9._-]/g, "_");
}

function readSaves() {
    try {
        const p = getSavePath();
        if (!existsSync(p)) return {};
        const data = JSON.parse(readFileSync(p, "utf8"));
        return data && typeof data === "object" ? data : {};
    } catch {
        return {};
    }
}

function writeSaves(data) {
    const p = getSavePath();
    mkdirSync(path.dirname(p), { recursive: true });
    writeFileSync(p, JSON.stringify(data));
}

export function saveClient(client) {
    if (typeof Bun === "undefined") return false;
    if (!client || !client.verified || !client.username || client.username === "unknown") return false;
    try {
        const data = readSaves();
        data[safeName(client.username)] = {
            username: client.username,
            level: client.level,
            xp: client.xp,
            slots: client.slots,
            secondarySlots: client.secondarySlots,
            inventory: client.inventory,
            mobsKilled: client.mobsKilled,
            craftAttempts: client.craftAttempts,
            skills: client.skills,
            spentSP: client.spentSP,
            savedAt: Date.now()
        };
        writeSaves(data);
        return true;
    } catch (e) {
        console.log("save failed for " + client.username + ": " + e.message);
        return false;
    }
}

export function loadClient(client) {
    if (typeof Bun === "undefined") return false;
    if (!client || !client.username || client.username === "unknown") return false;
    try {
        const data = readSaves()[safeName(client.username)];
        if (!data) return false;
        if (typeof data.level === "number") client.level = data.level;
        if (typeof data.xp === "number") client.xp = data.xp;
        if (Array.isArray(data.slots)) client.slots = data.slots;
        if (Array.isArray(data.secondarySlots)) client.secondarySlots = data.secondarySlots;
        if (data.inventory && typeof data.inventory === "object") client.inventory = data.inventory;
        if (data.mobsKilled && typeof data.mobsKilled === "object") client.mobsKilled = data.mobsKilled;
        if (data.craftAttempts && typeof data.craftAttempts === "object") client.craftAttempts = data.craftAttempts;
        if (data.skills && typeof data.skills === "object") client.skills = { ...client.skills, ...data.skills };
        if (typeof data.spentSP === "number") client.spentSP = data.spentSP;
        client.mobsKilledDirty = true;
        client.addXP(0);
        return true;
    } catch (e) {
        console.log("load failed for " + client.username + ": " + e.message);
        return false;
    }
}

export function saveAll() {
    if (typeof Bun === "undefined") return 0;
    let n = 0;
    try {
        const data = readSaves();
        for (const room of listRooms()) {
            for (const client of room.state.clients.values()) {
                if (!client.verified || !client.username || client.username === "unknown") continue;
                data[safeName(client.username)] = {
                    username: client.username,
                    level: client.level,
                    xp: client.xp,
                    slots: client.slots,
                    secondarySlots: client.secondarySlots,
                    inventory: client.inventory,
                    mobsKilled: client.mobsKilled,
                    craftAttempts: client.craftAttempts,
                    skills: client.skills,
                    spentSP: client.spentSP,
                    savedAt: Date.now()
                };
                n++;
            }
        }
        if (n > 0) {
            writeSaves(data);
            console.log("Saved " + n + " player(s).");
        }
    } catch (e) {
        console.log("saveAll failed: " + e.message);
    }
    return n;
}
