import { BIOME_BACKGROUNDS, BIOME_TYPES, GAMEMODES, loadTerrains, Reader } from "../../lib/protocol.js";
import Client from "./Client.js";
import { mobConfigs, mobIDOf } from "./config.js";
import initTerrain from "./initTerrain.js";

globalThis.environmentName ??= "browser";

// Setup shit
function createTable(numTable) {
    const table = [];

    for (const id in numTable) {
        for (let i = 0; i < numTable[id]; i++) {
            table.push(+id);
        }
    }

    return table;
}

function mobTableIntoChances(table) {
    const output = {};

    for (const chance of table) {
        output[chance] = (output[chance] || 0) + 1;
    }

    const chances = [];

    for (const id in output) {
        chances.push({
            id: id,
            chance: output[id] / table.length
        });
    }

    // Highest to lowest, sort as name: chance%
    chances.sort((a, b) => b.chance - a.chance);

    return chances.map(e => mobConfigs[e.id].name + ": " + (e.chance * 100).toFixed(2) + "%").join(", ");
}

function applyBiome(s, int) {
    if (BIOME_BACKGROUNDS[int] == null) {
        throw new Error("Invalid biome");
    }

    s.biome = int;

    const mobTable = {
        [BIOME_TYPES.GARDEN]: createTable({
            [mobIDOf("Ladybug")]: 50,
            [mobIDOf("Bee")]: 50,
            [mobIDOf("Bumblebee")]: 20,
            [mobIDOf("Rock")]: 40,
            [mobIDOf("Hornet")]: 60,
            [mobIDOf("Baby Ant")]: 30,
            [mobIDOf("Worker Ant")]: 40,
            [mobIDOf("Soldier Ant")]: 50,
            [mobIDOf("Spider")]: 40,
            [mobIDOf("Centipede")]: 20,
            [mobIDOf("Ant Hole")]: 3,
            [mobIDOf("Beehive")]: 3,
            [mobIDOf("Dandelion")]: 20,
            [mobIDOf("Bubble")]: 5
        }),
        [BIOME_TYPES.DESERT]: createTable({
            [mobIDOf("Shiny Ladybug")]: 1,
            [mobIDOf("Sandstorm")]: 30,
            [mobIDOf("Scorpion")]: 60,
            [mobIDOf("Beetle")]: 60,
            [mobIDOf("Desert Centipede")]: 30,
            [mobIDOf("Fire Ant Hole")]: 3,
            [mobIDOf("Yellowjacket Nest")]: 3,
            [mobIDOf("Cactus")]: 40
        }),
        [BIOME_TYPES.OCEAN]: createTable({
            [mobIDOf("Jellyfish")]: 497,
            [mobIDOf("Sponge")]: 142,
            [mobIDOf("Bubble")]: 142,
            [mobIDOf("Shell")]: 213,
            [mobIDOf("Starfish")]: 426,
            [mobIDOf("Leech")]: 284,
            [mobIDOf("Crab")]: 284,
            [mobIDOf("Diver Ant")]: 1
        }),
        [BIOME_TYPES.SEWERS]: createTable({
            [mobIDOf("Fly")]: 5,
            [mobIDOf("Moth")]: 4,
            [mobIDOf("Firefly")]: 4,
            [mobIDOf("Maggot")]: 3,
            [mobIDOf("Roach")]: 3,
            [mobIDOf("Spider")]: 3,
            [mobIDOf("Rock")]: 2,
            [mobIDOf("Evil Ladybug")]: 2,
            [mobIDOf("Evil Centipede")]: 1
        }),
        [BIOME_TYPES.ANT_HELL]: createTable({
            [mobIDOf("Baby Ant")]: 5,
            [mobIDOf("Worker Ant")]: 5,
            [mobIDOf("Soldier Ant")]: 5,
            [mobIDOf("Queen Ant")]: 1,
            [mobIDOf("Ant Egg")]: 2,
            [mobIDOf("Baby Fire Ant")]: 5,
            [mobIDOf("Worker Fire Ant")]: 5,
            [mobIDOf("Soldier Fire Ant")]: 5,
            [mobIDOf("Queen Fire Ant")]: 1,
            [mobIDOf("Fire Ant Egg")]: 2,
            [mobIDOf("Baby Termite")]: 5,
            [mobIDOf("Worker Termite")]: 5,
            [mobIDOf("Soldier Termite")]: 5,
            [mobIDOf("Termite Overmind")]: 1,
            [mobIDOf("Termite Egg")]: 2
        }),
        [BIOME_TYPES.HELL]: createTable({
            [mobIDOf("Hell Beetle")]: 25,
            [mobIDOf("Hell Spider")]: 25,
            [mobIDOf("Hell Yellowjacket")]: 20,
            [mobIDOf("Hell Centipede")]: 5,
            [mobIDOf("Demon")]: 2,
            [mobIDOf("Angelic Ladybug")]: 1
        }),
        [BIOME_TYPES.HALLOWEEN]: createTable({
            [mobIDOf("Hell Beetle")]: 5,
            [mobIDOf("Hell Spider")]: 5,
            [mobIDOf("Hell Yellowjacket")]: 5,
            [mobIDOf("Hell Centipede")]: 5,
            [mobIDOf("Spider")]: 5,
            [mobIDOf("Pumpkin")]: 5,
            [mobIDOf("Jack O' Lantern")]: 5,
            [mobIDOf("Spirit")]: 4,
            [mobIDOf("Wilt")]: 3,
            [mobIDOf("Demon")]: 2,
            [mobIDOf("Termite Mound")]: 1
        }),
        [BIOME_TYPES.DARK_FOREST]: createTable({
            [mobIDOf("Evil Centipede")]: 54,
            [mobIDOf("Evil Ladybug")]: 162,
            [mobIDOf("Termite Mound")]: 18,
            [mobIDOf("Wasp Nest")]: 18,
            [mobIDOf("Wasp")]: 576,
            [mobIDOf("Mantis")]: 576,
            [mobIDOf("Bush")]: 162,
            [mobIDOf("Firefly")]: 162,
            [mobIDOf("Leafbug")]: 324,
            [mobIDOf("Golden Leafbug")]: 1
        }),
        [BIOME_TYPES.FACTORY]: createTable({
            [mobIDOf("Mecha Wasp")]: 6,
            [mobIDOf("Mecha Spider")]: 6,
            [mobIDOf("Mecha Crab")]: 5,
            [mobIDOf("Assembler")]: 2
        }),
        [BIOME_TYPES.HIVE]: createTable({
            [mobIDOf("Bee Larva")]: 3,
            [mobIDOf("Bumblebee")]: 5,
            [mobIDOf("Bee")]: 10,
            [mobIDOf("Hornet")]: 5,
            [mobIDOf("Queen Bee")]: 1,
            [mobIDOf("Wasp Larva")]: 3,
            [mobIDOf("Baby Wasp")]: 5,
            [mobIDOf("Worker Wasp")]: 10,
            [mobIDOf("Wasp")]: 5,
            [mobIDOf("Queen Wasp")]: 1,
            [mobIDOf("Yellowjacket Larva")]: 3,
            [mobIDOf("Baby Yellowjacket")]: 5,
            [mobIDOf("Yellowjacket")]: 10,
            [mobIDOf("Soldier Yellowjacket")]: 5,
            [mobIDOf("Queen Yellowjacket")]: 1,
        }),
    }[int];

    if (mobTable) {
        if (mobTable.some(e => e < 0)) {
            throw new Error("Invalid mob table for " + BIOME_BACKGROUNDS[int].name);
        }

        s.mobTable = mobTable;
    }
}

export default class Router {
    constructor(state) {
        this.state = state;
    }

    static encoder = new TextEncoder();
    static decoder = new TextDecoder();

    static isSandbox = globalThis.environmentName !== "node" && globalThis.environmentName !== "bun" && (typeof location !== "undefined" ? location.hostname !== "localhost" : false);

    static u16ToU8 = n => [n & 0xFF, n >> 8];
    static u8ToU16 = (u8, o = 0) => u8[o] | u8[o + 1] << 8;
    static getText = (u8, o, l) => Router.decoder.decode(u8.slice(o, o + l));
    static setText = t => Router.encoder.encode(t);

    addClient(numericID, userId, isAdmin) {
        let kick = false;
        if (!isAdmin) {
            for (const client of this.state.clients.values()) {
                if (client.userId === userId) {
                    kick = "DAR-7";
                    break;
                }
            }
        }

        const client = new Client(numericID, userId, isAdmin, this.state);

        if (this.state.clients.size > 35) {
            client.kick("Lobby is full, create another one");
            return null;
        } else if (kick !== false) {
            client.kick(kick);
            return null;
        }

        return client;
    }

    pipeMessage(numericID, dataView) {
        const client = this.state.clients.get(numericID);
        if (!client) return;
        client.onMessage(new Reader(dataView, 0, true));
    }

    removeClient(numericID) {
        const client = this.state.clients.get(numericID);

        if (client) {
            client.onClose();
        }
    }

    async begin(message) {
        if (this.state._begun) return;
        this.state._begun = true;

        await loadTerrains();

        applyBiome(this.state, message[4]);

        if (Router.isSandbox && message[1] === "maze") {
            message[1] = "ffa";
            console.warn("Maze is not supported in sandbox");
        }

        switch (message[1]) {
            case "maze":
                this.state.isTDM = true;
                this.state.width = this.state.height = 32 * (256 + 64 + 64) * 2;
                this.state.gamemode = GAMEMODES.MAZE;
                this.state.mobsExpire = true;
                this.state.teamCount = 0;
                this.state.announceRarity = 9;

                // setTimeout(() => {
                //     state.clients.forEach(c => c.systemMessage("Lobby will be closing in 5 minutes...", "#FF0000"));

                //     setTimeout(() => {
                //         state.clients.forEach(c => c.systemMessage("Lobby will be closing in 1 minute...", "#FF0000"));

                //         setTimeout(() => {
                //             state.clients.forEach(c => c.systemMessage("Lobby is closing...", "#FF0000"));
                //             state.clients.forEach(c => c.kick("Lobby Closed"));

                //             setTimeout(() => process.exit(), 1E3);
                //         }, 60000);
                //     }, 240000);
                // }, 1000 * 60 * 60 * 8);

                await initTerrain(this.state, this.state.biome);
                break;
            case "ffa":
                this.state.isTDM = false;
                this.state.gamemode = GAMEMODES.FFA;
                break;
            case "mmo":
                this.state.isTDM = false;
                this.state.gamemode = GAMEMODES.MMO;
                this.state.biome = BIOME_TYPES.CRYPT;
                this.state.mobsExpire = true;
                await initTerrain(this.state, this.state.biome);
                break;
            case "tdm":
                this.state.isTDM = true;
                this.state.gamemode = GAMEMODES.TDM;
                break;
            case "waves":
                this.state.isTDM = true;
                this.state.teamCount = 0;
                this.state.isWaves = true;
                this.state.isRadial = true;
                this.state.gamemode = GAMEMODES.WAVES;
                break;
            case "line":
                this.state.isTDM = true;
                this.state.teamCount = 0;
                this.state.isLineMap = true;
                this.state.gamemode = GAMEMODES.LINE;
                this.state.mobsExpire = true;
                break;
            default:
                throw new Error("Invalid gamemode");
        }

        this.state.secretKey = message[3];
        this.state.useCraftingProtocol = message[5];

        console.log([
            "Lobby Created:",
            "  - Gamemode: " + message[1],
            "  - Biome: " + BIOME_BACKGROUNDS[message[4]].name,
            "  - Modded: " + (message[2] ? "Yes" : "No"),
            "  - Crafting: " + (message[5] ? "Yes" : "No"),
            // "  - Admin UUID: " + state.secretKey,
            "  - Spawn Table: " + (this.state.mobTable ? mobTableIntoChances(this.state.mobTable) : "None")
        ].join("\n"));
    }

    postMessage(message) {}
}
