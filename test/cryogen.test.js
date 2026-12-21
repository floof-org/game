import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import state from "../public/server/lib/state.js";
import SpatialHashGrid from "../public/server/lib/SpatialHashGrid.js";
import { Mob, Player, createBoss } from "../public/server/lib/Entity.js";
import { mobConfigs, petalConfigs } from "../public/server/lib/config.js";

const WORLD = 1600;
const TICK_MS = 1000 / 22.5;
const CRYOGEN = mobConfigs.find(mob => mob.name === "Cryogen");

const originalDateNow = Date.now;
const originalHasLineOfSight = state.hasLineOfSight;

let now = 0;

function resetWorld() {
    now = 1_700_000_000_000;
    Date.now = () => now;

    state.width = WORLD;
    state.height = WORLD;
    SpatialHashGrid.configure(WORLD, WORLD);
    state.spatialHash.clear();
    state.entities.clear();
    state.clients.clear();
    state.pentagrams.clear();
    state.terrain.clear();
    state.terrainSpatialHash.clear();
    state.mapData = [];
    state.mapSolid = null;
    state.terrainGridWidth = 0;
    state.terrainGridHeight = 0;
    state.isRadial = false;
    state.livingMobCount = 0;
    state.hasLineOfSight = originalHasLineOfSight;
}

beforeEach(() => {
    resetWorld();
});

afterEach(() => {
    Date.now = originalDateNow;
    state.hasLineOfSight = originalHasLineOfSight;
    resetWorld();
});

function makeBoss() {
    const boss = createBoss({ x: -250, y: 0 }, CRYOGEN, 4);
    const player = new Player({ x: 0, y: 0 });

    player.team = 0;
    player.health.set(1e12);
    state.clients.set(1, { body: player });

    return { boss, player };
}

function advance(boss, ms) {
    const ticks = Math.round(ms / TICK_MS);

    for (let i = 0; i < ticks; i++) {
        now += TICK_MS;
        boss.update();
    }
}

function projectiles(type) {
    return [...state.entities.values()].filter(
        entity => entity._cryogenType === type && entity.health?.health > 0
    );
}

describe("Cryogen ice shield", () => {
    test("absorbs all damage until broken, then health takes hits", () => {
        const cryogen = new Mob({ x: 0, y: 0 });
        cryogen.define(CRYOGEN, 0);

        const shield = cryogen.health.shield;
        const maxHealth = cryogen.health.maxHealth;

        expect(shield).toBeCloseTo(maxHealth * 0.2, 6);
        expect(cryogen.health.shieldOnly).toBe(true);

        expect(cryogen.health.damage(shield * 0.5, null)).toBeCloseTo(shield * 0.5, 6);
        expect(cryogen.health.health).toBe(maxHealth);

        expect(cryogen.health.damage(shield, null)).toBeCloseTo(shield * 0.5, 6);
        expect(cryogen.health.shield).toBe(0);
        expect(cryogen.health.health).toBe(maxHealth);

        expect(cryogen.health.damage(10, null)).toBeCloseTo(10, 6);
        expect(cryogen.health.health).toBeCloseTo(maxHealth - 10, 6);
    });

    test("blocks overflow damage from reaching health", () => {
        const cryogen = new Mob({ x: 0, y: 0 });
        cryogen.define(CRYOGEN, 2);

        const shield = cryogen.health.shield;
        const health = cryogen.health.health;

        expect(cryogen.health.damage(shield * 5, null)).toBeCloseTo(shield, 6);
        expect(cryogen.health.shield).toBe(0);
        expect(cryogen.health.health).toBe(health);
    });
});

describe("Cryogen shield ring", () => {
    test("shows 8 inert Hail petals orbiting Cryogen while the shield is up", () => {
        const { boss } = makeBoss();
        const hails = boss._cryogenHails;

        expect(hails.length).toBe(8);
        expect(hails.every(hail => hail.config.name === "Hail" && hail.decorative)).toBe(true);
        expect(hails.every(hail => hail.config.turretAbility === null)).toBe(true);

        // The shared Hail config must stay untouched for player turrets.
        const sharedHail = petalConfigs.find(petal => petal.name === "Hail");
        expect(sharedHail.turretAbility.petalName).toBe("Icicle");

        const hail = hails[0];

        hail.update();
        expect(Math.hypot(hail.x - boss.x, hail.y - boss.y)).toBeCloseTo(boss.size + 52.5, 4);

        // The ring is visual only: it never fires.
        for (let i = 0; i < 5; i++) hail.update();

        const icicles = [...state.entities.values()].filter(
            entity => entity !== hail && entity.config?.name === "icicle.projectile" && entity.parent === boss
        );
        expect(icicles.length).toBe(0);
    });

    test("ring hails and freeze indicators skip collision lookups entirely", () => {
        const { boss, player } = makeBoss();
        const hail = boss._cryogenHails[0];
        const indicator = player.freezeIndicators[0];

        const originalRetrieve = state.spatialHash.retrieve;
        let retrieves = 0;

        state.spatialHash.retrieve = (...args) => {
            retrieves++;
            return originalRetrieve.apply(state.spatialHash, args);
        };

        try {
            hail._AABB = state.spatialHash.getAABB(hail);
            hail.collide();

            indicator._AABB = state.spatialHash.getAABB(indicator);
            indicator.collide();

            expect(retrieves).toBe(0);
        } finally {
            state.spatialHash.retrieve = originalRetrieve;
        }
    });

    test("hides the ring when the shield breaks and shows it again when the shield returns", () => {
        const { boss } = makeBoss();
        const firstHails = boss._cryogenHails;

        boss.health.shield = 0;
        boss.update();

        expect(boss._cryogenHails).toBeNull();
        expect(firstHails.every(hail => !state.entities.has(hail.id))).toBe(true);

        // Phase 3 regenerates the shield, which brings the ring back.
        boss.health.health = boss.health.maxHealth * 0.79;
        boss.update();

        expect(boss.cryogen.phase).toBe(3);
        expect(boss.health.shield).toBeGreaterThan(0);
        expect(boss._cryogenHails?.length).toBe(8);
        expect(boss._cryogenHails.every(hail => state.entities.has(hail.id))).toBe(true);

        // From phase 4 on the shield stays gone, so the ring stays hidden.
        boss.health.shield = 0;
        boss.health.health = boss.health.maxHealth * 0.59;
        boss.update();

        expect(boss.cryogen.phase).toBe(4);
        expect(boss._cryogenHails).toBeNull();
    });
});

describe("Cryogen performance safeguards", () => {
    test("live Cryogen projectiles are capped and destroying one frees a slot", () => {
        const { boss } = makeBoss();
        const cs = boss.cryogen;

        cs.projectiles = 239;
        cs.blastTimer = now;
        boss.update();

        const blasts = projectiles("blast");
        expect(cs.projectiles).toBe(240);
        expect(blasts.length).toBe(1);

        // At the cap no further projectiles spawn.
        cs.blastTimer = now;
        boss.update();
        expect(projectiles("blast").length).toBe(1);

        blasts[0].destroy();
        blasts[0].destroy();
        expect(cs.projectiles).toBe(239);

        cs.blastTimer = now;
        boss.update();
        expect(projectiles("blast").length).toBe(1);
        expect(cs.projectiles).toBe(240);
    });
});

describe("Cryogen Death Mode phases", () => {
    test("starts in phase 2 with a shield and immunity to freezing", () => {
        const { boss } = makeBoss();

        expect(boss.cryogen.phase).toBe(2);
        expect(boss.health.shield).toBeCloseTo(boss.health.maxHealth * 0.2, 6);
        expect(boss.damage).toBe(0);
        expect(boss.cryogen.contactDamage).toBeGreaterThan(0);
        expect(boss.freezeThreshold).toBe(0);

        boss.freezeAccumulation = 100;
        boss.applyElementalFreeze(null);
        expect(boss.elementalFreezeUntil ?? 0).toBe(0);
    });

    test("shields return in phase 3 but never after phase 4", () => {
        const { boss } = makeBoss();
        const shieldMax = boss.cryogen.shieldMax;

        boss.health.shield = 0;
        boss.health.health = boss.health.maxHealth * 0.79;
        boss.update();

        expect(boss.cryogen.phase).toBe(3);
        expect(boss.health.shield).toBeCloseTo(shieldMax, 6);

        boss.health.shield = 0;
        boss.health.health = boss.health.maxHealth * 0.59;
        boss.update();

        expect(boss.cryogen.phase).toBe(4);
        expect(boss.health.shield).toBe(0);

        boss.health.shield = 0;
        boss.health.health = boss.health.maxHealth * 0.49;
        boss.update();

        expect(boss.cryogen.phase).toBe(5);
        expect(boss.health.shield).toBe(0);
    });

    test("uses 80, 60, 50, 35 and 25 percent thresholds", () => {
        const { boss } = makeBoss();
        const steps = [
            [0.79, 3],
            [0.59, 4],
            [0.49, 5],
            [0.34, 6],
            [0.24, 7]
        ];

        for (const [ratio, phase] of steps) {
            boss.health.health = boss.health.maxHealth * ratio;
            boss.update();
            expect(boss.cryogen.phase).toBe(phase);
        }

        // Healing back over a threshold does not move it backwards.
        boss.health.health = boss.health.maxHealth * 0.9;
        boss.update();
        expect(boss.cryogen.phase).toBe(7);
    });
});

describe("Cryogen attack pattern", () => {
    test("phase 2 fires 12 Ice Blast rings every 2 seconds, then spins into a charge", () => {
        const { boss } = makeBoss();

        advance(boss, 1000);
        expect(projectiles("blast").length).toBe(0);

        advance(boss, 300);
        expect(projectiles("blast").length).toBe(12);

        advance(boss, 2000);
        expect(projectiles("blast").length).toBe(24);

        advance(boss, 2060);
        expect(projectiles("blast").length).toBe(36);
        expect(boss.cryogen.charge?.state).toBe("spin");
        expect(boss.cryogen.pendingCharges).toBe(1);
        expect(boss.cryogen.charge.rings).toEqual([10, 10]);
    });

    test("Cryogen projectiles move 20 percent faster", () => {
        const { boss } = makeBoss();

        boss.cryogen.blastTimer = now;
        boss.update();

        const blasts = projectiles("blast");
        expect(blasts.length).toBe(12);
        expect(blasts[0].speed).toBeCloseTo(7 * 1.2, 6);

        boss.cryogen.bombTimer = now;
        boss.update();

        const bombs = projectiles("bomb");
        expect(bombs.length).toBe(3);
        expect(bombs[0].speed).toBeCloseTo(5 * 1.2, 6);
    });

    test("phase 4 doubles the blast rate", () => {
        const { boss } = makeBoss();

        boss.health.shield = 0;
        boss.health.health = boss.health.maxHealth * 0.59;
        boss.update();

        advance(boss, 2400);
        expect(projectiles("blast").length).toBe(24);
    });

    test("phase 5 stops firing blasts", () => {
        const { boss } = makeBoss();

        boss.health.shield = 0;
        boss.health.health = boss.health.maxHealth * 0.49;
        boss.update();

        advance(boss, 4000);
        expect(projectiles("blast").length).toBe(0);
        expect(projectiles("homing").length).toBe(0);
    });

    test("only Ice Bombs ignore line of sight", () => {
        const { boss } = makeBoss();
        state.hasLineOfSight = () => false;

        advance(boss, 10050);

        expect(projectiles("blast").length).toBe(0);
        expect(projectiles("homing").length).toBe(0);
        expect(projectiles("bomb").length).toBe(3);
    });

    test("Ice Bombs are harmless for 2 seconds, then arm and explode into two fans of shards", () => {
        const { boss } = makeBoss();

        boss.cryogen.bombTimer = now;
        boss.update();

        const bombs = projectiles("bomb");
        expect(bombs.length).toBe(3);
        expect(bombs.every(bomb => bomb.nullCollision && bomb.damage === 0)).toBe(true);

        const bomb = bombs[0];

        now += 1900;
        bomb.update();
        expect(bomb.nullCollision).toBe(true);
        expect(bomb.damage).toBe(0);

        now += 200;
        bomb.update();
        expect(bomb.nullCollision).toBe(false);
        expect(bomb.damage).toBeGreaterThan(0);

        now += 3000;
        bomb.update();

        expect(state.entities.has(bomb.id)).toBe(false);
        // Phase 2: two fans of 3 Ice Shards, one along and one against the path.
        expect(projectiles("shard").length).toBe(6);
    });
});
