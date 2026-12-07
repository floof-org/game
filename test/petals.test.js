import { describe, expect, test } from "bun:test";

import { petalConfigs } from "../public/server/lib/config.js";
import { petalTierMultiplier } from "../public/lib/protocol.js";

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

    test("Chaos Blood Leaf max stacks deal 301.48t damage", () => {
        const bloodLeaf = petal("Blood Leaf");
        const data = globalThis.BLOOD_LEAF_TABLE[17];
        const maxDamage = bloodLeaf.tiers[17].damage * (1 + data.cap);

        expect(maxDamage / 301.48e12).toBeCloseTo(1, 10);
    });
});
