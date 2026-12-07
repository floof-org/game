import { describe, expect, test } from "bun:test";

import { petalConfigs } from "../public/server/lib/config.js";
import { RARITY_TABLE } from "../public/lib/protocol.js";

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
    test("Chaos Blood Leaf max stacks match reduced Multiversal armor", () => {
        const bloodLeaf = petal("Blood Leaf");
        const data = globalThis.BLOOD_LEAF_TABLE[17];
        const armor = RARITY_TABLE[29].armor;
        const reduction = globalThis.ZINC_TABLE[16] / 100;
        const maxDamage = bloodLeaf.tiers[17].damage * (1 + data.cap);

        expect(maxDamage / (armor * (1 - reduction))).toBeCloseTo(1, 10);
    });
});
