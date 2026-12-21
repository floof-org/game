import { beforeEach, describe, expect, test } from "bun:test";

import state from "../public/server/lib/state.js";
import SpatialHashGrid from "../public/server/lib/SpatialHashGrid.js";
import { Mob, Petal, Player } from "../public/server/lib/Entity.js";
import { mobConfigs, petalConfigs } from "../public/server/lib/config.js";

const WORLD = 1024;
const ATTACKER = mobConfigs.find(mob => mob.name === "Ice Cube");
const FREEZE_PETAL = petalConfigs.find(petal => petal.name === "Hail");

function resetWorld() {
    state.width = WORLD;
    state.height = WORLD;
    SpatialHashGrid.configure(WORLD, WORLD);
    state.spatialHash.clear();
    state.terrain.clear();
    state.terrainSpatialHash.clear();
    state.entities.clear();
    state.clients.clear();
    state.mapData = [];
    state.mapSolid = null;
    state.terrainGridWidth = 0;
    state.terrainGridHeight = 0;
    state.isRadial = false;
    state.livingMobCount = 0;
}

beforeEach(() => {
    resetWorld();
});

function setupPlayer(masterPermissions, freezeAmount = 10) {
    const player = new Player({ x: 0, y: 0 });

    player.team = 0;
    player.client = { masterPermissions };
    player.health.set(1e9);

    const attacker = new Mob({ x: -200, y: 0 });
    attacker.define(ATTACKER, 0);

    const petal = new Petal(attacker, -1, -1);

    petal.define(FREEZE_PETAL, 4);
    petal.parent = attacker;
    petal.team = attacker.team;
    petal.damage = 0;
    petal.size = 10;
    petal.freezeAccumulation = freezeAmount;
    petal.x = 1;
    petal.y = 0;

    player._AABB = state.spatialHash.getAABB(player);
    petal._AABB = state.spatialHash.getAABB(petal);
    state.spatialHash.insert(player);
    state.spatialHash.insert(petal);

    return { player, attacker, petal };
}

describe("owner freeze immunity", () => {
    test("owners build up Chilled and show the Frozen countdown, but keep moving", () => {
        const { player, attacker } = setupPlayer(2, 4);

        player.collide();
        expect(player.freezeAccumulation).toBe(4);
        expect(player.elementalFreezeUntil).toBe(0);

        // Filling the gauge starts the same 3 second Frozen countdown...
        player.freezeAccumulation = player.freezeThreshold;
        player.applyElementalFreeze(attacker);
        expect(player.freezeAccumulation).toBe(0);
        expect(player.elementalFreezeUntil).toBe(Date.now() + 3000);

        // ...but owners keep full control of their movement during it.
        player.velocity.x = 20;
        player.velocity.y = 0;
        player.moveStrength = 0;
        player.update();
        expect(player.x).toBeCloseTo(20, 6);
    });

    test("regular players are locked in place during the Frozen countdown", () => {
        const { player } = setupPlayer(0, 10);

        player.collide();
        expect(player.freezeAccumulation).toBe(0);
        expect(player.elementalFreezeUntil).toBe(Date.now() + 3000);

        player.velocity.x = 20;
        player.moveStrength = 0;
        player.update();
        expect(player.x).toBe(0);
    });

    test("admins and regular players still build up freeze and freeze", () => {
        const admin = setupPlayer(1, 4);

        admin.player.collide();
        expect(admin.player.freezeAccumulation).toBe(4);
        expect(admin.player.elementalFreezeUntil).toBe(0);

        admin.petal.freezeAccumulation = 10;
        admin.player.collisionIDs.clear();
        admin.petal.collisionIDs.clear();
        admin.player.collide();
        expect(admin.player.freezeAccumulation).toBe(0);
        expect(admin.player.elementalFreezeUntil).toBeGreaterThan(Date.now());

        resetWorld();

        const regular = setupPlayer(0, 10);

        regular.player.collide();
        expect(regular.player.freezeAccumulation).toBe(0);
        expect(regular.player.elementalFreezeUntil).toBeGreaterThan(Date.now());
    });
});
