import { CLIENT_BOUND } from "../../lib/protocol.js";
import state from "./state.js";
import { petalConfigs, tiers } from "./config.js";
import { broadcastCraft } from "./webhooks.js";

const CRAFT_CHANCES = {
    common: 100,
    uncommon: 64,
    rare: 32,
    epic: 16,
    legendary: 8,
    mythic: 4,
    ultra: 2,
    super: 1,
    ancient: 0.5,
    omega: 0.1,
    eternal: 0.05,
    unique: 0.01
};

const PITY_INCREMENTS = {
    uncommon: 0.01,
    rare: 0.009,
    epic: 0.008,
    legendary: 0.007,
    mythic: 0.005,
    ultra: 0.004,
    super: 0.003,
    ancient: 0.002,
    omega: 0.001,
    eternal: 0.0009,
    unique: 0.0008
};

const ATTEMPTS_FOR_BIG_PITY = {
    uncommon: 10,
    rare: 20,
    epic: 30,
    legendary: 50,
    mythic: 100,
    ultra: 200,
    super: 300,
    ancient: 350,
    omega: 400,
    eternal: 550,
    unique: 600
};

export const PETALS_PER_ATTEMPT = 5;
export const MAX_PETALS_PER_REQUEST = 0xFFFFFFFF;
export const MAX_PETALS_PER_COMMAND = 10000000000000000;
export const CRAFT_ANNOUNCE_RARITY = 16;
export const CRAFT_FAIL_ANNOUNCE_RARITY = 17;

const rarityKey = name => name.toLowerCase().replace(/\s+/g, "");
const RARITY_ORDER = Object.keys(CRAFT_CHANCES);
const BASE_CHANCE_PERCENT = tiers.map(tier => CRAFT_CHANCES[rarityKey(tier.name)] ?? 0);
const PITY_PERCENT = tiers.map(tier => PITY_INCREMENTS[rarityKey(tier.name)] ?? 0);
const BIG_PITY_ATTEMPTS = tiers.map(tier => ATTEMPTS_FOR_BIG_PITY[rarityKey(tier.name)] ?? 0);

function convertPityBucket(bucket) {
    const result = new Array(128);

    if (typeof bucket === "number") {
        if (bucket > 0) result[10] = bucket;
    } else if (Array.isArray(bucket)) {
        for (let i = 0; i < Math.min(bucket.length, 128); i++) {
            const value = Number(bucket[i]) || 0;
            if (value > 0) result[i] = value;
        }
    } else if (bucket && typeof bucket === "object") {
        for (const id in bucket) {
            const index = Number(id);
            const value = Number(bucket[id]) || 0;
            if (Number.isInteger(index) && index >= 0 && index < 128 && value > 0) {
                result[index] = value;
            }
        }
    }

    return result;
}

function formatChance(value) {
    if (value >= 1) return value.toFixed(2).replace(/\.?0+$/, "");
    if (value >= 0.01) return value.toFixed(3).replace(/\.?0+$/, "");
    if (value >= 0.001) return value.toFixed(4).replace(/\.?0+$/, "");
    return value.toFixed(6).replace(/\.?0+$/, "");
}

class CraftManager {
    /**
     * Returns the next-attempt chance as a fraction. `rarity` is the OUTPUT
     * rarity index, matching the /craft command's pity indexing.
     */
    calculateChance(rarity, attempts = 0) {
        if (!Number.isInteger(rarity) || rarity < 0 || rarity >= tiers.length) return 0;

        const key = rarityKey(tiers[rarity].name);
        const base = CRAFT_CHANCES[key] ?? 0;
        const increment = PITY_INCREMENTS[key] ?? 0;
        const bigPity = ATTEMPTS_FOR_BIG_PITY[key] ?? 0;
        const failures = Number.isFinite(attempts) ? Math.max(0, attempts) : 0;
        const bonus = bigPity && failures >= bigPity
            ? (failures - bigPity + 1) * 2.5
            : 0;

        return Math.min(1, (base + failures * increment + bonus) / 100);
    }

    baseChancePercent(rarity) {
        return BASE_CHANCE_PERCENT[rarity] ?? 0;
    }

    pityIncrementPercent(rarity) {
        return PITY_PERCENT[rarity] ?? 0;
    }

    bigPityAttempts(rarity) {
        return BIG_PITY_ATTEMPTS[rarity] ?? 0;
    }

    /** Returns the output-rarity pity counter for a petal, migrating old input-keyed data. */
    getPityAttempts(client, outputRarity, petalId) {
        const tier = tiers[outputRarity];
        if (!tier) return 0;

        client.craftAttempts ??= {};
        const key = rarityKey(tier.name);
        let bucket = client.craftAttempts[key];

        if (!Array.isArray(bucket)) {
            // Older packet crafting stored pity under the INPUT rarity's display name.
            // Shift that bucket to the output rarity once, preserving its per-petal counts.
            if (bucket == null && outputRarity > 0) {
                const oldInputKey = tiers[outputRarity - 1].name;
                bucket = client.craftAttempts[oldInputKey];
                if (bucket != null) delete client.craftAttempts[oldInputKey];
            }

            client.craftAttempts[key] = convertPityBucket(bucket);
            bucket = client.craftAttempts[key];
        }

        return Number(bucket[petalId]) || 0;
    }

    getPityBucket(client, outputRarity) {
        this.getPityAttempts(client, outputRarity, 0);
        return client.craftAttempts[rarityKey(tiers[outputRarity].name)];
    }

    announceCraft(client, result) {
        if (!result || result.error) return;

        const nextIndex = result.nextRarityIndex;
        const nextTier = tiers[nextIndex];
        if (!nextTier) return;

        if (result.crafted > 0 && nextIndex >= CRAFT_ANNOUNCE_RARITY) {
            const text = result.crafted === 1
                ? `${client.lootName()} Has Crafted A ${result.nextRarityName} ${result.petalName}!`
                : `${client.lootName()} Has Crafted ${result.crafted}x ${result.nextRarityName} ${result.petalName}!`;

            state.clients.forEach(other => other.systemMessage(text, nextTier.color));
            broadcastCraft(client.lootName(), result.petalName, result.nextRarityName, nextTier.color, result.crafted);
        } else if (result.crafted === 0 && nextIndex >= CRAFT_FAIL_ANNOUNCE_RARITY) {
            const text = `${client.lootName()} Failed To Craft A ${result.nextRarityName} ${result.petalName}!`;
            state.clients.forEach(other => other.systemMessage(text, nextTier.color));
            broadcastCraft(client.lootName(), result.petalName, result.nextRarityName, nextTier.color, 0);
        }
    }

    /** Shared crafting algorithm used by both /craft and CRAFT_REQUEST. */
    craft(client, rarity, petalId, amount, maxAmount = MAX_PETALS_PER_REQUEST) {
        const inputTier = tiers[rarity];
        const outputTier = tiers[rarity + 1];
        const petal = petalConfigs[petalId];

        if (!inputTier || !outputTier || !petal) {
            return { error: "Error: Unknown rarity or petal." };
        }
        if (petal.name === "Basic") {
            return { error: "Error: You cannot craft Basics!" };
        }
        if (client.handlingCraft) {
            return { error: "Error: Already processing another craft request!" };
        }

        const rarityName = inputTier.name;
        const nextRarityName = outputTier.name;
        const outputRarity = rarityKey(nextRarityName);
        const petalName = petal.name;

        client.inventory ??= {};
        client.inventory[rarityName] ??= {};
        client.inventory[nextRarityName] ??= {};
        const bucket = client.inventory[rarityName];
        let owned = Number(bucket[petalId]) || 0;

        if (owned < PETALS_PER_ATTEMPT) {
            return {
                error: `Error: You need at least ${PETALS_PER_ATTEMPT} of the same petal to craft. You have ${owned} ${rarityName} ${petalName}.`
            };
        }

        if (amount != null && (!Number.isFinite(amount) || amount <= 0)) {
            return { error: "Error: Amount must be a positive number." };
        }

        const requested = amount == null ? owned : Math.floor(amount);
        const usable = Math.min(requested, owned, maxAmount);
        if (usable < PETALS_PER_ATTEMPT) {
            return { error: `Error: You need at least ${PETALS_PER_ATTEMPT} petals to craft.` };
        }

        client.handlingCraft = true;

        let spent = 0;
        let attempts = 0;
        let successes = 0;
        let gained = 0;
        const pityBucket = this.getPityBucket(client, rarity + 1);
        let pity = Number(pityBucket[petalId]) || 0;

        const baseChance = CRAFT_CHANCES[outputRarity] ?? 0;
        const normalPityInc = PITY_INCREMENTS[outputRarity] ?? 0;
        const bigPityReq = ATTEMPTS_FOR_BIG_PITY[outputRarity] ?? 0;

        let effectiveP = baseChance / 100;
        if (baseChance < 1) {
            let survival = 1;
            let averageAttempts = 0;

            for (let i = 0; i < 100000; i++) {
                averageAttempts += survival;
                let chance = baseChance + i * normalPityInc;
                if (bigPityReq && i >= bigPityReq) {
                    chance += (i - bigPityReq + 1) * 2.5;
                }
                chance = Math.min(100, chance);
                survival *= 1 - chance / 100;
                if (survival < 1e-12) break;
            }

            effectiveP = averageAttempts > 0 ? 1 / averageAttempts : 0;
        }

        try {
            while (owned >= PETALS_PER_ATTEMPT && usable - spent >= PETALS_PER_ATTEMPT) {
                const remaining = usable - spent;
                if (remaining < 1) break;

                let bonusPity = 0;
                if (bigPityReq && pity >= bigPityReq) {
                    bonusPity = (pity - bigPityReq + 1) * 2.5;
                }

                const chance = Math.min(100, baseChance + pity * normalPityInc + bonusPity);

                // Statistical batching for very large, very low-chance crafts.
                if (chance < 1 && usable - spent > 1000) {
                    const p = chance / 100;
                    const remainingPool = Math.min(owned, usable - spent);

                    if (remainingPool >= 1e5) {
                        const averageCost = (5 * p) + (2.5 * (1 - p));
                        const n = Math.floor(remainingPool / averageCost);

                        if (n > 0) {
                            const mean = n * effectiveP;
                            const std = Math.sqrt(n * effectiveP * (1 - effectiveP));
                            const u1 = Math.random() || 1e-12;
                            const u2 = Math.random() || 1e-12;
                            const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);

                            let varianceBoost = 1.35;
                            let luckBoost = 1;
                            if (p <= 0.00001) {
                                varianceBoost = 3.5;
                                luckBoost = 1.75;
                            } else if (p <= 0.0001) {
                                varianceBoost = 2.25;
                                luckBoost = 1.35;
                            }

                            let batchSuccesses = Math.round(mean * luckBoost + z * std * varianceBoost);
                            batchSuccesses = Math.max(0, Math.min(n, batchSuccesses));

                            const used = Math.min(remainingPool, Math.floor(n * averageCost * 0.97));
                            spent += used;
                            owned -= used;
                            successes += batchSuccesses;
                            gained += batchSuccesses;
                            attempts += n;
                            pity = batchSuccesses > 0 ? 0 : pity + n;
                            continue;
                        }
                    }

                    const simulatedAttempts = Math.min(Math.floor(remainingPool / 2.5), 1000);
                    if (simulatedAttempts > 0) {
                        let batchSuccesses = 0;
                        let localSpent = 0;
                        let localPity = pity;

                        for (let i = 0; i < simulatedAttempts; i++) {
                            if (owned - localSpent < PETALS_PER_ATTEMPT) break;
                            if (usable - spent - localSpent < PETALS_PER_ATTEMPT) break;

                            let rollChance = baseChance + localPity * normalPityInc;
                            if (bigPityReq && localPity >= bigPityReq) {
                                rollChance += (localPity - bigPityReq + 1) * 2.5;
                            }
                            rollChance = Math.min(100, rollChance);

                            if (Math.random() * 100 < rollChance) {
                                localSpent += PETALS_PER_ATTEMPT;
                                batchSuccesses++;
                                localPity = 0;
                            } else {
                                localSpent += (Math.random() * 4 | 0) + 1;
                                localPity++;
                            }
                        }

                        spent += localSpent;
                        owned -= localSpent;
                        successes += batchSuccesses;
                        gained += batchSuccesses;
                        attempts += simulatedAttempts;
                        pity = localPity;
                        continue;
                    }
                }

                const success = chance >= 100 || Math.random() * 100 < chance;
                if (success) {
                    if (remaining < PETALS_PER_ATTEMPT) break;
                    owned -= PETALS_PER_ATTEMPT;
                    spent += PETALS_PER_ATTEMPT;
                    successes++;
                    gained++;
                    attempts++;
                    pity = 0;
                } else {
                    let loss = (Math.random() * 4 | 0) + 1;
                    if (loss > remaining) break;
                    if (loss > owned) loss = owned;
                    owned -= loss;
                    spent += loss;
                    pity++;
                    attempts++;
                }
            }
        } finally {
            client.handlingCraft = false;
        }

        if (pity > 0) pityBucket[petalId] = pity;
        else delete pityBucket[petalId];

        bucket[petalId] = Math.max(0, owned);
        if (gained > 0) {
            client.inventory[nextRarityName][petalId] =
                (Number(client.inventory[nextRarityName][petalId]) || 0) + gained;
        }

        return {
            error: null,
            rarity,
            nextRarityIndex: rarity + 1,
            petalId,
            rarityName,
            nextRarityName,
            petalName,
            crafted: successes,
            attempts,
            spent,
            remaining: bucket[petalId],
            pityAttempts: pity,
            pity: this.calculateChance(rarity + 1, pity)
        };
    }

    handleCraftRequest(client, rarity, petalId, amount) {
        const result = this.craft(client, rarity, petalId, amount, MAX_PETALS_PER_REQUEST);

        if (result.error) {
            client.talk(CLIENT_BOUND.CRAFT_RESULT, {
                error: true,
                errorMsg: result.error
            });
            return null;
        }

        client.talk(CLIENT_BOUND.CRAFT_RESULT, {
            error: false,
            rarity: result.rarity,
            petalId: result.petalId,
            crafted: result.crafted,
            attempts: result.attempts,
            pity: result.pity
        });

        this.announceCraft(client, result);
        return result;
    }

    handleCraftCommand(client, commandText) {
        if (client.handlingCraft) {
            client.systemMessage("Craft already in progress.", "#DE1F1F");
            return null;
        }

        const args = commandText.trim().split(/\s+/).filter(Boolean);
        if (args.length === 0) {
            let delay = 0;
            for (const rarity of RARITY_ORDER) {
                const tier = tiers.find(item => rarityKey(item.name) === rarity);
                const base = CRAFT_CHANCES[rarity];
                const bigReq = ATTEMPTS_FOR_BIG_PITY[rarity];
                const suffix = bigReq ? ` | PRNG starts at attempt: ${bigReq}` : "";

                setTimeout(() => {
                    client.systemMessage(
                        `${tier?.name || rarity}: ${formatChance(base)}%${suffix}`,
                        tier?.color || "#ffffff"
                    );
                }, delay);
                delay += 500;
            }

            setTimeout(() => {
                client.systemMessage("Usage: /craft [rarity] [petal] <amount>", "#ffe65d");
                client.systemMessage("To view pity: /pity", "#ffe65d");
            }, delay + 500);
            return null;
        }

        let rarityIndex = -1;
        let rarityTokenCount = 0;
        for (let i = args.length; i > 0; i--) {
            const candidate = rarityKey(args.slice(0, i).join(" "));
            const found = RARITY_ORDER.indexOf(candidate);
            if (found !== -1) {
                rarityIndex = found;
                rarityTokenCount = i;
                break;
            }
        }

        if (rarityIndex === -1 && args.length > 0 && Number.isFinite(Number(args[0]))) {
            const numericRarity = Number.parseInt(args[0], 10);
            if (numericRarity >= 0 && numericRarity < RARITY_ORDER.length) {
                rarityIndex = numericRarity;
                rarityTokenCount = 1;
            }
        }

        args.splice(0, rarityTokenCount);
        let rawAmount = null;
        if (args.length && Number.isFinite(Number(args[args.length - 1]))) {
            rawAmount = Number(args.pop());
            if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
                client.systemMessage("Amount must be a positive number.", "#DE1F1F");
                return null;
            }
        }

        const petalArg = args.join(" ").toLowerCase();
        if (!petalArg) {
            client.systemMessage("Invalid petal.", "#DE1F1F");
            return null;
        }
        if (rarityIndex === -1 || rarityIndex >= RARITY_ORDER.length - 1) {
            client.systemMessage("Invalid or max rarity.", "#DE1F1F");
            return null;
        }
        if (petalArg === "basic") {
            client.systemMessage("This petal cant be crafted.", "#DE1F1F");
            return null;
        }

        const inputTier = tiers[rarityIndex];
        const outputTier = tiers[rarityIndex + 1];
        if (!inputTier || !outputTier) {
            client.systemMessage("Invalid or max rarity.", "#DE1F1F");
            return null;
        }

        const petalIndex = Object.values(petalConfigs).findIndex(petal => petal.name.toLowerCase() === petalArg);
        if (petalIndex === -1) {
            client.systemMessage("Invalid petal.", "#DE1F1F");
            return null;
        }

        const requested = rawAmount == null
            ? Number(client.inventory?.[inputTier.name]?.[petalIndex]) || 0
            : Math.min(rawAmount, MAX_PETALS_PER_COMMAND);

        const result = this.craft(client, rarityIndex, petalIndex, requested, MAX_PETALS_PER_COMMAND);
        if (result.error) {
            client.systemMessage(result.error.replace(/^Error: /, ""), "#DE1F1F");
            return null;
        }

        this.announceCraft(client, result);

        if (result.crafted === 0) {
            client.systemMessage(
                `Craft failed after ${result.attempts} attempts. (${result.remaining} left)`,
                "#DE1F1F"
            );
        } else {
            client.systemMessage(
                `Crafted ${result.crafted} ${result.nextRarityName} ${petalArg}${result.crafted !== 1 ? "s" : ""}. (${result.remaining} left)`,
                outputTier.color
            );
        }

        return result;
    }
}

const craftManager = new CraftManager();
export default craftManager;
