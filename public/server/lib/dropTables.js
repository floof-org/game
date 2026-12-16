import { mobConfigs, petalConfigs } from "./config.js";
import { getDropProbabilities } from "../../lib/util.js";

export function buildDropTables() {
    const tables = {};
    for (const mob of mobConfigs) {
        if (!mob || !mob.name) continue;
        const tiers = [];
        for (let mobRarity = 0; mobRarity < 12; mobRarity++) {
            const rolls = [];
            for (const drop of mob.drops ?? []) {
                const petal = petalConfigs[drop.index];
                if (!petal) continue;
                const dropMult = mobRarity === 8 ? 2.25 : mobRarity >= 6 ? 1.5 : 1;
                const { probs } = mobRarity === 11 ? { probs: [0, 0, 0, 0, 0, 0, 0, 0.96, 0.039, 0.001] } : mobRarity === 10 ? { probs: [0, 0, 0, 0, 0, 0, 0.95, 0.049, 0.001] } : mobRarity === 9 ? { probs: [0, 0, 0, 0, 0, 0, 1 - 0.005 * ((drop.dropConstant ?? 25) / 25), 0.005 * ((drop.dropConstant ?? 25) / 25)] } : getDropProbabilities(mobRarity, (drop.dropConstant ?? 25) * dropMult);
                const drops = [];
                const maxRarity = probs.length - 1;
                for (let r = Math.max(0, drop.minRarity ?? 0); r <= maxRarity; r++) {
                    const p = probs[r] ?? 0;
                    if (p <= 0) continue;
                    const chance = Math.round(drop.chance * p * 100 * 1000) / 1000;
                    if (chance <= 0) continue;
                    drops.push({
                        petal: petal.name,
                        rarity: r,
                        chance,
                        amount: mobRarity === 11 ? 750 : mobRarity === 10 ? 500 : mobRarity === 9 ? 250 : mobRarity === 8 ? 15 : mobRarity === 7 ? 2 : 1
                    });
                }
                if (drops.length > 0) rolls.push({ drops });
            }
            tiers.push(rolls);
        }
        tables[mob.name] = { tiers };
    }
    return tables;
}

globalThis.DROP_TABLES = buildDropTables();
export default globalThis.DROP_TABLES;
