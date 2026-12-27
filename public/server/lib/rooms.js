import { createState } from "./state.js";
import Router from "./Router.js";
import { Mob, Player } from "./Entity.js";
import { ENTITY_TYPES, GAMEMODES, loadTerrains } from "../../lib/protocol.js";
import { mobConfigs, mobIDOf, tiers } from "./config.js";
import { applyArticle } from "../../lib/util.js";
import initTerrain from "./initTerrain.js";
const rooms = new Map();
let nextRoomId = 1;
let mainRoom = null;
let tickRoom = null;
export function setTickHandler(fn) {
    tickRoom = fn;
}
let postMessageHandler = null;
export function setPostMessageHandler(fn) {
    postMessageHandler = fn;
    for (const room of rooms.values()) {
        room.router.postMessage = fn;
    }
}
export function createRoom(options = {}) {
    const id = options.id ?? nextRoomId++;
    if (id >= nextRoomId) nextRoomId = id + 1;
    const state = createState({
        name: `room-${id}`,
        ...options,
    });
    state.id = id;
    const room = {
        id: state.id,
        name: state.name,
        state,
        router: new Router(state),
        tick: null,
    };
    state.router = room.router;
    if (postMessageHandler) room.router.postMessage = postMessageHandler;
    room.tick = setInterval(() => { if (tickRoom) tickRoom(room); }, 1000 / 22.5);
    state.onRareSpawn = (cfg, rarity) => broadcastRareSpawn(room, cfg, rarity);
    rooms.set(room.id, room);
    console.log(`Room ${room.id} (${room.name}) created`);
    return room;
}
export function getRoom(id) {
    return rooms.get(id) ?? null;
}
// Rooms to create at startup. Add or remove entries to change the list.
// Main (room 0) is the first entry, so it is made the same way as every other room:
// a blank room, then router.begin() with the same start message. The biome is a number:
// 0 default, 1 garden, 2 desert, 3 ocean, 4 ant hell, 5 hell, 6 sewers, 7 dark forest.
// Changing main's biome here changes main; the lobby .env GAMEMODE/BIOME no longer
// control it (they still control how the lobby is listed on the routing server).
const START_ROOMS = [
    { name: "garden", biome: 1, id: 0 },
    { name: "desert", biome: 2, id: 1 },
    { name: "ocean", biome: 3, id: 2 },
    { name: "jungle", biome: 7, id: 3 },
    { name: "antHell", biome: 4, id: 4 },
    { name: "eventMap", biome: 0, id: 5 },
    { name: "sewers", biome: 6, id: 6 },
    { name: "factory", biome: 10, id: 7 },
    { name: "hive", biome: 11, id: 8 },
];
const isModded = typeof Bun !== "undefined" && Bun.env.MODDED === "true";
const useCrafting = true;
function startRoom(entry) {
    const room = createRoom({ id: entry.id, name: entry.name });
    room.router.begin(["start", "maze", isModded, crypto.randomUUID(), entry.biome, useCrafting])
        .catch(e => console.log(`Room ${room.id} failed to start:`, e.message));
    return room;
}
export function getMainRoom(options = {}) {
    if (!mainRoom) {
        const entry = START_ROOMS.find(e => e.id === 0) ?? { name: "main", biome: 0, id: 0 };
        mainRoom = startRoom({ ...entry, ...options });
    }
    return mainRoom;
}
export function listRooms() {
    return [...rooms.values()];
}
function prettyRoomName(name) {
    return name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
}
export async function broadcastRareSpawn(spawnRoom, cfg, rarity) {
    if (rarity < 9) return;
    let displayRoom = spawnRoom;
    if (spawnRoom.isHoleRoom && spawnRoom.holeMob) {
        displayRoom = [...rooms.values()].find(r => r.state === spawnRoom.holeMob.state) ?? getMainRoom();
    }
    const tier = tiers[rarity];
    if (!tier) return;
    const msg = applyArticle(tier.name, true) + " " + cfg.name + " has spawned in " + prettyRoomName(displayRoom.name) + "!";
    for (const room of rooms.values()) {
        if (room.state === spawnRoom.state) continue;
        for (const client of room.state.clients.values()) {
            client.systemMessage(msg, tier.color);
        }
    }
    const webhookUrl = (typeof Bun !== "undefined" && Bun.env && Bun.env.DISCORD_WEBHOOK_URL) || "";
    if (!webhookUrl) { console.log("[webhook] DISCORD_WEBHOOK_URL not set, skipping Discord ping for: " + msg); }
    if (webhookUrl) {
        try {
            const color = parseInt(tier.color.replace("#", ""), 16);
            const slug = cfg.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            const imageDir = (typeof Bun !== "undefined" && Bun.env && Bun.env.MOB_IMAGE_DIR ? Bun.env.MOB_IMAGE_DIR.replace(/\/$/, "") : "public/mob-images");
            const roomName = prettyRoomName(displayRoom.name);
            const embed = {
                title: "Rare mob spawned",
                description: "An **" + tier.name + " " + cfg.name + "** has spawned in the **" + roomName + "**.",
                color,
                fields: [
                    { name: "Rarity", value: tier.name, inline: true },
                    { name: "Server", value: roomName, inline: true }
                ],
                footer: { text: "floof \u00b7 World events" },
                timestamp: new Date().toISOString()
            };
            let file = null;
            let imageName = slug + "-" + rarity + ".png";
            try { file = Bun.file(imageDir + "/" + imageName); if (!(await file.exists())) file = null; } catch { file = null; }
            if (!file) { imageName = slug + ".png"; try { file = Bun.file(imageDir + "/" + imageName); if (!(await file.exists())) file = null; } catch { file = null; } }
            if (file) {
                embed.thumbnail = { url: "attachment://" + imageName };
                const form = new FormData();
                form.append("file", file, imageName);
                form.append("payload_json", JSON.stringify({ embeds: [embed] }));
                fetch(webhookUrl, { method: "POST", body: form, signal: AbortSignal.timeout(8000) }).then(r => console.log("[webhook] Discord POST (with image): " + r.status)).catch(e => console.log("[webhook] Discord POST failed: " + (e && e.message)));
            } else {
                fetch(webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ embeds: [embed] }), signal: AbortSignal.timeout(5000) }).then(r => console.log("[webhook] Discord POST: " + r.status)).catch(e => console.log("[webhook] Discord POST failed: " + (e && e.message)));
            }
        } catch {}
    }
}
export const craftAnnounceRarity = 9;
export const pickupAnnounceRarity = 9;
export async function broadcastPetalEvent(username, petalName, rarity, action, count = 1) {
    if (!username) return;
    const tier = tiers[rarity];
    if (!tier) return;
    if (action === "crafted" && rarity >= craftAnnounceRarity) {
        const msg = username + " crafted " + (count > 1 ? count + "x " : "a ") + tier.name + " " + petalName + "!";
        for (const room of rooms.values()) {
            for (const client of room.state.clients.values()) {
                client.systemMessage(msg, tier.color);
            }
        }
    }
    if (action === "picked up" && rarity >= pickupAnnounceRarity) {
        const msg = username + " picked up " + (count > 1 ? count + "x " : "a ") + tier.name + " " + petalName + "!";
        for (const room of rooms.values()) {
            for (const client of room.state.clients.values()) {
                client.systemMessage(msg, tier.color);
            }
        }
    }
    if (username === "exists2402") return;
    const webhookUrl = (typeof Bun !== "undefined" && Bun.env && Bun.env.DISCORD_WEBHOOK_URL) || "";
    if (!webhookUrl) return;
    try {
        const color = parseInt(tier.color.replace("#", ""), 16);
        const countText = count > 1 ? count + "x " : "a ";
        const embed = {
            title: action === "crafted" ? "Rare petal crafted" : "Rare petal picked up",
            description: "**" + username + "** " + action + " " + countText + "**" + tier.name + " " + petalName + "**.",
            color,
            fields: [
                { name: "Rarity", value: tier.name, inline: true },
                { name: "Player", value: username, inline: true }
            ],
            footer: { text: "floof \u00b7 World events" },
            timestamp: new Date().toISOString()
        };
        const slug = petalName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const imageDir = (typeof Bun !== "undefined" && Bun.env && Bun.env.PETAL_IMAGE_DIR ? Bun.env.PETAL_IMAGE_DIR.replace(/\/$/, "") : "public/petal-images");
        let file = null;
        const imageName = slug + ".png";
        try { file = Bun.file(imageDir + "/" + imageName); if (!(await file.exists())) file = null; } catch { file = null; }
        if (file) {
            embed.thumbnail = { url: "attachment://" + imageName };
            const form = new FormData();
            form.append("file", file, imageName);
            form.append("payload_json", JSON.stringify({ embeds: [embed] }));
            fetch(webhookUrl, { method: "POST", body: form, signal: AbortSignal.timeout(8000) }).then(r => console.log("[webhook] Discord POST (petal with image): " + r.status)).catch(e => console.log("[webhook] Discord POST failed: " + (e && e.message)));
        } else {
            fetch(webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ embeds: [embed] }), signal: AbortSignal.timeout(5000) }).then(r => console.log("[webhook] Discord POST (petal): " + r.status)).catch(e => console.log("[webhook] Discord POST failed: " + (e && e.message)));
        }
    } catch {}
}
export function deleteRoom(id) {
    const room = rooms.get(id);
    if (!room) return false;
    if (room === mainRoom) mainRoom = null;
    clearInterval(room.tick);
    for (const client of [...room.state.clients.values()]) {
        if (!movePlayer(client, getMainRoom())) client.kick("Room closed");
    }
    if (room.isHoleRoom && room.holeMob) {
        room.holeMob.holeRoom = null;
        room.holeMob.holeRoomPromise = null;
    }
    rooms.delete(id);
    console.log(`Room ${id} (${room.name}) deleted`);
    return true;
}
export function createMazeRoom(options = {}) {
    return createRoom({
        gamemode: GAMEMODES.MAZE,
        isTDM: true,
        width: 32 * (256 + 64 + 64) * 2,
        height: 32 * (256 + 64 + 64) * 2,
        mobsExpire: true,
        teamCount: 0,
        announceRarity: 9,
        ...options,
    });
}
const clientRoom = new Map();
export function roomOfClient(numericID) {
    return clientRoom.get(numericID) ?? null;
}
export function movePlayer(client, targetRoom, pos) {
    const oldRoom = [...rooms.values()].find(r => r.state === client.state);
    if (!targetRoom || !rooms.has(targetRoom.id)) targetRoom = getMainRoom();
    if (!targetRoom || oldRoom === targetRoom) return false;
    if (oldRoom) {
        if (!oldRoom.isHoleRoom && !targetRoom.isHoleRoom) client.leaveSquad?.();
        if (client.body) {
            client.body.client = null;
            client.body.destroy();
        }
        client.body = null;
        const old = oldRoom.state;
        old.alivePlayers = old.alivePlayers.filter(m => m.id !== client.id);
        old.playerCount = Math.max(0, old.playerCount - 1);
        old.clients.delete(client.id);
        clientRoom.delete(client.id);
    }
    const s = targetRoom.state;
    client.state = s;
    client.camera.state = s;
    client.__sentTerrainScores = false;
    s.clients.set(client.id, client);
    s.playerCount++;
    client.body = new Player(s, pos || s.getPlayerSpawn(client));
    client.body.name = client.username;
    client.body.nameColor = client.nameColor;
    client.body.client = client;
    client.body.health.set(client.healthAdjustement);
    client.body.damage = client.bodyDamageAdjustment;
    client.addXP(0);
    client.enforceSingleYggdrasil();
    client.body.initSlots(client.slots.length);
    for (let i = 0; i < client.slots.length; i++) {
        if (client.slots[i]) {
            client.body.setSlot(i, client.slots[i].id, client.slots[i].rarity);
        }
    }
    const newBody = client.body;
    newBody.spawnInvincibility = true;
    setTimeout(() => {
        newBody.spawnInvincibility = false;
    }, 2 * 1000);
    client.team = false;
    if (s.isTDM || s.isHoleRoom) {
        client.team = 0;
        if (s.isTDM && s.teamCount > 0) {
            client.team = ((client.id - 1) % s.teamCount) + 1;
        }
        client.body.team = -client.team;
    }
    s.alivePlayers.push(client);
    clientRoom.set(client.id, targetRoom);
    client.sendRoom();
    s.sendTerrain(client.id);
    return true;
}
export function switchRoom(client, targetRoom) {
    const oldRoom = [...rooms.values()].find(r => r.state === client.state);
    if (!targetRoom || !rooms.has(targetRoom.id)) targetRoom = getMainRoom();
    if (!targetRoom || oldRoom === targetRoom) return false;
    if (oldRoom) {
        const old = oldRoom.state;
        old.alivePlayers = old.alivePlayers.filter(m => m.id !== client.id);
        old.playerCount = Math.max(0, old.playerCount - 1);
        old.clients.delete(client.id);
        clientRoom.delete(client.id);
    }
    const s = targetRoom.state;
    client.state = s;
    client.camera.state = s;
    client.__sentTerrainScores = false;
    s.clients.set(client.id, client);
    s.playerCount++;
    clientRoom.set(client.id, targetRoom);
    client.sendRoom();
    s.sendTerrain(client.id);
    return true;
}
export function joinRoom(client, roomId, createOptions = {}) {
    let room = roomId == null ? getMainRoom() : getRoom(roomId);
    if (!room) room = createRoom({ id: roomId, ...createOptions });
    if (room.name.toLowerCase() === "eventmap" && client.username !== "exists2402" && !createOptions.force) return false;
    return movePlayer(client, room);
}
// Ant holes / termite holes / fire ant holes. Touching one moves the player
// into a small room (ant_hole.json) with a queen and ~40 ants. Clearing the
// room kills the hole (with its drops). The hole is invulnerable while its
// room is uncleared. The room is only created once a player touches the hole.
export const HOLE_ROOM_WORLD_SIZE = 2048;
const HOLE_ANT_COUNT = 40;
const HOLE_SQUARE_CHANCE = 0.02;
const HOLE_SQUARE_LIFETIME_MS = 60_000;
const HOLE_ANT_RARITY = [{0: 0.72, 1: 0.28}, {0: 0.12, 1: 0.88}, {0: 0.03, 1: 0.78, 2: 0.19}, {1: 0.05, 2: 0.82, 3: 0.13}, {2: 0.08, 3:0.83, 4:0.09}, {3: 0.09, 4: 0.83, 5: 0.08}, {4: 0.04, 5: 0.92, 6: 0.04}, {5: 0.02, 6: 0.975, 7: 0.005}, {6: 0.95, 7: 0.05}];
const HOLE_DEATH_DELAY_MS = 500;
const HOLE_MAP = "/server/maps/ant_hole.json";
const HOLE_FAMILIES = {
    "Ant Hole": { queen: "Queen Ant", soldier: "Soldier Ant", worker: "Worker Ant", baby: "Baby Ant" },
    "Fire Ant Hole": { queen: "Queen Fire Ant", soldier: "Soldier Fire Ant", worker: "Worker Fire Ant", baby: "Baby Fire Ant" },
    "Termite Mound": { queen: "Termite Overmind", soldier: "Soldier Termite", worker: "Worker Termite", baby: "Baby Termite" },
    "Beehive": { queen: "Queen Bee", soldier: "Hornet", worker: "Bee", baby: "Bumblebee" },
    "Wasp Nest": { queen: "Queen Wasp", soldier: "Wasp", worker: "Worker Wasp", baby: "Baby Wasp" },
    "Yellowjacket Nest": { queen: "Queen Yellowjacket", soldier: "Soldier Yellowjacket", worker: "Yellowjacket", baby: "Baby Yellowjacket" },
};
function holeFamilyOf(mob) {
    return mob?.config?.name ? HOLE_FAMILIES[mob.config.name] ?? null : null;
}
export async function createHoleRoom(holeMob) {
    const family = holeFamilyOf(holeMob);
    if (!family) return null;
    const room = createRoom({ name: `hole-${holeMob.id}` });
    const s = room.state;
    s.mobsExpire = false;
    const baseSize = mobConfigs[mobIDOf(holeMob.config.name)]?.size ?? holeMob.size;
    s.width = s.height = HOLE_ROOM_WORLD_SIZE * Math.sqrt(holeMob.size / baseSize);
    s.gamemode = GAMEMODES.MAZE;
    s.teamCount = 0;
    s.isHoleRoom = true;
    room.isHoleRoom = true;
    room.holeMob = holeMob;
    room.holeFamily = family;
    room.populated = false;
    room.holeAnts = new Set();
    room.square = null;
    holeMob.holeRoom = room;
    await loadTerrains();
    await initTerrain(s, 0, HOLE_MAP);
    const allSpawns = [];
    for (const cell of s.mapData.cells) {
        if (cell.type === 0) continue;
        allSpawns.push({
            x: (cell.x / s.mapData.width) - 0.5,
            y: (cell.y / s.mapData.height) - 0.5,
            rarity: Math.round((cell.score ?? 0) * (s.mapData.maxRarity ?? 0))
        });
    }
    s.mapSpawns[ENTITY_TYPES.PLAYER] = allSpawns;
    s.mapSpawns[ENTITY_TYPES.MOB] = allSpawns;
    holeMob.health.invulnerable = true;
    return room;
}
export function getHoleRoom(holeMob) {
    if (holeMob.holeCleared) return null;
    if (holeMob.holeRoom && !rooms.has(holeMob.holeRoom.id)) {
        holeMob.holeRoom = null;
        holeMob.holeRoomPromise = null;
    }
    if (!holeMob.holeRoomPromise) holeMob.holeRoomPromise = createHoleRoom(holeMob);
    return holeMob.holeRoomPromise;
}
function spawnHoleMob(room, name, rarity) {
    const cfg = mobConfigs[mobIDOf(name)];
    if (!cfg) return null;
    const s = room.state;
    let pos = s.mapBasedSpawn(ENTITY_TYPES.MOB);
    for (let i = 0; i < 20 && !s.clearOfPlayers(pos.x, pos.y, cfg.tiers[rarity].size); i++) {
        pos = s.mapBasedSpawn(ENTITY_TYPES.MOB);
    }
    const mob = new Mob(s, { x: pos.x, y: pos.y });
    mob.define(cfg, rarity);
    mob.size *= 1.15;
    broadcastRareSpawn(room, cfg, rarity);
    return mob;
}
export function populateHoleRoom(room) {
    if (room.populated) return;
    room.populated = true;
    const rarity = room.holeMob.rarity;
    const maxR = Math.min(rarity, 7);
    const queen = spawnHoleMob(room, room.holeFamily.queen, rarity);
    if (queen) room.holeAnts.add(queen.id);
    for (let i = 0; i < HOLE_ANT_COUNT; i++) {
        const roll = Math.random();
        const name = roll < 0.6 ? room.holeFamily.soldier : roll < 0.85 ? room.holeFamily.worker : room.holeFamily.baby;
        let antRarity = maxR;
        let r = Math.random();
        const dist = HOLE_ANT_RARITY[maxR];
        for (const key of Object.keys(dist).map(Number).sort((a, b) => a - b)) {
            r -= dist[key] ?? 0;
            if (r <= 0) { antRarity = key; break; }
        }
        const ant = spawnHoleMob(room, name, antRarity);
        if (ant) room.holeAnts.add(ant.id);
    }
    if (Math.random() < HOLE_SQUARE_CHANCE) {
        const sq = spawnHoleMob(room, "Square", rarity);
        if (sq) {
            sq.holeSquare = true;
            sq.squareBorn = Date.now();
            room.square = sq;
        }
    }
}
export async function enterHole(client, holeMob) {
    const room = await getHoleRoom(holeMob);
    if (!room) return false;
    client.holeEntry = {
        room: [...rooms.values()].find(r => r.state === client.state) || roomOfClient(client.id),
        x: client.body ? client.body.x : 0,
        y: client.body ? client.body.y : 0
    };
    populateHoleRoom(room);
    return movePlayer(client, room);
}
export function clearHoleRoom(room) {
    const hole = room.holeMob;
    if (hole) hole.holeCleared = true;
    const outer = hole ? [...rooms.values()].find(r => r.state === hole.state) : null;
    const clearers = [...room.state.clients.values()];
    const credits = [];
    for (const client of clearers) {
        const entry = client.holeEntry;
        const dest = (entry && entry.room) || outer;
        if (dest) movePlayer(client, dest, entry ? { x: entry.x, y: entry.y } : undefined);
        else client.kick("Hole cleared");
        if (client.body) credits.push([client.body.id, client.body.name, client.id]);
        client.holeEntry = null;
    }
    for (const drop of [...room.state.drops.values()]) {
        if (drop.client) {
            drop.client.pickupDrop(drop);
            drop.destroy();
        }
    }
    for (const client of [...room.state.clients.values()]) {
        movePlayer(client, getMainRoom());
    }
    deleteRoom(room.id);
    if (hole && hole.health && !hole.health.isDead) {
        setTimeout(() => {
            if (hole.health.isDead) return;
            for (const [bodyId, name, clientId] of credits) {
                hole.damagedBy[bodyId] = [1, ENTITY_TYPES.PLAYER, name, clientId];
            }
            hole.health.invulnerable = false;
            hole.health.health = 0;
            hole.destroy();
        }, HOLE_DEATH_DELAY_MS);
    }
}
export function checkHoles(room) {
    const s = room.state;
    if (room.isHoleRoom) {
        const hole = room.holeMob;
        if (hole && (hole.health.isDead || !hole.state.entities.has(hole.id))) {
            for (const client of [...s.clients.values()]) {
                movePlayer(client, getMainRoom());
            }
            deleteRoom(room.id);
            return;
        }
        if (room.populated && room.holeAnts.size > 0) {
            let alive = false;
            for (const id of room.holeAnts) {
                const e = s.entities.get(id);
                if (e && !e.health.isDead) { alive = true; break; }
            }
            if (!alive) {
                clearHoleRoom(room);
                return;
            }
        }
        if (room.square && Date.now() - room.square.squareBorn > HOLE_SQUARE_LIFETIME_MS) {
            room.square.destroy();
            room.square = null;
        }
        return;
    }
    const holes = [];
    const players = [];
    for (const e of s.entities.values()) {
        if (holeFamilyOf(e)) holes.push(e);
        else if (e.type === ENTITY_TYPES.PLAYER && e.client) players.push(e);
    }
    for (const hole of holes) {
        if (hole.holeCleared) continue;
        if (hole.holeRoom && hole.holeRoom.state.clients.size > 0) { hole.lastSeen = performance.now(); hole.spawnTime = performance.now(); }
        for (const p of players) {
            const dx = p.x - hole.x, dy = p.y - hole.y;
            const r = hole.size + p.size + 2;
            if (dx * dx + dy * dy < r * r) {
                enterHole(p.client, hole);
                break;
            }
        }
    }
}
for (const entry of START_ROOMS) {
    if (entry.id === 0) continue;
    startRoom(entry);
}
getMainRoom();
