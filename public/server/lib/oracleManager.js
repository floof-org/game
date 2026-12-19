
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
    }

    isNearOracle(client) {
        const body = client.body;
    
        if (!body || body.health.isDead) return false;
    
        const ORACLE_RANGE = 250;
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
