import { tiers as _tiers, Drawing, WEARABLES, PetalTier, MobTier, PetalConfig, MobDrop, MobConfig } from "../../lib/protocol.js";
export const tiers = structuredClone(_tiers);
export { Drawing, WEARABLES, PetalTier, MobTier, PetalConfig, MobDrop, MobConfig };

export const petalConfigs = [
    new PetalConfig("Basic", 22.5 * 2.5, 15, 15)
        .setDescription("A simple petal. Not too strong, not too weak."),
    new PetalConfig("Light", 22.5 * .8, 7.5, 19.5)
        .setMulti([1, 2, 2, 3, 3, 5, 5, 5, 5], 0, true)
        .setSize(.75)
        .setDescription("It's very light and recharges quickly, at the cost of damage."),
    new PetalConfig("Faster", 22.5 * 2.5, 7.5, 18)
        .setSize(.75)
        .setExtraRadians(.03)
        .setDescription("This one makes your petals spin faster."),
    new PetalConfig("Heavy", 22.5 * 10, 75, 13.5)
        .setSize(1.25)
        .setDensity(3)
        .setDescription("A more chunky petal that hits harder but takes longer to recharge."),
    new PetalConfig("Stinger", 22.5 * 10, 1.5, 150)
        .setMulti([1, 1, 1, 1, 1, 3, 5, 5, 5], 1, true)
        .setDescription("A fragile petal that deals lots of damage."),
    new PetalConfig("Rice", 22.5 * .05, 1.5, 6)
        .setSize(1.25)
        .setDescription("A bit weak, but recharges instantly."),
    new PetalConfig("Rock", 22.5 * 3, 45, 33)
        .setSize(1.3)
        .setDescription("It's a rock, not much to say about it."),
    new PetalConfig("Cactus", 22.5 * 1, 22.5, 10.5)
        .setSize(1.25)
        .setExtraHealth(30)
        .setHuddles(1)
        .setDescription("A petal that gives you extra health. Pretty magical if you ask me."),
    new PetalConfig("Leaf", 22.5 * 1.8, 18, 24)
        .setSize(1.2)
        .setConstantHeal(1)
        .setDescription("A petal that heals you over time by the power of photosynthesis."),
    new PetalConfig("Wing", 22.5 * 3, 15, 30)
        .setSize(1.3)
        .setWingMovement(true)
        .setDescription("It comes and it goes."),
    new PetalConfig("Bone", 22.5 * 2.5, 15, 21)
        .setSize(1.6)
        .setArmor(10)
        .setDescription("A petal that reduces incoming damage."),
    new PetalConfig("Dirt", 22.5 * 1.5, 12, 12)
        .setSize(1.3)
        .setExtraHealth(55)
        .setSpeedMultiplier(.925)
        .setExtraSize(2.5)
        .setHuddles(1)
        .setDescription("The extra soil gives your flower more mass, but it does slow you down a bit..."),
    new PetalConfig("Magnolia", 22.5 * 1.5, 12, 12)
        .setConstantHeal(3)
        .setExtraHealth(20)
        .setSize(1.5)
        .setDescription("A purely magical petal that heals you over time while simultaneously making you tougher."),
    new PetalConfig("Corn", 22.5 * 7, 150, 7.5)
        .setSize(1.6)
        .setDescription("It's a piece of corn. They say ants like to snack on it."),
    new PetalConfig("Sand", 22.5 * 1.5, 1.88, 7.5)
        .setSize(.85)
        .setMulti(4, true)
        .setDescription("Some fine grains of sand. They recharge quickly and can pack a punch."),
    new PetalConfig("Orange", 22.5 * 3.5, 9.9, 12)
        .setMulti(3, true)
        .setDescription("A bunch of oranges. They're pretty juicy."),
    new PetalConfig("Missile", 22.5 * 1.5, 3, 52.5)
        .setLaunchable(.7, 45)
        .setSize(1.35)
        .setDescription("You can actually shoot this one!"),
    new PetalConfig("Pea.projectile", 22.5 * 100, 3, 15)
        .setDescription("[object null object]"),
    new PetalConfig("Rose", 22.5 * 3.5, 7.5, 7.5)
        .setHealing(7.5)
        .setHuddles(1)
        .setDescription("Not great at combat, but it's healing properties are amazing."),
    new PetalConfig("Yin Yang", 22.5 * 2, 15, 15)
        .setYinYang(1)
        .setDescription("The mysterious petal of balance."),
    new PetalConfig("Pollen", 22.5 * 2, 7.5, 57)
        .setSize(.6)
        .setLaunchable(0, 75)
        .setMulti([1, 1, 2, 3, 3, 3, 3, 3, 3], false, true)
        .setDescription("It makes you sneeze. Don't drop it!"),
    new PetalConfig("Honey", 22.5 * 2, 75, 0)
        .setSize(1.1)
        .setLaunchable(1, 225)
        .setDescription("Sweet! Mobs can't resist it and will wander over for a taste."),
    new PetalConfig("Iris", 22.5 * 4, 7.5, 7.5)
        .setSize(.8)
        .setPoison(70 / 3, 3)
        .setDescription("Packs an unexpected punch in its secret weapon: poison."),
    new PetalConfig("Web", 22.5 * 3, 5000000000000, 0)
        .setDescription("Sticky!"),
    new PetalConfig("Web.projectile", 22.5 * 100, 1E5, 0)
        .setSize(30)
        .setEnemySpeedMultiplier(.334, .05)
        .setIgnoreWalls(1)
        .setDescription("[object null object]"),
    new PetalConfig("Third Eye", 0, 0, 0)
        .setExtraRange(.5)
        .setMulti(0, false)
        .setWearable(WEARABLES.THIRD_EYE)
        .setDescription("Through the eye of the beholder comes extra range."),
    new PetalConfig("Pincer", 22.5 * 2.5, 7.5, 7.5)
        .setSize(1.2)
        .setPoison(20, 0.75)
        .setEnemySpeedMultiplier(.2, 0.75)
        .setDescription("Poisonous, and it slows down your enemies. A perfect double whammy."),
    new PetalConfig("Beetle Egg", 22.5 * 30, 10000000000, 0)
        .setSize(1.5)
        .setHuddles(1)
        .setDescription(["Something might pop out of this! Summons a Beetle with 2,700 HP and 20 damage.", "Something might pop out of this! Summons a Beetle with 8,100 HP and 60 damage.", "Something might pop out of this! Summons a Beetle with 24,300 HP and 180 damage.", "Something might pop out of this! Summons a Beetle with 72,900 HP and 540 damage.", "Something might pop out of this! Summons a Beetle with 218,700 HP and 1,620 damage.", "Something might pop out of this! Summons a Beetle with 656,100 HP and 4,860 damage.", "Something might pop out of this! Summons a Beetle with 1,968,300 HP and 14,580 damage.", "Something might pop out of this! Summons a Beetle with 5,904,900 HP and 43,740 damage.", "Something might pop out of this! Summons a Beetle with 17,714,700 HP and 131,220 damage."]),
    new PetalConfig("Antennae", 0, 0, 0)
        .setExtraVision(150)
        .setMulti(0, false)
        .setWearable(WEARABLES.ANTENNAE)
        .setDescription("These feelers give you some extra vision."),
    new PetalConfig("Peas", 22.5 * 1.5, 7.5, 22.5)
        .setSize(1.15)
        .setDescription("A pod of peas. They'll explode if you're not careful."),
    new PetalConfig("Stick", 22.5 * 2, 100000000000, 0)
        .setSize(1.25)
        .setHuddles(1)
        .setPhases(1)
        .setDescription(["A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 1,000 HP and 60 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 3,000 HP and 180 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 9,000 HP and 540 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 27,000 HP and 1,620 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 81,000 HP and 4,860 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 243,000 HP and 14,580 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 729,000 HP and 43,740 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 2,187,000 HP and 131,220 damage.", "A bundle of sticks... I wonder what'll happen if you spin them around in the desert... Summons Sandstorms with 6,561,000 HP and 393,660 damage."]),
    new PetalConfig("Scorpion Missile.projectile", 22.5 * 100, 5, 2.5)
        .setPoison(15, 40 / 15)
        .setDescription("[object null object]"),
    new PetalConfig("Dahlia", 22.5 * 1.5, 2.55, 2.55)
        .setHealing(1.25)
        .setSize(.5)
        .setHuddles(1)
        .setMulti(3, true)
        .setDescription("A very consistent trickle heal."),
    new PetalConfig("Primrose", 22.5 * 1, 18.75, 11.25)
        .setSize(1.3)
        .setHuddles(1)
        .setHealSpit(22.5 * 3, 125, 10)
        .setDescription("Said to be from a mystical covenant of witches who specialized in healing nature."),
    new PetalConfig("Fire Spellbook", 22.5 * 1.25, 22.5, 7.5)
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
    new PetalConfig("Deity", 0, 75, 75)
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
        .setLightning([5, 5, 6, 6, 7, 7, 8, 8, 10], 32 * 16, 128)
        .setDescription("A petal that channels the power of all that came before."),
    new PetalConfig("Lightning", 22.5 * 2.5, 30, 18)
        .setLightning([2, 3, 4, 5, 6, 7, 8, 9, 10], 32 * 8, 12)
        .setDescription("Shockingly shocking!"),
    new PetalConfig("Powder", 22.5 * 4, 15, 0)
        .setSize(1.65)
        .setSpeedMultiplier(1.1)
        .setHuddles(1)
        .setDescription("This special cocaine will make you go fast!"),
    new PetalConfig("Ant Egg", 22.5 * 60, 100000000000, 0)
        .setSize(1.1)
        .setMulti(4, false)
        .setHuddles(1)
        .setDescription(["A petal that spawns ants. They'll help you out! Summons Soldier Ants with 750 HP and 24 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 2,250 HP and 72 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 6,750 HP and 216 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 20,250 HP and 648 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 60,750 HP and 1,944 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 182,250 HP and 5,832 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 546,750 HP and 17,496 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 1,640,250 HP and 52,488 damage.", "A petal that spawns ants. They'll help you out! Summons Soldier Ants with 4,920,750 HP and 157,464 damage."]),
    new PetalConfig("Yucca", 22.5 * 2.5, 15, 7.5)
        .setSize(1.2)
        .setConstantHeal(2, true)
        .setDescription("A strange leaf that heals you but only when you're in defensive mode."),
    new PetalConfig("Magnet", 22.5 * 1.5, 45, 1.5)
        .setSize(1.55)
        .setExtraPickupRange(125)
        .setAttractsLightning(1)
        .setHuddles(1)
        .setDescription("This petal's magnetic field will attract nearby items. Does not stack."),
    new PetalConfig("Amulet", 22.5 * 2, 15, 0)
        .setMulti(0, false)
        .setWearable(WEARABLES.AMULET)
        .setDescription("What an oddity! It's said to reflect a portion of incoming conventional damage. Does not stack."),
    new PetalConfig("Jelly", 22.5 * 10, 15, 15)
        .setDensity(20)
        .setDescription("Super bouncy! Knocks all your enemies around. Very fun to use and cause problems with."),
    new PetalConfig("Yggdrasil", 22.5 * 25, 1000000000, 0)
        .setDeathDefying(1, 2.5)
        .setHuddles(1)
        .setPhases(1)
        .setDescription("The tree of life. If you were to die with this petal alive, you'd be revived with a portion of your health."),
    new PetalConfig("Glass", 22.5 * 2.5, 1e-15, 11)
        .setPhases(1)
        .setDescription("A shard of glass that phases through enemies."),
    new PetalConfig("Dandelion", 22.5 * 1, 12, 12)
        .setMulti([1, 1, 1, 1, 1, 2, 3, 3, 3], false)
        .setSize(1.4)
        .setDescription("A paralyzing force."),
    new PetalConfig("Sponge", 22.5 * 2.5, Infinity, 0)
        .setSize(4 / 3)
        .setHuddles(1)
        .setAbsorbsDamage(Infinity, [
            3 * 22.5, 6 * 22.5, 9 * 22.5,
            12 * 22.5, 15 * 22.5, 18 * 22.5,
            21 * 22.5, 24 * 22.5, 27 * 22.5
        ])
        .setDescription("It absorbs conventional damage done to your flower. If incoming damage is too great, you will suffer all of the damage the sponge has contained at once."),
    new PetalConfig("Pearl", 22.5 * 4, 27, 30)
        .setSize(2)
        .setPlaceDown(1)
        .setDescription("A pearl that can be placed on the ground. You can call it back to you at any time."),
    new PetalConfig("Shell", 22.5 * 3.5, 37.5, 7.5)
        .setSize(1.5)
        .setShield(7)
        .setHuddles(1)
        .setDescription("A shell that provides extra protection through a shield."),
    new PetalConfig("Bubble", 22.5 * 2, 1.5, 1e-15)
        .setSize(1.3)
        .setBoost(
            [5, 7, 11, 15, 20, 25, 30, 35, 55].map(e => e * 2 | 0),
            [0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.1, 0.1].map(e => e * 22.5 | 0)
        )
        .setDescription("It will boost you when you pop it."),
    new PetalConfig("Air", 0, 0, 0)
        .setMulti(0, false)
        .setWearable(WEARABLES.AIR)
        .setExtraSize(8)
        .setDescription("Literally nothing at all, but it puffs you up."),
    new PetalConfig("Starfish", 22.5 * 1.5, 10.5, 7.5)
        .setSize(1.4)
        .setConstantHeal(2, false, .75)
        .setDescription("A leg of a starfish. It will heal you quite effectively while you are under 70% health."),
    new PetalConfig("Fang", 22.5 * 2.1, 1.5, 19.5)
        .setSize(1.15)
        .setHealBack([0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.202, 0.117, 0.067])
        .setDescription("The fang of a dangerous Leech. It will heal back the damage it causes."),
    new PetalConfig("Goo", 22.5 * 1.75, 15, 15)
        .setSize(1.3)
        .setPoison(2, 5)
        .setEnemySpeedMultiplier(.7, 5)
        .setLaunchable(1, 35)
        .setDescription("This sticky goo isn't good for you..."),
    new PetalConfig("Maggot Poo", 22.5 * 1, 7.5, 8.25)
        .setSize(1.3)
        .setDamageReflection(.05)
        .setLaunchable(0, 75)
        .setDescription("A steaming pile of shi- I mean, poo."),
    new PetalConfig("Lightbulb", 22.5 * 1, 15, 7.5)
        .setSize(1.4)
        .setAttractsAggro(1)
        .setHuddles(1)
        .setLighting(1)
        .setDescription("Mobs will prioritize your shiny bulb when in use. The priority increases with each rarity, and stacks with itself."),
    new PetalConfig("Battery", 22.5 * 2.5, 1e-15, 0)
        .setPhases(1)
        .setSize(1.34)
        .setLightning([2, 3, 4, 5, 6, 7, 8, 9, 10], 32 * 8, 12, 3, true)
        .setDescription("A battery that can release electric charges when its parent is hit."),
    new PetalConfig("Dust", 22.5 * .8, 2.55, 6.45)
        .setMulti(3, true)
        .setLaunchable(.7, 55)
        .setDensity(1.5)
        .setDescription("A cloud of dust that can be launched at enemies."),
    new PetalConfig("Armor", 0, 0, 0)
        .setMulti(0, false)
        .setWearable(WEARABLES.ARMOR)
        .setExtraHealth(-10)
        .setDamageReduction(.25)
        .setDescription("This petal greatly protects you, but at a cost..."),
    new PetalConfig("Wasp Missile.projectile", 22.5 * 100, 4, 4)
        .setDescription("[object null object]"),
    new PetalConfig("Shrub", 22.5 * 1.5, 22.5, 9)
        .setSize(1.2)
        .setExtraHealth(15)
        .setPoison(3, 2)
        .setDescription("Extra HP with a bonus: poison!"),
    new PetalConfig("projectile.grape", 22.5 * 100, 1, 3)
        .setPoison(35.7, 0.7)
        .setDescription("[object null object]"),
    new PetalConfig("Grapes", 22.5 * 1.5, 7.5, 4.5)
        .setSize(1.15)
        .setPoison(35.7, 0.7)
        .setDescription("With an added bonus: Poison!"),
    new PetalConfig("Lantern", 22.5 * 2, 7.5, 7.5)
        .setHuddles(1)
        .setDescription("This fragile lantern shines so bright...")
        .setLighting(3),
    new PetalConfig("web.player.launched", 22.5 * 100, 1e5, 0)
        .setSize(30)
        .setEnemySpeedMultiplier(.334, .05)
        .setIgnoreWalls(1)
        .setDescription("[object null object]"),
    new PetalConfig("Branch", 22.5 * 3, 15, 15)
        .setSize(1.5)
        .setHuddles(1)
        .setMulti(2, false)
        .setDescription("A fragile branch from the Wilt."),
    new PetalConfig("Leech Egg", 22.5 * .2, 25, 1)
        .setSize(1.5)
        .setHuddles(1)
        .setDescription(["Summons leeches to help protect you! Summons a Leech with 900 HP and 32 damage.", "Summons leeches to help protect you! Summons a Leech with 2,700 HP and 96 damage.", "Summons leeches to help protect you! Summons a Leech with 8,100 HP and 288 damage.", "Summons leeches to help protect you! Summons a Leech with 24,300 HP and 864 damage.", "Summons leeches to help protect you! Summons a Leech with 72,900 HP and 2,592 damage.", "Summons leeches to help protect you! Summons a Leech with 218,700 HP and 7,776 damage.", "Summons leeches to help protect you! Summons a Leech with 656,100 HP and 23,328 damage.", "Summons leeches to help protect you! Summons a Leech with 1,968,300 HP and 69,984 damage.", "Summons leeches to help protect you! Summons a Leech with 5,904,900 HP and 209,952 damage."]),
    new PetalConfig("Hornet Egg", 22.5 * .2, 25, 1)
        .setSize(1.5)
        .setMulti(2, false)
        .setHuddles(1)
        .setDescription(["Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 600 HP and 40 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 1,800 HP and 120 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 5,400 HP and 360 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 16,200 HP and 1,080 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 48,600 HP and 3,240 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 145,800 HP and 9,720 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 437,400 HP and 29,160 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 1,312,200 HP and 87,480 damage.", "Hey wait a minute... This isn't a Beetle Egg! Summons Hornets with 3,936,600 HP and 262,440 damage."]),
    new PetalConfig("Candy", 22.5 * 1, 7.5, 7.5)
        .setSize(.9)
        .setMulti(5, true)
        .setDescription("Ooh, tasty!"),
    new PetalConfig("Claw", 22.5 * 3.5, 15, 7.5)
        .setExtraDamage(.8, 1, 20)
        .setDescription("Sharp against the strong, weak against the weak."),
    new PetalConfig("Bullet.projectile", 1000, 12, 2)
        .setDescription("[object null object]"),
    new PetalConfig("Square Egg", 22.5 * .2, 50, 1)
        .setSize(1.2)
        .setHuddles(1)
        .setDescription(["This isn't from this world... Summons a Square with 1,500 HP and 20 damage.", "This isn't from this world... Summons a Square with 4,500 HP and 60 damage.", "This isn't from this world... Summons a Square with 13,500 HP and 180 damage.", "This isn't from this world... Summons a Square with 40,500 HP and 540 damage.", "This isn't from this world... Summons a Square with 121,500 HP and 1,620 damage.", "This isn't from this world... Summons a Square with 364,500 HP and 4,860 damage.", "This isn't from this world... Summons a Square with 1,093,500 HP and 14,580 damage.", "This isn't from this world... Summons a Square with 3,280,500 HP and 43,740 damage.", "This isn't from this world... Summons a Square with 9,841,500 HP and 131,220 damage."]),
    new PetalConfig("Triangle Egg", 22.5 * .3, 100, 2)
        .setSize(1.5)
        .setHuddles(1)
        .setDescription(["This isn't from this world... Summons a Triangle with 3,000 HP and 40 damage.", "This isn't from this world... Summons a Triangle with 9,000 HP and 120 damage.", "This isn't from this world... Summons a Triangle with 27,000 HP and 360 damage.", "This isn't from this world... Summons a Triangle with 81,000 HP and 1,080 damage.", "This isn't from this world... Summons a Triangle with 243,000 HP and 3,240 damage.", "This isn't from this world... Summons a Triangle with 729,000 HP and 9,720 damage.", "This isn't from this world... Summons a Triangle with 2,187,000 HP and 29,160 damage.", "This isn't from this world... Summons a Triangle with 6,561,000 HP and 87,480 damage.", "This isn't from this world... Summons a Triangle with 19,683,000 HP and 262,440 damage."]),
    new PetalConfig("Pentagon Egg", 22.5 * .4, 200, 4)
        .setSize(1.8)
        .setHuddles(1)
        .setDescription(["This isn't from this world... Summons a Pentagon with 7,500 HP and 80 damage.", "This isn't from this world... Summons a Pentagon with 22,500 HP and 240 damage.", "This isn't from this world... Summons a Pentagon with 67,500 HP and 720 damage.", "This isn't from this world... Summons a Pentagon with 202,500 HP and 2,160 damage.", "This isn't from this world... Summons a Pentagon with 607,500 HP and 6,480 damage.", "This isn't from this world... Summons a Pentagon with 1,822,500 HP and 19,440 damage.", "This isn't from this world... Summons a Pentagon with 5,467,500 HP and 58,320 damage.", "This isn't from this world... Summons a Pentagon with 16,402,500 HP and 174,960 damage.", "This isn't from this world... Summons a Pentagon with 49,207,500 HP and 524,880 damage."]),
    new PetalConfig("Lentil", 22.5 * 2, 18, 19.5)
        .setSize(.9)
        .setDrawing(new Drawing()
            .addAction("beginPath")
            .addAction("ellipse", 0, 0, 1, .72, -.6)
            .addAction("paint", "#FFE763", .2, .2))
        .setDescription("Increases petal attraction range, allowing petals to gravitate towards mobs from farther away.")
];

export const petalIDOf = name => petalConfigs.findIndex(p => p.name === name);

// After references are set
petalConfigs[petalIDOf("Web")].setShootOut(petalIDOf("web.player.launched"));
petalConfigs[petalIDOf("Peas")].setSplits(petalIDOf("Pea.projectile"), 4);
petalConfigs[petalIDOf("Grapes")].setSplits(petalIDOf("projectile.grape"), 4);
petalConfigs[petalIDOf("Lentil")].tiers.forEach((tier, i) => tier.attraction = 8 * (i + 1));
petalConfigs[petalIDOf("Glass")].tiers.forEach(tier => tier.hitCooldown = 1000);
petalConfigs[petalIDOf("Yggdrasil")].tiers.forEach(tier => tier.deathDefying.duration = 0.2);

export const mobConfigs = [
    new MobConfig("Ladybug", 60, 10, 25, 2.5)
        .addDrop(petalIDOf("Light"), 1, 0, 25)
        .addDrop(petalIDOf("Rose"), 1, 0, 25)
        .setNeutral(1),
    new MobConfig("Rock", 75, 10, 27.5, 0)
        .addDrop(petalIDOf("Rock"), 1, 0, 15)
        .addDrop(petalIDOf("Heavy"), 1, 2, 5),
    new MobConfig("Bee", 35, 50, 25, 4)
        .setMoveInSines(1)
        .setNeutral(1)
        .addDrop(petalIDOf("Stinger"), 1, 0, 25)
        .addDrop(petalIDOf("Pollen"), 1, 1, 10)
        .addDrop(petalIDOf("Honey"), 1, 2, 10),
    new MobConfig("Spider", 60, 15, 20, 4)
        .setAggressive(1)
        .setPoison(15, 40 / 15)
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
        .addDrop(petalIDOf("Faster"), 1, 0, 25)
        .addDrop(petalIDOf("Web"), 1, 1, 25)
        .addDrop(petalIDOf("Third Eye"), 1, 5, 2),
    new MobConfig("Beetle", 100, 30, 30, 3)
        .setAggressive(1)
        .addDrop(petalIDOf("Beetle Egg"), 1, 0, 25)
        .addDrop(petalIDOf("Lentil"), 1, 0, 10),
    new MobConfig("Leafbug", 50, 30, 30, 2.5)
        .setNeutral(1)
        .setDamageReduction(.13)
        .addDrop(petalIDOf("Leaf"), 1, 1, 25),
    new MobConfig("Roach", 50, 20, 30, 5.5)
        .setNeutral(1)
        .addDrop(petalIDOf("Antennae"), 1, 2, 25),
    new MobConfig("Hornet", 60, 50, 30, 3)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Missile"),
            cooldown: 22.5 * 2,
            health: 5,
            damage: 10,
            speed: 3.75,
            range: 55
        })
        .addDrop(petalIDOf("Missile"), 1, 1, 25)
        .addDrop(petalIDOf("Orange"), 1, 1, 25)
        .addDrop(petalIDOf("Antennae"), 1, 2, 10),
    new MobConfig("Mantis", 100, 20, 32.5, 2)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Pea.projectile"),
            cooldown: 22.5 * 6.25,
            health: 2.5,
            damage: 2,
            speed: 4.5,
            range: 55,
            size: .2,
            multiShot: {
                count: 3,
                delay: 256
            }
        })
        .addDrop(petalIDOf("Peas"), 1, 0, 25),
    new MobConfig("Pupa", 40, 10, 30, 1)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Rock"),
            cooldown: 22.5 * 3.5,
            health: .8,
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
        .addDrop(petalIDOf("Rock"), 1, 0, 25)
        .addDrop(petalIDOf("Wing"), 1, 0, 25)
        .addDrop(petalIDOf("Heavy"), .5, 2, 25),
    new MobConfig("Sandstorm", 75, 40, 35, 3)
        .setSandstormMovement(1)
        .setSize(35, MobTier.SIZE_SCALE, .9, .25)
        .addDrop(petalIDOf("Sand"), 1, 0, 15)
        .addDrop(petalIDOf("Glass"), 1, 0, 10)
        .addDrop(petalIDOf("Stick"), 1, 0, 10),
    new MobConfig("Scorpion", 100, 15, 32.5, 3)
        .setAggressive(1)
        .setStrafes(30, 15, 1.25)
        .setProjectile({
            petalIndex: petalIDOf("Scorpion Missile.projectile"),
            cooldown: 22.5 * 2,
            health: 5,
            damage: 5,
            speed: 5,
            range: 65,
            size: .2
        })
        .addDrop(petalIDOf("Iris"), 1, 1, 25)
        .addDrop(petalIDOf("Pincer"), 1, 1, 25),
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
        .addDrop(petalIDOf("Bone"), 1, 0, 25)
        .addDrop(petalIDOf("Lightning"), .2, 0, 25)
        .addDrop(petalIDOf("Fire Spellbook"), .03, 0, 25),
    new MobConfig("Jellyfish", 75, 25, 30, 2.5)
        .setAggressive(1)
        .setLightning([75, 75, 75, 65, 65, 65, 55, 55, 25], [2, 2, 3, 3, 4, 4, 5, 5, 8], 125, 7)
        .addDrop(petalIDOf("Jelly"), 1, 0, 25)
        .addDrop(petalIDOf("Lightning"), 1, 1, 15),
    new MobConfig("Cactus", 45, 35, 30, 0)
        .setPushability(0.5)
        .addDrop(petalIDOf("Cactus"), 1, 0, 65),
    new MobConfig("Baby Ant", 25, 10, 15, 2)
        .addDrop(petalIDOf("Light"), 1, 0, 25)
        .addDrop(petalIDOf("Leaf"), 1, 1, 15)
        .addDrop(petalIDOf("Rice"), 1, 0, 25),
    new MobConfig("Worker Ant", 60, 10, 15, 3.25)
        .setNeutral(1)
        .addDrop(petalIDOf("Corn"), 1, 0, 15)
        .addDrop(petalIDOf("Leaf"), 1, 1, 15),
    new MobConfig("Soldier Ant", 100, 10, 15, 3.5)
        .setAggressive(1)
        .addDrop(petalIDOf("Glass"), 1, 0, 30),
    new MobConfig("Queen Ant", 250, 10, 25, 3.5)
        .setAggressive(1)
        .setPushability(0.8)
        .addDrop(petalIDOf("Ant Egg"), 1, 0, 50),
    new MobConfig("Ant Hole", 750, 15, 25, 0)
        .setPushability(0)
        .addDrop(petalIDOf("Dirt"), 1, 0, 25),
    new MobConfig("Baby Fire Ant", 25, 20, 15, 2)
        .addDrop(petalIDOf("Light"), 1, 0, 25)
        .addDrop(petalIDOf("Yucca"), 1, 1, 10),
    new MobConfig("Worker Fire Ant", 60, 20, 15, 3.25)
        .setNeutral(1)
        .addDrop(petalIDOf("Corn"), 1, 0, 15)
        .addDrop(petalIDOf("Yucca"), 1, 1, 15),
    new MobConfig("Soldier Fire Ant", 100, 20, 15, 3.5)
        .setAggressive(1)
        .addDrop(petalIDOf("Yucca"), 1, 1, 30),
    new MobConfig("Queen Fire Ant", 250, 20, 25, 3.5)
        .setAggressive(1)
        .setPushability(0.8)
        .addDrop(petalIDOf("Ant Egg"), 1, 0, 50),
    new MobConfig("Fire Ant Hole", 100, 2, 25, 0)
        .setPushability(0)
        .addDrop(petalIDOf("Magnet"), 1, 2, 50),
    new MobConfig("Baby Termite", 25, 10, 15, 2)
        .setDamageReduction(.1)
        
        .addDrop(petalIDOf("Bone"), .5, 0, 25)
        .addDrop(petalIDOf("Amulet"), .15, 0, 25),
    new MobConfig("Worker Termite", 60, 10, 15, 3.25)
        .setNeutral(1)
        .setDamageReduction(.1)
        
        .addDrop(petalIDOf("Bone"), .5, 0, 25)
        .addDrop(petalIDOf("Amulet"), .15, 0, 25),
    new MobConfig("Soldier Termite", 100, 10, 15, 3.5)
        .setAggressive(1)
        .setDamageReduction(.1)
        
        .addDrop(petalIDOf("Bone"), 1, 0, 25),
    new MobConfig("Termite Overmind", 500, 10, 30, .5)
        .setAggressive(1)
        .setPushability(0.5)
        .setDamageReduction(.1)
        
        .addDrop(petalIDOf("Ant Egg"), .5, 0, 25)
        .addDrop(petalIDOf("Amulet"), .4, 0, 25),
    new MobConfig("Termite Mound", 150, 1, 30, 0)
        .setDamageReduction(.1)
        .setPushability(0)
        .addDrop(petalIDOf("Dirt"), 1, 0, 25),
    new MobConfig("Ant Egg", 20, 1, 15, 0)
        .addDrop(petalIDOf("Ant Egg"), 1, 0, 25),
    new MobConfig("Queen Ant Egg", 20, 1, 15, 0),
    new MobConfig("Fire Ant Egg", 20, 2, 15, 0)
        .addDrop(petalIDOf("Ant Egg"), 1, 0, 25),
    new MobConfig("Queen Fire Ant Egg", 20, 2, 15, 0),
    new MobConfig("Termite Egg", 30, 1, 15, 0)
        .addDrop(petalIDOf("Ant Egg"), 1, 0, 25)
        .addDrop(petalIDOf("Amulet"), 1, 0, 5),
    new MobConfig("Evil Ladybug", 85, 10, 25, 2.5)
        .setAggressive(1)
        .setDamageReduction(.125)
        .addDrop(petalIDOf("Dahlia"), 1, 1, 25)
        .addDrop(petalIDOf("Yin Yang"), 1, 2, 10),
    new MobConfig("Shiny Ladybug", 85, 10, 25, 2.5)
        .setNeutral(1)
        .addDrop(petalIDOf("Dahlia"), 1, 1, 100)
        .addDrop(petalIDOf("Rose"), 1, 0, 100)
        .addDrop(petalIDOf("Yggdrasil"), 1, 4, 50),
    new MobConfig("Angelic Ladybug", 85, 10, 25, 2.5)
        .setNeutral(1)
        
        .addDrop(petalIDOf("Dahlia"), 1, 0, 25)
        .addDrop(petalIDOf("Yin Yang"), 1, 2, 10)
        .addDrop(petalIDOf("Third Eye"), .05, 5, 25),
    new MobConfig("Centipede", 25, 10, 22.5, 3.5)
        .setNeutral(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Peas"), 1, 0, 5)
        .addDrop(petalIDOf("Leaf"), 1, 1, 5),
    new MobConfig("Centipede", 25, 10, 22.5, 3.5)
        .setSystem(1)
        .setNeutral(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Peas"), 1, 0, 5)
        .addDrop(petalIDOf("Leaf"), 1, 1, 5),
    new MobConfig("Desert Centipede", 25, 10, 22.5, 5)
        .setDesertCentipedeMovement(1)
        .addDrop(petalIDOf("Powder"), 1, 2, 5),
    new MobConfig("Desert Centipede", 25, 10, 22.5, 5)
        .setSystem(1)
        .setDesertCentipedeMovement(1)
        .addDrop(petalIDOf("Powder"), 1, 2, 5),
    new MobConfig("Evil Centipede", 25, 10, 22.5, 3.5)
        .setAggressive(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Iris"), 1, 1, 5)
        .addDrop(petalIDOf("Grapes"), 1, 0, 5),
    new MobConfig("Evil Centipede", 25, 10, 22.5, 3.5)
        .setSystem(1)
        .setAggressive(1)
        .setCentipedeMovement(1)
        .addDrop(petalIDOf("Iris"), 1, 1, 5)
        .addDrop(petalIDOf("Grapes"), 1, 0, 5),
    new MobConfig("Dandelion", 25, 15, 22.5, 0)
        .setPushability(0.5)
        .addDrop(petalIDOf("Dandelion"), 1, 1, 30),
    new MobConfig("Sponge", 100, 10, 30, 0)
        .addDrop(petalIDOf("Sponge"), 1, 1, 25),
    new MobConfig("Bubble", 1, 5, 30, 0)
        .addDrop(petalIDOf("Bubble"), 1, 0, 25)
        .addDrop(petalIDOf("Air"), 1, 0, 100),
    new MobConfig("Shell", 50, 10, 32.5, 25)
        .setMovesInBursts(1)
        .setNeutral(1)
        .addDrop(petalIDOf("Shell"), 1, 0, 15)
        .addDrop(petalIDOf("Pearl"), 1, 1, 25)
        .addDrop(petalIDOf("Magnet"), 1, 2, 1),
    new MobConfig("Starfish", 50, 20, 30, 4)
        .setAggressive(1)
        .setSpins(1)
        .setHealing(.007)
        .setFleeAtLowHealth(.35)
        .addDrop(petalIDOf("Starfish"), 1, 1, 25)
        .addDrop(petalIDOf("Sand"), 1, 0, 5),
    new MobConfig("Leech", 100, 10, 16, 5.5)
        .setAggressive(1)
        .addDrop(petalIDOf("Fang"), 1, 1, 25)
        .addDrop(petalIDOf("Faster"), 1, 0, 25),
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
        .addDrop(petalIDOf("Goo"), 1, 0, 25)
        .addDrop(petalIDOf("Maggot Poo"), .5, 0, 25)
        .addDrop(petalIDOf("Dirt"), .65, 0, 25),
    new MobConfig("Firefly", 40, 5, 25, 4)
        .setMoveInSines(1)
        .addDrop(petalIDOf("Wing"), 1, 0, 25)
        .addDrop(petalIDOf("Lightbulb"), 1, 0, 25)
        .addDrop(petalIDOf("Battery"), 1, 0, 5),
    new MobConfig("Bumblebee", 25, 20, 30, 5)
        .setMoveInSines(1)
        .setBumblebeeMovement(1)
        .setProjectile({
            petalIndex: petalIDOf("Pollen"),
            cooldown: 22.5 * .5,
            health: 5,
            damage: 10,
            speed: 0,
            range: 90
        })
        .addDrop(petalIDOf("Pollen"), 1, 1, 75)
        .addDrop(petalIDOf("Honey"), 1, 2, 20),
    new MobConfig("Moth", 15, 10, 25, 3)
        .setMoveInSines(1)
        .setNeutral(1)
        .setFleeAtLowHealth(1)
        .addDrop(petalIDOf("Wing"), 1, 0, 25)
        .addDrop(petalIDOf("Lightbulb"), 1, 0, 25),
    new MobConfig("Fly", 5, 10, 20, 6)
        .setAggressive(1)
        .setMoveInSines(1)
        .addDrop(petalIDOf("Wing"), 1, 0, 25),
    new MobConfig("Square", 37.5, 10, 30, 0)
        .addDrop(petalIDOf("Square Egg"), 1, 0, 25),
    new MobConfig("Triangle", 100, 5.5, 32.5, 0)
        .addDrop(petalIDOf("Triangle Egg"), 1, 0, 25),
    new MobConfig("Pentagon", 150, 7.5, 35, 0)
        .addDrop(petalIDOf("Pentagon Egg"), 1, 0, 25),
    new MobConfig("Hell Beetle", 150, 30, 35, 4)
        .setAggressive(1)
        .setPushability(0.8)
        .addDrop(petalIDOf("Beetle Egg"), 1, 0, 2),
    new MobConfig("Hell Spider", 25, 15, 20, 4)
        .setAggressive(1)
        .setPoison(5, 3)
        .setPushability(0.8)
        .addDrop(petalIDOf("Third Eye"), 1, 5, 1)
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
        .addDrop(petalIDOf("Missile"), 1, 1, 75),
    new MobConfig("Termite Overmind Egg", 20, 1, 15, 0),
    new MobConfig("Spirit", 1e-15, 0, 35, 1)
        .setSpins(4, 1)
        .addDrop(petalIDOf("Candy"), .1, 0, 25),
    new MobConfig("Wasp", 60, 50, 35, 3)
        .setAggressive(1)
        .setProjectile({
            petalIndex: petalIDOf("Wasp Missile.projectile"),
            cooldown: 22.5 * 5,
            health: 5,
            damage: 10,
            speed: 2.5,
            range: 185,
            multiShot: {
                count: 3,
                delay: 256,
                spread: .2
            }
        })
        .addDrop(petalIDOf("Antennae"), 1, 2, 20)
        .addDrop(petalIDOf("Missile"), 1, 1, 75),
    new MobConfig("Stickbug", 15, 4, 10, 6.5)
        .setAggressive(1)
        .setPoison(2, 4)
        .addDrop(petalIDOf("Iris"), .75, 0, 25)
        .addDrop(petalIDOf("Powder"), 1, 0, 25),
    new MobConfig("Shrub", 25, 10, 30, 0)
        .setPoison(3, 5)
        .setPushability(0.5)
        .addDrop(petalIDOf("Iris"), .75, 0, 25)
        .addDrop(petalIDOf("Shrub"), .6, 0, 25)
        .addDrop(petalIDOf("Leaf"), 1, 0, 25),
    new MobConfig("Hell Centipede", 25, 10, 22.5, 4)
        .setAggressive(1)
        .setSize(22.5, MobTier.SIZE_SCALE, .75, .25)
        .addDrop(petalIDOf("Powder"), .5, 0, 25)
        .addDrop(petalIDOf("Dust"), .5, 0, 75),
    new MobConfig("Hell Centipede", 25, 10, 22.5, 4)
        .setSystem(1)
        .setAggressive(1)
        .setSize(22.5, MobTier.SIZE_SCALE, .75, .25)
        .addDrop(petalIDOf("Powder"), .5, 0, 25)
        .addDrop(petalIDOf("Dust"), .5, 0, 75),
    new MobConfig("Wilt", 25, 10, 30, 0)
        .setPushability(0)
        .addDrop(petalIDOf("Branch"), 1, 0, 25)
        .addDrop(petalIDOf("Leaf"), .6, 0, 25),
    new MobConfig("Wilt", 25, 10, 15, 2.75)
        .setSystem(1)
        .setAggressive(1)
        .addDrop(petalIDOf("Branch"), 1, 0, 25)
        .addDrop(petalIDOf("Leaf"), .6, 0, 25),
    new MobConfig("Pumpkin", 40, 10, 20, 0)
        .setSize(20, MobTier.SIZE_SCALE, .75, .25)
        .addDrop(petalIDOf("Leaf"), .5, 0, 25)
        .addDrop(petalIDOf("Candy"), .6, 0, 25)
        .addDrop(petalIDOf("Lantern"), .1, 0, 25),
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
        .addDrop(petalIDOf("Rock"), .8, 0, 25)
        .addDrop(petalIDOf("Candy"), .6, 0, 25)
        .addDrop(petalIDOf("Lantern"), .1, 0, 25),
    new MobConfig("Crab", 75, 25, 30, 7)
        .setAggressive(1)
        .setStrafes(125, 25, .5)
        .addDrop(petalIDOf("Claw"), 1, 0, 25)
        .addDrop(petalIDOf("Sand"), 1, 0, 5),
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
        .addDrop(petalIDOf("Square Egg"), .1, 0, 25)
        .addDrop(petalIDOf("Triangle Egg"), .05, 0, 25)
        .addDrop(petalIDOf("Pentagon Egg"), .01, 0, 25)
];

// Flu: Wing, Faster, Third Eye

export const mobIDOf = name => mobConfigs.findIndex(m => m.name === name);

petalConfigs[petalIDOf("Beetle Egg")].setSpawnable(mobIDOf("Beetle"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.1);
petalConfigs[petalIDOf("Stick")].setSpawnable(mobIDOf("Sandstorm"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 4);
petalConfigs[petalIDOf("Ant Egg")].setSpawnable(mobIDOf("Soldier Ant"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.1);
petalConfigs[petalIDOf("Branch")].setSpawnable(mobIDOf("Wilt") + 1, [0, 0, 1, 2, 3, 4, 5, 6, 7], 5);
petalConfigs[petalIDOf("Leech Egg")].setSpawnable(mobIDOf("Leech"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 3);
petalConfigs[petalIDOf("Hornet Egg")].setSpawnable(mobIDOf("Hornet"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 5);
petalConfigs[petalIDOf("Square Egg")].setSpawnable(mobIDOf("Square"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 2);
petalConfigs[petalIDOf("Triangle Egg")].setSpawnable(mobIDOf("Triangle"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 2);
petalConfigs[petalIDOf("Pentagon Egg")].setSpawnable(mobIDOf("Pentagon"), [0, 1, 2, 3, 4, 5, 6, 7, 8], 2);
petalConfigs[petalIDOf("Stick")].tiers.forEach((tier, i) => { tier.summonHealth = 1000 * Math.pow(3, i); tier.summonDamage = 60 * Math.pow(3, i); });
petalConfigs[petalIDOf("Beetle Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 2700 * Math.pow(3, i); tier.summonDamage = 20 * Math.pow(3, i); });
petalConfigs[petalIDOf("Ant Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 750 * Math.pow(3, i); tier.summonDamage = 24 * Math.pow(3, i); });
petalConfigs[petalIDOf("Leech Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 900 * Math.pow(3, i); tier.summonDamage = 32 * Math.pow(3, i); });
petalConfigs[petalIDOf("Hornet Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 600 * Math.pow(3, i); tier.summonDamage = 40 * Math.pow(3, i); });
petalConfigs[petalIDOf("Square Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 1500 * Math.pow(3, i); tier.summonDamage = 20 * Math.pow(3, i); });
petalConfigs[petalIDOf("Triangle Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 3000 * Math.pow(3, i); tier.summonDamage = 40 * Math.pow(3, i); });
petalConfigs[petalIDOf("Pentagon Egg")].tiers.forEach((tier, i) => { tier.summonHealth = 7500 * Math.pow(3, i); tier.summonDamage = 80 * Math.pow(3, i); });

for (const mob of mobConfigs) {
    mob.tiers[6].health *= .66;
    mob.tiers[7].health *= .46;
    mob.tiers[8].health *= .46;
}

for (const petal of petalConfigs) {
    for (const tier of petal.tiers) {
        tier.constantHeal *= 3;
        tier.healing *= 3;
        tier.healBack *= 3;
    }
}

mobConfigs[mobIDOf("Angelic Ladybug")].setPoopable({
    index: mobIDOf("Evil Ladybug"),
    interval: 22.5 * 6
});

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

mobConfigs[mobIDOf("Queen Ant Egg")].setHatchables({
    index: mobIDOf("Soldier Ant"),
    time: 22.5 * 1.5
});

mobConfigs[mobIDOf("Queen Ant")].setPoopable({
    index: mobIDOf("Queen Ant Egg"),
    interval: 22.5 * 2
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
mobConfigs[mobIDOf("Hell Centipede")].segmentWith(queryMob(m => m.isSystem && m.name === "Hell Centipede"));
mobConfigs[mobIDOf("Wilt")].branchWith(queryMob(m => m.isSystem && m.name === "Wilt"), 5, 2);

export const DEFAULT_PETAL_COUNT = petalConfigs.length;
export const DEFAULT_MOB_COUNT = mobConfigs.length;

console.log("config.js loaded", petalConfigs.length, "petals", mobConfigs.length, "mobs.");

export const randomPossiblePetal = (rarity) => {
    const possible = [];

    mobConfigs.forEach(mob => {
        mob.drops.forEach(drop => {
            if (drop.index > -1 && rarity >= drop.minRarity) {
                possible.push(drop.index);
            }
        });
    });

    return possible[Math.random() * possible.length | 0];
}
