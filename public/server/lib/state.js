import { CLIENT_BOUND, ENTITY_TYPES, GAMEMODES, ROUTER_PACKET_TYPES, Writer, tiers } from "../../lib/protocol.js";
import { quickDiff } from "../../lib/util.js";
import SpatialHashGrid from "./SpatialHashGrid.js";

// Zone coords work on a [-1, 1] scale with [0, 0] being the center of the map
export class Zone {
    constructor(x1, y1, x2, y2, color = "#FFFFFF") {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.color = color;

        this.isSpawnpoint = false;
    }
}

export function qualifiesForEthereal(client) {
    const inventory = client?.inventory ?? {};
    let supers = 0;
    for (const id in inventory.Super ?? {}) supers += inventory.Super[id] ?? 0;
    if (supers >= 20) return true;
    for (const name of ["Unique", "Ethereal", "Primordial", "Abyssal"]) {
        for (const id in inventory[name] ?? {}) {
            if ((inventory[name][id] ?? 0) >= 1) return true;
        }
    }
    return false;
}

export function createState(options = {}) {
const state = {
        /** @type {import("./Router.js").default} */
        router: null,
        squads: new Map(),
        width: 64 * 32,
        height: 64 * 32,
        isRadial: false,
        isLineMap: false,
        biome: 0,

        announceRarity: 9,

        gamemode: GAMEMODES.FFA,
        useCraftingProtocol: false,

        isTDM: false,
        teamCount: 2,
        isWaves: false,
        currentWave: 0,
        mobsExpire: false,

        dynamicRoom: true,

        teamMinimaps: [],

        random: () => {
            if (state.isRadial) {
                const angle = Math.random() * Math.PI * 2;
                const radius = Math.random() * state.width / 2;

                return {
                    x: Math.cos(angle) * radius,
                    y: Math.sin(angle) * radius
                };
            }

            return {
                x: -state.width / 2 + Math.random() * state.width,
                y: -state.height / 2 + Math.random() * state.height
            };
        },

        mapSpawns: null,
        maxMapDistFromSpawn: 0,
        mapData: [],

        mapBasedSpawn(type, client) {
            if (state.mapSpawns == null || state.mapSpawns[type] == null) {
                return state.random();
            }

            let spawns = state.mapSpawns[type];

            if (type == ENTITY_TYPES.PLAYER) {
                let highestSpawnRarity = 0
                spawns = spawns.filter((spawn) => {
                    if (spawn.rarity <= client.highestRarity) {
                        return true
                    }
                })

                spawns.forEach((data) => {
                    highestSpawnRarity = Math.max(data.rarity, highestSpawnRarity)
                })

                spawns = spawns.filter((data) => {
                    if (data.rarity >= highestSpawnRarity) return true
                })
            }

            if (spawns.length === 0) {
                return state.random();
            }

            const spawn = spawns[Math.floor(Math.random() * spawns.length)];

            return {
                x: spawn.x * state.width,
                y: spawn.y * state.height,
                rarity: spawn.rarity
            }
        },

        clearOfPlayers: (x, y, extra = 0) => {
            let clear = true;
            state.clients.forEach(c => {
                if (!c.body) return;
                const dx = c.body.x - x;
                const dy = c.body.y - y;
                const need = c.body.size + extra + 256;
                if (dx * dx + dy * dy < need * need) clear = false;
            });
            return clear;
        },

        raycastBlocked: (x1, y1, x2, y2) => {
            const dist = Math.hypot(x2 - x1, y2 - y1);
            const steps = Math.ceil(dist / 16);
            for (let i = 1; i < steps; i++) {
                const x = x1 + (x2 - x1) * i / steps;
                const y = y1 + (y2 - y1) * i / steps;
                let blocked = false;
                state.terrainSpatialHash.retrieve({
                    _AABB: { x1: x - state.width / state.terrainGridWidth / 2 - 1, y1: y - state.width / state.terrainGridWidth / 2 - 1, x2: x + state.width / state.terrainGridWidth / 2 + 1, y2: y + state.width / state.terrainGridWidth / 2 + 1 }
                }).forEach(terrain => {
                    if (terrain.polygon.circleIntersects(x, y, 1)) blocked = true;
                });
                if (blocked) return true;
            }
            return false;
        },

        isValidMapSpawn: (x, y) => {
            if (!state.mapData.cells || state.mapData.cells.length === 0) {
                return true;
            }

            const gridX = Math.floor((x + state.width / 2) / state.width * state.terrainGridWidth);
            const gridY = Math.floor((y + state.height / 2) / state.height * state.terrainGridHeight);

            if (gridX < 0 || gridX >= state.terrainGridWidth || gridY < 0 || gridY >= state.terrainGridHeight) {
                return false;
            }

            return state.mapDataAt(x, y)?.type !== 0;
        },

        mapDataAt: (x, y) => {
            const gridX = Math.floor((x + state.width / 2) / state.width * state.terrainGridWidth);
            const gridY = Math.floor((y + state.height / 2) / state.height * state.terrainGridHeight);

            if (gridX < 0 || gridX >= state.terrainGridWidth || gridY < 0 || gridY >= state.terrainGridHeight) {
                return null;
            }

            return state.mapCellLookup?.get(gridY * state.terrainGridWidth + gridX) ?? null;
        },

        mapSpawnClosestTo: (x, y) => {
            if (state.mapData.length === 0) {
                return state.random();
            }

            x /= state.width;
            y /= state.height;

            let closest,
                closestDist = Infinity;

            for (const type in state.mapSpawns) {
                const spawns = state.mapSpawns[type];

                for (const spawn of spawns) {
                    const dist = quickDiff(spawn, { x, y });

                    if (dist < closestDist) {
                        closest = spawn;
                        closestDist = dist;
                    }
                }
            }

            return closest;
        },

        getPlayerSpawn: client => {
            if (!state.isLineMap) {
                let pos = state.mapBasedSpawn(ENTITY_TYPES.PLAYER, client);

                return pos;
            }

            return {
                x: Math.max(-state.width / 2 + 25, Math.min(state.width / 2 - 25, -state.width / 2 + Math.min(client.level / 50, 1) * state.width / 1.5 + (Math.random() - .5) * 64)),
                y: -state.height / 2 + Math.random() * state.height
            };
        },

        etherealAllowedNear: (x, y, radius = 2048) => {
            let allowed = false;
            state.clients.forEach(c => {
                if (allowed || !c.body || !qualifiesForEthereal(c)) return;
                const dx = c.body.x - x;
                const dy = c.body.y - y;
                if (dx * dx + dy * dy <= radius * radius) allowed = true;
            });
            return allowed;
        },

        spawnNearPlayer: config => {
            const bodies = [];

            state.clients.forEach(c => {
                if (c.body) {
                    bodies.push({
                        highestRarity: c.highestRarity,
                        qualifies: qualifiesForEthereal(c),
                        x: c.body.x,
                        y: c.body.y,
                        size: c.body.size
                    });
                }
            });

            if (bodies.length === 0) {
                return {
                    position: state.mapBasedSpawn(ENTITY_TYPES.MOB),
                    rarity: Math.random() * 3 | 0
                };
            }

            const body = bodies[Math.floor(Math.random() * bodies.length)];

            const rollRarityAt = (x, y) => {
                const cell = state.mapDataAt(x, y);
                const score = (cell?.score ?? 0) * 70;
                const mean = Math.min(7, score / 60 * 7);
                const sd = 0.6 - 0.3 * (score / 70);
                let u = 0, v = 0;
                while (u === 0) u = Math.random();
                while (v === 0) v = Math.random();
                const gauss = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
                let r = Math.round(mean + gauss * sd);
                r = Math.max(0, Math.min(7, r));
                if (r === 6 && Math.random() > 0.97) r++;
                if (r === 7 && Math.random() > 0.92) r++;
                if (r === 8 && Math.random() < 0.05) r++;
                if (r === 9 && Math.random() < 0.2) r++;
                if (r === 10 && Math.random() < 0.2) r++;
                if (!bodies.some(b => b.qualifies && (b.x - x) ** 2 + (b.y - y) ** 2 <= 2048 ** 2)) r = Math.min(r, 8);
                return r;
            };

            let position,
                k = 0,
                minDist = body.size + 512,
                distLength = 512 + 128,
                isGood = false,
                rarity = 0,
                bestPosition = null,
                bestRarity = 0,
                bestGap = -Infinity;

            do {
                const angle = Math.random() * Math.PI * 2;
                const dist = minDist + Math.random() * distLength;

                position = {
                    x: body.x + Math.cos(angle) * dist,
                    y: body.y + Math.sin(angle) * dist
                };

                if (!state.isValidMapSpawn(position.x, position.y)) {
                    continue;
                }

                if (state.raycastBlocked(body.x, body.y, position.x, position.y)) {
                    continue;
                }

                rarity = rollRarityAt(position.x, position.y);
                const mobSize = config.tiers[rarity].size;

                let gap = Infinity;
                for (const b of bodies) {
                    const dx = b.x - position.x;
                    const dy = b.y - position.y;
                    gap = Math.min(gap, Math.sqrt(dx * dx + dy * dy) - b.size - mobSize);
                }

                if (gap > bestGap) {
                    bestGap = gap;
                    bestPosition = position;
                    bestRarity = rarity;
                }

                if (gap <= 256) {
                    continue;
                }

                const retrieved = state.spatialHash.retrieve({
                    _AABB: {
                        x1: position.x - mobSize,
                        y1: position.y - mobSize,
                        x2: position.x + mobSize,
                        y2: position.y + mobSize
                    }
                }).length;

                if (retrieved === 0) {
                    isGood = true;
                    break;
                }
            } while (++k < 100);

            if (!isGood) {
                position = bestPosition;
                rarity = bestRarity;
                if (!position) {
                    for (let i = 0; i < 100 && !position; i++) {
                        const angle = Math.random() * Math.PI * 2;
                        const dist = body.size + 300 + Math.random() * 512;
                        const candidate = {
                            x: body.x + Math.cos(angle) * dist,
                            y: body.y + Math.sin(angle) * dist
                        };
                        if (state.isValidMapSpawn(candidate.x, candidate.y) && !state.raycastBlocked(body.x, body.y, candidate.x, candidate.y)) {
                            position = candidate;
                            rarity = rollRarityAt(candidate.x, candidate.y);
                        }
                    }
                    position ??= { x: body.x, y: body.y };
                }
            }

            return {
                position: position,
                rarity: rarity,
                tile: state.mapDataAt(position.x, position.y)
            };
        },

        lineMapMobSpawn: config => {
            const bodies = [];

            state.clients.forEach(c => {
                if (c.body) {
                    bodies.push({
                        highestRarity: c.highestRarity,
                        x: c.body.x,
                        y: c.body.y,
                        size: c.body.size
                    });
                }
            });

            if (bodies.length === 0) {
                const pos = state.random();
                pos.x = Math.max(-state.width / 2 + 25, Math.min(-25, pos.x));
                return {
                    position: pos,
                    rarity: Math.min(8, Math.max(0, Math.floor((pos.x + state.width / 2) / state.width * 10 + (Math.random() - .5) * 2)))
                };
            }

            const body = bodies[Math.floor(Math.random() * bodies.length)];
            let rarity = Math.min(8, body.highestRarity + (Math.random() > .8), Math.max(0, Math.floor((body.x + state.width / 2) / state.width * 10 + (Math.random() - .5) * 2)));

            let x = 0,
                y = 0,
                k = 0,
                bestX = body.x,
                bestY = body.y,
                bestRarity = rarity,
                bestGap = -Infinity;

            do {
                const angle = Math.random() * Math.PI * 2;
                const dist = 512 + config.tiers[rarity].size + Math.random() * 1024;
                x = body.x + Math.cos(angle) * dist;
                y = body.y + Math.sin(angle) * dist;

                x = Math.max(-state.width / 2 + 25, Math.min(state.width / 2 - 25, x));
                y = Math.max(-state.height / 2 + 25, Math.min(state.height / 2 - 25, y));

                if (state.raycastBlocked(body.x, body.y, x, y)) {
                    continue;
                }

                let gap = Infinity;
                for (const b of bodies) {
                    const dx = b.x - x;
                    const dy = b.y - y;
                    gap = Math.min(gap, Math.sqrt(dx * dx + dy * dy) - b.size - config.tiers[rarity].size);
                }

                if (gap > bestGap) {
                    bestGap = gap;
                    bestX = x;
                    bestY = y;
                    bestRarity = rarity;
                }

                if (gap > 256) {
                    break;
                }

                if (k > 0 && k % 10 === 9) {
                    rarity = Math.max(0, rarity - 1);
                }
            } while (k++ < 100);

            return {
                position: { x: bestX, y: bestY },
                rarity: bestRarity
            };
        },

        spatialHash: new SpatialHashGrid(),
        viewsSpatialHash: new SpatialHashGrid(),
        terrainSpatialHash: new SpatialHashGrid(),

        /** @type {Map<number, {x:number,y:number,type?:number,score?:number}>|null} */
        mapCellLookup: null,

        /** @type {Map<number, import("./Entity.js").Entity>} */
        entities: new Map(),

        /** @type {Map<number, import("./Entity.js").Drop>} */
        drops: new Map(),

        /** @type {Map<number, import("./Client.js").default>} */
        clients: new Map(),

        /** @type {Map<number, import("./Entity.js").Pentagram>} */
        pentagrams: new Map(),

        /** @type {Map<number, import("./Entity.js").Lightning>} */
        lightning: new Map(),

        /** @type {Map<number, import("./Entity.js").Terrain>} */
        terrain: new Map(),
        terrainGridWidth: 0,
        terrainGridHeight: 0,
        maxMobs: 6,
        livingMobCount: 0,
        aliveMobs: [],
        alivePlayers: [],
        playerCount: 0,
        inventory: Object.fromEntries(tiers.map(tier => [tier.name, {}])),
        secretKey: crypto.getRandomValues(new Uint8Array(32)).join(""),

        /** @type {Zone[]} */
        zones: [],

        lag: {
            fps: 20,
            mspt: 0,

            ticks: 0,
            totalTime: 0
        },

        updateTerrain: () => {
            state.terrainSpatialHash.clear();
            SpatialHashGrid.configure(state.width, state.height);
            state.terrain.forEach(terrain => {
                terrain._AABB = { x1: terrain.x, y1: terrain.y, x2: terrain.x, y2: terrain.y };
                state.terrainSpatialHash.insert(terrain);
            });
        },

        sendTerrain: id => {
            const writer = new Writer(true);
            writer.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
            writer.setUint16(id > 0 ? id : 0);
            writer.setUint8(CLIENT_BOUND.TERRAIN);

            writer.setUint32(state.terrainGridWidth);
            writer.setUint32(state.terrainGridHeight);

            writer.setUint32(state.terrain.size);
            state.terrain.forEach(terrain => {
                writer.setInt32(terrain.gridX);
                writer.setInt32(terrain.gridY);
                writer.setUint8(terrain.type[0]);
                writer.setUint8(terrain.type[1]);
            });

            state.router.postMessage(writer.build());
        },

        mobTable: null
    };

    if (state.inventory) tiers.forEach(tier => {
        state.inventory[tier.name] = {};
    });

    Object.assign(state, options);

    return state;
}

export default createState();
