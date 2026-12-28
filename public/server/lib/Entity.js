import { CLIENT_BOUND, ENTITY_TYPES, getTerrain, MobTier, PetalTier, tiers, WEARABLES } from "../../lib/protocol.js";
import { angleDiff, applyArticle, applyPlural, getDropRarity, lerpAngle, quickDiff, xpForLevel } from "../../lib/util.js";
import { MobConfig, mobConfigs, PetalConfig, petalConfigs, petalIDOf, randomPossiblePetal } from "./config.js";
import Vector2D from "./Vector2D.js";
import Squad from "./Squad.js";

const EMPTY_PETAL_CONFIG = new PetalConfig("Empty", 0, 0, 0);
PetalConfig.idAccumulator--;
EMPTY_PETAL_CONFIG.id = 255;
EMPTY_PETAL_CONFIG.tiers.forEach(tier => {
    tier.count = 0;
});
export const devEggCheats = { hp: 1, damage: 1 };
const isBlocker = entity => entity?.type === ENTITY_TYPES.PETAL && !entity.health.isDead && (entity.config?.name === "Wax" || entity.config?.name === "Moon");
const isMissile = entity => entity?.type === ENTITY_TYPES.PETAL && entity.launched && !entity.health.isDead && (entity.isSpecialMissile || entity.parent?.type === ENTITY_TYPES.MOB || (entity.parent?.type === ENTITY_TYPES.PLAYER && entity.config?.launchable && entity.config.launchedSpeed > 0));
const insideBlocker = (entity, enemyTeam) => {
    if (!entity || isBlocker(entity)) return isBlocker(entity);
    for (const blocker of entity.state.entities.values()) {
        if (isBlocker(blocker) && blocker.team === entity.team && blocker.team !== enemyTeam && Math.hypot(entity.x - blocker.x, entity.y - blocker.y) <= blocker.size) return true;
    }
    return false;
};

function positionInWall(state, x, y, size) {
    let blocked = false;
    state.terrainSpatialHash.retrieve({
        _AABB: { x1: x - size, y1: y - size, x2: x + size, y2: y + size }
    }).forEach(terrain => {
        if (terrain.polygon.circleIntersects(x, y, size)) blocked = true;
    });
    return blocked;
}

function spawnPastWall(state, fromX, fromY, toX, toY, size) {
    if (positionInWall(state, toX, toY, size)) return true;
    const dist = Math.hypot(toX - fromX, toY - fromY);
    const steps = Math.ceil(dist / 16);
    for (let i = 1; i < steps; i++) {
        const x = fromX + (toX - fromX) * i / steps;
        const y = fromY + (toY - fromY) * i / steps;
        if (positionInWall(state, x, y, 1)) return true;
    }
    return false;
}

function findClearSpawn(state, fromX, fromY, size) {
    for (let dist = size + 16; dist <= size + 512; dist += 32) {
        for (let i = 0; i < 16; i++) {
            const angle = i / 16 * Math.PI * 2;
            const x = fromX + Math.cos(angle) * dist;
            const y = fromY + Math.sin(angle) * dist;
            if (!positionInWall(state, x, y, size) && !spawnPastWall(state, fromX, fromY, x, y, size)) {
                return { x, y };
            }
        }
    }
    return null;
}
function laserWallDistance(state, x, y, angle, range) {
    if (!state.mapCellLookup) return range;
    for (let dist = 48; dist < range; dist += 48) {
        const cell = state.mapDataAt(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist);
        if (!cell || cell.type === 0) return dist;
    }
    return range;
}
const FLORR_MOB_XP = [1, 2, 6, 50, 450, 6000, 260000, 14000000, 140000000, 1400000000, 14000000000, 140000000000];
const MOB_XP = {
    "Soldier Ant": [1, 2, 6, 44, 400, 5400, 46000, 5100000, 51000000],
    "Beehive": [5, 10, 30, 250, 2250, 30000, 1300000, 70000000, 700000000, 7000000000, 70000000000, 700000000000],
    "Wasp Nest": [5, 10, 30, 250, 2250, 30000, 1300000, 70000000, 700000000, 7000000000, 70000000000, 700000000000],
    "Yellowjacket Nest": [5, 10, 30, 250, 2250, 30000, 1300000, 70000000, 700000000, 7000000000, 70000000000, 700000000000],
    "Queen Bee": [4, 8, 24, 200, 1800, 24000, 1040000, 56000000, 560000000, 5600000000, 56000000000, 560000000000],
    "Queen Wasp": [4, 8, 24, 200, 1800, 24000, 1040000, 56000000, 560000000, 5600000000, 56000000000, 560000000000],
    "Queen Yellowjacket": [4, 8, 24, 200, 1800, 24000, 1040000, 56000000, 560000000, 5600000000, 56000000000, 560000000000],
    "Wasp": [2, 4, 12, 100, 900, 12000, 520000, 28000000, 280000000, 2800000000, 28000000000, 280000000000],
    "Soldier Yellowjacket": [2, 4, 12, 100, 900, 12000, 520000, 28000000, 280000000, 2800000000, 28000000000, 280000000000],
};

export class HealthComponent {
    constructor(x) {
        this.health = x;
        this.maxHealth = x;
        this.lastDamaged = 0;
        this.damageReduction = 0;
        this.damageTakenMult = 1;
        this.invulnerable = false;
        this.onDamage = null;
        this.shield = 0;
    }

    set(x, preserve = true) {
        this.health = x * (preserve ? this.ratio : 1);
        this.maxHealth = x;

        this.shield = Math.min(this.shield, this.maxHealth);
    }

    damage(x) {
        if (this.invulnerable) {
            return 0;
        }

        // const dmg = Math.max(0, Math.min(this.health, x - x * Math.min(.75, this.damageReduction)));
        // this.health = this.health - dmg;

        x = x * (this.damageTakenMult ?? 1);

        let damageDone = 0;

        if (this.shield > 0) {
            damageDone = Math.min(this.shield, x);
            this.shield -= damageDone;
        }

        if (this.shield <= 0) {
            const dmg = Math.max(0, Math.min(this.health, (x - damageDone) - (x - damageDone) * Math.min(.75, this.damageReduction)));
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
        const ratio = Math.max(0, this.health) / this.maxHealth;
        return Number.isFinite(ratio) ? ratio : 1;
    }

    get shieldRatio() {
        return Math.max(0, this.shield) / this.maxHealth;
    }

    get isDead() {
        return this.health <= 0;
    }
}

export class PetalSlot {
    /** @param {Player} player */
    constructor(player, index) {
        this.player = player;
        this.state = player.state;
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

    reloadMult() {
        const c = this.player?.client;
        if (!c) return 1;
        return (c.reloadMult ?? 1) * (c.useTimeMult ?? 1) * (this.config?.name === "Yggdrasil" ? Math.pow(0.9, this.rarity) : 1);
    }

    useTimeRate() {
        const mult = this.player?.client?.useTimeMult ?? 1;
        return mult > 0 ? 1 / mult : 1;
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
        const duplicatorLevel = this.config.name === "Mecha Antennae" ? 0 : this.player?.client?.skills?.duplicator ?? 0;
        this.amount = this.config.tiers[rarityID].count + (this.config.tiers[rarityID].count >= 2 ? duplicatorLevel : 0) + (this.config.name === "Stick" ? (this.index <= 2 && duplicatorLevel >= 3 ? 1 : 0) : (this.index < duplicatorLevel - 2 && this.index <= 2 ? 1 : 0));
        this.clumps = this.config.tiers[rarityID].clumps && this.amount > 1;
        this.petals = new Array(this.amount).fill(null);
        this.cooldowns = new Array(this.amount).fill(0);
        this.boundMobs = new Array(this.amount).fill(null).map(() => []);

        this.player.health.set(Math.max(1e-10, this.player.health.maxHealth + this.config.tiers[rarityID].extraHealth));
        this.player.health.damageReduction += this.config.tiers[rarityID].damageReduction;
        this.player.size += this.config.tiers[rarityID].extraSize;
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
            this.player.aggroLevel += this.rarity * this.config.attractsAggro;
        }

        if (this.player.client) {
            this.player.client.camera.lightingBoost += this.config.extraLighting;
        }
    }

    destroy() {
        this.petals.forEach(petal => petal?.destroy());
        this.player.health.set(this.player.health.maxHealth - this.config.tiers[this.rarity].extraHealth);
        this.player.health.damageReduction -= this.config.tiers[this.rarity].damageReduction;
        this.player.size -= this.config.tiers[this.rarity].extraSize;
        this.player.speed /= this.config.tiers[this.rarity].speedMultiplier;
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
            this.player.aggroLevel -= this.rarity * this.config.attractsAggro;
        }

        if (this.player.client) {
            this.player.client.camera.lightingBoost -= this.config.extraLighting;
        }
    }

    get radianSlots() {
        return this.clumps ? 1 : this.amount;
    }

    update(nSpots, i, orbitRatio) {
        const moonPetal = this.config.name !== "Moon" ? this.player.moonPetal : null;
        let orbit = (moonPetal ? moonPetal.size + 52.5 : this.player.size) + 52.5 * (this.config.huddles ? .65 : orbitRatio) - (moonPetal ? 52.5 : 0);

        if (this.config.wingMovement === true && this.player.attack) {
            orbit += (1 + Math.sin(performance.now() / 125 + this.index)) * (this.player.size * 4);
        }

        if (this.config.name === "Larva Silk" && this.player.health.ratio > 0) {
            this.player.health.shield = Math.max(this.player.health.shield, Math.min(this.player.health.maxHealth, this.config.tiers[this.rarity].shield));
        }

            if (this.config.name === "Honey Dipper" && this.player.health.ratio > 0) {
                const leechRadius = 250 + 50 * this.rarity;
                const leechPerTick = 10 / 22.5 * PetalTier.HEAL_SCALE[this.rarity];
                this.state.spatialHash.retrieve({
                    _AABB: {
                        x1: this.player.x - leechRadius,
                        y1: this.player.y - leechRadius,
                        x2: this.player.x + leechRadius,
                        y2: this.player.y + leechRadius
                    }
                }).forEach(entity => {
                    if (entity.type !== ENTITY_TYPES.MOB || entity.health.isDead || entity.team === this.player.team) {
                        return;
                    }
                    if (Math.hypot(entity.x - this.player.x, entity.y - this.player.y) > leechRadius + entity.size) {
                        return;
                    }
                    const dealt = entity.health.damage(leechPerTick);
                    if (dealt <= 0) {
                        return;
                    }
                    entity.damagedBy[this.player.id] ??= [0, ENTITY_TYPES.PLAYER, this.player.name, this.player.client ? this.player.client.id : null];
                    entity.damagedBy[this.player.id][0] += dealt;
                    if (entity.neutral) entity.target = this.player;
                    this.player.health.health = Math.min(this.player.health.maxHealth, this.player.health.health + dealt);
                });
            }

        if (this.config.name === "Pollen Basket" && this.player.health.ratio > 0) {
            this.pollenCount ??= 0;
            const capacity = 20 + 10 * this.rarity;
            const basketSlots = this.player.petalSlots.filter(slot => slot.config?.name === "Pollen Basket");
            basketSlots.forEach(slot => slot.pollenCount ??= 0);
            if (basketSlots[0] === this) {
                const placed = [...this.state.entities.values()].filter(entity => entity.type === ENTITY_TYPES.PETAL && entity.config?.name === "Pollen" && entity.parent === this.player && entity.launched && !entity.health.isDead && !entity.basketBurst).sort((a, b) => (a.placedOrder ?? a.id) - (b.placedOrder ?? b.id));
                for (const absorbed of placed) {
                    let assigned = null;
                    for (let tries = 0; tries < basketSlots.length; tries++) {
                        const candidate = basketSlots[(this.player.pollenBasketTurn ?? 0) % basketSlots.length];
                        this.player.pollenBasketTurn = (this.player.pollenBasketTurn ?? 0) + 1;
                        if (candidate.pollenCount < 20 + 10 * candidate.rarity && absorbed.rarity <= candidate.rarity) { assigned = candidate; break; }
                    }
                    if (!assigned) continue;
                    absorbed.destroy();
                    assigned.pollenCount++;
                }
            }
            if (this.pollenCount >= capacity) {
                const basketPetal = this.petals.find(p => p && !p.health.isDead);
                const bx = basketPetal ? basketPetal.x : this.player.x;
                const by = basketPetal ? basketPetal.y : this.player.y;
                const burstRadius = 180;
                const burstDamage = this.pollenCount * petalConfigs.find(config => config.name === "Pollen").tiers[this.rarity].damage * 1.2 * Math.pow(17 / 1.2, this.rarity / 11);
                const circleCount = Math.min(this.pollenCount, 36);
                for (let i = 0; i < circleCount; i++) {
                    const angle = i / circleCount * Math.PI * 2;
                    const burstPetal = new Petal(this.player, -1, -1);
                    burstPetal.define(petalConfigs.find(config => config.name === "Pollen"), this.rarity);
                    burstPetal.x = bx + Math.cos(angle) * 70;
                    burstPetal.y = by + Math.sin(angle) * 70;
                    burstPetal.velocity.x = Math.cos(angle) * 6;
                    burstPetal.velocity.y = Math.sin(angle) * 6;
                    burstPetal.moveAngle = angle;
                    burstPetal.facing = angle;
                    burstPetal.launched = true;
                    burstPetal.range = 18;
                    burstPetal.nullCollision = true;
                    burstPetal.basketBurst = true;
                    burstPetal.damage = 0;
                    burstPetal.team = this.player.team;
                }
                this.state.spatialHash.retrieve({ _AABB: { x1: bx - burstRadius - 200, y1: by - burstRadius - 200, x2: bx + burstRadius + 200, y2: by + burstRadius + 200 } }).forEach(entity => {
                    if (entity.type !== ENTITY_TYPES.MOB || entity.health.isDead || entity.team === this.player.team) return;
                    if (Math.hypot(entity.x - bx, entity.y - by) > burstRadius + entity.size) return;
                    const dealt = entity.health.damage(burstDamage);
                    if (dealt <= 0) return;
                    entity.damagedBy[this.player.id] ??= [0, ENTITY_TYPES.PLAYER, this.player.name, this.player.client ? this.player.client.id : null];
                    entity.damagedBy[this.player.id][0] += dealt;
                    if (entity.neutral) entity.target = this.player;
                    const angle = Math.atan2(entity.y - by, entity.x - bx);
                    entity.velocity.x += Math.cos(angle) * 8 * entity.pushability;
                    entity.velocity.y += Math.sin(angle) * 8 * entity.pushability;
                });
                this.pollenCount = 0;
                if (basketPetal) basketPetal.destroy();
            }
        }

        for (let j = 0; j < this.amount; j++) {
            const petal = this.petals[j];
            if (petal) {
                if (this.config.tiers[this.rarity].constantHeal !== 0 && this.player.health.ratio <= this.config.healWhenUnder && this.player.health.ratio > 0 && (!this.config.healsInDefense || (!this.player.attack && this.player.defend))) {
                    this.player.health.health = Math.min(this.player.health.maxHealth, this.player.health.health + this.config.tiers[this.rarity].constantHeal);
                    if (this.config.name === "Totem" && this.player.client?.totemStacks) {
                        this.player.client.totemStacks = this.player.client.totemStacks.filter(t => performance.now() - t < 10000);
                        this.player.health.health = Math.min(this.player.health.maxHealth, this.player.health.health + this.config.tiers[this.rarity].constantHeal * this.player.client.totemStacks.length);
                    }
                }

                if (this.config.name === "Pollen" && !petal.health.isDead) {
                    let basketMult = 1;
                    for (const slot of this.player.petalSlots) {
                        if (slot.config?.name !== "Pollen Basket") continue;
                        if (slot.petals.some(p => p && !p.health.isDead)) basketMult = Math.max(basketMult, 1.2 * Math.pow(17 / 1.2, slot.rarity / 11));
                    }
                    petal.damage = this.config.tiers[this.rarity].damage * (this.player.client?.petalDamageMult ?? 1) * basketMult;
                }

                if (this.config.healSpit) {
                    petal.range -= this.useTimeRate();

                    if (petal.range <= 0) {
                        petal.range = this.config.healSpit.cooldown;

                        this.state.spatialHash.retrieve({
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

                            entity.health.health = Math.min(entity.health.maxHealth, entity.health.health + this.config.healSpit.heal * Math.pow(PetalTier.HEALTH_SCALE, this.rarity));
                        });
                    }
                }

                if (this.config.tiers[this.rarity].pentagramAbility) {
                    petal.range -= this.useTimeRate();

                    if (petal.range <= 0) {
                        const ability = this.config.tiers[this.rarity].pentagramAbility;
                        petal.range = ability.cooldown;

                        const target = petal.findTarget(ability.range, true);
                        if (target) {
                            new Pentagram(this.state, this.player, target, 25 * Math.pow(this.rarity + 1, 1.15), 1000, this.rarity).define(ability.damage, ability.poison.damage, ability.poison.duration, ability.speedDebuff.multiplier, ability.speedDebuff.duration);
                        }
                    }
                }

                if (this.config.shootsOut > -1) {
                    petal.range -= 3 * this.useTimeRate();

                    if (petal.range <= 0 && (this.player.attack || this.player.defend)) {
                        const newPet = new Petal(this.player, -1, -1);
                        newPet.x = petal.x;
                        newPet.y = petal.y;
                        newPet.index = this.config.shootsOut;

                        const conf = petalConfigs[this.config.shootsOut];
                        const tier = conf.tiers[this.rarity];

                        newPet.rarity = this.rarity
                        newPet.size = conf.sizeRatio * Math.pow(1.3, this.rarity);
                        newPet.health.set(tier.health);
                        newPet.damage = tier.damage;
                        newPet.speed = 0;
                        newPet.spinSpeed = 0;
                        newPet.launched = true;
                        newPet.range = 100;
                        newPet.nullCollision = true;
                        newPet.ignoreWalls = conf.ignoreWalls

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
                    
                    this.state.spatialHash.retrieve({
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
                        petal.range -= this.useTimeRate();
                    
                        petal.moveAngle = Math.atan2(target.y - petal.y, target.x - petal.x);
                    
                        if (petal.range <= 0) {
                            if (quickDiff(petal, target) < target.size) {
                                target.health.health = Math.min(target.health.maxHealth, target.health.health + this.config.tiers[this.rarity].healing);
                                petal.destroy();
                            }
                            continue;
                        }
                    } else {
                        petal.range = 22.5 * 1;
                    }
                }

                if (this.config.tiers[this.rarity].shield > 0 && this.config.name !== "Larva Silk") {
                    let targets = [];
                    
                    this.state.spatialHash.retrieve({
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
                        petal.range -= this.useTimeRate();
                    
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
                    let gx = 0, gy = 0;
                    if (this.clumps) {
                        // Clump center
                        const ang = i / nSpots * Math.PI * 2 + this.player.petalRotation;
                        const xx = this.player.x + Math.cos(ang) * orbit;
                        const yy = this.player.y + Math.sin(ang) * orbit;

                        // Clump orbit
                        const ang2 = j / this.amount * Math.PI * 2 - this.player.petalRotation;
                        let k = petal.size * 2.5;

                        if (this.config.wingMovement === 2) {
                            k *= 1 + Math.sin(performance.now() / 125 + petal.id * 5) * 4;
                        }

                        gx = xx + Math.cos(ang2) * k;
                        gy = yy + Math.sin(ang2) * k;
                    } else {
                        const ang = (i + j) / nSpots * Math.PI * 2 + this.player.petalRotation;
                        const moon = this.config.name !== "Moon" ? this.player.moonPetal : null;
                        gx = (moon?.x ?? this.player.x) + Math.cos(ang) * orbit;
                        gy = (moon?.y ?? this.player.y) + Math.sin(ang) * orbit;
                    }

                    const attraction = this.player.petalAttraction ?? 10;
                    if (attraction > 0 && this.config.name !== "Honey" && this.config.name !== "Lightbulb" && !this.config.launchable && this.config.shootsOut === -1 && !this.config.splits && !this.config.wearable && !this.config.huddles && (this.config.tiers[this.rarity].damage > 0 || this.config.name === "Mjolnir")) {
                        let nearest = null;
                        let nearestDist = Infinity;
                        this.state.spatialHash.retrieve({
                            _AABB: {
                                x1: gx - attraction,
                                y1: gy - attraction,
                                x2: gx + attraction,
                                y2: gy + attraction
                            }
                        }).forEach(entity => {
                            if ((entity.type !== ENTITY_TYPES.MOB && entity.type !== ENTITY_TYPES.PLAYER) || entity.team === this.player.team || entity.health.isDead || entity.health.invulnerable || entity === this.player) {
                                return;
                            }
                            const hitCooldown = this.config.tiers[this.rarity].hitCooldown ? this.config.tiers[this.rarity].hitCooldown * (this.player?.client?.useTimeMult ?? 1) : undefined;
                            if (hitCooldown && petal.hitCooldowns) {
                                const lastHit = petal.hitCooldowns.get(entity.id);
                                if (lastHit !== undefined && Date.now() - lastHit < hitCooldown) {
                                    return;
                                }
                            }
                            const d = Math.hypot(entity.x - gx, entity.y - gy) - entity.size;
                            if (d <= attraction && d < nearestDist) {
                                nearestDist = d;
                                nearest = entity;
                            }
                        });
                        if (nearest) {
                            gx = nearest.x;
                            gy = nearest.y;
                        }
                    }

                    const dx = gx - petal.x;
                    const dy = gy - petal.y;
                    petal.moveStrength = Math.max(1, Math.cbrt(dx * dx + dy * dy) / petal.speed);
                    petal.moveAngle = Math.atan2(dy, dx);
                    if (this.config.name === "Wax") { petal.moveStrength = 0; petal.moveAngle = 0; petal.spinSpeed = 0; petal.pushability = 0; }
                    if (this.config.name === "Moon") petal.pushability = 0;
                    if (this.config.name === "Moon") petal.size = [2, 5, 8, 11, 14, 16, 19, 22, 22, 22, 22, 22][this.rarity] * 7.5;
                    if (this.config.name === "Wax") petal.size = [2, 4, 6, 8, 10, 12, 14, 16, 18, 18, 18, 18][this.rarity] * 7.5;
                    if (this.config.name === "Mecha Antennae") {
                        petal.x = this.player.x;
                        petal.y = this.player.y;
                        petal.facing = 0;
                        petal.moveStrength = 0;
                        petal.velocity.x = 0;
                        petal.velocity.y = 0;
                    }
                }

                if (this.config.launchable && !petal.launched) {
                    petal.facing = (i + j) / nSpots * Math.PI * 2 + this.player.petalRotation;

                    petal.range -= 3 * this.useTimeRate();

                    if ((this.player.defend && this.config.launchedSpeed == 0 || this.player.attack) && petal.range <= 0) {
                        petal.launched = true;
                        if (this.config.name === "Pollen") petal.placedOrder = this.state.pollenPlacedCounter = (this.state.pollenPlacedCounter ?? 0) + 1;
                        petal.speed *= this.config.launchedSpeed;
                        petal.range = this.config.launchedRange;
                        let [ang, targ] = petal.findTargetAngleWithinRadianArc(petal.facing, Math.PI * 2 / (7.5 - (.4 * this.rarity)));
                        if (this.config.name === "Mecha Missile" && this.player.petalSlots.some(slot => slot.config?.name === "Mecha Antennae")) {
                            let best = null;
                            let bestD = Infinity;
                            this.state.spatialHash.retrieve({ _AABB: { x1: petal.x - 2000, y1: petal.y - 2000, x2: petal.x + 2000, y2: petal.y + 2000 } }).forEach(entity => {
                                if ((entity.type !== ENTITY_TYPES.MOB && entity.type !== ENTITY_TYPES.PLAYER) || entity.health.isDead || entity.friendly || entity.team === this.player.team) return;
                                const d = quickDiff(petal, entity);
                                if (d < bestD) { bestD = d; best = entity; }
                            });
                            if (best) ang = Math.atan2(best.y - petal.y, best.x - petal.x);
                            targ = null;
                        }
                        petal.launchedAt = targ;
                        petal.moveAngle = ang;
                        petal.facing = petal.moveAngle;
                        petal.moveStrength = 1;

                        this.player.petalSlots[petal.slotIndex].petals[petal.petalIndex] = null;
                        petal.slotIndex = -1;
                        petal.petalIndex = -1;
                    }
                }

                if (this.config.splits) {
                    petal.range -= 2 * this.useTimeRate();

                    if (petal.range <= 0 && this.player.attack) {
                        for (let i = 0; i < this.config.splits.count; i++) {
                            const newPet = new Petal(this.player, -1, -1);
                            newPet.rarity = this.rarity
                            newPet.index = this.config.splits.index;
                            newPet.size = petal.size / this.config.splits.count * 3;
                            newPet.health.set(petal.health.health);
                            newPet.damage = petal.damage;
                            newPet.poison = petal.poison
                            newPet.speed = petal.speed * .8;
                            newPet.spinSpeed = petal.spinSpeed;
                            newPet.launched = true;
                            newPet.range = 100;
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

                if (this.config.name === "Clay" && petal && !petal.health.isDead) {
                    petal.clayAge = (petal.clayAge ?? 0) + 1;
                    const clayGrowth = Math.min(10, 1 + petal.clayAge / (22.5 * 2) * 9);
                    if (!petal.clayBaseSize) { petal.clayBaseSize = petal.size; petal.clayBaseDamage = petal.damage; }
                    petal.size = petal.clayBaseSize * clayGrowth;
                    petal.damage = petal.clayBaseDamage * clayGrowth;
                }

                if (this.config.name === "Laser" && petal && !petal.health.isDead) {
                    const laserRange = laserWallDistance(this.state, petal.x, petal.y, petal.facing, 50 * 12);
                    const laserAngle = petal.facing;
                    this.state.spatialHash.retrieve({ _AABB: { x1: petal.x - laserRange, y1: petal.y - laserRange, x2: petal.x + laserRange, y2: petal.y + laserRange } }).forEach(entity => {
                        if (entity.type !== ENTITY_TYPES.MOB || entity.health.isDead || entity.friendly || entity.team === this.player.team) return;
                        const dx = entity.x - petal.x;
                        const dy = entity.y - petal.y;
                        const along = dx * Math.cos(laserAngle) + dy * Math.sin(laserAngle);
                        const perp = Math.abs(-dx * Math.sin(laserAngle) + dy * Math.cos(laserAngle));
                        if (along > 0 && along < laserRange && perp < 20 + entity.size) {
                            if (entity.config?.evades && Math.random() < entity.config.evades) return;
                            const dealt = entity.health.damage(petal.damage / 22.5);
                            const credited = entity.parent && entity.config?.name === "Leech" ? entity.parent : entity;
                            credited.damagedBy[this.player.id] ??= [0, ENTITY_TYPES.PLAYER, this.player.name, this.player.client ? this.player.client.id : null];
                            credited.damagedBy[this.player.id][0] += dealt;
                            if (entity.neutral) entity.target = this.player;
                        }
                    });
                }


                if (this.config.name === "Stick") {
                    this.stickTimer = (this.stickTimer ?? 0) + 1;
                    this.boundMobs[j] = this.boundMobs[j].filter(mob => mob && !mob.health.isDead);
                    const sandstormCap = 4 + (this.player?.client?.skills?.duplicator ?? 0);

                    if (this.stickTimer >= 22.5 * 4 * (this.player?.client?.useTimeMult ?? 1) && this.boundMobs[j].length < sandstormCap) {
                        this.stickTimer = 0;
                        const mob = new Mob(this.state, petal);
                        mob.parent = this.player;
                        mob.team = this.player.team;
                        mob.friendly = true;
                        this.state.livingMobCount--;
                        mob.define(mobConfigs[this.config.tiers[this.rarity].spawnable.index], this.config.tiers[this.rarity].spawnable.rarity);
                        mob.health.set(this.config.tiers[this.rarity].summonHealth * 1.5, false);
                        mob.damage = this.config.tiers[this.rarity].summonDamage * 2.5;
                        mob.size /= 1.5;
                        mob.isSandstormSummon = true;
                        mob.summonLifetime = 22.5 * 45;
                        if (spawnPastWall(this.state, this.player.x, this.player.y, mob.x, mob.y, mob.size)) {
                            const clear = findClearSpawn(this.state, this.player.x, this.player.y, mob.size);
                            if (clear) {
                                mob.x = clear.x;
                                mob.y = clear.y;
                            }
                            mob._AABB = mob.state.spatialHash.getAABB(mob);
                            mob.collideTerrain();
                            mob.lastGoodPosition = { x: mob.x, y: mob.y };
                        }
                        this.boundMobs[j].push(mob);
                    }
                } else if (this.config.tiers[this.rarity].spawnable) {
                    petal.range -= this.useTimeRate();

                    if (petal.range <= 0) {
                        const mob = new Mob(this.state, petal);
                        mob.parent = this.player;
                        mob.team = this.player.team;
                        mob.friendly = true;
                        this.state.livingMobCount--;
                        mob.define(mobConfigs[this.config.tiers[this.rarity].spawnable.index], this.config.tiers[this.rarity].spawnable.rarity);
                        if (this.config.tiers[this.rarity].summonHealth) {
                            mob.health.set(this.config.tiers[this.rarity].summonHealth * (this.player?.client?.eggHPMult ?? 1), false);
                            mob.damage = this.config.tiers[this.rarity].summonDamage;
                        } else if (this.config.name === "Branch") {
                            mob.health.maxHealth *= 6;
                            mob.health.health *= 6;
                        } else {
                            mob.health.set(mob.health.maxHealth * (this.player?.client?.eggHPMult ?? 1), false);
                        }
                        mob.health.set(mob.health.maxHealth * 1.5, false);
                        mob.damage *= 2.5;
                        if (this.config.name === "Soldier Wasp Egg" && mob.projectile) { mob.projectile.damage *= 100; mob.projectile.health *= 100; }
                        mob.size /= 1.5;
                        if (spawnPastWall(this.state, this.player.x, this.player.y, mob.x, mob.y, mob.size)) {
                            const clear = findClearSpawn(this.state, this.player.x, this.player.y, mob.size);
                            if (clear) {
                                mob.x = clear.x;
                                mob.y = clear.y;
                            }
                            mob._AABB = mob.state.spatialHash.getAABB(mob);
                            mob.collideTerrain();
                            mob.lastGoodPosition = { x: mob.x, y: mob.y };
                        }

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

                this.cooldowns[j]++;
                if (this.cooldowns[j] >= this.config.cooldown * this.reloadMult()) {
                    this.petals[j] = new Petal(this.player, this.index, j);
                    this.petals[j].define(this.config, this.rarity);
                    this.cooldowns[j] = 0;
                }
            }
        }

        return this.clumps ? i + 1 : i + this.amount;
    }

    get gui() {
        return {
            index: this.config.id,
            rarity: this.rarity,
            alive: this.petals.some(p => p?.health.ratio > 0),
            cooldown: Math.min(...this.cooldowns) / (this.config.cooldown * this.reloadMult()),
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

    constructor(state, position = { x: 0, y: 0 }) {
        this.state = state;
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

        /** @type {Gun[]} */
        this.guns = [];

        this.state.entities.set(this.id, this);
    }

    bindToRoom() {
        if (!Number.isFinite(this.x) || !Number.isFinite(this.y)) {
            this.x = Number.isFinite(this.lastGoodPosition.x) ? this.lastGoodPosition.x : 0;
            this.y = Number.isFinite(this.lastGoodPosition.y) ? this.lastGoodPosition.y : 0;
            this.velocity.x = 0;
            this.velocity.y = 0;
        }

        if (this.state.isRadial) {
            const angle = Math.atan2(this.y, this.x);
            const dstSqr = this.x * this.x + this.y * this.y;
            const max = this.state.width / 2;

            if (dstSqr > max * max) {
                const newDst = Math.sqrt(max * max - 1);
                this.x = Math.cos(angle) * newDst;
                this.y = Math.sin(angle) * newDst;
            }

            return;
        }

        this.x = Math.max(-this.state.width / 2, Math.min(this.state.width / 2, this.x));
        this.y = Math.max(-this.state.height / 2, Math.min(this.state.height / 2, this.y));
    }

    findTarget(range, random = false) {
        const retrieved = this.state.spatialHash.retrieve({
            _AABB: { x1: this.x - range, y1: this.y - range, x2: this.x + range, y2: this.y + range }
        });

        const valid = retrieved.filter(entity => !(entity.parent.id === this.parent.id || entity.parent.team === this.parent.team || entity.type === ENTITY_TYPES.PETAL));
        if (valid.length === 0) return null;
        if (random) return valid[Math.floor(Math.random() * valid.length)];

        // Highest aggro, tie-break nearest.
        let best = null, bestD = 0;
        for (const e of valid) {
            const d = quickDiff(this, e);
            const a = e.parent.aggroLevel;
            if (best === null || a > best.parent.aggroLevel || (a === best.parent.aggroLevel && d < bestD))  best = e, bestD = d;
        }

        return best;
    }

    update() {
        if (this.health.isDead) {
            this.destroy();
            return;
        }

        if (this.poison.timer > 0) {
            this.health.damage(this.poison.damage);
            this.poison.timer--;
        }

        if (this.absorbStacks.size > 0) {
            let damage = 0;

            this.absorbStacks.forEach(stack => {
                damage += stack.tick();
            });

            this.health.damage(damage);
        }

        if (this.speedDebuff.timer > 0 && !(this.specialDash > 0) && !(this.type === ENTITY_TYPES.MOB && this.rarity >= 9)) {
            this.velocity.multiply(this.speedDebuff.multiplier);
            this.speedDebuff.timer--;
        }

        this.x += this.velocity.x;
        this.y += this.velocity.y;

        if (this.speedDebuff.timer > 0 && !(this.specialDash > 0) && !(this.type === ENTITY_TYPES.MOB && this.rarity >= 9)) {
            this.velocity.divide(this.speedDebuff.multiplier);
        }

        this.velocity.multiply(this.friction);

        this._AABB = this.state.spatialHash.getAABB(this);
        if (this.canBeViewed) {
            this.state.viewsSpatialHash.insert(this);
        }
        this.state.spatialHash.insert(this);
        this.collisionIDs.clear();
        this.hit = Math.max(0, this.hit - 1);

        if (this.dandelionCooldown > 0) {
            this.dandelionCooldown--
        }
    }

    collide() {
        const collisions = this.state.spatialHash.retrieve(this);

        collisions.forEach(/** @param {Entity} other */ other => {
            if (this.collisionIDs.has(other.id) || other.collisionIDs.has(this.id) || this.id === other.id || (this.parent.id === other.parent.id && this.type !== other.type)) {
                return;
            }

            this.collisionIDs.add(other.id);
            other.collisionIDs.add(this.id);

            if (this.parent.team === other.parent.team && (this.type === ENTITY_TYPES.PETAL || other.type === ENTITY_TYPES.PETAL || (this.type === ENTITY_TYPES.PLAYER && other.type === ENTITY_TYPES.MOB) || (other.type === ENTITY_TYPES.PLAYER && this.type === ENTITY_TYPES.MOB))) {
                return;
            }

            if (this.type === ENTITY_TYPES.MOB && other.type === ENTITY_TYPES.MOB && (this.config?.speed === 0 || other.config?.speed === 0) && this.index !== other.index) {
                return;
            }

            if (this.type === ENTITY_TYPES.MOB && other.type === ENTITY_TYPES.MOB && this.friendly && other.friendly && (this.isSandstormSummon || other.isSandstormSummon)) {
                return;
            }

            if (this.type === ENTITY_TYPES.MOB && other.type === ENTITY_TYPES.MOB && this.team === other.team && this.segmentID > -1 && other.segmentID > -1) {
                if (this.segmentID === other.segmentID) {
                    return;
                }
            }

            const dx = this.x - other.x;
            const dy = this.y - other.y;
            const distSqr = dx * dx + dy * dy;

            const combined = this.size + other.size;
            if (combined * combined < distSqr) {
                return;
            }

            const missile = isMissile(this) ? this : isMissile(other) ? other : null;
            if (missile) {
                const target = missile === this ? other : this;
                if (target.team !== missile.team && insideBlocker(target, missile.team)) {
                    missile.destroy();
                    return;
                }
            }

            if (distSqr === 0) {
                return;
            }

            if (this.parent.team !== other.parent.team && !this.spawnInvincibility && !other.spawnInvincibility) {
                if (!this.nullCollision && !other.nullCollision) {
                    let otherDamageDone = 0,
                        thisDamageDone = 0;

                    thisDamageDone += this.damage;
                    otherDamageDone += other.damage;

                    if (this.config?.name === "Bur" && other.type === ENTITY_TYPES.MOB) { other.armorDebuff = 5 * Math.pow(3, this.rarity); other.armorDebuffTimer = 22.5 * 3; }
                    if (other.config?.name === "Bur" && this.type === ENTITY_TYPES.MOB) { this.armorDebuff = 5 * Math.pow(3, other.rarity); this.armorDebuffTimer = 22.5 * 3; }
                    if (other.config?.evades && this.config?.name !== "Mjolnir" && Math.random() < other.config.evades) thisDamageDone = 0;
                    if (this.config?.evades && other.config?.name !== "Mjolnir" && Math.random() < this.config.evades) otherDamageDone = 0;
                    thisDamageDone = thisDamageDone - Math.max(0, other.armor - (other.armorDebuffTimer > 0 ? other.armorDebuff ?? 0 : 0))
                    otherDamageDone = otherDamageDone - Math.max(0, this.armor - (this.armorDebuffTimer > 0 ? this.armorDebuff ?? 0 : 0))
                    if (this.phases) otherDamageDone = 0;
                    if (other.phases) thisDamageDone = 0;

                    if (this.type === ENTITY_TYPES.PETAL && this.parent?.type === ENTITY_TYPES.PLAYER) {
                        let velocity = this.velocity.magnitude;
                        if (velocity > 4.5) {
                            let critChance = 1 - Math.exp(-(velocity - 4.5) * .008);
                            
                            critChance = Math.min(critChance, .2351);
                            if (Math.random() < critChance) {
                                thisDamageDone *= 1.45;
                            }
                        }
                    }
                    
                    if (other.type === ENTITY_TYPES.PETAL && other.parent?.type === ENTITY_TYPES.PLAYER) {
                        let velocity = other.velocity.magnitude;
                        if (velocity > 4.5) {
                            let critChance = 1 - Math.exp(-(velocity - 4.5) * .008);
                            
                            critChance = Math.min(critChance, .2351);
                            if (Math.random() < critChance) {
                                otherDamageDone *= 1.45;
                            }
                        }
                    }

                    if (this.extraDamage) if (other.health.ratio > this.extraDamage.minHp && other.health.ratio < this.extraDamage.maxHp) {
                        thisDamageDone += this.damage * this.extraDamage.multiplier;
                    }

                    if (other.extraDamage) if (this.health.ratio > other.extraDamage.minHp && this.health.ratio < other.extraDamage.maxHp) {
                        otherDamageDone += other.damage * other.extraDamage.multiplier;
                    }


                    const thisHitCooldown = this.config?.tiers?.[this.rarity]?.hitCooldown ? this.config.tiers[this.rarity].hitCooldown * (this.parent?.client?.useTimeMult ?? 1) : undefined;
                    if (thisHitCooldown && thisDamageDone > 0) {
                        if (!this.hitCooldowns) this.hitCooldowns = new Map();
                        const lastHit = this.hitCooldowns.get(other.id);
                        if (lastHit !== undefined && Date.now() - lastHit < thisHitCooldown) {
                            thisDamageDone = 0;
                        } else {
                            this.hitCooldowns.set(other.id, Date.now());
                            if (this.hitCooldowns.size > 128) {
                                for (const [id, time] of this.hitCooldowns) if (Date.now() - time >= thisHitCooldown) this.hitCooldowns.delete(id);
                            }
                        }
                    }

                    const otherHitCooldown = other.config?.tiers?.[other.rarity]?.hitCooldown ? other.config.tiers[other.rarity].hitCooldown * (other.parent?.client?.useTimeMult ?? 1) : undefined;
                    if (otherHitCooldown && otherDamageDone > 0) {
                        if (!other.hitCooldowns) other.hitCooldowns = new Map();
                        const lastHit = other.hitCooldowns.get(this.id);
                        if (lastHit !== undefined && Date.now() - lastHit < otherHitCooldown) {
                            otherDamageDone = 0;
                        } else {
                            other.hitCooldowns.set(this.id, Date.now());
                            if (other.hitCooldowns.size > 128) {
                                for (const [id, time] of other.hitCooldowns) if (Date.now() - time >= otherHitCooldown) other.hitCooldowns.delete(id);
                            }
                        }
                    }

                    const pendingShares = [];
                    const shareDamage = (mob, amount, attacker, dealtIndex) => {
                        if (!mob.config?.sharesDamage || amount <= 0) return amount;
                        const nearby = [];
                        mob.state.spatialHash.retrieve({ _AABB: { x1: mob.x - 600, y1: mob.y - 600, x2: mob.x + 600, y2: mob.y + 600 } }).forEach(entity => {
                            if (entity !== mob && entity.type === ENTITY_TYPES.MOB && entity.config?.sharesDamage && entity.team === mob.team && !entity.health.isDead && Math.hypot(entity.x - mob.x, entity.y - mob.y) <= 600) nearby.push(entity);
                        });
                        if (nearby.length === 0) return amount;
                        pendingShares.push({ nearby, attacker, dealtIndex });
                        return amount / (nearby.length + 1);
                    };
                    thisDamageDone = shareDamage(other, thisDamageDone, this.parent, 0);
                    otherDamageDone = shareDamage(this, otherDamageDone, other.parent, 1);

                    const petalHits = (this.type === ENTITY_TYPES.PETAL || other.type === ENTITY_TYPES.PETAL) ? 10 : 1;
                    let thisDealtTotal = 0,
                        otherDealtTotal = 0;

                    for (let hit = 0; hit < petalHits; hit++) {
                        const thisHit = this.type === ENTITY_TYPES.PETAL ? thisDamageDone * this.health.ratio : thisDamageDone / petalHits;
                        const otherHit = other.type === ENTITY_TYPES.PETAL ? otherDamageDone * other.health.ratio : otherDamageDone / petalHits;

                        thisDealtTotal += thisHit;
                        otherDealtTotal += otherHit;

                        if (this.absorbStacks.size > 0) {
                            let done = false;

                            this.absorbStacks.forEach(stack => {
                                if (!done && stack.addStack(otherHit)) {
                                    done = true;
                                }
                            });

                            if (!done) {
                                this.health.damage(otherHit);
                            }
                        } else {
                            this.health.damage(otherHit);
                        }

                        if (other.absorbStacks.size > 0) {
                            let done = false;

                            other.absorbStacks.forEach(stack => {
                                if (!done && stack.addStack(thisHit)) {
                                    done = true;
                                }
                            });

                            if (!done) {
                                other.health.damage(thisHit);
                            }
                        } else {
                            other.health.damage(thisHit);
                        }

                        if (this.health.isDead || other.health.isDead) {
                            break;
                        }
                    }

                    thisDamageDone = thisDealtTotal;
                    otherDamageDone = otherDealtTotal;
                    pendingShares.forEach(({ nearby, attacker, dealtIndex }) => {
                        const share = dealtIndex === 0 ? thisDealtTotal : otherDealtTotal;
                        if (share <= 0) return;
                        nearby.forEach(entity => {
                            if (entity.health.isDead) return;
                            const dealt = entity.health.damage(share);
                            const credited = entity.parent && entity.config?.name === "Leech" ? entity.parent : entity;
                            credited.damagedBy[attacker.id] ??= [0, attacker.type, attacker.type === ENTITY_TYPES.PLAYER ? attacker.name : attacker.index, attacker.type === ENTITY_TYPES.PLAYER && attacker.client ? attacker.client.id : null];
                            credited.damagedBy[attacker.id][0] += dealt;
                            if (entity.neutral) entity.target = attacker;
                        });
                    });

                    if (this.type === ENTITY_TYPES.MOB && this.healing > 0 && other.config?.name === "Dandelion") {
                        this.dandelionCooldown = 15 * 22.5;
                    }
                    if (other.type === ENTITY_TYPES.MOB && other.healing > 0 && this.config?.name === "Dandelion") {
                        other.dandelionCooldown = 15 * 22.5;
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
                        this.parent.health.health = Math.min(this.parent.health.maxHealth, this.parent.health.health + this.healBack * thisDamageDone);
                    }

                    if (other.healBack !== 0) {
                        other.parent.health.health = Math.min(other.parent.health.maxHealth, other.parent.health.health + other.healBack * otherDamageDone);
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

                    if (this.type === ENTITY_TYPES.PLAYER || this.type === ENTITY_TYPES.MOB) {
                        if (this.parent && this.config?.name === "Leech") {
                            let existing = this.parent.damagedBy[other.parent.id] || [0, other.parent.type, other.parent.type === ENTITY_TYPES.PLAYER ? other.parent.name : other.parent.index, other.parent.type === ENTITY_TYPES.PLAYER && other.parent.client ? other.parent.client.id : null];
                            existing[0] += otherDamageDone;

                            this.parent.damagedBy[other.parent.id] = existing;
                        } else {
                            let existing = this.damagedBy[other.parent.id] || [0, other.parent.type, other.parent.type === ENTITY_TYPES.PLAYER ? other.parent.name : other.parent.index, other.parent.type === ENTITY_TYPES.PLAYER && other.parent.client ? other.parent.client.id : null];
                            existing[0] += otherDamageDone;

                            this.damagedBy[other.parent.id] = existing;
                        }
                    }

                    if (other.type === ENTITY_TYPES.PLAYER || other.type === ENTITY_TYPES.MOB) {
                        if (other.parent && other.config?.name === "Leech") {
                            let existing = other.parent.damagedBy[this.parent.id] || [0, this.parent.type, this.parent.type === ENTITY_TYPES.PLAYER ? this.parent.name : this.parent.index, this.parent.type === ENTITY_TYPES.PLAYER && this.parent.client ? this.parent.client.id : null];
                            existing[0] += thisDamageDone;

                            other.parent.damagedBy[this.parent.id] = existing;
                        } else {
                            let existing = other.damagedBy[this.parent.id] || [0, this.parent.type, this.parent.type === ENTITY_TYPES.PLAYER ? this.parent.name : this.parent.index, this.parent.type === ENTITY_TYPES.PLAYER && this.parent.client ? this.parent.client.id : null];
                            existing[0] += thisDamageDone;

                            other.damagedBy[this.parent.id] = existing;
                        }
                    }

                    if (this.type === ENTITY_TYPES.PLAYER) {
                        this.petalSlots.forEach((slot => {
                            slot.petals.forEach((petal => {
                                if (petal?.lightning?.lightningOnParentHit) {
                                    new Lightning(this.state, this).define(petal.config?.name === "Mjolnir" ? petal.lightning.damage : petal.lightning.damage * 3, petal.lightning.range, petal.lightning.bounces, petal.rarity).bounce();
                                    petal.lightning.chargesLeft--;
                                    petal.health.health = petal.health.maxHealth / petal.lightning.charges * petal.lightning.chargesLeft
                                }
                            }))
                        }))
                    }

                    if (this.type === ENTITY_TYPES.PETAL && this.lightning !== null && this.lightning.chargesLeft > 0 && !this.lightning.lightningOnParentHit) {
                        new Lightning(this.state, this.parent).define(this.config?.name === "Mjolnir" ? this.lightning.damage : this.lightning.damage * 3, this.lightning.range, this.lightning.bounces).bounce();

                        if (this.lightning.charges > 1) {
                            this.lightning.chargesLeft--;
                            this.health.health = this.health.maxHealth / this.lightning.charges * this.lightning.chargesLeft;
                        }
                    }

                    if (other.type === ENTITY_TYPES.PLAYER) {
                        other.petalSlots.forEach((slot => {
                            slot.petals.forEach((petal => {
                                if (petal?.lightning?.lightningOnParentHit) {
                                    new Lightning(this.state, other).define(petal.config?.name === "Mjolnir" ? petal.lightning.damage : petal.lightning.damage * 3, petal.lightning.range, petal.lightning.bounces, petal.rarity).bounce();
                                    petal.lightning.chargesLeft--;
                                    petal.health.health = petal.health.maxHealth / petal.lightning.charges * petal.lightning.chargesLeft
                                }
                            }))
                        }))
                    }

                    if (other.type === ENTITY_TYPES.PETAL && other.lightning !== null && other.lightning.chargesLeft > 0 && !other.lightning.lightningOnParentHit) {
                        new Lightning(this.state, other.parent).define(other.config?.name === "Mjolnir" ? other.lightning.damage : other.lightning.damage * 3, other.lightning.range, other.lightning.bounces).bounce();

                        if (other.lightning.charges > 1) {
                            other.lightning.chargesLeft--;
                            other.health.health = other.health.maxHealth / other.lightning.charges * other.lightning.chargesLeft;
                        }
                    }
                }

                if (this.speedDebuff.toApply.timer > 0) {
                    other.speedDebuff.multiplier = this.speedDebuff.toApply.multiplier;
                    other.speedDebuff.timer = this.speedDebuff.toApply.timer;
                }

                if (other.speedDebuff.toApply.timer > 0) {
                    this.speedDebuff.multiplier = other.speedDebuff.toApply.multiplier;
                    this.speedDebuff.timer = other.speedDebuff.toApply.timer;
                }

                if (this.poison.toApply.timer > 0) {
                    other.poison.damage = this.poison.toApply.damage;
                    other.poison.timer = this.poison.toApply.timer;
                }

                if (other.poison.toApply.timer > 0) {
                    this.poison.damage = other.poison.toApply.damage;
                    this.poison.timer = other.poison.toApply.timer;
                }
            }

            if (!this.nullCollision && !other.nullCollision && !this.phases && !other.phases && !((this.isSandstormSummon && other.type === ENTITY_TYPES.MOB) || (other.isSandstormSummon && this.type === ENTITY_TYPES.MOB))) {
                const angle = Math.atan2(dy, dx);
                const combinedSize = this.size + other.size;
                const strength = combinedSize - Math.sqrt(distSqr);
                const mySizeRatio = this.size / combinedSize;
                const otherSizeRatio = other.size / combinedSize;
                const thisKnockback = (this.type === ENTITY_TYPES.PLAYER && other.type === ENTITY_TYPES.MOB) ? 2 : (this.type === ENTITY_TYPES.MOB && (other.type === ENTITY_TYPES.PLAYER || other.type === ENTITY_TYPES.PETAL)) ? 0.5 : 1;
                const otherKnockback = (other.type === ENTITY_TYPES.PLAYER && this.type === ENTITY_TYPES.MOB) ? 2 : (other.type === ENTITY_TYPES.MOB && (this.type === ENTITY_TYPES.PLAYER || this.type === ENTITY_TYPES.PETAL)) ? 0.5 : 1;
            
                this.velocity.x += Math.cos(angle) * strength * this.pushability * other.density * otherSizeRatio * thisKnockback;
                this.velocity.y += Math.sin(angle) * strength * this.pushability * other.density * otherSizeRatio * thisKnockback;
            
                other.velocity.x -= Math.cos(angle) * strength * other.pushability * this.density * mySizeRatio * otherKnockback;
                other.velocity.y -= Math.sin(angle) * strength * other.pushability * this.density * mySizeRatio * otherKnockback;
                const pushPetal = this.type === ENTITY_TYPES.PETAL && (this.config?.name === "Heavy" || this.config?.name === "Jelly") && other.type === ENTITY_TYPES.MOB ? this : other.type === ENTITY_TYPES.PETAL && (other.config?.name === "Heavy" || other.config?.name === "Jelly") && this.type === ENTITY_TYPES.MOB ? other : null;
                if (pushPetal?.parent) {
                    const mob = pushPetal === this ? other : this;
                    const awayAngle = Math.atan2(mob.y - pushPetal.parent.y, mob.x - pushPetal.parent.x);
                    const awayStrength = strength * mob.pushability * pushPetal.density;
                    mob.velocity.x += Math.cos(awayAngle) * awayStrength;
                    mob.velocity.y += Math.sin(awayAngle) * awayStrength;
                }
            }
        });
    }

    collideTerrain() {
        if (!this._AABB) this._AABB = this.state.spatialHash.getAABB(this);
        const terrainPad = this.state.terrainPad ??= this.state.width / (this.state.terrainGridWidth || 128) / 2;
        const retrieved = this.state.terrainSpatialHash.retrieve({ _AABB: { x1: this._AABB.x1 - terrainPad, y1: this._AABB.y1 - terrainPad, x2: this._AABB.x2 + terrainPad, y2: this._AABB.y2 + terrainPad } });
        const terrainSize = this.type === ENTITY_TYPES.MOB ? this.size * 0.5 : this.size;

        /** @type {Terrain[]} */
        const collisionResponses = [];

        retrieved.forEach(/** @param {Terrain} terrain */ terrain => {
            if (terrain.polygon.circleIntersects(this.x, this.y, terrainSize)) {
                const resolution = terrain.polygon.resolve(this.x, this.y, terrainSize);
                this.x = resolution.x;
                this.y = resolution.y;

                if (this.config?.bumblebeeMovement) {
                    this.movementAngle = Math.random() * Math.PI * 2;
                }

                collisionResponses.push(terrain);
            }
        });

        if (collisionResponses.length > 0) {
            this.velocity.multiply(.5);
        } else {
            this.lastGoodPosition = {
                x: this.x,
                y: this.y
            };
        }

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

            if (distance < terrainSize) {
                return;
            }

            const angle = Math.atan2(this.y - avg.y, this.x - avg.x);
            this.x = avg.x + Math.cos(angle) * (avg.size + terrainSize + 3);
            this.y = avg.y + Math.sin(angle) * (avg.size + terrainSize + 3);
        }

        let good = this.x > -this.state.width / 2 && this.x < this.state.width / 2 && this.y > -this.state.height / 2 && this.y < this.state.height / 2;

        if (good) {
            this._AABB = this.state.spatialHash.getAABB(this);
            this.state.terrainSpatialHash.retrieve({ _AABB: { x1: this._AABB.x1 - terrainPad, y1: this._AABB.y1 - terrainPad, x2: this._AABB.x2 + terrainPad, y2: this._AABB.y2 + terrainPad } }).forEach(/** @param {Terrain} terrain */ terrain => {
                if (good && terrain.polygon.circleIntersects(this.x, this.y, terrainSize)) {
                    good = false;
                }
            });
        }

        if (!good) {
            this.x = this.lastGoodPosition.x;
            this.y = this.lastGoodPosition.y;
        }
    }

    /** @returns {{id:number,type:number,damage:number,name:string,clientID:?number}[]} */
    getTopDamagers(n = 3, filterType = -1) {
        const topHurters = [];

        for (const id in this.damagedBy) {
            const [damage, type, name, clientID] = this.damagedBy[id];

            if (filterType !== -1 && type !== filterType) {
                continue;
            }

            if (type === ENTITY_TYPES.PLAYER) {
                const existing = topHurters.find(hurter => hurter.clientID === clientID);
                if (existing) {
                    existing.damage += damage;
                } else {
                    topHurters.push({
                        id: +id,
                        type: type,
                        damage: damage,
                        name: name,
                        clientID: clientID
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
        this.state.entities.delete(this.id);
        if (this.state.isWaves) {
            this.state.aliveMobs = this.state.aliveMobs.filter(m => m.id !== this.id);
        }
    }
}

export class Petal extends Entity {
    constructor(player, slotIndex, petalIndex) {
        super(player.state, player);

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
        const client = this.parent?.client;

        this.health.set(tier.health * (client?.petalHPMult ?? 1));
        this.damage = tier.damage * (client?.petalDamageMult ?? 1);
        this.config = config;
        this.size *= config.sizeRatio;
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

        if (config.canPlaceDown) {
            this.placeDown = true;
        }

        if (tier.density) {
            this.density = tier.density;
        }

        if (config.phases) {
            this.health.invulnerable = true;
            this.phases = true;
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

        this.state.entities.forEach(entity => {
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

        if (this.placeDown && this.parent.attack) {
            return super.update();
        }

        if (this.config?.name === "Wax" || this.config?.name === "Moon") { this.pushability = 0; this.velocity.x = 0; this.velocity.y = 0; }
        this.velocity.x += Math.cos(this.moveAngle) * this.speed * this.moveStrength;
        this.velocity.y += Math.sin(this.moveAngle) * this.speed * this.moveStrength;
        this.facing += this.spinSpeed;

        if (this.faceInRelation !== false) {
            this.facing = Math.atan2(this.y - this.parent.y, this.x - this.parent.x) + this.faceInRelation;
        }

        if (this.launched) {
            this.range--;

            if (this.range <= 0) {
                this.destroy();
                return;
            }
        }

        super.update();
    }

    collide() {
        if (this.launched && this.ignoreWalls === false) {
            const terrains = this.state.terrainSpatialHash.retrieve(this);

            terrains.forEach(terrain => {
                if (terrain.polygon.circleIntersects(this.x, this.y, this.size)) {
                    this.destroy();
                }
            });
        }

        super.collide();
    }

    destroy() {
        if (this.slotIndex > -1) {
            this.parent.petalSlots[this.slotIndex].petals[this.petalIndex] = null;
        }

        super.destroy();
    }
}

export class Player extends Entity {
    constructor(state, position = { x: 0, y: 0 }) {
        super(state, position);

        this.name = "guest";
        this.nameColor = "#FFFFFF";
        this.type = ENTITY_TYPES.PLAYER;
        this.team = this.id;

        this.health.set(40);

        this.moveAngle = 0;
        this.moveStrength = 0;
        this.attack = false;
        this.defend = false;

        this.petalRotation = 0;
        this.size = 17;
        this.extraPickupRange = 0;
        this.armor = 0;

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
        }
    }

    clearSlot(slotIndex) {
        if (this.petalSlots[slotIndex]) {
            this.petalSlots[slotIndex].destroy();
            this.petalSlots[slotIndex].define(EMPTY_PETAL_CONFIG, 0);
        }
    }

    update() {
        if (this.health.isDead) {
            for (const slot of this.petalSlots) {
                if (slot.config.tiers[slot.rarity].deathDefying?.duration > 0 && slot.petals.some(petal => petal && !petal.health.isDead)) {
                    this.health.health = Math.min(slot.config.tiers[slot.rarity].deathDefying.health * this.health.maxHealth, this.health.maxHealth);
                    slot.petals.forEach(petal => petal?.destroy());

                    if (!this.health.invulnerable) {
                        this.health.invulnerable = true;
                        setTimeout(() => this.health.invulnerable = false, slot.config.tiers[slot.rarity].deathDefying.duration * 1000);
                    }
                    break;
                }
            }
        }

        if (this.health.shield > 0) {
            this.health.deteriorateShield();
        }

        this.velocity.x += Math.cos(this.moveAngle) * this.moveStrength;
        this.velocity.y += Math.sin(this.moveAngle) * this.moveStrength;

        this.bindToRoom();
        this.facing = this.moveAngle;

        super.update();

        if (this.client) this.health.damageTakenMult = this.client.devCheats.damageTaken;

        if (this.health.lastDamaged + 1.5E4 < Date.now()) {
            this.health.health = Math.min(this.health.maxHealth, this.health.health + this.health.maxHealth * .0025 * (this.client?.regenMult ?? 1));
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

        const moon = this.moonPetal = this.petalSlots.flatMap(slot => slot.petals).find(p => p?.config?.name === "Moon" && !p.health.isDead) ?? null;
        this.petalRotation += .125 * spin;
        this.extraPickupRange = 0;

        const ratio = (1 + this.attack * .5 - this.defend * .4) * (1 + range * this.attack);
        this.petalAttraction = 10 + this.petalSlots.reduce((acc, slot) => acc + (slot.config.extraAttraction ?? 0) * (slot.rarity + 1), 0);
        this.petalSlots.forEach(slot => {
            i = slot.update(nSpots, i, ratio);

            if (slot.config.tiers[slot.rarity].extraRadians) {
                this.petalRotation += slot.config.tiers[slot.rarity].extraRadians * spin;
            }

            this.extraPickupRange = Math.max(this.extraPickupRange, slot.config.tiers[slot.rarity].extraPickupRange);
        });
        this.extraPickupRange += (this.client?.skills?.magnetism ?? 0) * 750;
    }

    destroy() {
        if (this.client && this.state.isHoleRoom && this.client.holeEntry) {
            this.client.exitHoleRoom?.();
        }
        this.petalSlots.forEach(slot => slot.destroy());
        super.destroy();

        if (this.client !== null) {
            const topDamagers = this.getTopDamagers(10);
            const playerKillers = [];
            const mobKillers = {};

            const xpToGift = this.petalSlots.reduce((acc, slot) => slot.config === EMPTY_PETAL_CONFIG ? acc : acc + Math.pow(slot.rarity + 1, 3), 0);

            topDamagers.forEach(damager => {
                if (damager.type === ENTITY_TYPES.PLAYER) {
                    playerKillers.push(damager.name);

                    if (damager.clientID !== null) {
                        const client = this.state.clients.get(damager.clientID);

                        if (client) {
                            client.addXP(xpToGift);
                        }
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
            this.state.alivePlayers = this.state.alivePlayers.filter(m => m.id !== this.client.id);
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

        let slots = 5 + Math.min(5, Math.floor(this.level / 10));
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
        return 5 + 1 * Math.pow(this.level, 1.5);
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

    constructor(state, position = { x: 0, y: 0 }, rarity = 0, level = 5) {
        super(state, position);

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
            let petalID = randomPossiblePetal(rarity);
            while (petalID === petalIDOf("Yggdrasil") && this.client.slots.some(slot => slot?.id === petalID)) petalID = randomPossiblePetal(rarity);
            this.client.slots[i] = { id: petalID, rarity: pRarity };
            this.petalSlots[i].define(petalConfigs[petalID], pRarity);
        }

        this.state.livingMobCount++;
        if (this.state.isWaves) {
            this.state.aliveMobs.push(this);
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
        if (this.state.isWaves) {
            this.state.aliveMobs = this.state.aliveMobs.filter(m => m.id !== this.id);
        }
        this.state.livingMobCount--;

        const topDamagers = this.getTopDamagers(10).filter(damager => damager.type === ENTITY_TYPES.PLAYER);
        topDamagers.forEach(damager => {
            const client = this.state.clients.get(damager.clientID);

            if (client) {
                for (let i = 0; i < this.petalSlots.length; i++) {
                    if (Math.random() < .85) {
                        continue;
                    }

                    new Drop(this.state, {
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

    constructor(state, position = { x: 0, y: 0 }) {
        super(state, position);
        this.type = ENTITY_TYPES.MOB;

        this.index = 0;
        this.rarity = 0;
        this.facing = Math.random() * Math.PI * 2;
        this.movementAngle = Math.random() * Math.PI * 2;
        this.moveStrength = 0;
        this.tick = 0;
        this.team = -69;
        this.aggressive = false;
        this.neutral = false;

        /** @type {Mob|null} */
        this.head = null;

        /** @type {Entity|null} */
        this.target = null;
        this.targetTick = 0;
        this.extraTicker = 0;

        this.projectile = null;

        this.givesXP = true;

        this.state.livingMobCount++;

        this.config = mobConfigs[0];
        this.lastSeen = performance.now() + 10000;
        this.spawnTime = performance.now();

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
            this.state.livingMobCount--;
        }

        if (!old && value) {
            this.state.livingMobCount++;
        }
    }

    /** @param {MobConfig} config */
    define(config, rarity = 0) {
        if (!config) config = mobConfigs[0];
        this.config = config;
        rarity = Math.min(config.tiers.length - 1, rarity);
        const tier = config.tiers[rarity];

        const isEgg = config.name.endsWith("Egg");
        this.health.set(tier.health * (isEgg ? devEggCheats.hp : 1));
        this.damage = tier.damage * (isEgg ? devEggCheats.damage : 1);
        this.size = tier.size * (.98 + Math.random() * .04) * (config.sizeRand.min + Math.random() * config.sizeRand.max);
        this.baseSize = this.size;
        this.speed = config.speed * (rarity >= 9 ? 1.2 : 1);
        this.index = config.id;
        this.rarity = rarity;
        this.aggressive = config.aggressive;
        this.neutral = config.neutral;
        this.spins = config.spins;
        this.healing = config.healing;
        this.fleeAtLowHealth = config.fleeAtLowHealth;
        this.armor = 0;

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

        if (config.name === "Demon") {
            this.extraTicker = 100;
        }

        if (config.damageReflection) {
            this.damageReflection.reflection = config.damageReflection.reflection;
            this.damageReflection.cap = config.damageReflection.cap;
        }

        if (tier.armor) {
            this.armor = tier.armor;
        }

        if (tier.antHoleSpawns) {
            const spawns = structuredClone(tier.antHoleSpawns);

            const sp = s => {
                const d = this.size + s + 1;
                let pos = null;

                for (let i = 0; i < 12; i++) {
                    const a = Math.random() * Math.PI * 2;
                    pos = {
                        x: this.x + Math.cos(a) * d,
                        y: this.y + Math.sin(a) * d
                    };

                    if (this.state.clearOfPlayers(pos.x, pos.y, s)) {
                        break;
                    }
                }

                return pos;
            }

            for (let i = 0; i < spawns.length; i++) {
                spawns[i].maxCount = spawns[i].count;
            }

            for (const spawn of spawns) {
                if (spawn.count > 4) {
                    for (let i = 0, n = Math.random() * 4 | 0; i < n; i++) {
                        setTimeout(() => {
                            const rarity = Math.max(0, this.rarity - (Math.random() * 2 | 0));
                            const mob = new Mob(this.state, sp(mobConfigs[spawn.index].tiers[rarity].size));
                            mob.define(mobConfigs[spawn.index], rarity);
                            mob.team = this.team;
                            mob.friendly = this.friendly;
                            spawn.count--;
                            spawn.maxCount--;

                            if (this.state.isWaves) {
                                this.state.maxMobs++;
                                this.state.aliveMobs.push(mob);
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
                        while (spawn.count > 0 && this.state.livingMobCount < (this.state.maxMobs ?? 180) * 2 && (spawn.minHealthRatio < 1 || this.health.ratio <= (spawn.count + 1) / spawn.maxCount)) {
                            const rarity = spawn.maxCount === 1 ? this.rarity : Math.max(0, this.rarity - (Math.random() * 2 | 0));
                            const mob = new Mob(this.state, sp(mobConfigs[spawn.index].tiers[rarity].size));
                            mob.define(mobConfigs[spawn.index], rarity);
                            mob.aggressive = true;
                            mob.team = this.team;
                            mob.friendly = this.friendly;
                            spawn.count--;

                            if (this.state.isWaves) {
                                this.state.maxMobs++;
                                this.state.aliveMobs.push(mob);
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
                interval: config.poopable.interval,
                children: new Set(),
                spawned: 0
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
                const segment = new Mob(this.state, this);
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
                if (this.state.isWaves && !segment.friendly) {
                    this.state.aliveMobs.push(segment)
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
                    const segment = new Mob(this.state, this);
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

                    if (this.state.isWaves && !segment.friendly) {
                        this.state.aliveMobs.push(segment)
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
                const segment = new Mob(this.state, this);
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
            this.state.entities.set(this.id, this);
        }

        if (this.config.name === "Spirit") {
            this.deathEvent = () => {
                const choices = mobConfigs.filter(config => {
                    if (!config.isSystem) return true
                });
                const mob = new Mob(this.state, this);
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

        this.pushability = rarity >= 9 ? 0 : config.pushability

        if (positionInWall(this.state, this.x, this.y, this.size)) {
            const anchor = this.parent && this.parent !== this && typeof this.parent.x === "number" ? this.parent : this;
            const clear = findClearSpawn(this.state, anchor.x, anchor.y, this.size);
            if (clear) {
                this.x = clear.x;
                this.y = clear.y;
            }
            this._AABB = this.state.spatialHash.getAABB(this);
            this.collideTerrain();
            this.lastGoodPosition = { x: this.x, y: this.y };
        }

        if (this.config.name === "Silverfish" && !this.friendly && !this.carriedGarbage) {
            const garbage = new Mob(this.state, this);
            garbage.define(mobConfigs.find(config => config.name === "Garbage"), this.rarity);
            garbage.carriedBy = this;
            garbage.team = this.team;
            this.carriedGarbage = garbage;
            if (this.rarity >= 9) this.state.onRareSpawn?.(garbage.config, this.rarity);
        }
    }

    update() {
        if (this.parent.type === ENTITY_TYPES.PLAYER && this.parent.health.isDead) {
            this.destroy();
            return;
        }

        if (this.config.name === "Garbage" && this.poopable !== null && !(this.target?.health.ratio > 0)) {
            this.poopable.ticker = (this.poopable.ticker ?? 0) + 1;
            if (this.poopable.ticker >= this.poopable.interval) {
                this.poopable.ticker = 0;
                for (const child of this.poopable.children) if (child.health.isDead) this.poopable.children.delete(child);
                const cap = this.rarity >= 7 ? 30 : 3;
                const count = this.rarity >= 7 ? this.poopable.children.size : this.poopable.spawned;
                if (count < cap) {
                    const fly = new Mob(this.state, this);
                    fly.define(mobConfigs[this.poopable.index], this.rarity >= 7 ? this.rarity - 1 : this.rarity);
                    fly.team = this.team;
                    fly.friendly = this.friendly;
                    fly.poopParent = this;
                    this.poopable.children.add(fly);
                    this.poopable.spawned++;
                }
            }
        }
        if (this.config.name === "Silverfish" && !this.friendly) {
            if (this.carriedGarbage && this.carriedGarbage.health.isDead) this.carriedGarbage = null;
            if (this.carriedGarbage) {
                const garbage = this.carriedGarbage;
                garbage.spawnTime = performance.now();
                const carryDist = this.size + garbage.size + 10;
                garbage.x = this.x + Math.cos(this.facing) * carryDist;
                garbage.y = this.y + Math.sin(this.facing) * carryDist;
                garbage.velocity.x = 0;
                garbage.velocity.y = 0;
                const beforeX = garbage.x;
                const beforeY = garbage.y;
                garbage._AABB = garbage.state.spatialHash.getAABB(garbage);
                garbage.collideTerrain();
                this.x += garbage.x - beforeX;
                this.y += garbage.y - beforeY;
                garbage.x = this.x + Math.cos(this.facing) * carryDist;
                garbage.y = this.y + Math.sin(this.facing) * carryDist;
            } else if ((this.silverfishSearchTick = (this.silverfishSearchTick ?? 0) + 1) % 25 === 0) {
                let best = null;
                let bestD = Infinity;
                this.state.spatialHash.retrieve({
                    _AABB: { x1: this.x - 1500, y1: this.y - 1500, x2: this.x + 1500, y2: this.y + 1500 }
                }).forEach(entity => {
                    if (entity.type !== ENTITY_TYPES.MOB || entity.config?.name !== "Garbage" || entity.rarity !== this.rarity || entity.health.isDead || (entity.carriedBy && !entity.carriedBy.health.isDead)) return;
                    const d = quickDiff(this, entity);
                    if (d < bestD) { bestD = d; best = entity; }
                });
                if (best) {
                    if (bestD < Math.pow(this.size + best.size, 2)) {
                        best.carriedBy = this;
                        this.carriedGarbage = best;
                        this.target = null;
                    } else {
                        this.target = best;
                        this.targetTick = 100;
                    }
                }
            }
        }

        if (this.stunTimer > 0) { this.stunTimer--; this.velocity.x = 0; this.velocity.y = 0; }

        if (this.config.name === "Bush" && !this.burstChild && this.rarity >= 9 && !this.friendly && !this.health.isDead) {
            this.bushLastHealth ??= this.health.maxHealth;
            const count = Math.floor((this.bushLastHealth - this.health.health) / (this.health.maxHealth * 0.001));
            if (count > 0) {
                this.bushLastHealth -= count * this.health.maxHealth * 0.001;
                const jungle = ["Evil Centipede", "Evil Ladybug", "Wasp", "Mantis", "Bush", "Firefly", "Leafbug", "Golden Leafbug"];
                for (let i = 0; i < count && this.state.livingMobCount < (this.state.maxMobs ?? 180) * 2; i++) {
                    const cfg = mobConfigs.find(m => m.name === jungle[Math.floor(Math.random() * jungle.length)]);
                    if (!cfg) break;
                    const child = new Mob(this.state, this);
                    child.define(cfg, Math.max(0, this.rarity - 2));
                    child.burstChild = true;
                    child.x = this.x + (Math.random() - .5) * this.size * 3;
                    child.y = this.y + (Math.random() - .5) * this.size * 3;
                    child.team = this.team;
                }
            }
        }

        if (this.rarity >= 9 && !this.friendly && !this.health.isDead && this.config.name !== "Demon" && this.config.name !== "Tank") {
            const applyStun = (e, ticks) => { if ((e.type === ENTITY_TYPES.PLAYER || e.type === ENTITY_TYPES.MOB) && !(e.stunImmuneTimer > 0)) e.stunTimer = Math.max(e.stunTimer ?? 0, ticks); };
            const applyPoison = (e, damage, ticks) => { if (e.type !== ENTITY_TYPES.PLAYER && e.type !== ENTITY_TYPES.MOB) return; if (e.poison.timer <= 0 || damage > e.poison.damage) { e.poison.damage = damage; e.poison.timer = ticks; } else if (damage === e.poison.damage) e.poison.timer = Math.max(e.poison.timer, ticks); };
            const applySlow = (e, multiplier, ticks) => { if (e.type !== ENTITY_TYPES.PLAYER && e.type !== ENTITY_TYPES.MOB) return; if (e.speedDebuff.timer <= 0 || multiplier < e.speedDebuff.multiplier) { e.speedDebuff.multiplier = multiplier; e.speedDebuff.timer = ticks; } else if (multiplier === e.speedDebuff.multiplier) e.speedDebuff.timer = Math.max(e.speedDebuff.timer, ticks); };
            if (this.bigWeb && !this.bigWeb.health.isDead) { const bw = this.bigWeb; this.state.spatialHash.retrieve({ _AABB: { x1: bw.x - bw.size, y1: bw.y - bw.size, x2: bw.x + bw.size, y2: bw.y + bw.size } }).forEach(e => { if (!e.health.isDead && e.team !== this.team && !insideBlocker(e, this.team) && Math.hypot(e.x - bw.x, e.y - bw.y) < bw.size) { e.speedDebuff.multiplier = 0.15; e.speedDebuff.timer = 5; } }); }
            if (this.specialWeb > 0) {
                this.specialWeb--;
                const t = (90 - this.specialWeb) / 90;
                const a = t * Math.PI * 4;
                const c = this.webCenter ?? { x: this.x, y: this.y };
                this.x = c.x + Math.cos(a) * this.size * 4;
                this.y = c.y + Math.sin(a) * this.size * 4;
                if (this.specialWeb === 0) {
                    const idx = petalConfigs.findIndex(cfg => cfg.name === "Web.projectile");
                    if (idx >= 0) {
                        const web = new Petal(this, -1, -1);
                        web.define(petalConfigs[idx], this.rarity);
                        web.index = idx;
                        web.x = c.x;
                        web.y = c.y;
                        web.size = (this.baseSize ?? this.size) * 10;
                        web.health.set(this.health.maxHealth * 0.1);
                        web.damage = 0;
                        web.speed = 0;
                        web.launched = true;
                        web.range = 225;
                        web.spinSpeed = 0;
                        web.team = this.team;
                        web.phases = true;
                        web.nullCollision = true;
                        this.bigWeb = web;
                    }
                }
            }
            if (this.specialOrbit > 0 && this.target) {
                this.specialOrbit--;
                const a = Math.atan2(this.y - this.target.y, this.x - this.target.x) + Math.PI / 2 * (this.orbitDir ?? 1);
                this.velocity.x = Math.cos(a) * this.speed * 4.5;
                this.velocity.y = Math.sin(a) * this.speed * 4.5;
            }
            if (this.specialEight > 0) {
                this.specialEight--;
                const et = (110 - this.specialEight) / 110 * Math.PI * 4;
                const ec = this.eightCenter ?? { x: this.x, y: this.y };
                const er = this.size * 6;
                this.x = ec.x + Math.sin(et) * er;
                this.y = ec.y + Math.sin(et) * Math.cos(et) * er;
            }
            if (this.specialZigzag > 0) {
                this.specialZigzag--;
                const a = Math.atan2(this.velocity.y, this.velocity.x) + Math.sin(performance.now() / 80) * 1.2;
                this.velocity.x = Math.cos(a) * this.speed * 4;
                this.velocity.y = Math.sin(a) * this.speed * 4;
            }
            const near = (range, fn) => this.state.spatialHash.retrieve({ _AABB: { x1: this.x - range, y1: this.y - range, x2: this.x + range, y2: this.y + range } }).forEach(e => { if (!e.health.isDead && e.team !== this.team && !insideBlocker(e, this.team)) fn(e); });
            if (this.specialMissiles?.length) {
                this.specialMissiles = this.specialMissiles.filter(m => {
                    const petal = m.petal;
                    if (!petal || petal.health.isDead || petal.range <= 0) return false;
                    m.t++;
                    const tgt = m.target && !m.target.health.isDead ? m.target : this.target;
                    if (m.mode === "orbit" && m.t < m.orbitTime) {
                        const a = m.angle + m.t * 0.18;
                        petal.x = this.x + Math.cos(a) * this.size * 3.5;
                        petal.y = this.y + Math.sin(a) * this.size * 3.5;
                        petal.velocity.x = 0;
                        petal.velocity.y = 0;
                        petal.speed = 0;
                        petal.range = 340;
                        petal.facing = a + Math.PI / 2;
                        return true;
                    }
                    if (m.mode === "orbit" && m.t === m.orbitTime) {
                        petal.speed = m.speed * 1.5;
                        petal.range = 340;
                        if (tgt) petal.moveAngle = Math.atan2(tgt.y - petal.y, tgt.x - petal.x);
                        const slowMult = petal.speedDebuff.timer > 0 ? petal.speedDebuff.multiplier : 1;
                        petal.velocity.x = Math.cos(petal.moveAngle) * m.speed * slowMult;
                        petal.velocity.y = Math.sin(petal.moveAngle) * m.speed * slowMult;
                    }
                    if (m.t > m.delay && tgt && !tgt.health.isDead) {
                        const desired = Math.atan2(tgt.y - petal.y, tgt.x - petal.x);
                        const diff = angleDiff(desired, petal.moveAngle);
                        petal.moveAngle += Math.max(-m.turn, Math.min(m.turn, diff));
                        petal.facing = petal.moveAngle;
                        const slowMult = petal.speedDebuff.timer > 0 ? petal.speedDebuff.multiplier : 1;
                        petal.velocity.x = Math.cos(petal.moveAngle) * m.speed * slowMult;
                        petal.velocity.y = Math.sin(petal.moveAngle) * m.speed * slowMult;
                    }
                    return true;
                });
            }
            const fireOne = (petalName, angle, speed, damageMult, mode = null, opts = {}) => { const idx = petalConfigs.findIndex(c => c.name === petalName); if (idx < 0) return null; const petal = new Petal(this, -1, -1); petal.define(petalConfigs[idx], this.rarity); petal.index = idx; petal.size = this.size * 0.3; petal.health.set(0.0015 * MobTier.HEALTH_SCALE[this.rarity]); petal.isSpecialMissile = true; petal.damage = this.damage * damageMult * 3; petal.speed = speed * 1.5; petal.launched = true; petal.range = mode ? 340 : 200; petal.spinSpeed = 0; petal.x = opts.x ?? this.x; petal.y = opts.y ?? this.y; petal.facing = petal.moveAngle = angle; petal.velocity.x = Math.cos(angle) * speed; petal.velocity.y = Math.sin(angle) * speed; petal.team = this.team; if (mode) (this.specialMissiles ??= []).push({ petal, mode, t: 0, speed, angle, target: this.target, delay: opts.delay ?? 12, turn: opts.turn ?? 0.05, orbitTime: opts.orbitTime ?? 45 }); return petal; };
            const fireWave = (petalName, count, speed, damageMult, offset = 0) => { for (let i = 0; i < count; i++) fireOne(petalName, offset + (i / count) * Math.PI * 2, speed, damageMult); };
            const homingWave = (petalName, count, speed, damageMult, offset = 0) => { for (let i = 0; i < count; i++) fireOne(petalName, offset + (i / count) * Math.PI * 2, speed, damageMult, "homing", { delay: 14, turn: 0.045 }); };
            const fanSpread = (petalName, count, speed, damageMult, spread = 1.4) => { const base = this.target ? Math.atan2(this.target.y - this.y, this.target.x - this.x) : Math.random() * Math.PI * 2; for (let i = 0; i < count; i++) queue(i * 2, () => fireOne(petalName, base + (count > 1 ? (i / (count - 1) - 0.5) * spread : 0), speed, damageMult, "fan", { delay: 10, turn: 0.06 })); };
            const convergingRing = (petalName, count, speed, damageMult, radius = 750) => { const cx = this.target ? this.target.x : this.x; const cy = this.target ? this.target.y : this.y; for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2; fireOne(petalName, a + Math.PI, speed, damageMult, "converge", { x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius, delay: 30, turn: 0.05 }); } };
            const orbitingMissiles = (petalName, count, speed, damageMult) => { for (let i = 0; i < count; i++) fireOne(petalName, (i / count) * Math.PI * 2, speed, damageMult, "orbit", { delay: 0, turn: 0.08, orbitTime: 35 + i * 4 }); };
            const missileBarrage = (petalName, count, speed, damageMult) => { fanSpread(petalName, count, speed, damageMult); queue(32, () => homingWave(petalName, count, speed, damageMult)); queue(68, () => convergingRing(petalName, Math.ceil(count * 0.8), speed, damageMult)); queue(105, () => orbitingMissiles(petalName, Math.ceil(count * 0.6), speed, damageMult)); };
            const queue = (delay, fn) => { (this.specialQueue ??= []).push({ delay, fn }); };
            const spiralWave = (petalName, count, speed, damageMult) => { const start = Math.random() * Math.PI * 2; const homing = petalName.includes("Missile") || petalName.includes("Bullet"); for (let i = 0; i < count; i++) queue(i * 2, () => fireOne(petalName, start + i * 0.55, speed, damageMult, homing ? "homing" : null, { delay: 20, turn: 0.04 })); };
            const doubleWave = (petalName, count, speed, damageMult) => { fireWave(petalName, count, speed, damageMult); queue(14, () => homingWave(petalName, count, speed * 1.2, damageMult, Math.PI / count)); queue(30, () => convergingRing(petalName, Math.ceil(count * 0.75), speed * 1.3, damageMult * 1.2)); queue(52, () => fanSpread(petalName, Math.ceil(count * 0.75), speed * 1.4, damageMult * 1.2)); };
            const crossWave = (petalName, count, speed, damageMult) => { const base = this.target ? Math.atan2(this.target.y - this.y, this.target.x - this.x) : Math.random() * Math.PI * 2; for (let k = 0; k < 4; k++) for (let i = 0; i < count; i++) queue(i * 3, () => fireOne(petalName, base + k * Math.PI / 2 + (i - count / 2) * 0.06, speed, damageMult, "fan", { delay: 16, turn: 0.05 })); };
            const rainWave = (petalName, count, speed, damageMult) => { const cx = this.target ? this.target.x : this.x; const cy = this.target ? this.target.y : this.y; for (let i = 0; i < count; i++) queue(i * 2, () => fireOne(petalName, Math.PI / 2 + (Math.random() - .5) * .5, speed, damageMult, "converge", { x: cx + (Math.random() - .5) * 1400, y: cy - 900 - Math.random() * 300, delay: 24, turn: 0.055 })); };
            const pulseField = (range, mult, knock, pulses = 3) => { for (let i = 0; i < pulses; i++) queue(i * 28, () => slam(range + i * 120, mult, knock)); };
            const figureEight = () => { this.specialEight = 110; this.eightCenter = { x: this.x, y: this.y }; };
            const slam = (range, mult, knock = 0) => { this.baseSize ??= this.size; this.specialExpand = this.specialExpandTotal = 22; (this.specialSlams ??= []).push({ delay: 11, range, mult, knock }); };
            const chainDash = n => { this.specialDash = 34; this.specialChain = Math.min(1, n - 1); if (!this.dashCdApplied && this.specialTimer > 0) { this.specialTimer *= 2; this.dashCdApplied = true; } };
            if (this.specialSlams?.length) { this.specialSlams = this.specialSlams.filter(sl => { if (--sl.delay > 0) return true; near(sl.range, e => { e.health.damage(this.damage * sl.mult); if (sl.knock) { const a = Math.atan2(e.y - this.y, e.x - this.x); e.velocity.x += Math.cos(a) * sl.knock; e.velocity.y += Math.sin(a) * sl.knock; } }); return false; }); }
            if (this.specialQueue?.length) { const due = []; this.specialQueue = this.specialQueue.filter(q => --q.delay > 0 || (due.push(q.fn), false)); due.forEach(fn => fn()); }
            const hpRatio = this.health.health / this.health.maxHealth;
            const enrageStage = hpRatio < 0.33 ? 2 : hpRatio < 0.66 ? 1 : 0;
            if (enrageStage > (this.specialEnrage ?? 0) && !this.config.name.includes("Hole") && !this.config.name.includes("Mound")) {
                this.specialEnrage = enrageStage;
                const ename = this.config.name;
                if (ename.includes("Spider") && !ename.startsWith("Mecha")) { this.specialWeb = 90; this.webCenter = { x: this.x - (this.baseSize ?? this.size) * 4, y: this.y }; }
                else if (ename === "Fly" && !this.burstChild) this.specialBurst = 50;
                else if (ename === "Fly") {}
                else if (["Beehive", "Wasp Nest", "Yellowjacket Nest", "Bee Larva", "Wasp Larva", "Yellowjacket Larva"].includes(ename)) { pulseField(900, 2.2, 20, 3); queue(50, () => convergingRing("Wasp Missile.projectile", 24, 10, 0.5)); }
                else if (ename === "Queen Bee" || ename === "Bee" || ename === "Bumblebee" || ename.includes("Hornet")) { near(950, e => { applySlow(e, 0.4, 100); }); orbitingMissiles("Wasp Missile.projectile", 22, 10, 0.5); queue(75, () => convergingRing("Wasp Missile.projectile", 24, 10, 0.5)); }
                else if (ename.includes("Wasp") && !ename.startsWith("Mecha")) { near(900, e => { applyPoison(e, this.damage / 4, 140); }); missileBarrage("Wasp Missile.projectile", 24, 10, 0.55); }
                else if (ename.includes("Yellowjacket")) { startZigzag(90); crossWave("Wasp Missile.projectile", 10, 11, 0.5); queue(60, () => fanSpread("Wasp Missile.projectile", 24, 11, 0.5)); }
                else if (ename.startsWith("Mecha") || ename === "Assembler") missileBarrage("Bullet.projectile", 28, 12, 0.55);
                else if (ename === "Scorpion" || ename.includes("Centipede")) missileBarrage("Scorpion Missile.projectile", 24, 9, 0.5);
                else { pulseField(800, 2.2, 20, 3); queue(30, () => doubleWave("Pea.projectile", 26, 9, 0.45)); if (this.config.speed > 0) queue(90, () => chainDash(2)); }
            }
            this.specialTimer = (this.specialTimer ?? 22.5 * (3 + Math.random() * 4)) - 1;
            if (this.specialBurst > 0) {
                this.specialBurst--;
                if (this.state.livingMobCount >= (this.state.maxMobs ?? 180) * 2) this.specialBurst = 0;
                else {
                const child = new Mob(this.state, this);
                child.define(this.config, Math.max(0, this.rarity - 2));
                child.burstChild = true;
                child.x = this.x + (Math.random() - .5) * this.size * 2;
                child.y = this.y + (Math.random() - .5) * this.size * 2;
                child.team = this.team;
                }
            }
            if (this.specialDash > 0) {
                this.specialDash--;
                this.pushability = 0;
                if (this.target) { const a = Math.atan2(this.target.y - this.y, this.target.x - this.x); this.velocity.x = Math.cos(a) * this.speed * 6.5; this.velocity.y = Math.sin(a) * this.speed * 6.5; }
                this.baseSize ??= this.size;
                this.size = this.baseSize * (0.1 + 0.9 * Math.abs(this.specialDash / 34 - 0.5) * 2);
                if (this.specialDash === 0) { this.pushability = 0; this.size = this.baseSize; slam(650, 1.5, 14); if (this.specialChain > 0) { this.specialChain--; chainDash(1); } }
            }
            if (this.specialExpand > 0) {
                this.specialExpand--;
                if (!(this.specialDash > 0)) {
                    const half = (this.specialExpandTotal ?? 22) / 2;
                    this.size = this.baseSize * (1 + (half - Math.abs(this.specialExpand - half)) / half);
                }
                if (this.specialExpand === 0 && !(this.specialDash > 0)) this.size = this.baseSize;
            }
            if (this.specialTimer <= 0) {
                this.specialTimer = 22.5 * (5 + Math.random() * 5); this.dashCdApplied = false;
                this.baseSize ??= this.size;
                const name = this.config.name;
                this.specialPhase = ((this.specialPhase ?? 0) + 1) % 3;
                const ph = this.specialPhase === 2;
                if (ph && name === "Beehive") { pulseField(950, 2.2, -14, 3); queue(45, () => { near(950, e => { applySlow(e, 0.35, 110); }); convergingRing("projectile.grape", 26, 8, 0.45); }); }
                else if (ph && name === "Wasp Nest") { pulseField(900, 2.2, 20, 3); queue(45, () => homingWave("Wasp Missile.projectile", 24, 10, 0.5)); }
                else if (ph && name === "Yellowjacket Nest") { pulseField(900, 2.2, 20, 3); queue(45, () => crossWave("Wasp Missile.projectile", 12, 11, 0.5)); }
                else if (ph && name === "Bee Larva") { pulseField(750, 1.8, -14, 3); near(800, e => { applySlow(e, 0.4, 100); }); }
                else if (ph && name === "Wasp Larva") { pulseField(750, 1.8, 14, 3); near(800, e => { applyPoison(e, this.damage / 5, 130); }); }
                else if (ph && name === "Yellowjacket Larva") { pulseField(750, 1.8, 14, 3); near(800, e => { applySlow(e, 0.5, 90); applyPoison(e, this.damage / 6, 110); }); }
                else if (ph && name === "Queen Bee") { near(1100, e => { applyStun(e, 30); applySlow(e, 0.4, 110); }); orbitingMissiles("Wasp Missile.projectile", 22, 10, 0.5); queue(80, () => convergingRing("Wasp Missile.projectile", 26, 10, 0.5)); }
                else if (ph && name === "Queen Wasp") { near(1000, e => { applyPoison(e, this.damage / 4, 150); }); homingWave("Wasp Missile.projectile", 26, 10, 0.55); queue(70, () => chainDash(1)); }
                else if (ph && name === "Queen Yellowjacket") { startZigzag(100); crossWave("Wasp Missile.projectile", 12, 11, 0.55); queue(65, () => fanSpread("Wasp Missile.projectile", 26, 11, 0.55)); }
                else if (ph && name === "Wasp") missileBarrage("Wasp Missile.projectile", 22, 10, 0.55);
                else if (ph && name === "Worker Wasp") { fanSpread("Wasp Missile.projectile", 24, 10, 0.5, 1.8); near(850, e => { applyPoison(e, this.damage / 5, 120); }); }
                else if (ph && name === "Baby Wasp") { chainDash(1); queue(58, () => fanSpread("Wasp Missile.projectile", 16, 10, 0.45)); }
                else if (ph && name === "Soldier Yellowjacket") { crossWave("Wasp Missile.projectile", 11, 11, 0.55); queue(60, () => orbitingMissiles("Wasp Missile.projectile", 20, 11, 0.5)); }
                else if (ph && name === "Yellowjacket") { startZigzag(90); queue(50, () => fanSpread("Wasp Missile.projectile", 22, 11, 0.5)); }
                else if (ph && name === "Baby Yellowjacket") { chainDash(1); queue(58, () => crossWave("Wasp Missile.projectile", 8, 11, 0.45)); }
                else if (ph && (name.startsWith("Queen") || name === "Termite Overmind")) { near(1100, e => { applyStun(e, 33); }); queue(20, () => chainDash(2)); queue(140, () => slam(900, 2.5, 18)); }
                else if (ph && name.includes("Egg")) { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => doubleWave("Pea.projectile", 29, 9, 0.5)); }
                else if (ph && name === "Diver Ant") { this.phases = true; setTimeout(() => this.phases = false, 2500); chainDash(2); queue(170, () => slam(750, 3, 18)); }
                else if (ph && name === "Hell Spider") { this.specialWeb = 90; this.webCenter = { x: this.x - (this.baseSize ?? this.size) * 4, y: this.y }; near(700, e => { e.poison.damage = this.damage / 5; e.poison.timer = 112; }); }
                else if (ph && name === "Mecha Spider") { homingWave("Electric_Web.projectile", 34, 9, 0.5); queue(55, () => convergingRing("Electric_Web.projectile", 26, 9, 0.5)); queue(110, () => slam(800, 2, 12)); }
                else if (ph && name === "Golden Leafbug") { chainDash(2); queue(60, () => spiralWave("projectile.grape", 32, 10, 0.6)); }
                else if (ph && name.includes("Ladybug")) { chainDash(2); this.specialExpand = this.specialExpandTotal = 45; }
                else if (ph && name === "Bee") missileBarrage("Wasp Missile.projectile", 16, 9, 0.4);
                else if (ph && name === "Bumblebee") { chainDash(2); queue(115, () => near(850, e => { e.stunTimer = 30; e.health.damage(this.damage * 2); })); }
                else if (ph && name.includes("Yellowjacket")) { orbitingMissiles("Wasp Missile.projectile", 18, 11, 0.5); queue(70, () => fanSpread("Wasp Missile.projectile", 22, 11, 0.5)); }
                else if (ph && name === "Rock") { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => { slam(1000, 2.5, 24); doubleWave("Pea.projectile", 26, 8, 0.4); }); }
                else if (ph && name === "Cactus") { spiralWave("Pea.projectile", 87, 8, 0.3); queue(60, () => convergingRing("Pea.projectile", 30, 8, 0.3)); }
                else if (ph && name === "Dandelion") { for (let i = 0; i < 4; i++) queue(i * 30, () => near(1000, e => { e.speedDebuff.multiplier = 0.4; e.speedDebuff.timer = 60; })); spiralWave("Pea.projectile", 32, 7, 0.3); }
                else if (ph && name === "Sponge") { pulseField(750, 1.8, -14, 3); queue(40, () => convergingRing("Electric_Web.projectile", 24, 7, 0.4)); }
                else if (ph && name === "Bubble") { figureEight(); pulseField(800, 2, 24, 3); }
                else if (ph && name === "Jellyfish") { convergingRing("Electric_Web.projectile", 24, 7, 0.4); queue(45, () => homingWave("Electric_Web.projectile", 20, 7, 0.4)); }
                else if (ph && name === "Shell") { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => { slam(1000, 3, 28); crossWave("Pea.projectile", 12, 9, 0.45); }); }
                else if (ph && name === "Crab") { chainDash(2); queue(115, () => { slam(850, 3, 20); near(700, e => { e.speedDebuff.multiplier = 0.15; e.speedDebuff.timer = 90; }); }); }
                else if (ph && name === "Starfish") { figureEight(); pulseField(850, 2.4, 18, 4); }
                else if (ph && name === "Leech") { figureEight(); pulseField(750, 1.6, -16, 3); queue(60, () => homingWave("projectile.grape", 20, 8, 0.45)); }
                else if (ph && name === "Maggot") { this.phases = true; setTimeout(() => this.phases = false, 3000); this.specialDash = 34; }
                else if (ph && name === "Roach") { this.phases = true; setTimeout(() => this.phases = false, 2500); figureEight(); queue(112, () => pulseField(800, 2, 18, 3)); }
                else if (ph && name === "Silverfish") { this.specialZigzag = 110; queue(55, () => { slam(750, 2, 16); rainWave("projectile.grape", 24, 8, 0.4); }); }
                else if (ph && name === "Firefly") { this.specialOrbit = 135; for (let i = 0; i < 3; i++) queue(i * 45, () => near(950, e => { e.stunTimer = 30; e.health.damage(this.damage); })); }
                else if (ph && name === "Moth") { this.specialZigzag = 90; near(700, e => { e.speedDebuff.multiplier = 0.4; e.speedDebuff.timer = 90; e.poison.damage = this.damage / 10; e.poison.timer = 90; }); }
                else if (ph && name === "Sandstorm") { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => { slam(1000, 2.5, 20); spiralWave("projectile.grape", 39, 8, 0.4); }); }
                else if (ph && name === "Scorpion") { orbitingMissiles("Scorpion Missile.projectile", 20, 9, 0.5); queue(80, () => { slam(800, 2.5, 18); near(800, e => { e.stunTimer = 30; e.poison.damage = this.damage / 4; e.poison.timer = 140; }); }); }
                else if (ph && name === "Mantis") { this.phases = true; setTimeout(() => this.phases = false, 2500); chainDash(2); queue(115, () => { slam(700, 3, 16); homingWave("Pea.projectile", 22, 10, 0.5); }); }
                else if (ph && name === "Stickbug") { this.phases = true; setTimeout(() => this.phases = false, 2500); figureEight(); queue(112, () => { slam(800, 3.5, 20); crossWave("Pea.projectile", 12, 10, 0.5); }); }
                else if (ph && name.includes("Centipede")) { chainDash(2); queue(60, () => homingWave("Scorpion Missile.projectile", 28, 8, 0.4)); queue(110, () => convergingRing("Scorpion Missile.projectile", 22, 8, 0.4)); }
                else if (ph && (name.includes("Ant") || name.includes("Termite")) && !name.includes("Hole") && !name.includes("Mound") && !name.includes("Egg")) { figureEight(); queue(60, () => { slam(800, 2.5, 18); near(850, e => { e.poison.damage = this.damage / 6; e.poison.timer = 140; e.speedDebuff.multiplier = 0.5; e.speedDebuff.timer = 140; }); }); }
                else if (ph && name.includes("Leafbug")) { chainDash(2); queue(60, () => fireWave("Pea.projectile", 23, 9, 0.4)); }
                else if (ph && (name === "Shrub" || name === "Wilt")) { rainWave("Pea.projectile", 36, 8, 0.4); near(800, e => { e.poison.damage = this.damage / 5; e.poison.timer = 140; }); }
                else if (ph && name === "Bush") { pulseField(900, 2, -12, 3); rainWave("projectile.grape", 30, 8, 0.4); }
                else if (ph && (name === "Pumpkin" || name === "Jack O' Lantern")) { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => { slam(950, 3, 24); rainWave("projectile.grape", 36, 8, 0.45); }); }
                else if (ph && name === "Garbage") missileBarrage("projectile.grape", 20, 7, 0.4);
                else if (ph && (name === "Square" || name === "Triangle" || name === "Pentagon")) { crossWave("Pea.projectile", 16, 10, 0.55); queue(50, () => convergingRing("Pea.projectile", 28, 9, 0.5)); }
                else if (ph && (name.startsWith("Mecha") || name === "Assembler")) { near(1100, e => { e.stunTimer = 26; }); queue(24, () => missileBarrage("Bullet.projectile", 26, 12, 0.5)); }
                else if (ph && (name === "Beetle" || name === "Hell Beetle")) { chainDash(2); queue(170, () => crossWave("Pea.projectile", 12, 9, 0.45)); }
                else if (ph && name === "Spirit") { this.phases = true; setTimeout(() => this.phases = false, 3000); chainDash(2); queue(115, () => { slam(850, 2.5, 18); doubleWave("projectile.grape", 29, 8, 0.4); }); }
                else if (ph && name === "Pupa") { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => doubleWave("Web.projectile", 20, 6, 0.3)); }
                else { this.specialAlt = !this.specialAlt;
                if (this.specialAlt && name === "Beehive") { fireWave("projectile.grape", 28, 8, 0.45); near(900, e => { applySlow(e, 0.4, 90); }); }
                else if (this.specialAlt && name === "Wasp Nest") { fireWave("Wasp Missile.projectile", 26, 10, 0.5); queue(40, () => fanSpread("Wasp Missile.projectile", 20, 10, 0.5)); }
                else if (this.specialAlt && name === "Yellowjacket Nest") { fireWave("Wasp Missile.projectile", 26, 11, 0.5); queue(40, () => crossWave("Wasp Missile.projectile", 10, 11, 0.5)); }
                else if (this.specialAlt && ["Bee Larva", "Wasp Larva", "Yellowjacket Larva"].includes(name)) { slam(750, 2, 14); near(800, e => { if (name === "Bee Larva") applySlow(e, 0.45, 90); else applyPoison(e, this.damage / 5, 120); }); }
                else if (this.specialAlt && name === "Queen Bee") { chainDash(1); queue(58, () => { slam(850, 2.5, 18); near(900, e => { applySlow(e, 0.4, 100); }); }); }
                else if (this.specialAlt && name === "Queen Wasp") { fanSpread("Wasp Missile.projectile", 26, 10, 0.5, 1.8); queue(60, () => homingWave("Wasp Missile.projectile", 22, 10, 0.5)); }
                else if (this.specialAlt && name === "Queen Yellowjacket") { chainDash(2); queue(115, () => { slam(850, 2.5, 18); crossWave("Wasp Missile.projectile", 10, 11, 0.5); }); }
                else if (this.specialAlt && name === "Wasp") { chainDash(1); queue(58, () => homingWave("Wasp Missile.projectile", 22, 10, 0.5)); }
                else if (this.specialAlt && name === "Worker Wasp") orbitingMissiles("Wasp Missile.projectile", 18, 10, 0.45);
                else if (this.specialAlt && name === "Baby Wasp") chainDash(2);
                else if (this.specialAlt && name === "Soldier Yellowjacket") { chainDash(1); queue(58, () => crossWave("Wasp Missile.projectile", 10, 11, 0.5)); }
                else if (this.specialAlt && name === "Yellowjacket") orbitingMissiles("Wasp Missile.projectile", 18, 11, 0.45);
                else if (this.specialAlt && name === "Baby Yellowjacket") startZigzag(90);
                else if (this.specialAlt && name.includes("Spider") && !name.startsWith("Mecha")) { chainDash(2); queue(115, () => slam(650, 2.5, 18)); }
                else if (this.specialAlt && name === "Rock") { slam(950, 2, 24); this.specialExpand = this.specialExpandTotal = 45; queue(45, () => fireWave("Pea.projectile", 29, 9, 0.4)); }
                else if (this.specialAlt && (name === "Jellyfish" || name === "Bubble" || name === "Sponge")) { figureEight(); queue(55, () => near(850, e => { e.stunTimer = 36; e.health.damage(this.damage * 1.5); })); }
                else if (this.specialAlt && name === "Firefly") { this.specialOrbit = 110; for (let i = 0; i < 4; i++) queue(i * 28, () => near(850, e => { e.stunTimer = 24; e.health.damage(this.damage * 1.5); })); }
                else if (this.specialAlt && name === "Moth") { this.specialZigzag = 90; queue(50, () => chainDash(1)); }
                else if (this.specialAlt && name === "Starfish") { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => slam(950, 3, 20)); }
                else if (this.specialAlt && (name === "Scorpion" || name === "Leech")) { chainDash(2); queue(115, () => near(750, e => { e.poison.damage = this.damage / 4; e.poison.timer = 140; })); }
                else if (this.specialAlt && (name === "Mantis" || name === "Stickbug")) { this.phases = true; setTimeout(() => this.phases = false, 2500); chainDash(2); queue(115, () => { slam(750, 3.5, 18); fanSpread("Pea.projectile", 24, 10, 0.5); }); }
                else if (this.specialAlt && (name === "Roach" || name === "Maggot" || name === "Silverfish")) { this.phases = true; setTimeout(() => this.phases = false, 2000); figureEight(); queue(112, () => slam(750, 2.5, 18)); }
                else if (this.specialAlt && name.includes("Centipede")) { figureEight(); queue(60, () => homingWave("Scorpion Missile.projectile", 26, 8, 0.45)); }
                else if (this.specialAlt && name.includes("Ladybug")) { slam(850, 2, 22); queue(16, () => chainDash(2)); }
                else if (this.specialAlt && (name.includes("Ant") || name.includes("Termite")) && !name.includes("Hole") && !name.includes("Mound") && !name.includes("Egg")) chainDash(2);
                else if (this.specialAlt && name.includes("Hornet")) { chainDash(1); queue(58, () => { orbitingMissiles("Wasp Missile.projectile", 20, 10, 0.5); queue(75, () => convergingRing("Wasp Missile.projectile", 24, 10, 0.5)); }); }
                else if (this.specialAlt && name.includes("Wasp") && !name.startsWith("Mecha")) { chainDash(1); queue(58, () => { fanSpread("Wasp Missile.projectile", 26, 10, 0.5, 1.8); queue(55, () => homingWave("Wasp Missile.projectile", 22, 10, 0.5)); }); }
                else if (this.specialAlt && name === "Sandstorm") { figureEight(); pulseField(950, 2, -16, 3); }
                else if (this.specialAlt && (name === "Pumpkin" || name === "Jack O' Lantern")) { slam(800, 2, 18); doubleWave("projectile.grape", 26, 7, 0.4); }
                else if (this.specialAlt && name === "Garbage") { rainWave("projectile.grape", 40, 7, 0.45); queue(45, () => slam(850, 2.5, 22)); }
                else if (this.specialAlt && (name === "Square" || name === "Triangle" || name === "Pentagon")) { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => doubleWave("Pea.projectile", 26, 9, 0.5)); }
                else if (this.specialAlt && (name.startsWith("Mecha") || name === "Assembler")) { orbitingMissiles("Bullet.projectile", 26, 12, 0.5); queue(80, () => fanSpread("Bullet.projectile", 30, 12, 0.5, 1.6)); }
                else if (this.specialAlt && (name === "Beetle" || name === "Hell Beetle" || name === "Crab" || name === "Shell")) chainDash(2);
                else if (this.specialAlt && (name.includes("Leafbug") || name === "Shrub" || name === "Wilt" || name === "Cactus" || name === "Dandelion")) spiralWave("Pea.projectile", 39, 8, 0.4);
                else if (["Beehive", "Wasp Nest", "Yellowjacket Nest"].includes(name)) pulseField(850, 2, name === "Beehive" ? -12 : 16, 2);
                else if (["Bee Larva", "Wasp Larva", "Yellowjacket Larva"].includes(name)) { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => slam(750, 2, 14)); }
                else if (name === "Queen Bee") { near(1050, e => { applyStun(e, 33); applySlow(e, 0.45, 90); }); queue(35, () => orbitingMissiles("Wasp Missile.projectile", 18, 10, 0.45)); }
                else if (name === "Queen Wasp") { near(950, e => { applyPoison(e, this.damage / 4, 140); }); queue(25, () => fanSpread("Wasp Missile.projectile", 24, 10, 0.5, 1.8)); }
                else if (name === "Queen Yellowjacket") { startZigzag(90); queue(40, () => crossWave("Wasp Missile.projectile", 10, 11, 0.5)); }
                else if (name === "Wasp") missileBarrage("Wasp Missile.projectile", 18, 10, 0.5);
                else if (name === "Worker Wasp") fanSpread("Wasp Missile.projectile", 20, 10, 0.45, 1.8);
                else if (name === "Baby Wasp") { chainDash(1); queue(58, () => slam(650, 1.8, 12)); }
                else if (name === "Soldier Yellowjacket") crossWave("Wasp Missile.projectile", 10, 11, 0.5);
                else if (name === "Yellowjacket") { startZigzag(90); queue(50, () => fanSpread("Wasp Missile.projectile", 18, 11, 0.45)); }
                else if (name === "Baby Yellowjacket") chainDash(2);
                else if (name.startsWith("Queen") || name === "Termite Overmind") { near(1150, e => { applyStun(e, 40); }); queue(30, () => slam(900, 2, 16)); }
                else if (name.includes("Egg")) { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => { slam(800, 2.5, 18); fireWave("Pea.projectile", 26, 9, 0.4); }); }
                else if (name === "Spirit") { this.phases = true; setTimeout(() => this.phases = false, 2500); this.specialZigzag = 90; chainDash(1); }
                else if (name === "Diver Ant") chainDash(1);
                else if (name === "Hell Spider") { this.specialWeb = 90; this.webCenter = { x: this.x - (this.baseSize ?? this.size) * 4, y: this.y }; }
                else if (name === "Mecha Spider") near(900, e => { if (e.type === ENTITY_TYPES.PLAYER || e.type === ENTITY_TYPES.PETAL) e.health.damage(this.damage * 3); });
                else if (name === "Golden Leafbug") { chainDash(2); queue(115, () => fireWave("projectile.grape", 26, 10, 0.5)); }
                else if (name.includes("Ladybug")) chainDash(2);
                else if (name === "Fly" && !this.burstChild) this.specialBurst = 50;
                else if (name.startsWith("Mecha") || name === "Assembler") { near(950, e => { if (e.type === ENTITY_TYPES.PLAYER || e.type === ENTITY_TYPES.PETAL) e.health.damage(this.damage * 2); }); queue(20, () => missileBarrage("Bullet.projectile", 22, 12, 0.5)); }
                else if ((name.includes("Ant") || name.includes("Termite")) && !name.includes("Hole") && !name.includes("Mound") && !name.includes("Egg")) { chainDash(2); this.specialExpand = this.specialExpandTotal = 22; }
                else if (name.includes("Centipede")) { chainDash(2); this.specialExpand = this.specialExpandTotal = 22; }
                else if (name.includes("Spider")) { this.specialWeb = 90; this.webCenter = { x: this.x - (this.baseSize ?? this.size) * 4, y: this.y }; }
                else if (name.includes("Hornet")) missileBarrage("Wasp Missile.projectile", 24, 9, 0.5);
                else if (name.includes("Wasp") && !name.startsWith("Mecha")) missileBarrage("Wasp Missile.projectile", 18, 10, 0.5);
                else if (name.includes("Bee") || name === "Bumblebee" || name.includes("Yellowjacket")) { chainDash(2); queue(115, () => { orbitingMissiles("Wasp Missile.projectile", 16, 10, 0.4); queue(70, () => fanSpread("Wasp Missile.projectile", 20, 10, 0.4)); }); }
                else if (name === "Rock") { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => slam(1000, 3, 26)); }
                else if (name === "Beetle" || name === "Hell Beetle" || name === "Crab" || name === "Shell") { slam(850, 2.5, 24); queue(24, () => chainDash(1)); }
                else if (name === "Cactus") { spiralWave("Pea.projectile", 48, 8, 0.35); queue(50, () => slam(800, 2, 20)); }
                else if (name === "Dandelion") { pulseField(850, 1.5, 10, 3); spiralWave("Pea.projectile", 28, 7, 0.3); }
                else if (name === "Bush" || name === "Shrub" || name === "Wilt") { rainWave("projectile.grape", 28, 8, 0.4); queue(45, () => pulseField(800, 1.8, -12, 2)); }
                else if (name.includes("Leafbug")) { chainDash(2); queue(70, () => fanSpread("Pea.projectile", 22, 9, 0.45)); }
                else if (name === "Roach" || name === "Maggot" || name === "Silverfish") { this.phases = true; setTimeout(() => this.phases = false, 2000); this.specialZigzag = 110; }
                else if (name === "Mantis" || name === "Stickbug") { this.phases = true; setTimeout(() => this.phases = false, 2500); chainDash(2); queue(115, () => slam(750, 3, 16)); }
                else if (name === "Sandstorm") { for (let i = 0; i < 3; i++) queue(i * 25, () => near(950, e => { const a = Math.atan2(e.y - this.y, e.x - this.x) + Math.PI / 2; e.velocity.x += Math.cos(a) * 16; e.velocity.y += Math.sin(a) * 16; e.health.damage(this.damage); })); }
                else if (name === "Scorpion") { missileBarrage("Scorpion Missile.projectile", 20, 8, 0.5); queue(130, () => chainDash(1)); }
                else if (name === "Leech") { chainDash(2); queue(115, () => near(800, e => { e.poison.damage = this.damage / 4; e.poison.timer = 160; e.speedDebuff.multiplier = 0.5; e.speedDebuff.timer = 120; })); }
                else if (name === "Pumpkin" || name === "Jack O' Lantern") { slam(850, 2, 20); queue(18, () => doubleWave("projectile.grape", 23, 7, 0.4)); }
                else if (name === "Jellyfish" || name === "Bubble" || name === "Sponge") { pulseField(800, 1.8, name === "Bubble" ? 22 : -12, 3); if (name === "Jellyfish") queue(35, () => homingWave("Electric_Web.projectile", 22, 7, 0.45)); }
                else if (name === "Starfish") { crossWave("Pea.projectile", 12, 9, 0.5); queue(45, () => slam(900, 2.5, 20)); }
                else if (name === "Firefly") { this.specialOrbit = 110; for (let i = 0; i < 3; i++) queue(i * 36, () => near(900, e => { e.stunTimer = 26; })); }
                else if (name === "Moth") { this.phases = true; setTimeout(() => this.phases = false, 2000); figureEight(); queue(112, () => near(850, e => { e.speedDebuff.multiplier = 0.35; e.speedDebuff.timer = 110; e.poison.damage = this.damage / 8; e.poison.timer = 110; })); }
                else if (name === "Square" || name === "Triangle" || name === "Pentagon") { this.specialExpand = this.specialExpandTotal = 67; queue(67, () => { slam(900, 2.5, 18); doubleWave("Pea.projectile", 23, 9, 0.5); }); }
                else if (name === "Pupa") { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => { slam(850, 2.5, 18); spiralWave("Web.projectile", 30, 6, 0.35); }); }
                else if (name === "Garbage") { missileBarrage("projectile.grape", 18, 7, 0.4); near(700, e => { e.speedDebuff.multiplier = 0.2; e.speedDebuff.timer = 112; e.poison.damage = this.damage / 8; e.poison.timer = 112; }); }
                else if (name.includes("Hole") || name.includes("Mound")) {}
                else { this.specialExpand = this.specialExpandTotal = 45; queue(45, () => slam(800, 2, 16)); }
                }
            }
        }

        if (this.config.assembles && !this.friendly && (this.assembledCount ?? 0) < 3) {
            this.assembleTimer = (this.assembleTimer ?? 22.5 * 10) - 1;
            if (this.assembleTimer <= 0) {
                this.assembledCount = (this.assembledCount ?? 0) + 1;
                this.assembleTimer = 22.5 * 10;
                const assembled = ["Mecha Wasp", "Mecha Spider", "Mecha Crab"];
                const mob = new Mob(this.state);
                const assembledConfig = mobConfigs.find(m => m.name === assembled[Math.floor(Math.random() * assembled.length)]);
                if (!assembledConfig) return;
                mob.define(assembledConfig, this.rarity);
                mob.x = this.x + (Math.random() - .5) * 200;
                mob.y = this.y + (Math.random() - .5) * 200;
                mob.team = this.team;
            }
        }

        if (this.config.name === "Mecha Crab" && this.target?.health.ratio > 0) {
            const laserAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
            const laserRange = laserWallDistance(this.state, this.x, this.y, laserAngle, 600);
            this.state.spatialHash.retrieve({ _AABB: { x1: this.x - laserRange, y1: this.y - laserRange, x2: this.x + laserRange, y2: this.y + laserRange } }).forEach(entity => {
                if ((entity.type !== ENTITY_TYPES.PLAYER && entity.type !== ENTITY_TYPES.PETAL) || entity.health.isDead || entity.team === this.team) return;
                const dx = entity.x - this.x;
                const dy = entity.y - this.y;
                const along = dx * Math.cos(laserAngle) + dy * Math.sin(laserAngle);
                const perp = Math.abs(-dx * Math.sin(laserAngle) + dy * Math.cos(laserAngle));
                if (along > 0 && along < laserRange && perp < 20 + entity.size) entity.health.damage(this.damage / 22.5);
            });
        }

        if (this.state.mobsExpire) {
            if (this.holeRoom && this.holeRoom.state && this.holeRoom.state.clients && this.holeRoom.state.clients.size > 0) this.spawnTime = performance.now();
            const fighting = Date.now() - this.health.lastDamaged <= 10000 || (this.head && !this.head.health.isDead && Date.now() - this.head.health.lastDamaged <= 10000);
            if (fighting) this.spawnTime = performance.now();
            const aliveMs = performance.now() - (this.spawnTime ?? this.lastSeen);
            if (this.rarity >= 8) {
                if (aliveMs > 7200000) {
                    this.damagedBy = []
                    this.destroy();
                    return;
                }
            } else if (this.health.ratio > 0.95) {
                if (aliveMs > 45000) {
                    this.damagedBy = []
                    this.destroy();
                    return;
                }
            } else if (aliveMs > 120000) {
                this.health.health = this.health.maxHealth;
                this.spawnTime = performance.now();
            }
        }

        if (this.armorDebuffTimer > 0) this.armorDebuffTimer--;
        if (this.healing > 0 && this.health.ratio > 0 && !this.dandelionCooldown) {
            this.health.health = Math.min(this.health.maxHealth, this.health.health + this.health.maxHealth * this.healing);
        }

        if (this.hatchable !== null && ["Queen Ant Egg", "Queen Fire Ant Egg", "Termite Overmind Egg"].includes(this.config.name)) {
            this.hatchable.time--;

            if (this.hatchable.time <= 0) {
                this.destroy();

                const mob = new Mob(this.state, this);
                mob.define(mobConfigs[this.hatchable.index], Math.min(7, this.rarity));
                mob.target = this.parent?.target ?? null;
                mob.team = this.team;
                mob.friendly = this.friendly;
                if (this.poopParent?.poopable) {
                    this.poopParent.poopable.children.delete(this);
                    this.poopParent.poopable.children.add(mob);
                    mob.poopParent = this.poopParent;
                }
                if (this.state.isWaves && !mob.friendly) {
                    this.state.aliveMobs.push(mob);
                }
                this.hatchable = null;
                return;
            }
        }

        if (this.head !== null) {
            if (this.head.health.isDead) {
                this.head = null;
                this.countsTowardsMobCount = true;
                return;
            }

            const atan2 = Math.atan2(this.head.y - this.y, this.head.x - this.x);
            this.x = this.head.x - Math.cos(atan2) * (this.size + this.head.size + 1);
            this.y = this.head.y - Math.sin(atan2) * (this.size + this.head.size + 1);
            this.facing = atan2;
        } else if (this.speed > 0) {
            this.tick--;
            if (this.tick2) this.tick2--;

            if (this.isSandstormSummon) {
                if (--this.summonLifetime <= 0) {
                    this.destroy();
                    return;
                }

                if (quickDiff(this, this.parent) > Math.pow(8 * 96, 2)) {
                    this.movementAngle = Math.atan2(this.parent.y - this.y, this.parent.x - this.x);
                } else if (this.tick <= 0) {
                    this.tick = 22.5 * 2;
                    this.movementAngle = Math.random() * Math.PI * 2;
                }

                this.moveStrength = this.speed;
            } else if (this.target?.health.ratio > 0) {
                if (this.poopable !== null) {
                    this.poopable.ticker++;

                    if (this.poopable.ticker >= this.poopable.interval - 22.5 * 1) {
                        this.velocity.multiply(-.1)
                    }

                    if (this.poopable.ticker >= this.poopable.interval) {
                        this.poopable.ticker = 0;
                        for (const child of this.poopable.children) if (child.health.isDead) this.poopable.children.delete(child);
                        const poopCap = this.config.name === "Garbage" ? (this.rarity >= 7 ? 30 : 3) : (["Queen Ant", "Queen Fire Ant", "Termite Overmind"].includes(this.config.name) ? 10 : Infinity);
                        const poopCount = this.config.name === "Garbage" && this.rarity < 7 ? this.poopable.spawned : this.poopable.children.size;
                        if (poopCount < poopCap) {
                        const poop = new Mob(this.state, this);
                        poop.x -= Math.cos(this.facing) * this.size * 2;
                        poop.y -= Math.sin(this.facing) * this.size * 2;
                        poop.define(mobConfigs[this.poopable.index], this.config.name === "Garbage" ? (this.rarity >= 7 ? this.rarity - 1 : this.rarity) : Math.min(7, Math.max(0, this.rarity - 1)));
                        poop.team = this.team;
                        poop.parent = this;
                        poop.friendly = this.friendly;
                        poop.poopParent = this;

                        this.poopable.children.add(poop);
                        this.poopable.spawned++;
                        if (this.state.isWaves) {
                            this.state.maxMobs++;
                            this.state.aliveMobs.push(poop);
                        }
                        }
                    }
                }

                if (this.config.name === "Demon") {
                    this.extraTicker--;

                    if (this.extraTicker <= 0) {
                        const a = Math.random() * Math.PI * 2;
                        const d = Math.random() * (this.target.size * 8);

                        new Pentagram(this.state, this, {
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
                    petal.facing = petal.moveAngle = this.config.name === "Mecha Wasp" && this.target ? Math.atan2(this.target.y - petal.y, this.target.x - petal.x) : this.facing;
                    
                    if (this.config.name === "Tank") {
                        petal.x += Math.cos(this.facing) * (this.size) * 1.25;
                        petal.y += Math.sin(this.facing) * (this.size) * 1.25;
                    }
                }
            }
        }

        this.bindToRoom();

        super.update();
    }

    collide() {
        super.collide();
        this.collideTerrain();

        this.targetTick--;
        if (this.friendly && !this.isSandstormSummon && !this.head && this.parent.type === ENTITY_TYPES.PLAYER && (this.targetTick <= 0 || this.target === null || this.target.health.isDead)) {
            this.targetTick = 25 + Math.random() * 100 | 0;
            let best = null;
            let bestD = Infinity;
            this.state.spatialHash.retrieve({
                _AABB: { x1: this.x - 768, y1: this.y - 768, x2: this.x + 768, y2: this.y + 768 }
            }).forEach(entity => {
                if (entity.type !== ENTITY_TYPES.MOB || entity.health.isDead || entity.friendly || entity.team === this.team || entity.head) {
                    return;
                }
                const d = quickDiff(this, entity);
                if (d < bestD) {
                    bestD = d;
                    best = entity;
                }
            });
            this.target = best;
        }
        if (!this.friendly && !this.head && (this.targetTick <= 0 || this.target === null || this.target.health.isDead || (this.lureTick = (this.lureTick ?? 0) + 1) % 10 === 0)) {
            this.targetTick = 25 + Math.random() * 100 | 0;
            const aggroRadius = this.size * 12 + 50;
            let lure = null;
            let lureDist = Infinity;
            let hasLure = false;
            for (const c of this.state.clients.values()) if (c.slots?.some(slot => slot && (petalConfigs[slot.id]?.name === "Honey" || petalConfigs[slot.id]?.name === "Lightbulb"))) { hasLure = true; break; }
            if (hasLure) this.state.spatialHash.retrieve({
                _AABB: { x1: this.x - aggroRadius * 6, y1: this.y - aggroRadius * 6, x2: this.x + aggroRadius * 6, y2: this.y + aggroRadius * 6 }
            }).forEach(entity => {
                if (entity.type !== ENTITY_TYPES.PETAL || entity.health.isDead || entity.parent.team === this.team) {
                    return;
                }
                const isHoney = entity.config?.name === "Honey";
                const isBulb = entity.config?.name === "Lightbulb";
                if (!isHoney && !(isBulb && (this.aggressive || this.neutral))) {
                    return;
                }
                const attractRadius = (entity.rarity + 1) * (2 / 3) * aggroRadius;
                const d = Math.hypot(entity.x - this.x, entity.y - this.y);
                if (d <= attractRadius && d < lureDist) {
                    lureDist = d;
                    lure = isHoney ? entity : entity.parent;
                }
            });
            if (lure) {
                this.target = lure;
            } else if (this.aggressive) {
                this.target = this.findTarget(aggroRadius);
            } else if (this.target?.type === ENTITY_TYPES.PETAL) {
                this.target = null;
            }
        }
        if (this.aggressive) {

            if (this.target?.health.ratio > 0) {
                if (this.config.tiers[this.rarity].lightning) {
                    const lightning = this.config.tiers[this.rarity].lightning;

                    this.extraTicker--;

                    if (this.extraTicker <= 0) {
                        new Lightning(this.state, this).define(lightning.damage, lightning.range, lightning.bounces).bounce();
                        this.extraTicker = lightning.cooldown * (.95 + Math.random() * .1);
                    }
                }
            }
        }
    }

    destroy() {
        if (this.hatchable && !["Queen Ant Egg", "Queen Fire Ant Egg", "Termite Overmind Egg"].includes(this.config.name) && this.health.isDead && Object.keys(this.damagedBy ?? {}).length > 0 && Math.random() < 0.5) {
            const mob = new Mob(this.state, this);
            mob.define(mobConfigs[this.hatchable.index], Math.min(7, this.rarity));
            mob.target = this.parent?.target ?? null;
            mob.team = this.team;
            mob.friendly = this.friendly;
            if (this.poopParent?.poopable) {
                this.poopParent.poopable.children.delete(this);
                this.poopParent.poopable.children.add(mob);
                mob.poopParent = this.poopParent;
            }
            if (this.state.isWaves && !mob.friendly) {
                this.state.aliveMobs.push(mob);
            }
            this.hatchable = null;
        }
        if (this.carriedGarbage) {
            if (this.carriedGarbage.carriedBy === this) this.carriedGarbage.carriedBy = null;
            this.carriedGarbage = null;
        }
        if (this.carriedBy) {
            if (this.carriedBy.carriedGarbage === this) this.carriedBy.carriedGarbage = null;
            this.carriedBy = null;
        }
        if (this.deathEvent) {
            this.deathEvent();
        }

        super.destroy();

        if (!this.friendly && this.countsTowardsMobCount) {
            this.state.livingMobCount--;
        }

        if (!this.givesXP) {
            return;
        }

        const topDamagers = this.getTopDamagers(999, ENTITY_TYPES.PLAYER);
        const lootThreshold = this.rarity >= 7 ? 0.03 : 0.12;
        const eligibleIDs = new Set(topDamagers.filter(d => d.clientID > 0 && d.damage / this.health.maxHealth >= lootThreshold).map(d => d.clientID));
        for (const damager of [...topDamagers]) {
            const member = this.state.clients.get(damager.clientID);
            if (member?.squad && eligibleIDs.has(member.id)) {
                member.squad.members.forEach(squadmate => {
                    if (!eligibleIDs.has(squadmate.id) && this.state.clients.has(squadmate.id)) {
                        eligibleIDs.add(squadmate.id);
                        topDamagers.push({ damage: this.health.maxHealth * lootThreshold, type: ENTITY_TYPES.PLAYER, name: squadmate.username, clientID: squadmate.id });
                    }
                });
            }
        }
        let killText = '';
        topDamagers.forEach(damager => {
            if (damager.clientID > 0) {
                const client = this.state.clients.get(damager.clientID);

                if (client && damager.damage / this.health.maxHealth >= (this.rarity >= 7 ? 0.03 : 0.12)) {
                    const xpOverride = MOB_XP[mobConfigs[this.index].name];
                    client.addXP(xpOverride && xpOverride[this.rarity] !== undefined ? xpOverride[this.rarity] : Math.max(1, Math.round(mobConfigs[this.index].tiers[0].health / 150)) * FLORR_MOB_XP[this.rarity]);

                    if (!this.friendly) {
                        client.recordMobKill(this.index, this.rarity);
                        if (client.slots?.some(slot => slot && petalConfigs[slot.id]?.name === "Totem")) {
                            client.totemStacks = (client.totemStacks ?? []).filter(t => performance.now() - t < 10000);
                            client.totemStacks.push(performance.now());
                        }
                    }

                    {
                        const rolled = new Map();
                        const baseRolls = (this.rarity === 11 ? 750 : this.rarity === 10 ? 500 : this.rarity === 9 ? 250 : this.rarity === 8 ? 15 : this.rarity === 7 ? 2 : 1) * (this.dropMult ?? 1);
                        const rolls = Math.floor(baseRolls) + (Math.random() < baseRolls % 1 ? 1 : 0);
                        const dropMult = this.rarity === 8 ? 2.25 : this.rarity >= 6 ? 1.5 : 1;
                        for (const drop of mobConfigs[this.index].drops) {
                            for (let r = 0; r < rolls; r++) {
                                if (Math.random() > drop.chance) {
                                    continue;
                                }

                                const rarity = this.rarity === 11 ? (Math.random() < 0.001 ? 9 : Math.random() < 0.039 / 0.999 ? 8 : 7) : this.rarity === 10 ? (Math.random() < 0.001 ? 8 : Math.random() < 0.049 / 0.999 ? 7 : 6) : this.rarity === 9 ? (Math.random() < 0.005 * ((drop.dropConstant ?? 25) / 25) ? 7 : 6) : getDropRarity(this.rarity, (drop.dropConstant ?? 25) * dropMult);
                                if (rarity < 0 || rarity < drop.minRarity) {
                                    continue;
                                }

                                const key = drop.index + ":" + rarity;
                                rolled.set(key, (rolled.get(key) ?? 0) + 1);
                            }
                        }

                        const output = [];
                        for (const [key, amount] of rolled) {
                            const [index, rarity] = key.split(":").map(Number);
                            output.push(new Drop(this.state, this, client, index, rarity, amount));
                        }
                        for (let i = 0; i < output.length; i++) {
                            output[i].x += Math.cos(i / output.length * Math.PI * 2) * 30;
                            output[i].y += Math.sin(i / output.length * Math.PI * 2) * 30;
                        }
                    }
                }

            }
        });
        if (
            this.config.isSystem === false &&
            !this.friendly &&
            !["Queen Ant Egg", "Termite Overmind Egg", "Queen Fire Ant Egg"].includes(this.config.name) &&
            this.rarity >= this.state.announceRarity
        ) {
            if (topDamagers.length > 0) {
                killText = applyArticle(tiers[this.rarity].name, true) + " " + this.config.name + " was killed by ";
                for (let index = 0, max = Math.min(3, topDamagers.length); index < max; index++) {
                    if (!this.state.clients.has(topDamagers[index].clientID)) {
                        continue;
                    }

                    const name = this.state.clients.get(topDamagers[index].clientID).username;
                    if (index === max - 1) {
                        if (max === 1) {
                            killText += name;
                        } else if (max === 2) {
                            killText += " and " + name;
                        } else {
                            killText += ", and " + name;
                        };
                    } else if (index === 0) {
                        killText += name;
                    } else {
                        killText += ", " + name;
                    };
                }
            } else {
                killText = applyArticle(tiers[this.rarity].name, true) + " " + this.config.name + " despawned";
            }
            this.state.clients.forEach(c => c.systemMessage(killText, tiers[this.rarity].color));
        }
    }
}

export class Drop {
    static idAccumulator = 1;

    constructor(state, position = { x: 0, y: 0 }, client, i, r, amount = 1) {
        this.state = state;
        this.id = Drop.idAccumulator++;
        this.x = position.x;
        this.y = position.y;

        /** @type {import("./Client.js").default} */
        this.client = client;

        this.size = 30;

        this.index = i;
        this.rarity = r;
        this.amount = amount;
        this.duration = 20 * Math.pow(1.1, r);

        this.creation = performance.now();

        this.client.addDrop(this);
        this.state.drops.set(this.id, this);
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
        this.state.drops.delete(this.id);
    }
}

export class Pentagram {
    static idAccum = 1;

    constructor(state, parent, position, size, timer, rarity = parent.rarity ?? 0) {
        this.state = state;
        this.id = Pentagram.idAccum++;

        /** @type {Mob} */
        this.parent = parent;

        this.x = position.x;
        this.y = position.y;
        this.size = size;

        this.createdAt = Date.now();
        this.timer = timer;

        this.rarity = rarity;

        this.state.pentagrams.set(this.id, this);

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
        this.state.pentagrams.delete(this.id);

        if (this.parent.health.isDead) {
            return;
        }

        this.state.entities.forEach(entity => {
            if (entity.parent.id === this.parent.id || entity.parent.team === this.parent.team) {
                return;
            }

            const dx = this.x - entity.x;
            const dy = this.y - entity.y;
            const distSqr = dx * dx + dy * dy;

            if (distSqr < this.size * this.size) {
                entity.health.damage(this.damage);

                if (entity.parent && entity.config?.name === "Leech") {
                    entity.parent.damagedBy[this.parent.id] ??= [0, this.parent.type, this.parent.type === ENTITY_TYPES.PLAYER ? this.parent.name : this.parent.index, this.parent.type === ENTITY_TYPES.PLAYER && this.parent.client ? this.parent.client.id : null];
                    entity.parent.damagedBy[this.parent.id][0] += this.damage;
                } else {
                    entity.damagedBy[this.parent.id] ??= [0, this.parent.type, this.parent.type === ENTITY_TYPES.PLAYER ? this.parent.name : this.parent.index, this.parent.type === ENTITY_TYPES.PLAYER && this.parent.client ? this.parent.client.id : null];
                    entity.damagedBy[this.parent.id][0] += this.damage;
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

    constructor(state, parent) {
        this.state = state;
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

        this.state.lightning.set(this.id, this);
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
            const retrieved = this.state.spatialHash.retrieve({
                _AABB: {
                    x1: last.x - this.range,
                    y1: last.y - this.range,
                    x2: last.x + this.range,
                    y2: last.y + this.range
                }
            });

            let closest = null,
                closestDist = Infinity;

            retrieved.forEach(entity => {
                if (entity.parent.id === this.parent.id || entity.parent.team === this.parent.team || this.points.some(p => p.id === entity.id) || (entity.type === ENTITY_TYPES.PETAL && !entity.attractsLightning)) {
                    return;
                }

                if (entity.type === ENTITY_TYPES.PETAL) {
                    closest = entity;
                    closestDist = 0;
                    return;
                }

                const dx = last.x - entity.x;
                const dy = last.y - entity.y;
                const distSqr = dx * dx + dy * dy;

                if (distSqr < closestDist) {
                    closest = entity;
                    closestDist = distSqr;
                }
            });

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
            const ent = this.state.entities.get(this.points[i].id);

            if (ent) {
                if (ent.type === ENTITY_TYPES.PLAYER) {
                    this.points[i].x += Math.random() * ent.size * 2 - ent.size;
                    this.points[i].y += Math.random() * ent.size * 2 - ent.size;

                    const d = quickDiff(this.points[i], ent);
                    if (d > ent.size * ent.size) {
                        continue;
                    }
                }

                ent.health.damage(this.damage);
                if (ent.type === ENTITY_TYPES.MOB) {
                    const now = performance.now();
                    ent.stunHistory = (ent.stunHistory ?? []).filter(t => now - t < 3 * (1000 / 22.5));
                    if (ent.stunHistory.length < 2) { ent.stunHistory.push(now); ent.stunTimer = 1; }
                }

                if (ent.parent && ent.config?.name === "Leech") {
                    ent.parent.damagedBy[this.parent.id] ??= [0, this.parent.type, this.parent.type === ENTITY_TYPES.PLAYER ? this.parent.name : this.parent.index, this.parent.type === ENTITY_TYPES.PLAYER && this.parent.client ? this.parent.client.id : null];
                    ent.parent.damagedBy[this.parent.id][0] += this.damage;
                } else {
                    ent.damagedBy[this.parent.id] ??= [0, this.parent.type, this.parent.type === ENTITY_TYPES.PLAYER ? this.parent.name : this.parent.index, this.parent.type === ENTITY_TYPES.PLAYER && this.parent.client ? this.parent.client.id : null];
                    ent.damagedBy[this.parent.id][0] += this.damage;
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
        this.state.lightning.delete(this.id);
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

    resolve(x, y, radius) {
        radius += 3;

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

    constructor(state, position, size, flags) {
        this.state = state;
        this.id = Terrain.idAccum++;

        this.x = position.x;
        this.y = position.y;
        this.size = size;

        const data = getTerrain(flags);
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