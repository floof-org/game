import { CLIENT_BOUND, ENTITY_TYPES } from "../../lib/protocol.js";
import { petalConfigs, tiers } from "./config.js";
import { ASSEMBLER_CONFIG } from "./menuConfigs.js";
import state from "./state.js";
import { quickDiff } from "../../lib/util.js";

const MAX_AMOUNT = 99999;
const MAX_UINT8 = 0xFF;
const MAX_UINT32 = 0xFFFFFFFF;

class AssemblerManager {
    constructor() {
        this.recipes = this.resolveRecipes();
    }

    resolvePetalId(name) {
        if (typeof name !== "string" || !name.trim()) return -1;

        const normalizedName = name.trim().toLowerCase();

        for (const id in petalConfigs) {
            const petal = petalConfigs[id];

            if (
                typeof petal?.name === "string" &&
                petal.name.trim().toLowerCase() === normalizedName
            ) {
                const petalId = Number(id);
                return Number.isInteger(petalId) ? petalId : -1;
            }
        }

        return -1;
    }

    resolveRecipes() {
        if (
            !ASSEMBLER_CONFIG ||
            !Array.isArray(ASSEMBLER_CONFIG.recipes)
        ) {
            throw new Error("Invalid Assembler configuration!");
        }

        if (
            !ASSEMBLER_CONFIG.recipes.length ||
            ASSEMBLER_CONFIG.recipes.length > MAX_UINT8
        ) {
            throw new Error("Assembler requires 1–255 recipes!");
        }

        return ASSEMBLER_CONFIG.recipes.map((recipe, recipeId) => {
            if (
                !recipe ||
                !Array.isArray(recipe.inputs) ||
                !Array.isArray(recipe.outputs)
            ) {
                throw new Error(`Invalid Assembler recipe ${recipeId}!`);
            }

            const resolve = entries => entries.map(entry => {
                if (!entry || typeof entry !== "object") {
                    throw new Error(`Invalid Assembler recipe entry in recipe ${recipeId}!`);
                }

                return {
                    petalId: this.resolvePetalId(entry.name),
                    amount: entry.amount,
                };
            });

            const resolved = {
                inputs: resolve(recipe.inputs),
                outputs: resolve(recipe.outputs),
            };

            if (
                !resolved.inputs.length ||
                !resolved.outputs.length ||
                resolved.inputs.length > MAX_UINT8 ||
                resolved.outputs.length > MAX_UINT8
            ) {
                throw new Error(`Assembler recipe ${recipeId} requires 1–255 inputs and outputs!`);
            }

            for (const entry of [...resolved.inputs, ...resolved.outputs]) {
                if (
                    !Number.isInteger(entry.petalId) ||
                    entry.petalId < 0 ||
                    entry.petalId > MAX_UINT8 ||
                    !Number.isSafeInteger(entry.amount) ||
                    entry.amount <= 0 ||
                    entry.amount > MAX_UINT32
                ) {
                    throw new Error(`Invalid Assembler recipe entry in recipe ${recipeId}!`);
                }
            }

            return resolved;
        });
    }

    getNearestAssembler(client) {
        const body = client.body;

        if (!body || body.health.isDead) return null;

        const ASSEMBLER_RANGE = 250;
        const rangeSquared = ASSEMBLER_RANGE * ASSEMBLER_RANGE;
        let nearest = null;
        let nearestDistance = rangeSquared;

        for (const entity of state.entities.values()) {
            if (
                entity.type !== ENTITY_TYPES.MOB ||
                entity.index !== 75 ||
                entity.health.isDead
            ) {
                continue;
            }

            const distance = quickDiff(body, entity);

            if (distance <= nearestDistance) {
                nearest = entity;
                nearestDistance = distance;
            }
        }

        return nearest;
    }

    updateProximity(client) {
        const assembler = this.getNearestAssembler(client);
        const nearby = !!assembler;
        const recipeId = nearby ? assembler.assemblerRecipe : 0;
        const rarity = nearby ? assembler.rarity : null;

        // Track the actual nearest entity as well as its recipe and rarity.
        // Two different Assemblers can have the same recipe ID but different rarities.
        const assemblerId = nearby ? assembler.id : null;

        if (
            client.assemblerNearby === nearby &&
            (!nearby ||
                (
                    client.assemblerId === assemblerId &&
                    client.assemblerRecipeId === recipeId &&
                    client.assemblerRarity === rarity
                ))
        ) {
            return;
        }

        client.assemblerNearby = nearby;
        client.assemblerId = assemblerId;
        client.assemblerRecipeId = nearby ? recipeId : null;
        client.assemblerRarity = rarity;

        if (nearby) {
            const recipe = this.recipes[recipeId];
            const rarityName = tiers[rarity]?.name;

            if (
                !Number.isInteger(recipeId) ||
                recipeId < 0 ||
                !recipe ||
                !rarityName
            ) {
                client.talk(CLIENT_BOUND.ASSEMBLER_NEARBY, {
                    nearby: false,
                    recipeId: 0,
                });

                client.assemblerNearby = false;
                client.assemblerId = null;
                client.assemblerRecipeId = null;
                client.assemblerRarity = null;
                return;
            }

            // Send the selected recipe and the nearest Assembler's rarity
            // before enabling the menu client-side.
            client.talk(CLIENT_BOUND.ASSEMBLER_CONFIG, {
                recipeId,
                rarity,
                inputs: recipe.inputs,
                outputs: recipe.outputs,
            });
        }

        client.talk(CLIENT_BOUND.ASSEMBLER_NEARBY, {
            nearby,
            recipeId: nearby ? recipeId : 0,
        });
    }

    handleAssembleRequest(client, amount) {
        const sendError = errorMsg => {
            client.talk(CLIENT_BOUND.ASSEMBLER_RESULT, {
                error: true,
                errorMsg,
            });
        };

        if (
            client.handlingAssembler ||
            client.handlingOracle ||
            client.handlingCraft
        ) {
            return sendError("Error: Already processing another crafting request!");
        }

        if (
            !Number.isInteger(amount) ||
            amount < 1 ||
            amount > MAX_AMOUNT
        ) {
            return sendError("Error: Invalid assembly amount!");
        }

        // Recheck proximity on the server; never trust a recipe ID from the client.
        const assembler = this.getNearestAssembler(client);

        if (!assembler) {
            return sendError("Error: You must be near an Assembler!");
        }

        const recipeId = assembler.assemblerRecipe;
        const recipe = this.recipes[recipeId];
        const rarity = assembler.rarity;
        const rarityName = tiers[rarity]?.name;

        if (
            !Number.isInteger(recipeId) ||
            recipeId < 0 ||
            !recipe ||
            !Number.isInteger(rarity) ||
            rarity < 0 ||
            rarity > MAX_UINT8 ||
            !rarityName
        ) {
            return sendError("Error: Invalid Assembler recipe or rarity!");
        }

        if (!client.inventory || typeof client.inventory !== "object") {
            return sendError("Error: Inventory is unavailable!");
        }

        const inventory = client.inventory[rarityName] || {};

        // Aggregate duplicate inputs and outputs before validating or changing inventory.
        const requiredInputs = new Map();
        const producedOutputs = new Map();

        const aggregate = (target, entries) => {
            for (const entry of entries) {
                const scaledAmount = entry.amount * amount;

                if (
                    !Number.isSafeInteger(scaledAmount) ||
                    scaledAmount < 1 ||
                    scaledAmount > MAX_UINT32
                ) {
                    return false;
                }

                const total = (target.get(entry.petalId) || 0) + scaledAmount;

                if (!Number.isSafeInteger(total) || total > MAX_UINT32) {
                    return false;
                }

                target.set(entry.petalId, total);
            }

            return true;
        };

        if (!aggregate(requiredInputs, recipe.inputs)) {
            return sendError("Error: Required ingredient amount is too large!");
        }

        if (!aggregate(producedOutputs, recipe.outputs)) {
            return sendError("Error: Assembly output amount is too large!");
        }

        // The result packet uses a uint8 output count.
        if (producedOutputs.size > MAX_UINT8) {
            return sendError("Error: Too many different assembly outputs!");
        }

        // Validate all affected inventory values and calculate final counts first.
        // This also handles recipes where an output is the same petal as an input.
        const finalAmounts = new Map();
        const affectedPetalIds = new Set([
            ...requiredInputs.keys(),
            ...producedOutputs.keys(),
        ]);

        for (const petalId of affectedPetalIds) {
            const owned = inventory[petalId] ?? 0;

            if (
                !Number.isSafeInteger(owned) ||
                owned < 0 ||
                owned > MAX_UINT32
            ) {
                return sendError("Error: Invalid inventory amount!");
            }

            const required = requiredInputs.get(petalId) || 0;
            const produced = producedOutputs.get(petalId) || 0;

            if (owned < required) {
                const petalName = petalConfigs[petalId]?.name || "petal";

                return sendError(
                    `Error: You need ${required} ${rarityName} ${petalName} petals!`
                );
            }

            const finalAmount = owned - required + produced;

            if (
                !Number.isSafeInteger(finalAmount) ||
                finalAmount < 0 ||
                finalAmount > MAX_UINT32
            ) {
                return sendError("Error: Assembly would exceed the inventory limit!");
            }

            finalAmounts.set(petalId, finalAmount);
        }

        // All checks passed. Apply the inventory changes together.
        client.handlingAssembler = true;

        try {
            if (!client.inventory[rarityName]) {
                client.inventory[rarityName] = {};
            }

            for (const [petalId, finalAmount] of finalAmounts) {
                client.inventory[rarityName][petalId] = finalAmount;
            }
        } finally {
            client.handlingAssembler = false;
        }

        client.talk(CLIENT_BOUND.ASSEMBLER_RESULT, {
            error: false,
            rarity,
            outputs: [...producedOutputs].map(([petalId, outputAmount]) => ({
                petalId,
                amount: outputAmount,
            })),
        });
    }
}

const assemblerManager = new AssemblerManager();

export default assemblerManager;
