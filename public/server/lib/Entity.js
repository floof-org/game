import { BIOME_TYPES, CLIENT_BOUND, ENTITY_TYPES, getTerrain, GAMEMODES, petalTierMultiplier, RARITY_SIZE_MULTIPLIERS, RARITY_TABLE, SUMMON_STATS, tiers, WEARABLES } from "../../lib/protocol.js";
import { angleDiff, applyArticle, applyPlural, getDropRarity, lerpAngle, pickWeighted, quickDiff, xpForLevel } from "../../lib/util.js";
import { MobConfig, mobConfigs, PetalConfig, petalConfigs, petalIDOf, mobIDOf, randomPossiblePetal, DROP_LOOKUP, BOSS_ABILITIES, BOSS_STAT_MULTIPLIER, BOSS_SIZE_MULTIPLIER, BOSS_DROP_MULTIPLIER, BOSS_MASS_MULTIPLIER, BOSS_ABILITY_RATE_MULTIPLIER, BOSS_PROJECTILE_DAMAGE_MULTIPLIER } from "./config.js";
import { inSquad, getSquadKey, clientByUserId } from "./squads.js";
import state from "./state.js";
import Vector2D from "./Vector2D.js";
import { broadcastMobSpawn } from "./webhooks.js";
import { ASSEMBLER_CONFIG } from "./menuConfigs.js";

const NEVER_DESPAWN_MOBS = new Set([
    "Oracle",
    "Assembler"
]);

// A petal or projectile can only damage something its owner can see. Without
// this, a player can stand behind a one-cell wall and farm a boss that has no
// way to reach them. Utility projectiles flagged ignoreWalls keep passing
// through walls on purpose.
function petalCanReachTarget(petal, target) {
    if (petal.ignoreWalls || !petal.parent || petal.parent === target) {
        return true;
    }

    return state.hasLineOfSight(petal.parent.x, petal.parent.y, target.x, target.y);
}

// Scratch query box reused for terrain lookups against a collision circle.
const TERRAIN_QUERY = { _AABB: { x1: 0, y1: 0, x2: 0, y2: 0 } };

// Owners (masterPermissions >= 2) ignore the Frozen movement lockout: their
// Chilled gauge fills and a full gauge still shows the Frozen countdown on the
// HUD, but they keep full control of their movement during it.
function isFreezeImmune(entity) {
    if (entity?.type !== ENTITY_TYPES.PLAYER) return false;
    return (entity.client?.masterPermissions ?? 0) >= 2;
}

// Boss abilities and the factory that arms them live next to Mob because they
// need the Petal and Lightning classes. The data itself is in config.js.
function bossFireProjectiles(mob, ability, state) {
    const projectileIndex = petalIDOf(ability.projectile);

    if (projectileIndex < 0) return;

    const projectileConfig = petalConfigs[projectileIndex];
    const count = Math.max(1, ability.count ?? 1);

    const target = mob.target && !mob.target.health.isDead
        ? mob.target
        : null;

    const aimAngle = target
        ? Math.atan2(target.y - mob.y, target.x - mob.x)
        : mob.facing;

    const baseAngle = ability.aimAtTarget || ability.pattern === "aimed" ||
        ability.pattern === "arc" || ability.pattern === "spray"
        ? aimAngle
        : mob.facing;

    const pattern = ability.pattern ?? "ring";

    // Each new volley can rotate a spiral or rotating ring.
    const volley = state?.volleyIndex ?? 0;
    const rotation = volley * (ability.rotationStep ?? 0);

    for (let i = 0; i < count; i++) {
        let angle = baseAngle + rotation;

        switch (pattern) {
            case "ring":
            case "eightWay": {
                angle += (Math.PI * 2 * i) / count;
                break;
            }

            case "arc": {
                const spread = (ability.spreadDegrees ?? 90) * Math.PI / 180;

                angle += count === 1
                    ? 0
                    : -spread / 2 + spread * (i / (count - 1));

                break;
            }

            case "spray": {
                const spread = (ability.spreadDegrees ?? 90) * Math.PI / 180;

                angle += (Math.random() - 0.5) * spread;
                break;
            }

            case "random": {
                angle = Math.random() * Math.PI * 2;
                break;
            }

            case "aimed": {
                // Every projectile follows the same target direction.
                break;
            }

            case "spiral": {
                // A rotating ring. Each subsequent volley changes its orientation by rotationStep.
                angle += (Math.PI * 2 * i) / count;
                break;
            }
        }

        const petal = new Petal(mob, -1, -1);

        petal.define(projectileConfig, mob.rarity);
        petal.index = projectileIndex;
        petal.size = Math.max(1, mob.size / 8) * (ability.sizeMultiplier ?? 1);
        petal.health.set(petal.health.maxHealth * (ability.healthMultiplier ?? 1));
        petal.damage *= (ability.damageMultiplier ?? 1) * BOSS_PROJECTILE_DAMAGE_MULTIPLIER;
        petal.speed = ability.speed ?? 12;
        petal.launched = true;
        petal.range = ability.range ?? 45;
        petal.spinSpeed = 0;
        petal.nullCollision = Boolean(ability.nullCollision);

        petal.x = mob.x + Math.cos(angle) * mob.size * 0.55;
        petal.y = mob.y + Math.sin(angle) * mob.size * 0.55;

        petal.bossMovement = ability.movement
            ? {
                ...ability.movement,
                startX: petal.x,
                startY: petal.y,
                startAngle: angle,
                ticks: 0
            }
            : null;

        petal.facing = angle;
        petal.moveAngle = angle;
    }

    if (state) {
        state.volleyIndex = volley + 1;
    }
}

// The lightning range a non-boss version of this mob would cast at. Bosses use
// the same range so their enlarged body does not extend lightning reach.
function nonBossLightningRange(mob) {
    const tier = mob.config?.tiers?.[mob.rarity];
    const lightning = tier?.lightning;

    if (!lightning) {
        return null;
    }

    const size = tier.size ?? mob.size;

    return Math.min(lightning.range, size * 12 + 50);
}

function triggerBossAbility(mob, ability, state) {
    if (ability.kind === "lightning") {
        const range = nonBossLightningRange(mob) ?? mob.size * (ability.rangeMultiplier ?? 10);
        new Lightning(mob).define(mob.damage * (ability.damageMultiplier ?? 1), range, ability.bounces ?? 1).bounce();
        return;
    }

    if (ability.kind === "heal") {
        if (mob.poison.timer > 0) return;

        mob.health.heal(mob.health.maxHealth * (ability.healRatio ?? .1));
        return;
    }

    bossFireProjectiles(mob, ability, state);
}

function applyBossSpeedAbility(mob, ability) {
    if (mob.bossSpeedOriginalSize === undefined) mob.bossSpeedOriginalSize = mob.size;
    if (mob.bossSpeedOriginalSpeed === undefined) mob.bossSpeedOriginalSpeed = mob.speed;

    mob.size = mob.bossSpeedOriginalSize / (ability.sizeDivisor ?? 1);
    mob.speed = mob.bossSpeedOriginalSpeed * (ability.speedMultiplier ?? 1);
}

function restoreBossSpeedAbility(mob) {
    if (mob.bossSpeedOriginalSize !== undefined) {
        mob.size = mob.bossSpeedOriginalSize;
        mob.bossSpeedOriginalSize = undefined;
    }

    if (mob.bossSpeedOriginalSpeed !== undefined) {
        mob.speed = mob.bossSpeedOriginalSpeed;
        mob.bossSpeedOriginalSpeed = undefined;
    }
}

function updateBossAbilities(mob, now) {
    const abilities = BOSS_ABILITIES[mob.config?.name];

    if (!abilities || !mob.bossAbilities) return false;

    let abilityActive = false;

    for (const [name, ability] of Object.entries(abilities)) {
        const state = mob.bossAbilities[name];

        if (!state) continue;

        if (state.until) {
            if (now < state.until) {
                if (ability.freeze) abilityActive = true;

                if (ability.shotInterval && now >= state.nextShot) {
                    triggerBossAbility(mob, ability, state);
                    state.nextShot = now + ability.shotInterval;
                }

                continue;
            }

            state.until = 0;
            state.nextShot = 0;

            if (ability.sizeDivisor !== undefined) {
                restoreBossSpeedAbility(mob);
            }
        }

        if (now < state.nextAbility) continue;

        state.nextAbility = now + (ability.interval ?? 0) / BOSS_ABILITY_RATE_MULTIPLIER;

        if (!ability.duration) {
            triggerBossAbility(mob, ability, state);
            continue;
        }

        state.until = now + ability.duration;
        state.nextShot = now + (ability.shotInterval ?? 0);

        if (ability.freeze) abilityActive = true;
        if (ability.sizeDivisor !== undefined) applyBossSpeedAbility(mob, ability);

        if (ability.kind && ability.kind !== "projectile") {
            triggerBossAbility(mob, ability, state);
        }

        // Fire the first volley immediately.
        if (ability.shotInterval) {
            triggerBossAbility(mob, ability, state);
        }
    }

    return abilityActive;
}

/** Creates a Mob flagged and armed as a boss. */
export function createBoss(position, config, rarity = 0) {
    const boss = new Mob(position);

    boss.isBoss = true;
    boss.define(config, rarity);

    state.livingBossCount++;
    boss.countedAsBoss = true;

    // Neutral mobs (worker fire ant, shiny ladybug, desert centipede...)
    // still have to fight back when they become bosses.
    boss.aggressive = true;
    boss.neutral = false;

    const abilities = BOSS_ABILITIES[config.name];
    boss.bossAbilities = {};

    if (abilities) {
        const now = Date.now();

        for (const [name, ability] of Object.entries(abilities)) {
            boss.bossAbilities[name] = {
                until: 0,
                nextShot: 0,
                nextAbility: now + (ability.interval ?? 0) / BOSS_ABILITY_RATE_MULTIPLIER,
                volleyIndex: 0
            };
        }
    }

    return boss;
}


// Spawns a hostile copy of a mob the Emerald petal touches. Clone count is
// capped per Emerald petal entity and expires with the clone. Migrated from
// WhiteHole.js.
function spawnEmeraldClone(originalMob, forcedRarity) {
    // Bosses are immune to Emerald duplication.
    if (originalMob?.isBoss) return null;
    const x = originalMob.x + (Math.random() - 0.5) * 20;
    const y = originalMob.y + (Math.random() - 0.5) * 20;
    const mob = new Mob({ x, y });
    mob.define(originalMob.config, forcedRarity ?? originalMob.rarity);
    mob.x = x;
    mob.y = y;
    if (mob.lastGoodPosition) {
        mob.lastGoodPosition.x = x;
        mob.lastGoodPosition.y = y;
    }
    mob.nullCollision = true;
    setTimeout(() => { mob.nullCollision = false; }, 50);
    mob.isEmeraldClone = true;
    mob.isEmeraldCloned = true;
    mob.parent = originalMob;
    mob.owner = null;
    mob.friendly = false;
    mob.target = null;
    return mob;
}

// Roll a config's antShiny rule (if any): when the produced ant matches one of the rule's
// variants it has a chance of coming out as the shiny variant instead. Fallback: the same
// index. Used by the Fire Ant Hole spawn loop and Queen Fire Ant egg hatching.
function rollShiny(rule, index) {
    if (!rule || !rule.variants.includes(index) || Math.random() >= rule.chance) {
        return index;
    }

    return rule.index;
}

// DROP_ANNOUNCE_REQ (drop rarity/amount announcement thresholds) now
// lives in webhooks.js so pickup webhooks gate on it too.

// Mobs that a Ruby summon must never copy, migrated from WhiteHole.js.
const BLOCKED_RUBY_SUMMONS = new Set([
    "Queen Ant Egg",
    "Termite Overmind Egg",
    "Queen Fire Ant Egg",
    "Queen Ant",
    "Queen Fire Ant",
    "Termite Overmind",
    "Fire Ant Hole",
    "Termite Mound",
    "Fire Ant Egg",
    "Ant Egg",
    "Termite Egg",
    "Desert Centipede",
    "Evil Desert Centipede",
    "Ant Hole",
    "Beetle Hole",
    "Beetle Pod",
    "Puddle",
    "Desert Shrub"
]);

// Maps a killer's Ruby tier and the dead mob's rarity to the summon rarity,
// or null when no summon applies. Migrated from WhiteHole.js.
function getRubySummonRarity(rubyTier, mobRarity, config) {
    const data = config?.rubySummonTiers?.[rubyTier];
    if (!data) return null;
    if (mobRarity < data.min) return null;
    if (mobRarity >= data.max) return data.maxSummon;
    if (data.map[mobRarity] !== undefined) return data.map[mobRarity];
    return null;
}

// Petal indices cached once: petalConfigs is static after load, and these
// lookups ran on every collision pair every tick.
const DIAMOND_INDEX = petalConfigs.findIndex(p => p?.name === "Diamond");
const BLOOD_LEAF_INDEX = petalConfigs.findIndex(p => p?.name === "Blood Leaf");
const SHINY_WING_INDEX = petalConfigs.findIndex(p => p?.name === "Shiny Wing");
const URANIUM_INDEX = petalConfigs.findIndex(p => p?.name === "Uranium");
const SHOVEL_INDEX = petalConfigs.findIndex(p => p?.name === "Shovel");
const RUBY_INDEX = petalConfigs.findIndex(p => p?.name === "Ruby");
const CLOVER_INDEX = petalConfigs.findIndex(p => p?.name === "Clover");
const POMEGRANATE_PROJECTILE_INDEX = petalIDOf("projectile.pomegranate");

// Boss is immune to Resin (slow + pacify) and Pincer (poison + slow).
const RESIN_PINCER_SOURCES = new Set(["Resin", "Resin.projectile", "Pincer"]);
const isResinOrPincerSource = ent => RESIN_PINCER_SOURCES.has(ent?.config?.name);

// Records which entity applied a poison, so poison damage ticks can be
// attributed to the damager for loot accounting.
function makeDamagedByEntry(ent) {
    const source = ent?.parent ?? ent;
    const type = source?.type ?? ENTITY_TYPES.PETAL;
    const id = source?.id ?? ent.id;
    const name = type === ENTITY_TYPES.PLAYER ? source.name : (source?.index ?? id);
    const clientID = type === ENTITY_TYPES.PLAYER && source?.client ? source.client.id : null;
    const discordId = type === ENTITY_TYPES.PLAYER && source?.client?.userId
        ? String(source.client.userId)
        : null;

    return { id, type, name, clientID, discordId };
}

// ---------------------------------------------------------------------------
// Cryogen (Tundra boss-like mob) - Death Mode inspired phase AI
// ---------------------------------------------------------------------------
const CRYOGEN_BLAST_INDEX = petalIDOf("icicle.projectile");
const CRYOGEN_SHARD_INDEX = petalIDOf("crystal.projectile");
const CRYOGEN_BOMB_INDEX = petalIDOf("Snow");
const CRYOGEN_SHIELD_RATIO = 0.2;
const CRYOGEN_CHARGE_SPEED = 18;
// All Cryogen projectiles (blasts, homing blasts, shards, bombs) move 20% faster.
const CRYOGEN_PROJECTILE_SPEED_MULTIPLIER = 1.2;
const CRYOGEN_BOMB_FUSE = 5000;
const CRYOGEN_BOMB_HARMLESS_TIME = 2000;
// Safety cap on live Cryogen projectiles so nothing can pile up without bound.
const CRYOGEN_MAX_PROJECTILES = 240;
// Reused query box for bomb wall checks to avoid allocating one per bomb tick.
const CRYOGEN_WALL_PROBE = { _AABB: { x1: 0, y1: 0, x2: 0, y2: 0 } };
// Frostburn durations in Death Mode (Calamity base values doubled).
const CRYOGEN_FROSTBURN_MS = {
    blast: 4000,
    homing: 4000,
    shard: 4000,
    bomb: 6000,
    charge: 8000
};

// ---------------------------------------------------------------------------
// Chilled / Frozen / Frostburn debuffs
// ---------------------------------------------------------------------------
// Chilled has three tiers: each third of the freeze gauge slows movement by
// another 15%. Filling all three tiers triggers a 3 second Frozen state.
const CHILLED_TIER_SLOWS = [0, 0.15, 0.30, 0.45];
const CHILLED_TIERS = 3;
const FROZEN_DURATION_MS = 3 * 1000;
const FROSTBURN_TICK_MS = 250;
const FROSTBURN_DAMAGE_PER_SECOND = 0.08;

export function chilledTierOf(accumulation, threshold) {
    if (!Number.isFinite(threshold) || threshold <= 0) return 0;
    if (!Number.isFinite(accumulation) || accumulation <= 0) return 0;

    const ratio = Math.min(1, accumulation / threshold);
    return Math.min(CHILLED_TIERS, Math.ceil(ratio * CHILLED_TIERS));
}

function cryogenFindTarget(mob) {
    let target = mob.target;
    if (
        target &&
        target.type === ENTITY_TYPES.PLAYER &&
        !target.health.isDead &&
        target.team !== mob.team
    ) {
        return target;
    }

    let best = null;
    let bestDistance = Infinity;

    const consider = entity => {
        if (
            !entity ||
            entity.type !== ENTITY_TYPES.PLAYER ||
            entity.health.isDead ||
            entity.team === mob.team
        ) return;

        const distance = quickDiff(mob, entity);
        if (distance < bestDistance) {
            best = entity;
            bestDistance = distance;
        }
    };

    if (state.clients?.size) {
        for (const client of state.clients.values()) consider(client.body);
    } else {
        for (const entity of state.entities.values()) consider(entity);
    }

    mob.target = best;
    return best;
}

function cryogenTouchesWall(petal) {
    if (
        petal.x - petal.size < -state.width / 2 ||
        petal.x + petal.size > state.width / 2 ||
        petal.y - petal.size < -state.height / 2 ||
        petal.y + petal.size > state.height / 2
    ) {
        return true;
    }

    const box = CRYOGEN_WALL_PROBE._AABB;
    box.x1 = petal.x - petal.size;
    box.y1 = petal.y - petal.size;
    box.x2 = petal.x + petal.size;
    box.y2 = petal.y + petal.size;

    const terrains = state.terrainSpatialHash.retrieve(CRYOGEN_WALL_PROBE);

    for (const terrain of terrains.values()) {
        if (
            terrain.collidable &&
            terrain.polygon.circleIntersects(petal.x, petal.y, petal.size)
        ) {
            return true;
        }
    }

    return false;
}

function cryogenMoveToward(mob, x, y, speed) {
    const dx = x - mob.x;
    const dy = y - mob.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance <= 1) {
        mob.velocity.x = 0;
        mob.velocity.y = 0;
        return;
    }

    mob.velocity.x = dx / distance * speed;
    mob.velocity.y = dy / distance * speed;
    mob.facing = Math.atan2(dy, dx);
}

function cryogenHoverPoint(mob, target, mode) {
    const gap = mob.size + target.size;
    const bob = Math.sin(Date.now() / 1100 + mob.id) * Math.min(40, gap * 0.4);

    if (mode === "above") {
        return { x: target.x + bob, y: target.y - gap - 80 };
    }

    if (mode === "below") {
        return { x: target.x + bob, y: target.y + gap + 55 };
    }

    return { x: target.x, y: target.y };
}

function cryogenMarker(x, y, size, timer, rarity) {
    // A harmless Pentagram instance used only as a telegraph marker.
    try {
        new Pentagram(
            { rarity, health: { isDead: true } },
            { x, y },
            size,
            timer,
            rarity
        );
    } catch (_) {}
}

function cryogenSpawnProjectile(mob, options = {}) {
    const configIndex = options.configIndex ?? CRYOGEN_BLAST_INDEX;
    const config = petalConfigs[configIndex];
    const cs = mob.cryogen;

    if (!config || !cs) return null;
    if ((cs.projectiles ?? 0) >= CRYOGEN_MAX_PROJECTILES) return null;

    const angle = options.angle ?? 0;
    const baseDamage = cs.contactDamage ?? mob.damage ?? 1;
    const petal = new Petal(mob, -1, -1);

    petal.define(config, mob.rarity);
    petal.index = configIndex;
    petal.parent = mob;
    petal.team = mob.team;
    petal._enemy = true;
    petal.size = options.size ?? Math.max(3, mob.size * 0.12);
    petal.damage = options.damage ?? baseDamage * 0.3;
    petal.health.set(Math.max(1, (cs.contactDamage ?? 1) * 0.5));
    petal.speed = (options.speed ?? 7) * CRYOGEN_PROJECTILE_SPEED_MULTIPLIER;
    petal.range = options.range ?? 140;
    petal.launched = true;
    petal.spinSpeed = 0;
    petal.facing = petal.moveAngle = angle;
    petal.x = options.x ?? mob.x + Math.cos(angle) * mob.size * 0.55;
    petal.y = options.y ?? mob.y + Math.sin(angle) * mob.size * 0.55;
    petal.nullCollision = Boolean(options.nullCollision);
    petal.ignoreWalls = Boolean(options.ignoreWalls);
    petal.freezeAccumulation = options.freeze ?? 0;
    petal._cryogenType = options.type ?? "blast";
    // Ice Bombs only arm their Frostburn once the two second harmless period ends.
    petal._frostburnMs = petal._cryogenType === "bomb"
        ? 0
        : (options.frostburnMs ?? CRYOGEN_FROSTBURN_MS[petal._cryogenType] ?? 0);

    cs.projectiles = (cs.projectiles ?? 0) + 1;
    petal._cryogenCounted = true;

    const originalDestroy = petal.destroy.bind(petal);

    petal.destroy = () => {
        if (petal._cryogenCounted) {
            petal._cryogenCounted = false;
            cs.projectiles = Math.max(0, cs.projectiles - 1);
        }

        originalDestroy();
    };

    if (petal._cryogenType === "homing") {
        petal._homingTarget = options.target ?? null;
        const baseUpdate = petal.update.bind(petal);

        petal.update = () => {
            const target = petal._homingTarget;
            if (target && !target.health.isDead) {
                const desired = Math.atan2(target.y - petal.y, target.x - petal.x);
                const diff = angleDiff(desired, petal.moveAngle);
                petal.moveAngle += Math.max(-0.05, Math.min(0.05, diff));
                petal.facing = petal.moveAngle;
            }

            baseUpdate();
        };
    }

    if (petal._cryogenType === "bomb") {
        const phase = cs.phase ?? 2;

        petal._cryogenBomb = {
            start: Date.now(),
            fuse: CRYOGEN_BOMB_FUSE,
            contactDamage: baseDamage * 0.3,
            contactFreeze: 3,
            frostburnMs: options.frostburnMs ?? CRYOGEN_FROSTBURN_MS.bomb,
            // A fan of 3 shards per direction at first, +1 every two phases,
            // travelling faster in later phases.
            shardsPerSpread: 3 + Math.floor((phase - 2) / 2),
            shardSpeed: 5 + Math.min(6, phase - 2) * 0.45
        };

        const baseUpdate = petal.update.bind(petal);

        petal.update = () => {
            const bomb = petal._cryogenBomb;
            if (!bomb || petal._bombExploded) return;

            if (petal.parent?.health?.isDead) {
                petal.destroy();
                return;
            }

            const elapsed = Date.now() - bomb.start;

            // Bombs are harmless for the first two seconds, then arm.
            if (elapsed >= CRYOGEN_BOMB_HARMLESS_TIME && petal.nullCollision) {
                petal.nullCollision = false;
                petal.damage = bomb.contactDamage;
                petal.freezeAccumulation = bomb.contactFreeze;
                petal._frostburnMs = bomb.frostburnMs;
            }

            if (elapsed >= bomb.fuse) {
                cryogenExplodeBomb(petal);
                return;
            }

            baseUpdate();

            if (!petal._bombExploded && cryogenTouchesWall(petal)) {
                cryogenExplodeBomb(petal);
            }
        };
    }

    return petal;
}

function cryogenExplodeBomb(petal) {
    if (!petal || petal._bombExploded) return;
    petal._bombExploded = true;

    const mob = petal.parent;
    const cs = mob?.cryogen;

    if (mob && cs && !mob.health.isDead) {
        const bomb = petal._cryogenBomb ?? {};
        const phase = cs.phase ?? 2;
        const shardsPerSpread = bomb.shardsPerSpread ?? 3 + Math.floor((phase - 2) / 2);
        const shardSpeed = bomb.shardSpeed ?? 5;
        const baseDamage = cs.contactDamage ?? mob.damage ?? 1;
        const forward = petal.moveAngle ?? petal.facing ?? 0;
        const spread = 0.42;

        // Two fans of shards, one forward and one backward along the bomb's path.
        for (let direction = 0; direction < 2; direction++) {
            const baseAngle = forward + direction * Math.PI;

            for (let i = 0; i < shardsPerSpread; i++) {
                const offset = shardsPerSpread === 1
                    ? 0
                    : -spread + 2 * spread * i / (shardsPerSpread - 1);

                cryogenSpawnProjectile(mob, {
                    configIndex: CRYOGEN_SHARD_INDEX,
                    type: "shard",
                    angle: baseAngle + offset,
                    x: petal.x,
                    y: petal.y,
                    size: Math.max(2.5, petal.size * 0.75),
                    damage: baseDamage * 0.16,
                    freeze: 2,
                    speed: shardSpeed,
                    range: 65
                });
            }
        }
    }

    petal.destroy();
}

function cryogenFireRing(mob, count, options = {}) {
    const cs = mob.cryogen;
    if (!cs) return;

    const baseAngle = options.angle ?? 0;
    const baseDamage = cs.contactDamage ?? mob.damage ?? 1;

    for (let i = 0; i < count; i++) {
        const angle = baseAngle + Math.PI * 2 * i / count;
        cryogenSpawnProjectile(mob, {
            configIndex: CRYOGEN_BLAST_INDEX,
            type: "blast",
            angle,
            size: options.size ?? Math.max(4, mob.size * 0.13),
            damage: baseDamage * (options.damageMult ?? 0.3),
            freeze: options.freeze ?? 4,
            speed: options.speed ?? 7,
            range: options.range ?? 150
        });
    }
}

function cryogenFireConcentric(mob, rings, options = {}) {
    const baseAngle = options.angle ?? 0;

    rings.forEach((count, index) => {
        cryogenFireRing(mob, count, {
            ...options,
            angle: baseAngle + index * 0.18
        });
    });
}

function cryogenSpawnBombWave(mob, target, count = 3) {
    if (!target || count <= 0) return;

    const baseAngle = Math.atan2(target.y - mob.y, target.x - mob.x);
    const spread = 0.28;

    for (let i = 0; i < count; i++) {
        const angle = baseAngle + (i - (count - 1) / 2) * spread + (Math.random() - 0.5) * 0.08;
        cryogenSpawnProjectile(mob, {
            configIndex: CRYOGEN_BOMB_INDEX,
            type: "bomb",
            angle,
            speed: 5,
            range: 99999,
            size: Math.max(6, mob.size * 0.18),
            damage: 0,
            freeze: 0,
            ignoreWalls: true,
            nullCollision: true
        });
    }
}

function cryogenSpawnHomingWave(mob, target) {
    if (!target) return;

    const baseAngle = Math.atan2(target.y - mob.y, target.x - mob.x);
    const baseDamage = mob.cryogen?.contactDamage ?? mob.damage ?? 1;

    for (let i = 0; i < 2; i++) {
        const angle = baseAngle + (i === 0 ? -0.45 : 0.45);
        cryogenSpawnProjectile(mob, {
            configIndex: CRYOGEN_BLAST_INDEX,
            type: "homing",
            angle,
            speed: 5,
            range: 140,
            size: Math.max(4, mob.size * 0.12),
            damage: baseDamage * 0.22,
            freeze: 3,
            target
        });
    }
}

function cryogenUpdatePhase(mob, cs, now) {
    const ratio = mob.health.ratio;
    let nextPhase = 2;

    if (ratio <= 0.80) nextPhase = 3;
    if (ratio <= 0.60) nextPhase = 4;
    if (ratio <= 0.50) nextPhase = 5;
    if (ratio <= 0.35) nextPhase = 6;
    if (ratio <= 0.25) nextPhase = 7;

    if (nextPhase <= cs.phase) return;

    cs.phase = nextPhase;
    cs.blastBursts = 0;
    cs.blastTimer = now + 500;
    cs.charge = null;
    cs.pendingCharges = 0;
    cs.chargeCooldownUntil = 0;
    cs.teleportTimer = now + 5000;
    cs.teleportWarn = null;
    cs.bombTimer = now + 800;
    cs.homingTimer = now + 1200;
    cs.hoverSets = 0;

    if (nextPhase <= 3) {
        mob.health.shield = cs.shieldMax;
    }

    if (nextPhase === 6) {
        cs.mode = "phase6Intro";
        cs.pendingCharges = 1;
        cs.charge = {
            state: "spin",
            until: now + 1500,
            rings: []
        };
    } else if (nextPhase >= 7) {
        cs.mode = "hover";
    }

    cryogenMarker(mob.x, mob.y, mob.size * 2.2, 500, mob.rarity);
}

function cryogenUpdateAI(mob, now) {
    const cs = mob.cryogen;
    if (!cs) return;

    const target = cryogenFindTarget(mob);
    cryogenUpdatePhase(mob, cs, now);
    mob.updateCryogenHails();

    const phase = cs.phase;
    const baseDamage = cs.contactDamage ?? mob.damage ?? 1;
    const hasLOS = target
        ? state.hasLineOfSight(mob.x, mob.y, target.x, target.y)
        : false;

    // Phase 4-5 teleport: 2 second visible warning before relocating.
    if (cs.teleportWarn) {
        mob.velocity.x = 0;
        mob.velocity.y = 0;

        if (now >= cs.teleportWarn.at) {
            mob.x = cs.teleportWarn.x;
            mob.y = cs.teleportWarn.y;
            mob.velocity.x = 0;
            mob.velocity.y = 0;
            mob._AABB = state.spatialHash.getAABB(mob);
            cs.teleportWarn = null;
            cs.teleportTimer = now + 5000;
            cs.blastTimer = now + 300;
        }
    }

    if (phase >= 4 && phase < 6 && !cs.teleportWarn && target && now >= cs.teleportTimer) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.max(140, mob.size + target.size + 110);
        let x = target.x + Math.cos(angle) * distance;
        let y = target.y + Math.sin(angle) * distance;

        if (!state.isClearOfTerrain(x, y, mob.size)) {
            const clear = state.findClearPosition(x, y, mob.size);
            if (clear) {
                x = clear.x;
                y = clear.y;
            }
        }

        cs.teleportWarn = { x, y, at: now + 2000 };
        cryogenMarker(x, y, mob.size * 1.4, 2000, mob.rarity);
    }

    // Active spin/charge sequence.
    if (cs.charge) {
        const charge = cs.charge;

        if (charge.state === "spin") {
            mob.velocity.x = 0;
            mob.velocity.y = 0;
            mob.facing += 0.55;

            if (now >= charge.until) {
                charge.state = "dash";
                charge.until = now + 420;
                charge.angle = target
                    ? Math.atan2(target.y - mob.y, target.x - mob.x)
                    : mob.facing;
                charge.hit = false;
                charge.ticks = 0;
                cs.chargeLastX = mob.x;
                cs.chargeLastY = mob.y;
            }

            return;
        }

        if (charge.state === "dash") {
            charge.ticks = (charge.ticks ?? 0) + 1;
            const speed = charge.speed ?? CRYOGEN_CHARGE_SPEED;
            mob.velocity.x = Math.cos(charge.angle) * speed;
            mob.velocity.y = Math.sin(charge.angle) * speed;
            mob.facing = charge.angle;

            if (target && !charge.hit) {
                const dx = target.x - mob.x;
                const dy = target.y - mob.y;
                const hitRadius = mob.size + target.size + 4;

                if (dx * dx + dy * dy <= hitRadius * hitRadius) {
                    charge.hit = true;

                    const dealt = target.health.damage(baseDamage, mob);

                    if (dealt > 0) {
                        const attacker = makeDamagedByEntry(mob);
                        target.damagedBy[attacker.id] ??= [0, attacker.type, attacker.name, attacker.clientID, attacker.discordId];
                        target.damagedBy[attacker.id][0] += dealt;

                        if (target.freezeThreshold > 0) {
                            target.freezeAccumulation = Math.min(
                                target.freezeThreshold,
                                target.freezeAccumulation + 5
                            );
                            target.applyElementalFreeze(mob);
                        }
                    }

                    if (target.type === ENTITY_TYPES.PLAYER && target.applyFrostburn) {
                        target.applyFrostburn(CRYOGEN_FROSTBURN_MS.charge, mob);
                    }
                }
            }

            const moved = Math.hypot(mob.x - cs.chargeLastX, mob.y - cs.chargeLastY);
            cs.chargeLastX = mob.x;
            cs.chargeLastY = mob.y;

            if (now >= charge.until || (charge.ticks > 1 && moved < speed * 0.25)) {
                let rings = charge.rings ?? [];

                if (phase >= 7 && rings.length === 0) {
                    rings = [4, 8, 4];
                }

                const chargeHasLOS = target
                    ? state.hasLineOfSight(mob.x, mob.y, target.x, target.y)
                    : false;

                if (rings.length && chargeHasLOS) {
                    cryogenFireConcentric(mob, rings, {
                        angle: charge.angle,
                        damageMult: 0.28,
                        freeze: 4,
                        speed: 7,
                        range: 150
                    });
                }

                // From Phase 6 on, a dash can release a homing Ice Blast pair.
                if (phase >= 6 && chargeHasLOS) {
                    cryogenSpawnHomingWave(mob, target);
                }

                mob.velocity.x = 0;
                mob.velocity.y = 0;
                cs.pendingCharges = Math.max(0, (cs.pendingCharges ?? 0) - 1);

                if (cs.pendingCharges > 0) {
                    cs.charge = {
                        state: "spin",
                        until: now + 260,
                        rings
                    };
                } else {
                    cs.charge = null;
                    cs.blastBursts = 0;
                    cs.chargeCooldownUntil = now + 700;
                    cs.blastTimer = now + 600;

                    if (cs.mode === "phase6Intro" || cs.mode === "charging") {
                        cs.mode = "hover";
                        cs.bombTimer = now + 600;
                        cs.homingTimer = now + 1000;
                        cs.hoverSets = 0;
                    }
                }
            }

            return;
        }
    }

    if (!target) {
        mob.velocity.x *= 0.9;
        mob.velocity.y *= 0.9;
        return;
    }

    if (phase === 5) {
        // Phase 5 trades the 10 second bomb volley for a smaller burst every 3 seconds.
        if (now >= cs.bombTimer) {
            cryogenSpawnBombWave(mob, target, 2);
            cs.bombTimer = now + 3000;
        }
    } else if (phase < 6 && now >= cs.bombTimer) {
        cryogenSpawnBombWave(mob, target, 3);
        cs.bombTimer = now + 10000;
    }

    if (phase <= 4) {
        if (!cs.teleportWarn) {
            const mode = phase === 2 ? "above" : phase === 3 ? "below" : "chase";

            if (mode === "chase") {
                cryogenMoveToward(mob, target.x, target.y, Math.max(2.2, mob.speed * 0.8));
            } else {
                const point = cryogenHoverPoint(mob, target, mode);
                cryogenMoveToward(mob, point.x, point.y, Math.max(2.4, mob.speed));
            }
        }

        if (now >= cs.blastTimer) {
            if (hasLOS) {
                cryogenFireRing(mob, 12, {
                    angle: Math.random() * Math.PI * 2,
                    damageMult: 0.3,
                    freeze: 4,
                    speed: 7,
                    range: 150
                });
                cs.blastBursts++;
                cs.blastTimer = now + (phase >= 4 ? 1000 : 2000);

                if (cs.blastBursts >= 3) {
                    cs.blastBursts = 0;
                    cs.pendingCharges = phase === 2 ? 1 : 2;
                    cs.charge = {
                        state: "spin",
                        until: now + 450,
                        rings: phase === 2 ? [10, 10] : [8, 8, 8]
                    };
                }
            } else {
                cs.blastTimer = now + 400;
            }
        }

        return;
    }

    if (phase === 5) {
        const dx = target.x - mob.x;
        const dy = target.y - mob.y;
        const distance = Math.hypot(dx, dy) || 1;

        if (now >= cs.chargeCooldownUntil && distance < 420) {
            cs.pendingCharges = 1;
            cs.charge = {
                state: "spin",
                until: now + 220,
                rings: []
            };
            mob.velocity.x = 0;
            mob.velocity.y = 0;
        } else {
            const speed = Math.max(4, mob.speed) * 1.2;
            mob.velocity.x = dx / distance * speed;
            mob.velocity.y = dy / distance * speed;

            // Cryogen spins faster as its health drops further through the phase.
            const ratio = mob.health.ratio;
            mob.facing += 0.16 + Math.max(0, (0.5 - ratio) / 0.15) * 0.16;
        }

        return;
    }

    // Phase 6 and 7: intro charge, then hover and bomb/homing cycles into
    // three rapid charges.
    if (cs.mode === "phase6Intro" && !cs.charge) {
        cs.pendingCharges = 1;
        cs.charge = {
            state: "spin",
            until: now + 1500,
            rings: []
        };
    }

    if (cs.mode === "hover") {
        const point = cryogenHoverPoint(mob, target, "above");
        cryogenMoveToward(mob, point.x, point.y, Math.max(2.6, mob.speed * 1.2));

        if (now >= cs.bombTimer) {
            cryogenSpawnBombWave(mob, target);
            cs.hoverSets++;
            cs.bombTimer = now + 1250;

            if (cs.hoverSets >= 2) {
                cs.hoverSets = 0;
                cs.mode = "charging";
                cs.pendingCharges = 3;
                cs.charge = {
                    state: "spin",
                    until: now + 300,
                    rings: phase >= 7 ? [4, 8, 4] : []
                };
                mob.velocity.x = 0;
                mob.velocity.y = 0;
            }
        }

        if (hasLOS && now >= cs.homingTimer) {
            cryogenSpawnHomingWave(mob, target);
            cs.homingTimer = now + 2500;
        }
    }
}

// Spawns a friendly copy of the dead mob for the killer. At most 20 live Ruby
// summons per client; each expires after its Ruby tier lifetime. Migrated from
// WhiteHole.js.
function spawnRubySummon(deadMob, client, rarity) {
    if (!client || !client.body || client.body.health?.isDead) return;
    if (BLOCKED_RUBY_SUMMONS.has(deadMob.config?.name)) return;
    // Bosses are immune to Ruby conversion: killing a boss never produces a Ruby summon copy.
    if (deadMob?.isBoss) return;

    const rubySlot = client.slots?.find(slot => slot?.id === RUBY_INDEX);
    const lifetime = RUBY_INDEX >= 0
        ? petalConfigs[RUBY_INDEX].rubySummonTiers?.[rubySlot?.rarity ?? 0]?.lifetime
        : null;

    const x = deadMob.x + (Math.random() - 0.5) * 25;
    const y = deadMob.y + (Math.random() - 0.5) * 25;
    const mob = new Mob({ x, y });
    mob.countsTowardsMobCount = false;
    mob.parent = client.body;
    mob.owner = client;
    mob.isSummon = true;
    client.rubySummonCount = (client.rubySummonCount ?? 0) + 1;
    mob.countedSummon = true;
    mob.team = client.body.team;
    mob.friendly = true;
    mob.target = null;
    mob.givesXP = false;
    mob.define(deadMob.config, rarity);
    mob.x = x;
    mob.y = y;
    if (mob.lastGoodPosition) {
        mob.lastGoodPosition.x = x;
        mob.lastGoodPosition.y = y;
    }
    if (lifetime) mob.summonExpireAt = performance.now() + lifetime;
}

const EMPTY_PETAL_CONFIG = new PetalConfig("Empty", 0, 0, 0);
PetalConfig.idAccumulator--;
EMPTY_PETAL_CONFIG.id = 255;
EMPTY_PETAL_CONFIG.tiers.forEach(tier => {
    tier.count = 0;
});

const getDamageCreditEntity = entity => {
    if (entity?.type === ENTITY_TYPES.MOB && entity.team !== -69) {
        let owner = entity.parent;

        while (owner && owner.type !== ENTITY_TYPES.PLAYER) {
            owner = owner.parent;
        }

        if (owner) return owner;
    }

    return entity;
};

export class HealthComponent {
    constructor(x) {
        this.health = x;
        this.maxHealth = x;
        this.lastDamaged = 0;
        this.damageReduction = 0;
        this.invulnerable = false;
        this.onDamage = null;
        this.shield = 0;
        // When true, a nonzero shield absorbs all incoming damage and blocks
        // overflow from reaching health until the shield is fully broken.
        this.shieldOnly = false;
        // While true (Frostburn), no healing of any kind is applied.
        this.noHeal = false;
        this.armor = 0;
        // Zinc reduction is stored per attacker squad so only that squad's
        // hits use the lowered armor gate.
        this.zincDebuffs = new Map();
    }

    heal(y) {
        if (this.noHeal || !Number.isFinite(y) || y <= 0) return 0;

        const before = this.health;
        this.health = Math.min(this.maxHealth, this.health + y);
        return this.health - before;
    }

    applyZincDebuff(squadKey, reduction) {
        if (!squadKey || reduction <= 0) return;

        const now = Date.now();
        const current = this.zincDebuffs.get(squadKey);
        const active = current && current.until > now ? current.reduction : 0;

        this.zincDebuffs.set(squadKey, {
            reduction: Math.max(active, reduction),
            until: now + 60000
        });
    }

    effectiveArmor(damager) {
        if (!this.armor || this.zincDebuffs.size === 0) {
            return this.armor;
        }

        const client = damager?.player?.client ?? damager?.parent?.client ?? damager?.client ?? null;
        const squadKey = client ? getSquadKey(client) : null;

        if (!squadKey) {
            return this.armor;
        }

        const debuff = this.zincDebuffs.get(squadKey);

        if (!debuff) {
            return this.armor;
        }

        if (debuff.until <= Date.now()) {
            this.zincDebuffs.delete(squadKey);
            return this.armor;
        }

        return this.armor * (1 - debuff.reduction / 100);
    }

    set(x, preserve = true) {
        this.health = x * (preserve ? this.ratio : 1);
        this.maxHealth = x;

        this.shield = Math.min(this.shield, this.maxHealth);
    }

    damage(y, damager, ignoreMitigation = false) {
        if (this.invulnerable) {
            return 0;
        }
        let x = y;

        const armor = ignoreMitigation ? 0 : this.effectiveArmor(damager);

        if (armor && x < armor) {
            return 0;
        }
        // const dmg = Math.max(0, Math.min(this.health, x - x * Math.min(.75, this.damageReduction)));
        // this.health = this.health - dmg;
        let damageDone = 0;

        if (this.shield > 0) {
            damageDone = Math.min(this.shield, x);
            this.shield -= damageDone;

            if (this.shieldOnly) {
                this.lastDamaged = Date.now();

                if (this.onDamage) {
                    this.onDamage(damageDone);
                }

                return damageDone;
            }
        }

        if (this.shield <= 0) {
            const remaining = x - damageDone;
            const dmg = Math.max(0, Math.min(this.health, remaining - remaining * (ignoreMitigation ? 0 : Math.min(.75, this.damageReduction))));
            this.health = this.health - dmg;
            damageDone += dmg;
        }

        this.lastDamaged = Date.now();

        if (this.onDamage) {
            this.onDamage(damageDone);
        }

        return damageDone;
    }

    deteriorateShield() {
        this.shield = Math.max(0, this.shield - this.maxHealth * .015 / 23);
    }

    get ratio() {
        return this.maxHealth > 0
            ? Math.max(0, this.health) / this.maxHealth
            : 0;
    }

    get shieldRatio() {
        return this.maxHealth > 0
            ? Math.max(0, this.shield) / this.maxHealth
            : 0;
    }

    get isDead() {
        return this.health <= 0;
    }
}

export class PetalSlot {
    /** @param {Player} player */
    constructor(player, index) {
        this.player = player;
        this.index = index;

        this.rarity = 0;

        /** @type {Petal[]} */
        this.petals = [];
        this.cooldowns = [];

        /** @type {Mob[][]} */
        this.boundMobs = [];

        /** @type {PetalConfig} */
        this.config = null;

        this.amount = 1;
        this.clumps = false;
    }

    get displayRatio() {
        if (this.amount === 0 || this.config.wearable) {
            return 1;
        }

        if (this.petals.every(p => p && p.health.ratio > 0)) {
            return this.petals.reduce((acc, petal) => acc + petal.health.ratio, 0) / this.amount;
        }

        return Math.max(...this.cooldowns) / Math.max(1, this.config.cooldown);
    }

    /** @param {PetalConfig} configType */
    define(configType, rarityID = 0) {
        this.config = configType;
        this.amount = this.config.tiers[rarityID].count;
        this.clumps = this.config.tiers[rarityID].clumps && this.amount > 1;
        this.petals = new Array(this.amount).fill(null);
        this.cooldowns = new Array(this.amount).fill(0);
        this.boundMobs = new Array(this.amount).fill(null).map(() => []);
        this.config.tiers[rarityID].reloadReduction && (this.player.reloadReduction /= (1 + (this.config.tiers[rarityID].reloadReduction / 100)));
        this.player.health.set(Math.max(1e-10, this.player.health.maxHealth + this.config.tiers[rarityID].extraHealth));
        this.player.freezeThreshold += this.config.tiers[rarityID].freezeThreshold;
        this.player.health.damageReduction += this.config.tiers[rarityID].damageReduction;
        const extraSize = this.config.tiers[rarityID].extraSize;
        if (this.config.name === "Air") {
            // Air does not stack: only the highest rarity bonus counts
            const current = this.player.airSizeBonus || 0;
            if (extraSize > current) {
                this.player.size += extraSize - current;
                this.player.airSizeBonus = extraSize;
            }
        } else {
            this.player.size += extraSize;
        }
        this.player.speed *= this.config.tiers[rarityID].speedMultiplier;
        this.rarity = rarityID;

        if (this.config.wearable > 0) {
            this.player.wearing[this.config.wearable] ??= 0;
            this.player.wearing[this.config.wearable]++;

            if (this.config.tiers[this.rarity].damageReflection?.reflection > 0 && this.player.wearing[this.config.wearable] === 1) {
                this.player.damageReflection.reflection += this.config.tiers[this.rarity].damageReflection.reflection;
                this.player.damageReflection.cap += this.config.tiers[this.rarity].damageReflection.cap;
            }
        }

        if (this.config.tiers[this.rarity].extraVision) {
            this.player.extraVision += this.config.tiers[this.rarity].extraVision;
        }

        if (this.config.tiers[this.rarity].absorbsDamage) {
            this.player.absorbStacks.set(this.index, new SpongeStack(this.config.tiers[this.rarity].absorbsDamage.maxDamage, this.config.tiers[this.rarity].absorbsDamage.period));
        }

        if (this.config.attractsAggro) {
            this.player.aggroLevel += this.rarity;
        }

        if (this.player.client) {
            this.player.client.camera.lightingBoost += this.config.extraLighting;
        }

        if (configType.name === "Shade") {
            this.player.hasShade = true;
        }
/*
        // Amulet of Fire aura migrated from WhiteHole.js: while equipped, a
        // fire.aura petal follows the player and burns what it touches.
        if (configType.name === "Amulet of Fire" && !this.player._fireAura) {
            const auraIndex = petalIDOf("fire.aura");
            if (auraIndex >= 0) {
                const aura = new Petal(this.player, -1, -1);
                aura.isAura = true;
                aura.define(petalConfigs[auraIndex], this.rarity);
                aura.parent = this.player;
                aura.team = this.player.team;
                aura.friendly = true;
                aura.nullCollision = true;
                aura._invencibility = true;
                aura.pushability = 0;
                aura.launched = false;
                aura.range = 999999;
                aura.speed = 0;
                aura.spinSpeed = 0;
                this.player._fireAura = aura;
                const oldUpdate = aura.update.bind(aura);
                const player = this.player;
                const slotRarity = this.rarity;
                aura.update = () => {
                    const sizes = globalThis.PETAL_RARITY_SIZES;
                    aura.size = sizes[slotRarity] ?? sizes[sizes.length - 1];
                    aura.x = player.x;
                    aura.y = player.y;
                    aura.velocity.x = player.velocity.x;
                    aura.velocity.y = player.velocity.y;
                    aura.facing = player.facing;
                    if (player.health?.isDead) {
                        aura.destroy();
                        return;
                    }
                    oldUpdate();
                };
            }
        }
*/
        if (configType.name === "Amulet of Ice" && !this.player._iceAura) {
            const auraIndex = petalIDOf("ice.aura");
            if (auraIndex >= 0) {
                const aura = new Petal(this.player, -1, -1);
                aura.isAura = true;
                aura.define(petalConfigs[auraIndex], this.rarity);
                aura.parent = this.player;
                aura.team = this.player.team;
                aura.friendly = true;
                aura.nullCollision = true;
                aura._invencibility = true;
                aura.pushability = 0;
                aura.launched = false;
                aura.range = 999999;
                aura.speed = 0;
                aura.spinSpeed = 0;
                this.player._iceAura = aura;
                const oldUpdate = aura.update.bind(aura);
                const player = this.player;
                const slotRarity = this.rarity;
                aura.update = () => {
                    const sizes = globalThis.PETAL_RARITY_SIZES;
                    aura.size = sizes[slotRarity] ?? sizes[sizes.length - 1];
                    aura.x = player.x;
                    aura.y = player.y;
                    aura.velocity.x = player.velocity.x;
                    aura.velocity.y = player.velocity.y;
                    aura.facing = player.facing;
                    if (player.health?.isDead) {
                        aura.destroy();
                        return;
                    }
                    oldUpdate();
                };
            }
        }
    }

    destroy() {
        if (this.config?.name === "Shade") {
            this.player.hasShade = false;
        }
/*
        if (this.config?.name === "Amulet of Fire" && this.player._fireAura) {
            this.player._fireAura.destroy();
            this.player._fireAura = null;
        }
*/
        if (this.config?.name === "Amulet of Ice" && this.player._iceAura) {
            this.player._iceAura.destroy();
            this.player._iceAura = null;
        }

        this.petals.forEach(petal => petal?.destroy());
        this.player.health.set(this.player.health.maxHealth - this.config.tiers[this.rarity].extraHealth);
        this.player.freezeThreshold -= this.config.tiers[this.rarity].freezeThreshold;
        this.player.health.damageReduction -= this.config.tiers[this.rarity].damageReduction;
        const removedSize = this.config.tiers[this.rarity].extraSize;
        if (this.config.name === "Air") {
            // Recalculate the max Air bonus after this slot is gone
            let maxAir = 0;
            for (const slot of this.player.petalSlots) {
                if (slot && slot !== this && slot.config?.name === "Air") {
                    maxAir = Math.max(maxAir, slot.config.tiers[slot.rarity].extraSize);
                }
            }
            const current = this.player.airSizeBonus || 0;
            if (maxAir < current) {
                this.player.size -= current - maxAir;
                this.player.airSizeBonus = maxAir;
            }
        } else {
            this.player.size -= removedSize;
        }
        this.player.speed /= this.config.tiers[this.rarity].speedMultiplier;
        this.config.tiers[this.rarity].reloadReduction && (this.player.reloadReduction *= (1 + (this.config.tiers[this.rarity].reloadReduction / 100)));
        this.cooldowns = new Array(this.amount).fill(-100);

        this.boundMobs.forEach(mobs => {
            mobs.forEach(mob => {
                if (mob.segmentBodies) {
                    mob.segmentBodies.forEach((segment => {
                        segment.destroy();
                    }));
                }
                mob.destroy();
            });
        });

        if (this.config.wearable > 0) {
            this.player.wearing[this.config.wearable]--;

            if (this.config.tiers[this.rarity].damageReflection?.reflection > 0 && this.player.wearing[this.config.wearable] === 0) {
                this.player.damageReflection.reflection -= this.config.tiers[this.rarity].damageReflection.reflection;
                this.player.damageReflection.cap -= this.config.tiers[this.rarity].damageReflection.cap;
            }
        }

        if (this.config.tiers[this.rarity].extraVision) {
            this.player.extraVision -= this.config.tiers[this.rarity].extraVision;
        }

        if (this.config.tiers[this.rarity].absorbsDamage) {
            let totalDamage = 0
            this.player.absorbStacks.forEach((t => {
                t.stacks.forEach((e => {
                    totalDamage += e.damagePerTick * e.remainingTicks
                }))
            }))
            this.player.health.damage(totalDamage)
            this.player.absorbStacks.delete(this.index);
        }

        if (this.config.attractsAggro) {
            this.player.aggroLevel -= this.rarity;
        }

        if (this.player.client) {
            this.player.client.camera.lightingBoost -= this.config.extraLighting;
        }
    }

    get radianSlots() {
        return this.config?.name === "Moon" ? 0 : this.clumps ? 1 : this.amount;
    }

    update(nSpots, i, orbitRatio) {
        const moonPetal = this.config.name !== "Moon" && !this.config.wearable
            ? this.player.moonPetal
            : null;

        const moonOrbitOffset = 35;

        let orbit = moonPetal
            ? moonPetal.size + 52.5 * (this.config.huddles ? .65 : orbitRatio) + moonOrbitOffset
            : this.player.size + 52.5 * (this.config.huddles ? .65 : orbitRatio);

        if (this.player.hide) {
            this.petals.forEach(petal => petal?.destroy());
            this.cooldowns.fill(0);
            return this.clumps ? i + 1 : i + this.amount;
        }

        if (this.config.wingMovement === true && this.player.attack) {
            orbit += (1 + Math.sin(performance.now() / 125 + this.index)) * (this.player.size * 4);
        }

        for (let j = 0; j < this.amount; j++) {
            const petal = this.petals[j];
            if (petal) {
                if (this.config.tiers[this.rarity].constantHeal !== 0 && this.player.health.ratio <= this.config.healWhenUnder && this.player.health.ratio > 0 && (!this.config.healsInDefense || (!this.player.attack && this.player.defend))) {
                    this.player.health.heal(this.config.tiers[this.rarity].constantHeal);
                }

                if (this.config.healSpit) {
                    petal.range--;

                    if (petal.range <= 0) {
                        petal.range = this.config.healSpit.cooldown;

                        state.spatialHash.retrieve({
                            _AABB: {
                                x1: this.player.x - this.config.healSpit.range,
                                y1: this.player.y - this.config.healSpit.range,
                                x2: this.player.x + this.config.healSpit.range,
                                y2: this.player.y + this.config.healSpit.range
                            }
                        }).forEach(entity => {
                            if (entity.parent.id !== this.player.id || entity.type !== ENTITY_TYPES.PLAYER || entity.health.ratio >= 1) {
                                return;
                            }

                            entity.health.heal(this.config.healSpit.heal * petalTierMultiplier(this.rarity));
                        });
                    }
                }

                if (this.config.tiers[this.rarity].pentagramAbility) {
                    petal.range--;

                    if (petal.range <= 0) {
                        const ability = this.config.tiers[this.rarity].pentagramAbility;
                        petal.range = ability.cooldown;

                        const target = petal.findTarget(ability.range, true);
                        if (target) {
                            new Pentagram(this.player, target, 25 * Math.pow(this.rarity + 1, 1.15), 1000, this.rarity).define(ability.damage, ability.poison.damage, ability.poison.duration, ability.speedDebuff.multiplier, ability.speedDebuff.duration);
                        }
                    }
                }

                if (this.config.shootsOut > -1) {
                    petal.range -= 3;

                    if (petal.range <= 0 && (this.player.attack || this.player.defend)) {
                        const newPet = new Petal(this.player, -1, -1);
                        newPet.x = petal.x;
                        newPet.y = petal.y;
                        newPet.index = this.config.shootsOut;

                        const conf = petalConfigs[this.config.shootsOut];
                        const tier = conf.tiers[this.rarity];

                        newPet.config = conf;
                        newPet.rarity = this.rarity
                        newPet.size = (RARITY_TABLE[this.rarity]?.size ?? 1) * (conf.tiers?.[this.rarity]?.sizeRatio ?? conf.sizeRatio);
                        newPet.health.set(tier.health);
                        newPet.damage = tier.damage;
                        newPet.speed = 0;
                        newPet.spinSpeed = 0;
                        newPet.launched = true;
                        newPet.range = 100;
                        newPet.nullCollision = true;
                        newPet.ignoreWalls = conf.ignoreWalls

                        if (conf.pacify) {
                            newPet.pacify = { chance: conf.pacify.chance };
                        }

                        if (tier.poison) {
                            newPet.poison.toApply.damage = tier.poison.damage;
                            newPet.poison.toApply.timer = tier.poison.duration;
                        }

                        if (conf.enemySpeedDebuff) {
                            newPet.speedDebuff.toApply.multiplier = conf.enemySpeedDebuff.speedMultiplier;
                            newPet.speedDebuff.toApply.timer = conf.enemySpeedDebuff.duration;
                        }

                        // Add velocity so it shoots out
                        const ang = Math.atan2(petal.y - this.player.y, petal.x - this.player.x);
                        newPet.velocity.x = Math.cos(ang) * (this.player.attack ? 25 : 5);
                        newPet.velocity.y = Math.sin(ang) * (this.player.attack ? 25 : 5);

                        petal.health.health = 0;
                    }
                }

                if (this.config.tiers[this.rarity].healing) {
                    let targets = [];

                    state.spatialHash.retrieve({
                        _AABB: {
                            x1: this.player.x - 150,
                            y1: this.player.y - 150,
                            x2: this.player.x + 150,
                            y2: this.player.y + 150
                        }
                    }).forEach(entity => {
                        if (entity.type !== ENTITY_TYPES.MOB && entity.type !== ENTITY_TYPES.PETAL && entity.team === this.player.team) {
                            targets.push(entity);
                        }
                    });

                    let target = null;

                    if (this.player.health.ratio < 1) {
                        target = this.player;
                    } else {
                        let teammates = targets.filter(t => t !== this.player && t.health?.ratio < 1);

                        if (teammates.length > 0) {
                            target = teammates.sort((a, b) => quickDiff(petal, a) - quickDiff(petal, b))[0];
                        }
                    }

                    if (target) {
                        petal.range--;

                        petal.moveAngle = Math.atan2(target.y - petal.y, target.x - petal.x);

                        if (petal.range <= 0) {
                            if (quickDiff(petal, target) < target.size) {
                                target.health.heal(this.config.tiers[this.rarity].healing);
                                petal.destroy();
                            }
                            continue;
                        }
                    } else {
                        petal.range = 22.5 * 1;
                    }
                }

                if (this.config.tiers[this.rarity].shield > 0) {
                    let targets = [];

                    state.spatialHash.retrieve({
                        _AABB: {
                            x1: this.player.x - 150,
                            y1: this.player.y - 150,
                            x2: this.player.x + 150,
                            y2: this.player.y + 150
                        }
                    }).forEach(entity => {
                        if (entity.type !== ENTITY_TYPES.MOB && entity.type !== ENTITY_TYPES.PETAL && entity.team === this.player.team) {
                            targets.push(entity);
                        }
                    });

                    let target = null;

                    if (this.player.health.shieldRatio < .95) {
                        target = this.player;
                    } else {
                        let teammates = targets.filter(t => t !== this.player && t.health?.shieldRatio < .95);

                        if (teammates.length > 0) {
                            target = teammates.sort((a, b) => quickDiff(petal, a) - quickDiff(petal, b))[0];
                        }
                    }

                    if (target) {
                        petal.range--;

                        petal.moveAngle = Math.atan2(target.y - petal.y, target.x - petal.x);

                        if (petal.range <= 0) {
                            if (quickDiff(petal, target) < target.size) {
                                target.health.shield = Math.min(target.health.maxHealth, target.health.shield + this.config.tiers[this.rarity].shield);
                                petal.destroy();
                            }
                            continue;
                        }
                    } else {
                        petal.range = 22.5 * 1;
                    }
                }

                if (!petal.launched) {
                    if (this.config.name === "Moon") {
                        // Moon inherits a small amount of the player's movement,
                        // but never attempts to return to the player's position.
                        petal.moveStrength = 0;
                        petal.velocity.x += this.player.velocity.x * 0.1;
                        petal.velocity.y += this.player.velocity.y * 0.1;
                    } else {
                        let gx = 0, gy = 0;

                        const centerX = moonPetal?.x ?? this.player.x;
                        const centerY = moonPetal?.y ?? this.player.y;

                        if (this.clumps) {
                            const ang = i / nSpots * Math.PI * 2 + this.player.petalRotation;
                            const xx = centerX + Math.cos(ang) * orbit;
                            const yy = centerY + Math.sin(ang) * orbit;

                            const ang2 = j / this.amount * Math.PI * 2 - this.player.petalRotation;
                            let k = petal.size * 2.5;

                            if (this.config.wingMovement === 2) {
                                k *= 1 + Math.sin(performance.now() / 125 + petal.id * 5) * 4;
                            }

                            gx = xx + Math.cos(ang2) * k;
                            gy = yy + Math.sin(ang2) * k;
                        } else {
                            const ang = (i + j) / nSpots * Math.PI * 2 + this.player.petalRotation;

                            gx = centerX + Math.cos(ang) * orbit;
                            gy = centerY + Math.sin(ang) * orbit;
                        }

                        const dx = gx - petal.x;
                        const dy = gy - petal.y;

                        petal.moveStrength = Math.max(1, Math.cbrt(dx * dx + dy * dy) / petal.speed);
                        petal.moveAngle = Math.atan2(dy, dx);
                    }
                }

                if (this.config.launchable && !petal.launched) {
                    petal.facing = (i + j) / nSpots * Math.PI * 2 + this.player.petalRotation;

                    petal.range -= 3;

                    if ((this.player.defend && this.config.launchedSpeed == 0 || this.player.attack) && petal.range <= 0) {
                        petal.launched = true;
                        petal.speed *= this.config.launchedSpeed;
                        petal.range = this.config.launchedRange;

                        // petals with autoLock set target the mob nearest the player, everything else keeps the default nearest-to-self lock
                        if (petal.config.autoLockAngle > 0) {
                            const [ang, targ] = petal.findTargetByPlayerDistanceWithinArc(petal.facing, petal.config.autoLockAngle);

                            petal.launchedAt = targ;
                            petal.moveAngle = ang;
                            petal.facing = petal.moveAngle;
                            petal.moveStrength = 1;
                        } else {
                            // at rarity >= 19 the denominator goes negative and never locks, so clamp to 9 and cap the arc at +/-46.2 degrees
                            const defaultArc = Math.PI * 2 / (7.5 - (.4 * Math.min(this.rarity, 9)));
                            const [ang, targ] = petal.findTargetAngleWithinRadianArc(petal.facing, defaultArc);

                            petal.launchedAt = targ;
                            petal.moveAngle = ang;
                            petal.facing = petal.moveAngle;
                            petal.moveStrength = 1;
                        }

                        this.player.petalSlots[petal.slotIndex].petals[petal.petalIndex] = null;
                        petal.slotIndex = -1;
                        petal.petalIndex = -1;
                    }
                }

                if (this.config.splits) {
                    petal.range -= 2;

                    if (petal.range <= 0 && this.player.attack) {
                        for (let i = 0; i < this.config.splits.count; i++) {
                            const newPet = new Petal(this.player, -1, -1);
                            newPet.rarity = this.rarity
                            newPet.config = petal.config;
                            newPet.index = this.config.splits.index;
                            const conf = petalConfigs[this.config.splits.index];
                            newPet.size = petal.size / this.config.splits.count * 3;
                            newPet.health.set(petal.health.health);
                            newPet.damage = petal.damage;
                            newPet.poison = petal.poison
                            newPet.speed = petal.speed * .8 * (newPet.index === POMEGRANATE_PROJECTILE_INDEX ? 1.5 : 1);
                            newPet.spinSpeed = petal.spinSpeed;
                            newPet.launched = true;
                            newPet.range = conf?.wallBounces != null ? 292 : 100;
                            newPet.wallBouncesLeft = conf?.wallBounces ?? 0;
                            newPet.facing = newPet.moveAngle = Math.PI * 2 / this.config.splits.count * i + petal.facing + petal.moveAngle;
                            newPet.x = petal.x;
                            newPet.y = petal.y;
                        }

                        petal.health.health = 0;
                    }
                }

                if (this.config.wingMovement === true) {
                    petal.facing += .15;
                }

                if (this.config.tiers[this.rarity].spawnable) {
                    petal.range--;

                    if (petal.range <= 0) {
                        const spawnable = this.config.tiers[this.rarity].spawnable;
                        let spawnConfig = mobConfigs[spawnable.index];

                        // The summon takes its rarity from the config table rather than from the summoning
                        // petal, which is what every setSpawnable call already describes. Mob.define clamps
                        // it to the mob's own tier count. Damage and health are scaled by the spawnable
                        // multipliers (1.5 and 3), tuned up and down from the WhiteHole.js base of 1 and 6.
                        const spawnRarity = spawnable.rarity;

                        const fireAmuletIndex = petalIDOf("Amulet of Fire");
                        const iceAmuletIndex = petalIDOf("Amulet of Ice");

                        let equippedAmulet = -1;

                        for (const slot of this.player.client?.slots ?? []) {
                            if (slot?.id === fireAmuletIndex || slot?.id === iceAmuletIndex) {
                                equippedAmulet = slot.id;
                                break;
                            }
                        }

                        if (equippedAmulet === fireAmuletIndex && spawnConfig.name === "Sandstorm") {
                            const firestormIndex = mobIDOf("Firestorm (Summon)");

                            if (firestormIndex >= 0) {
                                spawnConfig = mobConfigs[firestormIndex];
                            }
                        } else if (equippedAmulet === iceAmuletIndex && spawnConfig.name === "Sandstorm") {
                            const blizzardIndex = mobIDOf("Blizzard (Summon)");

                            if (blizzardIndex >= 0) {
                                spawnConfig = mobConfigs[blizzardIndex];
                            }
                        }

                        const mob = new Mob(petal);
                        mob.parent = this.player;
                        mob.team = this.player.team;
                        mob.friendly = true;
                        state.livingMobCount--;
                        mob.define(spawnConfig, spawnRarity);
                        mob.health.maxHealth *= spawnable.healthMultiplier;
                        mob.health.health *= spawnable.healthMultiplier;
                        mob.damage *= spawnable.damageMultiplier;

                        this.boundMobs[j].push(mob);
                        petal.health.health = 0;

                        if (mob.segmentBodies) {
                            mob.segmentBodies.forEach((segment => {
                                segment.size = mob.size
                                segment.health = mob.health
                                segment.damage = mob.damage
                            }));
                        }
                    }
                }
            } else {
                if (this.boundMobs[j].length > 0) {
                    this.boundMobs[j] = this.boundMobs[j].filter(mob => mob && !mob.health.isDead);

                    if (this.boundMobs[j].length > 0) {
                        continue;
                    }
                }

                this.cooldowns[j] += this.player.reloadReduction;
                if (this.cooldowns[j] >= this.config.cooldown) {
                    this.petals[j] = new Petal(this.player, this.index, j);
                    this.petals[j].define(this.config, this.rarity);
                    this.cooldowns[j] = 0;
                }
            }
        }

        return this.config.name === "Moon" ? i : this.clumps ? i + 1 : i + this.amount;
    }

    get gui() {
        return {
            index: this.config.id,
            rarity: this.rarity,
            alive: this.petals.some(p => p?.health.ratio > 0),
            cooldown: Math.min(...this.cooldowns) / this.config.cooldown,
        };
    }
}

class SpongeStack {
    constructor(maxDamage = 1024, periodInTicks = 96, maxStacks = 8) {
        this.maxDamage = maxDamage;
        this.ticks = periodInTicks;
        this.maxStacks = maxStacks;

        /** @type {{damagePerTick:number,remainingTicks:number}[]} */
        this.stacks = [];
    }

    addStack(damage) {
        if (this.stacks.length >= this.maxStacks || damage <= 0 || damage >= this.maxDamage) {
            return false;
        }

        this.stacks.push({
            damagePerTick: damage / this.ticks,
            remainingTicks: this.ticks
        });

        return true;
    }

    tick() {
        let damage = 0;

        for (let i = 0; i < this.stacks.length; i++) {
            damage += this.stacks[i].damagePerTick;

            if (--this.stacks[i].remainingTicks <= 0) {
                this.stacks.splice(i--, 1);
            }
        }

        return damage;
    }
}

export class Gun {
    /** @param {Entity} entity */
    constructor(entity) {
        this.entity = entity;

        this.petalIndex = 0;
        this.range = 0;
        this.reload = 0;
        this.tick = 0;
        this.delay = 0;

        this.animation = 0;
        this.animationDirection = 0;

        this.length = 0;
        this.width = 0;
        this.angle = 0;
        this.offset = 0;
        this.direction = 0;

        this.health = 0;
        this.damage = 0;
        this.speed = 0;
    }

    update() {
        this.tick++;
        this.animation += this.animationDirection;

        if (this.animation <= .8) {
            this.animationDirection = .1;
        }

        if (this.animation >= 1) {
            this.animation = 1;
            this.animationDirection = 0;
        }

        let fire = false;

        if (this.entity.type === ENTITY_TYPES.MOB) {
            fire = this.entity.target && this.entity.target.health.ratio > 0;
        } else if (this.entity.type === ENTITY_TYPES.PETAL) {
            fire = this.entity.parent.attack;
        }

        if (!fire) {
            this.tick = Math.min(this.tick, this.reload * this.delay);
            return;
        }

        if (this.tick >= this.reload) {
            this.tick = 0;
            this.shoot();
        }
    }

    shoot() {
        let gx = this.offset * Math.cos(this.entity.facing + this.direction) + this.length * Math.cos(this.entity.facing + this.angle),
            gy = this.offset * Math.sin(this.entity.facing + this.direction) + this.length * Math.sin(this.entity.facing + this.angle);

        const bullet = new Petal(this.entity.parent, -1, -1);
        bullet.define(petalConfigs[this.petalIndex], this.entity.rarity);
        bullet.x = this.entity.x + gx * this.entity.size;
        bullet.y = this.entity.y + gy * this.entity.size;
        bullet.size = this.entity.size * this.width;
        bullet.facing = this.entity.facing + this.angle;

        bullet.speed = this.speed;
        bullet.damage = this.damage;
        bullet.range = this.range;
        bullet.launched = true;

        bullet.health.set(this.health);

        bullet.velocity.x = Math.cos(bullet.facing) * bullet.speed;
        bullet.velocity.y = Math.sin(bullet.facing) * bullet.speed;

        this.animation = 1;
        this.animationDirection = -1;
    }
}

export class Entity {
    static idAccumulator = 1; // 0 is reserved for the protocol as a flag

    constructor(position = { x: 0, y: 0 }) {
        this.id = Entity.idAccumulator++;
        this.parent = this;

        this.x = position.x;
        this.y = position.y;
        this.size = 20;
        this.width = 1;
        this.height = 1;
        this.facing = 0;
        this.speed = 4;
        this.velocity = new Vector2D(0, 0);
        this.health = new HealthComponent(10);
        this.type = ENTITY_TYPES.STANDARD;
        this.friction = .5;
        this.damage = 5;
        this.freezeAccumulation = 0;
        this.freezeThreshold = 0;
        this.elementalFreezeUntil = 0;
        this.elementalFreezeSource = null;

        this.pushability = 1;
        this.density = 1;
        this.damageReflection = {
            reflection: 0,
            cap: 0
        };
        this.healBack = 0;
        this.aggroLevel = 0;

        this.canBeViewed = true;

        this.nullCollision = false;

        this.hit = 0;

        this.collisionIDs = new Set();

        this.damagedBy = {};

        this.speedDebuff = {
            multiplier: 1,
            timer: 0,

            toApply: {
                multiplier: 1,
                timer: 0
            }
        };

        this.poison = {
            damage: 0,
            timer: 0,

            toApply: {
                damage: 0,
                timer: 0
            }
        };

        /** @type {Map<number,SpongeStack>} */
        this.absorbStacks = new Map();

        this.lastGoodPosition = {
            x: this.x,
            y: this.y
        };

        // Throttles the expensive search for a clear position when an entity is
        // stuck inside terrain, for example because it spawned inside a wall.
        this.terrainRescueAt = 0;

        /** @type {Gun[]} */
        this.guns = [];

        state.entities.set(this.id, this);
    }

    initializeFreezeIndicators() {
        this.freezeIndicators = [];

        // One indicator per Chilled tier plus the Frozen state.
        for (let i = 0; i < CHILLED_TIERS; i++) {
            const index = petalIDOf(`Freeze Indicator ${i + 1}`);

            if (index < 0) continue;

            const indicator = new Petal(this, -1, -1);
            indicator.define(petalConfigs[index], 0);

            indicator.isFreezeIndicator = true;
            indicator.health.invulnerable = true;

            indicator.speed = 0;
            indicator.spinSpeed = 0;
            indicator.nullCollision = true;
            indicator.launched = false;

            this.freezeIndicators.push(indicator);
        }
    }

    applyElementalFreeze(source) {
        const now = Date.now();

        if (this.health.isDead) return;
        if (!Number.isFinite(this.freezeThreshold) || this.freezeThreshold <= 0) return;
        if (this.elementalFreezeUntil > now) return;
        if (this.freezeAccumulation < this.freezeThreshold) return;

        this.freezeAccumulation = 0;
        this.elementalFreezeUntil = now + FROZEN_DURATION_MS;
        this.elementalFreezeSource = source;
    }

    bindToRoom() {
        if (state.isRadial) {
            const angle = Math.atan2(this.y, this.x);
            const dstSqr = this.x * this.x + this.y * this.y;
            const max = state.width / 2;

            if (dstSqr > max * max) {
                const newDst = Math.sqrt(max * max - 1);
                this.x = Math.cos(angle) * newDst;
                this.y = Math.sin(angle) * newDst;
            }

            return;
        }

        this.x = Math.max(-state.width / 2, Math.min(state.width / 2, this.x));
        this.y = Math.max(-state.height / 2, Math.min(state.height / 2, this.y));
    }

    findTarget(range, random = false) {
        const retrieved = state.spatialHash.retrieve({
            _AABB: { x1: this.x - range, y1: this.y - range, x2: this.x + range, y2: this.y + range }
        });

        const valid = retrieved.values().filter(entity => !(
            NEVER_DESPAWN_MOBS.has(entity.config?.name) ||
            entity.parent.id === this.parent.id ||
            entity.parent.team === this.parent.team ||
            entity.type === ENTITY_TYPES.PETAL ||
            entity.hide
        ));
        if (valid.length === 0) return null;
        if (random) return valid[Math.floor(Math.random() * valid.length)];

        // Highest aggro, tie-break nearest. Petals carry their own aggro
        // (e.g. a placed-down Lens), everyone else uses their parent's.
        // Bosses ignore both Lens petals and Lightbulb aggro entirely.
        const getAggro = e => this.isBoss ? 0 : ((e.aggroLevel ?? 0) > 0 ? e.aggroLevel : (e.parent?.aggroLevel ?? 0));
        let best = null, bestD = 0;
        for (const e of valid) {
            const d = quickDiff(this, e);
            const a = getAggro(e);
            if (best === null || a > getAggro(best) || (a === getAggro(best) && d < bestD)) best = e, bestD = d;
        }

        return best;
    }

    update() {
        if (this.health.isDead) {
            this.destroy();
            return;
        }

        if (this.poison.timer > 0) {
            const source = this.poison.source;
            const dealt = this._invencibility
                ? 0
                : this.health.damage(this.poison.damage);

            // Poison damage counts as loot damage when it clears armor. Damage
            // fully blocked by armor deals nothing and contributes nothing.
            if (dealt > 0 && source && (this.type === ENTITY_TYPES.MOB || this.type === ENTITY_TYPES.PLAYER)) {
                let existing = this.damagedBy[source.id];

                if (!existing) {
                    existing = [0, source.type, source.name, source.clientID, source.discordId ?? null];
                }
                existing[0] += dealt;
                this.damagedBy[source.id] = existing;
            }

            this.poison.timer--;
        }

        if (this.absorbStacks.size > 0) {
            let damage = 0;

            this.absorbStacks.forEach(stack => {
                damage += stack.tick();
            });

            this.health.damage(damage);
        }

        if (this.speedDebuff.timer > 0) {
            this.velocity.multiply(this.speedDebuff.multiplier);
            this.speedDebuff.timer--;
        }

        // Chilled tiers: tier 1/2/3 slow movement by 15/30/45%.
        const chilledTier = (this.type === ENTITY_TYPES.MOB || this.type === ENTITY_TYPES.PLAYER)
            ? chilledTierOf(this.freezeAccumulation, this.freezeThreshold)
            : 0;
        const chilledMovementMultiplier = 1 - (CHILLED_TIER_SLOWS[chilledTier] ?? 0);

        this.velocity.multiply(chilledMovementMultiplier);

        // Movement start, used to sweep mob collision so a fast mob cannot
        // tunnel through a thin wall between two ticks.
        this._terrainStartX = this.x;
        this._terrainStartY = this.y;

        if (this._onLava) {
            this.velocity.multiply(1 / 3);
        }

        // Frozen locks players in place, except owners: they still see the
        // Frozen countdown on the HUD but keep moving freely.
        if (this.type === ENTITY_TYPES.PLAYER && this.elementalFreezeUntil > Date.now() && !isFreezeImmune(this)) {
            this.velocity.x = 0;
            this.velocity.y = 0;
        }

        this.x += this.velocity.x;
        this.y += this.velocity.y;

        if (this._onLava) {
            this.velocity.multiply(3);
        }

        if (this.speedDebuff.timer > 0) {
            this.velocity.divide(this.speedDebuff.multiplier);
        }

        this.velocity.divide(chilledMovementMultiplier);

        this.velocity.multiply(this.config?.name === "Ice Cube"
            ? 1
            : this.friction * (this._onIce ? 0.98 : 1)
        );

        if (this.freezeIndicators) {
            const frozen = this.elementalFreezeUntil > Date.now();
            // One mark per filled Chilled tier; all three light up while Frozen.
            const marks = frozen ? CHILLED_TIERS : chilledTier;

            const hpBarSize = this.type === ENTITY_TYPES.PLAYER
                ? this.size
                : Math.max(this.size, 30);

            const hpBarWidth = this.type === ENTITY_TYPES.PLAYER
                ? 3
                : 5 + 0.1 * this.size;

            // Scale indicators with their owner
            const indicatorSize = Math.max(12, this.size * 0.25);
            const spacing = indicatorSize * 1.5;

            const startX = this.x - hpBarSize + 5;
            let indicatorY = this.y + hpBarSize + 24 + hpBarWidth / 2;

            if (this.type === ENTITY_TYPES.PLAYER) {
                indicatorY += 4;
            }

            for (let i = 0; i < this.freezeIndicators.length; i++) {
                const indicator = this.freezeIndicators[i];

                if (!indicator) continue;

                if (i < marks) {
                    indicator.size = indicatorSize;

                    // Place each mark beside the previous one.
                    indicator.x = startX + i * spacing;
                    indicator.y = indicatorY;
                } else {
                    indicator.x = indicator.y = -0.75 * state.width;
                }
            }
        }

        this._AABB = state.spatialHash.getAABB(this);
        if (this.canBeViewed) {
            state.viewsSpatialHash.insert(this);
        }
        state.spatialHash.insert(this);
        this.collisionIDs.clear();
        this.hit = Math.max(0, this.hit - 1);

        if (this.dandelionCooldown > 0) {
            this.dandelionCooldown--
        }
    }

    collide() {
        // Freeze indicators and decorative entities never collide physically.
        // Skipping the lookup here matters: every parked freeze indicator sits
        // in the same far corner cells, so scanning them against each other was
        // quadratic in the number of mobs on the map.
        if (this.isFreezeIndicator || this.decorative) {
            return;
        }

        const collisions = state.spatialHash.retrieve(this);

        collisions.forEach(/** @param {Entity} other */ other => {
            if (this.collisionIDs.has(other.id) || other.collisionIDs.has(this.id) || this.id === other.id || (this.parent.id === other.parent.id && this.type !== other.type)) {
                return;
            }

            if (this.isFreezeIndicator || other.isFreezeIndicator) {
                return;
            }

            // Decorative entities (Cryogen's inert shield ring) never interact physically.
            if (this.decorative || other.decorative) {
                return;
            }

            if (this.config?.name === "Oracle" || other.config?.name === "Oracle") {
                return;
            }

            if (this.config?.name === "Assembler" || other.config?.name === "Assembler") {
                return;
            }

            this.collisionIDs.add(other.id);
            other.collisionIDs.add(this.id);

            // Lilypad aura healing migrated from WhiteHole.js: an invisible
            // Lilypad.aura heals any summon it overlaps once per second.
            // This must run before the same-team petal filter below, since a
            // summon and its aura always share a team.
            const isLilypadAura = ent => ent.type === ENTITY_TYPES.PETAL && ent.config?.name === "Lilypad.aura";
            const isSummon = ent => ent.type === ENTITY_TYPES.MOB && ent.team !== -69;

            if ((isLilypadAura(this) && isSummon(other)) || (isLilypadAura(other) && isSummon(this))) {
                const dx = this.x - other.x;
                const dy = this.y - other.y;

                if (dx !== 0 || dy !== 0) {
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (this.size + other.size >= dist) {
                        const aura = isLilypadAura(this) ? this : other;
                        const summon = aura === this ? other : this;

                        if (summon.config?.name !== "Lilypad (Summon)") {
                            const now = Date.now();

                            summon._lilypadAuraHealUntil ??= 0;

                            if (now >= summon._lilypadAuraHealUntil) {
                                const tier = aura.config?.tiers?.[aura.rarity];
                                const ratio = tier?.summonHealing ?? 0;

                                if (ratio > 0 && summon.health?.maxHealth > 0) {
                                    summon.health.heal(summon.health.maxHealth * ratio);
                                }

                                summon._lilypadAuraHealUntil = now + 1000;
                            }
                        }
                    }
                }

                return;
            }

            if (this.parent.team === other.parent.team && (this.type === ENTITY_TYPES.PETAL || other.type === ENTITY_TYPES.PETAL || (this.type === ENTITY_TYPES.PLAYER && other.type === ENTITY_TYPES.MOB) || (other.type === ENTITY_TYPES.PLAYER && this.type === ENTITY_TYPES.MOB))) {
                return;
            }

            // Shovel phase migrated from WhiteHole.js: while equipped and
            // ready, any collision phases that side for 5s (70s cooldown),
            // skipping all damage for its players and petals.
            const shovelIndex = SHOVEL_INDEX;
            const shovelOwnerOf = entity => entity?.player?.client ?? entity?.parent?.client ?? entity?.client ?? null;
            const hasShovel = entity => {
                const client = shovelOwnerOf(entity);
                if (!client || shovelIndex < 0) return false;
                return client.slots?.some(slot => slot?.id === shovelIndex);
            };
            const normalizeShovel = ent => {
                if (ent.shovelTimerUntil == null || ent.shovelTimerUntil === 0) ent.shovelTimerUntil = -1;
                if (ent.shovelCooldownUntil == null || ent.shovelCooldownUntil === 0) ent.shovelCooldownUntil = -1;
            };
            normalizeShovel(this);
            normalizeShovel(other);
            {
                const now = Date.now();
                if (this.shovelCooldownUntil > 0 && now >= this.shovelCooldownUntil) {
                    this.shovelTimerUntil = -1;
                    this.shovelCooldownUntil = -1;
                }
                if (other.shovelCooldownUntil > 0 && now >= other.shovelCooldownUntil) {
                    other.shovelTimerUntil = -1;
                    other.shovelCooldownUntil = -1;
                }
                const startShovel = ent => {
                    ent.shovelTimerUntil = now + 5000;
                    ent.shovelCooldownUntil = now + 70000;
                };
                const isPlayerOrPetal = ent => ent.type === ENTITY_TYPES.PLAYER || ent.type === ENTITY_TYPES.PETAL;
                const isActive = ent => hasShovel(ent) && ent.shovelTimerUntil > now;
                const isReady = ent => hasShovel(ent) && ent.shovelTimerUntil < 0 && ent.shovelCooldownUntil < 0;
                if (isReady(this)) startShovel(this);
                else if (isReady(other)) startShovel(other);
                if ((isActive(this) && isPlayerOrPetal(this)) || (isActive(other) && isPlayerOrPetal(other))) {
                    return;
                }
            }

            if (this.type === ENTITY_TYPES.MOB && other.type === ENTITY_TYPES.MOB && this.team === other.team && this.segmentID > -1 && other.segmentID > -1) {
                if (this.segmentID === other.segmentID) {
                    return;
                }
            }

            const dx = this.x - other.x;
            const dy = this.y - other.y;
            const distSqr = dx * dx + dy * dy;

            if (distSqr === 0 || this.size + other.size < Math.sqrt(distSqr)) {
                return;
            }

            // Sapphire transforms a mob into its boss version if no boss is alive.
            const trySapphire = (source, target) => {
                if (
                    source.type !== ENTITY_TYPES.PETAL ||
                    source.config?.name !== "Sapphire" ||
                    target.type !== ENTITY_TYPES.MOB ||
                    target.isBoss ||
                    target.health?.isDead ||
                    !target.config
                ) return null;

                if ((state.livingBossCount ?? 0) > 0) return null;

                const tierData = source.sapphireTiers?.[source.rarity];

                if (!tierData) return null;

                if (tierData.min !== null && target.rarity < tierData.min) return null;
                if (tierData.max !== null && target.rarity > tierData.max) return null;

                const config = target.config;
                const rarity = target.rarity;
                const position = { x: target.x, y: target.y };

                target.adminKilled = true;
                target.destroy();

                return createBoss(position, config, rarity);
            };

            trySapphire(this, other) || trySapphire(other, this);

            // Sap explosion
            const trySapExplosion = (source, target) => {
                if (
                    source.type !== ENTITY_TYPES.PETAL ||
                    source.config?.name !== "Sap" ||
                    target.type !== ENTITY_TYPES.MOB ||
                    source.sapExplosionTriggered
                ) return;

                const explosionConfig = mobConfigs.find(config => config?.name === "sap.explosion");
                if (!explosionConfig) return;

                source.sapExplosionTriggered = true;

                const explosion = new Mob(source);

                explosion.team = source.team;
                explosion.friendly = source.friendly;
                explosion.parent = source.parent;

                explosion.define(explosionConfig, source.rarity);

                explosion.damage = source.damage * 3;
                explosion.size = source.size * 15;

                explosion.speed = 0;
                explosion.moveStrength = 0;
                explosion.velocity.x = 0;
                explosion.velocity.y = 0;

                explosion.sapExplosionStartSize = explosion.size;
                explosion.sapExplosionStartTime = performance.now();
                explosion.sapExplosionDuration = 1000;
            };

            trySapExplosion(this, other);
            trySapExplosion(other, this);

            // Resin pacify migrated from WhiteHole.js: a pacifying projectile
            // has a small chance per collision to calm a mob for 5 minutes.
            const tryPacify = (mob, source) => {
                if (mob?.type !== ENTITY_TYPES.MOB || mob.health?.isDead || !source?.pacify || mob.isBoss) return;
                const now = Date.now();
                if (mob.pacifiedUntil && mob.pacifiedUntil > now) return;
                if (Math.random() < source.pacify.chance) {
                    mob.pacifiedUntil = now + 5 * 60 * 1000;
                    mob.aggressive = false;
                    mob.neutral = false;
                    mob.target = null;
                    mob.targetTick = 999999999;
                    mob.moveTarget = null;
                    mob.velocity.x *= 0.25;
                    mob.velocity.y *= 0.25;
                }
            };
            tryPacify(this, other);
            tryPacify(other, this);

            if (this.parent.team !== other.parent.team && !this.spawnInvincibility && !other.spawnInvincibility) {
                // A petal or projectile cannot hurt anything on the far side of a
                // wall. This runs before any damage math so armor, reflection and
                // lifesteal all stay consistent with the skipped hit.
                if ((this.type === ENTITY_TYPES.PETAL && !petalCanReachTarget(this, other)) ||
                    (other.type === ENTITY_TYPES.PETAL && !petalCanReachTarget(other, this))) {
                    return;
                }

                const isInvincible = ent => !!ent?._invencibility;

                // Fire auras damage through nullCollision, as in WhiteHole.js.
                const isAura = ent =>
                    ent.type === ENTITY_TYPES.PETAL &&
                    ["fire.aura", "ice.aura"].includes(ent.config?.name);
                if ((!this.nullCollision && !other.nullCollision) || isAura(this) || isAura(other)) {
                    let otherDamageDone = 0,
                        thisDamageDone = 0;

                    thisDamageDone += this.damage;
                    otherDamageDone += other.damage;

                    const ownerClientOf = entity => entity.player?.client ?? entity.parent?.client ?? entity.client ?? null;
                    // Dice crits migrated from WhiteHole.js, without the armor gate:
                    // a crit always rolls, regardless of the target's armor.
                    // Equipped Clovers add their dupe chance on top, stacking.
                    const rollDiceCrit = entity => {
                        if (!entity.dice) return null;
                        let chance = entity.dice.chance;
                        const client = ownerClientOf(entity);
                        if (client && CLOVER_INDEX >= 0) {
                            for (const slot of client.slots ?? []) {
                                if (slot?.id === CLOVER_INDEX) {
                                    chance += petalConfigs[CLOVER_INDEX]?.cloverTiers?.[slot.rarity]?.chance ?? 0;
                                }
                            }
                        }
                        return Math.random() <= chance ? entity.dice.multiDamage : entity.dice.damage;
                    };
                    const thisCrit = rollDiceCrit(this);
                    if (thisCrit !== null) thisDamageDone = thisCrit;
                    const otherCrit = rollDiceCrit(other);
                    if (otherCrit !== null) otherDamageDone = otherCrit;



                    if (this.extraDamage) if (other.health.ratio > this.extraDamage.minHp && other.health.ratio < this.extraDamage.maxHp) {
                        thisDamageDone += this.damage * this.extraDamage.multiplier;
                    }

                    if (other.extraDamage) if (this.health.ratio > other.extraDamage.minHp && this.health.ratio < other.extraDamage.maxHp) {
                        otherDamageDone += other.damage * other.extraDamage.multiplier;
                    }

                    // Gemstone combat bonuses migrated from WhiteHole.js: Diamond
                    // reduces incoming damage while Blood Leaf and Shiny Wing add
                    // bonus damage to their own petals.
                    const hasPetalEquipped = (client, index) => {
                        if (index < 0) return false;
                        return client?.slots?.some(slot => slot?.id === index) ?? false;
                    };
                    const getDiamondReduction = entity => {
                        const client = ownerClientOf(entity);
                        if (!client || !hasPetalEquipped(client, DIAMOND_INDEX)) return 0;
                        return globalThis.DIAMOND_TABLE?.[entity.rarity] ?? 0;
                    };
                    const getBloodLeafBonus = entity => {
                        if (entity.config?.name !== "Blood Leaf") return 0;
                        const client = ownerClientOf(entity);
                        if (!client || !hasPetalEquipped(client, BLOOD_LEAF_INDEX)) return 0;
                        const data = globalThis.BLOOD_LEAF_TABLE?.[entity.rarity];
                        if (!data) return 0;
                        const kills = client.bloodLeafKills?.[entity.rarity] ?? 0;
                        return Math.min(kills * data.perKill, data.cap);
                    };
                    const getShinyWingBonus = entity => {
                        if (entity.config?.name !== "Shiny Wing") return 0;
                        const client = ownerClientOf(entity);
                        if (!client || !hasPetalEquipped(client, SHINY_WING_INDEX)) return 0;
                        const data = globalThis.SHINY_WING_TABLE?.[entity.rarity];
                        if (!data) return 0;
                        const baseSpeed = 0.125;
                        const speed = entity.parent?.rotationSpeed ?? entity.player?.rotationSpeed ?? baseSpeed;
                        const normalized = Math.max(0, (speed - baseSpeed) / baseSpeed);
                        return Math.min(normalized * data.perSpeed, data.cap);
                    };

                    otherDamageDone *= (1 - getDiamondReduction(this));
                    thisDamageDone *= (1 - getDiamondReduction(other));

                    const getCopperBonus = (entity, target) => {
                        if (!entity.copper) return 1;
                        if (!target?.health) return 1;

                        const health = target.health.health;
                        const maxHealth = target.health.maxHealth;

                        if (maxHealth <= 0 || health / maxHealth >= 0.5) return 1;

                        return 15;
                    };

                    thisDamageDone *= getCopperBonus(this, other);
                    otherDamageDone *= getCopperBonus(other, this);

                    const thisLeafBonus = getBloodLeafBonus(this);
                    const otherLeafBonus = getBloodLeafBonus(other);
                    if (thisLeafBonus > 0) thisDamageDone *= (1 + thisLeafBonus);
                    if (otherLeafBonus > 0) otherDamageDone *= (1 + otherLeafBonus);

                    const thisWingBonus = getShinyWingBonus(this);
                    const otherWingBonus = getShinyWingBonus(other);
                    if (thisWingBonus > 0) thisDamageDone *= (1 + thisWingBonus);
                    if (otherWingBonus > 0) otherDamageDone *= (1 + otherWingBonus);

                    // If invincible then deal no damage.
                    if (isInvincible(this)) otherDamageDone = 0;
                    if (isInvincible(other)) thisDamageDone = 0;

                    // track the damage actually dealt; damage fully blocked by armor / damageReduction must not count toward loot
                    let thisDealt = 0,
                        otherDealt = 0;

                    if (this.absorbStacks.size > 0) {
                        let done = false;

                        this.absorbStacks.forEach(stack => {
                            if (!done && stack.addStack(otherDamageDone)) {
                                done = true;
                            }
                        });

                        if (!done) {
                            thisDealt = this.health.damage(otherDamageDone, other);
                        }
                    } else {
                        thisDealt = this.health.damage(otherDamageDone, other);
                    }

                    if (other.absorbStacks.size > 0) {
                        let done = false;

                        other.absorbStacks.forEach(stack => {
                            if (!done && stack.addStack(thisDamageDone)) {
                                done = true;
                            }
                        });

                        if (!done) {
                            otherDealt = other.health.damage(thisDamageDone, this);
                        }
                    } else {
                        otherDealt = other.health.damage(thisDamageDone, this);
                    }

                    if (this.config?.name === "Starfish" && this.type === ENTITY_TYPES.MOB && other.config?.name === "Dandelion") {
                        this.dandelionCooldown = 1 + (0.5 * other.rarity)
                    }

                    // Fixed damage reflection migrated from WhiteHole.js: Salt
                    // Flat returns a flat amount of damage to whatever hurt it,
                    // ignoring damage scaling and armor.
                    if (this.fixedDamageReflection?.damage > 0 && !other.parent.spawnInvincibility && thisDealt > 0) {
                        if (isSummon(other)) {
                            other.health.damage(this.fixedDamageReflection.damage);
                        } else {
                            other.parent.health.damage(this.fixedDamageReflection.damage);
                        }
                    }

                    if (other.fixedDamageReflection?.damage > 0 && !this.parent.spawnInvincibility && otherDealt > 0) {
                        if (isSummon(this)) {
                            this.health.damage(other.fixedDamageReflection.damage);
                        } else {
                            this.parent.health.damage(other.fixedDamageReflection.damage);
                        }
                    }

                    // Thorn spawn migrated from WhiteHole.js: a hurt mob with
                    // thorns fires a thorn projectile in a random direction.
                    const trySpawnThorn = (mob, other) => {
                        if (mob?.type !== ENTITY_TYPES.MOB || mob.health?.isDead || !mob.config?.thornSpawn) {
                            return;
                        }
                        const now = Date.now();
                        if (mob.freezeUntil > now) {
                            return;
                        }
                        const thornData = mob.config.thornSpawn;
                        const thornConfig = mob._thornConfig ?? petalConfigs.find(p => p?.name === thornData.mobName);
                        if (!thornConfig) {
                            return;
                        }
                        mob._thornConfig = thornConfig;
                        if (Math.random() >= thornData.chance) {
                            return;
                        }
                        try {
                            const thorn = new Petal(mob, -1, -1);
                            thorn.define(thornConfig, mob.rarity);
                            const scale = mob.size / 40;
                            thorn.size *= scale;
                            thorn.launched = true;
                            const angle = Math.random() * Math.PI * 2;
                            const speed = thornData.speed ?? 12;
                            thorn.velocity.x = Math.cos(angle) * speed;
                            thorn.velocity.y = Math.sin(angle) * speed;
                            thorn.moveAngle = angle;
                            thorn.facing = angle;
                            thorn.range = 45;
                        } catch (err) { }
                    };
                    if (thisDealt > 0) {
                        trySpawnThorn(this, other);
                    }
                    if (otherDealt > 0) {
                        trySpawnThorn(other, this);
                    }

                    // Blood Light self damage migrated from WhiteHole.js.
                    {
                        let bloodLightSource = null;
                        if (this?.bloodLight) bloodLightSource = this;
                        else if (other?.bloodLight) bloodLightSource = other;
                        const bloodOwner = bloodLightSource?.parent?.health
                            ? bloodLightSource.parent
                            : bloodLightSource?.parent?.parent?.health
                                ? bloodLightSource.parent.parent
                                : null;
                        if (bloodOwner) {
                            const petalTierRatio = Number.isFinite(bloodLightSource?.bloodLight?.ratio)
                                ? bloodLightSource.bloodLight.ratio
                                : 0;
                            const damage = Number.isFinite(bloodLightSource?.damage) ? bloodLightSource.damage : 0;
                            const selfDamage = damage * petalTierRatio;
                            if (Number.isFinite(selfDamage) && selfDamage > 0) {
                                const reduction = getDiamondReduction(bloodOwner);
                                bloodOwner.health.damage(selfDamage * (1 - reduction));
                            }
                        }
                    }

                    // Pomegranate self damage migrated from WhiteHole.js.
                    {
                        const projectileIndex = POMEGRANATE_PROJECTILE_INDEX;
                        const isPomegranateProjectile = obj => obj && obj.index === projectileIndex && obj.type === ENTITY_TYPES.PETAL && obj.launched === true;
                        let pomegranateSource = null;
                        if (this?.pomegranate || isPomegranateProjectile(this)) pomegranateSource = this;
                        else if (other?.pomegranate || isPomegranateProjectile(other)) pomegranateSource = other;
                        const owner = pomegranateSource?.parent?.health
                            ? pomegranateSource.parent
                            : pomegranateSource?.parent?.parent?.health
                                ? pomegranateSource.parent.parent
                                : null;
                        if (owner) {
                            let ratio = 0;
                            if (Number.isFinite(pomegranateSource?.pomegranate?.ratio)) {
                                ratio = pomegranateSource.pomegranate.ratio;
                            } else if (isPomegranateProjectile(pomegranateSource)) {
                                const table = globalThis.POMEGRANATE_TABLE || [];
                                const tier = pomegranateSource.rarity ?? 0;
                                ratio = 0.01 * (table[tier] ?? table[table.length - 1] ?? 1);
                            }
                            const damage = Number.isFinite(pomegranateSource?.damage) ? pomegranateSource.damage : 0;
                            const selfDamage = damage * ratio;
                            if (selfDamage > 0) {
                                const reduction = getDiamondReduction(owner);
                                owner.health.damage(selfDamage * (1 - reduction));
                            }
                        }
                    }

                    // Emerald cloning migrated from WhiteHole.js: an Emerald petal
                    // duplicates the mob it touches, within per-tier rarity bounds.
                    {
                        let emeraldSource = null;
                        if (this.emerald) emeraldSource = this;
                        else if (other.emerald) emeraldSource = other;
                        if (emeraldSource) {
                            const emerald = emeraldSource.emerald;
                            const now = Date.now();
                            const source = emeraldSource === this ? other : this;
                            const valid = source && source.type === ENTITY_TYPES.MOB && !source.isEmeraldClone && !source.isEmeraldCloned && !this.isEmeraldClone && !other.isEmeraldClone && !this.isEmeraldCloned && !other.isEmeraldCloned && !source.isBoss && source.config;
                            if (valid) {
                                const cooldownReady = (now - emerald.lastProc) >= emerald.cooldown;
                                const underLimit = emerald.activeClones < emerald.maxClones;
                                if (cooldownReady && underLimit) {
                                    let allowed = true;
                                    let finalRarity = source.rarity;
                                    const tier = emeraldSource.rarity;
                                    const tierData = emeraldSource.emeraldTiers?.[tier];
                                    if (tierData) {
                                        if (tierData.min !== null && source.rarity < tierData.min) allowed = false;
                                        if (tierData.max !== null && source.rarity > tierData.max) finalRarity = tierData.max;
                                    }
                                    if (allowed) {
                                        source.isEmeraldCloned = true;
                                        const clone = spawnEmeraldClone(source, finalRarity);
                                        if (clone) {
                                            emerald.activeClones++;
                                            emerald.lastProc = now;
                                            const oldDeathEvent = clone.deathEvent;
                                            clone.deathEvent = () => {
                                                emerald.activeClones--;
                                                if (oldDeathEvent) {
                                                    try { oldDeathEvent(); } catch (e) { console.error("Emerald clone destroy error:", e); }
                                                }
                                            };
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Zinc armor reduction is tracked per attacker squad. The
                    // target's armor is never mutated, so a squad without Zinc
                    // still has to break the original armor gate.
                    {
                        let zincSource = null;

                        if (this.zinc) zincSource = this;
                        else if (other.zinc) zincSource = other;

                        if (zincSource) {
                            const target = zincSource === this ? other : this;

                            if (target?.type === ENTITY_TYPES.MOB && target.config) {
                                const reduction = globalThis.ZINC_TABLE?.[zincSource.rarity] ?? 0;
                                const client = ownerClientOf(zincSource);

                                if (reduction > 0 && target.armor > 0 && client) {
                                    target.health.applyZincDebuff(getSquadKey(client), reduction);
                                }
                            }
                        }
                    }

                    // Dark Spine instantly kills bosses below a certain health requirement.
                    {
                        let spineSource = null;

                        if (this.darkSpine) spineSource = this;
                        else if (other.darkSpine) spineSource = other;

                        if (spineSource) {
                            const target = spineSource === this ? other : this;

                            if (target?.type === ENTITY_TYPES.MOB && target.isBoss) {
                                const threshold = globalThis.DARK_SPINE_TABLE?.[spineSource.rarity] ?? 0;

                                // A shield that must be broken first also protects the boss from execute effects.
                                if (threshold > 0 && target.health?.maxHealth > 0 && !(target.health.shieldOnly && target.health.shield > 0)) {
                                    const healthRatio = target.health.health / target.health.maxHealth;

                                    if (healthRatio <= threshold) {
                                        target.health.health = 0;
                                    }
                                }
                            }
                        }
                    }

                    // Uranium freeze migrated from WhiteHole.js.
                    {
                        const uraniumIndex = URANIUM_INDEX;
                        const hasUranium = entity => {
                            const client = entity?.player?.client ?? entity?.parent?.client ?? entity?.client ?? null;
                            if (!client || uraniumIndex < 0) return false;
                            return client.slots?.some(slot => slot?.id === uraniumIndex);
                        };
                        let uraniumSource = null;
                        if (hasUranium(this)) uraniumSource = this;
                        else if (hasUranium(other)) uraniumSource = other;
                        if (uraniumSource?.uranium || uraniumSource?.uraniumTiers) {
                            const target = uraniumSource === this ? other : this;
                            if (target.type === ENTITY_TYPES.MOB && !target.isBoss && target.config?.name !== "Cryogen" && uraniumSource.config) {
                                const now = Date.now();
                                let duration = 0;
                                let cooldown = 2500;
                                let allowed = false;
                                const tier = uraniumSource.rarity;
                                const tierData = uraniumSource.uraniumTiers?.[tier];
                                if (tierData) {
                                    duration = tierData.duration ?? 0;
                                    cooldown = tierData.cooldown ?? 2500;
                                    allowed = duration > 0;
                                    if (tierData.min != null && target.rarity < tierData.min) allowed = false;
                                    if (tierData.max != null && target.rarity > tierData.max) allowed = false;
                                }
                                const lastProc = uraniumSource.uranium?.lastProc ?? 0;
                                if (allowed && now - lastProc >= cooldown) {
                                    uraniumSource.uranium ??= {};
                                    uraniumSource.uranium.lastProc = now;
                                    target.freezeUntil = Math.max(target.freezeUntil, now + duration);
                                }
                            }
                        }
                    }

                    if (this.damageReflection?.reflection > 0 && !other.parent.spawnInvincibility) {
                        if (this.damageReflection.cap > 0) {
                            other.parent.health.damage(Math.min(other.parent.health.maxHealth * this.damageReflection.cap, this.damageReflection.reflection * otherDamageDone));
                        } else {
                            other.parent.health.damage(this.damageReflection.reflection * otherDamageDone);
                        }
                    }

                    if (other.damageReflection?.reflection > 0 && !this.parent.spawnInvincibility) {
                        if (other.damageReflection.cap > 0) {
                            this.parent.health.damage(Math.min(this.parent.health.maxHealth * other.damageReflection.cap, other.damageReflection.reflection * thisDamageDone));
                        } else {
                            this.parent.health.damage(other.damageReflection.reflection * thisDamageDone);
                        }
                    }

                    if (this.healBack !== 0) {
                        this.parent.health.heal(this.healBack * thisDamageDone);
                    }

                    if (other.healBack !== 0) {
                        other.parent.health.heal(other.healBack * otherDamageDone);
                    }

                    if (Number.isFinite(this.health?.health) && Number.isFinite(other.health?.health)) {
                        this.hit = 3;
                        other.hit = 3;
                    }

                    if (this.type === ENTITY_TYPES.MOB && this.neutral) {
                        this.target = other.parent;
                    }

                    if (other.type === ENTITY_TYPES.MOB && other.neutral) {
                        other.target = this.parent;
                    }

                    // Credit damage dealt by summoned mobs to their owning player.
                    const thisCredit = getDamageCreditEntity(this);
                    const otherCredit = getDamageCreditEntity(other);

                    // thisDealt is the damage this took, otherDealt is the damage other took.
                    if (thisDealt > 0 && (this.type === ENTITY_TYPES.PLAYER || this.type === ENTITY_TYPES.MOB)) {
                        const credit = otherCredit;

                        if (this.parent && this.config?.name === "Leech") {
                            let existing = this.parent.damagedBy[credit.id];

                            if (!existing) {
                                const source = makeDamagedByEntry(credit);
                                existing = [0, source.type, source.name, source.clientID, source.discordId];
                            }

                            existing[0] += thisDealt;
                            this.parent.damagedBy[credit.id] = existing;
                        } else {
                            let existing = this.damagedBy[credit.id];

                            if (!existing) {
                                const source = makeDamagedByEntry(credit);
                                existing = [0, source.type, source.name, source.clientID, source.discordId];
                            }

                            existing[0] += thisDealt;
                            this.damagedBy[credit.id] = existing;
                        }
                    }

                    if (otherDealt > 0 && (other.type === ENTITY_TYPES.PLAYER || other.type === ENTITY_TYPES.MOB)) {
                        const credit = thisCredit;

                        if (other.parent && other.config?.name === "Leech") {
                            let existing = other.parent.damagedBy[credit.id];

                            if (!existing) {
                                const source = makeDamagedByEntry(credit);
                                existing = [0, source.type, source.name, source.clientID, source.discordId];
                            }

                            existing[0] += otherDealt;
                            other.parent.damagedBy[credit.id] = existing;
                        } else {
                            let existing = other.damagedBy[credit.id];

                            if (!existing) {
                                const source = makeDamagedByEntry(credit);
                                existing = [0, source.type, source.name, source.clientID, source.discordId];
                            }

                            existing[0] += otherDealt;
                            other.damagedBy[credit.id] = existing;
                        }
                    }

                    if (this.type === ENTITY_TYPES.PLAYER) {
                        this.petalSlots.forEach((slot => {
                            slot.petals.forEach((petal => {
                                if (petal?.lightning?.lightningOnParentHit) {
                                    new Lightning(this).define(petal.lightning.damage, petal.lightning.range, petal.lightning.bounces, petal.rarity).bounce();
                                    petal.lightning.chargesLeft--;
                                    petal.health.health = petal.health.maxHealth / petal.lightning.charges * petal.lightning.chargesLeft
                                }
                            }))
                        }))
                    }

                    if (this.type === ENTITY_TYPES.PETAL && this.lightning !== null && this.lightning.chargesLeft > 0 && !this.lightning.lightningOnParentHit) {
                        new Lightning(this.parent).define(this.lightning.damage, this.lightning.range, this.lightning.bounces).bounce();

                        if (this.lightning.charges > 1) {
                            this.lightning.chargesLeft--;
                            this.health.health = this.health.maxHealth / this.lightning.charges * this.lightning.chargesLeft;
                        }
                    }

                    if (other.type === ENTITY_TYPES.PLAYER) {
                        other.petalSlots.forEach((slot => {
                            slot.petals.forEach((petal => {
                                if (petal?.lightning?.lightningOnParentHit) {
                                    new Lightning(other).define(petal.lightning.damage, petal.lightning.range, petal.lightning.bounces, petal.rarity).bounce();
                                    petal.lightning.chargesLeft--;
                                    petal.health.health = petal.health.maxHealth / petal.lightning.charges * petal.lightning.chargesLeft
                                }
                            }))
                        }))
                    }

                    if (other.type === ENTITY_TYPES.PETAL && other.lightning !== null && other.lightning.chargesLeft > 0 && !other.lightning.lightningOnParentHit) {
                        new Lightning(other.parent).define(other.lightning.damage, other.lightning.range, other.lightning.bounces).bounce();

                        if (other.lightning.charges > 1) {
                            other.lightning.chargesLeft--;
                            other.health.health = other.health.maxHealth / other.lightning.charges * other.lightning.chargesLeft;
                        }
                    }
                }


                const applyFreezeAccumulation = (source, target) => {
                    if (
                        source.type !== ENTITY_TYPES.PETAL ||
                        (target.type !== ENTITY_TYPES.MOB && target.type !== ENTITY_TYPES.PLAYER)
                    ) return;

                    const amount = source.freezeAccumulation;
                    const threshold = target.freezeThreshold;

                    if (!Number.isFinite(amount) || amount === 0) return;
                    if (!Number.isFinite(threshold) || threshold <= 0) return;
                    if (target.health.isDead) return;
                    if ((target.elementalFreezeUntil ?? 0) > Date.now()) return;

                    target.freezeAccumulation = Math.max(
                        -threshold,
                        Math.min(
                            target.freezeAccumulation + amount,
                            threshold
                        )
                    );

                    target.applyElementalFreeze(source);

                };

                applyFreezeAccumulation(this, other);
                applyFreezeAccumulation(other, this);

                const applyFrostburnHit = (source, target) => {
                    if (source.type !== ENTITY_TYPES.PETAL) return;
                    if (target.type !== ENTITY_TYPES.PLAYER) return;
                    if (!(source._frostburnMs > 0)) return;
                    if (target.health.isDead) return;

                    target.applyFrostburn(source._frostburnMs, source.parent ?? source);
                };

                applyFrostburnHit(this, other);
                applyFrostburnHit(other, this);

                if (this.speedDebuff.toApply.timer > 0 && !(other.isBoss && isResinOrPincerSource(this))) {
                    other.speedDebuff.multiplier = this.speedDebuff.toApply.multiplier;
                    other.speedDebuff.timer = this.speedDebuff.toApply.timer;
                }

                if (other.speedDebuff.toApply.timer > 0 && !(this.isBoss && isResinOrPincerSource(other))) {
                    this.speedDebuff.multiplier = other.speedDebuff.toApply.multiplier;
                    this.speedDebuff.timer = other.speedDebuff.toApply.timer;
                }

                if (this.poison.toApply.timer > 0) {
                    other.poison.damage = this.poison.toApply.damage;
                    other.poison.timer = this.poison.toApply.timer;
                    other.poison.source = makeDamagedByEntry(this);
                }

                if (other.poison.toApply.timer > 0) {
                    this.poison.damage = other.poison.toApply.damage;
                    this.poison.timer = other.poison.toApply.timer;
                    this.poison.source = makeDamagedByEntry(other);
                }
            }

            if (!this.nullCollision && !other.nullCollision && !this.phases && !other.phases) {
                const angle = Math.atan2(dy, dx);
                const combinedSize = this.size + other.size;
                const strength = combinedSize - Math.sqrt(distSqr);
                const mySizeRatio = this.size / combinedSize;
                const otherSizeRatio = other.size / combinedSize;

                this.velocity.x += Math.cos(angle) * strength * this.pushability * other.density * otherSizeRatio;
                this.velocity.y += Math.sin(angle) * strength * this.pushability * other.density * otherSizeRatio;

                other.velocity.x -= Math.cos(angle) * strength * other.pushability * this.density * mySizeRatio;
                other.velocity.y -= Math.sin(angle) * strength * other.pushability * this.density * mySizeRatio;
            }
        });
    }

    collideTerrain() {

        if (this.config?.name === "Oracle") {
            return;
        }
        if (this.config?.name === "Assembler") {
            return;
        }
        // Mobs use a circular one-tile collision handled separately. Player
        // summons are MOB entities too, so they follow the same branch.
        // Players and petals still collide with their full body.
        if (this.type === ENTITY_TYPES.MOB) {
            this.collideTerrainCenter();
            return;
        }

        const radius = this.size;
        const padding = 3;
        const retrieved = state.terrainSpatialHash.retrieve(this);

        /** @type {Terrain[]} */
        const collisionResponses = [];

        let touchingIce = false;
        let touchingLava = false;
        let touchingIceBricks = false;

        retrieved.forEach(/** @param {Terrain} terrain */ terrain => {
            if (!terrain.polygon.circleIntersects(this.x, this.y, radius)) {
                return;
            }

            // Ice: special movement effect, without physical collision.
            if (terrain.blockType === 1) {
                touchingIce = true;
                return;
            }

            // Lava: damages players, without physical collision.
            if (terrain.blockType === 4) {
                if (this.type === ENTITY_TYPES.PLAYER) {
                    touchingLava = true;
                }

                return;
            }

            // Ice bricks: hide players while touching them, without physical collision.
            if (terrain.blockType === 5 && this.type === ENTITY_TYPES.PLAYER) {
                touchingIceBricks = true;
                return;
            }

            if (terrain.collidable) {
                const resolution = terrain.polygon.resolve(this.x, this.y, radius, padding);
                this.x = resolution.x;
                this.y = resolution.y;

                if (this.config?.bumblebeeMovement) {
                    this.movementAngle = Math.random() * Math.PI * 2;
                }

                collisionResponses.push(terrain);
            }
        });

        this._onLava = touchingLava;

        if (this.type === ENTITY_TYPES.PLAYER) {
            this.hide = touchingIceBricks;
        }

        if (touchingLava) {
            const damage = this.health.maxHealth * 0.001;

            this.health.damage(damage);
            this.hit = 3;
        }

        if (collisionResponses.length > 0) {
            this.velocity.multiply(.5);
        } else {
            this.lastGoodPosition = {
                x: this.x,
                y: this.y
            };
        }

        // Ice movement.
        if (touchingIce) {
            const maxIceSpeed = this.speed * 4.5;

            // Gradually accelerate toward the ice speed limit.
            const currentSpeed = Math.sqrt(
                this.velocity.x ** 2 + this.velocity.y ** 2
            );

            if (currentSpeed < maxIceSpeed) {
                this.velocity.multiply(2.05);
            }

            // Prevent exceeding the ice speed limit.
            const speed = Math.sqrt(
                this.velocity.x ** 2 + this.velocity.y ** 2
            );

            if (speed > maxIceSpeed) {
                this.velocity.multiply(maxIceSpeed / speed);
            }
        }

        this._onIce = touchingIce;

        if (collisionResponses.length === 2) {
            const xDiff = Math.abs(collisionResponses[0].gridX - collisionResponses[1].gridX);
            const yDiff = Math.abs(collisionResponses[0].gridY - collisionResponses[1].gridY);

            if (xDiff === yDiff || xDiff > 1 || yDiff > 1) {
                return;
            }

            const avg = {
                x: 0,
                y: 0,
                size: 0
            };

            for (const polygon of collisionResponses) {
                avg.x += polygon.x;
                avg.y += polygon.y;
                avg.size += polygon.size;
            }

            avg.x /= collisionResponses.length;
            avg.y /= collisionResponses.length;
            avg.size /= collisionResponses.length;

            const dx = this.x - avg.x;
            const dy = this.y - avg.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < this.size) {
                return;
            }

            const angle = Math.atan2(this.y - avg.y, this.x - avg.x);
            this.x = avg.x + Math.cos(angle) * (avg.size + this.size + 3);
            this.y = avg.y + Math.sin(angle) * (avg.size + this.size + 3);
        }

        let good =
            this.x > -state.width / 2 &&
            this.x < state.width / 2 &&
            this.y > -state.height / 2 &&
            this.y < state.height / 2;

        if (good) {
            this._AABB = state.spatialHash.getAABB(this);

            state.terrainSpatialHash.retrieve(this).forEach(/** @param {Terrain} terrain */ terrain => {
                if (
                    good &&
                    terrain.collidable &&
                    !(this.type === ENTITY_TYPES.PLAYER && terrain.blockType === 5) &&
                    terrain.polygon.circleIntersects(this.x, this.y, radius)
                ) {
                    good = false;
                }
            });
        }

        if (!good) {
            this.x = this.lastGoodPosition.x;
            this.y = this.lastGoodPosition.y;

            // If the last good position is also inside terrain, search for
            // a nearby clear position. Throttle this because it runs every tick.
            const now = Date.now();

            if (
                now - this.terrainRescueAt >= 1000 &&
                !state.isClearOfTerrain(this.x, this.y, radius)
            ) {
                this.terrainRescueAt = now;

                const clear = state.findClearPosition(this.x, this.y, radius);

                if (clear) {
                    this.x = clear.x;
                    this.y = clear.y;
                    this.lastGoodPosition = {
                        x: clear.x,
                        y: clear.y
                    };
                    this._AABB = state.spatialHash.getAABB(this);
                }
            }
        }
    }

    /**
     * Circular wall collision for mobs. The collision circle spans one terrain
     * tile, and movement is swept in small steps so a fast mob cannot tunnel
     * through a thin wall. Velocity slides along the wall instead of being
     * stopped or snapped back to an old position.
     */
    collideTerrainCenter() {
        // Mobs collide against walls with a circle two thirds of their own body
        // size, so at most a third of the body can embed into a wall tile.
        const radius = state.mobCollisionRadius(this.size);
        const startX = this._terrainStartX ?? this.x;
        const startY = this._terrainStartY ?? this.y;
        const deltaX = this.x - startX;
        const deltaY = this.y - startY;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

        // One step per collision radius is short enough that the circle cannot
        // jump over a one-tile wall between samples. The cap bounds the work.
        const stepLength = Math.max(radius, .01);
        const steps = Math.min(128, Math.max(1, Math.ceil(distance / stepLength)));
        const stepX = deltaX / steps;
        const stepY = deltaY / steps;

        let x = startX;
        let y = startY;
        let collided = false;

        for (let step = 0; step < steps; step++) {
            x += stepX;
            y += stepY;

            // Resolve a few times so a corner settles in place.
            for (let pass = 0; pass < 3; pass++) {
                const box = TERRAIN_QUERY._AABB;
                box.x1 = x - radius;
                box.y1 = y - radius;
                box.x2 = x + radius;
                box.y2 = y + radius;

                let moved = false;

                state.terrainSpatialHash.retrieve(TERRAIN_QUERY).forEach(/** @param {Terrain} terrain */ terrain => {
                    // Ice and lava are non-collidable for mobs too.
                    if (!terrain.collidable || !terrain.polygon.circleIntersects(x, y, radius)) {
                        return;
                    }

                    const resolution = terrain.polygon.resolve(x, y, radius, 0);
                    const beforeX = x;
                    const beforeY = y;

                    x = resolution.x;
                    y = resolution.y;

                    // Drop the velocity component pointing into the wall and
                    // keep the tangential component so the mob slides smoothly.
                    const normalX = Math.cos(resolution.angle);
                    const normalY = Math.sin(resolution.angle);
                    const intoWall = this.velocity.x * normalX + this.velocity.y * normalY;

                    if (intoWall < 0) {
                        this.velocity.x -= intoWall * normalX;
                        this.velocity.y -= intoWall * normalY;
                    }

                    if (Math.abs(x - beforeX) > 1e-9 || Math.abs(y - beforeY) > 1e-9) {
                        moved = true;
                    }

                    collided = true;
                });

                if (!moved) {
                    break;
                }
            }
        }

        this.x = x;
        this.y = y;

        if (collided && this.config?.bumblebeeMovement) {
            this.movementAngle = Math.random() * Math.PI * 2;
        }

        // Keep the mob inside the room.
        this.x = Math.max(-state.width / 2, Math.min(state.width / 2, this.x));
        this.y = Math.max(-state.height / 2, Math.min(state.height / 2, this.y));
        this._AABB = state.spatialHash.getAABB(this);

        // Allow a tiny tolerance when a circle exactly fills a one-tile corridor.
        const clearRadius = Math.max(radius - .01, 0);
        const clear = state.isClearOfTerrain(this.x, this.y, clearRadius);

        if (clear && !collided) {
            this.lastGoodPosition = {
                x: this.x,
                y: this.y
            };
        }

        // Rescue mobs that spawned inside a wall or got pushed deep into one.
        if (!clear) {
            const now = Date.now();

            if (now - this.terrainRescueAt >= 1000) {
                this.terrainRescueAt = now;

                const rescue = state.findClearPosition(this.x, this.y, radius);

                if (rescue) {
                    this.x = rescue.x;
                    this.y = rescue.y;
                    this.lastGoodPosition = {
                        x: rescue.x,
                        y: rescue.y
                    };
                    this._AABB = state.spatialHash.getAABB(this);
                }
            }
        }
    }

    /** @returns {{id:number,type:number,damage:number,name:string,clientID:?number}[]} */
    getTopDamagers(n = 3, filterType = -1) {
        const topHurters = [];

        for (const id in this.damagedBy) {
            const [damage, type, name, clientID, discordId] = this.damagedBy[id];

            if (damage <= 0) {
                continue;
            }

            if (filterType !== -1 && type !== filterType) {
                continue;
            }

            if (type === ENTITY_TYPES.PLAYER) {
                // Aggregate damage across bodies using Discord ID when available.
                const existing = topHurters.find(hurter =>
                    discordId
                        ? hurter.discordId === discordId
                        : !hurter.discordId && hurter.clientID === clientID
                );

                if (existing) {
                    existing.damage += damage;
                } else {
                    topHurters.push({
                        id: +id,
                        type: type,
                        damage: damage,
                        name: name,
                        clientID: clientID,
                        discordId: discordId
                    });
                }
            }

            if (type === ENTITY_TYPES.MOB) {
                topHurters.push({
                    id: +id,
                    type: type,
                    damage: damage,
                    name: mobConfigs[name].name
                });
            }
        }

        topHurters.sort((a, b) => b.damage - a.damage);

        return topHurters.slice(0, n);
    }

    destroy() {
        this.health.health = 0;
        if (this.freezeIndicators) {
            for (const indicator of this.freezeIndicators) {
                indicator.x = indicator.y = -0.75 * state.width;
                indicator.destroy();
            }

            this.freezeIndicators = null;
        }
        state.entities.delete(this.id);
        if (state.isWaves) {
            state.aliveMobs = state.aliveMobs.filter(m => m.id !== this.id);
        }
    }
}

export class Petal extends Entity {
    constructor(player, slotIndex, petalIndex) {
        super(player);

        this.parent = player;
        this.slotIndex = slotIndex;
        this.petalIndex = petalIndex;
        this.moveAngle = 0;
        this.moveDist = 1;
        this.speed = 6;
        this.size = 7.5;
        this.health.set(10);
        this.type = ENTITY_TYPES.PETAL;
        this.friction = .7;
        this.index = 0;
        this.spinSpeed = .1;
        this.launched = false;
        this.range = 22.5 * 1.5;
        this.moveStrength = 1;
        this.launchedAt = null;
        this.attractsLightning = false;
        this.placeDown = false;
        this.stayDown = false;
        this.placedDown = false;
        this.turretCooldown = 0;
        this.rarity = 0;
        this.armor = 0;

        /** @type {{damage:number,range:number,bounces:number,charges:number,chargesLeft:number}|null} */
        this.lightning = null;

        this.burst = false;
        this.faceInRelation = false;
        this.ignoreWalls = false;
    }

    /** @param {PetalConfig} config @param {number} rarity */
    define(config, rarity) {
        const tier = config.tiers[rarity];
        this.rarity = rarity;
        this.customStats = tier.customStats ?? [];

        this.freezeAccumulation = tier.freezeAccumulation;

        this.health.set(tier.health);
        this.damage = tier.damage;
        this.config = config;
        if (config.dice) {
            this.dice = {
                chance: config.dice.chance,
                damage: this.damage,
                multiDamage: this.damage * config.dice.multiplier
            };
        }
        if (tier.bloodLight) {
            this.bloodLight = { ratio: tier.bloodLight.ratio };
        }
        if (tier.pomegranate) {
            this.pomegranate = { ratio: tier.pomegranate.ratio };
        }
        if (config.emerald) {
            this.emerald = {
                cooldown: config.emerald.cooldown,
                maxClones: config.emerald.maxClones,
                lastProc: 0,
                activeClones: 0
            };
        }
        if (config.emeraldTiers) {
            this.emeraldTiers = config.emeraldTiers;
        }
        if (config.sapphireTiers) {
            this.sapphireTiers = config.sapphireTiers;
        }
        if (config.uranium) {
            this.uranium = {
                duration: config.uranium.duration,
                cooldown: config.uranium.cooldown,
                lastProc: 0
            };
        }
        if (config.uraniumTiers) {
            this.uraniumTiers = config.uraniumTiers;
        }
        if (config.pacify) {
            this.pacify = { chance: config.pacify.chance };
        }

        if (config.zinc) {
            this.zinc = {};
        }

        if (config.darkSpine) {
            this.darkSpine = {};
        }

        if (config.copper) {
            this.copper = {};
        }

        this.size *= (config.tiers?.[rarity]?.sizeRatio ?? config.sizeRatio) * (RARITY_SIZE_MULTIPLIERS[rarity] ?? 1);
        this.index = config.id;
        this.spinSpeed = config.launchable ? 0 : .1;
        this.armor = 0;

        if (config.enemySpeedDebuff) {
            this.speedDebuff.toApply.multiplier = config.enemySpeedDebuff.speedMultiplier;
            this.speedDebuff.toApply.timer = config.enemySpeedDebuff.duration;
        }

        if (tier.poison) {
            this.poison.toApply.damage = tier.poison.damage;
            this.poison.toApply.timer = tier.poison.duration;
        }

        if (tier.spawnable) {
            this.range = tier.spawnable.timer;
            this.spinSpeed = 0;
        }

        if (tier.lightning) {
            this.lightning = tier.lightning;
            this.lightning.chargesLeft = tier.lightning.charges;
        }

        if (config.canPlaceDown || config.stayDown) {
            this.placeDown = true;
        }
        if (config.stayDown) {
            this.stayDown = true;
        }

        // Petals that attract aggro (e.g. Lens) carry it on themselves so a
        // placed-down petal keeps pulling mobs, as in WhiteHole.js.
        if (config.petalAttractsAggro) {
            this.aggroLevel += this.rarity;
        }

        if (tier.density) {
            this.density = tier.density;
        }

        if (config.phases) {
            // A petal that breaks apart into projectiles has to stay killable, otherwise it can
            // never be stopped before it bursts. Phasing petals that do not split keep the protection.
            this.health.invulnerable = !config.splits;
            this.phases = true;
        }

        if (config.invulnerable) {
            this.health.invulnerable = true;
        }

        this.attractsLightning = config.attractsLightning;

        if (tier.boost) {
            this.burst = {
                speed: tier.boost.length,
                ticks: tier.boost.delay
            };
        }

        if (config.healWhenUnder < 1) {
            this.spinSpeed = 0;
        }

        if (config.name === "Starfish") {
            this.faceInRelation = 0;
        }

        if (tier.healBack) {
            this.healBack = tier.healBack;
        }

        if (config.extraDamage) {
            this.extraDamage = config.extraDamage
        }

        // Mob#define sets both, and the armor gate actually lives on the Health object:
        // Health#damage reads this.armor, so setting only the entity field here left
        // Bone's armor inert and the petal still broke to hits it should have blocked.
        this.health.armor = tier.armor ?? 0;

        if (tier.armor !== 0) {
            this.armor = tier.armor;
        }

        if (!config.wearable && tier.damageReflection?.reflection > 0) {
            this.damageReflection = {
                reflection: tier.damageReflection.reflection,
                cap: tier.damageReflection.cap
            };
        }

        this.ignoreWalls = config.ignoreWalls;
    }

    findTargetAngleWithinRadianArc(myAngle, arc) {
        let targetAngle = myAngle,
            nearestDist = Infinity,
            targ = null;

        state.entities.forEach(entity => {
            if (entity.parent.id === this.parent.id || entity.parent.team === this.parent.team || entity.type === ENTITY_TYPES.PETAL) {
                return;
            }

            const angle = Math.atan2(entity.y - this.y, entity.x - this.x);

            if (Math.abs(angleDiff(myAngle, angle)) > arc / 2) {
                return;
            }

            const dx = this.x - entity.x;
            const dy = this.y - entity.y;
            const distSqr = dx * dx + dy * dy;

            if (distSqr < nearestDist) {
                targetAngle = angle;
                nearestDist = distSqr;
                targ = entity;
            }
        });

        return [targetAngle, targ];
    }

    /**
     * Auto lock: among the enemies within halfAngle of the firing direction, pick the nearest the player.
     * Unlike findTargetAngleWithinRadianArc, distance is measured from the player instead of the petal.
     * @param {number} myAngle firing direction
     * @param {number} halfAngle half angle in radians
     */
    findTargetByPlayerDistanceWithinArc(myAngle, halfAngle) {
        let targetAngle = myAngle,
            nearestDist = Infinity,
            targ = null;

        const player = this.parent;

        state.entities.forEach(entity => {
            if (entity.parent.id === this.parent.id || entity.parent.team === this.parent.team || entity.type === ENTITY_TYPES.PETAL) {
                return;
            }

            const angle = Math.atan2(entity.y - this.y, entity.x - this.x);

            if (Math.abs(angleDiff(myAngle, angle)) > halfAngle) {
                return;
            }

            // distance is measured from the player, not from the firing petal
            const dx = player.x - entity.x;
            const dy = player.y - entity.y;
            const distSqr = dx * dx + dy * dy;

            if (distSqr < nearestDist) {
                targetAngle = angle;
                nearestDist = distSqr;
                targ = entity;
            }
        });

        return [targetAngle, targ];
    }

    updateBossMovement() {
        const movement = this.bossMovement;

        if (!movement) return false;

        const speed = this.speed * this.moveStrength;

        movement.ticks++;

        switch (movement.type) {
            case "orbit": {
                const angle = movement.startAngle + movement.ticks * (movement.rotationSpeed ?? 0.04);
                const radius = this.parent.size * 0.55 + (movement.radius ?? 100);

                this.x = movement.startX + Math.cos(angle) * radius;
                this.y = movement.startY + Math.sin(angle) * radius;

                this.moveAngle = angle + Math.PI / 2;
                this.facing = this.moveAngle;

                this.velocity.x = 0;
                this.velocity.y = 0;

                return true;
            }

            case "wave": {
                const angle = movement.startAngle;
                const frequency = movement.frequency ?? 0.08;
                const amplitude = movement.amplitude ?? 40;

                const distance = speed * movement.ticks;

                // Oscillate perpendicular to the projectile's original direction.
                const offset = Math.sin(distance * frequency) * amplitude;

                this.x = movement.startX +
                    Math.cos(angle) * distance -
                    Math.sin(angle) * offset;

                this.y = movement.startY +
                    Math.sin(angle) * distance +
                    Math.cos(angle) * offset;

                this.moveAngle = angle + Math.atan2(
                    amplitude * frequency * Math.cos(distance * frequency),
                    1
                );

                this.facing = this.moveAngle;

                this.velocity.x = 0;
                this.velocity.y = 0;

                return true;
            }

            case "boomerang": {
                const outboundTicks = movement.outboundTicks ?? 30;

                if (movement.ticks <= outboundTicks) {
                    this.x += Math.cos(movement.startAngle) * speed;
                    this.y += Math.sin(movement.startAngle) * speed;

                    this.moveAngle = movement.startAngle;
                } else {
                    const dx = movement.startX - this.x;
                    const dy = movement.startY - this.y;
                    const distance = Math.hypot(dx, dy);

                    if (distance <= speed || distance === 0) {
                        this.destroy();
                        return "destroyed";
                    }

                    this.moveAngle = Math.atan2(dy, dx);

                    this.x += Math.cos(this.moveAngle) * speed;
                    this.y += Math.sin(this.moveAngle) * speed;
                }

                this.facing = this.moveAngle;

                this.velocity.x = 0;
                this.velocity.y = 0;

                return true;
            }
        }

        return false;
    }

    update() {
        if (this.dandelionBind) {
            this.x = this.dandelionBind.x + Math.cos(this.facing) * (this.size + this.dandelionBind.size * 1.2);
            this.y = this.dandelionBind.y + Math.sin(this.facing) * (this.size + this.dandelionBind.size * 1.2);
            return super.update();
        }

        if (this.burst !== false) {
            this.burst.ticks--;

            if (this.parent.type === ENTITY_TYPES.PLAYER && this.parent.defend && this.burst.ticks <= 0) {
                const ang = Math.atan2(this.parent.y - this.y, this.parent.x - this.x);
                const length = this.burst.speed / this.parent.friction;
                this.parent.velocity.x += Math.cos(ang) * length;
                this.parent.velocity.y += Math.sin(ang) * length;
                this.destroy();
                return;
            }
        }

        if (this.launched && this.launchedAt !== null && !this.launchedAt.health.isDead) {
            this.moveAngle = lerpAngle(this.moveAngle, Math.atan2(this.launchedAt.y - this.y, this.launchedAt.x - this.x), .35);
            this.facing = this.moveAngle;
        }

        if (this.stayDown && this.parent.attack) this.placedDown = true;

        const shouldStayDetached = this.placedDown || (this.placeDown && this.parent.attack);

        if (shouldStayDetached) {
            const ability = this.config.turretAbility;

            if (ability && this.stayDown && this.placedDown) {
                this.turretCooldown++;

                if (this.turretCooldown >= ability.shootInterval) {
                    const range = 512;

                    let target = null;
                    let nearestDist = Infinity;

                    for (const entity of state.entities.values()) {
                        const targetType = this._enemy
                            ? ENTITY_TYPES.PLAYER
                            : ENTITY_TYPES.MOB;

                        if (
                            entity.type !== targetType ||
                            entity.health.isDead ||
                            entity.hide
                        ) continue;

                        if (this._enemy) {
                            if (entity.team === this.team) continue;
                        } else {
                            if (
                                entity.parent?.id === this.parent.id ||
                                entity.parent?.team === this.parent.team
                            ) continue;
                        }

                        const dist = quickDiff(this, entity);

                        if (dist <= range * range && dist < nearestDist) {
                            nearestDist = dist;
                            target = entity;
                        }
                    }

                    if (target) {
                        const conf = petalConfigs.find(p => p?.name === ability.petalName);

                        if (conf) {
                            const newPet = new Petal(this.parent, -1, -1);

                            newPet.define(conf, this.rarity);

                            newPet.x = this.x;
                            newPet.y = this.y;
                            newPet.launched = true;
                            newPet.speed = ability.speed;
                            newPet.moveStrength = 1;
                            newPet.range = 200;
                            newPet.ignoreWalls = conf.ignoreWalls;

                            const angle = Math.atan2(target.y - this.y, target.x - this.x);

                            newPet.facing = angle;
                            newPet.moveAngle = angle;

                            this.turretCooldown = 0;
                        }
                    } else {
                        this.turretCooldown = ability.shootInterval;
                    }
                }
            }

            return super.update();
        }

        const bossMovementHandled = this.updateBossMovement();

        if (bossMovementHandled === "destroyed") return;

        if (!bossMovementHandled) {
            this.velocity.x += Math.cos(this.moveAngle) * this.speed * this.moveStrength;
            this.velocity.y += Math.sin(this.moveAngle) * this.speed * this.moveStrength;
        }

        this.facing += this.spinSpeed;

        if (this.faceInRelation !== false) {
            this.facing = Math.atan2(this.y - this.parent.y, this.x - this.parent.x) + this.faceInRelation;
        }

        if (this.launched) {
            // Bounced projectiles expire 2s after their last bounce.
            if (this.lastBounceAt != null && performance.now() - this.lastBounceAt > 2000) {
                this.destroy();
                return;
            }
            this.range--;

            if (this.range <= 0) {
                this.destroy();
                return;
            }
        }

        // desert maze: spinning sticks stir up a dust storm that drags mobs toward the player
        if (this.config?.name === "Stick" && this.petalIndex === 0 && !this.launched && state.biome === BIOME_TYPES.DESERT && this.parent) {
            const pullRange = 300;
            const mobs = state.spatialHash.retrieve({
                _AABB: { x1: this.parent.x - pullRange, y1: this.parent.y - pullRange, x2: this.parent.x + pullRange, y2: this.parent.y + pullRange }
            });

            for (const mob of mobs.values()) {
                if (mob.type !== ENTITY_TYPES.MOB || mob.parent.id === this.parent.id || mob.parent.team === this.parent.team) continue;

                const distance = quickDiff(mob, this.parent);
                if (distance > pullRange || distance === 0) continue;

                const angle = Math.atan2(this.parent.y - mob.y, this.parent.x - mob.x);
                mob.velocity.x += Math.cos(angle) * .5 * mob.pushability;
                mob.velocity.y += Math.sin(angle) * .5 * mob.pushability;
            }
        }

        super.update();
    }

    collide() {
        if (this.launched && this.ignoreWalls === false) {
            const terrains = state.terrainSpatialHash.retrieve(this);

            terrains.forEach(terrain => {
                if (terrain.collidable && terrain.polygon.circleIntersects(this.x, this.y, this.size)) {
                    if ((this.wallBouncesLeft ?? 0) > 0) {
                        this.wallBouncesLeft--;
                        this.lastBounceAt = performance.now();
                        // Reflect off the closest wall edge at the incident angle.
                        const poly = terrain.polygon;
                        let best = null;
                        let bestDist = Infinity;
                        for (let i = 0; i < poly.numPoints; i += 2) {
                            const pt = poly.getClosestPointOnEdge(poly.points[i], poly.points[i + 1], poly.points[(i + 2) % poly.numPoints], poly.points[(i + 3) % poly.numPoints], this.x, this.y);
                            const dx = this.x - pt.x;
                            const dy = this.y - pt.y;
                            const dist = dx * dx + dy * dy;
                            if (dist < bestDist) {
                                bestDist = dist;
                                best = pt;
                            }
                        }
                        if (best) {
                            let nx = this.x - best.x;
                            let ny = this.y - best.y;
                            const len = Math.hypot(nx, ny) || 1;
                            nx /= len;
                            ny /= len;
                            const dot = this.velocity.x * nx + this.velocity.y * ny;
                            this.velocity.x -= 2 * dot * nx;
                            this.velocity.y -= 2 * dot * ny;
                            this.x = best.x + nx * (this.size + 1);
                            this.y = best.y + ny * (this.size + 1);
                            this.moveAngle = Math.atan2(this.velocity.y, this.velocity.x);
                            this.facing = this.moveAngle;
                        }
                    } else {
                        this.destroy();
                    }
                }
            });
        }

        super.collide();
    }

    destroy() {
        if (this.slotIndex > -1) {
            const slot = this.parent?.petalSlots?.[this.slotIndex];

            if (slot?.petals) {
                slot.petals[this.petalIndex] = null;
            }
        }

        if (this.config?.petalAttractsAggro) {
            this.aggroLevel -= this.rarity;
        }

        super.destroy();
    }
}

export class Player extends Entity {
    constructor(position = { x: 0, y: 0 }) {
        super(position);

        this.name = "guest";
        this.nameColor = "#FFFFFF";
        this.type = ENTITY_TYPES.PLAYER;
        this.initializeFreezeIndicators();
        this.freezeThreshold = 10;
        this.lastFreezeReductionAt = Date.now();
        this.team = this.id;

        // Frostburn: 8% max health per second and no healing while active.
        this.frostburn = {
            until: 0,
            totalMs: 0,
            nextTickAt: 0,
            source: null
        };

        this.health.set(40);
        this.reloadReduction = 1;
        this.moveAngle = 0;
        this.moveStrength = 0;
        this.attack = false;
        this.defend = false;
        this.hide = false;

        this.petalRotation = 0;
        this.moonPetal = null;
        // Per-tick petal spin speed. Faster petals raise it through extraRadians
        // and Shiny Wing converts it into bonus damage, as in WhiteHole.js.
        this.rotationSpeed = 0.125;
        this.hasShade = false;
        this.shadeUsed = false;
        this.size = 17;
        this.extraPickupRange = 0;
        this.armor = 0;
        this.airSizeBonus = 0;

        /** @type {PetalSlot[]} */
        this.petalSlots = [];
        this.initSlots(5);

        /** @type {import("./Client.js").default} */
        this.client = null;

        this.wearing = [];
        this.extraVision = 0;

        this.lightVision = 2;
    }

    get level() {
        return this.client ? this.client.level : 1;
    }

    get rarity() {
        if (this.client) {
            return this.client.highestRarity;
        }

        let rarity = 0;

        this.petalSlots.forEach(slot => {
            rarity = Math.max(rarity, slot.rarity);
        });

        return rarity;
    }

    initSlots(n) {
        if (n > this.petalSlots.length) {
            for (let i = this.petalSlots.length; i < n; i++) {
                if (this.client?.slots[i]) {
                    const slot = new PetalSlot(this, i);
                    slot.define(petalConfigs[0], 0);
                    this.petalSlots.push(slot);
                } else if (this.client) {
                    const slot = new PetalSlot(this, i);
                    slot.define(EMPTY_PETAL_CONFIG, 0);
                    this.petalSlots.push(slot);
                }
            }
        } else {
            for (let i = this.petalSlots.length - 1; i >= n; i--) {
                this.petalSlots[i].destroy();
                this.petalSlots.pop();
            }
        }
    }

    setSlot(slotIndex, petalIndex, rarity) {
        if (this.petalSlots[slotIndex]) {
            this.petalSlots[slotIndex].destroy();
            this.petalSlots[slotIndex].define(petalConfigs[petalIndex], rarity);

            if (this.client) {
                this.damage = this.client.bodyDamageAdjustment;
            }
        }
    }

    /**
     * /godmode toggle. Once enabled it stays on until called again with false.
     * tracked separately in _godmode so temporary invulnerability flags like deathDefying cannot clobber it
     */
    setGodmode(enabled) {
        this._godmode = !!enabled;
        this.health.invulnerable = this._godmode;
    }

    clearSlot(slotIndex) {
        if (this.petalSlots[slotIndex]) {
            this.petalSlots[slotIndex].destroy();
            this.petalSlots[slotIndex].define(EMPTY_PETAL_CONFIG, 0);
        }
    }

    applyFrostburn(durationMs, source = null) {
        if (this.health.isDead || !(durationMs > 0)) return;

        const now = Date.now();
        const fb = this.frostburn;

        if (now + durationMs >= fb.until) {
            fb.until = now + durationMs;
            fb.totalMs = durationMs;
            if (source) fb.source = source;
        }

        if (fb.nextTickAt < now) fb.nextTickAt = now + FROSTBURN_TICK_MS;
        this.health.noHeal = true;
    }

    updateFrostburn(now) {
        const fb = this.frostburn;

        if (fb.until === 0) {
            this.health.noHeal = false;
            return;
        }

        // Do not burst damage after a long lag spike.
        if (fb.nextTickAt < now - 1000) fb.nextTickAt = now;

        let ticks = 0;

        // Ticks landing exactly on the expiry moment still count.
        while (fb.nextTickAt <= now && fb.nextTickAt <= fb.until && ticks++ < 4) {
            const amount = this.health.maxHealth * FROSTBURN_DAMAGE_PER_SECOND * (FROSTBURN_TICK_MS / 1000);
            const dealt = this.health.damage(amount, fb.source, true);

            if (dealt > 0 && fb.source) {
                const attacker = makeDamagedByEntry(fb.source);
                let existing = this.damagedBy[attacker.id];

                if (!existing) {
                    existing = [0, attacker.type, attacker.name, attacker.clientID, attacker.discordId];
                }

                existing[0] += dealt;
                this.damagedBy[attacker.id] = existing;
            }

            fb.nextTickAt += FROSTBURN_TICK_MS;
        }

        if (now >= fb.until && fb.nextTickAt > fb.until) {
            fb.until = 0;
            fb.totalMs = 0;
            fb.nextTickAt = 0;
            fb.source = null;
            this.health.noHeal = false;
            return;
        }

        this.health.noHeal = true;
    }

    update() {
        if (state.gamemode === GAMEMODES.MAZE && this.team === -69 && this.name !== "guest" && !this.name.startsWith(":")) {
            this.team = 0;
        }

        if (this.health.isDead) {
            for (const slot of this.petalSlots) {
                if (slot.config.tiers[slot.rarity].deathDefying?.duration > 0 && slot.petals.some(petal => petal && !petal.health.isDead)) {
                    this.health.health = Math.min(slot.config.tiers[slot.rarity].deathDefying.health * this.health.maxHealth, this.health.maxHealth);
                    slot.petals.forEach(petal => petal?.destroy());

                    if (!this.health.invulnerable) {
                        this.health.invulnerable = true;
                        setTimeout(() => this.health.invulnerable = this._godmode ?? false, slot.config.tiers[slot.rarity].deathDefying.duration * 1000);
                    }
                    break;
                }
            }

            // Shade effect migrated from WhiteHole.js: hold on to life briefly
            // after dying, once per life, then die for real.
            if (this.health.isDead && this.hasShade && !this.shadeUsed) {
                let shadeDuration = 5;
                for (const slot of this.petalSlots) {
                    if (slot.config.name === "Shade") {
                        shadeDuration = globalThis.SHADE_TIMEOUT_TABLE[slot.rarity] ?? 5;
                        break;
                    }
                }
                this.shadeUsed = true;
                this.health.health = 1;
                this.health.invulnerable = true;
                setTimeout(() => {
                    this.health.invulnerable = false;
                    this.health.health = 0;
                }, shadeDuration * 1000);
            }
        }

        if (this.health.shield > 0) {
            this.health.deteriorateShield();
        }

        this.velocity.x += Math.cos(this.moveAngle) * this.moveStrength;
        this.velocity.y += Math.sin(this.moveAngle) * this.moveStrength;

        // Players who are pushed or teleported outside the map die immediately
        // instead of being clamped back inside. Checked before bindToRoom so the
        // offending position is still visible.
        const outOfBounds = state.isRadial
            ? this.x * this.x + this.y * this.y > (state.width / 2) * (state.width / 2)
            : Math.abs(this.x) > state.width / 2 || Math.abs(this.y) > state.height / 2;

        if (outOfBounds && !this.health.isDead) {
            this.health.set(0);
        }

        this.bindToRoom();
        this.facing = this.moveAngle;

        super.update();

        const now = Date.now();
        this.updateFrostburn(now);

        if (this.health.lastDamaged + 1.5E4 < now) {
            this.health.heal(this.health.maxHealth * .0025);
        }

        const elapsed = (now - this.lastFreezeReductionAt) / 1000;
        this.lastFreezeReductionAt = now;

        const freezeReduction = [0.002, 0.003, 0.004, 0.005, 0.006, 0.007, 0.008, 0.009, 0.01, 0.015, 0.02, 0.025];

        const torch = this.petalSlots.find(
            slot => slot.config?.name === "Torch"
        );

        if (
            torch &&
            this.freezeThreshold > 0 &&
            this.freezeAccumulation > 0 &&
            this.elementalFreezeUntil <= now
        ) {
            const rarity = torch.rarity ?? 0;
            const reduction = freezeReduction[rarity] ?? freezeReduction.at(-1);

            this.freezeAccumulation = Math.max(
                0,
                this.freezeAccumulation - this.freezeThreshold * reduction * elapsed
            );
        }
    }

    collide() {
        super.collide();
        this.collideTerrain();

        let i = 0,
            yangs = 0,
            range = 0;

        const nSpots = this.petalSlots.reduce((acc, slot) => {
            if (slot.config.yinYangMovement) {
                yangs++;
            }

            if (slot.config.tiers[slot.rarity].extraRange > range) {
                range = slot.config.tiers[slot.rarity].extraRange;
            }

            return acc + slot.radianSlots;
        }, 0);

        let spin = 1;

        if (yangs % 3 === 0) {
            spin = 1;
        } else if (yangs % 3 === 1) {
            spin = -1;
        } else {
            spin = 0;
        }

        this.petalRotation += .125 * spin;
        this.extraPickupRange = 0;

        const ratio = (1 + this.attack * .5 - this.defend * .4) * (1 + range * this.attack);

        this.moonPetal = null;

        for (const slot of this.petalSlots) {
            if (slot.config?.name !== "Moon") continue;

            this.moonPetal = slot.petals.find(
                petal => petal && !petal.health.isDead && !petal.launched
            ) ?? null;

            if (this.moonPetal) break;
        }

        this.petalSlots.forEach(slot => {
            i = slot.update(nSpots, i, ratio);

            if (slot.config.tiers[slot.rarity].extraRadians) {
                this.petalRotation += slot.config.tiers[slot.rarity].extraRadians * spin;
            }

            this.extraPickupRange = Math.max(this.extraPickupRange, slot.config.tiers[slot.rarity].extraPickupRange);
        });

        // Track the spin applied this tick, clamped like WhiteHole.js, so Shiny
        // Wing and /petalinfo report the live speed including Faster bonuses.
        const maxRotationStep = 0.60;
        this.rotationSpeed = Math.abs(Math.max(-maxRotationStep, Math.min(this.petalRotation - (this.lastPetalRotation ?? this.petalRotation), maxRotationStep)) || 0.125 * spin);
        this.lastPetalRotation = this.petalRotation;

        // Stick pull burst: each reloaded Stick is consumed on its own to yank
        // nearby mobs toward the player, no attack input needed. Radius grows
        // 25% per rarity. Reloads on the normal petal cycle.
        {
            for (const slot of this.petalSlots) {
                if (slot.config?.name !== "Stick") continue;
                const burst = slot.config.tiers[slot.rarity]?.pullBurst;
                if (!burst) continue;
                const petal = slot.petals.find(p => p && !p.health.isDead);
                if (!petal) continue;
                const mobs = state.spatialHash.retrieve({
                    _AABB: {
                        x1: this.x - burst.radius,
                        y1: this.y - burst.radius,
                        x2: this.x + burst.radius,
                        y2: this.y + burst.radius
                    }
                });
                for (const mob of mobs.values()) {
                    if (mob.type !== ENTITY_TYPES.MOB || mob.health.isDead) continue;
                    if (mob.parent.id === this.id || mob.parent.team === this.team) continue;
                    const dx = this.x - mob.x;
                    const dy = this.y - mob.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist > burst.radius || dist === 0) continue;
                    mob.velocity.x += dx / dist * burst.strength * mob.pushability;
                    mob.velocity.y += dy / dist * burst.strength * mob.pushability;
                }
                petal.health.health = 0;
                break;
            }
        }
    }

    destroy() {
        this.petalSlots.forEach(slot => slot.destroy());
        super.destroy();

        if (this.client !== null) {
            // Blood Leaf kill stacks reset on death, migrated from WhiteHole.js.
            this.client.bloodLeafKills = {};

            const allDamagers = this.getTopDamagers(Infinity);

            // strict looting: anyone who dealt under 5% of max health does not count as the killer, and
            // everyone who clears it does. No ranking, so being out-damaged never costs you the kill credit.
            const damageThreshold = this.health.maxHealth * 0.05;
            const topDamagers = allDamagers.filter(damager => damager.damage >= damageThreshold);

            const playerKillers = [];
            const mobKillers = {};

            const xpToGift = this.petalSlots.reduce((acc, slot) => slot.config === EMPTY_PETAL_CONFIG ? acc : acc + Math.pow(slot.rarity + 1, 3), 0);

            topDamagers.forEach(damager => {
                if (damager.type === ENTITY_TYPES.PLAYER) {
                    const client = damager.discordId
                        ? [...state.clients.values()].find(c =>
                            String(c.userId) === damager.discordId
                        )
                        : null;

                    playerKillers.push(client ? client.lootName() : damager.name);

                    if (client) {
                        client.addXP(xpToGift);
                    }
                }

                if (damager.type === ENTITY_TYPES.MOB) {
                    mobKillers[damager.name] = (mobKillers[damager.name] || 0) + 1;
                }
            });

            const allKillers = [...playerKillers, ...Object.entries(mobKillers).map(([name, count]) => (count === 1 ? "a" : count) + " " + (count > 1 ? applyPlural(name) : name))];

            let string = "You were killed by ";

            if (allKillers.length > 0) {
                string += allKillers.slice(0, -1).join(", ") + (allKillers.length > 1 ? " and " : "") + allKillers[allKillers.length - 1];
            } else {
                string += "\"the game\"";
            }

            this.client.talk(CLIENT_BOUND.DEATH, string);
            this.client.body = null;
            state.alivePlayers = state.alivePlayers.filter(m => m.id !== this.client.id);
        }
    }
}

class FakeClient {
    constructor(id) {
        this.id = id;

        /** @type {AIPlayer|Player|null} */
        this.body = null;

        this.camera = {
            lightingBoost: 1
        };

        this.level = 1;
        this.xp = 1;

        this.slots = new Array(5).fill(null).map(() => ({ id: 0, rarity: 2 }));
        this.secondarySlots = new Array(5).fill(null).map(() => null);
    }

    talk() { }

    addXP(x) {
        if (!Number.isFinite(x)) {
            return;
        }

        this.xp += x;

        while (this.xp < xpForLevel(this.level - 1)) {
            this.level--;

            if (this.body && !this.body.health.isDead) {
                this.body.health.set(this.healthAdjustement + this.body.petalSlots.reduce((acc, slot) => acc + slot.config.tiers[slot.rarity].extraHealth, 0));
                this.body.damage = this.bodyDamageAdjustment;
            }
        }

        while (this.xp >= xpForLevel(this.level)) {
            this.level++;

            if (this.body && !this.body.health.isDead) {
                this.body.health.set(this.healthAdjustement + this.body.petalSlots.reduce((acc, slot) => acc + slot.config.tiers[slot.rarity].extraHealth, 0));
                this.body.damage = this.bodyDamageAdjustment;
            }
        }

        let slots = 5 + Math.min(5, Math.floor(this.level / 10)) + (this.level >= 1000 ? 1 : 0);
        if (slots !== this.slots.length) {
            if (slots > this.slots.length) {
                for (let i = this.slots.length; i < slots; i++) {
                    this.slots.push({ id: 0, rarity: 0 });
                    this.secondarySlots.push(null);
                }
            } else if (slots < this.slots.length) {
                for (let i = this.slots.length - 1; i >= slots; i--) {
                    this.slots.pop();
                    this.secondarySlots.pop();
                }
            }
        }
        if (this.body && !this.body.health.isDead) {
            this.body.initSlots(slots);
        }
    }

    get healthAdjustement() {
        return 40 + 5 * Math.pow(this.level, 1.5);
    }

    get bodyDamageAdjustment() {
        const base = 5 + 1 * Math.pow(this.level, 1.5);
        // Salt petals add their per-tier body contact damage bonus.
        const saltExtra = this.body.petalSlots.reduce((acc, slot) => {
            return acc + (slot?.config?.tiers?.[slot.rarity]?.bodyDamageBonus ?? 0);
        }, 0);
        return base + saltExtra;
    }

    get highestRarity() {
        let highest = 0;
        for (const slot of this.slots) {
            if (slot.rarity > highest) {
                highest = slot.rarity;
            }
        }

        for (const slot of this.secondarySlots) {
            if (slot && slot.rarity > highest) {
                highest = slot.rarity;
            }
        }

        return highest;
    }
}

export class AIPlayer extends Player {
    static names = [
        "Abe", "Abraham", "Adam", "Adrian", "Al", "Alan", "Albert", "Alex", "Alexander", "Alfred", "Allan", "Allen", "Alvin", "Andre",
        "Andrew", "Andy", "Anthony", "Antonio", "Archie", "Arnold", "Arthur", "Austin", "Barry", "Ben", "Benjamin", "Bernard", "Bill",
        "Billy", "Bob", "Bobby", "Brad", "Bradley", "Brandon", "Brent", "Brett", "Brian", "Bruce", "Bryan", "Calvin", "Carl", "Cary",
        "Casey", "Cecil", "Chad", "Charles", "Charlie", "Chester", "Chris", "Christian", "Christopher", "Chuck", "Clarence", "Clifford",
        "Clint", "Clyde", "Cody", "Colin", "Corey", "Craig", "Curtis", "Dale", "Dan", "Daniel", "Danny", "Darrell", "Darren", "Dave",
        "David", "Dean", "Dennis", "Derek", "Derrick", "Don", "Donald", "Doug", "Douglas", "Duane", "Dustin", "Dwayne", "Dwight", "Dylan",
        "Earl", "Ed", "Eddie", "Edgar", "Edward", "Edwin", "Eli", "Eric", "Ernest", "Eugene", "Evan", "Floyd", "Francis", "Frank",
        "Franklin", "Fred", "Freddie", "Gabriel", "Garry", "Gary", "Gene", "Geoffrey", "George", "Gerald", "Gilbert", "Glen", "Glenn",
        "Gordon", "Greg", "Gregory", "Guy", "Harold", "Harry", "Harvey", "Henry", "Herbert", "Homer", "Horace", "Howard", "Hugh", "Ian",
        "Ira", "Isaac", "Jack", "Jacob", "Jake", "James", "Jamie", "Jason", "Jay", "Jeff", "Jeffery", "Jeffrey", "Jeremiah", "Jeremy", "Jerome",
        "Jerry", "Jesse", "Jim", "Jimmy", "Joe", "Joel", "John", "Johnny", "Jon", "Jonathan", "Jordan", "Jose", "Joseph", "Josh", "Joshua",
        "Juan", "Julian", "Justin", "Karl", "Keith", "Ken", "Kenneth", "Kenny", "Kent", "Kevin", "Kirk", "Kurt", "Kyle", "Lance", "Larry",
        "Lawrence", "Lee", "Leo", "Leon", "Leonard", "Leroy", "Leslie", "Lewis", "Lloyd", "Lonnie", "Louis", "Lucas", "Luther", "Marc",
        "Marcus", "Mario", "Marion", "Mark", "Marshall", "Martin", "Marvin", "Matt", "Matthew", "Maurice", "Max", "Melvin", "Michael",
        "Micheal", "Mike", "Mitchell", "Nathan", "Nathaniel", "Neil", "Nelson", "Nicholas", "Norman", "Oliver", "Oscar", "Otis", "Patrick",
        "Paul", "Perry", "Peter", "Phil", "Philip", "Phillip", "Ralph", "Randall", "Randy", "Ray", "Raymond", "Reginald", "Rex", "Richard",
        "Rick", "Rickey", "Ricky", "Robert", "Rodney", "Roger", "Ron", "Ronald", "Ronnie", "Ross", "Roy", "Russell", "Ryan", "Sam", "Samuel",
        "Scott", "Sean", "Seth", "Shane", "Shannon", "Shaun", "Shawn", "Sidney", "Stanley", "Stephen", "Steve", "Steven", "Ted", "Terry",
        "Theodore", "Thomas", "Tim", "Timothy", "Todd", "Tom", "Tommy", "Tony", "Tracy", "Travis", "Troy", "Tyler", "Tyrone", "Vernon",
        "Victor", "Vincent", "Virgil", "Wade", "Wallace", "Walter", "Warren", "Wayne", "Wesley", "Willard", "William", "Willie", "Zachary",
        "Zane", "Thot Clapper", "Grim Reaper", "real dev", "fake dev", "the void", "&#*!@$^*&$", "error 404", "ej", "Amara", "Lucifer", "Castiel",
    ];

    constructor(position = { x: 0, y: 0 }, rarity = 0, level = 5) {
        super(position);

        this.team = -69;

        /** @type {Entity|null} */
        this.target = null;
        this.targetTick = 0;

        this.randomMovementTick = 0;

        this.name = ":" + AIPlayer.names[Math.floor(Math.random() * AIPlayer.names.length)] + ":";

        this.client = new FakeClient(1024 + this.id);
        this.client.body = this;
        this.client.addXP(xpForLevel(level) + 1);

        this.index = 255

        for (let i = 0; i < this.petalSlots.length; i++) {
            const pRarity = Math.max(0, rarity - Math.random() * 2 | 0);
            const petalID = randomPossiblePetal(rarity);
            this.client.slots[i] = { id: petalID, rarity: pRarity };
            this.petalSlots[i].define(petalConfigs[petalID], pRarity);
        }

        state.livingMobCount++;
        if (state.isWaves) {
            state.aliveMobs.push(this);
        }
    }

    update() {
        if (this.target && this.target.health.isDead) {
            this.target = null;
        }

        if (this.target) {
            this.moveAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
            this.moveStrength = this.speed;

            if (this.health.ratio < .334) {
                this.defend = true;
                this.attack = false;
                this.moveAngle += Math.PI + Math.sin(performance.now() / 2500) * .5;
            } else {
                this.defend = false;
                this.attack = true;
            }
        } else {
            this.attack = this.defend = false;
        }

        super.update();
    }

    collide() {
        super.collide();

        if (this.targetTick-- <= 0) {
            this.targetTick = 30;

            this.target = this.findTarget(1024, true);
        }
    }

    destroy() {
        super.destroy();
        if (state.isWaves) {
            state.aliveMobs = state.aliveMobs.filter(m => m.id !== this.id);
        }
        state.livingMobCount--;

        // strict looting: same 5% of max health requirement, and no ranking on top of it.
        // getTopDamagers(Infinity) keeps every damager so the threshold is the only gate; the previous
        // limit of 10 dropped anyone past 10th place. Also fixes a `damper` typo that made this whole
        // filter throw a ReferenceError, so a dying summon dropped nothing at all.
        const damageThreshold = this.health.maxHealth * 0.05;
        const topDamagers = this.getTopDamagers(Infinity)
            .filter(damager => damager.type === ENTITY_TYPES.PLAYER && damager.damage >= damageThreshold);
        topDamagers.forEach(damager => {
            const client = damager.discordId
                ? [...state.clients.values()].find(c =>
                    String(c.userId) === damager.discordId
                )
                : state.clients.get(damager.clientID);

            if (client) {
                for (let i = 0; i < this.petalSlots.length; i++) {
                    if (Math.random() < .85) {
                        continue;
                    }

                    new Drop({
                        x: this.x + Math.random() * 75 - 37.5,
                        y: this.y + Math.random() * 75 - 37.5
                    }, client, this.petalSlots[i].config.id, Math.min(client.highestRarity + 1, this.petalSlots[i].rarity));
                }
            }
        });
    }
}

export class Mob extends Entity {
    static segmentedLength = 0;

    static TEMPORARY_RANDOM_RARITY() {
        const rnd = Math.random();

        if (rnd > .99995) {
            return 5;
        }

        if (rnd > .995) {
            return 4;
        }

        if (rnd > .9) {
            return 3;
        }

        if (rnd > .8) {
            return 2;
        }

        if (rnd > .6) {
            return 1;
        }

        return 0;
    }

    constructor(position = { x: 0, y: 0 }) {
        super(position);
        this.type = ENTITY_TYPES.MOB;
        this.initializeFreezeIndicators();

        this.index = 0;
        this.rarity = 0;
        this.facing = Math.random() * Math.PI * 2;
        this.movementAngle = Math.random() * Math.PI * 2;
        this.moveStrength = 0;
        this.tick = 0;
        this.team = -69;
        this.aggressive = false;
        this.neutral = false;
        this.freezeUntil = 0;
        this.frozenDamage = 0;

        /** @type {Mob|null} */
        this.head = null;

        /** @type {Entity|null} */
        this.target = null;
        this.targetTick = 0;
        this.extraTicker = 0;

        this.projectile = null;

        this.givesXP = true;

        state.livingMobCount++;

        this.config = mobConfigs[0];
        // WhiteHole gives newly spawned mobs a 90s grace before they can expire.
        this.lastSeen = performance.now() + 90000;

        /** @type {{index:number,time:number}|null} */
        this.hatchable = null;

        /** @type {{index:number,ticker:number,interval:number}} */
        this.poopable = null;

        this.deathEvent = null;
        this.movesInBursts = false;
        this.spins = {
            rate: 0,
            constant: false
        }
        this.fleeAtLowHealth = 0;
        this.healing = 0;

        this.segmentID = -1;

        this.ropeBodies = null;

        this._countsTowardsMobCount = true;
    }

    get countsTowardsMobCount() {
        return this._countsTowardsMobCount;
    }

    set countsTowardsMobCount(value) {
        const old = this._countsTowardsMobCount;

        if (old === value) {
            return;
        }

        this._countsTowardsMobCount = value;

        if (old && !value) {
            state.livingMobCount--;
        }

        if (!old && value) {
            state.livingMobCount++;
        }
    }

    /** @param {MobConfig} config */
    define(config, rarity = 0) {
        if (config.shinyChance > 0 && config.shinyID && Math.random() < config.shinyChance) {
            config = mobConfigs[config.shinyID];
        }

        this.config = config;
        rarity = Math.min(config.tiers.length - 1, rarity);
        const tier = config.tiers[rarity];

        this.customStats = tier.customStats ?? [];

        this.freezeThreshold = tier.freezeThreshold;
        this.frozenDamage = tier.frozenDamage;

        const isSummon = this.team !== -69 || this.friendly;

        const bossMultiplier = this.isBoss ? BOSS_STAT_MULTIPLIER : 1;

        const stats = isSummon
            ? {
                health: (tier.baseHealth ?? tier.health) * (SUMMON_STATS[rarity]?.health ?? 1) * bossMultiplier,
                damage: (tier.baseDamage ?? tier.damage) * (SUMMON_STATS[rarity]?.damage ?? 1) * bossMultiplier,
                size: (tier.baseSize ?? tier.size) * (SUMMON_STATS[rarity]?.size ?? 1) * (this.isBoss ? BOSS_SIZE_MULTIPLIER : 1)
            }
            : {
                health: tier.health * bossMultiplier,
                damage: tier.damage * bossMultiplier,
                size: tier.size * (this.isBoss ? BOSS_SIZE_MULTIPLIER : 1)
            };

        this.health.set(stats.health);
        this.damage = stats.damage;
        this.size = stats.size;
        this.speed = config.speed;
        this.XP = isSummon ? 0 : config.XP;
        this.index = config.id;
        this.rarity = rarity;
        // MobConfig#setDensity grows the value by 1.25^tier, which is tuned for
        // petal tiers. On a high rarity Jelly summon that lands around 124k, and
        // the collision push is multiplied by density, so a single touch launches
        // players and mobs across the map. Cap it at a push that still feels heavy
        // without breaking the simulation.
        this.density = Number.isFinite(tier.density) ? Math.min(tier.density, 4) : 1;
        this.aggressive = config.aggressive;
        this.neutral = config.neutral;
        this.spins = config.spins;
        this.healing = config.healing;
        this.fleeAtLowHealth = config.fleeAtLowHealth;
        this.armor = 0;
        this.health.armor = 0;

        this.spawnInvincibility = true

        setTimeout(() => {
            this.spawnInvincibility = false
        }, .334 * 1000);

        this.health.damageReduction += tier.damageReduction;

        if (tier.projectile) {
            this.projectile = {
                ...tier.projectile,
                tick: 0
            };
        }

        if (tier.poison) {
            this.poison.toApply.damage = tier.poison.damage;
            this.poison.toApply.timer = tier.poison.duration;
        }

        if (config.name === "Assembler") {
            const recipes = ASSEMBLER_CONFIG.recipes;

            this.assemblerRecipe = recipes.length
                ? Math.random() * recipes.length | 0
                : null;
        }

        if (config.name === "Demon") {
            this.extraTicker = 100;
        }

        if (config.damageReflection) {
            this.damageReflection.reflection = config.damageReflection.reflection;
            this.damageReflection.cap = config.damageReflection.cap;
        }

        if (tier.fixedDamageReflection) {
            this.fixedDamageReflection = {
                damage: tier.fixedDamageReflection.damage
            };
        }

        if (tier.armor) {
            this.armor = tier.armor;
            this.health.armor = tier.armor;
        }

        if (tier.antHoleSpawns) {
            const spawns = structuredClone(tier.antHoleSpawns);

            const sp = s => {
                const a = Math.random() * Math.PI * 2;
                const d = this.size + s + 1;

                return {
                    x: this.x + Math.cos(a) * d,
                    y: this.y + Math.sin(a) * d
                };
            }

            for (let i = 0; i < spawns.length; i++) {
                spawns[i].maxCount = spawns[i].count;
            }

            // When a hole declares an antShiny rule, every matching ant it produces has a
            // chance of coming out as the shiny variant instead. Only the Fire Ant Hole
            // sets this, so no other hole or wild spawn can turn ants shiny.

            for (const spawn of spawns) {
                if (spawn.count > 4) {
                    for (let i = 0, n = Math.random() * 4 | 0; i < n; i++) {
                        setTimeout(() => {
                            const rarity = Math.max(0, this.rarity - (Math.random() * 2 | 0));
                            const index = rollShiny(this.config.antShiny, spawn.index);
                            const mob = new Mob(sp(mobConfigs[index].tiers[rarity].size));
                            mob.define(mobConfigs[index], rarity);
                            mob.team = this.team;
                            mob.friendly = this.friendly;
                            spawn.count--;
                            spawn.maxCount--;

                            if (state.isWaves) {
                                state.maxMobs++;
                                state.aliveMobs.push(mob);
                            }
                        }, 64);
                    }
                }
            }

            this.health.onDamage = () => {
                for (const spawn of spawns) {
                    if (spawn.count <= 0) {
                        continue;
                    }

                    if (!!!spawn.minHealthRatio || this.health.ratio <= spawn.minHealthRatio) {
                        while (spawn.count > 0 && (spawn.minHealthRatio < 1 || this.health.ratio <= (spawn.count + 1) / spawn.maxCount)) {
                            const rarity = spawn.maxCount === 1 ? this.rarity : Math.max(0, this.rarity - (Math.random() * 2 | 0));
                            const index = rollShiny(this.config.antShiny, spawn.index);
                            const mob = new Mob(sp(mobConfigs[index].tiers[rarity].size));
                            mob.define(mobConfigs[index], rarity);
                            mob.aggressive = true;
                            mob.team = this.team;
                            mob.friendly = this.friendly;
                            spawn.count--;

                            if (state.isWaves) {
                                state.maxMobs++;
                                state.aliveMobs.push(mob);
                            }
                        }
                    }
                }
            };
        }

        if (config.hatchables?.length > 0) {
            this.hatchable = structuredClone(config.hatchables[Math.random() * config.hatchables.length | 0]);
        }

        if (config.poopable) {
            this.poopable = {
                index: config.poopable.index,
                ticker: 0,
                interval: config.poopable.interval
            };
        }

        if (config.segment) {
            const segmentID = Mob.segmentedLength++;
            let count = 3;
            let chance = Math.max(0.1, 0.8 - (this.rarity / 9) * 0.31);

            for (let s = 0; s < 27; s++) {
                if (Math.random() < chance) {
                    count++;
                } else {
                    break;
                }
            }
            let last = this;

            this.segmentID = segmentID;
            this.segmentBodies = [];

            for (let i = 0; i < count; i++) {
                const segment = new Mob(this);
                segment.head = last;
                segment.define(mobConfigs[config.segment], this.rarity);
                segment.countsTowardsMobCount = false;
                segment.segmentID = segmentID;
                segment.team = this.team;
                segment.friendly = this.friendly;

                segment.x = last.x - Math.cos(this.facing) * (this.size + segment.size + 1);
                segment.y = last.y - Math.sin(this.facing) * (this.size + segment.size + 1);
                segment.facing = this.facing;

                this.segmentBodies.push(segment)
                if (state.isWaves && !segment.friendly) {
                    state.aliveMobs.push(segment)
                }
                last = segment;
            }
        }

        if (config.branch) {
            const segmentID = Mob.segmentedLength++;
            for (let branchID = 0; branchID < config.branch.branches; branchID++) {
                const count = config.branch.branchLength
                let last = this;

                this.segmentID = segmentID;

                for (let i = 0; i < count; i++) {
                    const segment = new Mob(this);
                    segment.head = last;
                    segment.define(mobConfigs[config.branch.index], this.rarity);
                    segment.countsTowardsMobCount = false;
                    segment.segmentID = segmentID;
                    segment.team = this.team;
                    segment.friendly = this.friendly;

                    const ang = this.facing + branchID * (Math.PI * 2) / config.branch.branches

                    segment.x = last.x - Math.cos(ang) * (this.size + segment.size + 1);
                    segment.y = last.y - Math.sin(ang) * (this.size + segment.size + 1);
                    this.facing = ang / 3;
                    segment.facing = ang;

                    if (state.isWaves && !segment.friendly) {
                        state.aliveMobs.push(segment)
                    }

                    last = segment;
                }
            }
        }

        if (config.name === "Leech" && !this.head) {
            const count = 4 + Math.random() * 5 | 0;
            let last = this;
            let parent = this;

            const segmentID = Mob.segmentedLength++;
            this.segmentID = segmentID;

            this.ropeBodies = [];

            for (let i = 0; i < count; i++) {
                const segment = new Mob(this);
                segment.head = last;
                segment.define(mobConfigs[this.index], this.rarity);
                segment.size = this.size;
                segment.givesXP = false;
                segment.health = this.health;
                segment.canBeViewed = false;
                segment.countsTowardsMobCount = false;
                segment.segmentID = segmentID;
                segment.team = this.team;
                segment.parent = this;

                segment.x = last.x - Math.cos(this.facing) * (this.size + segment.size + 1);
                segment.y = last.y - Math.sin(this.facing) * (this.size + segment.size + 1);
                segment.facing = this.facing;

                this.ropeBodies.push(segment);

                last = segment;
            }
        }

        this.movesInBursts = config.movesInBursts;

        if (this.config.name === "Dandelion") {
            const k = [];

            this.id--;
            Entity.idAccumulator--;

            for (let i = 0; i < 8; i++) {
                const angle = Math.PI * 2 / 8 * i;
                const missile = new Petal(this, -1, -1);
                missile.team = this.team;
                missile.define(petalConfigs[petalIDOf("Dandelion")], this.rarity);
                missile.facing = angle;
                missile.pushability = 0;
                missile.dandelionBind = this;
                missile.size = this.size / 2;

                missile.damage *= .5;
                missile.health.set(missile.health.maxHealth * .85);

                missile.x = this.x + Math.cos(angle) * (this.size + missile.size * 1.2);
                missile.y = this.y + Math.sin(angle) * (this.size + missile.size * 1.2);

                k.push(missile);
            }

            let released = false;

            this.health.onDamage = () => {
                k.forEach(missile => {
                    missile.dandelionBind = false;
                    missile.moveAngle = missile.facing;
                    missile.launched = true;
                    missile.range = 22.5 * 3;
                });

                released = true;
            }

            this.deathEvent = () => {
                if (!released) {
                    k.forEach(missile => missile.destroy());
                }
            }

            this.id = Entity.idAccumulator++;
            state.entities.set(this.id, this);
        }

        if (this.config.name === "Spirit") {
            this.deathEvent = () => {
                const choices = mobConfigs.filter(config => {
                    if (!config.isSystem) return true
                });
                const mob = new Mob(this);
                mob.friendly = this.friendly;
                mob.team = this.team;
                mob.define(choices[Math.random() * choices.length | 0], this.rarity);
            }
        }

        if (config.strafes) this.strafes = {
            ...config.strafes,
            cTick: 0, // cooldown
            mTick: 0, // movement
            direction: 0
        }

        this.pushability = config.pushability / (this.isBoss ? BOSS_MASS_MULTIPLIER : 1);

        if (config.name === "Cryogen" && !isSummon) {
            this.initCryogen();
        }

        // Discord webhook: any boss spawn, plus normal mobs at/above the
        // existing announce rarity. Segments, summons and system mobs skip.
        if (
            !this._webhookSpawnAnnounced &&
            (this.isBoss || this.rarity >= state.announceRarity) &&
            !this.head &&
            !this.friendly &&
            !isSummon &&
            !this.config.isSystem
        ) {
            this._webhookSpawnAnnounced = true;
            broadcastMobSpawn(this.config.name, tiers[this.rarity]?.name ?? `Tier ${this.rarity}`, tiers[this.rarity]?.color, !!this.isBoss);
        }
    }

    initCryogen() {
        const now = Date.now();
        const shieldMax = Math.max(1, this.health.maxHealth * CRYOGEN_SHIELD_RATIO);

        this.cryogen = {
            phase: 2,
            shieldMax,
            contactDamage: this.damage,
            blastTimer: now + 1200,
            blastBursts: 0,
            charge: null,
            pendingCharges: 0,
            chargeCooldownUntil: 0,
            teleportTimer: now + 5000,
            teleportWarn: null,
            bombTimer: now + 10000,
            homingTimer: now + 1500,
            hoverSets: 0,
            mode: "hover",
            chargeLastX: this.x,
            chargeLastY: this.y,
            projectiles: 0
        };

        this.health.shieldOnly = true;
        this.health.shield = shieldMax;
        this.freezeThreshold = 0;
        this.freezeAccumulation = 0;
        this.freezeUntil = 0;
        this.damage = 0;
        this.aggressive = true;
        this.target = null;
        this.targetTick = 0;

        this.initCryogenHails();
    }

    // Purely visual ring of Hail petals that orbits Cryogen while its ice shield
    // is active. It has no turret ability and never collides with anything.
    updateCryogenHails() {
        const hails = this._cryogenHails;
        const shielded = this.health.shield > 0;

        if (!shielded) {
            if (hails?.length) {
                for (const hail of hails) {
                    if (state.entities.has(hail.id)) hail.destroy();
                }
                this._cryogenHails = null;
            }
            return;
        }

        // Ring hails are invulnerable decoration, so a full ring never needs rebuilding.
        if (hails?.length === 8) {
            return;
        }

        if (hails?.length) {
            for (const hail of hails) {
                if (state.entities.has(hail.id)) hail.destroy();
            }
        }

        this.initCryogenHails();
    }

    initCryogenHails() {
        const hailIndex = petalIDOf("Hail");
        const hailConfig = petalConfigs[hailIndex];

        if (hailIndex < 0 || !hailConfig) return;

        // Clone the config so Cryogen's ring never fires and never alters the
        // Hail petal used by players.
        const config = { ...hailConfig, turretAbility: null };

        this._cryogenHails = [];

        for (let i = 0; i < 8; i++) {
            const hail = new Petal(this, -1, -1);

            hail.define(config, this.rarity);
            hail.index = hailIndex;
            hail.parent = this;
            hail.team = this.team;
            hail.friendly = this.friendly;

            hail.decorative = true;
            hail.health.invulnerable = true;
            hail.stayDown = true;
            hail.placedDown = true;
            hail.cryogenIndex = i;

            this._cryogenHails.push(hail);

            const originalUpdate = hail.update.bind(hail);

            hail.update = () => {
                if (this.health.isDead) {
                    hail.destroy();
                    return;
                }

                const angle = performance.now() / 1800
                    + hail.cryogenIndex * Math.PI / 4;

                const orbitDistance = this.size + 52.5;

                hail.x = this.x + Math.cos(angle) * orbitDistance;
                hail.y = this.y + Math.sin(angle) * orbitDistance;

                hail.team = this.team;
                hail.friendly = this.friendly;

                hail.velocity.x = 0;
                hail.velocity.y = 0;

                originalUpdate();
            };
        }
    }

    update() {
        if (this.parent.type === ENTITY_TYPES.PLAYER && this.parent.health.isDead) {
            this.destroy();
            return;
        }

        if (this.summonExpireAt && performance.now() >= this.summonExpireAt) {
            this.destroy();
            return;
        }

        // Sap explosion gradually shrinks until destroyed.
        if (this.config?.name === "sap.explosion") {
            const elapsed = performance.now() - this.sapExplosionStartTime;
            const progress = Math.min(1, elapsed / this.sapExplosionDuration);

            this.size = this.sapExplosionStartSize * (1 - progress);

            if (progress >= 1) {
                this.size = 0;
                this.destroy();
                return;
            }

            this.velocity.x = 0;
            this.velocity.y = 0;

            this.bindToRoom();
            super.update();
            return;
        }

        // Lilypad aura migrated from WhiteHole.js: every Lilypad (Summon)
        // carries an invisible aura that follows it and heals nearby summons.
        if (this.config?.name === "Lilypad (Summon)" && !this._lilypadAura && !this.isAura) {
            const auraIndex = petalIDOf("Lilypad.aura");

            if (auraIndex >= 0) {
                const aura = new Petal(this, -1, -1);

                aura.isAura = true;
                aura.define(petalConfigs[auraIndex], this.rarity);
                aura.parent = this;
                aura.team = this.team;
                aura.friendly = this.friendly;
                aura.nullCollision = true;
                aura._invencibility = true;
                aura.damage = 0;
                aura.pushability = 0;
                aura.launched = false;
                aura.range = 999999;
                aura.speed = 0;
                aura.spinSpeed = 0;
                aura.size = this.size * 2.55;
                this._lilypadAura = aura;

                const oldUpdate = aura.update.bind(aura);
                const summon = this;

                aura.update = () => {
                    aura.x = summon.x;
                    aura.y = summon.y;
                    aura.velocity.x = summon.velocity.x;
                    aura.velocity.y = summon.velocity.y;
                    aura.facing = summon.facing;
                    aura.size = summon.size * 2.55;
                    aura.rarity = summon.rarity;

                    if (summon.health?.isDead) {
                        aura.destroy();
                        return;
                    }

                    oldUpdate();
                };
            }
        }

        // Frozen mobs hold still but everything else ticks, and pacified
        // mobs regain their config aggression once the timer lapses.
        // Migrated from WhiteHole.js.
        const now = Date.now();

        let bossAbilityActive = false;

        if (this.isBoss) {
            bossAbilityActive = updateBossAbilities(this, now);
        }

        const frozen = this.freezeUntil > now
            || this.elementalFreezeUntil > now
            || bossAbilityActive;

        if (this.pacifiedUntil && now >= this.pacifiedUntil) {
            this.pacifiedUntil = 0;
            this.aggressive = this.config?.aggressive ?? false;
            this.neutral = this.config?.neutral ?? false;
        }

        // Apply frozenDamage
        if (this.elementalFreezeUntil > 0 && now >= this.elementalFreezeUntil) {
            this.elementalFreezeUntil = 0;

            const source = this.elementalFreezeSource;
            this.elementalFreezeSource = null;

            if (!this.health.isDead && this.frozenDamage > 0 && source) {
                const dealt = this.health.damage(this.frozenDamage, source);

                if (dealt > 0) {
                    const attacker = makeDamagedByEntry(source);

                    let existing = this.damagedBy[attacker.id];

                    if (!existing) {
                        existing = [
                            0,
                            attacker.type,
                            attacker.name,
                            attacker.clientID,
                            attacker.discordId
                        ];
                    }

                    existing[0] += dealt;
                    this.damagedBy[attacker.id] = existing;
                }
            }
        }

        // Zinc armor debuffs expire per squad without ever mutating armor.
        if (this.health.zincDebuffs.size > 0) {
            for (const [squadKey, debuff] of this.health.zincDebuffs) {
                if (now >= debuff.until) {
                    this.health.zincDebuffs.delete(squadKey);
                }
            }
        }

        // Summons disappear with their owner, as in WhiteHole.js.
        if (this.parent?.type === ENTITY_TYPES.PLAYER && this.parent.health?.isDead) {
            this.destroy();
            return;
        }

        const despawnDuration = this.despawnDuration ?? (this.isBoss ? 60 * 60 * 1000 : (this.health.ratio <= .8 ? 180_000 : 90_000));

        const despawnExpired = this.despawnDuration !== undefined
            ? this.despawnDuration !== Infinity && this.despawnStartTime + this.despawnDuration < performance.now()
            : (this.lastSeen + despawnDuration < performance.now());

        if (
            state.mobsExpire &&
            !NEVER_DESPAWN_MOBS.has(this.name) &&
            (this.head === null || this.head.health.isDead) &&
            despawnExpired
        ) {
            // A mob that players are actively fighting holds on instead of
            // despawning with everyone's credit, as in WhiteHole.js. Self-damage
            // (an egg hatching on its own) does not count as a player.
            const hasEligiblePlayer = this.health.ratio <= 0.6 && Object.keys(this.damagedBy).some(id => id !== "_self");
            if (!hasEligiblePlayer) {
                this.damagedBy = [];
                this.destroy();
                return;
            }
        }

        if (this.healing > 0 && this.health.ratio > 0 && !this.dandelionCooldown) {
            this.health.heal(this.health.maxHealth * this.healing);
        }

        if (this.hatchable !== null) {
            this.hatchable.time--;

            if (this.hatchable.time <= 0) {
                // Register self-damage so a hatching egg is not mistaken for one
                // a player is still fighting, as in WhiteHole.js.
                this.damagedBy["_self"] = [this.health.health, ENTITY_TYPES.MOB, this.config.name, null, null];
                // Hatching pays out like a kill when damage qualifies.
                this._hatching = true;
                this.destroy();

                // Queen-produced eggs carry their parent (the queen), whose config carries
                // the antShiny rule: each hatched soldier still rolls its 3% shiny chance.
                const rule = this.parent?.config?.antShiny;
                const index = rollShiny(rule, this.hatchable.index);

                const mob = new Mob(this);
                mob.define(mobConfigs[index], this.rarity);
                mob.target = this.parent.target;
                mob.team = this.team;
                mob.friendly = this.friendly;
                if (state.isWaves && !mob.friendly) {
                    state.aliveMobs.push(mob)
                }
                this.hatchable = null;
                return;
            }
        }

        if (this.head !== null && !frozen) {
            if (this.head.health.isDead) {
                this.head = null;
                this.countsTowardsMobCount = true;
                return;
            }

            const atan2 = Math.atan2(this.head.y - this.y, this.head.x - this.x);
            this.x = this.head.x - Math.cos(atan2) * (this.size + this.head.size + 1);
            this.y = this.head.y - Math.sin(atan2) * (this.size + this.head.size + 1);
            this.facing = atan2;
        } else if (this.config?.name === "Cryogen") {
            if (!frozen) cryogenUpdateAI(this, now);
        } else if (this.speed > 0 && !frozen && this.config.name !== "Ice Cube") {
            // Defending summons break off and return to their owner, everything
            // else keeps chasing the current target.
            const followOwner = this.parent?.defend === true;

            this.tick--;
            if (this.tick2) this.tick2--;

            if (!followOwner && this.target?.health.ratio > 0) {
                if (this.poopable !== null) {
                    this.poopable.ticker++;

                    if (this.poopable.ticker >= this.poopable.interval - 22.5 * 1) {
                        this.velocity.multiply(-.1)
                    }

                    if (this.poopable.ticker >= this.poopable.interval) {
                        this.poopable.ticker = 0;

                        // A maxPoops config (Queen Fire Ant) lets the entity only ever
                        // produce a fixed number of eggs; once the cap is hit it stops.
                        if (this.config.maxPoops && (this.poopsMade || 0) >= this.config.maxPoops) {
                            this.poopable = null;
                        } else {
                            const poop = new Mob(this);
                            poop.x -= Math.cos(this.facing) * this.size * 2;
                            poop.y -= Math.sin(this.facing) * this.size * 2;
                            poop.define(mobConfigs[this.poopable.index], Math.max(0, this.rarity - 1));
                            poop.team = this.team;
                            poop.parent = this;
                            poop.friendly = this.friendly;
                            this.poopsMade = (this.poopsMade || 0) + 1;

                            if (state.isWaves) {
                                state.maxMobs++;
                                state.aliveMobs.push(poop);
                            }
                        }
                    }
                }

                if (this.config.name === "Demon") {
                    this.extraTicker--;

                    if (this.extraTicker <= 0) {
                        const a = Math.random() * Math.PI * 2;
                        const d = Math.random() * (this.target.size * 8);

                        new Pentagram(this, {
                            x: this.target.x + Math.cos(a) * d,
                            y: this.target.y + Math.sin(a) * d
                        }, this.size * 1.25 * (1 + Math.random() * .2 - .1), 1500 + Math.random() * 1500);

                        this.extraTicker = 100 + Math.random() * 100;
                    }
                }

                if (this.config.sandstormMovement) {
                    const angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
                    const dist = quickDiff(this, this.target);

                    if (dist > Math.pow(this.size * 5 + this.target.size * 4 + 50, 2)) {
                        this.movementAngle = angle;
                        this.moveStrength = this.speed;
                        this.extraTicker = angle + Math.PI + (Math.random() * Math.PI / 1.5) - (Math.PI / 3);
                    } else {
                        const orbitDist = (Math.sin(this.extraTicker) * .7 + .6) * (this.target.size * 10 + this.size * 5);
                        const tx = this.target.x + Math.cos(this.extraTicker) * orbitDist;
                        const ty = this.target.y + Math.sin(this.extraTicker) * orbitDist;
                        const d2 = quickDiff(this, { x: tx, y: ty });
                        const a2 = Math.atan2(ty - this.y, tx - this.x);

                        if (d2 < this.size * 1.25) {
                            this.extraTicker = angle + Math.PI + (Math.random() * Math.PI) - (Math.PI / 2);
                        }

                        this.movementAngle = a2;
                        this.moveStrength = this.speed;
                    }
                } else if (this.movesInBursts) {
                    if (this.tick <= 0) {
                        this.tick = 35 - this.rarity;
                        this.movementAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
                        this.moveStrength = this.speed;
                    }

                    this.moveStrength *= .7;
                } else if (this.strafes?.cTick < this.strafes?.cooldown) {
                    this.strafes.cTick++;
                } else {
                    this.movementAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x);

                    if (this.config.tiers[this.rarity].lightning) {
                        const diff = quickDiff(this, this.target);

                        if (diff < Math.pow(this.config.tiers[this.rarity].lightning.range, 2) * .85) {
                            this.moveStrength = 0;
                        } else {
                            this.moveStrength = this.speed;
                        }
                    } else if (this.projectile && !this.strafes || this.strafes?.mTick > this.strafes?.length) {
                        if (this.projectile.runs === false) {
                            const diff = quickDiff(this, this.target);

                            if (diff < Math.pow(this.projectile.range * this.projectile.speed, 2) * .85) {
                                this.moveStrength = 0;
                            } else {
                                this.moveStrength = this.speed;
                            }
                        } else {
                            this.moveStrength = this.speed;
                        }
                    } else {
                        this.moveStrength = this.speed;
                    }

                    if (this.health.ratio < this.fleeAtLowHealth) {
                        this.movementAngle += Math.PI;
                        this.moveStrength *= .85;
                    }

                    if (this.strafes) {
                        if (this.strafes.mTick < this.strafes.length) {
                            this.movementAngle += (this.strafes.direction == 0 ? Math.PI : -Math.PI) / 2;
                            this.moveStrength *= this.strafes.speedMult;
                            this.strafes.cTick = this.strafes.cooldown;

                            if (Math.random() < .025) this.strafes.direction = !this.strafes.direction;
                        } else {
                            this.strafes.mTick = 0;
                            this.strafes.cTick = 0;
                        }
                        this.strafes.mTick++;
                    }
                }
            } else if (this.movesInBursts) {
                this.moveStrength *= .7;
            } else if (this.config.centipedeMovement) {
                if (this.parent.type === ENTITY_TYPES.PLAYER) {
                    this.movementAngle = Math.atan2(this.parent.y - this.y, this.parent.x - this.x);
                    this.moveStrength = quickDiff(this, this.parent) < this.size + this.parent.size * 2 ? 0 : this.speed;
                } else {
                    if (this.tick <= 0) {
                        this.tick = 22.5 * 4;
                        if (this.moveStrength !== this.speed / 5) {
                            this.movementAngle = Math.random() * Math.PI * 2;
                            this.moveStrength = this.speed / 5;
                        }
                        if (Math.random() > .5) {
                            this.movementAngle += 1.2 * (Math.random() * .4 + .6)
                        } else {
                            this.movementAngle -= 1.2 * (Math.random() * .4 + .6)
                        }
                    }
                }
            } else if (this.config.desertCentipedeMovement) {
                if (this.tick <= 0) {
                    this.tick = 22.5 * .1;
                    if (this.clockwise) {
                        this.movementAngle -= .15;
                    } else {
                        this.movementAngle += .15;
                    }
                    if (!this.tick2 || this.tick2 <= 0) {
                        this.tick2 = 22.5 * 4;
                        this.movementAngle = Math.random() * Math.PI * 2;
                        this.clockwise = Math.random() > .5
                    }
                    if (this.moveStrength !== this.speed) {
                        this.movementAngle = Math.random() * Math.PI * 2;
                        this.moveStrength = this.speed;
                    }
                }
            } else if (this.config.bumblebeeMovement) {
                if (this.tick <= 0) {
                    this.tick = 22.5 * 6;
                    this.movementAngle = Math.random() * Math.PI * 2;
                    this.moveStrength = this.speed;
                }
            } else {
                if (this.parent.type === ENTITY_TYPES.PLAYER) {
                    this.movementAngle = Math.atan2(this.parent.y - this.y, this.parent.x - this.x);
                    this.moveStrength = quickDiff(this, this.parent) < this.size + this.parent.size * 2 ? 0 : this.speed;
                } else {
                    if (this.tick <= 0) {
                        this.tick = 22.5 * 4;
                        this.movementAngle = Math.random() * Math.PI * 2;
                        this.moveStrength = this.speed;
                    }
                }

                this.moveStrength *= .95;
            }

            if (this.config.moveInSines) {
                if (this.config.bumblebeeMovement) {
                    this.movementAngle += Math.sin(performance.now() / 120 + this.id) * .1 * (this.velocity.magnitude * .5);
                } else {
                    this.movementAngle += Math.sin(performance.now() / 120 + this.id) * .1 * this.velocity.magnitude;
                }
            }

            this.velocity.x += Math.cos(this.movementAngle) * this.moveStrength;
            this.velocity.y += Math.sin(this.movementAngle) * this.moveStrength;

            if (this.spins) {
                this.facing += (this.spins.constant == false ? this.velocity.magnitude : 1) / this.speed * .1 * this.spins.rate;
            } else {
                this.facing = this.movementAngle;
            }

            if (this.strafes && this.target) if (this.strafes.cTick == this.strafes.cooldown) {
                this.facing -= (this.strafes.direction == 0 ? Math.PI : -Math.PI) / 2;
            }
        }

        if (this.projectile !== null) {
            if (frozen) {
                this.projectile.tick = Math.min(this.projectile.cooldown, this.projectile.tick + 1);
            } else {
                this.projectile.tick++;

                if (this.projectile.aimbot && this.target?.velocity.magnitude > 0) {
                    const dist = Math.sqrt(quickDiff(this, this.target));
                    const time = dist / this.projectile.speed / 2;
                    const targetX = this.target.x + this.target.velocity.x * time;
                    const targetY = this.target.y + this.target.velocity.y * time;
                    this.facing = Math.atan2(targetY - this.y, targetX - this.x);
                }

                if ((this.config.name === "Bumblebee" || this.target?.health.ratio > 0) && this.projectile.tick >= this.projectile.cooldown) {
                    this.projectile.tick = 0;

                    if (this.projectile.multiShot) {
                        for (let i = 0; i < this.projectile.multiShot.count; i++) {
                            setTimeout(() => {
                                if (this.health.isDead || this.target === null || this.target.health.isDead) {
                                    return;
                                }

                                const petal = new Petal(this, -1, -1);
                                petal.define(petalConfigs[this.projectile.petalIndex], this.rarity);
                                petal.index = this.projectile.petalIndex;
                                petal.size = this.size * this.projectile.size;
                                petal.health.set(this.projectile.health);
                                petal.damage = this.projectile.damage;
                                petal.speed = this.projectile.speed;
                                petal.launched = true;
                                petal.range = this.projectile.range;
                                petal.spinSpeed = 0;
                                petal.nullCollision = this.projectile.nullCollision;

                                let ang = this.facing;

                                if (this.projectile.multiShot.spread > 0) {
                                    ang += (Math.random() - .5) * this.projectile.multiShot.spread;
                                    petal.speed *= 1 + (Math.random() - .5) * this.projectile.multiShot.spread;
                                }

                                petal.facing = petal.moveAngle = ang;
                            }, i * this.projectile.multiShot.delay);
                        }
                    } else {
                        const petal = new Petal(this, -1, -1);
                        petal.define(petalConfigs[this.projectile.petalIndex], this.rarity);
                        petal.index = this.projectile.petalIndex;
                        petal.size = this.size * this.projectile.size;
                        petal.health.set(this.projectile.health);
                        petal.damage = this.projectile.damage;
                        petal.speed = this.projectile.speed;
                        petal.launched = true;
                        petal.range = this.projectile.range;
                        petal.spinSpeed = 0;
                        petal.nullCollision = this.projectile.nullCollision;
                        petal.facing = petal.moveAngle = this.facing;

                        if (this.config.name === "Tank") {
                            petal.x += Math.cos(this.facing) * (this.size) * 1.25;
                            petal.y += Math.sin(this.facing) * (this.size) * 1.25;
                        }
                    }
                }
            }
        }

        // Frozen mobs hold still while everything else ticks.
        if (frozen) {
            this.velocity.x = 0;
            this.velocity.y = 0;
        }

        this.bindToRoom();

        super.update();
    }

    collide() {
        super.collide();
        this.collideTerrain();

        this.targetTick--;
        if (this.aggressive) {
            const aggroRange = (this.size * 12 + 50) * (this.isBoss ? .75 : 1);

            if (
                this.targetTick <= 0 ||
                this.target === null ||
                this.target.health.isDead ||
                this.target.hide ||
                NEVER_DESPAWN_MOBS.has(this.target.config?.name)
            ) {
                this.targetTick = 25 + Math.random() * 100 | 0;
                this.target = this.findTarget(aggroRange);
            }

            if (this.target?.health.ratio > 0) {
                if (this.config.tiers[this.rarity].lightning) {
                    const lightning = this.config.tiers[this.rarity].lightning;

                    this.extraTicker--;

                    if (this.extraTicker <= 0) {
                        // Keep the lightning range within the mob aggro sense distance so it cannot zap the player from across the map.
                        // Bosses cast with the non-boss range so their larger body does not extend it.
                        const range = nonBossLightningRange(this) ?? Math.min(lightning.range, aggroRange);

                        new Lightning(this).define(lightning.damage, range, lightning.bounces).bounce();
                        this.extraTicker = lightning.cooldown * (.95 + Math.random() * .1);
                    }
                }
            }
        }
    }

    destroy() {
        // /killall removes a mob outright instead of letting it die in combat: nobody
        // loots it, no matter how much damage anyone already dealt, and the kill
        // message names no killers because there were none.
        if (this.countedAsBoss) {
            state.livingBossCount = Math.max(0, (state.livingBossCount ?? 0) - 1);
            this.countedAsBoss = false;
        }

        if (this.adminKilled) {
            this.adminKilled = false;

            if (this.countedSummon && this.owner) {
                this.owner.rubySummonCount = Math.max(0, (this.owner.rubySummonCount ?? 1) - 1);
                this.countedSummon = false;
            }

            if (this.deathEvent) {
                this.deathEvent();
            }

            super.destroy();

            if (!this.friendly && this.countsTowardsMobCount) {
                state.livingMobCount--;
            }

            // /killall is a silent administrative cleanup: no lobby-wide kill
            // message is sent for mobs removed this way.

            return;
        }

        // Only combat deaths and hatches pay out. Other timed removals
        // (expiry, owner death) carry leftover credit into destroy() and must
        // not loot. Read before super.destroy() zeroes health below.
        const diedInCombat = this.health.health <= 0;
        const hatched = this._hatching === true;
        const paysOut = diedInCombat || hatched;
        this._hatching = false;

        if (this.countedSummon && this.owner) {
            this.owner.rubySummonCount = Math.max(0, (this.owner.rubySummonCount ?? 1) - 1);
            this.countedSummon = false;
        }

        if (this.deathEvent) {
            this.deathEvent();
        }

        super.destroy();

        if (!this.friendly && this.countsTowardsMobCount) {
            state.livingMobCount--;
        }

        if (!this.givesXP) {
            return;
        }

        const topDamagers = this.getTopDamagers(Infinity, ENTITY_TYPES.PLAYER);

        // Squad loot shares migrated from WhiteHole.js: damage pools per
        // squad. Solo players qualify at 7.5% of max health; a squad qualifies
        // when its total reaches 5% per member, then every online member shares.
        const damageByClient = new Map();
        for (const damager of topDamagers) {
            if (damager.damage <= 0) continue;
            const client = damager.discordId
                ? [...state.clients.values()].find(c =>
                    String(c.userId) === damager.discordId
                )
                : state.clients.get(damager.clientID);

            if (!client) continue;
            const entry = damageByClient.get(client.id) ?? { client, damage: 0 };
            entry.damage += damager.damage;
            damageByClient.set(client.id, entry);
        }

        const groups = new Map();
        for (const data of damageByClient.values()) {
            const key = getSquadKey(data.client);
            let group = groups.get(key);
            if (!group) {
                group = { key, squad: inSquad(data.client), members: new Map(), totalDamage: 0 };
                groups.set(key, group);
            }
            group.members.set(data.client.id, { client: data.client, damage: data.damage });
            group.totalDamage += data.damage;
        }

        const eligibleGroups = [];
        for (const group of groups.values()) {
            if (!group.squad) {
                const onlyMember = [...group.members.values()][0];
                if (onlyMember && onlyMember.damage >= this.health.maxHealth * 0.075) {
                    eligibleGroups.push({ squad: null, members: [onlyMember.client], totalDamage: group.totalDamage });
                }
                continue;
            }
            const squadSize = group.squad.members.size;
            const totalRequired = this.health.maxHealth * (0.05 * squadSize);
            let finalMembers = [];
            if (group.totalDamage >= totalRequired) {
                // House rule on top of WhiteHole.js: once the squad total
                // qualifies, every online member shares, even at 0 damage.
                for (const memberId of group.squad.members) {
                    const memberClient = clientByUserId(memberId);
                    if (memberClient) finalMembers.push(memberClient);
                }
            }
            if (finalMembers.length > 0) {
                eligibleGroups.push({ squad: group.squad, members: finalMembers, totalDamage: group.totalDamage });
            }
        }

        // Non-combat removals pay nothing no matter the leftover credit.
        if (!paysOut) {
            eligibleGroups.length = 0;
        }

        // Track kills for every eligible player, solo or squad.
        // Each eligible client gets one count for this mob and rarity.
        if (paysOut) {
            const mobIndex = String(this.index);
            const rarity = String(this.rarity);

            for (const group of eligibleGroups) {
                for (const client of group.members) {
                    if (!client) continue;

                    client.mobsKilled ??= {};
                    client.mobsKilled[mobIndex] ??= { tiers: {} };

                    const tiers = client.mobsKilled[mobIndex].tiers;
                    tiers[rarity] = (tiers[rarity] ?? 0) + 1;

                    client.sendMobsKilled();
                }
            }
        }

        if (damageByClient.size > 0 && eligibleGroups.length === 0) {
            const best = Math.max(...[...damageByClient.values()].map(d => d.damage));
            console.log(`[Loot] ${this.config?.name} r${this.rarity} died with ${damageByClient.size} damager(s), best ${(best / this.health.maxHealth * 100).toFixed(2)}% of max HP, nobody qualified.`);
        }

        let announceText = '';
        const dropAnnouncementGroups = new Map();
        const collectDropAnnouncement = (memberClient, index, rarity, amount) => {
            const itemName = petalConfigs[index]?.name ?? `Item ${index}`;
            const rarityData = tiers[rarity];
            if (!rarityData) return;
            // Announce drops from Alpha and higher mobs, keeping the
            // WhiteHole message format.
            const forceAnnounce = itemName === "ӇЄҲƛƓƠƝ";
            if (this.rarity < state.announceRarity && !forceAnnounce) return;
            const key = `${rarity}:${index}:${amount}`;
            let group = dropAnnouncementGroups.get(key);
            if (!group) {
                group = { rarity, itemName, amount, rarityData, players: new Map() };
                dropAnnouncementGroups.set(key, group);
            }
            group.players.set(memberClient.id, memberClient);
        };

        // Blood Leaf kill counting and Ruby summons run for every damager
        // with no threshold, as in WhiteHole.js. Combat deaths only.
        for (const data of (paysOut ? damageByClient.values() : [])) {
            const client = data.client;

            // Blood Leaf kill counting migrated from WhiteHole.js: each
            // equipped leaf only counts mobs at or above its required rarity.
            const leafIndex = BLOOD_LEAF_INDEX;
            if (leafIndex >= 0) {
                const leaves = client.slots?.filter(slot => slot?.id === leafIndex) ?? [];
                for (const leaf of leaves) {
                    const leafRarity = leaf.rarity ?? 0;
                    const req = petalConfigs[leafIndex].minimumMobRarityForBloodLeafDamage?.[leafRarity] ?? 500;
                    if (this.rarity < req) continue;
                    if (!client.bloodLeafKills || typeof client.bloodLeafKills !== "object") {
                        client.bloodLeafKills = {};
                    }
                    client.bloodLeafKills[leafRarity] = (client.bloodLeafKills[leafRarity] ?? 0) + 1;
                }
            }

            // Ruby on-kill summon migrated from WhiteHole.js.
            const rubyIndex = RUBY_INDEX;
            const rubySlot = rubyIndex >= 0 ? client.slots?.find(slot => slot?.id === rubyIndex) : null;
            if (rubySlot && !this.isBoss) {
                const summonRarity = getRubySummonRarity(rubySlot.rarity, this.rarity, petalConfigs[rubyIndex]);
                if (summonRarity !== null && !client.body?.health?.isDead) {
                    if (client.rubySummonCount == null) client.rubySummonCount = 0;
                    if (client.rubySummonCount < 20) {
                        spawnRubySummon(this, client, summonRarity);
                    }
                }
            }
        }

        // Rolls happen once per eligible group; every member gets full copies.
        {
            const table = DROP_LOOKUP[this.config?.name];
            const rows = table?.[this.rarity];
            const fallbackDrops = mobConfigs[this.index]?.drops ?? [];

            if (rows && rows.length && eligibleGroups.length) {
                for (const group of eligibleGroups) {
                    const results = [];
                    let rollCount = 1;
                    if (globalThis.LUCKY_DROPS_EVENT) rollCount = 2;
                    for (let roll = 0; roll < rollCount; roll++) {
                        for (const row of rows) {
                            if (Math.random() > row.chance) continue;
                            const entry = pickWeighted(row.entries);
                            if (entry) results.push({
                                ...entry,
                                amount: (entry.amount ?? 1) * (this.isBoss ? BOSS_DROP_MULTIPLIER : 1)
                            });
                        }
                    }
                    const count = results.length;
                    for (const memberClient of group.members) {
                        for (let i = 0; i < count; i++) {
                            const entry = results[i];
                            const radius = (10 + Math.min(count, 6) * 3) * 1.75;
                            const angle = (Math.PI * 2 * i) / count;
                            new Drop({
                                x: this.x + Math.cos(angle) * radius,
                                y: this.y + Math.sin(angle) * radius
                            }, memberClient, entry.index, entry.rarity, entry.amount);
                            collectDropAnnouncement(memberClient, entry.index, entry.rarity, entry.amount);
                        }
                    }
                }
            } else if (fallbackDrops.length && eligibleGroups.length) {
                // old drop system: rarity rolls per member, drops shared otherwise.
                // Also covers table mobs whose tier is missing from the table.
                for (const group of eligibleGroups) {
                    for (const memberClient of group.members) {
                        const rewards = [];
                        for (const drop of fallbackDrops) {
                            if (Math.random() > drop.chance) continue;
                            const rarity = getDropRarity(this.rarity, memberClient.highestRarity + 5);
                            if (rarity < drop.minRarity) continue;
                            rewards.push({
                                index: drop.index,
                                rarity,
                                amount: this.isBoss ? BOSS_DROP_MULTIPLIER : 1
                            });
                        }
                        const total = rewards.length;
                        for (let i = 0; i < total; i++) {
                            const reward = rewards[i];
                            const radius = (10 + Math.min(total, 6) * 3) * 1.75;
                            const angle = (Math.PI * 2 * i) / total;
                            new Drop({
                                x: this.x + Math.cos(angle) * radius,
                                y: this.y + Math.sin(angle) * radius
                            }, memberClient, reward.index, reward.rarity, reward.amount);
                            collectDropAnnouncement(memberClient, reward.index, reward.rarity, reward.amount);
                        }
                    }
                }
            }
        }

        for (const group of eligibleGroups) {
            const xp = this.config.tiers[this.rarity].XP * (this.isBoss ? 3 : 1);

            for (const client of group.members) {
                client.addXP(xp);
            }
        }

        for (const group of dropAnnouncementGroups.values()) {
            const players = [...group.players.values()];
            let playerNames = "";
            for (let i = 0; i < players.length; i++) {
                const username = players[i].username;
                if (i === 0) {
                    playerNames += username;
                } else if (i === players.length - 1) {
                    playerNames += ` and ${username}`;
                } else {
                    playerNames += `, ${username}`;
                }
            }
            const msg = `x${group.amount} ${group.rarityData.name} ${group.itemName} dropped by ${playerNames}`;
            state.clients.forEach(client => {
                if (client.disableAnnouncements) return;

                client.systemMessage(msg, group.rarityData.color);
            });
        }

        if (
            this.config.isSystem === false &&
            !this.friendly &&
            !["Queen Ant Egg", "Termite Overmind Egg", "Queen Fire Ant Egg"].includes(this.config.name) &&
            (this.isBoss || this.rarity >= state.announceRarity)
        ) {
            const winnersMap = new Map();
            for (const group of eligibleGroups) {
                for (const client of group.members) {
                    if (!client) continue;
                    winnersMap.set(client.id, client);
                }
            }
            const killerNames = [...winnersMap.values()].map(client => client.lootName());
            const subject = this.isBoss
                ? `A Boss ${tiers[this.rarity].name} ${this.config.name}`
                : applyArticle(tiers[this.rarity].name, true) + " " + this.config.name;

            if (killerNames.length > 0) {
                // Loot is granted to every qualifier, but the kill message only names the top few so a
                // crowded fight cannot flood chat. Names stay in damage order, so the message still reads
                // as the biggest hit first.
                const shown = killerNames.slice(0, 4);
                const hidden = killerNames.length - shown.length;
                const last = shown[shown.length - 1];
                const rest = shown.slice(0, -1);

                announceText = subject + " was killed by "
                    + (rest.length > 0 ? rest.join(", ") + (rest.length > 1 ? ", and " : " and ") : "") + last
                    + (hidden > 0 ? " and " + hidden + " more" : "");
            } else if (!diedInCombat && !hatched) {
                // Left the map on its own (expiry or owner death). Uses the same
                // announcement gate as the kill message.
                announceText = subject + " has despawned";
            }

            if (announceText) {
                state.clients.forEach(c => {
                    if (c.disableAnnouncements) return;

                    c.systemMessage(announceText, tiers[this.rarity].color);
                });
            }
        }
    }
}

export class Drop {
    static idAccumulator = 1;

    constructor(position = { x: 0, y: 0 }, client, i, r, amount = 1) {
        this.id = Drop.idAccumulator++;
        this.x = position.x;
        this.y = position.y;

        /** @type {import("./Client.js").default} */
        this.client = client;

        this.index = i;
        this.rarity = r;
        this.amount = amount;
        this.size = 30 + Math.log10(this.amount) * 4;
        this.duration = 60 * Math.pow(1.1, r);

        this.creation = performance.now();

        this.client.addDrop(this);
        state.drops.set(this.id, this);
    }

    update() {
        if (this.creation + this.duration * 1e3 < performance.now()) {
            this.destroy();
        }

        if (this.client.body === null || this.client.body.health.isDead) {
            return;
        }

        const dx = this.x - this.client.body.x;
        const dy = this.y - this.client.body.y;
        const distSqr = dx * dx + dy * dy;

        if (distSqr < Math.pow(this.size + this.client.body.size + this.client.body.extraPickupRange, 2)) {
            if (this.client.pickupDrop(this)) {
                this.destroy();
            }
        }
    }

    destroy() {
        this.client.removeDrop(this);
        state.drops.delete(this.id);
    }
}

export class Pentagram {
    static idAccum = 1;

    constructor(parent, position, size, timer, rarity = parent.rarity ?? 0) {
        this.id = Pentagram.idAccum++;

        /** @type {Mob} */
        this.parent = parent;

        this.x = position.x;
        this.y = position.y;
        this.size = size;

        this.createdAt = Date.now();
        this.timer = timer;

        this.rarity = rarity;

        state.pentagrams.set(this.id, this);

        setTimeout(this.destroy.bind(this), timer);

        this.damage = Math.pow(this.rarity + 1, 3);
        this.poisonDamage = .5 / 22.5 * Math.pow(this.rarity + 1, 3);
        this.poisonTime = 22.5 * 5;
        this.speedDebuff = .75;
        this.speedDebuffTime = 22.5 * 5;
    }

    define(damage, poisonDamage, poisonTime, speedDebuff, speedDebuffTime) {
        this.damage = damage;
        this.poisonDamage = poisonDamage;
        this.poisonTime = poisonTime;
        this.speedDebuff = speedDebuff;
        this.speedDebuffTime = speedDebuffTime;
        return this;
    }

    destroy() {
        state.pentagrams.delete(this.id);

        if (this.parent.health.isDead) {
            return;
        }

        state.entities.forEach(entity => {
            if (entity.parent.id === this.parent.id || entity.parent.team === this.parent.team) {
                return;
            }

            const dx = this.x - entity.x;
            const dy = this.y - entity.y;
            const distSqr = dx * dx + dy * dy;

            if (distSqr < this.size * this.size) {
                const dealt = entity.health.damage(this.damage);

                if (dealt > 0) {
                    if (entity.parent && entity.config?.name === "Leech") {
                        entity.parent.damagedBy[this.parent.id] ??= (() => {
                            const source = makeDamagedByEntry(this);
                            return [0, source.type, source.name, source.clientID, source.discordId];
                        })();
                        entity.parent.damagedBy[this.parent.id][0] += dealt;
                    } else {
                        entity.damagedBy[this.parent.id] ??= (() => {
                            const source = makeDamagedByEntry(this);
                            return [0, source.type, source.name, source.clientID, source.discordId];
                        })();
                        entity.damagedBy[this.parent.id][0] += dealt;
                    }
                }

                entity.poison.timer = this.poisonTime;
                entity.poison.damage = this.poisonDamage;

                entity.speedDebuff.timer = this.speedDebuffTime;
                entity.speedDebuff.multiplier = this.speedDebuff;
            }
        });
    }
}

export class Lightning {
    static idAccum = 1;

    constructor(parent) {
        this.id = Lightning.idAccum++;

        this.parent = parent;

        /** @type {{x:number,y:number}[]} */
        this.points = [{
            x: parent.x,
            y: parent.y,
            id: -1
        }];

        this.damage = 0;
        this.range = 0;
        this.bounces = 0;

        this.remainTick = 3;

        state.lightning.set(this.id, this);
    }

    define(damage, range, bounces) {
        this.damage = damage;
        this.range = range;
        this.bounces = bounces;
        return this;
    }

    bounce() {
        for (let i = 0; i < this.bounces; i++) {
            const last = this.points[this.points.length - 1];
            const retrieved = state.spatialHash.retrieve({
                _AABB: {
                    x1: last.x - this.range,
                    y1: last.y - this.range,
                    x2: last.x + this.range,
                    y2: last.y + this.range
                }
            });

            let closest = null,
                closestDist = Infinity,
                closestRubber = null,
                closestRubberDist = Infinity;

            retrieved.forEach(entity => {
                if (entity.parent.id === this.parent.id || entity.parent.team === this.parent.team || this.points.some(p => p.id === entity.id) || (entity.type === ENTITY_TYPES.PETAL && !entity.attractsLightning)) {
                    return;
                }

                // Lightning does not jump through walls either.
                if (!state.hasLineOfSight(last.x, last.y, entity.x, entity.y)) {
                    return;
                }

                const dx = last.x - entity.x;
                const dy = last.y - entity.y;
                const distSqr = dx * dx + dy * dy;

                // Rubber is the lightning attractor, so lock onto the nearest one
                // before considering mobs or players, even when something else is
                // closer to the current point.
                if (entity.type === ENTITY_TYPES.PETAL) {
                    if (distSqr < closestRubberDist) {
                        closestRubber = entity;
                        closestRubberDist = distSqr;
                    }

                    return;
                }

                if (distSqr < closestDist) {
                    closest = entity;
                    closestDist = distSqr;
                }
            });

            if (closestRubber !== null) {
                closest = closestRubber;
            }

            if (closest === null) {
                break;
            }

            this.points.push({
                x: closest.x,
                y: closest.y,
                id: closest.id
            });

            if (closest.type === ENTITY_TYPES.PETAL) {
                break;
            }
        }

        for (let i = 1; i < this.points.length; i++) {
            const ent = state.entities.get(this.points[i].id);

            if (ent) {
                if (ent.type === ENTITY_TYPES.PLAYER) {
                    this.points[i].x += Math.random() * ent.size * 2 - ent.size;
                    this.points[i].y += Math.random() * ent.size * 2 - ent.size;

                    const d = quickDiff(this.points[i], ent);
                    if (d > ent.size * ent.size) {
                        continue;
                    }
                }

                const dealt = ent._invencibility ? 0 : ent.health.damage(this.damage);

                if (dealt > 0) {
                    if (ent.parent && ent.config?.name === "Leech") {
                        ent.parent.damagedBy[this.parent.id] ??= (() => {
                            const source = makeDamagedByEntry(this);
                            return [0, source.type, source.name, source.clientID, source.discordId];
                        })();
                        ent.parent.damagedBy[this.parent.id][0] += dealt;
                    } else {
                        ent.damagedBy[this.parent.id] ??= (() => {
                            const source = makeDamagedByEntry(this);
                            return [0, source.type, source.name, source.clientID, source.discordId];
                        })();
                        ent.damagedBy[this.parent.id][0] += dealt;
                    }
                }

                if (ent.type === ENTITY_TYPES.MOB && ent.neutral) {
                    ent.target = this.parent;
                }
            }
        }
    }

    update() {
        if (this.remainTick-- <= 0) {
            this.destroy();
            return;
        }
    }

    destroy() {
        state.lightning.delete(this.id);
    }
}

class Polygon {
    constructor(sides, x, y, radius, rotation) {
        this.numSides = sides.length;
        this.numPoints = this.numSides * 2;
        this.sides = new Float32Array(this.numPoints);
        this.points = new Float32Array(this.numPoints);

        this.x = 0;
        this.y = 0;
        this.radius = 0;
        this.rotation = 0;
        this._AABB = { x1: 0, y1: 0, x2: 0, y2: 0 };

        for (let i = 0; i < this.numSides; i++) {
            this.sides[i * 2] = sides[i].x;
            this.sides[i * 2 + 1] = sides[i].y;
        }

        this.transform(x, y, radius, rotation);
    }

    transform(x, y, radius, rotation) {
        if (this.x === x && this.y === y && this.radius === radius && this.rotation === rotation) {
            return;
        }

        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);

        for (let i = 0; i < this.numPoints; i += 2) {
            const pointX = this.sides[i];
            const pointY = this.sides[i + 1];

            this.points[i] = x + (pointX * cos - pointY * sin) * radius;
            this.points[i + 1] = y + (pointX * sin + pointY * cos) * radius;
        }

        this.x = x;
        this.y = y;
        this.radius = radius;
        this.rotation = rotation;
        this._AABB = this.getAABB();
    }

    getAABB() {
        let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;

        for (let i = 0; i < this.numPoints; i += 2) {
            const x = this.points[i];
            const y = this.points[i + 1];

            if (x < minX) {
                minX = x;
            }

            if (y < minY) {
                minY = y;
            }

            if (x > maxX) {
                maxX = x;
            }

            if (y > maxY) {
                maxY = y;
            }
        }

        return {
            x1: minX,
            y1: minY,
            x2: maxX,
            y2: maxY
        };
    }

    pointIsInside(x, y) {
        let inside = false;

        let x1 = this.points[this.numPoints - 2],
            y1 = this.points[this.numPoints - 1];

        for (let i = 0; i < this.numPoints; i += 2) {
            let x2 = this.points[i],
                y2 = this.points[i + 1];

            if (y < y1 !== y < y2 && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) {
                inside = !inside;
            }

            x1 = x2;
            y1 = y2;
        }

        return inside;
    }

    circleIntersectsEdge(px1, py1, px2, py2, cx, cy, radius) {
        const ABx = px2 - px1;
        const ABy = py2 - py1;
        const ACx = cx - px1;
        const ACy = cy - py1;

        const t = Math.max(0, Math.min(1, (ABx * ACx + ABy * ACy) / (ABx * ABx + ABy * ABy)));
        const dx = (px1 + ABx * t) - cx;
        const dy = (py1 + ABy * t) - cy;

        return dx * dx + dy * dy <= radius * radius;
    }

    circleIntersects(x, y, radius) {
        if (this.pointIsInside(x, y)) {
            return true;
        }

        for (let i = 0; i < this.numPoints; i += 2) {
            if (this.circleIntersectsEdge(this.points[i], this.points[i + 1], this.points[(i + 2) % this.numPoints], this.points[(i + 3) % this.numPoints], x, y, radius)) {
                return true;
            }
        }

        return false;
    }

    /**
     * True when the segment (x1, y1) - (x2, y2) crosses any polygon edge.
     * Used by line of sight so walls are the exact same polygons mobs collide
     * with, instead of an over-approximated cell grid.
     */
    segmentIntersects(x1, y1, x2, y2) {
        const dirX = x2 - x1;
        const dirY = y2 - y1;

        for (let i = 0; i < this.numPoints; i += 2) {
            const px1 = this.points[i];
            const py1 = this.points[i + 1];
            const px2 = this.points[(i + 2) % this.numPoints];
            const py2 = this.points[(i + 3) % this.numPoints];

            const edgeX = px2 - px1;
            const edgeY = py2 - py1;
            const cross = dirX * edgeY - dirY * edgeX;

            // Parallel edges cannot cross, and collinear overlaps are rare
            // enough that treating them as clear keeps the check cheap.
            if (Math.abs(cross) < 1e-9) {
                continue;
            }

            const deltaX = px1 - x1;
            const deltaY = py1 - y1;
            const t = (deltaX * edgeY - deltaY * edgeX) / cross;
            const u = (deltaX * dirY - deltaY * dirX) / cross;

            if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
                return true;
            }
        }

        return false;
    }

    getClosestPointOnEdge(px1, py1, px2, py2, cx, cy) {
        const ABx = px2 - px1;
        const ABy = py2 - py1;
        const ACx = cx - px1;
        const ACy = cy - py1;
        const AB_AB = ABx * ABx + ABy * ABy;
        const AB_AC = ABx * ACx + ABy * ACy;
        const t = AB_AC / AB_AB;
        const t_clamped = Math.max(0, Math.min(1, t));

        return {
            x: px1 + ABx * t_clamped,
            y: py1 + ABy * t_clamped
        };
    }

    resolve(x, y, radius, padding = 3) {
        radius += padding;

        let closestDistance = Infinity,
            closestPoint = null;

        for (let i = 0; i < this.numPoints; i += 2) {
            const point = this.getClosestPointOnEdge(this.points[i], this.points[i + 1], this.points[(i + 2) % this.numPoints], this.points[(i + 3) % this.numPoints], x, y);

            const dx = point.x - x;
            const dy = point.y - y;
            const distance = dx * dx + dy * dy;

            if (distance < closestDistance) {
                closestDistance = distance;
                closestPoint = point;
            }
        }

        const dx = closestPoint.x - x;
        const dy = closestPoint.y - y;
        const angle = Math.atan2(dy, dx);

        x = closestPoint.x - Math.cos(angle) * radius;
        y = closestPoint.y - Math.sin(angle) * radius;

        let atan = Math.atan2(y - closestPoint.y, x - closestPoint.x);

        if (this.pointIsInside(x, y)) {
            atan += Math.PI;
        }

        return {
            x: closestPoint.x + Math.cos(atan) * radius,
            y: closestPoint.y + Math.sin(atan) * radius,
            angle: atan
        }
    }
}

export class Terrain {
    static idAccum = 1;

    constructor(state, position, size, flags, blockType = 0) {
        this.state = state;
        this.id = Terrain.idAccum++;

        this.x = position.x;
        this.y = position.y;
        this.size = size;
        this.blockType = blockType;
        this.collidable = ![1, 4].includes(blockType);

        const data = getTerrain(flags, blockType);
        this.type = data.id;
        this.polygon = new Polygon(data.terrain, this.x, this.y, this.size, 0);

        this.gridX = 0;
        this.gridY = 0;

        this.state.terrain.set(this.id, this);
    }

    destroy() {
        this.state.terrain.delete(this.id);
        this.state.updateTerrain();
    }
}