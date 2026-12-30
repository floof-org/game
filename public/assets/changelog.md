# Update (12/30/2026)
- Changed Yggdrasil's behavior: it no longer gives you immortality, but it can revive other players now.

# Update (12/22/2026)
- Added trading.

# Update (12/11/2026)
- Fixed the issue where the craft menu rendered every petal, causing lag when opening.
- The menus are now movable.

# Update (12/08/2026)
- Reworked the settings and crafting menus.
- Added icons for the menus.

# Update (12/02/2026)
- Added squads.
- Revamped the chat UI.

# Update (10/12/2026)
- Improved the inventory and added features to it.

# Update (8/23/2026)
- Fixed a bug in the spatial hash grid, making collision detection more efficient.
- Added lookup index for map cells, which can now be queried in O(1) time.
- Fixed the annoying `drawIconsToOffscreen` bug.
- Debug info has had de bug for a while. It is now far less likely to reduce frame rate or force synchronous layout.
- Petal tooltips are now stored in a persistent context where they are much more efficiently rendered.
- The inventory update tick is now 250 ms, providing roughly a 5× efficiency improvement.
- Improved the render loop through optimisations such as batching expensive functions earlier in the loop.

# Update (7/16/2026)
- Discord logins are now required to join lobbies.

# Update (7/13/2026)
- Show Damage Numbers now show real damage dealt and can render up to 1 quadrillion

# Update (7/12/2026)
- Fixed Queen Ant drawings
- Fixed player equipped Amulet and Armor visuals
- Fixed mob stat boxes having extra space at the bottom
- Updated multiple mob and petal drawings

# Update (7/10/2026)
- Fixed Show Damage Numbers only showing lost percentage and not the actual damage dealt
- Added animations for damage text and healing

# Update (7/2/2026)
- Added Show Damage Numbers

# Update (6/20/2026)
- Gradients are now disabled by default
- Fixed craft menu lag
- Optimized mob gradients
- Press J to view rarity zones!

# Update (6/7/2026)
- Added crafting menu to the three main trusted lobbies (Thanks to @itzshovel)
- Multiple bugfixes with the chat and the menu.

# Update (5/18/2026)
- Added gradients for both Petal icons and Mob icons
- Petals in the inventory can now show their stats
- You can now view everyone in the minimap in certain lobbies

# Update (5/9/2026)
- Updated Pumpkin and Jack O' Lantern Drawings (Thanks to @Fubuki and @Dwajl)

# Update (5/5/2026)
- Polished some petal renders and icons (With help from @Fubuki)

# Update (5/3/2026)
- Fixed some drawing bugs (Thanks to @Fubuki and @K3)
- Added 3 new drawing options: quadraticCurveTo, bezierCurveTo, rotate
- Updated Wing, Fang, and Jelly drawings (Thanks to @Fubuki)

# Update (11/29/2025)
- Hundreds of petal/mob rebalances
- Bone now has proper armor and can now be given to mobs as well
- Damage reduction cap buffed to 75%
- Damage reflection can now be given a cap based on the entity's health
- Mobs now give better and more consistent xp
- Centipedes and Bumblebee now have custom movements
- Centipede length is now much more random, and can now spawn with up to 30 segments
- Added 2 new options
- Added many new modding posibilities, especially for custom mobs
- Added custom petal icon support
- Added icons for mobs in the Waves mode
- Added leaderboards for every mode
- Added a crit system for petals, the faster the petal is, the higher the chance
- Huge ui updates
- A lot of petal and mob drawing changes
- Players and Bots now spawn with 60% less hp and body damage but it now scales faster
- Flowers now have better looking faces
- Changed some petal icon renders
- Changed mob tables for Garden and Desert
- Split petals now dont have divided damage, might be op
- Orange no longer spazes out
- Dandelion now prevents Starfish healing for a duration depending on its rarity
- Square, Triangle, and Pentagon now show their uis
- Fixed player wilts having glitched colors
- Fixed a bug where player spawned mobs wouldn't have an hp buff
- Fixed a bug where split Grapes wouldn't have poison
- Fixed a bug where wilt branches would be abnormally small
- Fixed a bug where Bots wouldn't spawn without petals
- Fixed every mob in the game having the incorrect color when spawned by a player
- Tiled background optimizations
- Inventories for lobbies
- Shield bar now show up in the level ui
- You now have to press r instead of x to switch loadouts
- You can now hold g to show the rarity of petals
- You can now have special characters in your username
- You can now press enter to chat instead of escape
- Yggdrasil immunity stats are now editable
- Wave progression has been significantly improved. Rarities now spawn much more randomly and unpredictably
- Healing/shield petals like Rose and Shell can now heal nearby teammates
- Special thanks to @Fubuki, @NekObbyist, @Cryptverse, and @Appl3Cubic for many suggestions. Special thanks to many others for being patient in this long awaited update
- Much more!

# Update (10/6/2025)
- 24 rarity limit increased to 30

# Update (06/3/2025)
- Nerfed tank projectile speed by 50%

# Update (03/4/2025):
- Updated map editor to fix a few bugs
- Updated terrain system to use map editor maps
- Special zones are now supported!
- Updated the checkpoints for a few maps because of new rarity distribution
- Sewers now has a few special zones, can you find them all?

# Update (02/23/2025):
- Imposed a router-side restriction on the number of rarities you can add (24)
- Fixed a bug where sometimes your name wouldn't save
- Improved the usability of the floof_dev API
- Nerfed Deity's extra vision since I don't like it
- Nerfed Dandelion Missile Speed
- Rebalanced Hornet, Wasp, Hell Yellowjacket
- Hell Yellowjacket and Tank now have aimbot

# Update (02/17/2025): 
- Added checkpoint support!
- All maps have been updated to support checkpoints
- Rarity distribution in maps has been changed
- Sewer and All Mob mazes have gotten new maps
- All Mob maze now has its own color and tile texture!

# Update (02/16/2025):
- Fixed a bug with first-time-visiting
- Hitboxes are disabled by default
- Added three new petals, and one new mob as an easter egg

# Update (12/8/2024):
- Added a new petal: Claw
- Added a new mob: Crab!
- Added support for biome-specific wall colors
- Added new strafing option for mob configs
- Scorpions now strafe around the player
- Changed random sizing to make more sense (minimum size, maximum extra size)
- Adjusted all random size values to account for the new system (Sandstorm, Hell Centipede, Wilt Branch, Pumpkin)
- Adjusted sizes of ants and removed their smaller scaling. If this causes them to be chaotic, the nerfed scaling will be added back
- Wilt summons ACTUALLY render playeryellow now
- Added a new parameter for petals: extraDamage(minHp, maxHp, multiplier)
- Extra radians now scale based off of rarity
- Buffed Stick and Leech Egg to have summons of rarity -1 (instead of -2)
- Petals such as Pollen now drop when defending
- Petals that require defending to heal will no longer work if the player is attacking at the same time
- Hitboxes show petal hitboxes now
- Hitboxes show player hitboxes now
- Drops now have a transparent outline
- Drops now take longer to despawn based on rarity (1.1^rarity)
- AI Flowers now properly display their highest rarity
- AI Flowers can no longer use petals that are not normally obtainable
- AI Flowers can only drop petals that are player's highest rarity + 1
- AI Flowers are now spawnable via moddingAPI
- Flowers in TDM games with 0 teams will no longer hurt eachother
- Flowers in Waves, Maze, and Line are now yellow
- Flowers now start with 5 common basics (instead of 5 rare basics)
- Hitboxes now render over everything
- Slightly raised the text in petal icons
- Petal icons now have a darker background when hp ratio is under 1
- Adjusted some petal icon renders
- Egg petals now display "Egg" / "Eggs" as their name
- Goo and Lantern now use static renders for petal icons
- You can now set waves via setRoomInfo

# Update (11/02/2024):
- More Halloween stuff, the event will go until November 7th
- The Halloween event will reoccur each year
- The maze option no longer shows up when you're not on a development client
- Made some mobs spawn
- Lightbulb now illuminates the darkness
- Fixed an angry flower bug
- Angry flowers can now spawn in other modes, rarely
- You can now create line map in your local lobbies, however I am not responsible for the performance of this mode, as it sometimes may require more resources than a browser is willing to give
- All maze modes now have a chance to have a randomly generated map, just like how the Halloween map works

# Update (10/31/2024):
- Halloween ig
- Sorry for delay i kinda decided i wanted to learn cloud computing lol

# Update (10/31/2024):
- Added 2 new petals: Leech Egg (dev-only) and Hornet Egg (dev-only)
- Added a new mob for Halloween: Pumpkin
- Added a new petal for Halloween: Candy
- Leeches will now give you loot if you attack the segments instead of the head
- Hornets now render playerYellow when they are a player summon
- Wilt summons now render playerYellow when they are a player summon
- Evil Centipedes now drop Grapes
- Spirits can now drop Candy
- Egg has been renamed to Beetle Egg
- Halloween Terrain is now purely dark gray instead of a mix of brown and gray
- Pumpkins and Spirits can now spawn in the Halloween biome

# Update (10/28/2024):
- Added a scary familiar biome: Dark Forest!
- Added some new mobs: Wasp, Shrub, Stickbug, and Hell Centipede!
- Added some new petals: Shrub, Branch, and Grapes
- Added two mobs for Halloween: Spirit and the Wilt!
- Added a new petal for Halloween: Lantern!
- Moths will now run away upon being aggrod
- Ant Hole, Fire Ant Hole, and Termite Mound now have pushabilities of 0
- Cactus, Dandelion, and Termite Overmind now have pushabilities of 0.5
- Hell Yellowjacket, Hell Spider, Hell Beetle, Demon, Queen Ant, and Queen Fire Ant, now have pushabilities of 0.8
- Sandstorms now have random sizes
- Spiders and Hell Spiders can now lay webs
- Shiny Ladybug now has neutral AI instead of aggressive
- Despawned mobs will no longer drop xp and loot
- Ancient+ mobs now have kill messages
- Splits Petals are now 1.5x larger
- Peas are now 1x as big instead of 1.3x
- web.mob.launched (Web Projectile) now ignores walls
- Nerfed third eye range significantly to make it more useable
- Nerfed the size of web.mob.launched (Web Projectile) by around 50%
- Players no longer collide with other summons
- Summons have a 3x health buff
- Player webs (changed to web.player.launched from web.mob.launched) are now yellow
- Fixed a bug that caused Yggdrasil to not trigger upon dying to anything other than normal damage
- Pre-Game Menu Buttons are now a transparent black
- The menu background will now reflect the biome that the user previously used for a lobby

# Update (10/20/2024):
- Queen Ant now has aggressive AI instead of neutral
- Worker Fire Ant now has neutral AI instead of aggressive
- Worker Termite now has neutral AI instead of aggressive
- Petals that use "shootsOut" now shoot upon defending
- Petals that use "shootsOut" don't go as far when shot while defending 
- Petals that use "shootsOut" no longer scale with player size
- Petals now render under entities and petal drops
- Added a new petal: Armor! It makes you take a lot less damage, but make you lose max hp
- Extra Health can now show negative stat values

# Update (10/16/2024):
- Did a thing
- Did another thing
- Slightly nerfed progression

# Update (08/25/2024):
- Fixed a few bugs with analytics
- Because people can't let a nice thing be, I had to add the slur filter to the lobby creation...
- Size increase no longer makes your petal orbit increase
- Fixed Starfish not having a description
- Buffed Starfish heal slightly
- Buffed Yucca and Leaf
- Removed pentagram spell from Deity petal
- Nerfed Yggdrasil's reload to 45 seconds
- Yggdrasil can no longer be destroyed when active
- Cactus, Dirt, Rose, Egg, Stick, Dahlia, Primrose, Fire Spellbook, Powder, Ant Egg, Magnet, Yggdrasil, Sponge, Shell, and Lightbulb now huddle close to the player and are not affected by attacking
- Nerfed Dust
- Fixed an issue with private lobbies

# Update (08/22/2024):
- Expect progress on game to slow, I am going to college
- Nerfed Soldier & Queen Fire ant speed slightly
- Queen/Overmind spawned eggs now take longer to hatch, and spawn less often
- Buffed all of Primrose's healing parameters
- Testing enabling perMessageDeflate on websocket connections for both the router and bun server
- Added another metric to the client debug data for bandwidth per second (measured in KB)

# Update (08/20/2024):
- Added chat, use it wisely...
- Small balance changes
- Redid the Level GUI to make it more familiar to florr players, will change soon
- Changed the facial expression slightly
- Fixed a bug where mobs spawned from Queen Ants would mess up some stuff
- Termite Overmind now spawns Soldier Termites when attacking
- Added a better major slur filter. But please, just be civil.

# Update (08/18/2024):
- Fixed a bug with Rice and 0 reload petals
- Added an option to enable/disable hitboxes
- Rewrote the routing server using Bun's APIs and runtimes
- Segmented mobs can now coil upon themselves
- Started experimenting with running the Bun router on an ExtraVM server (WARNING: This will invalidate any node/bun game instance)
- Fixed some small issues with health of certain petals
- Doubled Rice's damage output while removing its health component, making it a one-hit stooge

# Update (08/09/2024):
- Added a HIGHLY experimental new gamemode with terrain rather than just a plain map
- Nerfed Evil Players and changed their colors
- You lose less XP when you die
- Buffed Iris
- Added Jelly
- Nerfed Ant Eggs
- Added naturally spawning ant eggs that hatch into ants or termites
- Queen Ant and Queen Fire Ant now lay eggs while attacking
- Added Evil Ladybug
- Added Shiny Ladybug
- Changed up Corn's stats
- Added Angelic Ladybug
- Added a slight display for petal health and recharging
- Added Yggdrasil, thank you to @flarm for the rendering code for it
- Added Glass
- Normalized some rendering conventions for petals and mobs
- Kinda added Dandelion, still needs some tweaks
- Added Sponge the mob and Sponge the petal
- Added Bubble mob and petal
- Added Air petal
- Added Starfish mob and petal
- Added Shell mob and petal
- Added Pearl petal
- Added Leech mob and Fang petal
- Added Maggot and its drops
- Added Firefly and its drops
- Special thanks for @flarm for the render code for Lightbulb
- Added Fly
- Added Moth
- Added Bumblebee
- Changed how petal motion works
- Added biome selection
- Added a placeholder hell biome

# Update (08/04/2024):
- Changed dirt from multiplication% to addition size
- Reworked termite stats and sizes of ants
- Buffed Demon
- Ant holes are now more rare and ants can no longer spawn without a hole to acompany them
- Fixed invulnerability screwing with damage reflection
- Magnet now grounds Lightning
- Lightning is now more accurage against players
- Added angry flowers
- Added some more support for the modding API, see info at https://floof.supercord.lol/moddingAPI/
- Added ECONNRESET error handling
- You now lose some XP when you die
- Damage Reflection now only reflects the real damage done. For example, if a mob has 8 health remaining and your petal does 25 damage, only 8 damage will be reflected back upon you.
- Added some menus, as well as an options menu. These options include Mouse Movement, as many people have requested.
- Redid how player names and info is displayed
- Fixed Yucca not healing on defense

# Update (08/01/2024):
- Fixed a crash bug for node instances and a source of rare errors on the builds for workers
- The level bar and the minimap no longer display when not connected to the server
- Fixed menus being shown in game by pressing TAB
- Buffed chances of getting higher loot from mobs
- Added keybinds to change and destroy petals
- Changed how rarities progress in waves
- Fixed Unique Cactus mob not rendering in
- Nerfed Lightning
- Fixed a very annoying host crash, thank you to @Xilith for helping with this process
- Implemented a basic recovery system using rolling UUIDs to avoid collisions and keep things fresh. You can reserve a UUID for up to 24 hours before it goes away. If you rejoin with the same UUID before the 24 hour reservation is up, it will be extended for another 24 hours. This is all handled automatically, however there is a rate limit per IP for creating new UUIDs. If you leave a lobby accidentally or lose connection, provided the lobby still exists, you can rejoin and keep your player (if it is still alive), your slots, secondary slots, and level data.
- All mob projectiles have been nerfed slightly, while making their range extend with tier
- Nerfed Demon's parameters
- Sandstorm now drops Powder
- Added Baby Ant, Worker Ant, Soldier Ant, Queen Ant and Ant Hole
- Added the corresponding Fire Ants and Termites to the standard ants
- Buffed Egg droprate from Beetle 15% -> 22.5%
- Your friendly mobs no longer push you around
- Mob names now render above the health bar to make the text have space to be 
- Added Magnet
- Added Primrose's ability to the petal info card
- Buffed Third Eye drop chance (Mythic+) 1% -> 2.5%
- Buffed Fire Spellbook drop chance 1.5% -> 3%

# Patch (07/29/2024):
- In FFA and Teams, up to leg mobs can spawn maybe a rare mythic idk
- Bug fixes
- More dev hax

# Update (07/29/2024):
- Bone can only stack up to 60% damage reduction in total
- Fixed wearables bug, thank you to @phantomfr for finding and reporting it to me
- Added Dahlia
- Added Primrose
- Added Spellbook
- Faster now drops from Spider
- Added proper error handling to the routing server
