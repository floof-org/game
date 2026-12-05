import { createState } from "./state.js";
import Router from "./Router.js";
import { Player } from "./Entity.js";
import { GAMEMODES, loadTerrains } from "../../lib/protocol.js";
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
    { name: "jungle", biome: 7, id: 4 },
    { name: "antHell", biome: 4, id: 3 },
    { name: "eventMap", biome: 0, id: 5 },
];
const isModded = typeof Bun !== "undefined" && Bun.env.MODDED === "true";
const useCrafting = typeof Bun !== "undefined" && Bun.env.CRAFTING === "true";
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
export function deleteRoom(id) {
    const room = rooms.get(id);
    if (!room) return false;
    if (room === mainRoom) mainRoom = null;
    clearInterval(room.tick);
    for (const client of room.state.clients.values()) {
        client.kick("Room closed");
    }
    rooms.delete(id);
    console.log(`Room ${id} (${room.name}) deleted`);
    return true;
}
export function createMazeRoom(options = {}) {
    return createRoom({
        gamemode: GAMEMODES.MAZE,
        isTDM: true,
        width: 32 * (256 + 64 + 64),
        height: 32 * (256 + 64 + 64),
        mobsExpire: true,
        teamCount: 0,
        announceRarity: 30,
        ...options,
    });
}
const clientRoom = new Map();
export function roomOfClient(numericID) {
    return clientRoom.get(numericID) ?? null;
}
export function movePlayer(client, targetRoom) {
    const oldRoom = [...rooms.values()].find(r => r.state === client.state);
    if (!targetRoom || oldRoom === targetRoom) return false;
    if (oldRoom) {
        client.leaveSquad?.();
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
    client.body = new Player(s, s.getPlayerSpawn(client));
    client.body.name = client.username;
    client.body.nameColor = client.nameColor;
    client.body.client = client;
    s.alivePlayers.push(client);
    clientRoom.set(client.id, targetRoom);
    client.sendRoom();
    s.sendTerrain(client.id);
    return true;
}
export function joinRoom(client, roomId, createOptions = {}) {
    let room = roomId == null ? getMainRoom() : getRoom(roomId);
    if (!room) room = createRoom({ id: roomId, ...createOptions });
    return movePlayer(client, room);
}
for (const entry of START_ROOMS) {
    if (entry.id === 0) continue;
    startRoom(entry);
}
getMainRoom();
