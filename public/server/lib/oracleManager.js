
import { CLIENT_BOUND } from "../../lib/protocol.js";
import { petalConfigs, tiers } from "./config.js";
import { ORACLE_CONFIG } from "./menuConfigs.js";
import state from "./state.js";
import { ENTITY_TYPES } from "../../lib/protocol.js";
import { quickDiff } from "../../lib/util.js";
import Accounts from "./Accounts.js";

class OracleManager {
    constructor() {
        this.cooldowns = new Map();
        this.dialogue = [
            // Normal Dialogues
            "Choose wisely",
            "The Oracle sees all",
            "Fate cannot be denied",
            "Beware what you wish for",
            "Can one ever be sure?",
            "The future is never certain.",
            "I see many possible outcomes.",
            "Some destinies are beyond comprehension.",
            "Your fate remains unwritten.",
            "The stars have spoken.",
            "Not every question has an answer.",
            "I have seen this before.",
            "A curious turn of events...",
            "The threads of fate intertwine.",
            "Perhaps another time.",
            "Your choices shape your destiny.",
            "I wonder what comes next.",
            "The future holds many secrets.",
            "Everything happens for a reason.",
            "There is more than meets the eye.",
            "I sense an unusual presence.",
            "Do not underestimate the unknown.",
            "So many possibilities...",
            "The answer lies beyond your reach.",
            "I know something you do not.",
            "Time will reveal all.",
            "Interesting. Very interesting.",
            "That was not supposed to happen.",
            "Some things are better left unknown.",
            "The prophecy remains unchanged.",
            "What an interesting future you have.",
            "I shall say no more.",

            // Mysterious Dialogues
            "Fire and Ice... two opposites bound by an ancient fate.",
            "One brings an end, the other preserves it.",
            "Where their powers meet, even time seems to freeze.",
            "Their rivalry is older than the world itself.",
            "Neither flame nor frost shall claim the final victory.",
            "Once, they stood together. Now, only echoes remain.",
            "Perhaps they were never meant to be enemies.",
            "The balance between them grows ever more fragile.",
            "One cannot exist without the other... or so I was told.",
            "I have seen a world consumed by both.",
            "Should they ever unite, even the heavens shall tremble.",
            "Their conflict has yet to reach its final chapter.",

            "An old power shall soon remember its name.",
            "When the final ember fades, listen closely.",
            "When the frost begins to burn, you will understand.",
            "I would tell you what I have seen, but some truths are dangerous.",

            "Two divine powers, yet neither knows the end.",
            "Long ago, twin divine souls walked this realm, before fate tore them asunder. Now, each reigns over a distant dominion, leaving behind an ancient warden to stand eternal vigil over what remains."

        ];

        this.lastDialogueIndex = -1;
        this.nextDialogueAt = performance.now() + 8000;

        setInterval(() => this.trySpeak(), 1000);
    }

    trySpeak() {
        const now = performance.now();

        if (now < this.nextDialogueAt) return;

        // Random interval between 15 and 30 seconds
        this.nextDialogueAt = now + 15000 + Math.random() * 15000;

        // Find players within range of the Oracle
        const nearbyClients = [];

        state.clients.forEach(client => {
            if (
                client?.verified &&
                this.isNearOracle(client)
            ) {
                nearbyClients.push(client);
            }
        });

        if (nearbyClients.length === 0) return;

        // Automatically select a random dialogue
        let index = Math.floor(Math.random() * this.dialogue.length);

        // Avoid repeating the previous sentence
        if (this.dialogue.length > 1) {
            while (index === this.lastDialogueIndex) {
                index = Math.floor(Math.random() * this.dialogue.length);
            }
        }

        this.lastDialogueIndex = index;

        const message = this.dialogue[index];

        // Only nearby players receive the Oracle's speech
        nearbyClients.forEach(client => {
            client.chatMessage(
                "Oracle",
                message,
                "#88ffa2"
            );
        });
    }

    isNearOracle(client) {
        const body = client.body;

        if (!body || body.health.isDead) return false;

        const ORACLE_RANGE = 750;
        const rangeSquared = ORACLE_RANGE * ORACLE_RANGE;

        for (const entity of state.entities.values()) {
            if (
                entity.type !== ENTITY_TYPES.MOB ||
                entity.index !== 74 ||
                entity.health.isDead
            ) {
                continue;
            }

            if (quickDiff(body, entity) <= rangeSquared) {
                return true;
            }
        }

        return false;
    }

    updateProximity(client) {
        const nearby = this.isNearOracle(client);

        if (client.oracleNearby === nearby) return;

        client.oracleNearby = nearby;

        client.talk(CLIENT_BOUND.ORACLE_NEARBY, {
            nearby,
        });
    }

    handleOracleRequest(client, rarity, petalId) {
        const error = errorMsg => {
            client.talk(CLIENT_BOUND.ORACLE_RESULT, {
                error: true,
                errorMsg,
            });
        };

        if (client.handlingOracle || client.handlingCraft) {
            return error("Error: Already processing another crafting request!");
        }

        if (!this.isNearOracle(client)) {
            return error("Error: You must be near an Oracle!");
        }

        const rarityName = tiers[rarity]?.name;
        const nextRarityName = tiers[rarity + 1]?.name;
        const petal = petalConfigs[petalId];

        if (!Number.isInteger(rarity) || !rarityName || !nextRarityName) {
            return error("Error: Invalid Oracle rarity!");
        }

        if (!Number.isInteger(petalId) || !petal) {
            return error("Error: Invalid petal!");
        }

        if (petal.name === "Basic") {
            return error("Error: You cannot upgrade Basics!");
        }

        const cost = ORACLE_CONFIG.costs?.[rarity];
        const cooldown = ORACLE_CONFIG.cooldown;

        if (!Number.isSafeInteger(cost) || cost <= 0 || cost > 0xFFFFFFFF) {
            return error("Error: Oracle is not configured for this rarity!");
        }

        if (!Number.isSafeInteger(cooldown) || cooldown < 0 || cooldown > 0xFFFFFFFF) {
            return error("Error: Invalid Oracle cooldown configuration!");
        }

        const now = Date.now();
        client.oracleCooldownUntil ??= 0;

        if (now < client.oracleCooldownUntil) {
            const remaining = Math.ceil((client.oracleCooldownUntil - now) / 1000);
            return error(`Oracle is on cooldown for another ${remaining} seconds!`);
        }

        client.inventory[rarityName] ??= {};
        client.inventory[nextRarityName] ??= {};

        const owned = client.inventory[rarityName][petalId] ?? 0;

        if (owned < cost) {
            return error(`Error: You need ${cost} ${rarityName} ${petal.name} petals!`);
        }

        client.handlingOracle = true;

        try {
            client.inventory[rarityName][petalId] -= cost;
            client.inventory[nextRarityName][petalId] =
                (client.inventory[nextRarityName][petalId] ?? 0) + 1;

            client.oracleCooldownUntil = now + cooldown;

            Accounts.saveClient(client);
        } finally {
            client.handlingOracle = false;
        }

        client.talk(CLIENT_BOUND.ORACLE_RESULT, {
            error: false,
            rarity,
            petalId,
            cost,
            cooldown,
        });
    }
}

const oracleManager = new OracleManager();
export default oracleManager;
