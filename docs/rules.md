# Skirmish rules

Choose **Skirmish → Rules & mods** to edit the next match. Start from any of the three examples or enter your own values. Press **Apply to skirmish** to return to the setup screen. The new rules appear on the next battle and in its saves and recordings. **Use standard rules** clears the changes.

**Import** and **Export JSON** exchange small, versioned data files. No scripts run. Maps are independent, so the same rules work on a handcrafted map, a seeded frontier or a map you made in the workshop. Campaigns and network rooms keep their own rules.

## Examples

- [The Silk Road](../examples/silk-road.rules.json) gives every lord extra goods, faster research and two early rains.
- [Winter siege](../examples/winter-siege.rules.json) begins in winter with snow, stone, provisions and eighteen soldiers per lord.
- [Riders at dawn](../examples/riders.rules.json) starts with cavalry and a healer on each side.

## Format

Use a JSON object of up to 32 KiB. Only the first three fields are required. The in-game editor checks names, ranges and event order. Unknown fields are rejected.

| Field | Accepted value |
| --- | --- |
| format | `oasis-keep-rules` |
| version | `1` |
| name | Up to 48 characters of plain text |
| description | Up to 240 characters of plain text |
| season | `spring`, `summer`, `autumn` or `winter`. Seasons last three game months. |
| supplies | Extra goods per lord, from 0 to 5000 whole units per resource. Computer opponents pool food. |
| army | Extra non-siege soldiers per lord. Up to 32 per kind and 48 total. |
| health | Unit health multipliers from 0.25 to 3, including future recruits. |
| production | Multipliers for individual workplaces, 0.25 to 4. |
| research | Research speed multiplier from 0.25 to 4. |
| damage | Damage to buildings multiplier from 0.25 to 3. |
| spoilage | Food spoilage multiplier from 0 to 3. |
| weather | Up to 32 events in chronological order. Each has an integer `at` in seconds from 0 to 43200 and a `type` of `rain`, `storm`, `snow` or `locusts`. |

Omitting `weather` leaves random events enabled. An empty array keeps the weather clear. Turning off weather on the setup screen disables the schedule. The graphics preference only affects presentation.

`army` and `health` accept `immortal`, the royal guard. In a normal battle he is trained at the barracks of an Ark Citadel for 60 gold, a spear and 2 iron. "The ten thousand": 40 seconds after an Immortal falls, a recruit takes his place at his lord's barracks for 30 gold and an idle peasant. If the lord lacks one of these the place stays open for up to two minutes more, then lapses. Immortals granted by a rules file are replaced in the same way, even without an Ark Citadel. Disbanded ones are not.

`drummer` is the war drummer, trained at any barracks for 45 gold. He is unarmed. While he stands and drums, friendly soldiers within 6 tiles deal 20% more damage and recover their courage as they do beside a healer. This covers foot soldiers, riders, and men on walls and towers, and the soldiers of allied lords. Siege engines, archers in a howdah and the keep's own bowmen gain nothing. Several drummers do not add up. He starts by himself when a comrade in earshot fights or at least three march past, and stops when he walks, routs or dies. Told to attack, he follows the nearest comrade a few paces behind.

`crossbowman` is trained at any barracks for 10 gold, a crossbow and a leather armour. His bolt does 46 to 57 damage, three times as much to the plate of swordsmen, halberdiers, Immortals and camel knights, less to archers, spearmen and war elephants, and he shoots every 2.6 seconds. Crossbows (`crossbows`) come from the fletcher, whose panel chooses between bows and crossbows. A new order takes effect after the batch on the bench. Leather armour (`armour`) comes from the tannery, two hides (`leather`) each. While a lord has a tannery, every third load his goatherds bring is hides for the stockpile instead of cheese. If the stockpile has no room it stays cheese. Computer lords field crossbowmen in battles begun since he was added, not in campaign missions or older saves and recordings.

`camelyard` is the Animal Trainer. He raises up to three pack camels, 30 seconds each. A workplace within 48 tiles that no road joins to its store heaps its goods beside the wall and goes on working; the camels fetch them, up to three loads at a time. Where a road leads to the store there is no heap: its own worker carries the goods, or a goods wagon does.

The Ramlak, its tunnels and spice are switched off for now: `src/config.js` lists `sandworm` under `units` and `spice` under `goods`. Homes of the third level then ask for no spice, the market sells none, and a save that has Ramlaks or spice gets their worth in gold. The next two paragraphs say how they work when they are on.

The Animal Trainer also trains war elephants, which still need the Ark Citadel, and the Ramlak (`sandworm`), an unarmed burrower of the deep sand, for 90 gold and one idle peasant, two for each Animal Trainer. A Ramlak works the ground within 30 tiles of its post by itself, 13 seconds for each patch of 4 by 4 tiles, and carries the spice (`spice`) it finds to the granary: 5 from a dune, 3 from plain sand. A patch gives again after 200 seconds. The market sells spice too. A merchant's house, the third level of a home, asks for spice and uses a quarter of a load a month. Homes of missions without an Animal Trainer don't ask for it.

A Ramlak bores tunnels up to 40 tiles long, at 0.75 tiles a second, under walls and houses. Rock, water and the footings of enemy towers, gates and keeps stop it, and it can't come up within 7 tiles of an enemy keep. Both mouths then stay open for 90 seconds, and men on foot can go through either way. The defender's watch hears it within 9 tiles of his buildings. Soldiers over the heaving sand wound it, and at a third of its health it turns back. Enemy soldiers who hold a mouth for 6 seconds bring the tunnel down; whoever is inside climbs out hurt where he went in. Computer lords send guards against tunnels but dig none. Older recordings play as they did; older saves get the Ramlak, and some spice if they already have merchants' houses.

`excavator` is the Dune Excavator, 3 by 3 tiles, for 30 wood, 10 stone and 40 gold. It recruits up to three Dune Prospectors (`prospector`) for 25 gold each. A prospector searches the dunes within 40 tiles of his post by himself, 9 seconds for each patch of 4 by 4 tiles; sent elsewhere, he searches there, and on Stand Ground he waits. With the order Dig the player picks the very patch (`orderDig`): the nearest of the chosen men searches it, the others the nearest new sand beside it, and each goes on from there by himself. On marble that is known already up to three dig together. When he comes upon marble he digs, 60 seconds for one man and less for up to three. Then the rock lies bare, 3 by 3 tiles, for every lord to see and build on. Two deposits lie near each lord and two more anywhere; no deposit runs dry. Select a man who digs, a prospector or a slave in a canal, and a sign with a spade stands over him; its ring and the line under his portrait show how far the work has come.

`marblequarry` is the Marble Quarry, 2 by 2 tiles, for 25 wood and 20 gold. It stands only on bare marble and brings 4 marble (`marble`) every 12 seconds of work to the stockpile. The market sells five for 80 gold and buys five for 32.

Marble is what the third level is made of. A building asks for it when it rises from level 2 to level 3: as many as its width and height in tiles together, so 4 for a market, 6 for a barracks and 8 for a university, on top of the wood, stone and gold. A storage yard pays for each of its stockpiles. The Ark Citadel, the third level of the keep, takes 40. Level 2 needs none, and homes still rise by themselves, without marble. Computer lords don't prospect: they buy their marble at their own market for the same gold. Missions without a Dune Excavator don't ask for marble, nor do the computer lords of a campaign. Older recordings play as they did; an older save asks for marble once it is opened, and what is already built stays (`asksMarble` in `src/marble.js`).

**Artifacts** (`src/relics.js`, from `state.roster` 20 on). One artifact lies under the dunes near every lord, at least 12 tiles from any keep, and two more anywhere: 4 in a battle of two, 6 in a battle of four, each of a different kind out of eight. The Dune Excavator teaches Artifact Lore (150 gold, 45 seconds). From then on a lord's prospectors look for artifacts as well when they survey the sand, and sand they had searched before is searched again. Whoever comes upon one digs it out, 40 seconds for one man and less for up to three, before any marble. Its lord holds it at once, and it helps his whole realm:

| Artifact | Effect |
| --- | --- |
| Sword of Rostam | soldiers deal 20% more damage |
| Shield of Khwarezm | soldiers have 4 more armour |
| Horn of the Steppe | troops march 15% faster |
| Cup of Jamshid | soldiers not hit for 8 seconds win back 1% of their health a second |
| Sickle of Anahita | farms, fishing huts, mills and bakeries work 30% faster |
| Hammer of Kaveh | woodcutters, quarries, mines and weapon makers work 25% faster |
| Golden Camel of Merv | the market buys 10% cheaper and sells for 10% more |
| Astrolabe of Samarkand | studies and upgrades are finished 35% faster |

Nobody holds more than one. A card shows each find for about 3 seconds. What a lord's men dig out beyond the first lies where it was found; the panel of the Dune Excavator lists all of them, and he may choose another one there once every 4 minutes. The one he gives up then lies in its place. Another lord whose men know the lore and come by takes a bare one along if he holds none. Computer lords send out no prospectors and hold no artifacts. Older recordings play as they did; an older save and every mission get their artifacts when they are opened, but a mission without a Dune Excavator has nobody to find them.

A meeting point can lie on a building. Set on the keep, the Ark Citadel, a tower or a wall, it sends new foot soldiers inside or up as long as there is a free place and a way in. Riders, engines and those who find it full gather at its foot.

The stockpile and the granary show what is really in store. One pile stands for 10 units of a kind. Every store holds what was brought to that very one: workers deliver to the nearest store with room and fetch from the nearest that has the good. Building costs, trade and meals come out of the fullest store, and bought goods go where their like lies. Point at a store to read what is in it and in all of its kind.

Stockpiles that stand side by side and fill a rectangle can be joined into one storage yard of up to 16 stockpiles: one wall round them all, one store, one building to repair, develop or defend. Drag a box over them (without soldiers in it), or Shift+click one after the other, or double-click one to take all its neighbours; then choose Unify. The yard holds, costs to develop and withstands what its stockpiles did together, and counts as that many in missions. Split up again turns it back into single stockpiles and shares out the goods. They must be equally developed, and none may be burning or under construction.

# Upgrades

Each upgrade is made in the house whose craft it is. The third level needs the Ark Citadel or the Great Madrasa. Every house works on one at a time; a second house of the same kind can take on another.

| House | Upgrades (levels) |
| --- | --- |
| Fletcher | Everything for bowmen: Steel Arrowheads (3), Composite Bows (2), Fire Arrows (1) |
| Spearmaker | Everything for spearmen, halberdiers and Immortals: Winged Spearheads (3), Cornel Shafts (2), Butt Spikes (1) |
| Blacksmith | Arms and armour for soldiers: Damascus Steel (3), Lamellar Armour (3), Royal Drill (2) |
| Siege Workshop | Everything for engines: Naphtha Pots (1), Hewn Boulders (2), Geared Winches (2), Ironbound Frames (2), Greased Axles (1) |
| Observatory, Ulugh Beg's Observatory | What the sky and the land teach: Agronomy (3), Crop Rotation (2), Grain Vaults (2), Hydraulic Engineering (2), Goods Wagons (1), Star Charts (2) |
| University | What is written in books: Fortification (2), Warehousing (2), Weapon Racks (2), Iron Tools (2), Bookkeeping (2), Canon of Medicine (2), Masonry (2) |

The two observatories share one list. With both, a lord studies two of its subjects at once. Ulugh Beg's also makes every study in the realm 25% faster.

**Fire Arrows** need Steel Arrowheads I. They set whoever they hit alight for three seconds. Engines take 60% more damage from them, wooden buildings and palisades catch fire, and so does pitch in a trench. Ironbound Frames protect an engine from the extra harm.

**Pitch trenches** that touch are one ditch (`src/trenches.js`): side by side, round corners, in broad fields and in slanting lines, where the ditch cuts the corners of the two tiles beside it. A house, a road, water or rock on one of those tiles keeps the two apart; a town wall or palisade does not. Fire runs through all of a lord's trenches that touch. From `state.roster` 22 on an enemy who wades across a slanting trench between two of its tiles sets it off like any other; before, he could slip through unlit.

**Winged Spearheads** add 15% per level to the damage against riders and war elephants, on top of Damascus Steel. **Cornel Shafts** add 0.2 tiles of reach per level. **Butt Spikes** need Winged Spearheads I. Soldiers with spears who hold their ground then stop a charge from the side as well as from the front, and the rider who runs into them is hurt 50% more. Only a charge from behind still gets through. Rival lords study all three once they have a blacksmith and a spearmaker, but not in campaigns.

**Masonry** (called Royal Roads before; what was called Masonry is now Fortification: buildings take 15% less damage per level) lays all roads of a lord anew at once, first in fine pale brick, then in polished marble. Per level, people and hand wagons go 10% faster on their lord's linked paving (1.35 times the pace on sand becomes 1.485, then 1.62), and their routes count the road as that much shorter. Soldiers march 5% faster per level on their own lord's roads; plain paving gives them nothing. Homes on a road gain 5 wealth per level. The low walls on both sides are for looks only and block nobody. The lord's bridges, his aqueducts, his town walls with their gates and the stairs onto them are rebuilt with his roads, without cost or pause: in travertine at the first level, in marble at the second. People cross and man them as before, and the walls hold as much as they did: that is what Fortification is for. Towers have their own levels. So has the great gatehouse: until it is developed it changes with the walls, after that it shows the level it has reached. Rival lords may study it once they have paved more than two tiles.

Battles saved or recorded before this change keep the old houses and rules. When such a save is opened again, the upgrades for bowmen, which the blacksmith used to make, move to the fletcher, and the spearmaker offers its own. Saves from before the blacksmith made upgrades at all keep their old houses.

The editor names each resource, unit and workplace. Export a file after changing a value to see its key. See [the full list](../src/mods.js) for spelling. Unspecified multipliers default to one.

# Aqueducts over streets

An aqueduct can be drawn across a paved road, and a road can be laid beneath an aqueduct, for the usual price of each (`src/paving.js`). The street stays linked, people and wagons walk through, and the water runs on above them. Both must belong to the same lord.

- **One or two lanes** are crossed on wide arches. A pier stands between the two lanes, none in a lane.
- **Along a street, at bends and over wider ones** four legs at the corners of each tile carry the channel.
- **Room beneath**: every arch clears a man with his spear upright. Riders and war elephants are taller.
- **Demolishing** takes the aqueduct first and leaves the street. The same happens when an enemy breaks it down.

# Canals nobody crosses

Slaves dig a canal out tile by tile. Until a tile is dug out everybody walks over it. From then on nobody does: not your people, not your soldiers, not an ally, not an enemy (`src/moats.js`). They go round it or over a bridge.

- **Only slaves close a canal.** Swords, rams and stones do nothing to it. Select slaves and right-click a rival's canal: they throw earth in from the bank and go on straight across until they are over it. One slave takes 15 seconds for a tile, three together 5 (more than three do not help on one tile, they start on the next). What is thrown in stays in when they fall. A slave at this work takes half damage, like one with a torch.
- **Your own canal** does not vanish when you demolish it. It is marked with stakes, and slaves posted within 22 tiles fill it in. Demolish it again to leave it open.
- **Bridges** serve everybody, the enemy too. He can break one down (300 hit points); the water stays.
- **Arrows and stones** fly across. Archers behind the water are what makes it strong.
- **Rival lords** bring four to seven slaves when a canal lies between them and the keep they march on, and send for more while the army waits, up to five times. They pay 6 gold for each, as you do. Without a mercenary post they send peasants.

What a canal all round a keep did in test battles, from the moment the army stood before it:

| Canal | Archers behind it | Result |
| --- | ---: | --- |
| 1 wide | 0 | crossed after 8 seconds |
| 1 wide | 10 to 30 | crossed after 10 to 17 seconds, by one narrow gap |
| 2 wide | 10 to 20 | the first attack failed, a later one crossed |
| 3 wide | 20 | the first attack failed, the second crossed |
| 3 wide | 40 | three attacks failed, the fourth crossed after thirteen minutes |

Older recordings keep the old rule, where any soldier could hack a canal shut. Older saves learn the new one when they are opened.

# Dunes

Every battlefield has one prevailing wind and dunes laid across it: crescents on the open flats, and winding ridges where more sand has gathered. Their gentle side faces the wind, their steep slip face looks away from it. The layout follows from the map and the seed, so every player in a battle has the same dunes.

- **No building.** Wherever the sand lies deeper than 0.22 tiles, nothing can be built: no houses, roads, walls or canals ("Cannot build on a dune"). The thin sand at a dune's foot is ordinary ground. Rival lords obey the same rule, and irrigation does not turn a dune green.
- **Slow to climb.** The pace drops with the slope in the direction of travel. Walking along a crest or coming down costs little or nothing.
- **Routes know it.** Soldiers, engines, workers and carriers weigh the climb and go round when that is quicker.
- **High ground.** A bowman standing on sand 0.8 tiles high or more shoots 1 tile further. An own wall gives 2, towers more (see the three towers below). He gets no cover.

| | Speed lost per 10% of slope | Never slower than | On loose level sand | Downhill |
| --- | ---: | ---: | ---: | --- |
| On foot, elephants | 9.5% | 55% | 94% | up to 8% faster |
| Horses | 7% | 66% | 96% | up to 8% faster |
| Camels | 3.5% | 82% | 100% | up to 8% faster |
| Siege engines | 15% | 33% | 80% | no gain |

The windward side of a tall dune slopes by 20 to 35%, a slip face by up to 64% (33 degrees). A spearman needs about 1.4 times as long up the windward side as on the flat and 1.6 times up the slip face, a camel 1.1 and 1.2 times, a ram 2.1 and 2.6 times.

Dunes keep away from what matters. None lies within 17 tiles of a keep, or on water, rock, ore, palms, fertile soil, roads, or the shortest way between two lords, which engines can always take. At most 2.5% of the ground within 18 tiles of a keep and 4.5% within 24 is under a dune, and a strip along the edge of the world stays open. `node tools/check-dunes.mjs` checks this for every map, campaign battle and many seeds.

In the map workshop **Raise** makes a dune, which the wind shapes, and **Lower** and **Level** take it away. A map you paint may put dunes anywhere outside the castle plots.

A game saved before dunes had rules gets them when it is opened, laid round every building that stands. Older recordings still play on bare sand, as they were fought.

## Homes that grow

A Hovel grows into a House and then a Merchant's House by itself. Nobody pays for the work and there is no button for it.

| Level | Needs, on top of the level before | Beds | Extra tax a month at the average rate |
| --- | --- | --- | --- |
| Hovel | nothing | 8 | none |
| House | full rations, two kinds of food, fresh water (25% pressure), a Market within 12 tiles | 10 | 1.2 gold |
| Merchant's House | bread, tea, faith, a green Garden or open Bathhouse within 10 tiles, a paved road, running water | 12 | 3 gold |

- Needs are counted at the end of each month. After two good months in a row the building work starts.
- After three months in a row without what its present level needs, a home falls one level. The advisor warns first.
- Bread, tea and faith reach only as many homes as the town can serve. Homes where all else is in order come first, then the finer ones, then the older ones.
- Select a home to see what it has and what is missing. The Town ledger counts the homes of each level.
- Rival lords follow the same rules. They build no chapels or tea houses, so their homes stop at the House.

## Running water

Wells give enough to drink and enough for a House. Finer things want water that runs (`src/running-water.js`, `state.roster` 23): from an oasis, a river or an own canal, through an aqueduct or a cistern.

| Building | What it needs | Without it |
| --- | --- | --- |
| Merchant's House | within 4 tiles of such an aqueduct or 9 of such a cistern, at 25% or more | a House does not grow, a Merchant's House falls after three months |
| Garden | the same | it is dry and pleases nobody |
| Bathhouse | an aqueduct or a cistern standing against it on any side, at 15% or more | it stays shut: no steam, no benefit |

- A line that only wells feed does not count. A cistern that was filled from an oasis goes on feeding after the line is cut, until it is empty.
- While a building is placed the hint says whether water runs there. Select a building to see whether it has it.
- Battles recorded before this rule replay without it. A save from then learns it when it is opened, and the advisor says so; the months of grace give time to build a line. Missions keep the older rule.

## Fire and the bucket chain

A burning building loses its health within about 37 seconds unless somebody puts the fire out. A well does not do that by itself. The people do (`src/bucket-chain.js`):

- Up to five people go to each fire: the idle from the campfire, and workers within 18 tiles, the one whose own workplace burns first.
- Each runs to the well with the shortest way to the fire (at most 24 tiles from it), fills a bucket, runs on, throws it and goes back for more. A bucket takes four seconds off a fire that would last 40.
- A worker then goes back to his work with the load he had. People from the campfire walk home.
- Nobody goes where enemy soldiers stand, and whoever meets them turns back. Drive raiders off to save the building.
- Rival lords' people do the same, so breaking their wells still helps a fire along.

With a well four tiles away and people at hand a fire is out in about ten seconds and costs a quarter of the building's health. With a well 22 tiles away it takes twice as long and costs half. The numbers are in `FIRE` in `src/realm.js`.

Battles recorded before this rule (`state.roster` below 12) replay with wells that put out fires within ten tiles by themselves. A save from then follows the new rule once it is opened.

## How computer lords make war

In a skirmish the first months are the same as ever: after his first quiet time (nine minutes on easy, seven on normal and hard, give or take his character) a lord sends small bands. Five minutes later the open war begins (`openWar` and `WAR` in `src/enemy-ai.js`), and he fights to win:

- Armies grow every three minutes, not only with every attack, so a lord who waits does not fall behind.
- He compares his army with the other lord's and marches when the odds are good. The longer he has waited, the less he asks for. He prefers a lord who is weak, whose army is away, or whom somebody else already marches on.
- Against another lord he leads almost everyone, and more men follow while he is winning. When the keep falls the army goes home.
- If the other lord's army is already on its way to him, he stays, fights it before his own walls and then strikes back at once.
- From minute 35 on recruits come more and more slowly in a war between computer lords, so that a won battle counts.

Against a player much stays as it was: the size of an army, the warning before it marches and the pause between attacks. Nobody strikes back at a player without that pause, nobody waits for better odds, and two lords do not march on one player at the same time while they have other enemies.

Campaign missions, older saves and older recordings play as they did. `node tools/balance/war.mjs` plays such a war, `tools/balance/town.mjs` plays an average player against one or more lords, and `tools/balance/duel.mjs` lets two groups of soldiers fight.

## Scarcity

In a skirmish a town lives from hand to mouth at first (`BEFORE[18]` in `src/balance.js` lists what the numbers were). A lord begins with 75 wood, 35 stone, 120 gold and 40 food; on easy he gets 35 wood, 15 stone, 50 gold and 10 bread more. What one workplace makes in a minute, walking included:

| Workplace | Before | Now |
| --- | --- | --- |
| Woodcutter | 34 wood | 25 |
| Quarry | 21 stone | 14 |
| Iron Mine | 11 iron | 8 |
| Date Grove | 47 dates | 37 |
| Goat Farm | 45 cheese | 36 |
| Fishing Hut | 33 fish | 25 |
| Wheat Farm | 37 wheat | 28 |
| Spearmaker | 4.1 spears | 3.1 |
| Fletcher | 2.9 bows | 2.1 |
| Blacksmith | 2.2 swords | 1.7 |

The computer lords work at the same rates, times their difficulty, and begin with a third less. On hard they also come two minutes later and work at 1.2 times the usual pace instead of 1.5, since a player can no longer arm as fast. Low taxes bring 1.8 gold per working person a month instead of 1.5 and very high ones 3.2 instead of 3.5, so that a poor town is not stuck without gold. Campaign missions, older saves and older recordings keep the richer numbers. `node tools/balance/worth.mjs` measures the table, with `--old` for the earlier one.

## The three towers

Each tower has a use of its own (`src/towers.js`):

| | Soldiers on top | Range of bowmen | Health | Special |
|---|---|---|---|---|
| Watchtower | 2 | +5 | 800 | the longest reach |
| Tower | 4 | +3 | 1200 | arrow store: bowmen shoot 25% faster |
| Round Bastion | 9 | +2 | 2400 | the only one a player can mount a trebuchet on |

Bowmen are archers and crossbowmen. A keep's terrace still gives 3. When an order sends up more soldiers than there are free places, the rest wait at the foot. Soldiers sent along a wall fill its towers up to the same number. The towers of rival castles follow the same rules, but the strongest rivals still have trebuchets on two of their normal towers. This holds since `state.roster` 21: older recordings play on with 3 tiles (4 on the watchtower) and one soldier per tile, and an older save learns the new rules when it is opened.
