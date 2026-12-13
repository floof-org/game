import { describe, expect, test } from "bun:test";

import { petalConfigs } from "../public/server/lib/config.js";
import { RARITY_TABLE, SUMMON_STATS, petalTierMultiplier } from "../public/lib/protocol.js";

const petal = name => petalConfigs.find(config => config.name === name);

describe("lightning absorption", () => {
    test("Rubber attracts lightning", () => {
        expect(petal("Rubber").attractsLightning).toBeTruthy();
    });

    test("Magnet no longer attracts lightning", () => {
        expect(petal("Magnet").attractsLightning).toBeFalsy();
    });
});

describe("desert-maze balance", () => {
    test("Chaos Fire Missile deals double its normal damage", () => {
        const fireMissile = petal("Fire Missile");
        const normalDamage = fireMissile.damage * petalTierMultiplier(17);

        expect(fireMissile.tiers[17].damage / normalDamage).toBeCloseTo(2, 10);
    });

    test("Chaos and above poison deals 12x physical damage per second", () => {
        for (const petal of petalConfigs) {
            for (let tier = 17; tier < petal.tiers.length; tier++) {
                const data = petal.tiers[tier];

                if (data.poison) {
                    expect(data.poison.damage * 22.5 / data.damage).toBeCloseTo(12, 10);
                }

                if (data.pentagramAbility?.poison) {
                    expect(data.pentagramAbility.poison.damage * 22.5 / data.damage).toBeCloseTo(12, 10);
                }
            }
        }
    });

    test("Chaos summons are 16x Transcestrial summons", () => {
        expect(SUMMON_STATS[17].health).toBe(SUMMON_STATS[16].health * 16);
        expect(SUMMON_STATS[17].damage).toBe(SUMMON_STATS[16].damage * 16);
    });

    test("the Chaos summon buff does not touch Lilypad healing", () => {
        const aura = petal("Lilypad.aura");

        expect(aura.tiers[17].summonHealing).toBeLessThan(aura.tiers[16].summonHealing * 16);
    });

    test("Chaos Blood Leaf max stacks cannot break Multiversal armor", () => {
        const bloodLeaf = petal("Blood Leaf");
        const data = globalThis.BLOOD_LEAF_TABLE[17];
        const armor = RARITY_TABLE[29].armor;
        const reduction = globalThis.ZINC_TABLE[17] / 100;
        const maxDamage = bloodLeaf.tiers[17].damage * (1 + data.cap);

        expect(maxDamage).toBeLessThan(armor * (1 - reduction));
    });
});
