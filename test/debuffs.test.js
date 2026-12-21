import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import state from "../public/server/lib/state.js";
import SpatialHashGrid from "../public/server/lib/SpatialHashGrid.js";
import { Mob, Petal, Player, chilledTierOf, createBoss } from "../public/server/lib/Entity.js";
import { mobConfigs, petalConfigs } from "../public/server/lib/config.js";

const WORLD = 2048;
const CRYOGEN = mobConfigs.find(mob => mob.name === "Cryogen");
const ATTACKER = mobConfigs.find(mob => mob.name === "Ice Cube");
const FREEZE_PETAL = petalConfigs.find(petal => petal.name === "Hail");

const originalDateNow = Date.now;
let now = 0;

function resetWorld() {
    now = 1_700_000_000_000;
    Date.now = () => now;

    state.width = WORLD;
    state.height = WORLD;
    SpatialHashGrid.configure(WORLD, WORLD);
    state.spatialHash.clear();
    state.viewsSpatialHash.clear();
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

beforeEach(resetWorld);

afterEach(() => {
    Date.now = originalDateNow;
    resetWorld();
});

function makePlayer({ permissions = 0, maxHealth = 1000 } = {}) {
    const player = new Player({ x: 0, y: 0 });

    player.team = 0;
    player.client = { masterPermissions: permissions };
    player.health.set(maxHealth);
    return player;
}

function makeSource() {
    const attacker = new Mob({ x: -300, y: 0 });

    attacker.define(ATTACKER, 0);
    return attacker;
}

function makePetal({ freeze = 0, frostburnMs = 0, owner = null } = {}) {
    const attacker = owner ?? makeSource();
    const petal = new Petal(attacker, -1, -1);

    petal.define(FREEZE_PETAL, 0);
    petal.parent = attacker;
    petal.team = attacker.team;
    petal.damage = 0;
    petal.size = 20;
    petal.freezeAccumulation = freeze;
    petal._frostburnMs = frostburnMs;
    return petal;
}

function hit(player, petal) {
    petal.x = player.x + 1;
    petal.y = player.y;

    player._AABB = state.spatialHash.getAABB(player);
    petal._AABB = state.spatialHash.getAABB(petal);
    state.spatialHash.clear();
    state.spatialHash.insert(player);
    state.spatialHash.insert(petal);
    player.collisionIDs.clear();
    petal.collisionIDs.clear();
    player.collide();
}

function makeCryogenFight() {
    const boss = createBoss({ x: -300, y: 0 }, CRYOGEN, 5);
    const player = makePlayer({ maxHealth: 1e9 });

    state.clients.set(1, { body: player });
    return { boss, player };
}

function projectilesOfType(type) {
    return [...state.entities.values()].filter(entity => entity._cryogenType === type);
}

describe("Chilled tiers", () => {
    test("thirds of the freeze gauge map to tiers 1-3", () => {
        expect(chilledTierOf(0, 10)).toBe(0);
        expect(chilledTierOf(-5, 10)).toBe(0);
        expect(chilledTierOf(1, 10)).toBe(1);
        expect(chilledTierOf(10 / 3, 10)).toBe(1);
        expect(chilledTierOf(3.4, 10)).toBe(2);
        expect(chilledTierOf(6.6, 10)).toBe(2);
        expect(chilledTierOf(7, 10)).toBe(3);
        expect(chilledTierOf(10, 10)).toBe(3);
        expect(chilledTierOf(5, 0)).toBe(0);
    });

    test("tier slows are 15, 30 and 45 percent", () => {
        const cases = [
            [0, 1],
            [2, 0.85],
            [5, 0.7],
            [8, 0.55]
        ];

        for (const [accumulation, multiplier] of cases) {
            resetWorld();

            const player = makePlayer({ maxHealth: 1e9 });

            player.freezeAccumulation = accumulation;
            player.velocity.x = 20;
            player.velocity.y = 0;
            player.update();

            expect(player.x).toBeCloseTo(20 * multiplier, 6);
        }
    });

    test("players have three freeze indicators, one per tier", () => {
        const player = makePlayer();

        expect(player.freezeIndicators.length).toBe(3);
    });

    test("filling all three tiers triggers Frozen for 3 seconds and resets the gauge", () => {
        const player = makePlayer();
        const petal = makePetal({ freeze: 4 });

        hit(player, petal);
        expect(player.freezeAccumulation).toBe(4);
        expect(player.elementalFreezeUntil).toBe(0);

        hit(player, petal);
        expect(player.freezeAccumulation).toBe(8);
        expect(player.elementalFreezeUntil).toBe(0);

        hit(player, petal);
        expect(player.freezeAccumulation).toBe(0);
        expect(player.elementalFreezeUntil).toBe(now + 3000);
    });

    test("Frozen players cannot move until the 3 seconds are over", () => {
        const player = makePlayer();

        player.freezeAccumulation = 10;
        player.applyElementalFreeze(null);
        expect(player.elementalFreezeUntil).toBe(now + 3000);

        player.velocity.x = 20;
        player.update();
        expect(player.x).toBe(0);

        now += 3001;
        player.velocity.x = 20;
        player.update();
        expect(player.x).toBeGreaterThan(0);
    });
});

describe("Frostburn", () => {
    test("deals 8% max health per second in 0.25s ticks and blocks healing", () => {
        const player = makePlayer({ maxHealth: 1000 });
        const source = makeSource();

        player.applyFrostburn(1000, source);

        expect(player.frostburn.until).toBe(now + 1000);
        expect(player.frostburn.totalMs).toBe(1000);
        expect(player.health.noHeal).toBe(true);
        expect(player.health.heal(500)).toBe(0);
        expect(player.health.health).toBe(1000);

        for (let i = 0; i < 4; i++) {
            now += 250;
            player.update();
        }

        // 4 ticks of 2% max health = 8% of 1000.
        expect(player.health.health).toBeCloseTo(920, 6);
        expect(player.frostburn.until).toBe(0);
        expect(player.health.noHeal).toBe(false);
        expect(player.health.heal(50)).toBe(50);
    });

    test("refreshing extends the timer without stacking damage", () => {
        const player = makePlayer({ maxHealth: 1000 });
        const source = makeSource();

        player.applyFrostburn(4000, source);

        now += 1000;
        player.update();
        expect(player.health.health).toBeCloseTo(920, 6);
        expect(player.frostburn.until).toBe(now + 3000);

        // Shorter refresh leaves the current end time alone.
        player.applyFrostburn(2000, source);
        expect(player.frostburn.until).toBe(now + 3000);
        expect(player.frostburn.totalMs).toBe(4000);

        // Longer refresh moves the end time forward.
        player.applyFrostburn(4000, source);
        expect(player.frostburn.until).toBe(now + 4000);
        expect(player.frostburn.totalMs).toBe(4000);

        now += 250;
        player.update();
        expect(player.health.health).toBeCloseTo(900, 6);
    });

    test("blocks natural regeneration and all other healing while active", () => {
        const player = makePlayer({ maxHealth: 1000 });

        player.health.health = 500;
        player.applyFrostburn(4000, makeSource());
        player.health.lastDamaged = now - 60000;
        now += 40;
        player.update();

        expect(player.health.health).toBe(500);

        const control = makePlayer({ maxHealth: 1000 });

        control.health.health = 500;
        control.health.lastDamaged = now - 60000;
        control.update();
        expect(control.health.health).toBeCloseTo(502.5, 6);
    });

    test("is applied by Frostburn-carrying petals on hit", () => {
        const player = makePlayer({ maxHealth: 1000 });
        const petal = makePetal({ freeze: 4, frostburnMs: 4000 });

        hit(player, petal);

        expect(player.frostburn.until).toBe(now + 4000);
        expect(player.freezeAccumulation).toBe(4);
    });

    test("owners build up Chilled and get Frostburn; Frozen only shows its countdown on them", () => {
        const player = makePlayer({ permissions: 2, maxHealth: 1000 });
        const petal = makePetal({ freeze: 4, frostburnMs: 4000 });

        hit(player, petal);
        expect(player.freezeAccumulation).toBe(4);
        expect(player.frostburn.until).toBe(now + 4000);

        hit(player, petal);
        hit(player, petal);

        // Third hit fills the gauge and starts the 3 second countdown.
        expect(player.freezeAccumulation).toBe(0);
        expect(player.elementalFreezeUntil).toBe(now + 3000);
    });

    test("Cryogen projectiles carry Death Mode Frostburn durations", () => {
        const { boss } = makeCryogenFight();

        boss.cryogen.blastTimer = now;
        boss.cryogen.bombTimer = now;
        boss.update();

        const blasts = projectilesOfType("blast");
        expect(blasts.length).toBe(12);
        expect(blasts.every(blast => blast._frostburnMs === 4000)).toBe(true);

        const bombs = projectilesOfType("bomb");
        expect(bombs.length).toBe(3);
        expect(bombs.every(bomb => bomb._frostburnMs === 0)).toBe(true);

        // Bombs only arm their Frostburn after the 2 second harmless period.
        now += 2100;
        bombs[0].update();
        expect(bombs[0].nullCollision).toBe(false);
        expect(bombs[0]._frostburnMs).toBe(6000);
    });

    test("Cryogen Ice Shards carry 4s Frostburn", () => {
        const { boss } = makeCryogenFight();

        boss.cryogen.bombTimer = now;
        boss.update();

        const bomb = projectilesOfType("bomb")[0];

        now += 2100;
        bomb.update();
        expect(bomb._frostburnMs).toBe(6000);

        now += 3000;
        bomb.update();

        const shards = projectilesOfType("shard");
        expect(shards.length).toBe(6);
        expect(shards.every(shard => shard._frostburnMs === 4000)).toBe(true);
    });

    test("Cryogen homing blasts carry 4s Frostburn", () => {
        const { boss } = makeCryogenFight();

        boss.health.health = boss.health.maxHealth * 0.2;
        boss.update();
        expect(boss.cryogen.phase).toBe(7);

        boss.cryogen.homingTimer = now;
        boss.update();

        const homing = projectilesOfType("homing");
        expect(homing.length).toBe(2);
        expect(homing.every(petal => petal._frostburnMs === 4000)).toBe(true);
    });

    test("Cryogen charge hit applies 8s Frostburn and Chilled buildup", () => {
        const { boss, player } = makeCryogenFight();

        boss.x = player.x;
        boss.y = player.y;
        boss.target = player;
        boss.cryogen.charge = { state: "dash", until: now + 420, angle: 0, hit: false, ticks: 0 };
        boss.cryogen.chargeLastX = boss.x;
        boss.cryogen.chargeLastY = boss.y;

        boss.update();

        expect(player.frostburn.until).toBe(now + 8000);
        expect(player.freezeAccumulation).toBe(5);
    });

    test("Cryogen charge also applies Frostburn and Chilled buildup to owners", () => {
        const boss = createBoss({ x: 0, y: 0 }, CRYOGEN, 5);
        const owner = makePlayer({ permissions: 2, maxHealth: 1e9 });

        state.clients.set(1, { body: owner });

        boss.x = owner.x;
        boss.y = owner.y;
        boss.target = owner;
        boss.cryogen.charge = { state: "dash", until: now + 420, angle: 0, hit: false, ticks: 0 };
        boss.cryogen.chargeLastX = boss.x;
        boss.cryogen.chargeLastY = boss.y;

        boss.update();

        expect(owner.freezeAccumulation).toBe(5);
        expect(owner.elementalFreezeUntil).toBe(0);
        expect(owner.frostburn.until).toBe(now + 8000);
    });
});
