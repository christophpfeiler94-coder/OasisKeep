import { LANDMARKS } from './civilizations.js';
import { DECLINED, declined } from './config.js';
// Shared data definitions.
// The maps are drawn on a 64 x 64 core (maps.js); MAP_MARGIN tiles of open desert with groves, oases, scrub and
// outcrops ring it on every side, so the land you can see at the edge of the core is land you can use and expand into.
// (The ring was 8 tiles; players ran into the edge when they expanded, so it is 32 now: a 128 x 128 world.)
// World-edge rule (every map): the whole MAP_W x MAP_H world is usable land, right up to the border; past it there is
// nothing, a black void (render-terrain.js), no scenery, the camera stops at the border and orders snap back onto the map.
export const MAP_MARGIN = 32, MAP_W = 64 + 2 * MAP_MARGIN, MAP_H = 64 + 2 * MAP_MARGIN;
export const TERRAIN = { SAND: 0, FERTILE: 1, WATER: 2, ROCK: 3, PALM: 4 };
// PLAYER: the lord this screen plays. 0 in every battle against the computer; in an online battle each player has a seat of
// his own, and core.js asHuman() switches PLAYER for the moment it works on another player's town.
export let PLAYER = 0;
export const setPlayer = (o) => { PLAYER = o; };
export const ENEMY = 1;
// banner colour of each lord (player, then rivals in slot order); allies of the player keep their own colour too
export const LORD_COLORS = ['#2f6fd0', '#c23a2e', '#d6962a', '#8a4fc4'];
export const MONTH_SECONDS = 20; // one game month at 1x speed

export const RESOURCES = ['wood', 'stone', 'iron', 'wheat', 'flour', 'tea', 'bread', 'dates', 'cheese', 'fish', 'gold', 'leather', 'marble', 'spice', 'bows', 'crossbows', 'spears', 'swords', 'armour'];
// shown in the top bar only once the player has some (keeps the bar short early on)
export const LATE_RESOURCES = ['iron', 'tea', 'cheese', 'fish', 'swords', 'leather', 'marble', 'spice', 'crossbows', 'armour'];
export const FOODS = ['bread', 'dates', 'cheese', 'fish'];
// what each store holds and how much one building of it takes (Stronghold: build more to store more)
export const STORES = { stockpile: { cap: 400, goods: ['wood', 'stone', 'iron', 'wheat', 'flour', 'tea', 'leather', 'marble'] }, granary: { cap: 400, goods: [...FOODS, 'spice'] },
  armoury: { cap: 200, goods: ['bows', 'crossbows', 'spears', 'swords', 'armour'] } }; // weapons and armour are kept in armouries only (Stronghold): no armoury, nowhere to put them
export const WEAPONS = ['bows', 'crossbows', 'spears', 'swords', 'armour']; // what the armoury keeps; armour = the tanner's leather coats
export const START_RES = { wood: 75, stone: 35, iron: 0, wheat: 0, flour: 0, tea: 0, bread: 20, dates: 20, cheese: 0, fish: 0, gold: 120, bows: 0, spears: 0, swords: 0, leather: 0, crossbows: 0, armour: 0 }; // marble and spice are not counted until the first load comes in: their absence keeps older recordings true
// market prices per 5 units: [buy, sell]
export const BAZAAR_TRADE = { buy: 0.8, sell: 1.25, caravan: 0.35, caravanEvery: 3 }; // price factors while you own the Trading Domes; caravan: share of your surplus (beyond 60 of each good) a caravan buys, one every caravanEvery months
// the four monuments (one per lord), each its own road to victory:
// Shah-i-Zinda = faith (pilgrims settle, wounded soldiers recover), Trading Domes = trade, Kalyan Minaret = the watch
// (its bowmen shoot from the top, archers on towers and walls see further), Great Madrasa = learning (research)
export const MONUMENTS = {
  shahizinda: { immigrate: 2, regen: 0.02, calm: 6 },  // newcomers twice as fast; soldiers out of the fight for `calm` s heal regen*maxHp per s
  kalyan: { range: 11, dmg: 9, cd: 0.8, highRange: 1 }, // the muezzin's watch: arrows from the minaret; +1 range for archers on towers and walls
  madrasa: { speed: 1.35, cost: 0.7 },                // research 35% faster, 30% cheaper, and tier III without the Ark Citadel
};
export const PRICES = { wood: [10, 5], stone: [14, 7], iron: [30, 15], wheat: [16, 8], flour: [22, 11], tea: [26, 13], bread: [24, 12], dates: [20, 8], cheese: [20, 8], fish: [20, 8], bows: [60, 30], spears: [40, 20], swords: [90, 45], leather: [24, 12], crossbows: [90, 45], armour: [70, 35], marble: [80, 32], spice: [60, 24] };

// passable: 'all' = anyone can walk over it, 'owner' = only owner's units, undefined = blocks
// needs: 'canal' = sand or fertile soil, no palm (irrigation canal); 'onRock' = every tile ROCK (quarry); 'onOre' = every tile an iron ore deposit (iron mine; they stand apart from the stone, see veins.js); 'onMarble' = every tile a marble deposit that a prospector has laid bare (marble.js); 'fertile' = every tile fertile; 'nearRock' = a ROCK tile within 1 of footprint; 'nearPalm' = PALM within 6; 'nearWater' = WATER within 1
export const BUILDINGS = {
  ...LANDMARKS,
  keep:       { label: 'Keep',        cat: 'castle',   w: 3, h: 3, hp: 3000, cost: {}, housing: 8, buildable: false, desc: 'Your lord\'s seat. Lose it and the game is over.' },
  wall:       { label: 'Wall',        cat: 'castle',   w: 1, h: 1, hp: 700,  cost: { stone: 2 }, drag: true, desc: 'Blocks enemy movement. Soldiers can walk on top once stairs lead up.' },
  tower:      { label: 'Tower',       cat: 'castle',   w: 2, h: 2, hp: 1200, cost: { stone: 20 }, overWall: true, passable: 'owner', desc: 'The middle one of the three towers: four soldiers on top, bowmen shoot 3 tiles further. Its arrow store keeps them supplied, so they shoot 25% faster. Reach it by stairs or along a wall.' },
  watchtower: { label: 'Watchtower',  cat: 'castle',   w: 2, h: 2, hp: 800,  cost: { wood: 10, stone: 15 }, overWall: true, passable: 'owner', desc: 'A tall, slender lookout with a roofed balcony. There is room for two soldiers only, but bowmen up there shoot 5 tiles further, more than from any other tower. Build it into a wall line: soldiers walk in through the door and out onto the wall-walk, no stairs needed.' },
  // Meshy round bastion (Chris): a squat 3x3 drum tower. Holds nine archers on its roof deck, takes twice a tower's
  // punishment and can carry a trebuchet. What each tower does for the men on it: towers.js
  bastion:    { label: 'Round Bastion', cat: 'castle', w: 3, h: 3, hp: 2400, cost: { stone: 40 }, overWall: true, passable: 'owner', desc: 'A massive round drum tower. The strongest of the three towers: nine soldiers on its roof deck, twice as tough as a tower, and the only one that can carry a trebuchet. It is low, so bowmen shoot just 2 tiles further. Reach it by stairs or along a wall.' },
  gatehouse:  { label: 'Gatehouse',   cat: 'castle',   w: 1, h: 1, hp: 900,  cost: { stone: 10 }, overWall: true, passable: 'owner', desc: 'Lets your people through, keeps enemies out.' },
  // Meshy great gatehouse (Chris): two domed towers either side of a portcullis arch, built into a wall line on a 3x3 plot
  greatgate:  { label: 'Great Gatehouse', cat: 'castle', w: 3, h: 3, hp: 2600, cost: { stone: 35 }, overWall: true, passable: 'owner', desc: 'A wide gate between two domed towers. Three times as tough as a small gatehouse and wide enough for a whole column. Your soldiers can also climb through it onto the walls either side.' },
  palisade:   { label: 'Palisade',    cat: 'castle',   w: 1, h: 1, hp: 220,  cost: { wood: 3 }, drag: true, desc: 'A cheap wooden wall. Quick to raise, quick to fall.' },
  killingpit: { label: 'Killing Pit', cat: 'castle',   w: 1, h: 1, hp: 60,   cost: { wood: 6 }, passable: 'all', trap: 120, desc: 'A hidden spiked pit. The first enemy to step in takes heavy damage.' },
  pitch:      { label: 'Pitch Trench', cat: 'castle',   w: 1, h: 1, hp: 80,   cost: { wood: 1, gold: 4 }, passable: 'all', drag: true, desc: 'A ditch filled with pitch. When enemies step in and one of your bowmen (or the keep) is near, it goes up in flames along its whole length and burns everyone in it. One use. Your own people cross it unharmed.' },
  stairs:     { label: 'Stairs',      cat: 'castle',   w: 1, h: 1, hp: 300,  cost: { stone: 6 }, passable: 'owner', needs: 'wallSide', desc: 'Lets your soldiers climb onto walls and towers. Place it against a wall.' },
  stockpile:  { label: 'Stockpile',   cat: 'industry', w: 2, h: 2, hp: 400,  cost: { wood: 5 }, needs: 'stockpileChain', desc: 'Stores wood, stone, iron, marble, wheat, flour and leather (weapons go to the armoury). Every new stockpile must be built against an existing one (Stronghold style).' },
  woodcutter: { label: 'Woodcutter',  cat: 'industry', w: 2, h: 2, hp: 200,  cost: { wood: 5 }, workers: 1, needs: 'nearPalm', desc: 'Fells palms for wood.' },
  quarry:     { label: 'Quarry',      cat: 'industry', w: 2, h: 2, hp: 300,  cost: { wood: 20 }, workers: 1, needs: 'onRock', desc: 'Cuts stone. Must be built on a stone outcrop.' },
  ironmine:   { label: 'Iron Mine',   cat: 'industry', w: 2, h: 2, hp: 300,  cost: { wood: 20 }, workers: 1, needs: 'onOre', desc: 'Digs iron ore out of the rock. Must be built on an iron vein: dark, rust-red rocks that stand apart from the stone.' },
  // marble (marble.js): the excavator's prospectors find it under the dunes and dig it free, the marble quarry is built on what they find
  excavator:  { label: 'Dune Excavator', cat: 'industry', w: 3, h: 3, hp: 350, cost: { wood: 30, stone: 10, gold: 40 }, desc: 'Digs and exposes buried mineral deposits. Recruit Dune Prospectors here: they survey the dunes, and where they find marble under the sand they dig until the rock lies bare. Build a Marble Quarry on it. Study Artifact Lore, and they dig out the artifacts of forgotten kings too.' },
  marblequarry: { label: 'Marble Quarry', cat: 'industry', w: 2, h: 2, hp: 300, cost: { wood: 25, gold: 20 }, workers: 1, needs: 'onMarble', desc: 'Cuts white marble, which every building needs to rise from level 2 to level 3, and the keep to become the Ark Citadel. Must be built on a marble deposit, which Dune Prospectors first have to find and dig out of the dunes.' },
  camelyard:  { label: 'Animal Trainer', cat: 'industry', w: 3, h: 3, hp: 300, cost: { wood: 20, gold: 40 }, workers: 1, desc: `Raises the beasts of the oasis. ${declined('units', 'sandworm') ? 'Train War Elephants here once your keep is the Ark Citadel.' : 'Train Ramlaks here to dig spice out of the dunes and to tunnel under walls, and War Elephants once your keep is the Ark Citadel.'} The trainer also raises up to three pack camels, one after another: workplaces that no road joins to their store heap their goods beside the wall and carry on working, and the camels bring the goods in. Where you have paved a road, the goods wagon does the work.` },
  // saltpan (salt trade good) temporarily removed — restore from git history / wiki notes when wanted
  granary:    { label: 'Granary',     cat: 'food',     w: 2, h: 2, hp: 400,  cost: { wood: 10 }, desc: declined('goods', 'spice') ? 'Stores food and feeds your people.' : 'Stores food and spice, and feeds your people.' },
  datefarm:   { label: 'Date Grove',  cat: 'food',     w: 4, h: 4, hp: 150,  cost: { wood: 10 }, workers: 1, needs: 'fertile', passable: 'all', fields: true, desc: 'A date farmer\'s shed in the middle of twelve date palms, on oasis soil. The dates swell from green to amber; the farmer climbs the ripe palms, picks them and the palms bear again.' },
  teafarm:    { label: 'Tea Garden',  cat: 'food',     w: 4, h: 4, hp: 150,  cost: { wood: 15, gold: 20 }, workers: 1, needs: 'fertile', passable: 'all', fields: true, desc: 'A tea grower\'s hut with rows of tea bushes all around it, on oasis soil. The grower plucks the young leaves and carries the tea to the stockpile; the bushes flush again.' },
  wheatfarm:  { label: 'Wheat Farm',  cat: 'food',     w: 4, h: 4, hp: 150,  cost: { wood: 15 }, workers: 1, needs: 'fertile', passable: 'all', fields: true, desc: 'A small farmhouse with wheat fields all around it, on oasis soil. The farmer cuts the ripe wheat and the fields grow back.' },
  goatfarm:   { label: 'Goat Farm',   cat: 'food',     w: 3, h: 3, hp: 150,  cost: { wood: 15 }, workers: 1, passable: 'all', desc: 'Goats graze the scrub and give cheese. No oasis soil needed. Once you own a tannery, every third load is goat leather for the stockpile.' },
  fishinghut: { label: 'Fishing Hut', cat: 'food',     w: 2, h: 2, hp: 150,  cost: { wood: 10 }, workers: 1, needs: 'shore', desc: 'Catches fish in the oasis. Its jetty must reach out over the water; it turns to face the water by itself.' },
  mill:       { label: 'Mill',        cat: 'food',     w: 2, h: 2, hp: 250,  cost: { wood: 20 }, workers: 1, desc: 'Grinds wheat into flour.' },
  bakery:     { label: 'Bakery',      cat: 'food',     w: 2, h: 2, hp: 250,  cost: { wood: 10 }, workers: 1, desc: 'Bakes flour into bread.' },
  // irrigation (irrigation.js): dragged out like a wall, dug by slaves (military.js), filled from an oasis or river
  canal:      { label: 'Irrigation Canal', cat: 'food', w: 1, h: 1, hp: 120, cost: { gold: 2 }, needs: 'canal', passable: 'all', drag: true, desc: 'Drag out a canal from an oasis or river. Slaves (hire them at the mercenary post) dig it; once a dug canal reaches the water it fills, the sand along it turns into fertile soil over the months, and farms beside it grow faster. Reclaim the desert! Once dug, nobody crosses it, friend or foe: lay a bridge over it. No weapon closes a canal, only slaves can fill it in.' },
  bridge:     { label: 'Bridge', cat: 'food', w: 1, h: 1, hp: 300, cost: { wood: 10, stone: 4 }, needs: 'onCanal', desc: 'A sandstone footbridge laid over one of your canals. A dug canal cannot be crossed on foot - peasants and soldiers walk round it or over a bridge (enemies use your bridges too, can break them down, or send slaves to fill the canal in).' },
  hovel:      { label: 'Hovel',       cat: 'town',     w: 2, h: 2, hp: 200,  cost: { wood: 10 }, housing: 8, desc: 'Houses 8 more people. Grows into a House, then a Merchant\'s House, as goods and services reach it.' },
  chapel:     { label: 'Chapel',      cat: 'town',     w: 2, h: 2, hp: 400,  cost: { stone: 15, gold: 50 }, desc: 'Faith for 20 people. Faith for everyone: +3 popularity.' },
  road:       { label: 'Paved Road', cat: 'town', w: 1, h: 1, hp: 100, drag: true, passable: 'all', cost: { gold: 1 }, desc: 'Connect workshops and homes to stores, markets or the keep. Porters move 35% faster on a connected road. It also runs beneath your aqueducts.' },
  aqueduct:   { label: 'Aqueduct', cat: 'town', w: 1, h: 1, hp: 280, drag: true, passable: 'all', cost: { stone: 2 }, desc: 'Drag stone arches from a well, reservoir, flowing canal or river. Head falls with distance. People can pass beneath the arches. Water from an oasis, a river or a canal is running water: bathhouses, gardens and merchants\' houses need it within 4 tiles, a bathhouse against its wall. Draw it across your roads, or lay roads beneath it: over a street it stands on a wide arch, and the way stays open.' },
  reservoir:  { label: 'Cistern', cat: 'town', w: 2, h: 2, hp: 680, cost: { stone: 25, wood: 8, gold: 30 }, desc: 'A raised reservoir. Stores up to 100 measures of surplus water, renews pressure and supplies nearby districts when a line is cut. Filled from an oasis it gives running water for 9 tiles around, and to a bathhouse beside it.' },
  well:       { label: 'Well',        cat: 'town',     w: 1, h: 1, hp: 200,  cost: { stone: 8 }, desc: 'Fresh water for 20 people raises popularity, and buckets for the fire: when a building burns within 24 tiles, your people run here for water. The closer the well, the sooner the fire is out.' },
  // the mood of the streets (realm.js FEAR): a garden lifts it, a dungeon presses it down
  garden:     { label: 'Garden',      cat: 'town',     w: 2, h: 2, hp: 150,  cost: { wood: 10, gold: 60 }, desc: 'Roses, cypresses and running water before a tiled pavilion. +1 popularity a month and your soldiers strike 3% harder, but people work 4% slower. Up to five count; a dungeon cancels one out. It needs running water from an oasis: an aqueduct within 4 tiles or a cistern within 9.' },
  dungeon:    { label: 'Dungeon',     cat: 'town',     w: 2, h: 2, hp: 500,  cost: { stone: 20, gold: 40 }, desc: 'Fear keeps hands busy. People work 4% faster, but -1 popularity a month and your soldiers strike 3% weaker. Up to five count; a garden cancels one out.' },
  // Stronghold's inn: a keeper carries tea from the stockpile and pours it for the town; served people raise popularity
  chaikhana:  { label: 'Chaikhana',   cat: 'town',     w: 4, h: 4, hp: 300,  cost: { wood: 20, gold: 60 }, workers: 1, desc: 'A teahouse under the plane trees. The chaikhana keeper fetches tea from the stockpile; every chaikhana with tea serves 25 people and drinks 1 tea per 5 guests a month. Tea for everyone: up to +6 popularity.' },
  // great town buildings (Tripo, from Chris's ChatGPT concepts): one of each per city
  cathedral:  { label: 'Cathedral',   cat: 'town',     w: 6, h: 6, hp: 1600, cost: { stone: 100, wood: 25, gold: 280 }, unique: true, desc: 'A great church of golden sandstone and blue tile, its bells heard across the oasis. Faith for 120 people (as many as six chapels), and its feast days add +2 popularity on top. Trains the healers: the hakim and the whirling dervish. One per city.' },
  university: { label: 'University',  cat: 'town',     w: 4, h: 4, hp: 1100, cost: { stone: 80, wood: 40, gold: 260 }, unique: true, needsBuilding: 'observatory', desc: 'Scholars, a library tower and an armillary sphere on the roof. They study building, crafts and trade: masonry, warehousing, weapon racks, iron tools, bookkeeping, medicine and marble roads. With a university every study in your town finishes 25% faster. +1 popularity. Needs an observatory. One per city.' },
  bathhouse:  { label: 'Bathhouse',   cat: 'town',     w: 2, h: 2, hp: 400,  cost: { stone: 20, gold: 40 }, upkeep: 5, desc: 'A hammam: +2 popularity each (up to +4). Costs 5 gold a month. It opens once running water from an oasis reaches it: build an aqueduct or a cistern right against it, on any side.' },
  market:     { label: 'Market',      cat: 'town',     w: 2, h: 2, hp: 300,  cost: { wood: 15 }, desc: 'Buy and sell goods for gold.' },
  // monument after the covered bazaars of Bukhara: one per city, better prices at every trade (BAZAAR_TRADE)
  // landmarks from the Silk Road monuments (Tripo, from the ChatGPT concepts), one per city:
  // the Shah-i-Zinda necropolis draws pilgrims (popularity + gold); the Ark Citadel (keep upgrade) has its own bowmen (military.js arkFire)
  shahizinda: { label: 'Shah-i-Zinda', cat: 'monument', w: 6, h: 6, hp: 1800, cost: { stone: 120, wood: 20, gold: 450 }, unique: true, monument: true, desc: 'Faith. The avenue of blue-tiled tombs draws pilgrims from across the desert: newcomers settle in your city twice as fast, the pilgrims leave 8 gold every month, and your soldiers, blessed, heal their wounds once they are out of the fight. +3 popularity. Each lord may raise one monument.' },
  bazaar:     { label: 'Trading Domes', cat: 'monument',   w: 6, h: 6, hp: 1400,  cost: { stone: 40, wood: 20, gold: 300 }, unique: true, monument: true, desc: 'Trade. The grand covered bazaar of Bukhara. Merchants pay more and charge less: buy 20% cheaper and sell for 25% more, no market needed. Every season a caravan buys from your stockpiles and pays in gold for what you hold beyond your needs; it leaves your food alone. Each lord may raise one monument.' },
  kalyan:     { label: 'Kalyan Minaret', cat: 'monument', w: 6, h: 6, hp: 2100, cost: { stone: 110, wood: 20, gold: 320 }, unique: true, monument: true, desc: 'The watch. The great minaret of Bukhara, the tallest tower of the desert: its watchmen shoot at every enemy within 11 tiles, and your archers on towers and walls see one tile further. The call to prayer rings across the city: +4 popularity. Each lord may raise one monument.' },
  madrasa:    { label: 'Great Madrasa', cat: 'monument', w: 8, h: 8, hp: 2700, cost: { stone: 150, wood: 30, gold: 420 }, unique: true, monument: true, desc: 'Learning. The great madrasa of Bukhara (after Mir-i-Arab), crowned with turquoise domes. Its masters teach in your whole town: every study is 35% faster and 30% cheaper, and the third tier needs no Ark Citadel. +2 popularity. Each lord may raise one monument.' },
  // an upgrade, not a building of its own: bought from the keep's panel, the keep then carries it (b.ark) and is drawn as the
  // Oasis Keep citadel (render: SPECS.arkkeep). Unlocks the third tier of research (WC3 keep -> castle)
  ark:        { label: 'Ark Citadel', cat: 'castle', w: 3, h: 3, hp: 0, cost: { stone: 160, wood: 40, marble: 40, gold: 400 }, buildable: false, upgrade: 'keep', desc: 'Raise your keep into the citadel of the oasis, after the Ark of Bukhara: battered marble walls between round bastions, a tiled gate under the music gallery, and a turquoise-domed throne hall above a palm courtyard. Needs a clear 7x7 plot around the keep. +2000 health, its stone shrugs off a third of every blow, a garrison of bowmen shoots at every enemy within 9 tiles, and the observatory can research the third tier of upgrades.' },
  // the observatory (Meshy, after Ulugh Beg's in Samarkand): research upgrades for the army and the economy (research.js), WC3 style
  observatory: { label: 'Observatory', cat: 'military', w: 4, h: 4, hp: 900, cost: { stone: 60, wood: 30, gold: 150 }, unique: true, desc: 'The astronomers of the court read the seasons, the water and the roads: they study agronomy, crop rotation, grain vaults, water works, goods wagons and star charts for your caravans. One study at a time.' },
  // weapons store (Stronghold armoury): the only place weapons and leather armour can be kept
  armoury:    { label: 'Armoury',     cat: 'military', w: 2, h: 2, hp: 400,  cost: { wood: 10, stone: 5 }, desc: 'The only store for weapons: holds up to 200 bows, crossbows, spears, swords and leather coats. Fletchers, spearmakers, blacksmiths and tanners bring their work here, and wait when it is full.' },
  barracks:   { label: 'Barracks',    cat: 'military', w: 3, h: 3, hp: 600,  cost: { stone: 15 }, desc: 'Recruit troops here.' },
  fletcher:   { label: 'Fletcher',    cat: 'military', w: 2, h: 2, hp: 250,  cost: { wood: 20, gold: 30 }, workers: 1, desc: 'Turns wood into bows or, when you tell him to, into crossbows: slower work and more wood. All upgrades for your bowmen are made here too: arrowheads, composite bows and fire arrows. Work on an upgrade does not hold up the bows; a second fletcher can take on a second upgrade.' },
  tannery:    { label: 'Tannery',     cat: 'military', w: 2, h: 2, hp: 250,  cost: { wood: 20, gold: 30 }, workers: 1, desc: 'Turns goat leather into leather armour for crossbowmen. The hides come from your goat farms, which set them aside once a tannery stands.' },
  spearmaker: { label: 'Spearmaker',  cat: 'military', w: 2, h: 2, hp: 250,  cost: { wood: 10, gold: 20 }, workers: 1, desc: 'Turns wood into spears. The upgrades for everyone who carries one are made here as well: heads, shafts and butt spikes.' },
  blacksmith: { label: 'Blacksmith',  cat: 'military', w: 2, h: 2, hp: 300,  cost: { wood: 20, gold: 40 }, workers: 1, desc: 'Forges iron into swords. Upgrades for all your soldiers are made here too: blades, armour and drill. Work on an upgrade does not hold up the swords; a second blacksmith can take on a second upgrade.' },
  mercpost:   { label: 'Mercenary Post', cat: 'military', w: 2, h: 2, hp: 400, cost: { wood: 20, stone: 10 }, desc: 'Hire desert mercenaries for gold alone — no weapons needed — and buy slaves to dig irrigation canals or set enemy buildings on fire.' },
  stables:    { label: 'Royal Stables', cat: 'military', w: 3, h: 3, hp: 500, cost: { wood: 25, stone: 15, gold: 40 }, desc: 'The lord\'s horses and camels, kept in style. Trains Horse Archers and Camel Knights, and your people are proud of it: +1 popularity (one stable counts).' },
  siegeworks: { label: 'Siege Workshop', cat: 'military', w: 3, h: 3, hp: 500, cost: { wood: 30, stone: 20 }, desc: 'Trains engineers and builds battering rams, catapults, siege towers and trebuchets. Every engine needs a crew of engineers. The upgrades for your engines are made here as well: naphtha, boulders, winches, frames and axles.' },
  // an upgrade, not a building of its own: bought from a selected round bastion's panel, the bastion then carries it (b.treb)
  trebuchet:  { label: 'Bastion Trebuchet', cat: 'castle', w: 2, h: 2, hp: 0, cost: { wood: 40, stone: 20, gold: 60 }, needs: 'onTower', buildable: false, upgrade: 'bastion', desc: 'Mount a trebuchet on top of this round bastion. It hurls boulders at attackers 4 to 13 tiles away: out of catapult range, and deadly to siege engines. Needs two engineers to work it. One per bastion.' },
};
// tower trebuchet: range in tiles (min..max), seconds between throws, damage at the centre of the splash (falls off to half at
// its edge), splash radius in tiles, flight time per tile; siege engines take vsSiege times the damage
export const TREBUCHET = { min: 4, range: 13, cd: 7.5, dmg: 30, stone: 44, splash: 1.2, vsSiege: 2.5, bdmg: 60 }; // bdmg: a stone aimed at a building

// speed in tiles/sec, range in tiles, cd = seconds between attacks, bdmg = damage vs buildings
export const UNITS = {
  peasant:   { label: 'Peasant',   hp: 15,  speed: 2.2, dmg: 0,  range: 0,   cd: 1,   bdmg: 0,  cost: {}, armor: 'light' },
  // labourers hired at the mercenary post: they dig irrigation canals (dig: true), carry torches against wooden buildings
  // (torch: true, realm.js TORCH) and are next to useless in a fight
  slave:     { label: 'Slave',     hp: 20,  speed: 2.1, dmg: 2,  range: 1.2, cd: 1.3, bdmg: 1,  cost: {}, dig: true, torch: true, armor: 'light' },
  // siege crews trained at the siege workshop: every siege engine (and a bastion trebuchet) needs a crew of them (SIEGE_CREW)
  engineer:  { label: 'Engineer',  hp: 30,  speed: 2.2, dmg: 3,  range: 1.2, cd: 1.4, bdmg: 2,  cost: {}, engineer: true, armor: 'light' },
  // the Dune Excavator's men (prospect: true, marble.js): they look for marble under the dunes round their post and dig it free. Unarmed
  prospector: { label: 'Dune Prospector', hp: 30, speed: 2.2, dmg: 0, range: 0, cd: 1, bdmg: 0, cost: { gold: 25 }, prospect: true, armor: 'light' },
  archer:    { label: 'Archer',    hp: 40,  speed: 2.2, dmg: 10, range: 7,   cd: 1.4, bdmg: 1,  cost: { gold: 8, bows: 1 }, ranged: true, armor: 'light' },
  // the crossbowman (built in code, tools/crossbowman/): a fletcher's crossbow and a tanner's goat-leather coat. One bolt in the time an
  // archer looses two, but it goes through plate (warfare.js); his coat takes a blow or two, and he is slow on his feet
  crossbowman: { label: 'Crossbowman', hp: 110, speed: 1.9, dmg: 30, range: 7, cd: 2.6, bdmg: 1, cost: { gold: 10, crossbows: 1, armour: 1 }, ranged: true, armor: 'light' },
  spearman:  { label: 'Spearman',  hp: 70,  speed: 2.4, dmg: 11, range: 1.3, cd: 1.0, bdmg: 6,  cost: { gold: 8, spears: 1 }, armor: 'light', brace: true },
  swordsman: { label: 'Swordsman', hp: 160, speed: 1.4, dmg: 24, range: 1.3, cd: 1.2, bdmg: 12, cost: { gold: 20, swords: 1 }, armor: 'heavy', shield: true },
  // heavy pike infantry (Mamluk-style halberd, lamellar armour): slow and dear, the hard counter to riders (DAMAGE_VS); a spear
  // shaft from the spearmaker plus iron for the axe head and the armour
  // field healer (Meshy hakim): no weapon; every HEAL.cd seconds he tends the most wounded friendly soldiers near him
  // Sufi dervish (Tripo, rigged in Blender by Claude): trained at the cathedral. His whirl (sema) heals every friendly soldier
  // around him a little and steadies them: for a few seconds they take less damage (DERVISH)
  dervish:   { label: 'Dervish',   hp: 60,  speed: 1.9, dmg: 0,  range: 0,   cd: 2.4, bdmg: 0,  cost: { gold: 50 }, healer: true, whirl: true, cathedral: true, armor: 'light' },
  hakim:     { label: 'Hakim',     hp: 45,  speed: 2.1, dmg: 0,  range: 0,   cd: 1.6, bdmg: 0,  cost: { gold: 35 }, healer: true, cathedral: true, armor: 'light' }, // trained at the cathedral (with the dervish)
  halberdier: { label: 'Halberdier', hp: 140, speed: 1.7, dmg: 21, range: 1.8, cd: 1.4, bdmg: 8, cost: { gold: 22, spears: 1, iron: 1 }, armor: 'heavy', brace: true },
  // the royal guard (built in code, tools/immortal/): trained at the barracks once the keep is the Ark Citadel (ark: true). A tall
  // wicker shield and a long spear: he locks shields like a swordsman and breaks charges like a spearman. Dear, and not quick.
  // renewed: true = "the ten thousand", a fallen man's place is filled again (RENEW, military.js stepRenewals)
  immortal:  { label: 'Immortal', hp: 250, speed: 1.55, dmg: 28, range: 1.6, cd: 1.25, bdmg: 12, cost: { gold: 60, spears: 1, iron: 2 }, armor: 'heavy', shield: true, brace: true, ark: true, renewed: true },
  // the war drummer (built in code, tools/drummer/): unarmed. While he stands and drums (drum: true, DRUM; military.js) every friendly
  // soldier in earshot strikes harder and keeps his nerve
  drummer:   { label: 'War Drummer', hp: 80,  speed: 2.0, dmg: 0,  range: 0,   cd: 1,   bdmg: 0,  cost: { gold: 45 }, drum: true, armor: 'light' },
  // cavalry from the Royal Stables (stables: true): Meshy horse and camel, ridden by an archer / a swordsman
  horsearcher: { label: 'Horse Archer', hp: 75,  speed: 3.6, dmg: 12, range: 6,   cd: 1.5, bdmg: 1,  cost: { gold: 30, bows: 1 }, ranged: true, skirmish: true, armor: 'light', stables: true, mounted: true },
  camelknight: { label: 'Camel Knight', hp: 225, speed: 2.9, dmg: 26, range: 1.4, cd: 1.2, bdmg: 12, cost: { gold: 48, swords: 1 }, armor: 'heavy', stables: true, mounted: true },
  // Timur's war elephant: trained at the Royal Stables once the keep is the Ark Citadel (ark: true). Slow and very dear;
  // every blow also strikes the foot soldiers round its target and it tramples infantry it walks through (TRAMPLE), it
  // shoulders men aside (big: heavy in the crowd), heads for enemy gates and batters them (GATE_DMG). Arrows barely
  // scratch its hide; pikes and spears are what bring it down (DAMAGE_VS).
  warelephant: { label: 'War Elephant', hp: 1150, speed: 1.5, dmg: 45, range: 1.7, cd: 1.6, bdmg: 30, cost: { gold: 220, iron: 10 }, armor: 'heavy', stables: true, mounted: true, ark: true, trample: true, gateRam: true, big: true },
  // the Ramlak, the burrower of the Animal Trainer (worm: true, beasts.js): it digs spice near its post and bores tunnels. It does not fight
  sandworm: { label: 'Ramlak', hp: 320, speed: 2.1, dmg: 0, range: 0, cd: 1, bdmg: 0, cost: { gold: 90 }, armor: 'heavy', worm: true, mounted: true, big: true },
  ram:       { label: 'Battering Ram', hp: 560, speed: 1.0, dmg: 0, range: 1.5, cd: 2.0, bdmg: 90, cost: {}, siege: true, armor: 'siege' },
  catapult:  { label: 'Catapult', hp: 220, speed: 1.0, dmg: 0, range: 10.5, cd: 4.5, bdmg: 110, cost: {}, siege: true, ranged: true, armor: 'siege' },
  // rolls up to an enemy wall and docks (dock: true): while it stands there its owner's troops climb over that wall section
  siegetower: { label: 'Siege Tower', hp: 480, speed: 0.75, dmg: 0, range: 1.4, cd: 1, bdmg: 0, cost: {}, siege: true, dock: true, dockT: 6, armor: 'siege' },
  // counterweight trebuchet: out-ranges tower archers and catapults, slow to reload and to move, smashes stone
  // packs onto a wagon to travel and must be set up to throw (Age of Empires): pack = seconds to switch either way
  trebuchet: { label: 'Trebuchet', hp: 220, speed: 0.6, dmg: 0, range: 15, cd: 8.5, bdmg: 175, cost: {}, siege: true, ranged: true, armor: 'siege', pack: 4 },
};
// Since state.roster 4 warfare.js decides what a blow does; dmg above and this table remain for battles begun before it.
// Counters (Stronghold-style triangle): damage multiplier by attacker kind and target kind (missing = 1).
// Spearmen are fast and cheap and run archers down; armoured swordsmen cut through spearmen; archers shoot the slow
// swordsmen to pieces before they arrive. Pikes are also what burns down siege engines.
export const DAMAGE_VS = {
  archer:    { swordsman: 1.4, halberdier: 1.9, immortal: 1.15, camelknight: 1.1, warelephant: 0.55, ram: 0.3, catapult: 0.5, siegetower: 0.3, trebuchet: 0.5 },
  crossbowman: { archer: 0.75, spearman: 0.75, horsearcher: 0.75, swordsman: 1.6, halberdier: 1.7, immortal: 1.45, camelknight: 1.35, warelephant: 0.75, ram: 0.3, catapult: 0.5, siegetower: 0.3, trebuchet: 0.5 }, // a bolt goes through plate
  horsearcher: { crossbowman: 0.8, archer: 0.8, spearman: 0.8, swordsman: 1.3, halberdier: 1.2, immortal: 1.05, camelknight: 0.8, warelephant: 0.7, ram: 0.3, catapult: 0.5, siegetower: 0.3, trebuchet: 0.5 },
  camelknight: { crossbowman: 1.5, archer: 1.6, horsearcher: 1.6, spearman: 0.9, halberdier: 0.6, immortal: 0.7, warelephant: 0.7, ram: 1.5, catapult: 1.8, siegetower: 1.5, trebuchet: 1.8 }, // rides down bowmen and crews
  spearman:  { swordsman: 0.6, halberdier: 0.6, immortal: 0.6, camelknight: 1.2, horsearcher: 1.3, warelephant: 1.5, ram: 2, catapult: 2, siegetower: 2, trebuchet: 2 },
  swordsman: { crossbowman: 0.65, archer: 0.55, halberdier: 1.2, warelephant: 0.6, ram: 1.5, catapult: 1.5, siegetower: 1.5, trebuchet: 1.5 },
  halberdier: { camelknight: 2.2, horsearcher: 2.0, warelephant: 2.6, swordsman: 0.85, ram: 1.8, catapult: 1.8, siegetower: 1.8, trebuchet: 1.8 }, // riders impale themselves on the line
  immortal:  { crossbowman: 0.75, archer: 0.7, camelknight: 1.5, horsearcher: 1.4, warelephant: 1.7, ram: 1.6, catapult: 1.6, siegetower: 1.6, trebuchet: 1.6 }, // good against everyone, best against no one: halberds stop riders for less
  warelephant: { crossbowman: 1.3, archer: 1.3, horsearcher: 1.5, spearman: 1.2, swordsman: 1.1, camelknight: 1.3, halberdier: 0.7, immortal: 0.8, ram: 2, catapult: 2.5, siegetower: 1.6, trebuchet: 2.5 },
  keep:      { warelephant: 0.7, ram: 0.3, catapult: 0.5, siegetower: 0.3, trebuchet: 0.5 },   // the keep's own bowmen
};
export const dmgVs = (attacker, target) => { const t = DAMAGE_VS[attacker]; return (t && t[target]) ?? 1; };
// Walls stop infantry: blades chip slowly at fortifications (walls, gates, towers, palisades); rams and catapults are
// what bring them down. Multiplier on bdmg against fortifications, by attacker kind (siege engines: 1).
export const FORT_DMG = { archer: 0, crossbowman: 0, horsearcher: 0, spearman: 0.06, swordsman: 0.15, halberdier: 0.12, immortal: 0.12, camelknight: 0.1, warelephant: 0.35 };
// gates: who batters them harder than other fortifications (multiplier on bdmg vs a gatehouse / great gate)
export const GATE_DMG = { warelephant: 1.6 };
// the war elephant: each blow also hits enemy foot soldiers within radius of its target (splash x its damage); walking,
// it tramples every enemy foot soldier it passes over (walk damage every walkCd seconds within walkR)
export const TRAMPLE = { radius: .9, splash: 0.4, walk: 14, walkR: 1.0, walkCd: 0.8 };
// the keep is the objective: soldiers can hack at it, but its stone takes a while (multiplier on bdmg vs a keep)
export const KEEP_DMG = { archer: 0, crossbowman: 0, horsearcher: 0, spearman: 0.35, swordsman: 0.5, halberdier: 0.45, immortal: 0.45, camelknight: 0.4, warelephant: 0.8, ram: 0.45, catapult: 0.6, siegetower: 0, trebuchet: 0.7 };
// mercenary post: same troops, paid in gold only (dearer, but no weapon chain needed)
// siege workshop: engineers are trained there for gold (and an idle peasant); engines are built for wood + gold and crewed
// by SIEGE_CREW engineers, who climb aboard and stay with the engine (disbanding it gives them back)
export const SIEGE_COST = { engineer: { gold: 20 }, ram: { wood: 40, gold: 60 }, catapult: { wood: 50, stone: 20, gold: 80 }, siegetower: { wood: 70, gold: 90 }, trebuchet: { wood: 90, stone: 30, gold: 120 } };
export const MERC_COST = { archer: { gold: 50 }, spearman: { gold: 38 }, swordsman: { gold: 90 }, slave: { gold: 6 } };
// "The ten thousand" (UNITS[k].renewed): delay seconds after an Immortal falls a recruit takes his place at the lord's barracks,
// for this price and an idle peasant. While any of these is missing the place stays open, for at most wait seconds more
export const RENEW = { delay: 40, wait: 120, cost: { gold: 30 } };
export const HEAL = { range: 4.5, amount: 13, targets: 4 }; // the hakim: per pulse (UNITS.hakim.cd), the most hurt soldiers within range
// battle rules (Rome: Total War / Stronghold): melee blows into a soldier's flank or back land harder; riders (and
// elephants) that run at least chargeRun tiles before the first blow charge (x charge) unless spearmen or halberdiers stand
// braced against them (holding still, facing the charge: the charge breaks and the rider takes the pikes, x brace of their
// damage); shield-bearers turn arrows that come at their front. Angles: flankA / rearA radians off the target's facing.
export const COMBAT = { flank: 1.3, rear: 1.6, flankA: 1.15, rearA: 2.3, charge: 1.8, chargeRun: 2.5, brace: 1.5, shield: 0.7 };
// The war drum: friendly soldiers within range (tiles) of a drummer who is beating it deal power more damage, and their courage
// returns as beside a healer; several drums add nothing. He drums by himself, standing, while comrades in earshot fight or at
// least troop of them march. beat: seconds between strokes, four to a bar; every drum in the land keeps the same time
export const DRUM = { range: 6, power: 0.20, troop: 3, linger: 1.2, beat: 0.4 };
export const DERVISH = { range: 5, amount: 6, ward: 0.15, wardT: 3 }; // per whirl (UNITS.dervish.cd): heal everyone in range, and they take 15% less damage for wardT s
// catapults and trebuchets told to shoot at soldiers: damage at the centre of the splash, splash radius, closest range, scatter
export const SIEGE_SHOT = { catapult: { dmg: 34, splash: 1.3, min: 2.5, miss: 0.8 }, trebuchet: { dmg: 55, splash: 1.6, min: 5, miss: 1.1 } };
export const SIEGE_CREW = { ram: 4, catapult: 2, siegetower: 4, trebuchet: 3 };
export const TREB_CREW = 2; // a trebuchet mounted on a bastion is worked by two engineers
export const TORCH_DUCK = 0.5; // a slave running with a torch (u.lt) is hard to hit: share of the damage he takes
export const TOWER_DAMAGE_TAKEN = 0.35;
export const TOWERS = { tower: 1, watchtower: 1, bastion: 1 }; // tower buildings (render: see-through roof, platform)
export const GARRISON = { ...TOWERS, keep: 1 }; // buildings soldiers can man from the top (u.tw): the towers and the lord's keep (its roof terrace)
export const TREB_MOUNTS = { bastion: 1 }; // buildings the trebuchet upgrade can be bought for (a rival warlord's fort still has them on towers)
export const GATES = { gatehouse: 1, greatgate: 1 }; // lead through the wall at ground level and up onto it
export const WALL_RANGE_BONUS = 2, WALL_DAMAGE_TAKEN = 0.6; // standing on own wall-walk; blades on the ground can't reach them
export const PLAYER_KEEP = { x: 10, y: 50 }, ENEMY_KEEP = { x: 51, y: 11 };

// the Ark Citadel keep upgrade (BUILDINGS.ark): extra health, share of damage it takes
export const KEEP2 = { size: 5 }; // the keep's second level stands on 5x5 tiles, one more on every side (keep-plot.js)
export const ARK_KEEP = { hp: 2000, taken: 0.67, size: 7 }; // the citadel needs a clear 7x7 plot that takes in the 3x3 keep (2.5x its size)
// research (research.js), Warcraft 3 style: each line has levels bought one after another; per = effect per level; tier 3
// needs the Ark Citadel. cost[i] / time[i] (game seconds) are for level i+1. site: the building that studies it: soldiers'
// arms at the blacksmith, bows and arrows at the fletcher, spears at the spearmaker, engines at the siege workshop, sky, water and harvest at the
// observatory, crafts and buildings at the university. since: only in battles begun under that state.roster; before: how the
// line stood in battles older than 7; was: its site before the fletcher took it on (research.js fletched)
export const RESEARCH = {
  // the fletcher (bowyers, your bowmen)
  arrows:    { label: 'Steel Arrowheads', site: 'fletcher', was: 'blacksmith', before: { site: 'observatory' }, levels: 3, per: 0.15, cost: [{ wood: 40, gold: 100 }, { wood: 80, gold: 200 }, { wood: 120, iron: 20, gold: 320 }], time: [40, 60, 80],
    desc: 'Archers, crossbowmen, horse archers and the keep\'s bowmen deal +15% damage per level.' },
  astronomy: { label: 'Composite Bows', site: 'fletcher', was: 'blacksmith', before: { site: 'observatory', label: 'Star Charts', desc: 'The astronomers teach your bowmen to judge distance: +1 range per level for archers, crossbowmen, horse archers and the keep.' },
    levels: 2, per: 1, cost: [{ gold: 150 }, { gold: 300 }], time: [50, 70],
    desc: 'Bows of horn, sinew and maple: +1 range per level for archers, crossbowmen, horse archers and the keep.' },
  firearrows: { label: 'Fire Arrows', site: 'fletcher', was: 'blacksmith', since: 7, requires: 'arrows', levels: 1, per: 1, cost: [{ wood: 40, iron: 10, gold: 200 }], time: [60],
    desc: 'Your archers shoot burning arrows. Whoever is hit burns for 3 seconds, engines take 60% more damage, wooden buildings and palisades catch fire, and pitch lights from further away.' },
  // the spearmaker (spearwrights, everyone who carries a spear: UNITS brace)
  spearheads: { label: 'Winged Spearheads', site: 'spearmaker', since: 13, levels: 3, per: .15, cost: [{ wood: 30, iron: 5, gold: 90 }, { wood: 60, iron: 12, gold: 180 }, { wood: 90, iron: 25, gold: 290 }], time: [40, 60, 80],
    desc: 'Broad heads with side lugs hold off horse and beast: spearmen, halberdiers and Immortals deal +15% damage to riders and war elephants per level.' },
  shafts:    { label: 'Cornel Shafts', site: 'spearmaker', since: 13, levels: 2, per: .2, cost: [{ wood: 60, gold: 120 }, { wood: 120, gold: 230 }], time: [45, 65],
    desc: 'Longer shafts of tough cornel wood: +0.2 tiles of reach per level for spearmen, halberdiers and Immortals, so they strike first and the second rank fights too.' },
  buttspikes: { label: 'Butt Spikes', site: 'spearmaker', since: 13, requires: 'spearheads', levels: 1, per: .5, cost: [{ wood: 40, iron: 10, gold: 180 }], time: [60],
    desc: 'The spear is planted in the ground. Soldiers with spears who hold their ground also stop a charge from the side, and the rider who runs into them is hurt 50% more.' },
  // the blacksmith (smiths, your soldiers)
  blades:    { label: 'Damascus Steel', site: 'blacksmith', before: { site: 'observatory' }, levels: 3, per: 0.12, cost: [{ iron: 15, gold: 120 }, { iron: 30, gold: 220 }, { iron: 50, gold: 340 }], time: [40, 60, 80],
    desc: 'Spearmen, swordsmen, halberdiers, Immortals and camel knights deal +12% damage per level.' },
  armour:    { label: 'Lamellar Armour', site: 'blacksmith', before: { site: 'observatory' }, levels: 3, per: 0.10, cost: [{ iron: 15, gold: 120 }, { iron: 30, gold: 220 }, { iron: 50, gold: 340 }], time: [45, 65, 85],
    desc: 'All your soldiers take 10% less damage per level.' },
  drill: { label: 'Royal Drill', site: 'blacksmith', before: { site: 'observatory' }, requires: 'armour', levels: 2, per: .12, cost: [{ gold: 100, iron: 4 }, { gold: 170, iron: 10 }], time: [40, 60],
    desc: 'Close-order drill reduces the fatigue of marching and fighting by 12% per level.' },
  // the siege workshop (engineers, the engines)
  naphtha:   { label: 'Naphtha Pots', site: 'siegeworks', before: { site: 'observatory' }, levels: 1, per: 1, cost: [{ iron: 10, gold: 250 }], time: [60],
    desc: 'Catapults and trebuchets throw burning naphtha: the wooden buildings they hit catch fire, and their shots hurt soldiers 40% more.' },
  boulders:  { label: 'Hewn Boulders', site: 'siegeworks', since: 7, levels: 2, per: .15, cost: [{ stone: 60, gold: 130 }, { stone: 110, iron: 10, gold: 240 }], time: [45, 65],
    desc: 'Stones cut round and rams shod with iron: rams, catapults and trebuchets deal +15% damage to walls and buildings per level.' },
  winches:   { label: 'Geared Winches', site: 'siegeworks', since: 7, levels: 2, per: .12, cost: [{ wood: 50, iron: 10, gold: 140 }, { wood: 90, iron: 20, gold: 260 }], time: [45, 65],
    desc: 'Catapults, trebuchets and the trebuchets on your bastions reload 12% faster per level.' },
  frames:    { label: 'Ironbound Frames', site: 'siegeworks', since: 7, levels: 2, per: 3, cost: [{ wood: 60, iron: 8, gold: 120 }, { wood: 110, iron: 18, gold: 220 }], time: [45, 65],
    desc: 'Iron bands and wet hides: +3 armour per level for every siege engine, and fire arrows do them no extra harm.' },
  axles:     { label: 'Greased Axles', site: 'siegeworks', since: 7, levels: 1, per: .25, cost: [{ wood: 40, iron: 6, gold: 120 }], time: [40],
    desc: 'Your engines roll 25% faster, and trebuchets are packed and set up in three seconds instead of four.' },
  // the observatory (astronomers: seasons, water and roads)
  farming:   { label: 'Agronomy', site: 'observatory', before: { site: 'university' }, levels: 3, per: 0.15, cost: [{ wood: 30, gold: 80 }, { wood: 60, gold: 160 }, { wood: 90, gold: 260 }], time: [35, 50, 70],
    desc: 'The almanac tells when to sow: farms, fishing huts, mills and bakeries work 15% faster per level.' },
  rotation: { label: 'Crop Rotation', site: 'observatory', before: { site: 'university' }, requires: 'farming', levels: 2, per: .35, cost: [{ wheat: 12, gold: 85 }, { wheat: 25, gold: 150 }], time: [35, 55],
    desc: 'Each level recovers 35% of the seasonal harvest penalty. Farms retain peak-season bonuses.' },
  vaults:    { label: 'Grain Vaults', site: 'observatory', before: { site: 'university' }, store: 'granary', levels: 2, per: 0.25, cost: [{ stone: 40, gold: 90 }, { stone: 80, gold: 180 }], time: [35, 50],
    desc: 'Cool, sealed vaults under the granaries: each granary holds 25% more food per level.' },
  hydraulics: { label: 'Hydraulic Engineering', site: 'observatory', before: { site: 'university' }, requires: 'masonry', levels: 2, per: .12, cost: [{ stone: 35, gold: 105 }, { stone: 60, iron: 10, gold: 200 }], time: [40, 65],
    desc: 'Each level increases well and intake capacity by 12% and reduces pressure loss along aqueducts.' },
  wagons:    { label: 'Goods Wagons', site: 'observatory', before: { site: 'university' }, levels: 1, per: 3, cost: [{ wood: 60, iron: 5, gold: 140 }], time: [45],
    desc: 'The roads are measured and a hand wagon is built for every workplace that a paved road links to its store. Peasants push three loads (weapon makers two) in one trip.' },
  starcharts: { label: 'Star Charts', site: 'observatory', since: 7, levels: 2, per: .2, cost: [{ gold: 110 }, { gold: 210 }], time: [40, 55],
    desc: 'Your caravans travel by night, guided by the stars: per level they are back 20% sooner and lose 35% fewer loads to robbers.' },
  // the Dune Excavator (the prospectors: relics.js)
  lore:      { label: 'Artifact Lore', site: 'excavator', since: 20, levels: 1, per: 1, cost: [{ gold: 150 }], time: [45],
    desc: 'Your Dune Prospectors learn the old maps and look for the artifacts of forgotten kings too, also in sand they have searched before. Each artifact helps your whole realm. You can hold only one.' },
  // the university (scholars: crafts, trade and buildings)
  masonry:   { label: 'Fortification', site: 'university', levels: 2, per: 0.15, cost: [{ stone: 60, gold: 100 }, { stone: 120, gold: 200 }], time: [40, 60],
    desc: 'All your buildings, walls and towers take 15% less damage per level.' },
  stores:    { label: 'Warehousing', site: 'university', store: 'stockpile', levels: 2, per: 0.25, cost: [{ wood: 60, gold: 90 }, { wood: 120, gold: 180 }], time: [35, 50],
    desc: 'Racks, lofts and better stacking: each stockpile holds 25% more wood, stone, iron, wheat, flour and tea per level.' },
  racks:     { label: 'Weapon Racks', site: 'university', store: 'armoury', levels: 2, per: 0.5, cost: [{ wood: 40, iron: 10, gold: 100 }, { wood: 80, iron: 20, gold: 200 }], time: [35, 50],
    desc: 'The armouries are fitted with racks and chests: each holds 50% more weapons and armour per level.' },
  tools:     { label: 'Iron Tools', site: 'university', levels: 2, per: 0.15, cost: [{ iron: 10, gold: 90 }, { iron: 25, gold: 180 }], time: [35, 55],
    desc: 'Woodcutters, quarries, mines and weapon makers work 15% faster per level.' },
  trade:     { label: 'Bookkeeping', site: 'university', levels: 2, per: 0.05, cost: [{ wood: 20, gold: 120 }, { wood: 40, gold: 240 }], time: [40, 60],
    desc: 'Scholars keep the ledgers: at the market you buy 5% cheaper and sell for 5% more per level.' },
  medicine:  { label: 'Canon of Medicine', site: 'university', levels: 2, per: 0.3, cost: [{ wood: 30, gold: 140 }, { wood: 60, gold: 260 }], time: [45, 65],
    desc: 'Ibn Sina\'s Canon is taught to your healers: hakims and dervishes heal 30% more per level.' },
  roads:     { label: 'Masonry', site: 'university', since: 7, levels: 2, per: 0.1, march: 0.05, wealth: 5, cost: [{ stone: 80, gold: 130 }, { stone: 160, iron: 10, gold: 260 }], time: [45, 65],
    desc: 'Your masons rebuild your walls, gates, stairs, bridges and aqueducts in travertine, then in marble. Your roads are laid in fine brick, then in polished marble, between low walls. Per level people and hand wagons go 10% faster on them, soldiers 5%, and homes on a road gain 5 wealth.' },
};
// burning arrows (RESEARCH.firearrows): seconds a man burns and the damage a second; more against timber engines; how often an
// arrow sets a wooden building alight; how much further off a bowman may stand to light a pitch trench
export const FIRE_ARROW = { burn: 3, dps: 3, engine: 1.6, torch: .12, pitch: 1.35 };
export const RESEARCH_FOOD = { datefarm: 1, wheatfarm: 1, teafarm: 1, goatfarm: 1, fishinghut: 1, mill: 1, bakery: 1 };
export const RESEARCH_TOOLS = { woodcutter: 1, quarry: 1, marblequarry: 1, ironmine: 1, fletcher: 1, spearmaker: 1, blacksmith: 1, tannery: 1 };

// goods that are switched off (config.js) are kept in no store, not traded and not shown
for (const good of DECLINED.goods) {
  for (const list of [RESOURCES, LATE_RESOURCES, ...Object.values(STORES).map((s) => s.goods)]) if (list.includes(good)) list.splice(list.indexOf(good), 1);
  delete PRICES[good];
}
