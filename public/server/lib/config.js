import { tiers as _tiers, Drawing, WEARABLES, PetalTier, MobTier, PetalConfig, MobDrop, MobConfig, SUMMON_STATS, RARITY_TABLE } from "../../lib/protocol.js";
import { DROP_TABLES } from "./dropTables.js";
export const tiers = structuredClone(_tiers);
export { Drawing, WEARABLES, PetalTier, MobTier, PetalConfig, MobDrop, MobConfig };

// Florr-style mob wall collision: only a 1x1 world-unit square at the body
// center touches walls, so the effective collision radius is half a pixel.
// Line of sight uses the same center point so hits and visibility agree.
export const MOB_CENTER_RADIUS = .5;

export const HAILSTONE_EXTRA_DAMAGE = Array.from({ length: 30 }, (_, i) => 5 * 3 ** i);
export const HAILSTONE_MAX_DAMAGE = Array.from({ length: 30 }, (_, i) => 80 * 3 ** i);

// Armor reduction per Zinc rarity, in percent. Nerfed by 20% across the board
// from the previous values.
globalThis.ZINC_TABLE = {
    0: 0.4,
    1: 0.8,
    2: 1.2,
    3: 1.6,
    4: 2.4,
    5: 3.2,
    6: 4,
    7: 4.8,
    8: 5.6,
    9: 6.4,
    10: 7.2,
    11: 8,
    12: 10,
    13: 12,
    14: 14,
    15: 16,
    16: 18,
    17: 20,
    18: 22,
    19: 24,
    20: 26,
    21: 28,
    22: 30,
    23: 32,
    24: 34,
    25: 36,
    26: 38,
    27: 40,
    28: 44,
    29: 48
};

globalThis.DARK_SPINE_TABLE = {
    0: 0.01,
    1: 0.02,
    2: 0.03,
    3: 0.04,
    4: 0.05,
    5: 0.06,
    6: 0.07,
    7: 0.08,
    8: 0.09,
    9: 0.1,
    10: 0.12,
    11: 0.14,
    12: 0.16,
    13: 0.18,
    14: 0.2,
    15: 0.22,
    16: 0.24,
    17: 0.26,
    18: 0.28,
    19: 0.3,
    20: 0.32,
    21: 0.34,
    22: 0.36,
    23: 0.38,
    24: 0.4,
    25: 0.42,
    26: 0.44,
    27: 0.46,
    28: 0.48,
    29: 0.5
};

globalThis.SHADE_TIMEOUT_TABLE = {
    0: 0.5, 1: 1, 2: 1.2, 3: 1.4, 4: 1.6, 5: 2, 6: 2.3, 7: 2.6,
    8: 3, 9: 3.4, 10: 3.8, 11: 4, 12: 4.9, 13: 5.2, 14: 6, 15: 6.5,
    16: 7, 17: 7.5,
};

globalThis.DIAMOND_TABLE = {
    4: 0.05,
    5: 0.08,
    6: 0.12,
    7: 0.15,
    8: 0.18,
    9: 0.21,
    10: 0.24,
    11: 0.27,
    12: 0.30,
    13: 0.33,
    14: 0.36,
};

// Gemstones are Legendary+ (petal rarity 4 and up). Edit these tables only:
// the abilities and the descriptions are both built from them.
// Ruby steps: [mob rarity, summon rarity] = from that mob rarity upward.
const RUBY_TABLE = {
    4: { lifetime: 10, steps: [[2, 4], [6, 5]] },
    5: { lifetime: 11, steps: [[5, 5], [8, 6]] },
    6: { lifetime: 20, steps: [[6, 6], [11, 7]] },
    7: { lifetime: 40, steps: [[7, 7]] },
    8: { lifetime: 60, steps: [[8, 8]] },
    9: { lifetime: 70, steps: [[9, 9]] },
    10: { lifetime: 80, steps: [[10, 10]] },
    11: { lifetime: 90, steps: [[11, 11]] },
};

const EMERALD_TABLE = {
    4: { min: 3, max: 5 },
    5: { min: 4, max: 6 },
    6: { min: 5, max: 7 },
    7: { min: 6, max: 8 },
    8: { min: 7, max: 9 },
    9: { min: 8, max: 10 },
    10: { min: 9, max: 11 },
    11: { min: 10, max: 12 },
};

// duration in seconds
const URANIUM_TABLE = {
    4: { duration: 7, min: 2, max: 4 },
    5: { duration: 7.5, min: 3, max: 5 },
    6: { duration: 8, min: 4, max: 6 },
    7: { duration: 8.5, min: 5, max: 7 },
    8: { duration: 9, min: 6, max: 8 },
    9: { duration: 9.5, min: 7, max: 9 },
    10: { duration: 10, min: 8, max: 10 },
    11: { duration: 10.5, min: 9, max: 11 },
};

const CLOVER_TABLE = {
    2: 0.0001,
    3: 0.00025,
    4: 0.0005,
    5: 0.001,
    6: 0.005,
    7: 0.01,
    8: 0.0125,
    9: 0.0150,
    10: 0.0175,
    11: 0.02,
    12: 0.0225,
    13: 0.0250,
    14: 0.0275,
    15: 0.03,
    16: 0.0325,
    17: 0.0350,
    18: 0.0375,
    19: 0.04,
    20: 0.0425,
    21: 0.0450,
    22: 0.0475,
    23: 0.05,
    24: 0.0525,
    25: 0.0550,
    26: 0.0575,
    27: 0.06,
    28: 0.08,
    29: 0.1,
};

const HORN_TABLE = {
    5: { upTo: "Ultra", maxMobs: 10 },
    6: { upTo: "Ancient", maxMobs: 20 },
    7: { upTo: "Omega", maxMobs: 30 },
    8: { upTo: "Unique", maxMobs: 40 },
    9: { upTo: "Galaxium", maxMobs: 50 },
    10: { upTo: "Fictional", maxMobs: 70 },
    11: { upTo: "Chaos", maxMobs: 80 },
    12: { upTo: "Absiorcadinary", maxMobs: 100 },
    13: { upTo: "Nullified", maxMobs: 150 },
    14: { upTo: "Atlantical", maxMobs: 225 },
    15: { upTo: "Finalist", maxMobs: 300 },
    16: { upTo: "Improbable", maxMobs: 450 },
    17: { upTo: "Chronodynamic", maxMobs: 600 },
};

const CARD_SPEED_TABLE = [1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.05, 1.10, 1.15, 1.20, 1.25, 1.50, 2.00, 3.00, 4.00, 6.00, 8.00];

const GOLDEN_LEAF_RELOAD = { base: -5, step: -1 };
const DICE_CRIT = { chance: 0.10, multiplier: 10 };
const STARFISH_HEAL_BELOW = 0.7;
const RESIN_PACIFY_CHANCE = 0.0001;

const formatScaledNumber = value => {
    const units = [
        [1e15, "qd"], [1e12, "t"], [1e9, "b"], [1e6, "m"], [1e3, "k"]
    ];

    for (const [unit, suffix] of units) {
        if (Math.abs(value) >= unit) {
            return `${(value / unit).toFixed(2).replace(/\.?0+$/, "")}${suffix}`;
        }
    }

    return value.toFixed(2).replace(/\.?0+$/, "");
};

const freezeIndicatorDrawing = () => new Drawing()
    .addAction("beginPath").addAction("moveTo", -0.225, -0.675).addAction("lineTo", 0.225, -0.675).addAction("lineTo", 0.225, 0).addAction("lineTo", 0.625, 0).addAction("lineTo", 0, 0.675).addAction("lineTo", -0.625, 0).addAction("lineTo", -0.225, 0).addAction("closePath").addAction("fill", "#b1d8eb").addAction("stroke", "#65a4bd", 0.1, 0)

export const petalConfigs = [
    new PetalConfig("Basic", 22.5 * 1, 10, 10)
        .setDescription("A simple petal. Not too strong, not too weak."),
    new PetalConfig("Light", 22.5 * .3, 6.5, 24)
        .setMulti([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], 0)
        .setSize(.75)
        .setDescription("It's very light and recharges quickly, at the cost of damage."),
    new PetalConfig("Faster", 22.5 * .6, 12, 21)
        .setMulti([1, 1, 1, 1, 1, 1, 1, 3, 3, 3, 3, 3, 5, 5, 5, 5, 5, 5, 5, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], 1)
        .setSize(.75)
        .setExtraRadians(.01)
        .setDescription("This one makes your petals spin faster."),
    new PetalConfig("Heavy", 22.5 * 2, 250, 2.0)
        .setSize(1.25)
        .setDensity(2.5)
        .setDescription("A more chunky petal that hits harder but takes longer to recharge."),
    new PetalConfig("Stinger", 51.25, 1, 85 * 1.05 * 1.05)
        .setMulti([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], 1)
        .setDescription("A fragile petal that deals lots of damage."),
    new PetalConfig("Rice", 0, .5, 5)
        .setSize(1.25)
        .setDescription("A bit weak, but recharges instantly."),
    new PetalConfig("Rock", 22.5 * 2.5, 82, 53)
        .setSize(1.3)
        .setDescription("It's a rock, not much to say about it."),
    new PetalConfig("Cactus", 22.5 * 2, 24, 8)
        .setSize(1.25)
        .setExtraHealth(35)
        .setHuddles(1)
        .setDescription("A petal that gives you extra health. Pretty magical if you ask me."),
    new PetalConfig("Leaf", 22.5 * 1, 8, 6)
        .setSize(1.2)
        .setConstantHeal(5.5)
        .setDescription("A petal that heals you over time by the power of photosynthesis."),
    new PetalConfig("Wing", 28.125, 17, [17, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17, 20, 21, 22])
        .setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7], "Wing", 1)
        .setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7], 1, !0)
        .setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3])
        .setWingMovement(true)
        .setDescription("It comes and it goes."),
    new PetalConfig("Bone", 33.75, 15, 28)
        .setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 4, 4, 4, 4, 4, 4, 4, 6, 6, 6, 6], "Bone", 0)
        .setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 4, 4, 4, 4, 4, 4, 4, 6, 6, 6, 6], 1, !0)
        .setSize(1.6)
        .setArmor(14)
        .setDescription("A petal that reduces incoming damage."),
    new PetalConfig("Dirt", 22.5 * 1.5, 15, 15)
        .setSize(1.3)
        .setExtraHealth(55)
        .setSpeedMultiplier(.925)
        .setHuddles(1)
        .setDescription("The extra soil gives your flower more mass, but it does slow you down a bit..."),
    new PetalConfig("Magnolia", 22.5 * 1.5, 8, 8)
        .setConstantHeal(3)
        .setExtraHealth(20)
        .setSize(1.5)
        .setDescription("A purely magical petal that heals you over time while simultaneously making you tougher."),
    new PetalConfig("Corn", 22.5 * 5, 425, 2)
        .setSize(1.6)
        .setDescription("It's a piece of corn. They say ants like to snack on it."),
    new PetalConfig("Sand", 22.5 * .8, 5, 25)
        .setSize(.85)
        .setMulti([4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], 1)
        .setDescription("Some fine grains of sand. They recharge quickly and can pack a punch."),
    new PetalConfig("Orange", 22.5 * .75, 12.5, 7.5)
        .setMulti(3, true)
        .setDescription("A bunch of oranges. They're pretty juicy."),
    new PetalConfig("Missile", 7.5, 24, 58.5)
        .setLaunchable(.7, 45)
        .setAutoLock(Math.PI * .15)
        .setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3])
        .setDescription("You can actually shoot this one!"),
    new PetalConfig("Pea.projectile", 22.5 * 100, 3, 3)
        .setDescription("[object null object]"),
    new PetalConfig("Rose", 22.5 * 1.5, 5, 5)
        .setHealing(12.5)
        .setHuddles(1)
        .setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6], 1)
        .setDescription("Not great at combat, but it's healing properties are amazing."),
    new PetalConfig("Yin Yang", 22.5 * 1, 9, 11)
        .setYinYang(1)
        .setDescription("The mysterious petal of balance."),
    new PetalConfig("Pollen", 22.5 * .75, 13, 13)
        .setSize(.6)
        .setLaunchable(0, 75)
        .setMulti([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5], false)
        .setDescription("It makes you sneeze. Don't drop it!"),
    new PetalConfig("Honey", 22.5 * .5, 7.5, 7.5)
        .setSize(1.1)
        .setEnemySpeedMultiplier(.45, 5)
        .setDescription("It's sticky and will slow your enemies down."),
    new PetalConfig("Iris", 22.5, 30, [29, 29, 29, 29, 29, 29, 29, 29, 39, 39, 39, 39, 59, 59, 79, 79])
        .setSize([0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3])
        .setPoison(38.5, 5)
        .setDescription("Packs an unexpected punch in its secret weapon: poison."),
    new PetalConfig("Web", 22.5 * 2, 7, 7)
        .setDescription("Sticky!"),
    new PetalConfig("Web.projectile", 22.5 * 100, 1E5, 0)
        .setSize(30)
        .setEnemySpeedMultiplier(.334, .05)
        .setIgnoreWalls(1)
        .setDescription("[object null object]"),
    new PetalConfig("Third Eye", 0, 0, 0)
        .setExtraRange(.15)
        .setMulti(0, false)
        .setWearable(WEARABLES.THIRD_EYE)
        .setDescription("Through the eye of the beholder comes extra range."),
    new PetalConfig("Pincer", 28.5, 34.5, 64)
        .setSize(1.2)
        .setPoison(40, 5)
        .setEnemySpeedMultiplier(.6, 15)
        .setDescription("Poisonous, and it slows down your enemies. A perfect double whammy."),
    new PetalConfig("Beetle Egg", 45, 25, 1)
        .setSize(1.5)
        .setHuddles(1)
        .setDescription("Something might pop out of this!"),
    new PetalConfig("Antennae", 0, 0, 0)
        .setExtraVision(75)
        .setMulti(0, false)
        .setWearable(WEARABLES.ANTENNAE)
        .setDescription("These feelers give you some extra vision."),
    new PetalConfig("Peas", 22.5 * 1.5, 20, 17.5)
        .setSize(1.15)
        .setDescription("A pod of peas. They'll explode if you're not careful."),
    new PetalConfig("Stick", 22.5, 25, 1)
        .setSize(1.25)
        .setHuddles(1)
        .setPullBurst(750, [12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93, 96, 99])
        .setDescription("A bundle of sticks... I wonder what'll happen if you spin them around..."),
    new PetalConfig("Scorpion Missile.projectile", 2250, 0.0001, 0.0000005)
        .setPoison(0.0001, 5)
        .setIsProjectile()
        .setDescription("[object null object]"),
    new PetalConfig("Dahlia", 22.5 * .75, 5, 5)
        .setHealing(3)
        .setMulti([3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 8, 8], 1)
        .setSize(.5)
        .setHuddles(1)
        .setDescription("A very consistent trickle heal."),
    new PetalConfig("Primrose", 22.5 * 1, 12.5, 7.5)
        .setSize(1.3)
        .setHuddles(1)
        .setHealSpit(22.5 * 3, 125, 10)
        .setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6], 1)
        .setDescription("Said to be from a mystical covenant of witches who specialized in healing nature."),
    new PetalConfig("Fire Spellbook", 22.5 * 1.25, 15, 5)
        .setSize(1.2)
        .setPentagramAbility(22.5 * 4, 150, 10, {
            damage: 5,
            duration: 5
        }, {
            multiplier: .5,
            duration: 5
        })
        .setHuddles(1)
        .setDescription("A tome of ancient spells. It's said to be able to focus the power of a fallen Demon."),
    new PetalConfig("Deity", 0, 50, 50)
        .setSize(1.15)
        .setMulti(3, true)
        .setHealSpit(10, 1000, 5)
        .setConstantHeal(1000)
        .setExtraHealth(10000)
        .setEnemySpeedMultiplier(.1, 10)
        .setDamageReduction(.2)
        .setExtraRadians(.01)
        .setExtraRange(1.05)
        .setExtraVision(5)
        .setPoison(5, 10)
        .setSpeedMultiplier(1.05)
        .setWingMovement(1)
        .setLightning([5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10], 32 * 16, 128)
        .setDescription("A petal that channels the power of all that came before."),
    new PetalConfig("Lightning", 22.5, 1e-15, [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 17])
        .setLightning([3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 9], 16, 22)
        .setDescription("Shockingly shocking!"),
    new PetalConfig("Powder", 22.5 * .75, 3, 5)
        .setSize(1.65)
        .setSpeedMultiplier(1.03)
        .setHuddles(1)
        .setDescription("This special cocaine will make you go fast!"),
    new PetalConfig("Ant Egg", 56.25, 25, 1)
        .setSize(1.1)
        .setMulti(4, false)
        .setHuddles(1)
        .setDescription("A petal that spawns ants. They'll help you out!"),
    new PetalConfig("Yucca", 22.5 * 1.5, 8, 15.5)
        .setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7], "Yucca", 0)
        .setSize(1.2)
        .setConstantHeal(7.5, true)
        .setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7], 1)
        .setDescription("A strange leaf that heals you but only when you're in defensive mode."),
    new PetalConfig("Magnet", 22.5 * 2, 9, 6)
        .setSize(1.55)
        .setExtraPickupRange(125)
        .setHuddles(1)
        .setDescription("This petal's magnetic field will attract nearby items. Does not stack."),
    new PetalConfig("Amulet", 0, 0, 0)
        .setMulti(0, false)
        .setWearable(WEARABLES.AMULET)
        .setDamageReflection(.175, .275)
        .setDescription("What an oddity! It's said to reflect a portion of incoming conventional damage. Does not stack."),
    new PetalConfig("Jelly", 23, 9, 7)
        .setDensity(1.5)
        .setDescription("Super bouncy! Knocks all your enemies around."),
    new PetalConfig("Yggdrasil", 4000, Infinity, 0)
        .setDeathDefying(.15, .5)
        .setHuddles(1)
        .setPhases(1)
        .setDescription("The tree of life. If you were to die with this petal alive, you'd be revived with a portion of your health."),
    new PetalConfig("Glass", 22.5 * 2, 1e-15, 22)
        .setPhases(1)
        .setDescription("A shard of glass that phases through enemies."),
    new PetalConfig("Dandelion", 22.5 * 1, 10, 8)
        .setMulti(2, false)
        .setSize(1.4)
        .setLaunchable(.575, 35)
        .setEnemySpeedMultiplier(.65, 6)
        .setDescription("A paralyzing force."),
    new PetalConfig("Sponge", 22.5 * 1.5, 24, 0)
        .setSize(4 / 3)
        .setHuddles(1)
        .setAbsorbsDamage(35, [
            3 * 22.5, 3 * 22.5, 3 * 22.5,
            4 * 22.5, 4 * 22.5, 4 * 22.5,
            5 * 22.5, 5 * 22.5, 5 * 22.5,
            6 * 22.5, 7 * 22.5, 8 * 22.5
        ])
        .setDescription("It absorbs conventional damage done to your flower. If incoming damage is too great, you will suffer all of the damage the sponge has contained at once."),
    new PetalConfig("Pearl", 22.5 * 2, 23, 6.5)
        .setSize(2)
        .setPlaceDown(1)
        .setDescription("A pearl that can be placed on the ground. You can call it back to you at any time."),
    new PetalConfig("Shell", 22.5 * 1.5, 13, 6)
        .setSize(1.5)
        .setShield(12.5)
        .setHuddles(1)
        .setDescription("A shell that provides extra protection through a shield."),
    new PetalConfig("Bubble", 22.5 * .5, 1e-15, 1e-15)
        .setSize(1.3)
        .setBoost(
            [5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8, 10, 10, 11, 11, 12, 13, 14, 14, 15, 15, 20, 20, 25, 30, 30, 35].map(t => 2 * t | 0),
            [1, .9, .8, .7, .6, .5, .5, .4, .3, .2, .1, .1].map(t => 22.5 * t | 0)
        )
        .setDescription("It will boost you when you pop it."),
    new PetalConfig("Air", 0, 0, 0)
        .setMulti(0, false)
        .setWearable(WEARABLES.AIR)
        .setExtraSize(1.25)
        .setDescription("Literally nothing at all, but it puffs you up."),
    new PetalConfig("Starfish", 22.5 * 1.5, 9, 11)
        .setSize(1.4)
        .setConstantHeal(9, false, STARFISH_HEAL_BELOW)
    ,
    new PetalConfig("Fang", 22.5 * 1.25, 8, 10)
        .setSize(1.15)
        .setHealBack([.2, .25, .3, .35, .4, .45, .5, .55, .6, .65, .7, .75])
        .setDescription("The fang of a dangerous Leech. It will heal back the damage it causes."),
    new PetalConfig("Goo", 22.5 * 1.75, 10, 10)
        .setSize(1.3)
        .setPoison(2, 5)
        .setEnemySpeedMultiplier(.7, 5)
        .setLaunchable(1, 35)
        .setDescription("This sticky goo isn't good for you..."),
    new PetalConfig("Maggot Poo", 22.5 * 1, 5, 5.5)
        .setSize(1.3)
        .setDamageReflection(.05)
        .setLaunchable(0, 75)
        .setDescription("A steaming pile of shi- I mean, poo."),
    new PetalConfig("Lightbulb", 22.5 * 1, 10, 10)
        .setSize(1.4)
        .setAttractsAggro(1)
        .setHuddles(1)
        .setLighting(1)
        .setDescription("Mobs will prioritize your shiny bulb when in use. The priority increases with each rarity, and stacks with itself."),
    new PetalConfig("Battery", 22.5 * 2.25, 1e-15, 0)
        .setPhases(1)
        .setSize(1.34)
        .setLightning(4, 8 * 8, 5, [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], true)
        .setDescription("A battery that can release electric charges when its parent is hit."),
    new PetalConfig("Dust", 22.5 * .75, 32, 42)
        .setMulti(3, true)
        .setLaunchable(.7, 55)
        .setAutoLock(Math.PI * .15)
        .setDensity(1.000005)
        .setDescription("A cloud of dust that can be launched at enemies."),
    new PetalConfig("Armor", 0, 0, 0)
        .setMulti(0, false)
        .setWearable(WEARABLES.ARMOR)
        .setExtraHealth(-10)
        .setDamageReduction(.25)
        .setDescription("This petal greatly protects you, but at a cost..."),
    new PetalConfig("Wasp Missile.projectile", 22.5 * 100, 0.004, 0.000001)
        .setPoison(2, 8)
        .setIsProjectile()
        .setDescription("[object null object]"),
    new PetalConfig("Shrub", 22.5 * 1.5, 15, 6)
        .setFreezeResistance(25)
        .addCustomStat("#55aaff", "Extra Freeze Resistance", tier => tier.freezeThreshold)
        .setSize(1.2)
        .setExtraHealth(15)
        .setPoison(3, 2)
        .setDescription("Extra Freeze Resistance and Extra HP with a bonus: poison!"),
    new PetalConfig("projectile.grape", 22.5 * 100, 1, 4)
        .setPoison(.75, 6)
        .setDescription("[object null object]"),
    new PetalConfig("Grapes", 22.5 * 1.5, 15, 10)
        .setSize(1.15)
        .setPoison(7.5, 5)
        .setDescription("With an added bonus: Poison!"),
    new PetalConfig("Lantern", 22.5 * 2, 5, 5)
        .setHuddles(1)
        .setDescription("This fragile lantern shines so bright...")
        .setLighting(3),
    new PetalConfig("web.player.launched", 22.5 * 100, 1e5, 0)
        .setSize(30)
        .setEnemySpeedMultiplier(.334, .05)
        .setIgnoreWalls(1)
        .setDescription("[object null object]"),
    new PetalConfig("Branch", 22.5 * 3, 10, 10)
        .setSize(1.5)
        .setHuddles(1)
        .setMulti(2, false)
        .setDescription("A fragile branch from the Wilt."),
    new PetalConfig("Leech Egg", 45, 25, 1)
        .setSize(1.5)
        .setHuddles(1)
        .setDescription("Summons leeches to help protect you!"),
    new PetalConfig("Hornet Egg", 45, 25, 1)
        .setSize(1.5)
        .setMulti(2, false)
        .setHuddles(1)
        .setDescription("Hey wait a minute... This isn't a Beetle Egg!"),
    new PetalConfig("Candy", 22.5 * 1, 5, 5)
        .setSize(.9)
        .setMulti(5, true)
        .setDescription("Ooh, tasty!"),
    new PetalConfig("Claw", 22.5 * 2, .25, 8)
        .setExtraDamage(.75, 1, 7.5)
        .setDescription("Sharp against the strong, weak against the weak."),
    new PetalConfig("Bullet.projectile", 1000, 0.005, 0.00001)
        .setIsProjectile()
        .setDescription("[object null object]"),
    new PetalConfig("Square Egg", 45, 50, 1)
        .setSize(1.2)
        .setHuddles(1)
        .setDescription("This isn't from this world..."),
    new PetalConfig("Triangle Egg", 67.5, 100, 2)
        .setSize(1.5)
        .setHuddles(1)
        .setDescription("This isn't from this world..."),
    new PetalConfig("Pentagon Egg", 90, 200, 4)
        .setSize(1.8)
        .setHuddles(1)
        .setDescription("This isn't from this world..."),
    new PetalConfig("Dice", 20.5, 5, [17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 23, 23, 25]).setDiceAbility(DICE_CRIT.chance, DICE_CRIT.multiplier).setSize(1.5).setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 4, 1, 0).addAction("paint", "#FFFFFF", .2, .2).addAction("beginPath")
        .addAction("circle", 0, 0, 0).addAction("paint", "#FFFFFF", .275, .2).addAction("beginPath").addAction("circle", .4, 0, 0).addAction("paint", "#FFFFFF", .275, .2).addAction("beginPath").addAction("circle", 0, .4, 0).addAction("paint", "#FFFFFF", .275, .2).addAction("beginPath").addAction("circle", -.4, 0, 0).addAction("paint", "#FFFFFF", .275, .2).addAction("beginPath").addAction("circle", 0, -.4, 0).addAction("paint", "#FFFFFF", .275, .2)),
    new PetalConfig("Fire Sand", 22.5 * .8, 5, 50).setIcon(0.575, [4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], "Sand", 0).setSize(.85).setMulti([4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], 1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 7, 1, 0).addAction("closePath").addAction("paint", "#e86d48", .445, .2)
        ).setDescription("Some fine grains of sand on fire. They deal 2x damage than normal sand."),
    new PetalConfig("Cinderbrick", 22.5 * 2, 5, 128).setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8], "Cinderbrick", 0).setSize(1.05).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8], 1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 5, 1, .4, 0).addAction("paint", "#c9b48c", .225, .2).addAction("beginPath").addAction("dipPolygon", 5, .5, .4, 180 * Math.PI / 180).addAction("fill", "#b4a27e")
        ).setDescription("A really hard piece of rock."),
    new PetalConfig("Rare Cactus", 25, 40, 40).setIcon(1, 1, "Cactus", 0).setSize(1.25).setExtraHealth(175).setDrawing(new Drawing()
        .addAction("beginPath").addAction("dipPolygon", 9, 1, 3, 0).addAction("closePath").addAction("paint", "#e6d450", .2, .2).addAction("beginPath").addAction("dipPolygon", 8, .525, 3, 0).addAction("closePath").addAction("paint", "#ede084", .15, 0).addAction("beginPath").addAction("circle", 0, 0, .3).addAction("closePath").addAction("fill", "#f8f4d3")
    ).setDescription("This shiny cactus will give you 5x extra health than normal cactus and his sharp thorns will deal massive damage."),
    new PetalConfig("Scorpion Egg", 45, 25, 1).setIcon(1, 1, "Egg", 0).setSize(1.5).setHuddles(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("ellipse", 0, 0, .775, 1, 0).addAction("paint", "#c69a2d", .2, .2).addAction("beginPath").addAction("ellipse", 0, 0, .4, .6, 0).addAction("fill", "#b28a28")
        ).setDescription("Where did you get this?"),
    new PetalConfig("Jellyfish Egg", 45, 25, 1).setIcon(1, 1, "Egg", 0).setSize(1.5).setHuddles(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("ellipse", 0, 0, .775, 1, 0).addAction("opacity", .4).addAction("fill", "#ffffff").addAction("opacity", .6).addAction("stroke", "#ffffff", .2, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0).addAction("circle", -.175, .4, .275).addAction("moveTo", 0, 0).addAction("circle", .3, 0, .225).addAction("moveTo", 0, 0).addAction("circle", -.25, -.25, .175).addAction("moveTo", 0, 0).addAction("circle", .125, -.55, .13).addAction("fill", "#ffffff").addAction("closePath")
        ).setDescription(["May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "May be op idk.", "Dude how"]),
    new PetalConfig("Ruby", 22.5, 5, 17.5).setSize(1.5)

        .setDrawing(new Drawing().addAction("rotate", 45).addAction("beginPath").addAction("polygon", 3, 1, 0).addAction("paint", "#e85a5a", .3, .2).addAction("dipPolygon", 3, .3, 1.1, 0).addAction("fill", "#f3acac").addAction("closePath")
        ),
    new PetalConfig("Emerald", 675, 1, 0.01).setSize(1.5)
        .setEmeraldAbility(30000, 10)

        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 5, 1, 0).addAction("paint", "#76de82", .3, .2).addAction("dipPolygon", 5, .4, 10, 0).addAction("fill", "#baeec0").addAction("closePath")
        ),
    new PetalConfig("Diamond", 60, 1, 9).setSize(1.5)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 4, 1, 0).addAction("paint", "#78cdff", .3, .2).addAction("dipPolygon", 4, .4, 7.2, 0).addAction("fill", "#bbe6ff").addAction("closePath")
        ),
    new PetalConfig("Coin", 30, 5, 16.85).setSize(1.5)
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("circle", 0, 0, 1).addAction("fill", "#C69B2E").addAction("stroke", "#F5bF39", .2, 0).addAction("beginPath").addAction("arc", 0, 0, .4, Math.PI / 4, Math.PI * 1.8).addAction("stroke", "#FFE783", .25, 0).addAction("beginPath").addAction("line", .05, .4, -.1, .6).addAction("line", -.05, -.4, .1, -.6).addAction("stroke", "#FFE783", .2, 0).addAction("closePath")
        ).setDescription("Coin."),
    new PetalConfig("Blood Light", 22.5 * .3, 20, 82).setIcon(.6, [1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 15], "Light", 0).setBloodLight(0.01).setMulti([1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 15], 0, true)
        .setDrawing(new Drawing().addAction("beginPath").addAction("circle", 0, 0, 1).addAction("closePath").addAction("paint", "#a82f2f", .4, .2)
        ),
    new PetalConfig("Fire Missile", 15.5, 6, 150.5).setIcon(1, 1, "Missile", -45).setLaunchable(.7, 45).setAutoLock(Math.PI * .15).setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3]).setPoison(44.5, 5).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8], 0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 1 * .8, 0).addAction("lineTo", -.9 * .8, -.667 * .8).addAction("lineTo", -.9 * .8, .667 * .8).addAction("closePath").addAction("paint", "#862100", .6, 0)
        ).setDescription("You can actually shoot this one and now with an extra ingredient: poison!"),
    new PetalConfig("Shovel", 30, 1, 1).setIcon(.8, 1, "Shovel", -45)
        .setDrawing(new Drawing().addAction("beginPath").addAction("line", -.65, 0, 1, 0).addAction("stroke", "#614c39", .225, 0).addAction("beginPath").addAction("moveTo", .6, .65).addAction("lineTo", .6, -.65).addAction("lineTo", 1.35, -.55).addAction("lineTo", 1.7, -.15).addAction("lineTo", 1.7, .15).addAction("lineTo", 1.35, .55).addAction("lineTo", .6, .65).addAction("closePath").addAction("paint", "#c7ccd1", .225, .2).addAction("beginPath").addAction("moveTo", .6, -.1).addAction("lineTo", 1.2, 0).addAction("lineTo", .6, .1).addAction("closePath").addAction("fill", "#9fa3a7").addAction("beginPath").addAction("moveTo", -1.2, .35).addAction("lineTo", -1, .35).addAction("quadraticCurveTo", -.35, 0, -1, -.35).addAction("lineTo", -1.2, -.35).addAction("closePath").addAction("stroke", "#4a3f35", .252, 0)
        ).setDescription("Lets you pass through mobs for a short time. Note: Renders kind of broken and buggy but main logic actually works."),
    new PetalConfig("Blood Leaf", 12.5, 18, 65.5).setSize(2).setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7], "Blood Leaf", 0).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7], 1)
        .setTierMinimumMobRarityForBloodLeafDamage(0, 0)
        .setTierMinimumMobRarityForBloodLeafDamage(1, 0)
        .setTierMinimumMobRarityForBloodLeafDamage(2, 0)
        .setTierMinimumMobRarityForBloodLeafDamage(3, 0)
        .setTierMinimumMobRarityForBloodLeafDamage(4, 1)
        .setTierMinimumMobRarityForBloodLeafDamage(5, 2)
        .setTierMinimumMobRarityForBloodLeafDamage(6, 3)
        .setTierMinimumMobRarityForBloodLeafDamage(7, 5)
        .setTierMinimumMobRarityForBloodLeafDamage(8, 7)
        .setTierMinimumMobRarityForBloodLeafDamage(9, 9)
        .setTierMinimumMobRarityForBloodLeafDamage(10, 10)
        .setTierMinimumMobRarityForBloodLeafDamage(11, 11)
        .setTierMinimumMobRarityForBloodLeafDamage(12, 13)
        .setTierMinimumMobRarityForBloodLeafDamage(13, 14)
        .setTierMinimumMobRarityForBloodLeafDamage(14, 16)
        .setTierMinimumMobRarityForBloodLeafDamage(15, 18)
        .setTierMinimumMobRarityForBloodLeafDamage(16, 20)
        .setTierMinimumMobRarityForBloodLeafDamage(17, 22)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -.531, .801).addAction("lineTo", -.634, .534).addAction("lineTo", -.688, .286).addAction("lineTo", -.692, .057).addAction("lineTo", -.647, -.153).addAction("lineTo", -.552, -.343).addAction("lineTo", -.408, -.514).addAction("lineTo", -.214, -.665).addAction("lineTo", .030, -.798).addAction("lineTo", .323, -.911).addAction("lineTo", .666, -1.005).addAction("lineTo", .713, -.653).addAction("lineTo", .723, -.338).addAction("lineTo", .696, -.062).addAction("lineTo", .586, .280).addAction("lineTo", .393, .537).addAction("lineTo", .116, .707).addAction("lineTo", -.245, .792).addAction("lineTo", -.531, .801).addAction("paint", "#e03f3f", .2, .2).addAction("closePath").addAction("beginPath").addAction("moveTo", -.558, .842).addAction("lineTo", -.727, 1.096).addAction("stroke", "#e03f3f", .2, .2).addAction("closePath").addAction("beginPath").addAction("moveTo", -.272, .410).addAction("lineTo", -.221, .302).addAction("lineTo", -.167, .198).addAction("lineTo", -.110, .095).addAction("lineTo", -.051, -.005).addAction("lineTo", .012, -.102).addAction("lineTo", .077, -.197).addAction("lineTo", .145, -.289).addAction("lineTo", .215, -.379).addAction("lineTo", .289, -.466).addAction("lineTo", .365, -.551).addAction("stroke", "#e03f3f", .2, .2).addAction("closePath")
        ).setDescription("Each kill with this petal equipped gives extra damage bonus, resets when dying. Check /petalinfo [rarity] bloodleaf"),
    new PetalConfig("Shiny Wing", 7.125, 22, 34).setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7], "Wing", 0).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7], 1, true).setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3]).setWingMovement(true).setSize(2.4)
        .setDrawing(new Drawing().addAction("rotate", 45).addAction("beginPath").addAction("arc", 0, 0, 1, -0.63, 3.7699111843077517).addAction("quadraticCurveTo", 0, .6, .77, -.63).addAction("closePath").addAction("paint", "#fff991", .2, .2)).setDescription("It comes and it goes, bonus damage depending on how fast its going, check /petalinfo [rarity] shinywing"),
    new PetalConfig("Uranium", 225, 1, 9)
        .setSize(1.5)

        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 6, 1, 0).addAction("paint", "#76de7f", .3, .2).addAction("dipPolygon", 6, .4, 10, 0).addAction("fill", "#acecb4").addAction("closePath"))
    ,
    new PetalConfig("Clover", 52, 11, 11)

        .setDrawing(new Drawing().addAction("rotate", 15).addAction("beginPath").addAction("moveTo", 0, 0).addAction("quadraticCurveTo", .825, -.56, 1, -.225).addAction("quadraticCurveTo", 1.105, 0, 1, .225).addAction("quadraticCurveTo", .825, .56, 0, 0).addAction("rotate", 360 / 6).addAction("moveTo", 0, 0).addAction("quadraticCurveTo", .825, -.56, 1, -.225).addAction("quadraticCurveTo", 1.105, 0, 1, .225).addAction("quadraticCurveTo", .825, .56, 0, 0).addAction("rotate", 360 / 6).addAction("moveTo", 0, 0).addAction("quadraticCurveTo", .825, -.56, 1, -.225).addAction("quadraticCurveTo", 1.105, 0, 1, .225).addAction("quadraticCurveTo", .825, .56, 0, 0).addAction("rotate", 360 / 6).addAction("moveTo", 0, 0).addAction("quadraticCurveTo", .825, -.56, 1, -.225).addAction("quadraticCurveTo", 1.105, 0, 1, .225).addAction("quadraticCurveTo", .825, .56, 0, 0).addAction("rotate", 360 / 6).addAction("moveTo", 0, 0).addAction("quadraticCurveTo", .825, -.56, 1, -.225).addAction("quadraticCurveTo", 1.105, 0, 1, .225).addAction("quadraticCurveTo", .825, .56, 0, 0).addAction("rotate", 360 / 6).addAction("moveTo", 0, 0).addAction("quadraticCurveTo", .825, -.56, 1, -.225).addAction("quadraticCurveTo", 1.105, 0, 1, .225).addAction("quadraticCurveTo", .825, .56, 0, 0).addAction("rotate", 360 / 6).addAction("paint", "#3AB54A", .225, .2).addAction("closePath")
        ),
    new PetalConfig("Rock.projectile", 2250, 0.0001, 0.0000005)
        .setIsProjectile()
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("polygon", 5, 1, 3.2)
            .addAction("fill", "#707070")
            .addAction("stroke", "#525252", 0.2, 0)
            .addAction("closePath")
        ).setDescription("[object null object]"),
    new PetalConfig("Pomegranate", 10.125, 6, [44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 54]).setIcon(.85, 1, "Pomegranate", -45).setSize(1.25).setPomegranate(0.005)
        .setDrawing(new Drawing().addAction("beginPath").addAction("circle", .75, 0, .75).addAction("paint", "#e52669", .25, .2).addAction("beginPath").addAction("circle", 0, .75, .75).addAction("paint", "#e52669", .25, .2).addAction("beginPath").addAction("circle", -.75, 0, .75).addAction("paint", "#e52669", .25, .2).addAction("beginPath").addAction("circle", 0, -.75, .75).addAction("paint", "#e52669", .25, .2)
        ).setDescription("A deadly 4 in 1 deal. Deals self damage. Check /petalinfo [rarity] pomegranate"),
    new PetalConfig("projectile.pomegranate", 2250, 6, [44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 54]).setPomegranate(0.005).setWallBounces(3)
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("circle", 0, 0, 0.80)
            .addAction("fill", "#cf235f")
            .addAction("closePath")
            .addAction("beginPath")
            .addAction("circle", 0, 0, 0.50)
            .addAction("fill", "#ff2b75")
            .addAction("closePath")
        ).setDescription("[object null object]"),
    new PetalConfig("ӇЄҲƛƓƠƝ", 225, 6, 44)
        .setDrawing(new Drawing()
            .addAction("opacity", 1)
            .addAction("beginPath")
            .addAction("polygon", 6, 1.1, 1)
            .addAction("fill", "#c73626")
            .addAction("stroke", "#853d35", 0.2, 0)
            .addAction("closePath")
            .addAction("beginPath")
            .addAction("opacity", 0.5)
            .addAction("polygon", 6, 1.2, 1)
            .addAction("fill", "#c73626")
            .addAction("stroke", "#853d35", 0.2, 0)
            .addAction("closePath")
        ).setDescription("ƬƦƠƤӇƳ ƤЄƬƛԼ."),
    new PetalConfig("Fiberglass", 25, 6, 58).setPhases(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 7, 1, -1, 0).addAction("paint", "#a7b9d1", .225, .2).addAction("beginPath").addAction("dipPolygon", 7, .5, -1, 180 * Math.PI / 180).addAction("fill", "#bdcadc").addAction("rotate", 20).addAction("beginPath").addAction("circle", 0.4, 0, .275).addAction("fill", "#bdcadc").addAction("rotate", 125).addAction("beginPath").addAction("circle", 0.4, 0, .25).addAction("fill", "#bdcadc").addAction("rotate", 125).addAction("beginPath").addAction("circle", 0.4, 0, .3).addAction("fill", "#bdcadc").addAction("beginPath").addAction("dipPolygon", 12, .6, 7, 0).addAction("fill", "#bdcadc")
        ).setDescription("Glass + Peas = Fiber?"),
    new PetalConfig("Fiberglass.projectile", 25, 6, 58)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 7, 1, .8, 0).addAction("paint", "#a7b9d1", .225, .2).addAction("beginPath").addAction("dipPolygon", 10, .6, 5, 0).addAction("fill", "#bdcadc").addAction("beginPath").addAction("dipPolygon", 10, .25, -5, 0).addAction("fill", "#a7b9d1")
        ).setDescription("[object null object]"),
    new PetalConfig("Resin", 185, 6, 30).setSize(1.1).setEnemySpeedMultiplier(.45, 5)
        .setDrawing(new Drawing().addAction("opacity", .45).addAction("beginPath").addAction("dipPolygon", 5, 1, -1.3, 0).addAction("fill", "#fcebff").addAction("opacity", 1).addAction("stroke", "#fcebff", .2, 0).addAction("opacity", .6).addAction("beginPath").addAction("dipPolygon", 5, .45, -1.6, Math.PI).addAction("fill", "#fcebff")
        ),
    new PetalConfig("Resin.projectile", 2250, 1e5, 15).setSize(35).setEnemySpeedMultiplier(.334, .05).setIgnoreWalls(1).setPacifyAbility(RESIN_PACIFY_CHANCE)
        .setDrawing(new Drawing().addAction("opacity", .45).addAction("beginPath").addAction("dipPolygon", 5, 1, -1.3, 0).addAction("fill", "#fcebff").addAction("opacity", 1).addAction("stroke", "#fcebff", .2, 0).addAction("opacity", .6).addAction("beginPath").addAction("dipPolygon", 5, .45, -1.6, Math.PI).addAction("fill", "#fcebff")
        ).setDescription("[object null object]"),
    new PetalConfig("Thorn", 25, 88, [60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 74.275, 60, 60, 60, 114]).setSize(1.1).setIcon(1, 1, "Thorn", -45).setLaunchable(.7, 45).setAutoLock(Math.PI * .15).setSize(1.35)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 1 * .8, 0).addAction("lineTo", -.9 * .8, -.667 * .8).addAction("lineTo", -.9 * .8, .667 * .8).addAction("closePath").addAction("paint", "#91775a", .6, 0)
        ).setDescription("Spiky."),
    new PetalConfig("Thorn.projectile", 25, 0.000055, 0.00000055).setSize(1.35)
        .setIsProjectile()
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 1 * .8, 0).addAction("lineTo", -.9 * .8, -.667 * .8).addAction("lineTo", -.9 * .8, .667 * .8).addAction("closePath").addAction("paint", "#91775a", .6, 0)
        ).setDescription("[object null object]"),
    new PetalConfig("Lilypad", 225, 6, 44)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, 0).addAction("arc", 0, 0, 1, Math.PI * 1 / 4, Math.PI * 2).addAction("lineTo", 0, 0).addAction("paint", "#3AB54A", .2, .2)
        ).setDescription("It heals your summons somehow."),
    new PetalConfig("Lilypad.aura", 225, 6, 44).setSummonHealing(0.00001)
        .setDrawing(new Drawing().addAction("opacity", 0).addAction("beginPath").addAction("moveTo", 0, 0).addAction("arc", 0, 0, 1, Math.PI * 1 / 4, Math.PI * 2).addAction("lineTo", 0, 0).addAction("paint", "#3AB54A", .2, .2).addAction("opacity", 1)
        ).setDescription("[object null object]"),
    new PetalConfig("Dune", 22.5 * 3, 100, 78).setSize(4).setPlaceDown(1)
        .setDrawing(new Drawing().addAction("rotate", 15).addAction("beginPath").addAction("dipPolygon", 3, 1, -1, 0).addAction("paint", "#d4c6a5", .2, .2).addAction("dipPolygon", 3, .7, -1, 0).addAction("fill", "#ecdcb8")
        ).setDescription("Kaboom."),
    new PetalConfig("Lens", 112.5, 2500, 44).setSize(3.6).setDown(1).setPetalAttractsAggro(1)
        .setDrawing(new Drawing().addAction("rotate", -45).addAction("opacity", .7).addAction("beginPath").addAction("moveTo", .95, .275).addAction("lineTo", .95, -.275).addAction("lineTo", -.95, -.275).addAction("lineTo", -.95, .275).addAction("fill", "#FFFFFF").addAction("opacity", .35).addAction("beginPath").addAction("circle", 0, 0, 1).addAction("fill", "#FFFFFF").addAction("opacity", 1).addAction("stroke", "#FFFFFF", .2, 0)
        ).setDescription("Lures mobs to this petal until destroyed, can be placed down too."),
    new PetalConfig("Salt", 32.5, 11, 0).setSize(1.2).setInvulnerable().setPhases(1).setBodyDamageBonus(150.5 / 4)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 7, 1, 0).addAction("paint", "#FFFFFF", .25, .2)
        ).setDescription("Increases your body contact damage, stacks"),
    new PetalConfig("Rubber", 15, 95, 1.1).setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5], "Rubber", 0).setSize(1.55).setAttractsLightning(1).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5], 0).setDescription("Attracts lightning. Does not stack.")
        .setDrawing(new Drawing().addAction("rotate", -15).addAction("beginPath").addAction("dipPolygon", 4, 1, 0, 0).addAction("paint", "#ebeef5", .2, .2).addAction("beginPath").addAction("dipPolygon", 4, .5, Math.PI, 0).addAction("fill", "#ffffff")
        ),
    new PetalConfig("Amulet of Fire", 22.5 * 100000, 95, 1.1).setIcon(1, 1, "Amulet", 0).setSize(1.55).setDescription("A primordial relic forged in the heart of an everlasting flame. Though its dormant fury still burns within, the relentless cold of the tundra suppresses its power, preventing its bearer from unleashing the inferno within. Perhaps only in warmer lands can its true potential be awakened.")
        .setDrawing(new Drawing().addAction("rotate", 45).addAction("beginPath").addAction("polygon", 3, 1.1, 0).addAction("paint", "#f4c952", .3, .2).addAction("closePath").addAction("beginPath").addAction("polygon", 3, .4, 0).addAction("paint", "#707070", .1, .2).addAction("closePath")
        ),
    new PetalConfig("fire.aura", 15, 9000, [520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 5200, 1200]).setSize(0.25).setDescription("[object null object]")
        .setDrawing(new Drawing().addAction("beginPath").addAction("opacity", 0.3).addAction("circle", 0, 0, 1).addAction("paint", "#fc4503", .1, .2).addAction("opacity", 1).addAction("closePath")
        ),
    new PetalConfig("Shade", 105, 95, 1.1).setSize(0.85)
        .setDrawing(new Drawing().addAction("opacity", .3).addAction("beginPath").addAction("dipPolygon", 5, 1, -0.825, 0).addAction("fill", "#000000").addAction("beginPath").addAction("dipPolygon", 5, .5, -0.825, 0).addAction("fill", "#000000")
        ),
    new PetalConfig("Amulet of Grace", 225, 1.1, 1.1).setIcon(1, 1, "Amulet", 0).setSize(1.1).setDescription("A rare relic believed to have the power of delaying the inevitable, costing more mana if the wave is higher. Only works in Waves. Check /waveinfo on wave state timeout.")
        .setDrawing(new Drawing().addAction("rotate", 25).addAction("beginPath").addAction("polygon", 5, 1.1, 0).addAction("paint", "#f4c952", .3, .2).addAction("closePath").addAction("beginPath").addAction("polygon", 5, .52, 0).addAction("paint", "#ffb6c1", .31, .1).addAction("closePath")
        ),
    new PetalConfig("Compass", 22, 1.1, 1.1).setIcon(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 5, 5, 5, 8, 8, 8, 8, 10, 10, 10, 14, 14, 14, 16], "Compass", 0).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 5, 5, 5, 8, 8, 8, 8, 10, 10, 10, 14, 14, 14, 16], 1).setSize(0.75).setDescription("Broadcasts the color of the highest rarity due to spawn in a wave. Only works in Waves.")
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("circle", 0, 0, 1.0).addAction("paint", "#d7d7d7", 0.08, 0.15).addAction("closePath").addAction("beginPath").addAction("circle", 0, 0, 0.82).addAction("fill", "#4fa3df").addAction("closePath")
            .addAction("beginPath").addAction("moveTo", 0.9599999785423279, 0).addAction("lineTo", 0.9599999785423279, 0).addAction("fill", "#d7d7d7").addAction("closePath").addAction("beginPath").addAction("moveTo", 0.7999999821186066, 0).addAction("lineTo", 0.7999999821186066, 0).addAction("fill", "#4fa3df").addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0).addAction("lineTo", -0.17999999597668648, -0.17999999597668648).addAction("lineTo", -0.6999999843537807, 0.6999999843537807).addAction("lineTo", 0.17999999597668648, 0.17999999597668648).addAction("lineTo", 0, 0).addAction("fill", "#ffffff").addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0).addAction("lineTo", 0.17999999597668648, 0.17999999597668648).addAction("lineTo", 0.6999999843537807, -0.6999999843537807).addAction("lineTo", -0.17999999597668648, -0.17999999597668648).addAction("lineTo", 0, 0).addAction("fill", "#e74c3c").addAction("closePath").addAction("beginPath").addAction("moveTo", 0.09999999776482582, 0).addAction("lineTo", 0.09999999776482582, 0).addAction("fill", "#bfbfbf").addAction("closePath")
            .addAction("circle", 0, 0, 0.12)
            .addAction("fill", "#bcbcbc")
        ),
    new PetalConfig("fire.projectile", 15, 0.0005, 0.000005).setSize(0.25).setIsProjectile().setDescription("[object null object]")
        .setDrawing(new Drawing().addAction("beginPath").addAction("opacity", 0.3).addAction("circle", 0, 0, 1).addAction("paint", "#fc4503", .1, .2).addAction("opacity", 1).addAction("closePath")
        ),
    new PetalConfig("Horn", 92, 1.1, 1.1).setSize(1.1)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("beginPath").addAction("moveTo", 1.16, -0.83).addAction("lineTo", 0.54, -0.37).addAction("lineTo", -0.16, -0.23).addAction("lineTo", -0.86, -0.53).addAction("lineTo", -1.38, -0.99).addAction("lineTo", -1.23, -0.3).addAction("lineTo", -0.76, 0.22).addAction("lineTo", -0.18, 0.64).addAction("lineTo", 0.52, 0.72).addAction("lineTo", 1.28, 0.37).addAction("fill", "#af997e").addAction("closePath").addAction("beginPath").addAction("moveTo", -1.38, -0.99).addAction("lineTo", -0.91, -0.33).addAction("stroke", "#bdab95", 0.15, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -0.91, -0.33).addAction("lineTo", -0.27, 0.03).addAction("stroke", "#bdab95", 0.16, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -0.27, 0.03).addAction("lineTo", 0.33, -0.03).addAction("stroke", "#bdab95", 0.18, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0.33, -0.03).addAction("lineTo", 1, -0.37).addAction("stroke", "#bdab95", 0.2, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 1.16, -0.83).addAction("quadraticCurveTo", 0.69, -0.15, 1.28, 0.37).addAction("quadraticCurveTo", 1.67, -0.29, 1.16, -0.83).addAction("fill", "#706150").addAction("stroke", "#8f7d67", 0.15, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -0.86, -0.53).addAction("quadraticCurveTo", -1.01, -0.26, -0.76, 0.22).addAction("moveTo", -0.16, -0.23).addAction("quadraticCurveTo", -0.53, 0.15, -0.18, 0.64).addAction("moveTo", 0.54, -0.37).addAction("quadraticCurveTo", 0.17, 0.25, 0.52, 0.72).addAction("stroke", "#8f7d67", 0.15, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 1.16, -0.83).addAction("lineTo", 0.54, -0.37).addAction("lineTo", -0.16, -0.23).addAction("lineTo", -0.86, -0.53).addAction("lineTo", -1.38, -0.99).addAction("lineTo", -1.23, -0.3).addAction("lineTo", -0.76, 0.22).addAction("lineTo", -0.18, 0.64).addAction("lineTo", 0.52, 0.72).addAction("lineTo", 1.28, 0.37).addAction("stroke", "#8f7d67", 0.15, 0).addAction("closePath")
        ),
    new PetalConfig("Card", 22, 1.1, 1.1).setSize(1.1)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("rect", -1.2, -0.8, 2.4, 1.6).addAction("fill", "#ffffff").addAction("closePath").addAction("beginPath").addAction("moveTo", -1.1, 0.35).addAction("lineTo", 1.1, 0.35).addAction("stroke", "#202020", 0.3, 0).addAction("closePath").addAction("beginPath").addAction("rect", -1.2, -0.8, 2.4, 1.6).addAction("stroke", "#cfcfcf", 0.3, 0).addAction("closePath").addAction("beginPath").addAction("rect", -0.9, -0.45, 0.8, 0.5).addAction("fill", "#d4af37").addAction("closePath").addAction("beginPath").addAction("circle", 0.4, -0.2, 0.25).addAction("fill", "#ff9500").addAction("beginPath").addAction("circle", 0.7, -0.2, 0.25).addAction("closePath").addAction("fill", "#ff1500").addAction("closePath")
        ),
    new PetalConfig("Golden Leaf", 12.5, 18, 35.5).setSize(2).setIcon(1, 1, "Leaf", 0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -.531, .801).addAction("lineTo", -.634, .534).addAction("lineTo", -.688, .286).addAction("lineTo", -.692, .057).addAction("lineTo", -.647, -.153).addAction("lineTo", -.552, -.343).addAction("lineTo", -.408, -.514).addAction("lineTo", -.214, -.665).addAction("lineTo", .030, -.798).addAction("lineTo", .323, -.911).addAction("lineTo", .666, -1.005).addAction("lineTo", .713, -.653).addAction("lineTo", .723, -.338).addAction("lineTo", .696, -.062).addAction("lineTo", .586, .280).addAction("lineTo", .393, .537).addAction("lineTo", .116, .707).addAction("lineTo", -.245, .792).addAction("lineTo", -.531, .801).addAction("paint", "#d9a62e", .2, .2).addAction("closePath").addAction("beginPath").addAction("moveTo", -.558, .842).addAction("lineTo", -.727, 1.096).addAction("stroke", "#d9a62e", .2, .2).addAction("closePath").addAction("beginPath").addAction("moveTo", -.272, .410).addAction("lineTo", -.221, .302).addAction("lineTo", -.167, .198).addAction("lineTo", -.110, .095).addAction("lineTo", -.051, -.005).addAction("lineTo", .012, -.102).addAction("lineTo", .077, -.197).addAction("lineTo", .145, -.289).addAction("lineTo", .215, -.379).addAction("lineTo", .289, -.466).addAction("lineTo", .365, -.551).addAction("stroke", "#d9a62e", .2, .2).addAction("closePath")
        ).setReloadReduction(GOLDEN_LEAF_RELOAD.base, GOLDEN_LEAF_RELOAD.step),

    new PetalConfig("Zinc", 22.5 * 100, 1, 4)
        .setSize(1.2)
        .setZincAbility()
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("moveTo", -0.49, -1.32)
            .addAction("lineTo", 0.49, -1.03)
            .addAction("lineTo", 1.13, -0.07)
            .addAction("lineTo", 0.09, 1.33)
            .addAction("lineTo", -1.14, 0.47)
            .addAction("closePath")
            .addAction("fill", "#97b3c9")
            .addAction("stroke", "#728ca1", 0.085, 0)

            .addAction("beginPath")
            .addAction("moveTo", -0.48, -1.22)
            .addAction("lineTo", 0.43, -0.95)
            .addAction("lineTo", 1.03, -0.07)
            .addAction("lineTo", 0.08, 1.24)
            .addAction("lineTo", -1.05, 0.44)
            .addAction("closePath")
            .addAction("fill", "#97b3c9")

            .addAction("beginPath")
            .addAction("moveTo", -0.18, -1.22)
            .addAction("lineTo", -0.03, -1.18)
            .addAction("lineTo", -0.88, 0.15)
            .addAction("lineTo", -0.95, 0.09)
            .addAction("closePath")
            .addAction("fill", "#c3d8ea")

            .addAction("beginPath")
            .addAction("moveTo", 0.30, -0.99)
            .addAction("lineTo", 0.43, -0.95)
            .addAction("lineTo", -0.33, 0.57)
            .addAction("lineTo", -0.62, 0.37)
            .addAction("closePath")
            .addAction("fill", "#b4cbdc")

            .addAction("beginPath")
            .addAction("moveTo", 0.69, -0.85)
            .addAction("lineTo", 0.88, -0.77)
            .addAction("lineTo", 0.08, 1.24)
            .addAction("lineTo", -0.21, 1.01)
            .addAction("closePath")
            .addAction("fill", "#a9c2d5")

            .addAction("beginPath")
            .addAction("moveTo", -0.49, -1.32)
            .addAction("lineTo", 0.49, -1.03)
            .addAction("lineTo", 1.13, -0.07)
            .addAction("lineTo", 0.09, 1.33)
            .addAction("lineTo", -1.14, 0.47)
            .addAction("closePath")
            .addAction("stroke", "#728ca1", 0.085, 0))
        .setDescription("Weakens the armor of mobs for your squad. Does not stack with itself."),

    new PetalConfig("Dark Spine", 22.5 * 100, 1, 3)
        .setSize(1.2)
        .setDarkSpineAbility()
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("moveTo", 0, -1.32)
            .addAction("bezierCurveTo", -0.12, -0.85, -0.75, -0.35, -0.85, 0.20)
            .addAction("bezierCurveTo", -0.95, 0.70, -0.35, 1.15, 0, 1.32)
            .addAction("bezierCurveTo", 0.35, 1.15, 0.95, 0.70, 0.85, 0.20)
            .addAction("bezierCurveTo", 0.75, -0.35, 0.12, -0.85, 0, -1.32)
            .addAction("closePath")
            .addAction("fill", "#292631")
            .addAction("stroke", "#17151e", 0.085, 0)

            .addAction("beginPath")
            .addAction("moveTo", -0.08, -1.12)
            .addAction("bezierCurveTo", -0.28, -0.55, -0.68, -0.10, -0.62, 0.40)
            .addAction("lineTo", -0.35, 0.85)
            .addAction("bezierCurveTo", -0.45, 0.30, -0.16, -0.40, -0.08, -1.12)
            .addAction("closePath")
            .addAction("fill", "#484250")

            .addAction("beginPath")
            .addAction("moveTo", 0.08, -1.12)
            .addAction("bezierCurveTo", 0.28, -0.55, 0.68, -0.10, 0.62, 0.40)
            .addAction("lineTo", 0.35, 0.85)
            .addAction("bezierCurveTo", 0.45, 0.30, 0.16, -0.40, 0.08, -1.12)
            .addAction("closePath")
            .addAction("fill", "#393441")

            .addAction("beginPath")
            .addAction("moveTo", 0, -1.18)
            .addAction("bezierCurveTo", 0.10, -0.55, 0.20, 0.10, 0, 0.95)
            .addAction("bezierCurveTo", -0.20, 0.10, -0.10, -0.55, 0, -1.18)
            .addAction("closePath")
            .addAction("fill", "#625969"))
        .setDescription("With centuries of evolution, this petal carries a deadly omen."),

    new PetalConfig("Copper", 22.5 * 3, 54, 48)
        .setSize(1.2)
        .setCopperAbility()
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("moveTo", 1.29, 0.10)
            .addAction("lineTo", -0.04, 1.32)
            .addAction("lineTo", -1.10, 0.33)
            .addAction("lineTo", -1.29, -1.12)
            .addAction("lineTo", 0.40, -1.32)
            .addAction("closePath")
            .addAction("fill", "#c88350")
            .addAction("stroke", "#a26739", 0.21, 0)

            .addAction("beginPath")
            .addAction("moveTo", -1.03, 0.29)
            .addAction("lineTo", -0.97, -1.08)
            .addAction("lineTo", -0.83, -1.09)
            .addAction("lineTo", -0.84, 0.46)
            .addAction("closePath")
            .addAction("fill", "#d9a985")

            .addAction("beginPath")
            .addAction("moveTo", 0.86, 0.13)
            .addAction("lineTo", -0.04, 1.21)
            .addAction("lineTo", 1.19, 0.09)
            .addAction("lineTo", 0.79, -0.56)
            .addAction("closePath")
            .addAction("fill", "#bb6e3b")

            .addAction("beginPath")
            .addAction("moveTo", -0.41, -0.36)
            .addAction("lineTo", -0.37, -0.76)
            .addAction("lineTo", -0.04, -0.53)
            .addAction("closePath")
            .addAction("fill", "#d39667"))
        .setDescription("Sharp. Finishes off wounded mobs."),
    new PetalConfig("Icicle", 22.5 * 1.2, 7.9, 62.4, 24.5).setIcon(1, 1, "Icicle", -45).setLaunchable(.3, 45).setAutoLock(Math.PI * .15).setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3]).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8], 0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("blur", "#8ad8fc", 30).addAction("moveTo", 0.8, 0).addAction("lineTo", -.72, -.533).addAction("lineTo", -.72, .533).addAction("lineTo", 0.8, 0).addAction("closePath").addAction("paint", "#7ec9e0", .6, 0)
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("You can actually shoot this one and now with an extra ingredient: Freeze Power!"),
    new PetalConfig("icicle.projectile", 22.5 * 1.2, 7.9, 62.4, 24.5).setLaunchable(.3, 45).setAutoLock(Math.PI * .15).setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3]).setMulti([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8], 0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("blur", "#8ad8fc", 30).addAction("moveTo", 0.8, 0).addAction("lineTo", -.72, -.533).addAction("lineTo", -.72, .533).addAction("lineTo", 0.8, 0).addAction("closePath").addAction("paint", "#7ec9e0", .6, 0)
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("[object null object]"),
    new PetalConfig("Sleet", 22.5 * 0.6, 32.9, 34.1, 32.5).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, -1.075).addAction("lineTo", 0.7, -0.35).addAction("lineTo", 0.55, 0.475).addAction("lineTo", 0, 1.075).addAction("lineTo", -0.55, 0.475).addAction("lineTo", -0.7, -0.35).addAction("lineTo", 0, -1.075).addAction("fill", "#a9d7e6").addAction("stroke", "#89c1d8", 0.25, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, -0.275).addAction("lineTo", 0.275, 0).addAction("lineTo", 0, 0.275).addAction("lineTo", -0.275, 0).addAction("lineTo", 0, -0.275).addAction("fill", "#e5f1f7").addAction("closePath")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("A lightweight ice shard that deals modest damage and builds up Freeze."),
    new PetalConfig("Snow", 22.5 * 4, 25.08, 9.7, 60.9).setSize(1.2)
        .setDensity(2.5)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", 0, -1.075).addAction("bezierCurveTo", 0.3, -1.125, 0.5, -0.925, 0.7, -0.775).addAction("bezierCurveTo", 1.025, -0.625, 1.1, -0.275, 1.025, 0).addAction("bezierCurveTo", 1.15, 0.325, 0.85, 0.7, 0.625, 0.8).addAction("bezierCurveTo", 0.45, 1.1, 0.1, 1.15, -0.175, 1.025).addAction("bezierCurveTo", -0.525, 1.15, -0.85, 0.85, -0.85, 0.6).addAction("bezierCurveTo", -1.125, 0.375, -1.1, -0.025, -0.975, -0.275).addAction("bezierCurveTo", -1.025, -0.625, -0.65, -0.925, -0.35, -0.875).addAction("bezierCurveTo", -0.225, -1.025, -0.125, -1.075, 0, -1.075).addAction("lineTo", 0, -1.075).addAction("fill", "#eefbff").addAction("stroke", "#b1cdd8", 0.1, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -0.65, -0.4).addAction("bezierCurveTo", -0.525, -0.75, -0.175, -0.875, 0.1, -0.825).addAction("bezierCurveTo", -0.175, -0.675, -0.325, -0.45, -0.4, -0.175).addAction("bezierCurveTo", -0.525, -0.15, -0.625, -0.25, -0.65, -0.4).addAction("lineTo", -0.65, -0.4).addAction("fill", "#FFFFFF").addAction("closePath")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("A dense snowball that hits hard but takes longer to recharge."),
    new PetalConfig("Purple Saxifrage", 22.5 * 0.08, 6.2, 10, 160.5).setSize(1.2).setIcon(1, 1, "Saxifrage", 0)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("blur", "#a200ff", 25).addAction("opacity", .4).addAction("dipPolygon", 5, 1, -1, -4).addAction("fill", "#ce52ff").addAction("beginPath").addAction("blur", "#c79cff", 25).addAction("opacity", .75).addAction("dipPolygon", 5, 0.55, -1, -4).addAction("fill", "#b575ff").addAction("closePath")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("Rapidly builds up Freeze, making it especially effective at slowing enemies down."),
    new PetalConfig("Hail", 22.5 * 4.6, 65.31, 1.1).setSize(2.0).setDown(1).setTurretAbility("Icicle", 1, 22.5 * 2)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("blur", "#00d9ff", 25).addAction("moveTo", 0, -1.025).addAction("bezierCurveTo", -0.3, -1.025, -0.3, -0.675, -0.575, -0.575).addAction("bezierCurveTo", -0.675, -0.3, -1.025, -0.3, -1.025, 0).addAction("bezierCurveTo", -1.025, 0.3, -0.675, 0.3, -0.575, 0.575).addAction("bezierCurveTo", -0.3, 0.675, -0.3, 1.025, 0, 1.025).addAction("bezierCurveTo", 0.3, 1.025, 0.3, 0.675, 0.575, 0.575).addAction("bezierCurveTo", 0.675, 0.3, 1.025, 0.3, 1.025, 0).addAction("bezierCurveTo", 1.025, -0.3, 0.675, -0.3, 0.575, -0.575).addAction("bezierCurveTo", 0.3, -0.675, 0.3, -1.025, 0, -1.025).addAction("lineTo", 0, -1.025).addAction("fill", "#858B91").addAction("stroke", "#555D65", 0.1, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, -0.375).addAction("lineTo", 0.375, 0).addAction("lineTo", 0, 0.375).addAction("lineTo", -0.375, 0).addAction("lineTo", 0, -0.375).addAction("fill", "#BDE8F5").addAction("stroke", "#579CB7", 0.07500000000000001, 0).addAction("closePath")
        ).addCustomStat("#f1deab", "Shoot Interval", "2s")
        .setDescription("A stationary turret that automatically fires Icicles at nearby enemies."),
    new PetalConfig("Ice Crystal", 22.5 * 1.75, 31.46, 52.34, 71.7).setSize(1.8).setIcon(1, 1, "Crystal", 0)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", 0, -1.15).addAction("lineTo", 0.725, -0.625).addAction("lineTo", 1.025, 0.175).addAction("lineTo", 0.45, 1.025).addAction("lineTo", -0.45, 1.025).addAction("lineTo", -1.025, 0.175).addAction("lineTo", -0.725, -0.625).addAction("closePath").addAction("fill", "#beeafa").addAction("stroke", "#9cd2e5", 0.2, 0)
            .addAction("beginPath").addAction("moveTo", 0, -0.3).addAction("lineTo", 0.28, 0).addAction("lineTo", 0, 0.4).addAction("lineTo", -0.28, 0).addAction("closePath").addAction("fill", "#DDF7FF")
            .addAction("beginPath").addAction("moveTo", 0, -0.3).addAction("lineTo", 0.28, 0).addAction("lineTo", 0, 0.4).addAction("lineTo", -0.28, 0).addAction("closePath").addAction("stroke", "#63B7D5", 0.055, 0)
            .addAction("beginPath").addAction("moveTo", 0, -0.12).addAction("lineTo", 0.1, 0).addAction("lineTo", 0, 0.15).addAction("lineTo", -0.1, 0).addAction("closePath").addAction("fill", "#80CBE5")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("Splits into 8 smaller crystals, spreading its Freeze effect across multiple hits."),
    new PetalConfig("crystal.projectile", 22.5 * 1.75, 31.46, 52.34, 71.7).setSize(1.8)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", 0, -1.15).addAction("lineTo", 0.725, -0.625).addAction("lineTo", 1.025, 0.175).addAction("lineTo", 0.45, 1.025).addAction("lineTo", -0.45, 1.025).addAction("lineTo", -1.025, 0.175).addAction("lineTo", -0.725, -0.625).addAction("closePath").addAction("fill", "#beeafa").addAction("stroke", "#9cd2e5", 0.2, 0)
            .addAction("beginPath").addAction("moveTo", 0, -0.3).addAction("lineTo", 0.28, 0).addAction("lineTo", 0, 0.4).addAction("lineTo", -0.28, 0).addAction("closePath").addAction("fill", "#DDF7FF")
            .addAction("beginPath").addAction("moveTo", 0, -0.3).addAction("lineTo", 0.28, 0).addAction("lineTo", 0, 0.4).addAction("lineTo", -0.28, 0).addAction("closePath").addAction("stroke", "#63B7D5", 0.055, 0)
            .addAction("beginPath").addAction("moveTo", 0, -0.12).addAction("lineTo", 0.1, 0).addAction("lineTo", 0, 0.15).addAction("lineTo", -0.1, 0).addAction("closePath").addAction("fill", "#80CBE5")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("[object null object]"),
    new PetalConfig("Torch", 22.5 * 0.75, 2.2, 39.2, -166.8).setSize(1.7)
        .addCustomStat("#a7f8f1", "Freeze Reduction", ["0.2%", "0.3%", "0.4%", "0.5%", "0.6%", "0.7%", "0.8%", "0.9%", "1%", "1.5%", "2%", "2.5%"])
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", -0.22, 0.22).addAction("lineTo", 0.22, 0.22).addAction("lineTo", 0.165, 1.32).addAction("quadraticCurveTo", 0, 1.485, -0.165, 1.32).addAction("lineTo", -0.22, 0.22).addAction("fill", "#98603b").addAction("stroke", "#65412d", 0.11, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0.687).addAction("bezierCurveTo", -0.33, 0.412, -0.687, 0.11, -0.522, -0.33).addAction("bezierCurveTo", -0.44, -0.605, -0.192, -0.797, -0.22, -1.182).addAction("bezierCurveTo", 0.192, -0.935, 0.33, -0.66, 0.275, -0.44).addAction("bezierCurveTo", 0.605, -0.742, 0.66, -0.22, 0.55, 0.082).addAction("bezierCurveTo", 0.467, 0.44, 0.247, 0.632, 0, 0.687).addAction("lineTo", 0, 0.687).addAction("fill", "#ffad42").addAction("stroke", "#c87532", 0.11, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0.467).addAction("bezierCurveTo", -0.22, 0.22, -0.275, 0, -0.11, -0.275).addAction("bezierCurveTo", -0.055, -0.385, 0.027, -0.522, 0, -0.66).addAction("bezierCurveTo", 0.33, -0.385, 0.385, -0.11, 0.275, 0.165).addAction("bezierCurveTo", 0.22, 0.33, 0.11, 0.44, 0, 0.467).addAction("lineTo", 0, 0.467).addAction("fill", "#ffe58a").addAction("closePath")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("A burning flame that damages enemies and reduces their Freeze buildup. Gradually reduces the owner Freeze buildup every second. The reduction increases with rarity."),
    new PetalConfig("Twig", 22.5 * 4.25, 61.04, 2.2).setSize(1.4)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", -0.9293, 0.8674).addAction("lineTo", 0.2389, -0.0186).addAction("lineTo", 0.4208, -0.9706).addAction("stroke", "#726231", 0.4608, 0).addAction("beginPath").addAction("moveTo", 1.0907, 0.5377).addAction("lineTo", 0.2389, -0.0186).addAction("stroke", "#726231", 0.4608, 0).addAction("beginPath").addAction("moveTo", -0.9293, 0.8674).addAction("lineTo", 0.2389, -0.0186).addAction("lineTo", 0.4208, -0.9706).addAction("stroke", "#8f7b3d", 0.2304, 0).addAction("beginPath").addAction("moveTo", 1.0907, 0.5377).addAction("lineTo", 0.2389, -0.0186).addAction("stroke", "#8f7b3d", 0.2304, 0)
        ).setDescription("A bundle of sticks... I wonder what'll happen if you spin them around..."),
    new PetalConfig("Amulet of Ice", 15, 95, 1.1, 100).setIcon(1, 1, "Amulet", 0).setSize(1.55).setDescription("An ancient relic said to harbor the very essence of an eternal winter. Its dormant power awakens upon being worn, enveloping its bearer in a chilling aura that inflicts immense Freeze upon nearby mobs. Legends tell of its ability to transform even the fiercest sandstorms into relentless blizzards, bending the elements to the will of its wielder. Its power cannot be amplified by wearing multiple amulets. For more info, type /info [rarity] amuletofice.")
        .setDrawing(new Drawing().addAction("rotate", 45).addAction("beginPath").addAction("polygon", 3, 1.1, 0).addAction("paint", "#f4c952", .3, .2).addAction("closePath").addAction("beginPath").addAction("polygon", 3, .4, 0).addAction("paint", "#75d7f5", .1, .2).addAction("closePath")
        ),
    new PetalConfig("ice.aura", 15, 9000, [520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 520, 5200, 1200], 100).setSize(0.25).setDescription("[object null object]")
        .setDrawing(new Drawing().addAction("beginPath").addAction("opacity", 0.3).addAction("circle", 0, 0, 1).addAction("paint", "#6edbfc", .1, .2).addAction("opacity", 1).addAction("closePath")
        ),
    new PetalConfig("Moon", 22.5 * 10, 670.1, 21.6).setSize(10)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", 1.092, 0).addAction("bezierCurveTo", 1.092, 0.603, 0.603, 1.092, 0, 1.092).addAction("bezierCurveTo", -0.603, 1.092, -1.092, 0.603, -1.092, 0).addAction("bezierCurveTo", -1.092, -0.603, -0.603, -1.092, 0, -1.092).addAction("bezierCurveTo", 0.603, -1.092, 1.092, -0.603, 1.092, 0).addAction("closePath").addAction("fill", "#85858a").addAction("beginPath").addAction("moveTo", -0.84, -0.532).addAction("quadraticCurveTo", -0.672, -0.812, -0.448, -0.756).addAction("quadraticCurveTo", -0.532, -0.532, -0.756, -0.448).addAction("lineTo", -0.84, -0.532).addAction("fill", "#a1a1a5").addAction("stroke", "#77777c", 0.042, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0.014, -0.14).addAction("bezierCurveTo", 0.014, 0.007, -0.105, 0.126, -0.252, 0.126).addAction("bezierCurveTo", -0.399, 0.126, -0.518, 0.007, -0.518, -0.14).addAction("bezierCurveTo", -0.518, -0.287, -0.399, -0.406, -0.252, -0.406).addAction("bezierCurveTo", -0.105, -0.406, 0.014, -0.287, 0.014, -0.14).addAction("closePath").addAction("fill", "#a0a0a4").addAction("stroke", "#747479", 0.042, 0).addAction("beginPath").addAction("moveTo", 0.812, -0.112).addAction("quadraticCurveTo", 0.98, -0.028, 0.896, 0.224).addAction("quadraticCurveTo", 0.756, 0.28, 0.728, 0.112).addAction("lineTo", 0.812, -0.112).addAction("fill", "#99999d").addAction("stroke", "#747479", 0.042, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -0.756, 0.644).addAction("quadraticCurveTo", -0.616, 0.504, -0.42, 0.588).addAction("quadraticCurveTo", -0.252, 0.42, -0.056, 0.56).addAction("quadraticCurveTo", 0.056, 0.7, -0.14, 0.84).addAction("quadraticCurveTo", -0.476, 0.952, -0.756, 0.812).addAction("lineTo", -0.756, 0.644).addAction("fill", "#a0a0a4").addAction("stroke", "#77777c", 0.042, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0.532, 0.644).addAction("bezierCurveTo", 0.532, 0.752, 0.444, 0.84, 0.336, 0.84).addAction("bezierCurveTo", 0.228, 0.84, 0.14, 0.752, 0.14, 0.644).addAction("bezierCurveTo", 0.14, 0.536, 0.228, 0.448, 0.336, 0.448).addAction("bezierCurveTo", 0.444, 0.448, 0.532, 0.536, 0.532, 0.644).addAction("closePath").addAction("fill", "#a0a0a4").addAction("stroke", "#77777c", 0.042, 0).addAction("beginPath").addAction("moveTo", -0.84, 0.336).addAction("quadraticCurveTo", -0.756, 0.252, -0.672, 0.336).addAction("lineTo", -0.756, 0.504).addAction("lineTo", -0.84, 0.336).addAction("fill", "#99999d").addAction("stroke", "#747479", 0.042, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 1.092, 0).addAction("bezierCurveTo", 1.092, 0.603, 0.603, 1.092, 0, 1.092).addAction("bezierCurveTo", -0.603, 1.092, -1.092, 0.603, -1.092, 0).addAction("bezierCurveTo", -1.092, -0.603, -0.603, -1.092, 0, -1.092).addAction("bezierCurveTo", 0.603, -1.092, 1.092, -0.603, 1.092, 0).addAction("closePath").addAction("stroke", "#59595e", 0.07, 0)
        ).setDescription("How did you even get this?"),
    new PetalConfig("Sapphire", 22.5 * 30, 1, 0.01).setSize(1.5)



        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 7, 1, 0).addAction("paint", "#76a0de", .3, .2).addAction("dipPolygon", 7, 1.3, 10, 0).addAction("fill", "#acb7ec").addAction("closePath")
        ).setDescription("This Gemstone turns mobs into their boss version if there are no bosses alive. Note: This ability is not available for now."),
    new PetalConfig("Pine Needle", 22.5 * 0.2, 9, 70.4).setIcon(1, 1, "Needle", -40).setLaunchable(.7, 45).setAutoLock(Math.PI * .15).setSize([1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3]).setMulti([3], 0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 1.68, 0).addAction("lineTo", -1.2, 0.48).addAction("lineTo", -1.2, -0.48).addAction("closePath").addAction("fill", "#4e8360").addAction("stroke", "#40694d", 0.192, 0)
        ),
    new PetalConfig("Blackberries", 10.125, 67, [44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 54]).setIcon(.85, 1, "Blackberries", -10).setSize(1.25).setPoison(68.1, 5)
        .setDrawing(new Drawing().addAction("beginPath").addAction("circle", .75, 0, .75).addAction("paint", "#402d58", .25, .2).addAction("beginPath").addAction("circle", 0, .75, .75).addAction("paint", "#402d58", .25, .2).addAction("beginPath").addAction("circle", -.75, 0, .75).addAction("paint", "#402d58", .25, .2).addAction("beginPath").addAction("circle", 0, -.75, .75).addAction("paint", "#402d58", .25, .2)
        ).setDescription("Splits into 4 and deals Poison damage."),
    new PetalConfig("projectile.blackberries", 2250, 67, [44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 54]).setWallBounces(3).setPoison(68.1, 5)
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("circle", 0, 0, 0.80)
            .addAction("fill", "#1d122b")
            .addAction("closePath")
            .addAction("beginPath")
            .addAction("circle", 0, 0, 0.50)
            .addAction("fill", "#402d58")
            .addAction("closePath")
        ).setDescription("[object null object]"),
    new PetalConfig("Sap", 22.5 * 10, 1, 36).setSize(1.9)
        .addCustomStat("#ff7755", "Explosion Damage", tier => (tier.damage * 3))
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0.7462, -0.6398).addAction("bezierCurveTo", 0.9061, -0.4531, 1.0084, 0.095, 0.9268, 0.3269).addAction("bezierCurveTo", 0.8451, 0.5587, 0.422, 0.9215, 0.1805, 0.9666).addAction("bezierCurveTo", -0.061, 1.0118, -0.5864, 0.8265, -0.7462, 0.6398).addAction("bezierCurveTo", -0.9061, 0.4531, -1.0084, -0.095, -0.9268, -0.3269).addAction("bezierCurveTo", -0.8451, -0.5587, -0.422, -0.9215, -0.1805, -0.9666).addAction("bezierCurveTo", 0.061, -1.0118, 0.5864, -0.8265, 0.7462, -0.6398).addAction("closePath").addAction("fill", "#e0bd52").addAction("stroke", "#b19544", 0.192, 0).addAction("beginPath").addAction("moveTo", -0.1998, 0.1684).addAction("bezierCurveTo", -0.3076, 0.1466, -0.4947, -0.0185, -0.5297, -0.1227).addAction("bezierCurveTo", -0.5647, -0.227, -0.5153, -0.4715, -0.4425, -0.554).addAction("bezierCurveTo", -0.3697, -0.6364, -0.1332, -0.7159, -0.0254, -0.6941).addAction("bezierCurveTo", 0.0824, -0.6723, 0.2695, -0.5072, 0.3045, -0.4029).addAction("bezierCurveTo", 0.3395, -0.2986, 0.2901, -0.0541, 0.2173, 0.0283).addAction("bezierCurveTo", 0.1445, 0.1108, -0.092, 0.1902, -0.1998, 0.1684).addAction("closePath").addAction("fill", "#eada89")
        ).setDescription("Explodes on contact."),

    // Indicators
    new PetalConfig("Freeze Indicator 1", 1, 1, 0).setSize(0.45)
        .setDrawing(freezeIndicatorDrawing()),
    new PetalConfig("Freeze Indicator 2", 1, 1, 0).setSize(0.45)
        .setDrawing(freezeIndicatorDrawing()),
    new PetalConfig("Freeze Indicator 3", 1, 1, 0).setSize(0.45)
        .setDrawing(freezeIndicatorDrawing()),
    new PetalConfig("Freeze Indicator 4", 1, 1, 0).setSize(0.45)
        .setDrawing(freezeIndicatorDrawing()),

    new PetalConfig("Aurora", 22.5 * 1.5, 15, 5.1, 60).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("blur", "#10d8fc", 25).addAction("moveTo", -0.725, -1.3).addAction("lineTo", -0.525, -0.525).addAction("lineTo", 0.225, -0.3).addAction("lineTo", -0.525, -0.075).addAction("lineTo", -0.725, 0.675).addAction("lineTo", -0.925, -0.075).addAction("lineTo", -1.425, -0.3).addAction("lineTo", -0.925, -0.525).addAction("closePath").addAction("fill", "#79d7ef").addAction("beginPath").addAction("moveTo", 0.45, -0.475).addAction("lineTo", 0.6, 0.05).addAction("lineTo", 1.1, 0.2).addAction("lineTo", 0.6, 0.35).addAction("lineTo", 0.45, 0.875).addAction("lineTo", 0.3, 0.35).addAction("lineTo", -0.2, 0.2).addAction("lineTo", 0.3, 0.05).addAction("closePath").addAction("fill", "#65d8d4").addAction("beginPath").addAction("moveTo", 1, -1.375).addAction("lineTo", 1.1, -1.05).addAction("lineTo", 1.425, -0.95).addAction("lineTo", 1.1, -0.85).addAction("lineTo", 1, -0.525).addAction("lineTo", 0.9, -0.85).addAction("lineTo", 0.575, -0.95).addAction("lineTo", 0.9, -1.05).addAction("closePath").addAction("fill", "#8bdcf1").addAction("beginPath").addAction("moveTo", 0.125, -1.125).addAction("lineTo", 0.2, -0.9).addAction("lineTo", 0.425, -0.825).addAction("lineTo", 0.2, -0.75).addAction("lineTo", 0.125, -0.525).addAction("lineTo", 0.05, -0.75).addAction("lineTo", -0.175, -0.825).addAction("lineTo", 0.05, -0.9).addAction("closePath").addAction("fill", "#a7eaf5")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .addCustomStat("#6171ff", "Range", 600)
        .setDescription("Weak on its own, but its freeze leaps between enemies, fading with each jump."),

    new PetalConfig("Ice Shard", 22.5 * 2.25, 14, 34.1, 5.5).setIcon(1, 1, "Shard", 0).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("blur", "#10d8fc", 25).addAction("moveTo", 0.558, -1.008).addAction("lineTo", 0.612, 0.468).addAction("lineTo", -0.36, 0.99).addAction("lineTo", -0.594, -0.342).addAction("closePath").addAction("fill", "#5cc8f7").addAction("beginPath").addAction("moveTo", 0.558, -1.008).addAction("lineTo", -0.594, -0.342).addAction("lineTo", -0.36, 0.99).addAction("closePath").addAction("fill", "#a5e4fc").addAction("beginPath").addAction("moveTo", 0.558, -1.008).addAction("lineTo", -0.36, 0.99).addAction("lineTo", 0.612, 0.468).addAction("closePath").addAction("fill", "#3db2f2").addAction("beginPath").addAction("moveTo", 0.558, -1.008).addAction("lineTo", -0.036, 0.27).addAction("lineTo", -0.36, 0.99).addAction("lineTo", -0.594, -0.342).addAction("closePath").addAction("fill", "#8ddafb").addAction("beginPath").addAction("moveTo", 0.558, -1.008).addAction("lineTo", 0.612, 0.468).addAction("lineTo", -0.36, 0.99).addAction("lineTo", -0.594, -0.342).addAction("closePath").addAction("stroke", "#4e92d3", 0.126, 0)
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("Brittle and blunt, until it hits something frozen. Then it shatters the ice."),

    new PetalConfig("Frozen Pinecone", 22.5 * 1.1, 22, 22, 42.5).setIcon(1, 1, "Pinecone", 0).setSize(1.6).setLaunchable(.7, 45)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0.27, 0.792).addAction("bezierCurveTo", 0.27, 0.9212, 0.1491, 1.026, 0, 1.026).addAction("bezierCurveTo", -0.1491, 1.026, -0.27, 0.9212, -0.27, 0.792).addAction("bezierCurveTo", -0.27, 0.6628, -0.1491, 0.558, 0, 0.558).addAction("bezierCurveTo", 0.1491, 0.558, 0.27, 0.6628, 0.27, 0.792).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", -0.0913, 0.7695).addAction("bezierCurveTo", -0.1655, 0.8754, -0.3378, 0.8826, -0.4762, 0.7857).addAction("bezierCurveTo", -0.6147, 0.6887, -0.6668, 0.5243, -0.5927, 0.4185).addAction("bezierCurveTo", -0.5185, 0.3126, -0.3462, 0.3054, -0.2078, 0.4023).addAction("bezierCurveTo", -0.0693, 0.4993, -0.0172, 0.6637, -0.0913, 0.7695).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.5927, 0.4185).addAction("bezierCurveTo", 0.6668, 0.5243, 0.6147, 0.6887, 0.4762, 0.7857).addAction("bezierCurveTo", 0.3378, 0.8826, 0.1655, 0.8754, 0.0913, 0.7695).addAction("bezierCurveTo", 0.0172, 0.6637, 0.0693, 0.4993, 0.2078, 0.4023).addAction("bezierCurveTo", 0.3462, 0.3054, 0.5185, 0.3126, 0.5927, 0.4185).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.288, 0.486).addAction("bezierCurveTo", 0.288, 0.6351, 0.1591, 0.756, 0, 0.756).addAction("bezierCurveTo", -0.1591, 0.756, -0.288, 0.6351, -0.288, 0.486).addAction("bezierCurveTo", -0.288, 0.3369, -0.1591, 0.216, 0, 0.216).addAction("bezierCurveTo", 0.1591, 0.216, 0.288, 0.3369, 0.288, 0.486).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", -0.3245, 0.3387).addAction("bezierCurveTo", -0.3721, 0.4694, -0.5394, 0.5286, -0.6982, 0.4708).addAction("bezierCurveTo", -0.857, 0.413, -0.9471, 0.2601, -0.8995, 0.1293).addAction("bezierCurveTo", -0.8519, -0.0014, -0.6846, -0.0606, -0.5258, -0.0028).addAction("bezierCurveTo", -0.367, 0.055, -0.2769, 0.2079, -0.3245, 0.3387).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.8995, 0.1293).addAction("bezierCurveTo", 0.9471, 0.2601, 0.857, 0.413, 0.6982, 0.4708).addAction("bezierCurveTo", 0.5394, 0.5286, 0.3721, 0.4694, 0.3245, 0.3387).addAction("bezierCurveTo", 0.2769, 0.2079, 0.367, 0.055, 0.5258, -0.0028).addAction("bezierCurveTo", 0.6846, -0.0606, 0.8519, -0.0014, 0.8995, 0.1293).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.0082, 0.2365).addAction("bezierCurveTo", -0.0356, 0.3998, -0.1956, 0.4987, -0.3492, 0.4576).addAction("bezierCurveTo", -0.5028, 0.4164, -0.5919, 0.2507, -0.5482, 0.0875).addAction("bezierCurveTo", -0.5044, -0.0758, -0.3444, -0.1747, -0.1908, -0.1336).addAction("bezierCurveTo", -0.0372, -0.0924, 0.0519, 0.0733, 0.0082, 0.2365).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.5482, 0.0875).addAction("bezierCurveTo", 0.5919, 0.2507, 0.5028, 0.4164, 0.3492, 0.4576).addAction("bezierCurveTo", 0.1956, 0.4987, 0.0356, 0.3998, -0.0082, 0.2365).addAction("bezierCurveTo", -0.0519, 0.0733, 0.0372, -0.0924, 0.1908, -0.1336).addAction("bezierCurveTo", 0.3444, -0.1747, 0.5044, -0.0758, 0.5482, 0.0875).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", -0.2681, -0.0508).addAction("bezierCurveTo", -0.3536, 0.0713, -0.5286, 0.0964, -0.6589, 0.0052).addAction("bezierCurveTo", -0.7892, -0.0861, -0.8254, -0.259, -0.7399, -0.3812).addAction("bezierCurveTo", -0.6544, -0.5033, -0.4794, -0.5284, -0.3491, -0.4372).addAction("bezierCurveTo", -0.2188, -0.3459, -0.1826, -0.173, -0.2681, -0.0508).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.7399, -0.3812).addAction("bezierCurveTo", 0.8254, -0.259, 0.7892, -0.0861, 0.6589, 0.0052).addAction("bezierCurveTo", 0.5286, 0.0964, 0.3536, 0.0713, 0.2681, -0.0508).addAction("bezierCurveTo", 0.1826, -0.173, 0.2188, -0.3459, 0.3491, -0.4372).addAction("bezierCurveTo", 0.4794, -0.5284, 0.6544, -0.5033, 0.7399, -0.3812).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.288, -0.18).addAction("bezierCurveTo", 0.288, 0.0089, 0.1591, 0.162, 0, 0.162).addAction("bezierCurveTo", -0.1591, 0.162, -0.288, 0.0089, -0.288, -0.18).addAction("bezierCurveTo", -0.288, -0.3689, -0.1591, -0.522, 0, -0.522).addAction("bezierCurveTo", 0.1591, -0.522, 0.288, -0.3689, 0.288, -0.18).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", -0.0416, -0.4155).addAction("bezierCurveTo", -0.1088, -0.2713, -0.2656, -0.2022, -0.3917, -0.261).addAction("bezierCurveTo", -0.5179, -0.3198, -0.5656, -0.4843, -0.4984, -0.6285).addAction("bezierCurveTo", -0.4312, -0.7727, -0.2744, -0.8418, -0.1483, -0.783).addAction("bezierCurveTo", -0.0221, -0.7242, 0.0256, -0.5597, -0.0416, -0.4155).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.4984, -0.6285).addAction("bezierCurveTo", 0.5656, -0.4843, 0.5179, -0.3198, 0.3917, -0.261).addAction("bezierCurveTo", 0.2656, -0.2022, 0.1088, -0.2713, 0.0416, -0.4155).addAction("bezierCurveTo", -0.0256, -0.5597, 0.0221, -0.7242, 0.1483, -0.783).addAction("bezierCurveTo", 0.2744, -0.8418, 0.4312, -0.7727, 0.4984, -0.6285).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.234, -0.774).addAction("bezierCurveTo", 0.234, -0.6249, 0.1292, -0.504, 0, -0.504).addAction("bezierCurveTo", -0.1292, -0.504, -0.234, -0.6249, -0.234, -0.774).addAction("bezierCurveTo", -0.234, -0.9231, -0.1292, -1.044, 0, -1.044).addAction("bezierCurveTo", 0.1292, -1.044, 0.234, -0.9231, 0.234, -0.774).addAction("closePath").addAction("fill", "#1b4f86").addAction("stroke", "#51abfa", 0.18, 0).addAction("beginPath").addAction("moveTo", 0.27, 0.792).addAction("bezierCurveTo", 0.27, 0.9212, 0.1491, 1.026, 0, 1.026).addAction("bezierCurveTo", -0.1491, 1.026, -0.27, 0.9212, -0.27, 0.792).addAction("bezierCurveTo", -0.27, 0.6628, -0.1491, 0.558, 0, 0.558).addAction("bezierCurveTo", 0.1491, 0.558, 0.27, 0.6628, 0.27, 0.792).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.0945, 0.72).addAction("bezierCurveTo", 0.0945, 0.7782, 0.028, 0.8253, -0.054, 0.8253).addAction("bezierCurveTo", -0.136, 0.8253, -0.2025, 0.7782, -0.2025, 0.72).addAction("bezierCurveTo", -0.2025, 0.6618, -0.136, 0.6147, -0.054, 0.6147).addAction("bezierCurveTo", 0.028, 0.6147, 0.0945, 0.6618, 0.0945, 0.72).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", -0.0913, 0.7695).addAction("bezierCurveTo", -0.1655, 0.8754, -0.3378, 0.8826, -0.4762, 0.7857).addAction("bezierCurveTo", -0.6147, 0.6887, -0.6668, 0.5243, -0.5927, 0.4185).addAction("bezierCurveTo", -0.5185, 0.3126, -0.3462, 0.3054, -0.2078, 0.4023).addAction("bezierCurveTo", -0.0693, 0.4993, -0.0172, 0.6637, -0.0913, 0.7695).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", -0.2277, 0.522).addAction("bezierCurveTo", -0.2277, 0.5802, -0.3031, 0.6273, -0.396, 0.6273).addAction("bezierCurveTo", -0.4889, 0.6273, -0.5643, 0.5802, -0.5643, 0.522).addAction("bezierCurveTo", -0.5643, 0.4638, -0.4889, 0.4167, -0.396, 0.4167).addAction("bezierCurveTo", -0.3031, 0.4167, -0.2277, 0.4638, -0.2277, 0.522).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.5927, 0.4185).addAction("bezierCurveTo", 0.6668, 0.5243, 0.6147, 0.6887, 0.4762, 0.7857).addAction("bezierCurveTo", 0.3378, 0.8826, 0.1655, 0.8754, 0.0913, 0.7695).addAction("bezierCurveTo", 0.0172, 0.6637, 0.0693, 0.4993, 0.2078, 0.4023).addAction("bezierCurveTo", 0.3462, 0.3054, 0.5185, 0.3126, 0.5927, 0.4185).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.4563, 0.522).addAction("bezierCurveTo", 0.4563, 0.5802, 0.3809, 0.6273, 0.288, 0.6273).addAction("bezierCurveTo", 0.1951, 0.6273, 0.1197, 0.5802, 0.1197, 0.522).addAction("bezierCurveTo", 0.1197, 0.4638, 0.1951, 0.4167, 0.288, 0.4167).addAction("bezierCurveTo", 0.3809, 0.4167, 0.4563, 0.4638, 0.4563, 0.522).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.288, 0.486).addAction("bezierCurveTo", 0.288, 0.6351, 0.1591, 0.756, 0, 0.756).addAction("bezierCurveTo", -0.1591, 0.756, -0.288, 0.6351, -0.288, 0.486).addAction("bezierCurveTo", -0.288, 0.3369, -0.1591, 0.216, 0, 0.216).addAction("bezierCurveTo", 0.1591, 0.216, 0.288, 0.3369, 0.288, 0.486).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.1044, 0.414).addAction("bezierCurveTo", 0.1044, 0.4811, 0.0335, 0.5355, -0.054, 0.5355).addAction("bezierCurveTo", -0.1415, 0.5355, -0.2124, 0.4811, -0.2124, 0.414).addAction("bezierCurveTo", -0.2124, 0.3469, -0.1415, 0.2925, -0.054, 0.2925).addAction("bezierCurveTo", 0.0335, 0.2925, 0.1044, 0.3469, 0.1044, 0.414).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", -0.3245, 0.3387).addAction("bezierCurveTo", -0.3721, 0.4694, -0.5394, 0.5286, -0.6982, 0.4708)
            .addAction("bezierCurveTo", -0.857, 0.413, -0.9471, 0.2601, -0.8995, 0.1293).addAction("bezierCurveTo", -0.8519, -0.0014, -0.6846, -0.0606, -0.5258, -0.0028).addAction("bezierCurveTo", -0.367, 0.055, -0.2769, 0.2079, -0.3245, 0.3387).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", -0.4977, 0.162).addAction("bezierCurveTo", -0.4977, 0.2246, -0.5731, 0.2754, -0.666, 0.2754).addAction("bezierCurveTo", -0.7589, 0.2754, -0.8343, 0.2246, -0.8343, 0.162).addAction("bezierCurveTo", -0.8343, 0.0994, -0.7589, 0.0486, -0.666, 0.0486).addAction("bezierCurveTo", -0.5731, 0.0486, -0.4977, 0.0994, -0.4977, 0.162).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.8995, 0.1293).addAction("bezierCurveTo", 0.9471, 0.2601, 0.857, 0.413, 0.6982, 0.4708).addAction("bezierCurveTo", 0.5394, 0.5286, 0.3721, 0.4694, 0.3245, 0.3387).addAction("bezierCurveTo", 0.2769, 0.2079, 0.367, 0.055, 0.5258, -0.0028).addAction("bezierCurveTo", 0.6846, -0.0606, 0.8519, -0.0014, 0.8995, 0.1293).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.7263, 0.162).addAction("bezierCurveTo", 0.7263, 0.2246, 0.6509, 0.2754, 0.558, 0.2754).addAction("bezierCurveTo", 0.4651, 0.2754, 0.3897, 0.2246, 0.3897, 0.162).addAction("bezierCurveTo", 0.3897, 0.0994, 0.4651, 0.0486, 0.558, 0.0486).addAction("bezierCurveTo", 0.6509, 0.0486, 0.7263, 0.0994, 0.7263, 0.162).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.0082, 0.2365).addAction("bezierCurveTo", -0.0356, 0.3998, -0.1956, 0.4987, -0.3492, 0.4576).addAction("bezierCurveTo", -0.5028, 0.4164, -0.5919, 0.2507, -0.5482, 0.0875).addAction("bezierCurveTo", -0.5044, -0.0758, -0.3444, -0.1747, -0.1908, -0.1336).addAction("bezierCurveTo", -0.0372, -0.0924, 0.0519, 0.0733, 0.0082, 0.2365).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", -0.1656, 0.09).addAction("bezierCurveTo", -0.1656, 0.166, -0.2365, 0.2277, -0.324, 0.2277).addAction("bezierCurveTo", -0.4115, 0.2277, -0.4824, 0.166, -0.4824, 0.09).addAction("bezierCurveTo", -0.4824, 0.014, -0.4115, -0.0477, -0.324, -0.0477).addAction("bezierCurveTo", -0.2365, -0.0477, -0.1656, 0.014, -0.1656, 0.09).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.5482, 0.0875).addAction("bezierCurveTo", 0.5919, 0.2507, 0.5028, 0.4164, 0.3492, 0.4576).addAction("bezierCurveTo", 0.1956, 0.4987, 0.0356, 0.3998, -0.0082, 0.2365).addAction("bezierCurveTo", -0.0519, 0.0733, 0.0372, -0.0924, 0.1908, -0.1336).addAction("bezierCurveTo", 0.3444, -0.1747, 0.5044, -0.0758, 0.5482, 0.0875).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.3744, 0.09).addAction("bezierCurveTo", 0.3744, 0.166, 0.3035, 0.2277, 0.216, 0.2277).addAction("bezierCurveTo", 0.1285, 0.2277, 0.0576, 0.166, 0.0576, 0.09).addAction("bezierCurveTo", 0.0576, 0.014, 0.1285, -0.0477, 0.216, -0.0477).addAction("bezierCurveTo", 0.3035, -0.0477, 0.3744, 0.014, 0.3744, 0.09).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", -0.2681, -0.0508).addAction("bezierCurveTo", -0.3536, 0.0713, -0.5286, 0.0964, -0.6589, 0.0052).addAction("bezierCurveTo", -0.7892, -0.0861, -0.8254, -0.259, -0.7399, -0.3812).addAction("bezierCurveTo", -0.6544, -0.5033, -0.4794, -0.5284, -0.3491, -0.4372).addAction("bezierCurveTo", -0.2188, -0.3459, -0.1826, -0.173, -0.2681, -0.0508).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", -0.3996, -0.288).addAction("bezierCurveTo", -0.3996, -0.2209, -0.4705, -0.1665, -0.558, -0.1665).addAction("bezierCurveTo", -0.6455, -0.1665, -0.7164, -0.2209, -0.7164, -0.288).addAction("bezierCurveTo", -0.7164, -0.3551, -0.6455, -0.4095, -0.558, -0.4095).addAction("bezierCurveTo", -0.4705, -0.4095, -0.3996, -0.3551, -0.3996, -0.288).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.7399, -0.3812).addAction("bezierCurveTo", 0.8254, -0.259, 0.7892, -0.0861, 0.6589, 0.0052).addAction("bezierCurveTo", 0.5286, 0.0964, 0.3536, 0.0713, 0.2681, -0.0508).addAction("bezierCurveTo", 0.1826, -0.173, 0.2188, -0.3459, 0.3491, -0.4372).addAction("bezierCurveTo", 0.4794, -0.5284, 0.6544, -0.5033, 0.7399, -0.3812).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.6084, -0.288).addAction("bezierCurveTo", 0.6084, -0.2209, 0.5375, -0.1665, 0.45, -0.1665).addAction("bezierCurveTo", 0.3625, -0.1665, 0.2916, -0.2209, 0.2916, -0.288).addAction("bezierCurveTo", 0.2916, -0.3551, 0.3625, -0.4095, 0.45, -0.4095).addAction("bezierCurveTo", 0.5375, -0.4095, 0.6084, -0.3551, 0.6084, -0.288).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.288, -0.18).addAction("bezierCurveTo", 0.288, 0.0089, 0.1591, 0.162, 0, 0.162).addAction("bezierCurveTo", -0.1591, 0.162, -0.288, 0.0089, -0.288, -0.18).addAction("bezierCurveTo", -0.288, -0.3689, -0.1591, -0.522, 0, -0.522).addAction("bezierCurveTo", 0.1591, -0.522, 0.288, -0.3689, 0.288, -0.18).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.1044, -0.252).addAction("bezierCurveTo", 0.1044, -0.167, 0.0335, -0.0981, -0.054, -0.0981).addAction("bezierCurveTo", -0.1415, -0.0981, -0.2124, -0.167, -0.2124, -0.252).addAction("bezierCurveTo", -0.2124, -0.337, -0.1415, -0.4059, -0.054, -0.4059).addAction("bezierCurveTo", 0.0335, -0.4059, 0.1044, -0.337, 0.1044, -0.252).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", -0.0416, -0.4155).addAction("bezierCurveTo", -0.1088, -0.2713, -0.2656, -0.2022, -0.3917, -0.261).addAction("bezierCurveTo", -0.5179, -0.3198, -0.5656, -0.4843, -0.4984, -0.6285).addAction("bezierCurveTo", -0.4312, -0.7727, -0.2744, -0.8418, -0.1483, -0.783).addAction("bezierCurveTo", -0.0221, -0.7242, 0.0256, -0.5597, -0.0416, -0.4155).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", -0.1854, -0.594).addAction("bezierCurveTo", -0.1854, -0.5224, -0.2475, -0.4644, -0.324, -0.4644).addAction("bezierCurveTo", -0.4005, -0.4644, -0.4626, -0.5224, -0.4626, -0.594).addAction("bezierCurveTo", -0.4626, -0.6656, -0.4005, -0.7236, -0.324, -0.7236).addAction("bezierCurveTo", -0.2475, -0.7236, -0.1854, -0.6656, -0.1854, -0.594).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.4984, -0.6285).addAction("bezierCurveTo", 0.5656, -0.4843, 0.5179, -0.3198, 0.3917, -0.261).addAction("bezierCurveTo", 0.2656, -0.2022, 0.1088, -0.2713, 0.0416, -0.4155).addAction("bezierCurveTo", -0.0256, -0.5597, 0.0221, -0.7242, 0.1483, -0.783).addAction("bezierCurveTo", 0.2744, -0.8418, 0.4312, -0.7727, 0.4984, -0.6285).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.3546, -0.594).addAction("bezierCurveTo", 0.3546, -0.5224, 0.2925, -0.4644, 0.216, -0.4644).addAction("bezierCurveTo", 0.1395, -0.4644, 0.0774, -0.5224, 0.0774, -0.594).addAction("bezierCurveTo", 0.0774, -0.6656, 0.1395, -0.7236, 0.216, -0.7236).addAction("bezierCurveTo", 0.2925, -0.7236, 0.3546, -0.6656, 0.3546, -0.594).addAction("closePath").addAction("fill", "#7fcdf8").addAction("beginPath").addAction("moveTo", 0.234, -0.774).addAction("bezierCurveTo", 0.234, -0.6249, 0.1292, -0.504, 0, -0.504).addAction("bezierCurveTo", -0.1292, -0.504, -0.234, -0.6249, -0.234, -0.774).addAction("bezierCurveTo", -0.234, -0.9231, -0.1292, -1.044, 0, -1.044).addAction("bezierCurveTo", 0.1292, -1.044, 0.234, -0.9231, 0.234, -0.774).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#51abfa", 0.063, 0).addAction("beginPath").addAction("moveTo", 0.0747, -0.846).addAction("bezierCurveTo", 0.0747, -0.7789, 0.0171, -0.7245, -0.054, -0.7245).addAction("bezierCurveTo", -0.1251, -0.7245, -0.1827, -0.7789, -0.1827, -0.846).addAction("bezierCurveTo", -0.1827, -0.9131, -0.1251, -0.9675, -0.054, -0.9675).addAction("bezierCurveTo", 0.0171, -0.9675, 0.0747, -0.9131, 0.0747, -0.846).addAction("closePath").addAction("fill", "#7fcdf8")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("Launch it and it bursts into five icy scales."),

    new PetalConfig("Glacial Core", 22.5 * 3, 120, 12, 44).setIcon(1, 1, "Glacial", 0).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -0.3872, -0.9592).addAction("bezierCurveTo", -0.3421, -1.1423, -0.1772, -1.2705, 0.0114, -1.269).addAction("bezierCurveTo", 0.2, -1.2674, 0.3628, -1.1365, 0.4048, -0.9526).addAction("bezierCurveTo", 0.5663, -1.0498, 0.7733, -1.0234, 0.9053, -0.8888).addAction("bezierCurveTo", 1.0372, -0.7543, 1.0595, -0.5467, 0.9592, -0.3872).addAction("bezierCurveTo", 1.1423, -0.3421, 1.2705, -0.1772, 1.269, 0.0114).addAction("bezierCurveTo", 1.2674, 0.2, 1.1365, 0.3628, 0.9526, 0.4048).addAction("bezierCurveTo", 1.0498, 0.5663, 1.0234, 0.7733, 0.8888, 0.9053).addAction("bezierCurveTo", 0.7543, 1.0372, 0.5467, 1.0595, 0.3872, 0.9592).addAction("bezierCurveTo", 0.3421, 1.1423, 0.1772, 1.2705, -0.0114, 1.269).addAction("bezierCurveTo", -0.2, 1.2674, -0.3628, 1.1365, -0.4048, 0.9526).addAction("bezierCurveTo", -0.5663, 1.0498, -0.7733, 1.0234, -0.9053, 0.8888).addAction("bezierCurveTo", -1.0372, 0.7543, -1.0595, 0.5467, -0.9592, 0.3872).addAction("bezierCurveTo", -1.1423, 0.3421, -1.2705, 0.1772, -1.269, -0.0114).addAction("bezierCurveTo", -1.2674, -0.2, -1.1365, -0.3628, -0.9526, -0.4048).addAction("bezierCurveTo", -1.0498, -0.5663, -1.0234, -0.7733, -0.8888, -0.9053).addAction("bezierCurveTo", -0.7543, -1.0372, -0.5467, -1.0595, -0.3872, -0.9592).addAction("closePath").addAction("fill", "#b4eefd").addAction("stroke", "#5ea9e7", 0.154, 0).addAction("beginPath").addAction("moveTo", 0, -0.682).addAction("lineTo", 0.55, -0.33).addAction("lineTo", 0.594, 0.264).addAction("lineTo", 0.088, 0.682).addAction("lineTo", -0.484, 0.418).addAction("lineTo", -0.594, -0.198).addAction("closePath").addAction("fill", "#c9f5fe").addAction("beginPath").addAction("moveTo", 0, -0.682).addAction("lineTo", 0.044, -0.066).addAction("lineTo", -0.594, -0.198).addAction("closePath").addAction("fill", "#ffffff").addAction("beginPath").addAction("moveTo", 0.044, -0.066).addAction("lineTo", 0.594, 0.264).addAction("lineTo", 0.088, 0.682).addAction("closePath").addAction("fill", "#83d8f8").addAction("beginPath").addAction("moveTo", 0.044, -0.066).addAction("lineTo", 0.55, -0.33).addAction("lineTo", 0.594, 0.264).addAction("closePath").addAction("fill", "#e8fcff")
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .addCustomStat("#6171ff", "Range", "x16 the size of this petal")
        .setDescription("The heart of a glacier. Defend to chill the enemies around you."),

    new PetalConfig("Frostflower", 22.5 * 1.3, 11, 11, 22).setSize(1.6).setHealing(10)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, 0.048).addAction("bezierCurveTo", -0.336, -0.192, -0.72, -0.72, -0.504, -1.032).addAction("bezierCurveTo", -0.36, -1.272, -0.144, -1.152, 0, -1.08).addAction("bezierCurveTo", 0.144, -1.152, 0.36, -1.272, 0.504, -1.032).addAction("bezierCurveTo", 0.72, -0.72, 0.336, -0.192, 0, 0.048).addAction("closePath").addAction("fill", "#ffffff").addAction("stroke", "#8fb8dc", 0.07, 0).addAction("beginPath").addAction("moveTo", 0, -0.048).addAction("bezierCurveTo", -0.168, -0.288, -0.168, -0.528, 0, -0.672).addAction("bezierCurveTo", 0.168, -0.528, 0.168, -0.288, 0, -0.048).addAction("closePath").addAction("fill", "#d6ecfb").addAction("beginPath").addAction("moveTo", 0, 0.048).addAction("bezierCurveTo", 0.1244, -0.3457, 0.5079, -0.8741, 0.8714, -0.7651).addAction("bezierCurveTo", 1.1441, -0.7023, 1.0968, -0.4598, 1.0728, -0.3006).addAction("bezierCurveTo", 1.1858, -0.1859, 1.3666, -0.0175, 1.1829, 0.1936).addAction("bezierCurveTo", 0.9529, 0.4954, 0.3321, 0.2934, 0, 0.048).addAction("closePath").addAction("fill", "#ffffff").addAction("stroke", "#8fb8dc", 0.07, 0).addAction("beginPath").addAction("moveTo", 0.0913, 0.0183).addAction("bezierCurveTo", 0.2676, -0.2156, 0.4959, -0.2898, 0.6848, -0.1745).addAction("bezierCurveTo", 0.5997, 0.0298, 0.3715, 0.1039, 0.0913, 0.0183).addAction("closePath").addAction("fill", "#d6ecfb").addAction("beginPath").addAction("moveTo", 0, 0.048).addAction("bezierCurveTo", 0.4129, 0.0447, 1.0339, 0.2461, 1.0426, 0.6255).addAction("bezierCurveTo", 1.0671, 0.9043, 0.8218, 0.9342, 0.663, 0.9606).addAction("bezierCurveTo", 0.5888, 1.1035, 0.4846, 1.3275, 0.2271, 1.218).addAction("bezierCurveTo", -0.1311, 1.0925, -0.1308, 0.4397, 0, 0.048).addAction("closePath").addAction("fill", "#ffffff").addAction("stroke", "#8fb8dc", 0.07, 0).addAction("beginPath").addAction("moveTo", 0.0564, 0.1257).addAction("bezierCurveTo", 0.3334, 0.2211, 0.4745, 0.4152, 0.4232, 0.6305).addAction("bezierCurveTo", 0.2026, 0.6127, 0.0616, 0.4186, 0.0564, 0.1257).addAction("closePath").addAction("fill", "#d6ecfb").addAction("beginPath").addAction("moveTo", 0, 0.048).addAction("bezierCurveTo", 0.1308, 0.4397, 0.1311, 1.0925, -0.2271, 1.218).addAction("bezierCurveTo", -0.4846, 1.3275, -0.5888, 1.1035, -0.663, 0.9606).addAction("bezierCurveTo", -0.8218, 0.9342, -1.0671, 0.9043, -1.0426, 0.6255).addAction("bezierCurveTo", -1.0339, 0.2461, -0.4129, 0.0447, 0, 0.048).addAction("closePath").addAction("fill", "#ffffff").addAction("stroke", "#8fb8dc", 0.07, 0).addAction("beginPath").addAction("moveTo", -0.0564, 0.1257).addAction("bezierCurveTo", -0.0616, 0.4186, -0.2026, 0.6127, -0.4232, 0.6305).addAction("bezierCurveTo", -0.4745, 0.4152, -0.3334, 0.2211, -0.0564, 0.1257).addAction("closePath").addAction("fill", "#d6ecfb").addAction("beginPath").addAction("moveTo", 0, 0.048).addAction("bezierCurveTo", -0.3321, 0.2934, -0.9529, 0.4954, -1.1829, 0.1936).addAction("bezierCurveTo", -1.3666, -0.0175, -1.1858, -0.1859, -1.0728, -0.3006).addAction("bezierCurveTo", -1.0968, -0.4598, -1.1441, -0.7023, -0.8714, -0.7651).addAction("bezierCurveTo", -0.5079, -0.8741, -0.1244, -0.3457, 0, 0.048).addAction("closePath").addAction("fill", "#ffffff").addAction("stroke", "#8fb8dc", 0.07, 0).addAction("beginPath").addAction("moveTo", -0.0913, 0.0183).addAction("bezierCurveTo", -0.3715, 0.1039, -0.5997, 0.0298, -0.6848, -0.1745).addAction("bezierCurveTo", -0.4959, -0.2898, -0.2676, -0.2156, -0.0913, 0.0183).addAction("closePath").addAction("fill", "#d6ecfb").addAction("beginPath").addAction("moveTo", 0.264, 0.048).addAction("bezierCurveTo", 0.264, 0.1938, 0.1458, 0.312, 0, 0.312).addAction("bezierCurveTo", -0.1458, 0.312, -0.264, 0.1938, -0.264, 0.048).addAction("bezierCurveTo", -0.264, -0.0978, -0.1458, -0.216, 0, -0.216).addAction("bezierCurveTo", 0.1458, -0.216, 0.264, -0.0978, 0.264, 0.048).addAction("closePath").addAction("fill", "#72c4f1").addAction("stroke", "#3d8fcc", 0.048, 0)
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .addCustomStat("#6171ff", "Range", 600)
        .setDescription("Heals you while you defend. Heals far more around frozen mobs."),

    // Each scale carries a fifth of the Pinecone's health, damage and freeze.
    new PetalConfig("Frozen Pinecone.projectile", 22.5 * 100, 4.4, 4.4, 8.5).setSize(.8)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 1, 0).addAction("bezierCurveTo", 1, 0.55, 0.55, 0.8, 0, 0.8).addAction("bezierCurveTo", -0.55, 0.8, -1, 0.4, -1, 0).addAction("bezierCurveTo", -1, -0.4, -0.55, -0.8, 0, -0.8).addAction("bezierCurveTo", 0.55, -0.8, 1, -0.55, 1, 0).addAction("closePath").addAction("fill", "#74c5fa").addAction("stroke", "#5896d8", 0.18, 0)
        )
        .setDescription("[object null object]"),

    new PetalConfig("Permafrost", 22.5 * 3.25, 1, 1).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -1.08, 0.56).addAction("quadraticCurveTo", -1.12, 0.2, -0.68, 0.2).addAction("lineTo", -0.44, -0.32).addAction("lineTo", -0.2, 0.12).addAction("lineTo", 0.08, -0.96).addAction("lineTo", 0.4, 0.12).addAction("lineTo", 0.72, -0.24).addAction("lineTo", 0.8, 0.2).addAction("quadraticCurveTo", 1.16, 0.24, 1.08, 0.6).addAction("quadraticCurveTo", 1, 0.96, 0, 0.96).addAction("quadraticCurveTo", -1, 0.96, -1.08, 0.56).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#4e92d3", 0.14, 0).addAction("beginPath").addAction("moveTo", 0.08, -0.96).addAction("lineTo", 0.08, 0.32).addAction("lineTo", -0.2, 0.12).addAction("closePath").addAction("fill", "#b4eefd").addAction("beginPath").addAction("moveTo", -0.44, -0.32).addAction("lineTo", -0.4, 0.32).addAction("lineTo", -0.68, 0.2).addAction("closePath").addAction("fill", "#b4eefd").addAction("beginPath").addAction("moveTo", 0.72, -0.24).addAction("lineTo", 0.68, 0.32).addAction("lineTo", 0.4, 0.12).addAction("closePath").addAction("fill", "#b4eefd").addAction("beginPath").addAction("moveTo", -0.72, 0.6).addAction("quadraticCurveTo", 0, 0.84, 0.72, 0.6).addAction("stroke", "#b4eefd", 0.12, 0)
        )
        .setDescription("It's sticky and will slow your enemies down."),

    new PetalConfig("Hailstone", 22.5 * 3, 64.2, 33.3, 82.5).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -0.44, -0.8).addAction("lineTo", 0.24, -1.04).addAction("lineTo", 0.84, -0.56).addAction("lineTo", 0.96, 0.28).addAction("lineTo", 0.44, 0.96).addAction("lineTo", -0.36, 0.88).addAction("lineTo", -0.96, 0.32).addAction("lineTo", -0.88, -0.44).addAction("closePath").addAction("fill", "#a5e4fc").addAction("beginPath").addAction("moveTo", -0.88, -0.44).addAction("lineTo", -0.04, -0.04).addAction("lineTo", -0.44, -0.8).addAction("closePath").addAction("fill", "#8ddafb").addAction("beginPath").addAction("moveTo", 0.24, -1.04).addAction("lineTo", -0.04, -0.04).addAction("lineTo", 0.84, -0.56).addAction("closePath").addAction("fill", "#e8fcff").addAction("beginPath").addAction("moveTo", -0.04, -0.04).addAction("lineTo", 0.96, 0.28).addAction("lineTo", 0.44, 0.96).addAction("closePath").addAction("fill", "#5cc8f7").addAction("beginPath").addAction("moveTo", -0.96, 0.32).addAction("lineTo", -0.04, -0.04).addAction("lineTo", -0.36, 0.88).addAction("closePath").addAction("fill", "#c9f5fe").addAction("beginPath").addAction("moveTo", -0.44, -0.8).addAction("lineTo", 0.24, -1.04).addAction("lineTo", 0.84, -0.56).addAction("lineTo", 0.96, 0.28).addAction("lineTo", 0.44, 0.96).addAction("lineTo", -0.36, 0.88).addAction("lineTo", -0.96, 0.32).addAction("lineTo", -0.88, -0.44).addAction("closePath").addAction("stroke", "#4e92d3", 0.14, 0)
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .addCustomStat("#9fffc7", "Bonus Damage", HAILSTONE_EXTRA_DAMAGE)
        .addCustomStat("#4afa99", "Max Bonus Damage", HAILSTONE_MAX_DAMAGE)
        .setDescription("Grows stronger the longer it orbits without striking anything, building up bonus damage every second until it reaches its limit. The accumulated damage is consumed upon hitting an enemy."),

    new PetalConfig("Ice Mirror", 22.5 * 1.5, 51, 3).setIcon(1, 1, "Mirror", 0).setSize(1.6)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, 0.68).addAction("lineTo", 0, 1.04).addAction("stroke", "#4e92d3", 0.28, 0).addAction("beginPath").addAction("moveTo", 0.74, -0.18).addAction("bezierCurveTo", 0.74, 0.3391, 0.4087, 0.76, 0, 0.76).addAction("bezierCurveTo", -0.4087, 0.76, -0.74, 0.3391, -0.74, -0.18).addAction("bezierCurveTo", -0.74, -0.6991, -0.4087, -1.12, 0, -1.12).addAction("bezierCurveTo", 0.4087, -1.12, 0.74, -0.6991, 0.74, -0.18).addAction("closePath").addAction("fill", "#b4eefd").addAction("stroke", "#4e92d3", 0.14, 0).addAction("beginPath").addAction("moveTo", 0.52, -0.18).addAction("bezierCurveTo", 0.52, 0.2176, 0.2872, 0.54, 0, 0.54).addAction("bezierCurveTo", -0.2872, 0.54, -0.52, 0.2176, -0.52, -0.18).addAction("bezierCurveTo", -0.52, -0.5776, -0.2872, -0.9, 0, -0.9).addAction("bezierCurveTo", 0.2872, -0.9, 0.52, -0.5776, 0.52, -0.18).addAction("closePath").addAction("fill", "#d6ecfb").addAction("beginPath").addAction("moveTo", -0.36, 0).addAction("lineTo", 0.2, -0.78).addAction("moveTo", -0.08, 0.36).addAction("lineTo", 0.4, -0.32).addAction("stroke", "#ffffff", 0.16, 0)
        )
        .setDescription("Reflects incoming projectiles, sending them back in the opposite direction at the cost of destroying an equipped Ice Mirror."),

    new PetalConfig("Permafrost.projectile", 2250, 1e5, 15, 5).setSize(45).setEnemySpeedMultiplier(.334, .05).setIgnoreWalls(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -1.08, 0.56).addAction("quadraticCurveTo", -1.12, 0.2, -0.68, 0.2).addAction("lineTo", -0.44, -0.32).addAction("lineTo", -0.2, 0.12).addAction("lineTo", 0.08, -0.96).addAction("lineTo", 0.4, 0.12).addAction("lineTo", 0.72, -0.24).addAction("lineTo", 0.8, 0.2).addAction("quadraticCurveTo", 1.16, 0.24, 1.08, 0.6).addAction("quadraticCurveTo", 1, 0.96, 0, 0.96).addAction("quadraticCurveTo", -1, 0.96, -1.08, 0.56).addAction("closePath").addAction("fill", "#46acee").addAction("stroke", "#4e92d3", 0.14, 0).addAction("beginPath").addAction("moveTo", 0.08, -0.96).addAction("lineTo", 0.08, 0.32).addAction("lineTo", -0.2, 0.12).addAction("closePath").addAction("fill", "#b4eefd").addAction("beginPath").addAction("moveTo", -0.44, -0.32).addAction("lineTo", -0.4, 0.32).addAction("lineTo", -0.68, 0.2).addAction("closePath").addAction("fill", "#b4eefd").addAction("beginPath").addAction("moveTo", 0.72, -0.24).addAction("lineTo", 0.68, 0.32).addAction("lineTo", 0.4, 0.12).addAction("closePath").addAction("fill", "#b4eefd").addAction("beginPath").addAction("moveTo", -0.72, 0.6).addAction("quadraticCurveTo", 0, 0.84, 0.72, 0.6).addAction("stroke", "#b4eefd", 0.12, 0)
        ).addCustomStat("#abcef1", "Freeze Power", tier => tier.freezeAccumulation)
        .setDescription("[object null object]"),

    new PetalConfig("Frost Veil", 22.5 * 3, 30, 1).setSize(2)
        .setSize(1.2)
        .setDescription("A thin veil of frost that takes the cold so you don't have to.")
        .addCustomStat("#9bc7f3", "Freeze Buildup Blocked", "100%")
        .addCustomStat("#ff7755", "Damage Taken From Buildup", "10%")
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("polygon", 6, 1, 0).addAction("closePath")
            .addAction("fill", "#dcf2fb").addAction("stroke", "#a9d3ea", 0.2, 0)
            .addAction("beginPath").addAction("polygon", 6, 0.5, 0).addAction("closePath")
            .addAction("fill", "#f4fbff")),

    new PetalConfig("Lichen", 22.5 * 2.5, 60, 4)
        .setSize(1.2)
        .setDescription("A patient little lichen. It mends you when you're left in peace. Does not stack neither work if you're poisoned.")
        .addCustomStat("#a7f8a1", "Healing", "5% max health/s")
        .addCustomStat("#9bc7f3", "Time Without Being Hit", "5s")
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("circle", -0.35, 0.25, 0.6)
            .addAction("fill", "#93bfa3").addAction("stroke", "#779b84", 0.18, 0)
            .addAction("beginPath").addAction("circle", 0.4, 0.2, 0.55)
            .addAction("fill", "#a9cfa8").addAction("stroke", "#89a888", 0.18, 0)
            .addAction("beginPath").addAction("circle", 0, -0.4, 0.55)
            .addAction("fill", "#93bfa3").addAction("stroke", "#779b84", 0.18, 0)),
];

// desert-maze balance: every sub-petal of a multi-petal flower deals 25% more
// damage (Fire Missile is exempt since its damage scales through setMulti too,
// eggs are exempt so their summon petals keep the WhiteHole.js stats).
/*for (const petal of petalConfigs) {
    if (petal.name === "Fire Missile" || petal.name.endsWith("Egg")) continue;

    const hasSubPetals = petal.tiers.some(tier => tier.count > 1);
    if (!hasSubPetals) continue;

    for (const tier of petal.tiers) {
        if (tier.count > 1) tier.damage = tier.damage * 1.25;
    }
}*/

// desert-maze balance: Chaos Fire Missile deals double damage.
{
    const fireMissile = petalConfigs.find(p => p.name === "Fire Missile");

    if (fireMissile?.tiers[17]) {
        fireMissile.tiers[17].damage *= 2;
    }
}

// desert-maze balance: from Chaos upward, poison deals 12x the petal's base
// physical damage per second. Poison ticks 22.5 times per second.
for (const petal of petalConfigs) {
    for (let tier = 17; tier < petal.tiers.length; tier++) {
        const data = petal.tiers[tier];

        if (data.poison) {
            data.poison.damage = (12 * data.damage) / 22.5;
        }

        if (data.pentagramAbility?.poison) {
            data.pentagramAbility.poison.damage = (12 * data.damage) / 22.5;
        }
    }
}


export const petalIDOf = name => petalConfigs.findIndex(p => p.name === name);

// After references are set
petalConfigs[petalIDOf("Web")].setShootOut(petalIDOf("web.player.launched"));
petalConfigs[petalIDOf("Resin")].setShootOut(petalIDOf("Resin.projectile"));
petalConfigs[petalIDOf("Permafrost")].setShootOut(petalIDOf("Permafrost.projectile"));
petalConfigs[petalIDOf("Peas")].setSplits(petalIDOf("Pea.projectile"), 4);
petalConfigs[petalIDOf("Grapes")].setSplits(petalIDOf("projectile.grape"), 4);
petalConfigs[petalIDOf("Pomegranate")].setSplits(petalIDOf("projectile.pomegranate"), 4);
petalConfigs[petalIDOf("Fiberglass")].setSplits(petalIDOf("Fiberglass.projectile"), 8);
petalConfigs[petalIDOf("Ice Crystal")].setSplits(petalIDOf("crystal.projectile"), 8);
petalConfigs[petalIDOf("Blackberries")].setSplits(petalIDOf("projectile.blackberries"), 4);

// Stats for custom petals, built from the values above. This runs after the
// balance passes, so numbers based on petal damage are final.
{
    const petal = name => petalConfigs.find(p => p.name === name);
    const rarityName = i => tiers[Math.min(i, tiers.length - 1)].name;
    const percent = value => `${formatScaledNumber(value * 100)}%`;
    const unlocked = table => Object.keys(table).map(Number);
    const describe = (name, text, table = null) => petal(name).tiers.forEach((tier, i) => {
        tier.description = !table || table[i] !== undefined ? text : "How did you get this?";
    });
    // Label colors, so each custom stat is easy to tell apart
    const statColors = {
        "Converts Mobs From": "#ff8fa3",
        "Summon Rarity": "#ff66c4",
        "Summon Lifetime": "#d9a6ff",
        "Min Mob Rarity": "#8ee6a0",
        "Max Mob Rarity": "#3ddc84",
        "Max Mob Rarity (capped)": "#2fd3a5",
        "Freeze Duration": "#8fd8ff",
        "Damage Reduction": "#7fdfe8",
        "Dupe Chance": "#b6f25c",
        "Horns Up To": "#f5c26b",
        "Maximum Mobs": "#e8a15a",
        "Wave Speed": "#ffe066",
        "Shadow Time": "#a99bd6",
        "Reload Reduction": "#ffd23f",
        "Crit Chance": "#ffb347",
        "Crit Damage": "#ff5c5c",
        "Pacify Chance": "#f7b2e0",
        "Pacify Duration": "#c9b6ff",
        "Armor Reduction": "#b8c4d0",
        "Debuff Duration": "#c3a6c9",
        "Boss Instakill Below": "#e0567a",
        "Pass Through Mobs": "#d2b48c",
        "Ability Cooldown": "#f1deab",
        "Damage Below 50% Health": "#ff9466",
        "Extra Targets": "#7ab8ff",
        "Freeze Passed On": "#abcef1",
        "Damage To Frozen": "#5ec8f2",
        "Healing Near Frozen Mobs": "#a7f8a1",
    };
    const stat = (name, label, value, table = null, color = statColors[label] ?? "#a7f8f1") =>
        petal(name).addCustomStat(color, label, value, table && unlocked(table));

    const ruby = petal("Ruby");
    for (const [tier, { lifetime, steps }] of Object.entries(RUBY_TABLE)) {
        const min = steps[0][0];
        const top = tiers.length - 1;
        const summonFor = mob => steps.findLast(([from]) => mob >= from)[1];

        ruby.setTierRubyAbility(Number(tier)).SummonLifetime(lifetime * 1000).MinimumSummonRarity(min, summonFor(min));
        for (let mob = min + 1; mob < top; mob++) ruby.SummonRarity(mob, summonFor(mob));
        ruby.MaximumSummonRarity(top, summonFor(top)).endTierRubyAbility();
    }
    describe("Ruby", "Turns everything you kill into summons with the power of friendship.", RUBY_TABLE);
    stat("Ruby", "Converts Mobs From", (_, i) => rarityName(RUBY_TABLE[i].steps[0][0]), RUBY_TABLE);
    stat("Ruby", "Summon Rarity", (_, i) => RUBY_TABLE[i].steps.map(([from, summon], n, steps) => {
        if (steps.length === 1) return rarityName(summon);

        const next = steps[n + 1];
        const range = next ? `${rarityName(from)} to ${rarityName(next[0] - 1)}` : `${rarityName(from)}+`;
        return `${rarityName(summon)} (${range})`;
    }).join(", "), RUBY_TABLE);
    stat("Ruby", "Summon Lifetime", (_, i) => `${RUBY_TABLE[i].lifetime}s`, RUBY_TABLE);

    const emerald = petal("Emerald");
    for (const [tier, { min, max }] of Object.entries(EMERALD_TABLE)) {
        emerald.setTierEmeraldAbility(Number(tier)).MinimumMobRarity(min).MaximumMobRarity(max).endTierEmeraldAbility();
    }
    describe("Emerald", "Dupes mobs, pretty magical if you ask me.", EMERALD_TABLE);
    stat("Emerald", "Min Mob Rarity", (_, i) => rarityName(EMERALD_TABLE[i].min), EMERALD_TABLE);
    stat("Emerald", "Max Mob Rarity (capped)", (_, i) => rarityName(EMERALD_TABLE[i].max), EMERALD_TABLE);

    const uranium = petal("Uranium");
    for (const [tier, { duration, min, max }] of Object.entries(URANIUM_TABLE)) {
        uranium.setTierUraniumAbility(Number(tier)).setUraniumAbility(duration * 1000, 1000)
            .setMinimumMobForUraniumAbility(min).setMaximumMobForUraniumAbility(max).setEndTierUraniumAbility();
    }
    describe("Uranium", "Freezes mobs and stops them from firing projectiles for an amount of time.", URANIUM_TABLE);
    stat("Uranium", "Freeze Duration", (_, i) => `${URANIUM_TABLE[i].duration}s`, URANIUM_TABLE);
    stat("Uranium", "Min Mob Rarity", (_, i) => rarityName(URANIUM_TABLE[i].min), URANIUM_TABLE);
    stat("Uranium", "Max Mob Rarity", (_, i) => rarityName(URANIUM_TABLE[i].max), URANIUM_TABLE);

    for (let tier = 4; tier < tiers.length; tier++) {
        petal("Sapphire").setTierSapphireAbility(tier, 0, 1);
    }
    describe("Sapphire", petal("Sapphire").tiers[0].description, petal("Sapphire").sapphireTiers);

    describe("Diamond", "Reduces incoming damage, affecting petals too. Does not reduce poison or lightning damage.", globalThis.DIAMOND_TABLE);
    stat("Diamond", "Damage Reduction", (_, i) => percent(globalThis.DIAMOND_TABLE[i]), globalThis.DIAMOND_TABLE);

    const clover = petal("Clover");
    for (const [tier, chance] of Object.entries(CLOVER_TABLE)) {
        clover.setTierCloverAbility(Number(tier)).setCloverChance(chance).endTierCloverAbility();
    }
    describe("Clover", "Has a chance of duping collected drops while in your main slots. Does not stack.", CLOVER_TABLE);
    stat("Clover", "Dupe Chance", (_, i) => percent(CLOVER_TABLE[i]), CLOVER_TABLE);

    describe("Horn", "If the current wave has ended and few enough mobs remain, calls the next wave and vanquishes the weaker ones without drops.", HORN_TABLE);
    stat("Horn", "Horns Up To", (_, i) => HORN_TABLE[i].upTo, HORN_TABLE);
    stat("Horn", "Maximum Mobs", (_, i) => HORN_TABLE[i].maxMobs, HORN_TABLE);

    describe("Card", "Speeds up the wave. Does not stack.");
    stat("Card", "Wave Speed", (_, i) => `x${(CARD_SPEED_TABLE[i] ?? CARD_SPEED_TABLE.at(-1)).toFixed(2)}`);

    describe("Shade", "The remains of a dark soul. Upon being killed, hold on to life for just a bit longer. Does not stack.");
    stat("Shade", "Shadow Time", (_, i) => `${globalThis.SHADE_TIMEOUT_TABLE[i]}s`);

    describe("Blood Light", "Deals high damage, but at the cost of damaging you.");
    stat("Blood Light", "Self Damage", tier => formatScaledNumber(tier.damage * tier.bloodLight.ratio), null, "#ff7755");

    describe("Golden Leaf", "A golden leaf with a mystical regenerational power.");
    stat("Golden Leaf", "Reload Reduction", tier => `${tier.reloadReduction}%`);

    describe("Starfish", `A leg of a starfish. It will heal you quite effectively while you are under ${percent(STARFISH_HEAL_BELOW)} health.`);

    describe("Dice", "Sometimes hits far harder. Clover's dupe chance raises the crit chance, and Clovers stack.");
    stat("Dice", "Crit Chance", percent(DICE_CRIT.chance));
    stat("Dice", "Crit Damage", `x${DICE_CRIT.multiplier}`);

    describe("Resin", "It's sticky and will slow your enemies down. Each collision with its projectiles can rarely pacify a mob.");
    stat("Resin", "Pacify Chance", percent(RESIN_PACIFY_CHANCE));
    stat("Resin", "Pacify Duration", "5 min");

    describe("Pine Needle", "Summons 3 pine needles that orbit around you.");

    stat("Zinc", "Armor Reduction", (_, i) => `${globalThis.ZINC_TABLE[i]}%`);
    stat("Zinc", "Debuff Duration", "60s");
    stat("Dark Spine", "Boss Instakill Below", (_, i) => `${percent(globalThis.DARK_SPINE_TABLE[i])} health`);
    stat("Salt", "Body Damage", tier => `+${formatScaledNumber(tier.bodyDamageBonus ?? 0)}`, null, "#ff7755");
    stat("Shovel", "Pass Through Mobs", "5s");
    stat("Shovel", "Ability Cooldown", "70s");
    stat("Copper", "Damage Below 50% Health", "x15");
    stat("Aurora", "Extra Targets", 3);
    stat("Aurora", "Freeze Passed On", "75%, 50%, 25%");
    stat("Ice Shard", "Damage To Frozen", "x10");
    stat("Frostflower", "Healing Near Frozen Mobs", "x10");
}

export const mobConfigs = [
    new MobConfig("Ladybug", 25, 10, 25, 2.5)
        .addDrop(petalIDOf("Light"))
        .addDrop(petalIDOf("Rose"), .6),
    new MobConfig("Rock", 75, 5, 27.5, 0)
        .addDrop(petalIDOf("Rock"))
        .addDrop(petalIDOf("Heavy"), .5, 2),
    new MobConfig("Bee", 15, 25, 25, 4)
        .setMoveInSines(1)
        .setNeutral(1)
        .addDrop(petalIDOf("Stinger"), .7)
        .addDrop(petalIDOf("Pollen"))
        .addDrop(petalIDOf("Honey"), .4),
    new MobConfig("Spider", 20, 10, 20, 4)
        .setAggressive(1)
        .setPoison(5, 3)
        .setProjectile({
            petalIndex: petalIDOf("Web") + 1,
            cooldown: 22.5,
            health: Infinity,
            damage: 0,
            speed: 0,
            range: 175,
            size: 1,
            runs: true,
            nullCollision: true
        })
        .addDrop(petalIDOf("Faster"))
        .addDrop(petalIDOf("Web"), .5)
        .addDrop(petalIDOf("Third Eye"), .025, 5),
    new MobConfig("Beetle", 30, 10, 30, 3, 10)
        .setAggressive(1)
        .addDrop(petalIDOf("Iris"))
        .addDrop(petalIDOf("Pincer"), .8)
        .addDrop(petalIDOf("Beetle Egg"), .225),
    new MobConfig("Leafbug", 35, 3.5, 30, 2.5)
        .setNeutral(1)
        .setDamageReduction(.13)
        .addDrop(petalIDOf("Leaf"))
        .addDrop(petalIDOf("Bone"), .5)
        .addDrop(petalIDOf("Cactus"), .25),
    new MobConfig("Roach", 30, 5, 30, 5.5)
        .setNeutral(1)
        .addDrop(petalIDOf("Antennae"), 1, 2)
        .addDrop(petalIDOf("Magnolia"), .6)
        .addDrop(petalIDOf("Bone"), .6),
    new MobConfig("Hornet", 35, 15, 30, 3)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Missile"),
            cooldown: 22.5 * 2,
            health: 4,
            damage: 5,
            speed: 3.75,
            range: 55
        })
        .addDrop(petalIDOf("Missile"))
        .addDrop(petalIDOf("Antennae"), 1, 2)
        .addDrop(petalIDOf("Orange")),
    new MobConfig("Mantis", 35, 10, 32.5, 2)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Pea.projectile"),
            cooldown: 22.5 * 6.25,
            health: 1.25,
            damage: 1.5,
            speed: 4.5,
            range: 55,
            size: .2,
            multiShot: {
                count: 3,
                delay: 256
            }
        })
        .addDrop(petalIDOf("Peas"))
        .addDrop(petalIDOf("Antennae"), .5, 2),
    new MobConfig("Pupa", 40, 10, 33, 1, 18)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Rock"),
            cooldown: 22.5 * 3.5,
            health: .8 * .5,
            damage: 1.1,
            speed: 4,
            range: 45,
            size: .3,
            multiShot: {
                count: 5,
                delay: 10,
                spread: .2
            }
        })
        .addDrop(petalIDOf("Rock"))
        .addDrop(petalIDOf("Wing"))
        .addDrop(petalIDOf("Heavy"), .5, 2),
    new MobConfig("Sandstorm", 45, 15, 35, 3, 26)
        .setSandstormMovement(1)
        .addDrop(petalIDOf("Sand"))
        .addDrop(petalIDOf("Glass"), .7)
        .addDrop(petalIDOf("Stick"), .2, 2),
    new MobConfig("Scorpion", 45, 54.5, 32.5, 3, 12)
        .setAggressive(1)
        .setStrafes(30, 15, 1.25)
        .setProjectile({
            petalIndex: petalIDOf("Scorpion Missile.projectile"), /*Scorpion Missile.projectile"*/
            cooldown: 22.5 * 2,
            health: .05,
            damage: .01,
            speed: 5,
            range: 800,
            size: .2
        })
        //        .addCustomStat("#abcef1", "Projectile Freeze Power", tier => tier.projectile.freezeAccumulation)
        .addDrop(petalIDOf("Pincer"))
        .addDrop(petalIDOf("Iris")),
    new MobConfig("Demon", 100, 7.5, 35, 1)
        .setAggressive(1)
        .setPushability(0.8)
        .setProjectile({
            petalIndex: petalIDOf("Missile"),
            cooldown: 22.5 * 5,
            health: 1,
            damage: 1,
            speed: 5,
            range: 120,
            size: .1334,
            multiShot: {
                count: 4,
                delay: 128,
                spread: .5
            }
        })
        .addDrop(petalIDOf("Bone"))
        .addDrop(petalIDOf("Lightning"), .2)
        .addDrop(petalIDOf("Fire Spellbook"), .03),
    new MobConfig("Jellyfish", 62, 74, 35, 2.5, 43)
        .setAggressive(1)
        .setLightning([75, 75, 75, 65, 65, 65, 55, 55, 55, 45, 35, 25], [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8], 125, 2 * .5 * .85 * 1.25 * 2.5 * 5)
        .addDrop(petalIDOf("Lightning"))
        .addDrop(petalIDOf("Jelly")),
    new MobConfig("Cactus", 50, 20, 30, 0, 14)
        .setPushability(0.5)
        .addDrop(petalIDOf("Cactus"))
        .addDrop(petalIDOf("Stinger"), .8),
    new MobConfig("Baby Ant", 100, 0.5, 15, 2)
        .addDrop(petalIDOf("Light"), .5)
        .addDrop(petalIDOf("Faster"), .5)
        .addDrop(petalIDOf("Rice"), .5),
    new MobConfig("Worker Ant", 150, 0.5, 15, 3.25)
        .setNeutral(1)
        .addDrop(petalIDOf("Light"), .5)
        .addDrop(petalIDOf("Leaf"), .5)
        .addDrop(petalIDOf("Corn"), .5),
    new MobConfig("Soldier Ant", 25, 5, 20, 3.75)
        .setSizeStep(2)
        .setAggressive(1)
        .addDrop(petalIDOf("Faster"), .5)
        .addDrop(petalIDOf("Wing"), .5),
    new MobConfig("Queen Ant", 100, 5, 25, 3.5)
        .setAggressive(1)
        .setPushability(0.8)
        .addDrop(petalIDOf("Dahlia"))
        .addDrop(petalIDOf("Dirt"), .5)
        .addDrop(petalIDOf("Ant Egg"), .8),
    new MobConfig("Ant Hole", 100, 1, 25, 0)
        .setPushability(0)
        .addDrop(petalIDOf("Dirt"))
        .addDrop(petalIDOf("Ant Egg"), .5),
    new MobConfig("Baby Fire Ant", 10, 10, 15, 2, 8)
        .setSizeStep(2)
        .addDrop(petalIDOf("Light"), .5)
        .addDrop(petalIDOf("Yucca"), .5),
    new MobConfig("Worker Fire Ant", 15, 10, 15, 3.25, 7)
        .setSizeStep(2)
        .setNeutral(1)
        .addDrop(petalIDOf("Light"), .5)
        .addDrop(petalIDOf("Yucca"), .5),
    new MobConfig("Soldier Fire Ant", 25, 10, 15, 3.5, 6)
        .setSizeStep(2)
        .setAggressive(1)
        .addDrop(petalIDOf("Faster"), .5)
        .addDrop(petalIDOf("Glass"), .5),
    new MobConfig("Queen Fire Ant", 100, 10, 25, 3.5, 22)
        .setSizeStep(2)
        .setAggressive(1)
        .setPushability(0.8)
        .addDrop(petalIDOf("Primrose"), .5)
        .addDrop(petalIDOf("Dirt"), .5)
        .addDrop(petalIDOf("Ant Egg"), .8),
    new MobConfig("Fire Ant Hole", 250, 2, 22, 0, 20)
        .setPushability(0)
        .addDrop(petalIDOf("Dirt"))
        .addDrop(petalIDOf("Ant Egg"), .5)
        .addDrop(petalIDOf("Magnet"), .5, 2),
    new MobConfig("Baby Termite", 15, 5, 15, 2)
        .setDamageReduction(.1)
        .setDamageReflection(.05, .5)
        .addDrop(petalIDOf("Bone"), .5)
        .addDrop(petalIDOf("Amulet"), .15),
    new MobConfig("Worker Termite", 20, 5, 15, 3.25)
        .setNeutral(1)
        .setDamageReduction(.1)
        .setDamageReflection(.05, .5)
        .addDrop(petalIDOf("Bone"), .5)
        .addDrop(petalIDOf("Amulet"), .15),
    new MobConfig("Soldier Termite", 30, 5, 15, 3.5)
        .setAggressive(1)
        .setDamageReduction(.1)
        .setDamageReflection(.05, .5)
        .addDrop(petalIDOf("Bone"), .5)
        .addDrop(petalIDOf("Amulet"), .15),
    new MobConfig("Termite Overmind", 150, 2, 30, .5)
        .setAggressive(1)
        .setPushability(0.5)
        .setDamageReduction(.1)
        .setDamageReflection(.05, .5)
        .addDrop(petalIDOf("Ant Egg"), .5)
        .addDrop(petalIDOf("Amulet"), .4),
    new MobConfig("Termite Mound", 150, 1, 30, 0)
        .setDamageReduction(.1)
        .setPushability(0)
        .addDrop(petalIDOf("Dirt"))
        .addDrop(petalIDOf("Armor"), .75)
        .addDrop(petalIDOf("Magnet"), .5),
    new MobConfig("Ant Egg", 20, 1, 15, 0)
        .addDrop(petalIDOf("Ant Egg")),
    new MobConfig("Queen Ant Egg", 20, 1, 15, 0),
    new MobConfig("Fire Ant Egg", 20, 2, 15, 0, 11)
        .setSizeStep(2)
        .addDrop(petalIDOf("Ant Egg")),
    new MobConfig("Queen Fire Ant Egg", 20, 2, 15, 0)
        .setSizeStep(2),
    new MobConfig("Termite Egg", 30, 1, 15, 0)
        .addDrop(petalIDOf("Ant Egg")),
    new MobConfig("Evil Ladybug", 25, 15, 25, 2.5)
        .setAggressive(1)
        .setDamageReduction(.125)
        .addDrop(petalIDOf("Dahlia"))
        .addDrop(petalIDOf("Yin Yang"), .15),
    new MobConfig("Shiny Ladybug", 25, 10, 25, 2.5, 17)
        .setNeutral(1)
        .addDrop(petalIDOf("Primrose"))
        .addDrop(petalIDOf("Yggdrasil"), .15, 3),
    new MobConfig("Angelic Ladybug", 55, 15, 25, 2.5)
        .setNeutral(1)
        .setDamageReflection(.05, .5)
        .addDrop(petalIDOf("Dahlia"))
        .addDrop(petalIDOf("Yin Yang"), .15)
        .addDrop(petalIDOf("Third Eye"), .05, 3),
    new MobConfig("Centipede", 25, 10, 22.5, 3.5)
        .setNeutral(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Peas"), .5)
        .addDrop(petalIDOf("Leaf"), .5),
    new MobConfig("Centipede", 25, 10, 22.5, 3.5)
        .setSystem(1)
        .setNeutral(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Peas"), .5)
        .addDrop(petalIDOf("Leaf"), .5),
    new MobConfig("Desert Centipede", 20, 10, 16, 5, 26)
        .setDesertCentipedeMovement(1)
        .addDrop(petalIDOf("Powder"), .5)
        .addDrop(petalIDOf("Sand"), .5),
    new MobConfig("Desert Centipede", 20, 10, 16, 5, 26)
        .setSystem(1)
        .setDesertCentipedeMovement(1)
        .addDrop(petalIDOf("Powder"), .5)
        .addDrop(petalIDOf("Sand"), .5),
    new MobConfig("Evil Centipede", 25, 10, 22.5, 3.5)
        .setAggressive(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Iris"), .5)
        .addDrop(petalIDOf("Grapes"), .5),
    new MobConfig("Evil Centipede", 25, 10, 22.5, 3.5)
        .setSystem(1)
        .setAggressive(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Iris"), .5)
        .addDrop(petalIDOf("Grapes"), .5),
    new MobConfig("Dandelion", 25, 10, 22.5, 0)
        .setPushability(0.5)
        .addDrop(petalIDOf("Dandelion"))
        .addDrop(petalIDOf("Pollen"), .5),
    new MobConfig("Sponge", 35, 3, 30, 0)
        .addDrop(petalIDOf("Sponge")),
    new MobConfig("Bubble", 1, 1, 30, 0)
        .addDrop(petalIDOf("Bubble"), .8)
        .addDrop(petalIDOf("Air"), .8),
    new MobConfig("Shell", 40, 10, 32.5, 25)
        .setMovesInBursts(1)
        .setNeutral(1)
        .addDrop(petalIDOf("Shell"), .8)
        .addDrop(petalIDOf("Pearl"), .5)
        .addDrop(petalIDOf("Magnet"), .2),
    new MobConfig("Starfish", 30, 10, 30, 4)
        .setAggressive(1)
        .setSpins(1)
        .setHealing(.007)
        .setFleeAtLowHealth(.35)
        .addDrop(petalIDOf("Starfish"), .85)
        .addDrop(petalIDOf("Sand"), .85),
    new MobConfig("Leech", 25, 3.5, 16, 5.5)
        .setAggressive(1)
        .addDrop(petalIDOf("Fang"))
        .addDrop(petalIDOf("Faster")),
    new MobConfig("Maggot", 30, 10, 35, 2)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Goo"),
            cooldown: 22.5 * 2.75,
            health: 2,
            damage: 1,
            speed: 3,
            range: 45,
            size: .35
        })
        .addDrop(petalIDOf("Goo"))
        .addDrop(petalIDOf("Maggot Poo"), .5)
        .addDrop(petalIDOf("Dirt"), .65),
    new MobConfig("Firefly", 30, 10, 25, 4)
        .setMoveInSines(1)
        .addDrop(petalIDOf("Wing"))
        .addDrop(petalIDOf("Lightbulb"), .6)
        .addDrop(petalIDOf("Battery"), .4),
    new MobConfig("Bumblebee", 25, 15, 30, 5)
        .setMoveInSines(1)
        .setBumblebeeMovement(1)
        .setProjectile({
            petalIndex: petalIDOf("Pollen"),
            cooldown: 22.5 * .5,
            health: 1,
            damage: 1,
            speed: 0,
            range: 90
        })
        .addDrop(petalIDOf("Pollen"))
        .addDrop(petalIDOf("Honey")),
    new MobConfig("Moth", 25, 10, 25, 3, 13)
        .setMoveInSines(1)
        .setNeutral(1)
        .setFleeAtLowHealth(1)
        .addDrop(petalIDOf("Wing"))
        .addDrop(petalIDOf("Lightbulb"), .6)
        .addDrop(petalIDOf("Dust"), .4),
    new MobConfig("Fly", 15, 2.5, 20, 6)
        .setAggressive(1)
        .setMoveInSines(1)
        .addDrop(petalIDOf("Wing"))
        .addDrop(petalIDOf("Faster"), .8)
        .addDrop(petalIDOf("Third Eye"), .02, 5),
    new MobConfig("Square", 50, 3.5, 30, 0)
        .addDrop(petalIDOf("Square Egg")),
    new MobConfig("Triangle", 100, 5.5, 32.5, 0)
        .addDrop(petalIDOf("Triangle Egg")),
    new MobConfig("Pentagon", 150, 7.5, 35, 0)
        .addDrop(petalIDOf("Pentagon Egg")),
    new MobConfig("Hell Beetle", 35, 15, 35, 4)
        .setAggressive(1)
        .setPushability(0.8)
        .addDrop(petalIDOf("Dust"), .8)
        .addDrop(petalIDOf("Pincer"), .8)
        .addDrop(petalIDOf("Beetle Egg"), .8),
    new MobConfig("Hell Spider", 25, 15, 20, 4)
        .setAggressive(1)
        .setPoison(5, 3)
        .setPushability(0.8)
        .addDrop(petalIDOf("Faster"))
        .addDrop(petalIDOf("Web"), .5)
        .addDrop(petalIDOf("Dahlia"), .5)
        .setProjectile({
            petalIndex: petalIDOf("Web") + 1,
            cooldown: 22.5,
            health: Infinity,
            damage: 0,
            speed: 0,
            range: 175,
            size: 1,
            runs: true,
            nullCollision: true
        }),
    new MobConfig("Hell Yellowjacket", 65, 5, 25, 4)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Missile"),
            cooldown: 22.5 * 4,
            health: 4,
            damage: 4,
            speed: 4.5,
            range: 65,
            aimbot: true
        })
        .setPushability(0.8)
        .addDrop(petalIDOf("Missile"))
        .addDrop(petalIDOf("Antennae"), 1, 2),
    new MobConfig("Termite Overmind Egg", 20, 1, 15, 0),
    new MobConfig("Spirit", 1e-15, 0, 35, 1)
        .setSpins(4, 1)
        .addDrop(petalIDOf("Candy"), .1),
    new MobConfig("Wasp", 40, 15, 35, 3)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Wasp Missile.projectile"),
            cooldown: 22.5 * 5,
            health: 13,
            damage: 1.25,
            speed: 2.5,
            range: 185,
            multiShot: {
                count: 3,
                delay: 256,
                spread: .2
            }
        })
        .addDrop(petalIDOf("Missile"))
        .setPushability(.8)
        .addDrop(petalIDOf("Antennae"), 1, 2)
        .addDrop(petalIDOf("Pollen"), .4),
    new MobConfig("Stickbug", 15, 4, 10, 6.5)
        .setAggressive(1)
        .setPoison(2, 4)
        .addDrop(petalIDOf("Iris"), .75)
        .addDrop(petalIDOf("Powder")),
    new MobConfig("Shrub", 25, 10, 30, 0)
        .setPoison(3, 5)
        .setPushability(0.5)
        .addDrop(petalIDOf("Iris"), .75)
        .addDrop(petalIDOf("Shrub"), .6)
        .addDrop(petalIDOf("Leaf")),
    new MobConfig("Hell Centipede", 25, 10, 22.5, 4)
        .setAggressive(1)
        .setSize(22.5)
        .addDrop(petalIDOf("Powder"), .5)
        .addDrop(petalIDOf("Dust"), .5),
    new MobConfig("Hell Centipede", 25, 10, 22.5, 4)
        .setSystem(1)
        .setAggressive(1)
        .setSize(22.5)
        .addDrop(petalIDOf("Powder"), .5)
        .addDrop(petalIDOf("Dust"), .5),
    new MobConfig("Wilt", 25, 10, 30, 0)
        .setPushability(0)
        .addDrop(petalIDOf("Branch"))
        .addDrop(petalIDOf("Leaf"), .6),
    new MobConfig("Wilt", 25, 10, 15, 2.75)
        .setSystem(1)
        .setAggressive(1)
        .addDrop(petalIDOf("Branch"))
        .addDrop(petalIDOf("Leaf"), .6),
    new MobConfig("Pumpkin", 40, 10, 20, 0)
        .setSize(20)
        .addDrop(petalIDOf("Leaf"), .5)
        .addDrop(petalIDOf("Candy"), .6)
        .addDrop(petalIDOf("Lantern"), .1),
    new MobConfig("Jack O' Lantern", 40, 10, 20, 0)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Candy"),
            cooldown: 22.5 * .175,
            health: 1,
            damage: 1,
            speed: 5,
            range: 20,
            size: .4
        })
        .addDrop(petalIDOf("Rock"), .8)
        .addDrop(petalIDOf("Candy"), .6)
        .addDrop(petalIDOf("Lantern"), .1),
    new MobConfig("Crab", 30, 10, 30, 7)
        .setAggressive(1)
        .setStrafes(125, 25, .5)
        .addDrop(petalIDOf("Sand"), .4)
        .addDrop(petalIDOf("Claw"), .8),
    new MobConfig("Tank", 50, 3, 20, 2)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Bullet.projectile"),
            cooldown: 22.5 * .75,
            health: 7.5,
            damage: 2.5,
            speed: 2.5,
            range: 22.5 * 1.5,
            size: .3,
            aimbot: true
        })
        .addDrop(petalIDOf("Square Egg"), .1)
        .addDrop(petalIDOf("Triangle Egg"), .05)
        .addDrop(petalIDOf("Pentagon Egg"), .01),
    new MobConfig("Oracle", 1000, 100, 25, 0),
    new MobConfig("Assembler", 1000, 100, 20, 0),
    new MobConfig("Winter Baby Ant", 10, 5, 15, 2, 10, 10, 18)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage),
    new MobConfig("Winter Worker Ant", 15, 5, 15, 3.25, 10, 11, 12.5)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setNeutral(1),
    new MobConfig("Winter Soldier Ant", 25, 5, 15, 3.5, 10, 12, 8)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setAggressive(1),
    new MobConfig("Winter Queen Ant", 100, 5, 25, 3.5, 10, 28, 3)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setAggressive(1),
    new MobConfig("Winter Ant Replete", 50, 5, 15, 2, 10, 35, 8)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setAggressive(1),
    new MobConfig("Winter Ant Egg", 20, 2, 15, 0, 10, 10, 10)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage),
    new MobConfig("Winter Queen Ant Egg", 20, 1, 15, 0, 10, 10, 10)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage),
    new MobConfig("Winter Ant Burrow", 100, 1, 25, 0, 2, 10, 25)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setPushability(0),
    new MobConfig("Snow Moth", 30, 15, 35, 4.5, 10, 12, 8).setAggressive(1)
        .setMoveInSines(1)
        .setBumblebeeMovement(1)
        .setProjectile({
            petalIndex: petalIDOf("Hailstone"),
            cooldown: 22.5 * .5,
            health: 1,
            damage: 1,
            speed: 0,
            range: 200
        })
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage),
    new MobConfig("Sandstone", 75, 5, 32, 0, 15)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 7, 1, .3, 0).addAction("paint", "#d4be94", .225, .2).addAction("beginPath").addAction("dipPolygon", 8, .6, .3, 0).addAction("fill", "#dbc9a6").addAction("beginPath").addAction("dipPolygon", 8, .4, .3, 0).addAction("fill", "#d4be94")
        ),
    new MobConfig("Beetle Pod", 40, 2, 30, 0, 11)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 7, 1.1, 1, Math.PI).addAction("paint", "#7e519a", .2, .2).addAction("beginPath").addAction("circle", 0, 0, 1).addAction("paint", "#7e519a", .2, .2).addAction("beginPath").addAction("circle", 0, 0, .5).addAction("fill", "#915db0")
        ),
    new MobConfig("Beetle Hole", 300, 2, 35, 0, 25).setPushability(0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 7, 1.1, 1, 0).addAction("fill", "#774c91").addAction("beginPath").addAction("circle", 0, 0, 1).addAction("fill", "#774c91").addAction("beginPath").addAction("dipPolygon", 6, .75 + .06, .75, Math.PI * 1.5).addAction("fill", "#69437f").addAction("beginPath").addAction("circle", 0, 0, .75).addAction("fill", "#69437f").addAction("beginPath").addAction("dipPolygon", 5, .5 + .05, .5, 0).addAction("fill", "#5a3a6e").addAction("beginPath").addAction("circle", 0, 0, .5).addAction("fill", "#5a3a6e")
        ),
    new MobConfig("ӇЄҲƛƓƠƝ", 300, 22, 30, 0, 50)
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("opacity", 0.5)
            .addAction("polygon", 6, 1.2, 1)
            .addAction("fill", "#c73626")
            .addAction("stroke", "#853d35", 0.2, 0)
            .addAction("closePath")
            .addAction("beginPath")
            .addAction("opacity", 1)
            .addAction("polygon", 6, 1.1, 1)
            .addAction("fill", "#c73626")
            .addAction("stroke", "#853d35", 0.2, 0)
            .addAction("closePath")
        )
    ,
    new MobConfig("Shiny Soldier Ant", 12, 22, 15, 5).setSizeStep(2).setAggressive(1).setLightning([75, 75, 75, 65, 65, 65, 55, 55, 55, 45, 35, 25], [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8], 313, 2 * .5 * 1.25 * 2.5 * 5).setProjectile({
        petalIndex: petalIDOf("Missile"),
        cooldown: 45,
        health: 0.000000000002,
        damage: 0.00000000002,
        speed: 5,
        range: 850,
        size: .5
    })
        .setDrawing(
            new Drawing()
                .addAction("beginPath")
                .addAction("circle", -1.1, 0, 0.667)
                .addAction("fill", "#f5df16")
                .addAction("stroke", "#d6c52b", 0.4, 0)
                .addAction("closePath")
                .addAction("beginPath")
                .addAction("opacity", 0.3)
                .addAction("ellipse", -0.667, -0.375, 1.6875, 0.625, 18)
                .addAction("ellipse", -0.667, 0.375, 1.6875, 0.625, -18)
                .addAction("fill", "#ffffff")
                .addAction("closePath")
                .addAction("opacity", 1)
                .addAction("beginPath")
                .addAction("moveTo", 0, -0.7)
                .addAction("quadraticCurveTo", 1.25, -0.5, 1.5, -0.4)
                .addAction("stroke", "#2b1d0e", 0.5, 0)
                .addAction("closePath")
                .addAction("beginPath")
                .addAction("moveTo", 0, 0.7)
                .addAction("quadraticCurveTo", 1.25, 0.5, 1.5, 0.4)
                .addAction("stroke", "#2b1d0e", 0.5, 0)
                .addAction("closePath")
                .addAction("beginPath")
                .addAction("circle", 0, 0, 1)
                .addAction("fill", "#f5df16")
                .addAction("stroke", "#d6c52b", 0.4, 0)
                .addAction("closePath")
        )
    ,
    new MobConfig("Desert Shrub", 40, 10, 12, 0, 31).setThornSpawn(0.6, "Thorn.projectile", 14)
        .setDrawing(new Drawing().addAction("beginPath").addAction("dipPolygon", 7, 1, -3, 0).addAction("stroke", "#91775a", .2, 0).addAction("dipPolygon", 5, .7, -3, .4).addAction("stroke", "#91775a", .2, 0).addAction("dipPolygon", 4, .5, -1.5, .3).addAction("stroke", "#91775a", .2, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("rotate", 360 / 7).addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("rotate", 360 / 7).addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("rotate", 360 / 7).addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("rotate", 360 / 7).addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("rotate", 360 / 7).addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("rotate", 360 / 7).addAction("moveTo", 1.05, .065).addAction("lineTo", 1.25, 0).addAction("lineTo", 1.05, -.065).addAction("stroke", "#91775a", .1, 0).addAction("closePath").addAction("rotate", 360 / 7).addAction("beginPath").addAction("dipPolygon", 3, .45, -1, 0).addAction("paint", "#3AB54A", .2, .3).addAction("dipPolygon", 5, .35, -1.5, 0).addAction("paint", "#FC93C5", .2, .2).addAction("beginPath").addAction("circle", 0, 0, .15).addAction("fill", "#fcebff")
        )
    ,
    new MobConfig("Lilypad", 40, 10, 40, 0, 35)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, 0).addAction("arc", 0, 0, 1, Math.PI * 1 / 4, Math.PI * 2).addAction("lineTo", 0, 0).addAction("paint", "#3AB54A", .2, .2)
        ),
    new MobConfig("Lilypad (Summon)", 40, 10, 40, 0)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, 0).addAction("arc", 0, 0, 1, Math.PI * 1 / 4, Math.PI * 2).addAction("lineTo", 0, 0).addAction("paint", "#ffe763", .2, .2)
        )
    ,
    new MobConfig("Puddle", 40, 10, 50, 0, 42)
        .setDrawing(new Drawing().addAction("beginPath").addAction("opacity", .45).addAction("moveTo", 1, 0).addAction("quadraticCurveTo", 1.0321587991342152, 0.5417187271752805, 0.5680647467311558, 0.8229838658936565).addAction("quadraticCurveTo", 0.13152049608924002, 1.0831687359981133, -0.3546048870425357, 0.9350162426854148).addAction("quadraticCurveTo", -0.8601230017445436, 0.7620024865701919, -0.970941817426052, 0.23931566428755768).addAction("quadraticCurveTo", -1.0352882573974829, -0.2551756373054311, -0.748510748171101, -0.6631226582407953).addAction("quadraticCurveTo", -0.4074808820334939, -1.0744387830148376, 0.1205366802553232, -0.992708874098054).addAction("quadraticCurveTo", 0.6433585356470011, -0.9320657510771945, 0.88545602565321, -0.4647231720437684).addAction("quadraticCurveTo", 1, -0.2, 1, 0).addAction("fill", "#fffde6").addAction("opacity", .9).addAction("stroke", "#fffde6", .2, 0).addAction("opacity", 1).addAction("beginPath").addAction("moveTo", 0, 0).addAction("arc", 0, 0, .3, Math.PI * 1 / 4, Math.PI * 2).addAction("lineTo", 0, 0).addAction("paint", "#3AB54A", .1, .2)
        ),
    new MobConfig("Salt Flat", 40, 10, 25, 0, 29).setFixedDamageReflection()
        .setDrawing(new Drawing().addAction("rotate", 15).addAction("beginPath").addAction("dipPolygon", 6, 1, .6, 0).addAction("paint", "#eee1c2", .2, .2).addAction("beginPath").addAction("dipPolygon", 6, .55, .6, Math.PI / 2).addAction("paint", "#f5eddb", .2, 0).addAction("beginPath").addAction("dipPolygon", 6, .4, .6, 0).addAction("paint", "#eee1c2", .2, 0).addAction("beginPath").addAction("spikeBall", 6, .275, 0).addAction("paint", "#f5eddb", .2, 0)
        ),
    new MobConfig("Firestorm", 135, 45, 35, 3, 40).setSandstormMovement(1).setThornSpawn(0.3, "fire.projectile", 14)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 7, 1, "date_0.0025").addAction("paint", "#e86d48", .3, 0).addAction("beginPath").addAction("polygon", 7, .75, "date_-0.002").addAction("paint", "#d06240", .3, 0).addAction("beginPath").addAction("polygon", 7, .5, "date_0.0015").addAction("paint", "#b95739", .3, 0).addAction("beginPath").addAction("polygon", 7, .25, "date_-0.001").addAction("paint", "#a24c32", .3, 0)
        ),
    new MobConfig("Firestorm (Summon)", 135, 45, 35, 3).setSandstormMovement(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 7, 1, "date_0.0025").addAction("paint", "#fce803", .3, 0).addAction("beginPath").addAction("polygon", 7, .75, "date_-0.002").addAction("paint", "#e3d642", .3, 0).addAction("beginPath").addAction("polygon", 7, .5, "date_0.0015").addAction("paint", "#c9bf47", .3, 0).addAction("beginPath").addAction("polygon", 7, .25, "date_-0.001").addAction("paint", "#999243", .3, 0)
        ),
    new MobConfig("Evil Desert Centipede", 25, 10, 16, 5.5, 19).setAggressive(1).setCentipedeMovement(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("circle", 0, -0.875, 0.375).addAction("circle", 0, 0.875, 0.375).addAction("closePath").addAction("paint", "#222222", .2, 0).addAction("beginPath").addAction("circle", 0, 0, 1).addAction("closePath").addAction("paint", "#e86d48", .2, .2).addAction("beginPath").addAction("moveTo", 0.75, -0.2).addAction("quadraticCurveTo", 1.2, -0.3, 1.3, -0.5).addAction("moveTo", 0.75, 0.2).addAction("quadraticCurveTo", 1.2, 0.3, 1.3, 0.5).addAction("paint", "#222222", .2, 0).addAction("closePath")
        )
    ,
    new MobConfig("Evil Desert Centipede", 25, 10, 16, 5.5, 19).setSystem(1).setAggressive(1).setCentipedeMovement(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("circle", 0, -0.875, 0.375).addAction("circle", 0, 0.875, 0.375).addAction("closePath").addAction("paint", "#222222", .2, 0).addAction("beginPath").addAction("circle", 0, 0, 1).addAction("closePath").addAction("paint", "#e86d48", .2, .2)
        ),
    new MobConfig("Jelly (Summon)", 0.00001, 0.00001, 15, 0)
        .setDensity(150)
        .setDrawing(
            new Drawing()
                .addAction("beginPath")
                .addAction("arc", 0, 0, 1, 0, Math.PI * 2)
                .addAction("closePath")
                .addAction("opacity", 0.6)
                .addAction("fill", "#FBBAFF")
                .addAction("stroke", "#d4b4d3", 0.2, 0)
                .addAction("opacity", 1)
                .addAction("beginPath")
                .addAction("arc", 0.25, 0.45, 0.35, 0, Math.PI * 2)
                .addAction("closePath")
                .addAction("fill", "#d4b4d3")
                .addAction("beginPath")
                .addAction("arc", -0.55, 0.3, 0.2, 0, Math.PI * 2)
                .addAction("closePath")
                .addAction("fill", "#d4b4d3")
                .addAction("beginPath")
                .addAction("arc", 0.3, -0.25, 0.2, 0, Math.PI * 2)
                .addAction("closePath")
                .addAction("fill", "#d4b4d3")
                .addAction("beginPath")
                .addAction("arc", -0.4, -0.25, 0.25, 0, Math.PI * 2)
                .addAction("closePath")
                .addAction("fill", "#d4b4d3")
                .addAction("beginPath")
                .addAction("arc", 0, -0.9, 0.35, 0, Math.PI)
                .addAction("closePath")
                .addAction("fill", "#d4b4d3")
        ),
    new MobConfig("Sunlit Frog", 25, 10, 18, 30, 8).setMovesInBursts(1).setNeutral(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -.50, .75).addAction("lineTo", .23, 1.09).addAction("moveTo", .23, 1.09).addAction("lineTo", .36, 1.26).addAction("moveTo", .23, 1.09).addAction("lineTo", .45, 1.08).addAction("stroke", "#ada259", .12, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -.50, -.75).addAction("lineTo", .23, -1.09).addAction("moveTo", .23, -1.09).addAction("lineTo", .45, -1.08).addAction("moveTo", .23, -1.09).addAction("lineTo", .36, -1.26).addAction("stroke", "#ada259", .12, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", .60, .30).addAction("lineTo", 1.16, .51).addAction("moveTo", 1.16, .51).addAction("lineTo", 1.28, .63).addAction("moveTo", 1.16, .51).addAction("lineTo", 1.33, .49).addAction("stroke", "#ada259", .11, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", .60, -.30).addAction("lineTo", 1.16, -.51).addAction("moveTo", 1.16, -.51).addAction("lineTo", 1.33, -.49).addAction("moveTo", 1.16, -.51).addAction("lineTo", 1.28, -.63).addAction("stroke", "#ada259", .11, 0).addAction("closePath")
            .addAction("beginPath")
            .addAction("moveTo", .12, .92)
            .addAction("bezierCurveTo",
                -.55, 1.22,
                -1.32, .86,
                -1.18, .34)
            .addAction("quadraticCurveTo",
                -.82, .08,
                .10, .70)
            .addAction("closePath")
            .addAction("fill", "#d3c66d")
            .addAction("stroke", "#ada259", .12, 0)
            .addAction("beginPath")
            .addAction("moveTo", .12, -.92)
            .addAction("bezierCurveTo",
                -.55, -1.22,
                -1.32, -.86,
                -1.18, -.34)
            .addAction("quadraticCurveTo",
                -.82, -.08,
                .10, -.70)
            .addAction("closePath")
            .addAction("fill", "#d3c66d")
            .addAction("stroke", "#ada259", .12, 0)
            .addAction("beginPath")
            .addAction("ellipse", 0, 0, 1.10, .86, 0)
            .addAction("fill", "#d3c66d")
            .addAction("stroke", "#ada259", .15, 0)
            .addAction("beginPath")
            .addAction("ellipse", -.08, 0, .63, .46, .18)
            .addAction("fill", "#dbd087")
            .addAction("stroke", "#dbd087", .15, 0)
            .addAction("beginPath")
            .addAction("circle", .55, .50, .20)
            .addAction("fill", "#000000")
            .addAction("beginPath")
            .addAction("circle", .55, -.50, .20)
            .addAction("fill", "#000000")
            .addAction("beginPath").addAction("circle", .55, .50, .20).addAction("fill", "#000000").addAction("beginPath").addAction("circle", .55, -.50, .20).addAction("fill", "#000000")
        ),
    new MobConfig("Moonlit Frog", 25, 10, 18, 32, 8).setMovesInBursts(1).setNeutral(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -.50, .75).addAction("lineTo", .23, 1.09).addAction("moveTo", .23, 1.09).addAction("lineTo", .36, 1.26).addAction("moveTo", .23, 1.09).addAction("lineTo", .45, 1.08).addAction("stroke", "#3d178e", .12, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", -.50, -.75).addAction("lineTo", .23, -1.09).addAction("moveTo", .23, -1.09).addAction("lineTo", .45, -1.08).addAction("moveTo", .23, -1.09).addAction("lineTo", .36, -1.26).addAction("stroke", "#3d178e", .12, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", .60, .30).addAction("lineTo", 1.16, .51).addAction("moveTo", 1.16, .51).addAction("lineTo", 1.28, .63).addAction("moveTo", 1.16, .51).addAction("lineTo", 1.33, .49).addAction("stroke", "#3d178e", .11, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", .60, -.30).addAction("lineTo", 1.16, -.51).addAction("moveTo", 1.16, -.51).addAction("lineTo", 1.33, -.49).addAction("moveTo", 1.16, -.51).addAction("lineTo", 1.28, -.63).addAction("stroke", "#3d178e", .11, 0).addAction("closePath")
            .addAction("beginPath")
            .addAction("moveTo", .12, .92)
            .addAction("bezierCurveTo",
                -.55, 1.22,
                -1.32, .86,
                -1.18, .34)
            .addAction("quadraticCurveTo",
                -.82, .08,
                .10, .70)
            .addAction("closePath")
            .addAction("fill", "#4a1cad")
            .addAction("stroke", "#3d178e", .12, 0)
            .addAction("beginPath")
            .addAction("moveTo", .12, -.92)
            .addAction("bezierCurveTo",
                -.55, -1.22,
                -1.32, -.86,
                -1.18, -.34)
            .addAction("quadraticCurveTo",
                -.82, -.08,
                .10, -.70)
            .addAction("closePath")
            .addAction("fill", "#4a1cad")
            .addAction("stroke", "#3d178e", .12, 0)
            .addAction("beginPath")
            .addAction("ellipse", 0, 0, 1.10, 0.86, 0)
            .addAction("fill", "#4a1cad")
            .addAction("stroke", "#3d178e", .15, 0)
            .addAction("beginPath")
            .addAction("ellipse", -.08, 0, .63, .46, .18)
            .addAction("fill", "#6b45bc")
            .addAction("stroke", "#6b45bc", .15, 0)
            .addAction("beginPath").addAction("circle", .55, .50, .20).addAction("fill", "#000000").addAction("beginPath").addAction("circle", .55, -.50, .20).addAction("fill", "#000000")
        ),
    new MobConfig("Blizzard", 70, 66, 53, 3, 48, 64, 64).setSandstormMovement(1).setThornSpawn(0.3, "icicle.projectile", 14)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 8, 1, "date_0.0025").addAction("paint", "#e2f4fa", .3, 0).addAction("beginPath").addAction("polygon", 8, .75, "date_-0.002").addAction("paint", "#C9E9F2", .3, 0).addAction("beginPath").addAction("polygon", 8, .5, "date_0.0015").addAction("paint", "#A4D5E4", .3, 0).addAction("beginPath").addAction("polygon", 8, .25, "date_-0.001").addAction("paint", "#7FBBD0", .3, 0)
        ),
    new MobConfig("Blizzard (Summon)", 70, 66, 53, 3, 48, 64, 64).setSandstormMovement(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("polygon", 8, 1, "date_0.0025").addAction("paint", "#fce803", .3, 0).addAction("beginPath").addAction("polygon", 8, .75, "date_-0.002").addAction("paint", "#e3d642", .3, 0).addAction("beginPath").addAction("polygon", 8, .5, "date_0.0015").addAction("paint", "#c9bf47", .3, 0).addAction("beginPath").addAction("polygon", 8, .25, "date_-0.001").addAction("paint", "#999243", .3, 0)
        ),
    new MobConfig("Glacier", 88, 30, 33, 0, 20, 4, 70)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -0.95, -0.325).addAction("lineTo", -0.75, -0.675).addAction("lineTo", -0.4, -0.925).addAction("lineTo", -0.05, -1.025).addAction("lineTo", 0.3, -0.9).addAction("lineTo", 0.65, -0.775).addAction("lineTo", 0.925, -0.425).addAction("lineTo", 1.05, -0.05).addAction("lineTo", 0.95, 0.35).addAction("lineTo", 0.75, 0.7).addAction("lineTo", 0.375, 0.95).addAction("lineTo", -0.025, 1.05).addAction("lineTo", -0.4, 0.925).addAction("lineTo", -0.775, 0.7).addAction("lineTo", -1, 0.325).addAction("lineTo", -1.075, -0.025).addAction("lineTo", -0.95, -0.325).addAction("fill", "#cbe7ec").addAction("stroke", "#add6dd", 0.1, 0).addAction("closePath")
        ),
    new MobConfig("Sleet", 44, 13, 30, 0, 26, 31, 107)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("moveTo", 0, -1.4)
            .addAction("lineTo", 0.84, -0.35)
            .addAction("lineTo", 0.735, 0.385)
            .addAction("lineTo", 0, 0.875)
            .addAction("lineTo", -0.735, 0.385)
            .addAction("lineTo", -0.84, -0.35)
            .addAction("lineTo", 0, -1.4)
            .addAction("fill", "#7FBBD0")
            .addAction("stroke", "#579CB7", 0.15, 0)
            .addAction("closePath")

            .addAction("beginPath")
            .addAction("moveTo", 0, -1.4)
            .addAction("lineTo", 0.84, -0.35)
            .addAction("lineTo", 0, -0.009)
            .addAction("lineTo", -0.84, -0.35)
            .addAction("lineTo", 0, -1.4)
            .addAction("fill", "#A5DCEB")
            .addAction("closePath")

            .addAction("beginPath")
            .addAction("moveTo", -0.84, -0.35)
            .addAction("lineTo", 0, -0.009)
            .addAction("lineTo", 0, 0.875)
            .addAction("lineTo", -0.735, 0.385)
            .addAction("lineTo", -0.84, -0.35)
            .addAction("fill", "#C9E9F2")
            .addAction("closePath")

            .addAction("beginPath")
            .addAction("moveTo", 0.84, -0.35)
            .addAction("lineTo", 0, -0.009)
            .addAction("lineTo", 0, 0.875)
            .addAction("lineTo", 0.735, 0.385)
            .addAction("lineTo", 0.84, -0.35)
            .addAction("fill", "#6DAFC8")
            .addAction("closePath")

            .addAction("beginPath")
            .addAction("moveTo", 0, -1.4)
            .addAction("lineTo", 0.42, -0.58625)
            .addAction("lineTo", 0, -0.35)
            .addAction("lineTo", -0.42, -0.58625)
            .addAction("lineTo", 0, -1.4)
            .addAction("fill", "#FFFFFF")
            .addAction("closePath")
        ),
    new MobConfig("Ice Cube", 99, 52, 33, 0, 25, 76, 90)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, -1.125).addAction("lineTo", 1.025, -0.575).addAction("lineTo", 1.025, 0.575).addAction("lineTo", 0, 1.125).addAction("lineTo", -1.025, 0.575).addAction("lineTo", -1.025, -0.575).addAction("lineTo", 0, -1.125).addAction("fill", "#5cb3ce").addAction("stroke", "#4594b3", 0.15, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, -1.125).addAction("lineTo", 1.025, -0.575).addAction("lineTo", 0, 0).addAction("lineTo", -1.025, -0.575).addAction("lineTo", 0, -1.125).addAction("fill", "#ccedfc").addAction("closePath").addAction("beginPath").addAction("moveTo", -1.025, -0.575).addAction("lineTo", 0, 0).addAction("lineTo", 0, 1.125).addAction("lineTo", -1.025, 0.575).addAction("lineTo", -1.025, -0.575).addAction("fill", "#92d1e4").addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0).addAction("lineTo", 1.025, -0.575).addAction("lineTo", 1.025, 0.575).addAction("lineTo", 0, 1.125).addAction("lineTo", 0, 0).addAction("fill", "#5cb3ce").addAction("closePath")
        ),
    new MobConfig("Cryogen", 160, 63, 43, 0, 68, 108, 42)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", 0, -1.125).addAction("lineTo", 1.025, -0.575).addAction("lineTo", 1.025, 0.575).addAction("lineTo", 0, 1.125).addAction("lineTo", -1.025, 0.575).addAction("lineTo", -1.025, -0.575).addAction("lineTo", 0, -1.125).addAction("fill", "#5c97ce").addAction("stroke", "#4587b3", 0.15, 0).addAction("closePath").addAction("beginPath").addAction("moveTo", 0, -1.125).addAction("lineTo", 1.025, -0.575).addAction("lineTo", 0, 0).addAction("lineTo", -1.025, -0.575).addAction("lineTo", 0, -1.125).addAction("fill", "#bddafc").addAction("closePath").addAction("beginPath").addAction("moveTo", -1.025, -0.575).addAction("lineTo", 0, 0).addAction("lineTo", 0, 1.125).addAction("lineTo", -1.025, 0.575).addAction("lineTo", -1.025, -0.575).addAction("fill", "#92c3e4").addAction("closePath").addAction("beginPath").addAction("moveTo", 0, 0).addAction("lineTo", 1.025, -0.575).addAction("lineTo", 1.025, 0.575).addAction("lineTo", 0, 1.125).addAction("lineTo", 0, 0).addAction("fill", "#5c91ce").addAction("closePath")
        ),
    new MobConfig("Snowy Shrub", 63, 45, 45, 0, 10, 42, 60)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", -0.9751, 0.6972).addAction("bezierCurveTo", -1.0473, 0.5969, -0.8773, 0.4078, -0.9148, 0.2902).addAction("bezierCurveTo", -0.9524, 0.1725, -1.2008, 0.1161, -1.2, -0.0073).addAction("bezierCurveTo", -1.1992, -0.1308, -0.9502, -0.1842, -0.9112, -0.3013).addAction("bezierCurveTo", -0.8722, -0.4185, -1.0399, -0.6097, -0.9665, -0.7091).addAction("bezierCurveTo", -0.8931, -0.8085, -0.6601, -0.7058, -0.5595, -0.7777).addAction("bezierCurveTo", -0.4589, -0.8496, -0.4818, -1.1026, -0.3638, -1.14).addAction("bezierCurveTo", -0.2458, -1.1774, -0.1179, -0.9578, 0.0059, -0.957).addAction("bezierCurveTo", 0.1297, -0.9563, 0.2603, -1.1743, 0.3778, -1.1355).addAction("bezierCurveTo", 0.4954, -1.0966, 0.4693, -0.844, 0.569, -0.7708).addAction("bezierCurveTo", 0.6688, -0.6976, 0.903, -0.7975, 0.9751, -0.6972).addAction("bezierCurveTo", 1.0473, -0.5969, 0.8773, -0.4078, 0.9148, -0.2902).addAction("bezierCurveTo", 0.9524, -0.1725, 1.2008, -0.1161, 1.2, 0.0073).addAction("bezierCurveTo", 1.1992, 0.1308, 0.9502, 0.1842, 0.9112, 0.3013).addAction("bezierCurveTo", 0.8722, 0.4185, 1.0399, 0.6097, 0.9665, 0.7091).addAction("bezierCurveTo", 0.8931, 0.8085, 0.6601, 0.7058, 0.5595, 0.7777).addAction("bezierCurveTo", 0.4589, 0.8496, 0.4818, 1.1026, 0.3638, 1.14).addAction("bezierCurveTo", 0.2458, 1.1774, 0.1179, 0.9578, -0.0059, 0.957).addAction("bezierCurveTo", -0.1297, 0.9563, -0.2603, 1.1743, -0.3778, 1.1355).addAction("bezierCurveTo", -0.4954, 1.0966, -0.4693, 0.844, -0.569, 0.7708).addAction("bezierCurveTo", -0.6688, 0.6976, -0.903, 0.7975, -0.9751, 0.6972).addAction("closePath").addAction("fill", "#56aa5e").addAction("stroke", "#44884a", 0.144, 0).addAction("beginPath").addAction("moveTo", -0.7021, 0.5045).addAction("bezierCurveTo", -0.7541, 0.4319, -0.6316, 0.2951, -0.6587, 0.21).addAction("bezierCurveTo", -0.6857, 0.1248, -0.8645, 0.084, -0.864, -0.0053).addAction("bezierCurveTo", -0.8635, -0.0946, -0.6841, -0.1333, -0.6561, -0.218).addAction("bezierCurveTo", -0.628, -0.3028, -0.7487, -0.4412, -0.6959, -0.5131).addAction("bezierCurveTo", -0.643, -0.585, -0.4753, -0.5107, -0.4028, -0.5627).addAction("bezierCurveTo", -0.3304, -0.6148, -0.3469, -0.7978, -0.262, -0.8249).addAction("bezierCurveTo", -0.177, -0.852, -0.0849, -0.693, 0.0042, -0.6925).addAction("bezierCurveTo", 0.0934, -0.6919, 0.1874, -0.8497, 0.272, -0.8216).addAction("bezierCurveTo", 0.3567, -0.7935, 0.3379, -0.6107, 0.4097, -0.5577).addAction("bezierCurveTo", 0.4815, -0.5048, 0.6501, -0.5771, 0.7021, -0.5045).addAction("bezierCurveTo", 0.7541, -0.4319, 0.6316, -0.2951, 0.6587, -0.21).addAction("bezierCurveTo", 0.6857, -0.1248, 0.8645, -0.084, 0.864, 0.0053).addAction("bezierCurveTo", 0.8635, 0.0946, 0.6841, 0.1333, 0.6561, 0.218).addAction("bezierCurveTo", 0.628, 0.3028, 0.7487, 0.4412, 0.6959, 0.5131).addAction("bezierCurveTo", 0.643, 0.585, 0.4753, 0.5107, 0.4028, 0.5627).addAction("bezierCurveTo", 0.3304, 0.6148, 0.3469, 0.7978, 0.262, 0.8249).addAction("bezierCurveTo", 0.177, 0.852, 0.0849, 0.693, -0.0042, 0.6925).addAction("bezierCurveTo", -0.0934, 0.6919, -0.1874, 0.8497, -0.272, 0.8216).addAction("bezierCurveTo", -0.3567, 0.7935, -0.3379, 0.6107, -0.4097, 0.5577).addAction("bezierCurveTo", -0.4815, 0.5048, -0.6501, 0.5771, -0.7021, 0.5045).addAction("closePath").addAction("fill", "#e3f5f5").addAction("stroke", "#448848", 0.048, 0)
        ),
    new MobConfig("Pine Tree", 135, 33, 65, 0, 32, 10, 22)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing()
            .addAction("beginPath").addAction("moveTo", -0.9751, 0.6972).addAction("lineTo", -0.5718, 0.1813).addAction("lineTo", -1.2, -0.0073).addAction("lineTo", -0.5695, -0.1883).addAction("lineTo", -0.9665, -0.7091).addAction("lineTo", -0.3497, -0.4861).addAction("lineTo", -0.3638, -1.14).addAction("lineTo", 0.0037, -0.5981).addAction("lineTo", 0.3778, -1.1355).addAction("lineTo", 0.3556, -0.4818).addAction("lineTo", 0.9751, -0.6972).addAction("lineTo", 0.5718, -0.1813).addAction("lineTo", 1.2, 0.0073).addAction("lineTo", 0.5695, 0.1883).addAction("lineTo", 0.9665, 0.7091).addAction("lineTo", 0.3497, 0.4861).addAction("lineTo", 0.3638, 1.14).addAction("lineTo", -0.0037, 0.5981).addAction("lineTo", -0.3778, 1.1355).addAction("lineTo", -0.3556, 0.4818).addAction("closePath").addAction("fill", "#4e815f").addAction("stroke", "#40694d", 0.096, 0).addAction("beginPath").addAction("moveTo", -0.5851, 0.4183).addAction("lineTo", -0.3431, 0.1088).addAction("lineTo", -0.72, -0.0044).addAction("lineTo", -0.3417, -0.113).addAction("lineTo", -0.5799, -0.4255).addAction("lineTo", -0.2098, -0.2916).addAction("lineTo", -0.2183, -0.684).addAction("lineTo", 0.0022, -0.3589).addAction("lineTo", 0.2267, -0.6813).addAction("lineTo", 0.2134, -0.2891).addAction("lineTo", 0.5851, -0.4183).addAction("lineTo", 0.3431, -0.1088).addAction("lineTo", 0.72, 0.0044).addAction("lineTo", 0.3417, 0.113).addAction("lineTo", 0.5799, 0.4255).addAction("lineTo", 0.2098, 0.2916).addAction("lineTo", 0.2183, 0.684).addAction("lineTo", -0.0022, 0.3589).addAction("lineTo", -0.2267, 0.6813).addAction("lineTo", -0.2134, 0.2891).addAction("closePath").addAction("fill", "#e3f5f5").addAction("stroke", "#40694d", 0.048, 0)
        ),
    new MobConfig("sap.explosion", 135, 45, 35, 0, 40).setSystem(1)
        .setDrawing(new Drawing().addAction("beginPath").addAction("opacity", 0.3).addAction("circle", 0, 0, 1).addAction("paint", "#e0bd52", .1, .2).addAction("opacity", 1).addAction("closePath")
        ),
    new MobConfig("Frozen Lichen", 135, 45, 30, 0, 90, 121, 30)
        .addCustomStat("#9bc7f3", "Freeze Tolerance", tier => tier.minFreezeAccReq)
        .addCustomStat("#79bbfd", "Freeze Resistance", tier => tier.freezeThreshold)
        .addCustomStat("#ffaa55", "Freeze Damage", tier => tier.frozenDamage)
        .setDrawing(new Drawing().addAction("beginPath").addAction("moveTo", -1, -0.2).addAction("lineTo", -0.72, -0.78).addAction("lineTo", -0.15, -1.02).addAction("lineTo", 0.5, -0.9).addAction("lineTo", 0.95, -0.42).addAction("lineTo", 1.06, 0.22).addAction("lineTo", 0.72, 0.8).addAction("lineTo", 0.08, 1.04).addAction("lineTo", -0.6, 0.88).addAction("lineTo", -1.02, 0.4).addAction("closePath").addAction("fill", "#9aaab8").addAction("stroke", "#7d8a95", 0.18, 0).addAction("beginPath").addAction("moveTo", -0.5, -0.5).addAction("lineTo", 0.1, -0.68).addAction("lineTo", 0.6, -0.3).addAction("lineTo", 0.5, 0.3).addAction("lineTo", -0.05, 0.55).addAction("lineTo", -0.58, 0.2).addAction("closePath").addAction("fill", "#a9b8c4").addAction("beginPath").addAction("circle", -0.56, 0.34, 0.32).addAction("fill", "#779b84").addAction("beginPath").addAction("circle", -0.33, 0.52, 0.27).addAction("fill", "#779b84").addAction("beginPath").addAction("circle", -0.66, 0.1, 0.23).addAction("fill", "#779b84").addAction("beginPath").addAction("circle", -0.56, 0.34, 0.25).addAction("fill", "#93bfa3").addAction("beginPath").addAction("circle", -0.33, 0.52, 0.2).addAction("fill", "#93bfa3").addAction("beginPath").addAction("circle", -0.66, 0.1, 0.16).addAction("fill", "#93bfa3").addAction("beginPath").addAction("circle", 0.54, 0.18, 0.29).addAction("fill", "#89a888").addAction("beginPath").addAction("circle", 0.64, -0.08, 0.22).addAction("fill", "#89a888").addAction("beginPath").addAction("circle", 0.38, 0.38, 0.21).addAction("fill", "#89a888").addAction("beginPath").addAction("circle", 0.54, 0.18, 0.22).addAction("fill", "#a9cfa8").addAction("beginPath").addAction("circle", 0.64, -0.08, 0.15).addAction("fill", "#a9cfa8").addAction("beginPath").addAction("circle", 0.38, 0.38, 0.14).addAction("fill", "#a9cfa8").addAction("beginPath").addAction("circle", 0.12, -0.56, 0.24).addAction("fill", "#779b84").addAction("beginPath").addAction("circle", 0.33, -0.47, 0.2).addAction("fill", "#779b84").addAction("beginPath").addAction("circle", 0.12, -0.56, 0.17).addAction("fill", "#93bfa3").addAction("beginPath").addAction("circle", 0.33, -0.47, 0.13).addAction("fill", "#93bfa3").addAction("beginPath").addAction("circle", -0.55, 0.33, 0.055).addAction("fill", "#d6ead0").addAction("beginPath").addAction("circle", -0.34, 0.53, 0.055).addAction("fill", "#d6ead0").addAction("beginPath").addAction("circle", 0.54, 0.17, 0.055).addAction("fill", "#d6ead0").addAction("beginPath").addAction("circle", 0.14, -0.57, 0.055).addAction("fill", "#d6ead0").addAction("beginPath").addAction("moveTo", -0.9, -0.36).addAction("lineTo", -0.7, -0.76).addAction("lineTo", -0.15, -0.99).addAction("lineTo", 0.12, -0.94).addAction("lineTo", -0.02, -0.7).addAction("lineTo", -0.3, -0.68).addAction("lineTo", -0.42, -0.44).addAction("lineTo", -0.68, -0.47).addAction("closePath").addAction("fill", "#f1f8fb").addAction("stroke", "#c5d6df", 0.09, 0)
        ),
];

for (const config of mobConfigs) {
    const baseSize = config.tiers[0].size;
    const sizeStep = config.sizeStep ?? MobTier.SIZE_STEP;

    for (let i = 0; i < config.tiers.length; i++) {
        config.tiers[i].size = baseSize + sizeStep * i;
    }
}

// Flu: Wing, Faster, Third Eye

export const mobIDOf = name => mobConfigs.findIndex(m => m.name === name);

// Shiny Soldier Ant no longer replaces every non-queen ant's spawn at random. Only ants
// produced by the Fire Ant Hole can turn shiny, one roll per spawned ant: each of its
// baby / worker / soldier fire ants has a 3% chance to come out as a Shiny Soldier Ant.
// antShiny is a server-only rule on the config and is never serialized to the client; the
// hole spawn loop and the Queen Fire Ant egg hatch in Entity.js consult it.
const fireAntShinyRule = {
    variants: [
        mobIDOf("Baby Fire Ant"),
        mobIDOf("Worker Fire Ant"),
        mobIDOf("Soldier Fire Ant")
    ],
    index: mobIDOf("Shiny Soldier Ant"),
    chance: .03
};

mobConfigs[mobIDOf("Fire Ant Hole")].antShiny = fireAntShinyRule;
mobConfigs[mobIDOf("Queen Fire Ant")].antShiny = fireAntShinyRule;

// The queen only ever produces six eggs (each hatching one shiny-rolled soldier), then
// stops. maxPoops is a server-only cap consulted by the poop loop in Entity.js.
mobConfigs[mobIDOf("Queen Fire Ant")].maxPoops = 6;
mobConfigs[mobIDOf("Winter Queen Ant")].maxPoops = 6;

petalConfigs[petalIDOf("Beetle Egg")].setSpawnable(mobIDOf("Beetle"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 4, 1, 6);
petalConfigs[petalIDOf("Twig")].setSpawnable(mobIDOf("Sandstorm"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 4, 1, 6);
petalConfigs[petalIDOf("Ant Egg")].setSpawnable(mobIDOf("Soldier Ant"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 4, 1, 6);
petalConfigs[petalIDOf("Branch")].setSpawnable(mobIDOf("Wilt") + 1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 5, 1, 6);
petalConfigs[petalIDOf("Leech Egg")].setSpawnable(mobIDOf("Leech"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29, 29], 3, 1, 6);
petalConfigs[petalIDOf("Hornet Egg")].setSpawnable(mobIDOf("Hornet"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29, 29], 5, 1, 6);
petalConfigs[petalIDOf("Square Egg")].setSpawnable(mobIDOf("Square"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29, 29], 2, 1, 6);
petalConfigs[petalIDOf("Triangle Egg")].setSpawnable(mobIDOf("Triangle"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29, 29], 2, 1, 6);
petalConfigs[petalIDOf("Pentagon Egg")].setSpawnable(mobIDOf("Pentagon"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29, 29], 2, 1, 6);
petalConfigs[petalIDOf("Jelly")].setSpawnable(mobIDOf("Jelly (Summon)"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 4, 1, 6);
petalConfigs[petalIDOf("Lilypad")].setSpawnable(mobIDOf("Lilypad (Summon)"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 4, 1, 6);
petalConfigs[petalIDOf("ӇЄҲƛƓƠƝ")].setSpawnable(mobIDOf("ӇЄҲƛƓƠƝ"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 4, 1, 6);
petalConfigs[petalIDOf("Scorpion Egg")].setSpawnable(mobIDOf("Scorpion"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 8, 1, 6);
petalConfigs[petalIDOf("Jellyfish Egg")].setSpawnable(mobIDOf("Jellyfish"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 29], 8, 1, 6);

mobConfigs[mobIDOf("Angelic Ladybug")].setPoopable({
    index: mobIDOf("Evil Ladybug"),
    interval: 22.5 * 6
});

mobConfigs[mobIDOf("Ant Hole")].setAntHoleSpawns([{
    index: mobIDOf("Baby Ant"),
    count: [4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7]
}, {
    index: mobIDOf("Worker Ant"),
    count: [5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8]
}, {
    index: mobIDOf("Soldier Ant"),
    count: [6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9]
}, {
    index: mobIDOf("Ant Egg"),
    count: 5
}, {
    index: mobIDOf("Queen Ant"),
    count: 1,
    minHealthRatio: .01
}]);

mobConfigs[mobIDOf("Fire Ant Hole")].setAntHoleSpawns([{
    index: mobIDOf("Baby Fire Ant"),
    count: [4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7]
}, {
    index: mobIDOf("Worker Fire Ant"),
    count: [5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8]
}, {
    index: mobIDOf("Soldier Fire Ant"),
    count: [6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9]
}, {
    index: mobIDOf("Fire Ant Egg"),
    count: 5
}, {
    index: mobIDOf("Queen Fire Ant"),
    count: 1,
    minHealthRatio: .01
}]);

mobConfigs[mobIDOf("Beetle Hole")].setAntHoleSpawns([{
    index: mobIDOf("Beetle"),
    count: [4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7]
}, {
    index: mobIDOf("Beetle Pod"),
    count: 5
}, {
    index: mobIDOf("Beetle"),
    count: 1,
    minHealthRatio: .01
}]);

mobConfigs[mobIDOf("Puddle")].setAntHoleSpawns([{
    index: mobIDOf("Desert Shrub"),
    count: [4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7]
}, {
    index: mobIDOf("Lilypad"),
    count: 5
}, {
    index: mobIDOf("Bubble"),
    count: 3
}, {
    index: mobIDOf("Jellyfish"),
    count: 1,
    minHealthRatio: .01
}]);

mobConfigs[mobIDOf("Pine Tree")].setAntHoleSpawns([{
    index: mobIDOf("Shrub"),
    count: [4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7]
}, {
    index: mobIDOf("Snowy Shrub"),
    count: 5
}]);

mobConfigs[mobIDOf("Termite Mound")].setAntHoleSpawns([{
    index: mobIDOf("Baby Termite"),
    count: 6
}, {
    index: mobIDOf("Worker Termite"),
    count: 8
}, {
    index: mobIDOf("Soldier Termite"),
    count: 8
}, {
    index: mobIDOf("Termite Egg"),
    count: 5
}, {
    index: mobIDOf("Termite Overmind"),
    count: 1,
    minHealthRatio: .01
}]);

mobConfigs[mobIDOf("Winter Ant Burrow")].setAntHoleSpawns([{
    index: mobIDOf("Winter Baby Ant"),
    count: 6
}, {
    index: mobIDOf("Winter Soldier Ant"),
    count: 8
}, {
    index: mobIDOf("Winter Worker Ant"),
    count: 8
}, {
    index: mobIDOf("Winter Ant Replete"),
    count: 3
}, {
    index: mobIDOf("Winter Queen Ant"),
    count: 1,
    minHealthRatio: .01
}]);

mobConfigs[mobIDOf("Ant Egg")].setHatchables([{
    index: mobIDOf("Baby Ant"),
    time: 22.5 * 15
}, {
    index: mobIDOf("Worker Ant"),
    time: 22.5 * 25
}, {
    index: mobIDOf("Soldier Ant"),
    time: 22.5 * 35
}]);

mobConfigs[mobIDOf("Winter Ant Egg")].setHatchables([{
    index: mobIDOf("Winter Baby Ant"),
    time: 22.5 * 15
}, {
    index: mobIDOf("Winter Worker Ant"),
    time: 22.5 * 25
}, {
    index: mobIDOf("Winter Soldier Ant"),
    time: 22.5 * 35
}]);

mobConfigs[mobIDOf("Queen Ant Egg")].setHatchables({
    index: mobIDOf("Soldier Ant"),
    time: 22.5 * 1.5
});

mobConfigs[mobIDOf("Queen Ant")].setPoopable({
    index: mobIDOf("Queen Ant Egg"),
    interval: 22.5 * 2
});

mobConfigs[mobIDOf("Winter Queen Ant")].setPoopable({
    index: mobIDOf("Winter Queen Ant Egg"),
    interval: 22.5 * 2
});

mobConfigs[mobIDOf("Winter Queen Ant Egg")].setHatchables({
    index: mobIDOf("Winter Soldier Ant"),
    time: 22.5 * 1.5
});

mobConfigs[mobIDOf("Fire Ant Egg")].setHatchables([{
    index: mobIDOf("Baby Fire Ant"),
    time: 22.5 * 15
}, {
    index: mobIDOf("Worker Fire Ant"),
    time: 22.5 * 25
}, {
    index: mobIDOf("Soldier Fire Ant"),
    time: 22.5 * 35
}]);

mobConfigs[mobIDOf("Queen Fire Ant Egg")].setHatchables({
    index: mobIDOf("Soldier Fire Ant"),
    time: 22.5 * 1.5
});

mobConfigs[mobIDOf("Queen Fire Ant")].setPoopable({
    index: mobIDOf("Queen Fire Ant Egg"),
    interval: 22.5 * 2
});

mobConfigs[mobIDOf("Termite Egg")].setHatchables([{
    index: mobIDOf("Baby Termite"),
    time: 22.5 * 15
}, {
    index: mobIDOf("Worker Termite"),
    time: 22.5 * 25
}, {
    index: mobIDOf("Soldier Termite"),
    time: 22.5 * 35
}]);

mobConfigs[mobIDOf("Termite Overmind Egg")].setHatchables({
    index: mobIDOf("Soldier Termite"),
    time: 22.5 * 2
});

mobConfigs[mobIDOf("Beetle Pod")].setHatchables({
    index: mobIDOf("Beetle"),
    time: 4787.5
});

mobConfigs[mobIDOf("Termite Overmind")].setPoopable({
    index: mobIDOf("Termite Overmind Egg"),
    interval: 22.5 * 4
});

/**
 * 
 * @param {function(MobConfig)} cb 
 * @returns 
 */

export function queryMob(cb) {
    for (let i = 0; i < mobConfigs.length; i++) {
        if (cb(mobConfigs[i])) {
            return i;
        }
    }

    return -1;
}

mobConfigs[mobIDOf("Centipede")].segmentWith(queryMob(m => m.isSystem && m.name === "Centipede"));
mobConfigs[mobIDOf("Desert Centipede")].segmentWith(queryMob(m => m.isSystem && m.name === "Desert Centipede"));
mobConfigs[mobIDOf("Evil Centipede")].segmentWith(queryMob(m => m.isSystem && m.name === "Evil Centipede"));
mobConfigs[mobIDOf("Evil Desert Centipede")].segmentWith(queryMob(m => m.isSystem && m.name === "Evil Desert Centipede"));
mobConfigs[mobIDOf("Hell Centipede")].segmentWith(queryMob(m => m.isSystem && m.name === "Hell Centipede"));

// The wire bit the client reads as hideUI is the server's isSystem flag, so these segments
// were never drawn with the head's bar. wireHideUI clears that bit on the wire only: the
// stock client then shows the same bar as the head, while the server keeps isSystem (it
// gates the kill announce and Spirit logic).
for (const name of ["Desert Centipede", "Evil Desert Centipede"]) {
    const segmentIndex = queryMob(m => m.isSystem && m.name === name);

    if (segmentIndex !== -1) {
        mobConfigs[segmentIndex].wireHideUI = 0;
    }
}
mobConfigs[mobIDOf("Wilt")].branchWith(queryMob(m => m.isSystem && m.name === "Wilt"), 5, 2);

export const DEFAULT_PETAL_COUNT = petalConfigs.length;
export const DEFAULT_MOB_COUNT = mobConfigs.length;

export const DROP_LOOKUP = {};

{
    const petalByName = new Map(petalConfigs.map((petal, index) => [petal.name, index]));

    for (const [mobName, table] of Object.entries(DROP_TABLES)) {
        const lookup = {};

        for (const [tierKey, rows] of Object.entries(table.tiers)) {
            const tier = Number(tierKey);

            if (!Number.isInteger(tier) || tier < 0 || tier > 40) {
                throw new Error(`[DROP TABLE] ${mobName}: invalid tier ${tierKey}`);
            }

            lookup[tier] = rows.map((row, rowIndex) => ({
                chance: row.weight ?? 1,
                entries: row.drops.map((drop, dropIndex) => {
                    const index = petalByName.get(drop.petal);

                    if (index === undefined || index < 0) {
                        throw new Error(
                            `[DROP TABLE] ${mobName} tier ${tier} row ${rowIndex} drop ${dropIndex}: invalid item "${drop.petal}"`
                        );
                    }

                    if (!Number.isFinite(drop.chance) || drop.chance < 0) {
                        throw new Error(
                            `[DROP TABLE] ${mobName} tier ${tier} row ${rowIndex} drop ${dropIndex}: invalid chance ${drop.chance}`
                        );
                    }

                    if (!Number.isInteger(drop.rarity) || drop.rarity < 0) {
                        throw new Error(
                            `[DROP TABLE] ${mobName} tier ${tier} row ${rowIndex} drop ${dropIndex}: invalid rarity ${drop.rarity}`
                        );
                    }

                    if (!Number.isInteger(drop.amount) || drop.amount <= 0) {
                        throw new Error(
                            `[DROP TABLE] ${mobName} tier ${tier} row ${rowIndex} drop ${dropIndex}: invalid amount ${drop.amount}`
                        );
                    }

                    return {
                        index,
                        rarity: drop.rarity,
                        amount: drop.amount,
                        weight: drop.chance
                    };
                })
            }));
        }

        DROP_LOOKUP[mobName] = lookup;
    }
}

console.log("config.js loaded", petalConfigs.length, "petals", mobConfigs.length, "mobs.");

export const allPossiblePetals = (rarity) => {
    const possible = [];

    mobConfigs.forEach(mob => {
        const table = DROP_LOOKUP[mob.name];

        if (table) {
            for (const rows of Object.values(table)) {
                for (const row of rows) {
                    for (const entry of row.entries) {
                        if (entry.index > -1 && rarity >= entry.rarity) {
                            possible.push(entry.index);
                        }
                    }
                }
            }
        }

        mob.drops.forEach(drop => {
            if (drop.index > -1 && rarity >= drop.minRarity) {
                possible.push(drop.index);
            }
        });
    });

    return [...new Set(possible)];
};

export const randomPossiblePetal = (rarity) => {
    const possible = [];

    mobConfigs.forEach(mob => {
        const table = DROP_LOOKUP[mob.name];

        if (table) {
            for (const rows of Object.values(table)) {
                for (const row of rows) {
                    for (const entry of row.entries) {
                        if (entry.index > -1 && rarity >= entry.rarity) {
                            possible.push(entry.index);
                        }
                    }
                }
            }
        }

        mob.drops.forEach(drop => {
            if (drop.index > -1 && rarity >= drop.minRarity) {
                possible.push(drop.index);
            }
        });
    });

    return possible[Math.random() * possible.length | 0];
}

// Shared lookup tables for the info commands. Values are migrated from
// WhiteHole.js so /petalinfo and /info report the same numbers there.
globalThis._itemList = petalConfigs;
globalThis._mobList = mobConfigs;
globalThis.RARITY_ORDER = tiers.slice(0, 30).map(tier => tier.name);
globalThis.SUMMON_STATS = SUMMON_STATS;
globalThis.RARITY_TABLE = RARITY_TABLE;
// Waves: RARITY_TABLE health and damage, with health at 15% from Mythic up.
globalThis.WAVES_RARITY_TABLE = {
    0: { health: 1, damage: 1, size: 1 },
    1: { health: 3.75, damage: 3, size: 1.05 },
    2: { health: 13.5, damage: 9, size: 1.10 },
    3: { health: 54, damage: 27, size: 1.15 },
    4: { health: 324, damage: 81, size: 1.40 },
    5: { health: 473.85, damage: 243, size: 1.80 },
    6: { health: 29524.5, damage: 729, size: 2.25 },
    7: { health: 656100, damage: 2187, size: 3.10 },
    8: { health: 3936600, damage: 6561, size: 3.65 },
    9: { health: 23619600, damage: 19683, size: 4 },
    10: { health: 141717600, damage: 59049, size: 4.25 },
    11: { health: 850305600, damage: 177147, size: 4.4 },
    12: { health: 5101833600, damage: 531441, size: 4.6 },
    13: { health: 3.06110016e+10, damage: 1594323, size: 4.8 },
    14: { health: 1.836660096e+11, damage: 4782969, size: 5 },
    15: { health: 1.101996058e+12, damage: 14348907, size: 5.2 },
    16: { health: 6.611976346e+12, damage: 43046721, size: 5.4 },
    17: { health: 3.967185807e+13, damage: 129140163, size: 5.6 },
    18: { health: 2.380311484e+14, damage: 387420489, size: 5.8 },
    19: { health: 1.428186891e+15, damage: 1162261467, size: 6 },
    20: { health: 8.569121344e+15, damage: 3486784401, size: 6.2 },
    21: { health: 5.141472806e+16, damage: 1.04603532e+10, size: 6.4 },
    22: { health: 3.084883684e+17, damage: 3.138105961e+10, size: 6.6 },
    23: { health: 1.85093021e+18, damage: 9.414317883e+10, size: 6.8 },
    24: { health: 1.110558126e+19, damage: 2.824295365e+11, size: 7 },
    25: { health: 6.663348757e+19, damage: 8.472886094e+11, size: 7.2 },
    26: { health: 3.99801e+20, damage: 2.541865828e+12, size: 7.4 },
    27: { health: 2.3988e+21, damage: 7.625597485e+12, size: 7.6 },
    28: { health: 1.439283e+22, damage: 2.287679245e+13, size: 8 },
    29: { health: 8.635695e+22, damage: 6.863037736e+13, size: 10 },
};
globalThis.BLOOD_LEAF_TABLE = {
    0: { perKill: 0.00015, cap: 0.075 },
    1: { perKill: 0.0003, cap: 0.105 },
    2: { perKill: 0.00045, cap: 0.135 },
    3: { perKill: 0.0006, cap: 0.165 },
    4: { perKill: 0.0009, cap: 0.195 },
    5: { perKill: 0.0012, cap: 0.21 },
    6: { perKill: 0.0015, cap: 0.24 },
    7: { perKill: 0.0045, cap: 0.27 },
    8: { perKill: 0.006, cap: 0.36 },
    9: { perKill: 0.0067, cap: 0.395 },
    10: { perKill: 0.0072, cap: 0.432 },
    11: { perKill: 0.0084, cap: 0.504 },
    12: { perKill: 0.0096, cap: 0.576 },
    13: { perKill: 0.0108, cap: 0.648 },
    14: { perKill: 0.012, cap: 0.72 },
    15: { perKill: 0.0132, cap: 0.792 },
    16: { perKill: 0.0332, cap: 0.82 },
    17: { perKill: 0.0372, cap: 2.392 },
};

// desert-maze balance: Chaos Blood Leaf max stacks stay below the Multiversal
// armor gate even with Chaos Zinc, so only a Chaos Fire Missile can break it.
{
    const chaos = 17;
    const maxDamage = 375.44e12;
    const bloodLeaf = petalConfigs.find(p => p.name === "Blood Leaf");
    const baseDamage = bloodLeaf?.tiers[chaos]?.damage ?? 0;

    if (maxDamage > 0 && baseDamage > 0) {
        globalThis.BLOOD_LEAF_TABLE[chaos].cap = maxDamage / baseDamage - 1;
    }
}

globalThis.SHINY_WING_TABLE = {
    0: { perSpeed: 0.01, cap: 0.23 },
    1: { perSpeed: 0.02, cap: 0.24 },
    2: { perSpeed: 0.03, cap: 0.25 },
    3: { perSpeed: 0.04, cap: 0.26 },
    4: { perSpeed: 0.05, cap: 0.27 },
    5: { perSpeed: 0.06, cap: 0.28 },
    6: { perSpeed: 0.07, cap: 0.29 },
    7: { perSpeed: 0.08, cap: 0.33 },
    8: { perSpeed: 0.09, cap: 0.35 },
    9: { perSpeed: 0.1, cap: 0.37 },
    10: { perSpeed: 0.2, cap: 0.59 },
    11: { perSpeed: 0.3, cap: 0.81 },
    12: { perSpeed: 0.4, cap: 0.93 },
    13: { perSpeed: 0.5, cap: 1.25 },
    14: { perSpeed: 0.6, cap: 1.67 },
    15: { perSpeed: 0.8, cap: 2.0 },
    16: { perSpeed: 1.2, cap: 2.41 },
    17: { perSpeed: 1.4, cap: 2.61 },
};
globalThis.PETAL_RARITY_SIZES = [
    30, 50, 100, 130, 140, 150, 160, 170, 180, 190,
    200, 230, 240, 250, 260, 270, 280, 300,
];

// Bosses are the same mob with every non-armor stat multiplied. WhiteHole.js
// used a hand-written RARITY_BOSSES table with much larger values and equally
// large sizes; the DesertMaze size scale was reduced, so bosses use a flat
// multiplier instead of porting those old absolute numbers.
export const BOSS_STAT_MULTIPLIER = 4;
// Boss projectiles deal 15x less damage than their ability data says.
export const BOSS_PROJECTILE_DAMAGE_MULTIPLIER = 1 / 15;
// Bosses drop 50x the loot of the same mob at the same rarity.
export const BOSS_DROP_MULTIPLIER = 50;
// Boss mass is 3x a normal mob's. In this engine mass lives only in collisions,
// so we scale the boss's knockback resistance: pushability is divided by 3,
// which makes the boss 3x harder to shove aside while leaving impact strength alone.
export const BOSS_MASS_MULTIPLIER = 3;
// Bosses use their abilities at double the normal frequency: intervals are
// halved when scheduling.
export const BOSS_ABILITY_RATE_MULTIPLIER = 2;
// Boss size is the normal mob's size plus 0.75 of it (1.75x).
// Health/damage stay at the flat stat multiplier; only the body is scaled separately.
export const BOSS_SIZE_MULTIPLIER = 1.75;

export const BOSS_NAMES = [
    "Beetle",
    "Scorpion",
    "Worker Fire Ant",
    "Soldier Fire Ant",
    "Baby Fire Ant",
    "Sandstorm",
    "Jellyfish",
    "Evil Desert Centipede",
    "Shiny Ladybug",
    "Desert Centipede",
    "Sandstone",
    "Pupa",
    "Moth",
    "Sunlit Frog",
    "Moonlit Frog",
    "Lilypad",
    "Salt Flat",
    "Firestorm",
    "Desert Shrub",
    "ӇЄҲƛƓƠƝ"
];

// Hexagon is a secret boss, so it uses the same 0.00020% chance as a normal
// Hexagon spawn instead of the uniform boss-name roll.
export const HEXAGON_BOSS_CHANCE = 0.0002 / 100;
const HEXAGON_NAME = "ӇЄҲƛƓƠƝ";
const NORMAL_BOSS_NAMES = BOSS_NAMES.filter(name => name !== HEXAGON_NAME);

export function pickBossName(random = Math.random) {
    if (random() < HEXAGON_BOSS_CHANCE) return HEXAGON_NAME;

    return NORMAL_BOSS_NAMES[Math.floor(random() * NORMAL_BOSS_NAMES.length)];
}

// Ability data ported from WhiteHole.js Beetle/Scorpion and extended for the
// DesertMaze bosses. `kind` defaults to "projectile"; "lightning" and "heal"
// are handled directly by updateBossAbilities.
export const BOSS_ABILITIES = {
    Beetle: {
        missile: {
            projectile: "Missile",
            pattern: "random",
            count: 8,
            duration: 7.5 * 1000,
            interval: 60 * 1000,
            shotInterval: 300,
            speed: 12,
            healthMultiplier: 150,
            damageMultiplier: 150,
            freeze: true
        },
        speed: {
            duration: 10 * 1000,
            interval: 90 * 1000,
            sizeDivisor: 5,
            speedMultiplier: 1.5
        }
    },
    Scorpion: {
        missile: {
            projectile: "Scorpion Missile.projectile",
            pattern: "eightWay",
            count: 8,
            duration: 10 * 1000,
            interval: 60 * 1000,
            shotInterval: 500,
            speed: 12,
            healthMultiplier: 150,
            damageMultiplier: 150,
            sizeMultiplier: 1.25,
            freeze: true
        },
        debuffMissile: {
            projectile: "Pincer",
            pattern: "aimed",
            count: 1,
            duration: 0,
            interval: 10 * 1000,
            speed: 14,
            healthMultiplier: 300,
            damageMultiplier: 300,
            sizeMultiplier: 2,
            randomAngles: true
        }
    },
    "Worker Fire Ant": {
        fireSpray: {
            projectile: "fire.projectile",
            pattern: "spray",
            spreadDegrees: 110,
            count: 5,
            duration: 3 * 1000,
            interval: 20 * 1000,
            shotInterval: 300,
            speed: 10,
            healthMultiplier: 80,
            damageMultiplier: 120,
            sizeMultiplier: 1.5
        },
        haste: {
            duration: 6 * 1000,
            interval: 30 * 1000,
            sizeDivisor: 1.8,
            speedMultiplier: 1.8
        }
    },
    "Soldier Fire Ant": {
        fireLance: {
            projectile: "fire.projectile",
            pattern: "aimed",
            count: 1,
            duration: 0,
            interval: 12 * 1000,
            speed: 14,
            healthMultiplier: 200,
            damageMultiplier: 250,
            sizeMultiplier: 2,
            aimAtTarget: true
        },
        charge: {
            duration: 8 * 1000,
            interval: 25 * 1000,
            sizeDivisor: 1.6,
            speedMultiplier: 2.2
        }
    },
    "Baby Fire Ant": {
        sparkRing: {
            projectile: "fire.projectile",
            pattern: "ring",
            count: 12,
            duration: 5 * 1000,
            interval: 30 * 1000,
            shotInterval: 120,
            speed: 9,
            healthMultiplier: 50,
            damageMultiplier: 100,
            sizeMultiplier: 1.2,
            freeze: true
        }
    },
    ӇЄҲƛƓƠƝ: {
        NotTrust: {
            projectile: "ӇЄҲƛƓƠƝ",
            pattern: "ring",
            count: 40,
            duration: 5 * 1000,
            interval: 30 * 1000,
            shotInterval: 320,
            speed: 10,
            healthMultiplier: 50,
            damageMultiplier: 100,
            sizeMultiplier: 1.2,
            freeze: true
        }
    },
    Sandstorm: {
        sandRing: {
            projectile: "Thorn.projectile",
            pattern: "ring",
            count: 12,
            duration: 8 * 1000,
            interval: 45 * 1000,
            shotInterval: 250,
            speed: 8,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true
        },
        sandSpeed: {
            duration: 10 * 1000,
            interval: 60 * 1000,
            sizeDivisor: 2,
            speedMultiplier: 2
        }
    },
    Pupa: {
        sandRing: {
            projectile: "Heavy",
            pattern: "ring",
            count: 4,
            duration: 8 * 1000,
            interval: 80 * 1000,
            shotInterval: 150,
            speed: 6,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true,
            movement: {
                type: "wave",
                amplitude: 250,
                frequency: 1
            }
        }
    },
    "Salt Flat": {
        saltRing: {
            projectile: "Salt",
            pattern: "ring",
            count: 8,
            duration: 10 * 1000,
            interval: 80 * 1000,
            shotInterval: 450,
            speed: 4,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true,
            movement: {
                type: "wave",
                amplitude: 175,
                frequency: 0.04
            }
        }
    },
    Moth: {
        LensRing: {
            projectile: "Lens",
            pattern: "ring",
            count: 2,
            duration: 10 * 1000,
            interval: 80 * 1000,
            shotInterval: 350,
            speed: 6,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true,
            movement: {
                type: "wave",
                amplitude: 175,
                frequency: 0.04
            }
        }
    },
    "Sunlit Frog": {
        BulletHell: {
            projectile: "Copper",
            pattern: "aimed",
            count: 1,
            duration: 2 * 1000,
            interval: 100 * 1000,
            shotInterval: 50,
            speed: 18,
            healthMultiplier: 200,
            damageMultiplier: 250,
            sizeMultiplier: 2,
            aimAtTarget: true
        }
    },
    "Moonlit Frog": {
        BulletHell: {
            projectile: "Dark Spine",
            pattern: "aimed",
            count: 1,
            duration: 2 * 1000,
            interval: 100 * 1000,
            shotInterval: 50,
            speed: 18,
            healthMultiplier: 200,
            damageMultiplier: 250,
            sizeMultiplier: 2,
            aimAtTarget: true
        }
    },
    Cactus: {
        StingerRing: {
            projectile: "Stinger",
            pattern: "ring",
            count: 3,
            duration: 10 * 1000,
            interval: 10 * 1000,
            shotInterval: 350,
            speed: 12,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true,
            movement: {
                type: "boomerang",
                outboundTicks: 20
            }
        }
    },
    Firestorm: {
        aura: {
            projectile: "fire.aura",
            pattern: "ring",
            count: 1,
            interval: 100 * 1000,
            speed: 0,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 3.5,
            freeze: true,
        }
    },
    Sandstone: {
        sandRing: {
            projectile: "Thorn.projectile",
            pattern: "ring",
            count: 6,
            speed: 0,
            interval: 8000,
            healthMultiplier: 80,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            movement: {
                type: "orbit",
                radius: 200,
                rotationSpeed: 0.3
            }
        }
    },
    "Desert Shrub": {
        thornRing: {
            projectile: "Thorn.projectile",
            pattern: "ring",
            count: 6,
            speed: 0,
            interval: 1 * 1000,
            healthMultiplier: 80,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            movement: {
                type: "orbit",
                radius: 250,
                rotationSpeed: 0.5
            }
        },
        thornHell: {
            projectile: "Thorn.projectile",
            pattern: "ring",
            count: 15,
            duration: 5 * 1000,
            interval: 30 * 1000,
            shotInterval: 100,
            speed: 9,
            healthMultiplier: 50,
            damageMultiplier: 100,
            sizeMultiplier: 1.2,
            freeze: true
        }
    },
    Jellyfish: {
        chainLightning: {
            kind: "lightning",
            duration: 0,
            interval: 15 * 1000,
            damageMultiplier: 2.5 * 2.5 * 5,
            rangeMultiplier: 10,
            bounces: 4
        },
        shockRing: {
            projectile: "Missile",
            pattern: "ring",
            count: 6,
            duration: 4 * 1000,
            interval: 30 * 1000,
            shotInterval: 200,
            speed: 8,
            healthMultiplier: 80,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true
        }
    },
    "Evil Desert Centipede": {
        venomSpray: {
            projectile: "Pincer",
            pattern: "spray",
            spreadDegrees: 140,
            count: 10,
            duration: 6 * 1000,
            interval: 25 * 1000,
            shotInterval: 200,
            speed: 11,
            healthMultiplier: 0.0000005,
            damageMultiplier: 0.0000005,
            sizeMultiplier: 1.25,
            freeze: true
        },
        burrow: {
            duration: 6 * 1000,
            interval: 40 * 1000,
            sizeDivisor: 1.5,
            speedMultiplier: 2.5
        }
    },
    "Shiny Ladybug": {
        radiantBurst: {
            projectile: "Thorn.projectile",
            pattern: "ring",
            count: 8,
            duration: 6 * 1000,
            interval: 25 * 1000,
            shotInterval: 200,
            speed: 10,
            healthMultiplier: 100,
            damageMultiplier: 150,
            sizeMultiplier: 1.5,
            freeze: true
        },
        regen: {
            kind: "heal",
            duration: 0,
            interval: 20 * 1000,
            healRatio: 0.15
        }
    },
    Lilypad: {
        regen: {
            kind: "heal",
            duration: 0,
            interval: 10 * 1000,
            healRatio: 0.25
        }
    },
    "Desert Centipede": {
        sandSpiral: {
            projectile: "Thorn.projectile",
            pattern: "spiral",
            rotationStep: Math.PI / 12,
            count: 2,
            duration: 6 * 1000,
            interval: 30 * 1000,
            shotInterval: 200,
            speed: 9,
            healthMultiplier: 100,
            damageMultiplier: 120,
            sizeMultiplier: 1.5,
            freeze: true
        },
        burrow: {
            duration: 6 * 1000,
            interval: 45 * 1000,
            sizeDivisor: 2,
            speedMultiplier: 2.5
        }
    }
};

export const BOSS_ABILITY_DESCRIPTIONS = {
    Beetle: ["Shrinks and fires a ring of high-speed missiles.", "Also speeds up after shrinking."],
    Scorpion: ["Fires rapid poisonous missiles at 8 angles and a Pincer projectile.", "Missiles are aimed around the target."],
    "Worker Fire Ant": ["Sprays fire projectiles while darting forward.", "Fires in random directions."],
    "Soldier Fire Ant": ["Charges at high speed.", "Launches a powerful aimed fire lance."],
    "Baby Fire Ant": ["Erupts into a ring of fire projectiles.", "Freezes in place while firing."],
    ӇЄҲƛƓƠƝ: ["Unleashes a massive ring of projectiles."],
    Sandstorm: ["Summons a ring of sand thorns.", "Speeds up after shrinking."],
    Pupa: ["Fires heavy projectiles that travel in a wave-like pattern."],
    "Salt Flat": ["Fires waves of salt projectiles in every direction."],
    Moth: ["Unleashes two large lenses that weave through the air."],
    "Sunlit Frog": ["Rapidly fires powerful Copper projectiles at its target."],
    "Moonlit Frog": ["Rapidly fires powerful Dark Spine projectiles at its target."],
    Cactus: ["Throws returning Stingers that boomerang back toward it."],
    Firestorm: ["Creates a massive, stationary fire aura around itself."],
    Sandstone: ["Summons six rotating sand thorns around itself."],
    "Desert Shrub": ["Surrounds itself with rotating thorns.", "Unleashes a massive ring of thorns."],
    Jellyfish: ["Calls chain lightning down on nearby targets.", "Also fires a ring of electric missiles."],
    "Evil Desert Centipede": ["Sprays poisonous Pincer projectiles.", "Burrows to move much faster."],
    "Shiny Ladybug": ["Fires a radiant ring of thorns.", "Heals itself over time."],
    Lilypad: ["Periodically restores its own health."],
    "Desert Centipede": ["Spins a spiral of sand thorns.", "Burrows to move much faster."]
};

// Boss spawn flavour text, keyed by mob name. Any mob can be spawned as a boss,
// so every mob has a line here.
export const BOSS_SPAWN_MESSAGES = {
    "Shiny Ladybug": "A perfect glint winks from the sand… something too bright for this place...",
    "Moonlit Frog": "A soft sound drifts through the cool dark… pale eyes hold the light...",
    "Sunlit Frog": "A soft sound rises in the warmth… bright eyes blink once and vanish...",
    "Sandstorm": "The horizon vanishes… the desert is eating itself...",
    "Scorpion": "A sharp gaze settles on you… something is deciding where to strike...",
    "Beetle": "Heavy vibrations roll underfoot… something hungry is searching...",
    "Beetle Pod": "A faint rhythmic clicking… something is growing from the inside...",
    "Salt Flat": "The air tastes of salt… white cracks spread beneath you...",
    "Lilypad": "A soft wet ripple… the water holds its breath...",
    "Puddle": "The ground feels damp… the sky is staring back...",
    "Sandstone": "The sand groans… something heavy is settling in...",
    "Fire Ant Egg": "Warmth bleeds through thin walls… heat is building inside...",
    "Baby Fire Ant": "A tiny spark flickers in the heat… small and newly born...",
    "Worker Fire Ant": "Countless tiny flames crackle in the distance… work never stops...",
    "Soldier Fire Ant": "The ground trembles with heat… something is on the move...",
    "Pupa": "A shell ticks and cracks… change is almost here...",
    "Moth": "Soft wings brush the air… drawn to a light that isn’t real...",
    "Desert Centipede": "The dunes grind and shift… many legs whisper past...",
    "Fire Ant Hole": "The sand opens like a wound… something waits below...",
    "Desert Shrub": "The scrub shifts in the heat… green where there should be none...",
    "Beetle Hole": "The ground collapses inward… something is waiting underneath...",
    "Jellyfish": "The air tastes of a coming storm… static crawls over your skin...",
    "Firestorm": "The air itself catches fire… the desert is burning from within...",
    "ӇЄҲƛƓƠƝ": "The air tears open… something that should not exist is looking at you...",
    "Evil Desert Centipede": "The dunes shift the wrong way… many legs whisper in the heat...",
    "Cactus": "Something prickly moves in the scrub… better not to get too close...",
    "Ladybug": "Tiny footsteps tap across the sand... something small is watching.",
    "Rock": "The ground shifts... a heavy presence settles nearby.",
    "Bee": "A faint buzzing threads through the air... something sweet is near.",
    "Spider": "Thin legs skitter across stone... something patient is waiting.",
    "Leafbug": "A soft rustling drifts on the breeze... something gentle passes by.",
    "Roach": "The sand hisses... something quick darts just out of sight.",
    "Hornet": "A sharp, angry drone splits the air... something with a sting is hunting.",
    "Mantis": "The wind dies... something still and sharp is ready to strike.",
    "Demon": "The temperature drops... something ancient has noticed you.",
    "Baby Ant": "Tiny mandibles click in the sand... a small worker is finding its way.",
    "Worker Ant": "The ground hums with quiet industry... the colony is busy.",
    "Soldier Ant": "Heavy footsteps march in formation... the colony is armed.",
    "Queen Ant": "The air grows heavy with authority... something vast stirs beneath the sand.",
    "Ant Hole": "The sand collapses inward... something is crawling up from below.",
    "Queen Fire Ant": "The air shimmers with heat... something vast and burning rules the flames below.",
    "Baby Termite": "A soft chewing sound... something small is eating through the earth.",
    "Worker Termite": "The ground groans with quiet hunger... the mound is always building.",
    "Soldier Termite": "The earth splits with a dry crack... something armored is burrowing close.",
    "Termite Overmind": "The air fills with a chittering chorus... something vast thinks beneath the mound.",
    "Termite Mound": "The sand rises and hardens... something is building a city below.",
    "Ant Egg": "Something small stirs inside a shell... it will not stay quiet for long.",
    "Queen Ant Egg": "The shell pulses with a heavy rhythm... something royal is growing inside.",
    "Queen Fire Ant Egg": "The air around the shell shimmers... something vast and hot is forming.",
    "Termite Egg": "The shell smells of wood and earth... something hungry is chewing its way out.",
    "Evil Ladybug": "Tiny footsteps tap... but the rhythm is wrong. Something is watching.",
    "Angelic Ladybug": "A soft, warm glow... something gentle and bright has arrived.",
    "Centipede": "A hundred legs whisper across the sand... something long is moving.",
    "Evil Centipede": "The hundred legs whisper... but the rhythm is wrong. Something is hunting.",
    "Dandelion": "A soft puff of seeds drifts past... something light is floating by.",
    "Sponge": "The ground feels damp... something soft is soaking up the sand.",
    "Bubble": "A faint, wet pop... something round and fragile is floating nearby.",
    "Shell": "Something hard scrapes against the sand... a protective presence is near.",
    "Starfish": "The air smells of salt and tide... something from the water is here.",
    "Leech": "The sand feels... hungry. Something is looking for something to hold onto.",
    "Maggot": "A faint, wet squirming... something small and pale is writhing nearby.",
    "Firefly": "A tiny light blinks in the dark... something small is glowing.",
    "Bumblebee": "A heavy, lazy buzzing... something round and fuzzy is lumbering by.",
    "Fly": "An irritating buzz circles your ear... something small and persistent is around.",
    "Square": "The air feels... angular. Something with too many edges is near.",
    "Triangle": "A sharp, geometric hum... something pointed is cutting through the air.",
    "Pentagon": "The air vibrates with a strange symmetry... something many-sided is watching.",
    "Hell Beetle": "The ground burns... something armored is crawling up from below.",
    "Hell Spider": "Thin legs skitter across hot stone... something patient is waiting in the heat.",
    "Hell Yellowjacket": "A sharp, angry drone splits the burning air... something with a sting is hunting below.",
    "Termite Overmind Egg": "The shell pulses with a chittering rhythm... something vast is thinking inside.",
    "Spirit": "The air grows cold... something that should not be here is watching.",
    "Wasp": "A sharp, aggressive buzz... something with a painful sting is near.",
    "Stickbug": "The scrub rustles... something thin and still is pretending to be a branch.",
    "Shrub": "The scrub shifts... something green is moving where it should not.",
    "Hell Centipede": "A hundred legs whisper across hot stone... something long is moving below.",
    "Wilt": "A dry, crumbling sound... something that was alive is fading.",
    "Pumpkin": "A heavy thud on the sand... something round and orange is rolling close.",
    "Jack O' Lantern": "A flickering light in the dark... something carved and glowing is near.",
    "Crab": "Sideways clicks across the sand... something armored and sideways is near.",
    "Tank": "The ground shakes with heavy treads... something built to endure is rolling in.",
    "Shiny Soldier Ant": "Heavy footsteps march... but the rhythm glitters. Something precious is armed.",
    "Lilypad (Summon)": "A soft, wet ripple... something answers the call.",
    "Firestorm (Summon)": "The air ignites... something answers the flames.",
    "Jelly (Summon)": "You hear crackling electricity... something answers the storm."
};

export const RARITY_BOSSES = {};

for (let i = 0; i < _tiers.length; i++) {
    const normal = RARITY_TABLE[i] ?? { health: 1, damage: 1, size: 1, armor: 0 };

    RARITY_BOSSES[i] = {
        health: normal.health * BOSS_STAT_MULTIPLIER,
        damage: normal.damage * BOSS_STAT_MULTIPLIER,
        size: normal.size * BOSS_SIZE_MULTIPLIER,
        armor: normal.armor ?? 0,
        freezeThreshold: (normal.freezeThreshold ?? 0) * BOSS_STAT_MULTIPLIER,
        frozenDamage: (normal.frozenDamage ?? 0) * BOSS_STAT_MULTIPLIER,
        minFreezeAccReq: (normal.minFreezeAccReq ?? 0) * BOSS_STAT_MULTIPLIER
    };
}

globalThis.RARITY_BOSSES = RARITY_BOSSES;
globalThis.BOSS_ABILITIES = BOSS_ABILITIES;
globalThis.BOSS_NAMES = BOSS_NAMES;