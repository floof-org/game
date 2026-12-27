import { BIOME_TYPES, ENTITY_TYPES, GAMEMODES, SIDE_FLAGS } from "../../lib/protocol.js";
import { Terrain, Mob } from "./Entity.js";
import state from "./state.js";
import { isHalloween } from "../../lib/util.js";
import MazeGenerator from "./MazeGenerator.js";
import Pathfinder from "./Pathfinder.js";
import { mobConfigs } from "./config.js";

const oracleConfig = mobConfigs.find(config => config.name === "Oracle");
const assemblerConfig = mobConfigs.find(config => config.name === "Assembler");

const MAP_TYPES = {
    standard: "/server/maps/standard.json",
    antHell: "/server/maps/antHell.json",
    desert: "/server/maps/desert.json",
    pvp: "/server/maps/pvp.json",
    ocean: "/server/maps/ocean.json",
    hell: "/server/maps/hell.json",
    sewers: "/server/maps/sewers.json",
    darkForest: "/server/maps/darkForest.json",
    allMobs: "/server/maps/allMobs.json",
    sleepyMaze: "/server/maps/sleepyMaze.json",
    sleepyMazeOmega: "/server/maps/sleepyMazeOmega.json",
    aMaze: "/server/maps/aMaze.json",
    tundra: "/server/maps/tundra.json",
    crypt: "/server/maps/crypt_map.json"
};

let mapSrc = MAP_TYPES.standard,
    map = [];

export default async function initTerrain(type) {
    if ((isHalloween && type === BIOME_TYPES.HALLOWEEN) || Math.random() > 1) { // temp disable for now
        map = generateRandomMap(56, 56, false);
    } else {
        switch (type) {
            case BIOME_TYPES.DEFAULT:
                mapSrc = MAP_TYPES.sleepyMazeOmega;
                break;
            case BIOME_TYPES.GARDEN:
                mapSrc = MAP_TYPES.sleepyMaze;
                break;
            case BIOME_TYPES.DESERT:
                mapSrc = MAP_TYPES.desert;
                break;
            case BIOME_TYPES.OCEAN:
                mapSrc = MAP_TYPES.ocean;
                break;
            case BIOME_TYPES.ANT_HELL:
                mapSrc = MAP_TYPES.antHell;
                break;
            case BIOME_TYPES.HELL:
                mapSrc = MAP_TYPES.hell;
                break;
            case BIOME_TYPES.SEWERS:
                mapSrc = MAP_TYPES.sewers;
                break;
            case BIOME_TYPES.DARK_FOREST:
                mapSrc = MAP_TYPES.darkForest;
                break;
            case BIOME_TYPES.TUNDRA:
                mapSrc = MAP_TYPES.tundra;
                break;
            case BIOME_TYPES.CRYPT:
                mapSrc = MAP_TYPES.crypt;
                break;
            default:
                throw new Error("Invalid biome type");
        }

        if (state.gamemode === GAMEMODES.MAZE && type === BIOME_TYPES.DESERT) {
            mapSrc = MAP_TYPES.aMaze;
        }

        if (typeof mapSrc === "string") {
            const mapName = mapSrc.split("/").pop();
            const script = process.argv?.[1] ?? "";
            const localDir = script.includes("build/server/")
                ? script.slice(0, script.indexOf("build/server/"))
                : process.cwd() + "/";

            const localFile = Bun.file(`${localDir}build/server/maps/${mapName}`);

            if (await localFile.exists()) {
                map = await localFile.json();
            } else {
                map = await (await fetch(mapSrc)).json();
            }
        } else {
            map = mapSrc;
        }

        console.log(`Map loaded: ${mapSrc} (${map.width}x${map.height}, ${map.cells.length} cells)`);
    }

    globalThis._MAP_CELLS = map.cells;

    // O(1) lookup index over cells, built once at load. The JSON map format on disk
    // is unchanged; this only adds an in-memory structure derived from it.
    const cellLookup = new Map();

    for (let i = 0; i < map.cells.length; i++) {
        const c = map.cells[i];
        cellLookup.set(c.y * map.width + c.x, c);
    }

    state.mapCellLookup = cellLookup;

    // Flat solid grid used by line-of-sight checks. type 0 is a wall, every
    // other cell is walkable. Building it once keeps hasLineOfSight O(cells
    // crossed) instead of a Map lookup per step.
    const solid = new Uint8Array(map.width * map.height);

    for (let i = 0; i < map.cells.length; i++) {
        const c = map.cells[i];

        if (c.type === 0) {
            solid[c.y * map.width + c.x] = 1;
        }
    }

    state.mapSolid = solid;

    const generator = {
        width: map.width,
        height: map.height,
        mobSpawners: map.mobSpawners,
        maxRarity: map.maxRarity,
        cells: map.cells,
        get: (x, y) => cellLookup.get(y * map.width + x) ?? null
    };

    state.terrainGridWidth = generator.width;
    state.terrainGridHeight = generator.height;
    state.maxTerrainRarity = map.maxRarity ?? 11;

    const size = state.width / state.terrainGridWidth / 2;

    const spawns = {
        [ENTITY_TYPES.PLAYER]: [],
        [ENTITY_TYPES.MOB]: []
    };

    for (let i = 0; i < generator.width; i++) {
        for (let j = 0; j < generator.height; j++) {
            if (generator.get(i, j).type === 0) {
                let top = j <= 0 || generator.get(i, j - 1).type === 0,
                    right = i >= generator.width - 1 || generator.get(i + 1, j).type === 0,
                    bottom = j >= generator.height - 1 || generator.get(i, j + 1).type === 0,
                    left = i <= 0 || generator.get(i - 1, j).type === 0;

                let flags = 0;

                if (!top) {
                    flags |= SIDE_FLAGS.TOP;
                }

                if (!right) {
                    flags |= SIDE_FLAGS.RIGHT;
                }

                if (!bottom) {
                    flags |= SIDE_FLAGS.BOTTOM;
                }

                if (!left) {
                    flags |= SIDE_FLAGS.LEFT;
                }

                const blockType = generator.get(i, j).blockType ?? 0;

                const object = new Terrain(
                    state,
                    {
                        x: (i - state.terrainGridWidth / 2 + .5) * size * 2,
                        y: (j - state.terrainGridHeight / 2 + .5) * size * 2
                    },
                    size,
                    flags,
                    blockType
                );

                object.gridX = i;
                object.gridY = j;

                // Allow mobs to spawn on non-collidable terrain
                if (blockType === 1 || blockType === 4) {
                    spawns[ENTITY_TYPES.MOB].push({
                        x: ((i + .5) / state.terrainGridWidth) - .5,
                        y: ((j + .5) / state.terrainGridHeight) - .5,
                        rarity: Math.round((generator.get(i, j).score ?? 0) * generator.maxRarity)
                    });
                }
            } else {
                const spawn = {
                    x: ((i + .5) / state.terrainGridWidth) - .5,
                    y: ((j + .5) / state.terrainGridHeight) - .5,
                    // spawn cells may be unscored (type 1/2): default to 0 instead of NaN,
                    // otherwise a NaN rarity poisons spawn-picking near those cells.
                    rarity: Math.round((generator.get(i, j).score ?? 0) * generator.maxRarity)
                };

                spawns[ENTITY_TYPES[generator.get(i, j).type === 1 || generator.get(i, j).type === 2 ? "PLAYER" : "MOB"]].push(spawn);
                state.maxMapDistFromSpawn = Math.max(state.maxMapDistFromSpawn, spawn.dist);
            }
        }
    }

    if (
        state.gamemode === GAMEMODES.MAZE &&
        state.biome === BIOME_TYPES.TUNDRA
    ) {
        const oracleCell = generator.get(218, 112);

        if (!oracleCell) {
            console.log("[Oracle] ERROR: Cell does not exist");
        } else if (!oracleConfig) {
            console.log("[Oracle] ERROR: Oracle config is undefined");
        } else {
            const oraclePosition = {
                x: (218 - state.terrainGridWidth / 2 + 0.5) * size * 2,
                y: (112 - state.terrainGridHeight / 2 + 0.5) * size * 2
            };

            const createOracle = () => {
                const oracle = new Mob(oraclePosition);
                oracle._invencibility = true;
                oracle.define(oracleConfig, 0);
                oracle.team = 0;
                oracle.pushability = 0;
                oracle.size *= 3;

                // Recreate the Oracle whenever this one somehow dies (/killall)
                oracle.deathEvent = createOracle;

                return oracle;
            };

            createOracle();
        }
    }

    if (
        state.gamemode === GAMEMODES.MAZE &&
        state.biome === BIOME_TYPES.DESERT
    ) {
        // Top-middle, then clockwise around the outer formations.
        // Coordinates represent the top-left cell of each 2x2 formation.
        const assemblerLocations = [
            { x: 53, y: 142, rarity: 0 },  // Top middle
            { x: 38, y: 148, rarity: 1 },  // Top left
            { x: 68, y: 148, rarity: 2 },  // Top right
            { x: 24, y: 161, rarity: 3 },  // Left upper
            { x: 82, y: 161, rarity: 4 },  // Right upper
            { x: 24, y: 180, rarity: 5 },  // Left lower
            { x: 82, y: 180, rarity: 6 },  // Right lower
            { x: 38, y: 193, rarity: 7 },  // Bottom left
            { x: 69, y: 193, rarity: 8 },  // Bottom right
            { x: 53, y: 198, rarity: 9 },  // Bottom middle
            { x: 53, y: 170, rarity: 10 }  // Center
        ];

        if (!assemblerConfig) {
            console.log("[Assembler] ERROR: Assembler config is undefined");
        } else {
            for (const location of assemblerLocations) {
                const { x, y, rarity } = location;

                // Verify all four cells belong to this 2x2 formation.
                const valid = [
                    generator.get(x, y),
                    generator.get(x + 1, y),
                    generator.get(x, y + 1),
                    generator.get(x + 1, y + 1)
                ].every(cell => cell?.blockType === 6);

                if (!valid) {
                    console.log(`[Assembler] ERROR: Invalid 2x2 formation at (${x}, ${y})`);
                    continue;
                }

                // Exact center of the 2x2 formation.
                const position = {
                    x: (x + 1 - state.terrainGridWidth / 2) * size * 2,
                    y: (y + 1 - state.terrainGridHeight / 2) * size * 2
                };

                const createAssembler = () => {
                    const assembler = new Mob(position);
                    assembler._invencibility = true;
                    assembler.define(assemblerConfig, rarity);
                    assembler.team = 0;
                    assembler.pushability = 0;
                    assembler.size *= 5;

                    // Recreate the Assembler whenever it somehow dies (/killall)
                    assembler.deathEvent = createAssembler;

                    return assembler;
                };

                createAssembler();
            }

            // Refresh all Assemblers every hour with fresh recipes
            setInterval(() => {
                for (const assembler of [...state.entities.values()]) {
                    if (
                        assembler.type !== ENTITY_TYPES.MOB ||
                        assembler.config?.name !== "Assembler" ||
                        assembler.rarity < 0
                    ) continue;

                    assembler.adminKilled = true;
                    assembler.destroy();
                }

                state.clients.forEach(client => {
                    if (client?.verified) {
                        client.systemMessage("All Assemblers have been refreshed.", "#aed8ff");
                    }
                });
            }, 60 * 60 * 1000);
        }
    }

    state.mapSpawns = spawns;
    state.mapData = map;

    state.updateTerrain();
}

function generateRandomMap(width, height, enclose = false) {
    const maze = new MazeGenerator(width, height);
    maze.spacing = 4;
    maze.gridChance = 1;
    maze.toPlaceAmount = .425;
    maze.maxNeighbors = 4;
    maze.maxDiagonalNeighbors = 2;
    maze.removeSingles = true;
    maze.removeBlocks = false;

    maze.generate();

    if (enclose) {
        for (let i = 0; i < width; i++) {
            maze.set(i, 0, 1);
            maze.set(i, height - 1, 1);
        }

        for (let i = 0; i < height; i++) {
            maze.set(0, i, 1);
            maze.set(width - 1, i, 1);
        }
    }

    let spawnX = 0, spawnY = 0;

    do {
        spawnX = Math.floor(Math.random() * width);
        spawnY = Math.floor(Math.random() * height);
    } while (maze.get(spawnX, spawnY) !== 0);

    maze.set(spawnX, spawnY, 2);

    const finder = new Pathfinder(maze);
    let maxLength = 0;

    for (let x = 0; x < maze.width; x++) {
        for (let y = 0; y < maze.height; y++) {
            if (maze.get(x, y) === 0) {
                const path = finder.findPath(spawnX, spawnY, x, y);

                maze.set(x, y, path.length + 10);
                maxLength = Math.max(maxLength, path.length);
            }
        }
    }

    for (let x = 0; x < maze.width; x++) {
        for (let y = 0; y < maze.height; y++) {
            if (maze.get(x, y) > 10) {
                maze.set(x, y, Math.floor((maze.get(x, y) - 10) / maxLength * 9) + 3);
            }
        }
    }

    return maze.to2DArray();
}