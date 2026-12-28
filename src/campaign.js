// Campaign: "The Blue Banner" — seven battles from an empty oasis to the fall of the Red Keep.
//
// Ideas borrowed from the classics:
//  · Stronghold Crusader: every battle on its own map, a different mix of lords, buildings unlocked step by step.
//  · Warcraft III: objectives that unfold in phases, story beats spoken by the characters mid-battle, scripted twists.
//  · Age of Empires: allies who fight beside you, a lord who changes sides, reinforcements on a schedule.
//  · Anno: optional side goals with rewards (and a star for each one you finish).
//
// A mission is data. Objectives: { kind, ..., phase, bonus, by (month deadline, bonus only), reward }.
// Events: { when: {t}|{month}|{phase}|{done: objective id}|{razed}|{fallen: owner}|{waveOn: owner}, do: [actions] }.
import { PLAYER, BUILDINGS, UNITS, START_RES, MAP_W, MAP_H } from './defs.js';
import { canPlace, placeBuilding, pushMsg, emit, foesOf } from './core.js';
import { population } from './economy.js';
import { grantSoldiers, enemySpawn, marchArmy, lordMil } from './military.js';
import { DIFFICULTIES, lordName, prebuild } from './enemy-ai.js';
import { newGame } from './game.js';
import { useRules } from './balance.js';
import { PERSIA } from './campaign-persia.js';
import { archive, better, career, combine, possibleStars, scores } from './honours.js';

const ECON = ['wall', 'tower', 'watchtower', 'gatehouse', 'stairs', 'stockpile', 'woodcutter', 'quarry', 'granary', 'datefarm', 'hovel', 'chapel', 'well', 'market'];
const BREAD = ['wheatfarm', 'mill', 'bakery', 'teafarm', 'chaikhana'];
const ARMS = ['barracks', 'armoury', 'fletcher', 'spearmaker'];
const LATE = ['ironmine', 'blacksmith', 'goatfarm', 'tannery', 'fishinghut', 'bathhouse', 'mercpost'];
// what each battle adds to the one before it, so something new turns up every time (battle VII has everything)
const NEW2 = ['goatfarm', 'tannery', 'greatgate', 'pitch', 'killingpit'];
const NEW3 = ['camelyard', 'fishinghut', 'mercpost', 'canal', 'bridge', 'garden'];
const NEW4 = ['ironmine', 'blacksmith', 'siegeworks', 'bastion', 'trebuchet', 'dungeon'];
const NEW5 = ['stables', 'observatory', 'bathhouse', 'bazaar'];
const NEW6 = ['university', 'cathedral', 'kalyan', 'shahizinda', 'ark'];
// the towns rival lords already rule when a battle begins
const TOWN_S = ['stockpile', 'woodcutter', 'datefarm', 'granary', 'armoury', 'spearmaker', 'woodcutter', 'quarry', 'fletcher', 'hovel'];
const TOWN_M = [...TOWN_S, 'datefarm', 'market', 'ironmine', 'blacksmith', 'woodcutter', 'hovel'];
const TOWN_L = [...TOWN_M, 'siegeworks', 'wheatfarm', 'hovel', 'spearmaker', 'fletcher', 'datefarm', 'mercpost'];

const BLUE = {
  id: 'blue-banner',
  tag: 'The story campaign',
  title: 'The Blue Banner',
  blurb: 'A young lord, an abandoned keep and four rival lords across the dunes. Seven battles from the first palm felled to the fall of the Red Keep.',
  missions: [
    {
      id: 'm1', title: 'Sand and Seed', kind: 'Economy', seed: 1201, place: [24, 84], map: 'twin-oases',
      story: [
        'For a generation the oasis keep has stood empty, its well choked with sand and its groves gone wild. Your father’s banner hangs there again, and six families followed it across the desert.',
        'Across the dunes to the north-east, Lord Varzan of the Red Keep watches. For now he only watches. Use the quiet to build.',
      ],
      lords: [{ name: 'Lord Varzan', build: TOWN_S, ai: { base: 'easy', label: 'Watching', prod: 0.5, grace: 1e9, cap: 6, garrison: 0.5, peasants: 3 } }],
      allow: ECON,
      objectives: [
        { id: 'wood', kind: 'build', type: 'woodcutter', n: 2 },
        { id: 'quarry', kind: 'build', type: 'quarry', n: 1 },
        { id: 'dates', kind: 'build', type: 'datefarm', n: 2 },
        { id: 'pop', kind: 'pop', n: 30, phase: 1 },
        { id: 'stock', kind: 'build', type: 'stockpile', n: 2, phase: 1 },
        { id: 'stone', kind: 'res', r: 'stone', n: 150, phase: 1 },
        { id: 'market', kind: 'build', type: 'market', n: 1, bonus: true, by: 10, reward: { res: { gold: 150 } } },
        { id: 'town', kind: 'pop', n: 40, bonus: true, by: 16, reward: { res: { wood: 100, stone: 50 } } },
      ],
      start: { res: { wood: 120, stone: 40, gold: 120, bread: 20, dates: 30 }, idle: 6 },
      events: [
        { when: { t: 7 }, do: [{ say: 'meet' }] },
        { when: { phase: 1 }, do: [{ msg: 'Your steward: The first fields are planted. Now the keep must grow: more people, more storage, and stone for the walls to come.', kind: 'good' }] },
        { when: { month: 5 }, do: [{ msg: 'A nomad caravan stops at your well and leaves gifts: 40 dates and 30 wood.', kind: 'good' }, { grant: { dates: 40, wood: 30 } }] },
        { when: { month: 9 }, do: [{ say: 'walls' }, { msg: 'Lord Varzan’s riders were seen at the edge of your groves. They rode away again — this time.', kind: 'warn' }] },
      ],
      tips: [
        [3, 'Your steward: Place a Woodcutter close to the palms. An idle peasant will take the job.'],
        [35, 'Your steward: A Quarry must stand on the grey rock outcrops. There is one west of the keep.'],
        [80, 'Your steward: Date Groves only grow on the green soil around the oases.'],
        [140, 'Your steward: Each Hovel houses eight more people. A Chapel and a Well keep them happy.'],
        [220, 'Your steward: One stockpile holds 400 goods. A second one, built touching the first, doubles that.'],
      ],
    },
    {
      id: 'm2', title: 'The Highland Pass', kind: 'Defence', seed: 2202, place: [36, 70], map: 'highland-pass',
      story: [
        'Your chimneys were seen. Lord Varzan’s captains are drafting peasants into spearmen, and there is only one way through the rock wall between his land and yours: the pass.',
        'Build a barracks, arm your people and hold the pass. If his raiders cannot get through, they cannot burn your fields.',
      ],
      lords: [{ name: 'Lord Varzan', build: TOWN_S, ai: { base: 'easy', label: 'Raiding', prod: 0.7, first: 4, step: 2, cap: 18, grace: 170, patience: 120, recruitCd: 9, siegeFrom: 99, garrison: 0.5, peasants: 5,
        start: { wood: 60, stone: 30, gold: 80, food: 60, spears: 4, bows: 2 } } }],
      allow: [...ECON, ...ARMS, ...NEW2],
      objectives: [
        { id: 'barracks', kind: 'build', type: 'barracks', n: 1 },
        { id: 'army', kind: 'soldiers', n: 8 },
        { id: 'hold', kind: 'month', n: 18, phase: 1 },
        { id: 'towers', kind: 'build', type: 'tower', n: 2, bonus: true, reward: { troops: { archer: 4 } } },
        { id: 'kills', kind: 'kills', n: 20, bonus: true, reward: { res: { gold: 200 } } },
      ],
      start: { res: { wood: 160, stone: 90, gold: 220, bread: 30, dates: 40, spears: 6, bows: 6 }, idle: 8, build: ['armoury', 'woodcutter', 'datefarm', 'hovel'] },
      events: [
        { when: { t: 10 }, do: [{ say: 'ashes' }] },
        { when: { phase: 1 }, do: [{ msg: 'Your captains are ready. Now hold — his raids will come through the pass until the hot months end.', kind: 'good' }] },
        { when: { month: 7 }, do: [{ attack: 1, units: { spearman: 4 }, note: 'A band of Varzan’s spearmen tests your defences!' }] },
        { when: { month: 12 }, do: [{ msg: 'Riders from the southern wells answer your call: four archers join your garrison.', kind: 'good' }, { troops: { archer: 4 } }] },
      ],
      tips: [
        [3, 'Your steward: Build a Barracks. Spearmen cost a spear and a little gold, archers a bow.'],
        [60, 'Your steward: The pass lies north-east of the keep. A tower and a wall across it will make every archer count.'],
        [130, 'Your steward: A Fletcher turns wood into bows, a Spearmaker into spears. You will need more than you have.'],
      ],
    },
    {
      id: 'm3', title: 'The Dry River', kind: 'Economy & defence', seed: 3303, place: [50, 58], map: 'dry-river',
      story: [
        'Dates alone will not feed an army. Your captains ask for bread, and bread means wheat, a mill and a bakery working without pause.',
        'Across the river, Lord Varzan has found a friend: Emir Kassim, who owes him gold. For now the Emir only builds. Watch the fords.',
      ],
      lords: [
        { name: 'Lord Varzan', build: TOWN_S, ai: { base: 'normal', label: 'Determined', prod: 0.8, first: 6, step: 4, cap: 35, grace: 280, patience: 200, recruitCd: 7, siegeFrom: 3, garrison: 1 } },
        { name: 'Emir Kassim', build: TOWN_S, hold: true, ai: { base: 'easy', label: 'Biding his time', prod: 0.8, first: 6, step: 3, cap: 25, grace: 200, patience: 160, recruitCd: 8, siegeFrom: 99, garrison: 0.5 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...NEW2, ...NEW3],
      objectives: [
        { id: 'farm', kind: 'build', type: 'wheatfarm', n: 1 },
        { id: 'mill', kind: 'build', type: 'mill', n: 1 },
        { id: 'bakery', kind: 'build', type: 'bakery', n: 1 },
        { id: 'bread', kind: 'res', r: 'bread', n: 80, phase: 1 },
        { id: 'army', kind: 'soldiers', n: 14, phase: 1 },
        { id: 'fords', kind: 'build', type: 'tower', n: 3, bonus: true, reward: { res: { stone: 120 } } },
        { id: 'quick', kind: 'res', r: 'bread', n: 80, bonus: true, by: 14, text: 'Store 80 bread by month 14', reward: { troops: { swordsman: 3 } } },
      ],
      start: { res: { wood: 200, stone: 100, gold: 260, dates: 50, bread: 0, spears: 4, bows: 4 }, idle: 8, build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'hovel', 'barracks'] },
      events: [
        { when: { month: 8 }, do: [{ release: 2 }, { msg: 'Emir Kassim has sworn his sword to Varzan. His men will cross the river too.', kind: 'bad' }, { say: 'threat' }] },
        { when: { phase: 1 }, do: [{ msg: 'The ovens are hot. Now fill the granary and raise a garrison worthy of the name.', kind: 'good' }] },
      ],
      tips: [
        [3, 'Your steward: Wheat Farms need green soil — the river banks are full of it. The Mill and Bakery can stand anywhere.'],
        [70, 'Your steward: Bread goes to the granary, wheat and flour to the stockpile. Build more stores if they fill up.'],
        [200, 'Your steward: Three fords cross the river. A tower on our bank at each one watches them all.'],
      ],
    },
    {
      id: 'm4', title: 'Allies of the Well', kind: 'Alliance', seed: 4404, place: [62, 46], map: 'four-wells',
      story: [
        'Sheikha Amira of the eastern wells sends word: Emir Kassim’s men burn her date groves, and Varzan’s gold pays for every torch. She asks for your banner beside hers.',
        'March with her. Break Emir Kassim’s keep, and do not let Amira fall — without her wells, the road east is closed to you.',
      ],
      lords: [
        { name: 'Lord Varzan', build: TOWN_M, army: { spearman: 6, archer: 4 }, ai: { base: 'normal', label: 'Scheming', prod: 0.8, first: 7, step: 4, cap: 35, grace: 420, patience: 260, recruitCd: 7, siegeFrom: 3, garrison: 1 } },
        { name: 'Emir Kassim', build: TOWN_M, army: { spearman: 8, archer: 6 }, focus: 3, ai: { base: 'normal', label: 'Aggressive', prod: 1.0, first: 8, step: 4, cap: 45, grace: 200, patience: 160, recruitCd: 5, siegeFrom: 3, garrison: 1.5 } },
        { name: 'Sheikha Amira', he: 'her', build: TOWN_M, army: { spearman: 6, archer: 6 }, ally: true, color: '#2f9e6a', ai: { base: 'normal', label: 'Allied', prod: 1.0, first: 8, step: 3, cap: 30, grace: 360, patience: 240, recruitCd: 7, siegeFrom: 3, garrison: 1 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...NEW2, ...NEW3, ...NEW4],
      objectives: [
        { id: 'army', kind: 'soldiers', n: 16 },
        { id: 'kassim', kind: 'fall', o: 2, phase: 1 },
        { id: 'amira', kind: 'protect', o: 3 },
        { id: 'fast', kind: 'fall', o: 2, bonus: true, by: 24, text: 'Break Emir Kassim before month 24', reward: { res: { gold: 300 } } },
        { id: 'bread', kind: 'res', r: 'bread', n: 60, bonus: true, reward: { troops: { swordsman: 4 } } },
      ],
      start: { res: { wood: 220, stone: 140, iron: 10, gold: 420, bread: 40, dates: 40, spears: 6, bows: 6 }, idle: 10,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'datefarm', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker'], soldiers: { spearman: 4, archer: 4 } },
      events: [
        { when: { t: 4 }, do: [{ msg: 'Sheikha Amira: “Welcome, friend of the blue banner. Kassim’s keep lies north-west of mine. Strike when you are ready — I will march with you.”', kind: 'good' }] },
        { when: { phase: 1 }, do: [{ focus: [3, 2] }, { march: [3, 2], in: 25 }, { msg: 'Sheikha Amira: “Your men are ready — so are mine. My riders march on Kassim’s keep. Strike with us!”', kind: 'good' }, { banner: 'Amira marches on Emir Kassim' }] },
        { when: { fallen: 2 }, do: [{ say: 'remember' }] },
        { when: { month: 14 }, do: [{ release: 1 }, { msg: 'Lord Varzan is done watching: his armies will march on you and on Amira alike.', kind: 'warn' }] },
      ],
      tips: [
        [3, 'Your steward: Emir Kassim (gold) lies in the north-west, Lord Varzan (red) in the north-east. Amira (green) is the keep in the south-east.'],
        [90, 'Your steward: Rams from a Siege Workshop break walls fast — train four engineers there to crew each one. Archers keep the tower guards busy.'],
      ],
    },
    {
      id: 'm5', title: 'Fire in the Palm Groves', kind: 'Raid', seed: 5505, place: [58, 34], map: 'canyon',
      story: [
        'Varzan’s army marches on bread from his date groves and blades from his workshops. Starve the army by burning what feeds it.',
        'Your war band waits at the southern valley. Strike through the passes, burn his workshops, then get home and hold: he will answer fire with an army.',
      ],
      lords: [{ name: 'Lord Varzan', build: [...TOWN_L, 'well'], army: { spearman: 5, archer: 3 }, hold: true, ai: { base: 'normal', label: 'Entrenched', prod: 1.0, first: 8, step: 5, cap: 40, grace: 360, patience: 240, recruitCd: 4, siegeFrom: 3, garrison: 1.5, peasants: 9,
        start: { wood: 140, stone: 80, gold: 240, food: 140, spears: 10, bows: 8 } } }],
      allow: [...ECON, ...ARMS, ...BREAD, ...NEW2, ...NEW3, ...NEW4, ...NEW5],
      objectives: [
        { id: 'raze', kind: 'raze', n: 10 },
        { id: 'hold', kind: 'month', n: 26, phase: 1 },
        { id: 'swift', kind: 'raze', n: 10, bonus: true, by: 7, text: 'Burn 10 buildings by month 7', reward: { res: { gold: 200 } } },
        { id: 'kills', kind: 'kills', n: 40, bonus: true, reward: { troops: { swordsman: 4 } } },
      ],
      start: { res: { wood: 250, stone: 150, gold: 300, bread: 40, dates: 40, spears: 3, bows: 3 }, idle: 8,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'datefarm', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker'],
        soldiers: { spearman: 8, archer: 6, swordsman: 4 } },
      events: [
        { when: { t: 9 }, do: [{ say: 'ashes' }] },
        { when: { phase: 1 }, do: [{ release: 1 }, { attack: 1, units: { spearman: 6, archer: 5, swordsman: 2 }, note: 'The groves burn — and Varzan answers. His vengeance marches through the canyon!' }] },
      ],
      tips: [
        [3, 'Your steward: His workshops stand outside the red walls, north. Box-select your soldiers and right-click a building to attack it.'],
        [25, 'Your steward: Wood burns, my lord. Keep hacking at a workshop and your men will set it alight; the fire can leap to the houses beside it. His wells put fires out: break them first. Slaves from a mercenary post carry torches and light a building in seconds.'],
        [45, 'Your steward: Killing his workers slows him too. Leave the walls alone: archers on his towers will thin your ranks.'],
      ],
    },
    {
      id: 'm6', title: 'Salt and Treachery', kind: 'Survival', seed: 6606, place: [42, 24], map: 'salt-lake',
      story: [
        'Rashid the Jackal sells his sword to whoever pays best. This spring he pays court to you: his keep stands west of the salt lake, and he swears to guard your flank against Varzan.',
        'Your captains do not trust him. Build walls while the peace lasts — and keep your archers close.',
      ],
      lords: [
        { name: 'Lord Varzan', build: TOWN_M, army: { spearman: 6, archer: 4 }, ai: { base: 'normal', label: 'Patient', prod: 0.9, first: 9, step: 5, cap: 45, grace: 420, patience: 260, recruitCd: 6, siegeFrom: 2, garrison: 1 } },
        { name: 'Rashid the Jackal', build: TOWN_M, army: { spearman: 8, archer: 6 }, ally: true, color: '#8a4fc4', ai: { base: 'normal', label: 'Treacherous', prod: 1.1, first: 7, step: 4, cap: 40, grace: 240, patience: 160, recruitCd: 5, siegeFrom: 2, garrison: 1 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...LATE, ...NEW2, ...NEW3, ...NEW4, ...NEW5, ...NEW6],
      objectives: [
        { id: 'walls', kind: 'build', type: 'tower', n: 4 },
        { id: 'army', kind: 'soldiers', n: 15 },
        { id: 'hold', kind: 'month', n: 30, phase: 1 },
        { id: 'jackal', kind: 'fall', o: 2, bonus: true, text: 'Break the Jackal’s keep', reward: { res: { gold: 300 } } },
        { id: 'pop', kind: 'pop', n: 40, bonus: true, reward: { res: { stone: 150 } } },
      ],
      start: { res: { wood: 260, stone: 200, iron: 10, gold: 320, bread: 60, dates: 40, spears: 8, bows: 8 }, idle: 10,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'quarry', 'datefarm', 'datefarm', 'wheatfarm', 'mill', 'bakery', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker'], soldiers: { spearman: 6, archer: 6 } },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Rashid the Jackal: “Rest easy, young lord. While I stand west of the lake, Varzan will not reach you.”', kind: 'info' }] },
        { when: { month: 14 }, do: [{ team: [2, 1] }, { focus: [2, 0] }, { say: 'threat' }, { msg: 'Treachery! Rashid the Jackal has taken Varzan’s gold. His soldiers turn their spears on you!', kind: 'bad' }, { banner: 'Rashid the Jackal has betrayed you' }] },
        { when: { month: 15 }, do: [{ say: 'defiant' }, { attack: 2, units: { spearman: 6, archer: 4 } }] },
        { when: { month: 22 }, do: [{ msg: 'Sheikha Amira sends what she can spare: six spearmen and a cart of bread.', kind: 'good' }, { troops: { spearman: 6 } }, { grant: { bread: 40 } }] },
      ],
      tips: [
        [3, 'Your steward: Varzan (red) holds the north shore, Rashid (purple) the west. Walls and towers first — something about the Jackal smells wrong.'],
        [150, 'Your steward: If Rashid turns on us, his keep is the nearer one. Rams would bring it down.'],
      ],
    },
    {
      id: 'm7', title: 'The Red Keep', kind: 'Conquest', seed: 7707, place: [72, 14], map: 'four-wells',
      story: [
        'The Jackal’s treachery failed and Varzan has no friends left to buy — only Emir Kassim’s son, who rebuilt his father’s keep with Varzan’s gold.',
        'Sheikha Amira rides with you one last time. Build rams, raise the largest army you can feed, and bring the Red Keep down. The oasis will have one banner, and it will be blue.',
      ],
      lords: [
        { name: 'Lord Varzan', build: TOWN_L, army: { spearman: 14, archer: 12, swordsman: 6 }, keepHp: 5000, ai: { base: 'hard', label: 'Desperate', prod: 1.2, first: 12, step: 6, cap: 80, grace: 360, patience: 220, recruitCd: 4, siegeFrom: 2, garrison: 2 } },
        { name: 'Young Kassim', build: TOWN_M, army: { spearman: 8, archer: 6 }, ai: { base: 'normal', label: 'Vengeful', prod: 1.0, first: 8, step: 4, cap: 40, grace: 300, patience: 200, recruitCd: 6, siegeFrom: 3, garrison: 1 } },
        { name: 'Sheikha Amira', he: 'her', build: TOWN_M, army: { spearman: 8, archer: 8 }, ally: true, color: '#2f9e6a', focus: 1, ai: { base: 'normal', label: 'Allied', prod: 1.1, first: 9, step: 4, cap: 40, grace: 300, patience: 220, recruitCd: 6, siegeFrom: 3, garrison: 1 } },
      ],
      allow: null,
      objectives: [
        { id: 'red', kind: 'fall', o: 1 },
        { id: 'young', kind: 'fall', o: 2, bonus: true, text: 'Break Young Kassim’s keep too', reward: { res: { gold: 200 } } },
        { id: 'amira', kind: 'stands', o: 3, bonus: true, text: 'Sheikha Amira’s keep still stands at the end' },
      ],
      start: { res: { wood: 300, stone: 220, iron: 30, gold: 520, bread: 60, dates: 40, spears: 10, bows: 10, swords: 6 }, idle: 12,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'quarry', 'datefarm', 'datefarm', 'wheatfarm', 'mill', 'bakery', 'hovel', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker', 'siegeworks'],
        soldiers: { spearman: 10, archer: 8, swordsman: 4 } },
      events: [
        { when: { t: 8 }, do: [{ say: 'meet' }] },
        { when: { month: 6 }, do: [{ msg: 'Sheikha Amira: “My riders gather for the Red Keep. At the next new moon we march — be ready to march with us.”', kind: 'good' }] },
        { when: { month: 12 }, do: [{ march: [3, 1], in: 20 }, { banner: 'Amira marches on the Red Keep' }, { msg: 'Sheikha Amira’s army rides for the Red Keep. Strike now, while his walls are busy!', kind: 'warn' }] },
        { when: { fallen: 2 }, do: [{ msg: 'Young Kassim’s keep burns. Varzan stands alone.', kind: 'good' }] },
      ],
      tips: [
        [3, 'Your steward: Rams break gates and walls; archers keep his towers busy. Build them at the Siege Workshop, with engineers trained there to crew them.'],
        [60, 'Your steward: Every month he drafts more men. A strong push soon beats a perfect army late.'],
        [150, 'Your steward: Do not leave the keep bare. He will send his army at you while yours is away.'],
      ],
    },
  ],
};
// ---------- campaigns ----------
// Two campaigns: the story of the Blue Banner, and a history of Persia. CAMPAIGN is the one the campaign screen shows
// (a live binding: switching updates every importer). Mission ids are unique across both.
export const CAMPAIGNS = [BLUE, PERSIA];
const CSEL = 'oasiskeep.campaign.selected';
export let CAMPAIGN = (() => { try { return CAMPAIGNS.find((c) => c.id === localStorage.getItem(CSEL)) || BLUE; } catch (e) { return BLUE; } })();
export function selectCampaign(id) { const c = CAMPAIGNS.find((k) => k.id === id); if (!c) return; CAMPAIGN = c; try { localStorage.setItem(CSEL, id); } catch (e) { /* storage blocked */ } }
export const campaignOf = (m) => CAMPAIGNS.find((c) => c.missions.includes(m)) || CAMPAIGN;
export const missionById = (id) => { for (const c of CAMPAIGNS) { const m = c.missions.find((k) => k.id === id); if (m) return m; } return null; };
// buildings a battle has that the one before it had not (the briefing lists them)
export function newBuildings(m) {
  const ms = campaignOf(m).missions, i = ms.indexOf(m), all = Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].cat && !BUILDINGS[t].house && t !== 'keep' && t !== 'palisade');
  if (i < 1) return []; const prev = ms[i - 1].allow || all; return (m.allow || all).filter((t, k, a) => a.indexOf(t) === k && !prev.includes(t));
}
export const missionIndex = (id) => { const m = missionById(id); return m ? campaignOf(m).missions.indexOf(m) : -1; };
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const battleName = (id) => { const m = missionById(id); return m ? `Battle ${ROMAN[missionIndex(id)]} · ${m.title}` : ''; };
export const fullBattleName = (id) => { const m = missionById(id); return m ? `${campaignOf(m).title} · ${battleName(id)}` : ''; };
export const mainObjectives = (m) => m.objectives.filter((o) => !o.bonus);
export const bonusObjectives = (m) => m.objectives.filter((o) => o.bonus);
const phases = (m) => Math.max(0, ...mainObjectives(m).map((o) => o.phase || 0)) + 1;

// ---------- era names ----------
// A battle can call a building by the name of its age (the chapel is a Fire Temple in Cyrus's day, a Mosque in Shah
// Abbas's). Labels only: the rules are the same. Set when a game starts; a skirmish puts the usual names back.
const LABELS = Object.fromEntries(Object.keys(BUILDINGS).map((t) => [t, BUILDINGS[t].label]));
export function applyNames(m) { for (const t in LABELS) BUILDINGS[t].label = (m && m.names && m.names[t]) || LABELS[t]; }
export const labelIn = (m, t) => (m && m.names && m.names[t]) || LABELS[t] || t;

// ---------- progress (local to this browser, one record per campaign) ----------
const key = (c) => 'oasiskeep.campaign.' + c.id + '.v2';
function load(c){
  try{
    const saved=JSON.parse(localStorage.getItem(key(c))||'{}');
    return {done:scores(c,saved?.done),unlockAll:saved?.unlockAll===true,standard:saved?.standard};
  }catch{return {done:{}};}
}
function saveProgress(c,p){
  try{localStorage.setItem(key(c),JSON.stringify(p));return true;}catch{return false;}
}
const MEM = Object.fromEntries(CAMPAIGNS.map((c) => [c.id, load(c)]));
export function loadProgress() { return MEM[CAMPAIGN.id]; }
export const progress = (c = CAMPAIGN) => MEM[c.id];
export const campaignRecord=()=>career(CAMPAIGNS,MEM);
export const standardId=()=>MEM[BLUE.id].standard||null;
if(!campaignRecord().unlocked.includes(standardId()))MEM[BLUE.id].standard=null;
export function chooseStandard(id){
  if(id!==null&&!campaignRecord().unlocked.includes(id))throw Error('Earn this standard in a campaign first.');
  MEM[BLUE.id].standard=id;
  return saveProgress(BLUE,MEM[BLUE.id]);
}
export const exportRecord=()=>archive(CAMPAIGNS,MEM,standardId());
export function importRecord(text){
  const {merged,wins,improved,standard}=combine(text,CAMPAIGNS,MEM,standardId());
  MEM[BLUE.id].standard=standard;
  let saved=true;
  for(const c of CAMPAIGNS){
    const p=MEM[c.id];p.done=merged[c.id].done;
    if(!saveProgress(c,p))saved=false;
  }
  return {wins,improved,saved};
}
// stars: 1 for winning, +1 for each bonus objective finished (best run kept)
export function markDone(id, secs, stars = 1) {
  const m=missionById(id);
  if(!m||!Number.isFinite(secs)||secs<0||secs>31536000||!Number.isInteger(stars)||stars<1||stars>possibleStars(m))return;
  const c=campaignOf(m),mem=MEM[c.id],previous=campaignRecord().unlocked;
  mem.done[id]=better(mem.done[id],{t:Math.round(secs),stars});
  const saved=saveProgress(c,mem);
  return {saved,earned:campaignRecord().unlocked.filter(h=>!previous.includes(h))};
}
export function resetProgress(){
  const unlockAll=MEM[BLUE.id].unlockAll;
  let saved=true;
  for(const c of CAMPAIGNS){
    MEM[c.id]={done:{},unlockAll};
    if(!saveProgress(c,MEM[c.id]))saved=false;
  }
  return saved;
}
// Options: open every battle, and every building in every battle (kept with the Blue Banner's record)
export const unlockAll = () => !!MEM[BLUE.id].unlockAll;
export function setUnlockAll(on) { MEM[BLUE.id].unlockAll = !!on; saveProgress(BLUE, MEM[BLUE.id]); }
export function unlocked(id) {
  const m = missionById(id); if (!m) return false; const c = campaignOf(m), i = c.missions.indexOf(m), done = MEM[c.id].done;
  if (unlockAll()) return true; for (let k = 0; k < i; k++) if (!done[c.missions[k].id]) return false; return true;
}
export function nextMission(c = CAMPAIGN) { return c.missions.find((m) => !MEM[c.id].done[m.id]) || null; }
export const maxStars=possibleStars;

// ---------- objectives ----------
const name = (type, m) => labelIn(m, type);
const plural = (s, n) => (n === 1 ? s : /y$/.test(s) && !/[aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : s + 's');
const lordOf = (m, o) => (m.lords[o - 1] && m.lords[o - 1].name) || 'the rival lord';
export function objectiveText(o, m) {
  if (o.text) return o.text;
  const by = o.by ? ` by month ${o.by}` : '';
  switch (o.kind) {
    case 'build': return `Build ${o.n > 1 ? o.n + ' ' : /^[AEIOU]/.test(name(o.type, m)) ? 'an ' : 'a '}${plural(name(o.type, m), o.n)}${by}`;
    case 'canals': return `Dig ${o.n} canals (slaves dig them out)${by}`;
    case 'res': return `Store ${o.n} ${o.r}${by}`;
    case 'pop': return `Grow to ${o.n} people${by}`;
    case 'popularity': return `Reach popularity ${o.n}${by}`;
    case 'soldiers': return `Raise ${o.n} soldiers${by}`;
    case 'month': return `Hold the keep until month ${o.n}`;
    case 'raze': return `Burn ${o.n} of ${m ? lordOf(m, 1) : 'Lord Varzan'}’s buildings${by}`;
    case 'kills': return `Slay ${o.n} enemy soldiers${by}`;
    case 'keep': return 'Destroy the Red Keep';
    case 'fall': return `Break ${m ? lordOf(m, o.o) : 'the rival'}’s keep${by}`;
    case 'protect': return `${m ? lordOf(m, o.o) : 'Your ally'}’s keep must not fall`;
    case 'stands': return `${m ? lordOf(m, o.o) : 'Your ally'}’s keep still stands`;
    default: return '';
  }
}
const own = (s, type) => { let n = 0; for (const b of s.buildings.values()) if (b.owner === PLAYER && b.type === type) n += b.cells || 1; return n; }; // a joined yard is as many stockpiles as went into it
const soldiers = (s) => { let n = 0; for (const u of s.units.values()) if (u.owner === PLAYER && u.kind !== 'peasant' && !UNITS[u.kind].siege) n++; return n; };
// current value toward an objective: [have, need]
export function objectiveValue(s, o) {
  const ms = s.mission || {};
  switch (o.kind) {
    case 'build': return [own(s, o.type), o.n];
    case 'canals': { let n = 0; for (const b of s.buildings.values()) if (b.owner === PLAYER && b.type === 'canal' && b.dug >= 1) n++; return [n, o.n]; }
    case 'res': return [Math.floor(s.res[o.r] || 0), o.n];
    case 'pop': return [population(s), o.n];
    case 'popularity': return [Math.round(s.pop.popularity), o.n];
    case 'soldiers': return [soldiers(s), o.n];
    case 'month': return [s.month + 1, o.n];
    case 'raze': return [ms.razed || 0, o.n];
    case 'kills': return [ms.kills || 0, o.n];
    case 'keep': return [s.buildings.has(s.keepId[1]) ? 0 : 1, 1];
    case 'fall': return [s.buildings.has(s.keepId[o.o]) ? 0 : 1, 1];
    case 'protect': case 'stands': return [s.buildings.has(s.keepId[o.o]) ? 1 : 0, 1];
    default: return [0, 1];
  }
}
// objectives on show right now: the current phase's, everything done before, and the bonus goals
export function visibleObjectives(s, m) {
  const ms = s.mission; if (!ms) return [];
  return m.objectives.filter((o) => o.bonus || (o.phase || 0) <= ms.phase);
}

// ---------- setup ----------
export function registerAI(m, i) { // each lord of a mission becomes a difficulty entry of its own (hidden from the skirmish picker)
  const L = m.lords[i], id = `campaign-${m.id}-${i + 1}`, base = DIFFICULTIES[L.ai.base] || DIFFICULTIES.normal;
  DIFFICULTIES[id] = { ...base, ...L.ai, id, label: L.ai.label || base.label, campaign: true, start: { ...base.start, ...(L.ai.start || {}) }, player: {} };
  return id;
}
// first free site for a building, searching outward from the keep (keeps the campfire square clear)
function siteNear(s, type) {
  const def = BUILDINGS[type], P = s.lords[PLAYER], cx = P.x + 1, cy = P.y + 1, fire = s.campfire;
  for (let r = 4; r <= 26; r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue; // ring only
    if (x < 1 || y < 1 || x + def.w >= MAP_W - 1 || y + def.h >= MAP_H - 1) continue;
    if (fire && fire.x >= x - 2 && fire.x <= x + def.w + 1 && fire.y >= y - 2 && fire.y <= y + def.h + 1) continue;
    if (x < P.x + 5 && x + def.w > P.x - 2 && y < P.y + 5 && y + def.h > P.y - 2) continue; // keep the Ark Citadel's 7x7 plot clear
    // stay on our side: nearer our keep than any other
    if (s.lords.some((L) => L.owner !== PLAYER && Math.hypot(x - L.x, y - L.y) < Math.hypot(x - P.x, y - P.y) + 2)) continue;
    if (canPlace(s, type, x, y, -1).ok) return [x, y];
  }
  return null;
}
export function createMissionGame(m,{replay=false,all=unlockAll(),dunes,veins,beasts,balance}={}) {
  useRules(balance===false?15:17); // the lords below copy today's difficulties. Missions hand out goods and set times of their own, so they keep the richer economy from before roster 18
  if(!replay)selectCampaign(campaignOf(m).id);
  applyNames(m);
  const diffs = m.lords.map((_, i) => registerAI(m, i));
  const teams = [0, ...m.lords.map((L) => (L.ally ? 0 : 1))];
  const names = [null, ...m.lords.map((L) => L.name)];
  const s = newGame(m.seed, diffs, { map: m.map, teams, names, dunes, veins, beasts, balance, mission: true });
  s.colors = m.lords.some((L) => L.color) ? [null, ...m.lords.map((L) => L.color || null)] : null;
  m.lords.forEach((L, i) => { const ai = s.ais[i + 1]; if (!ai) return; if (L.hold) ai.hold = true; if (L.focus !== undefined) ai.focus = L.focus; if (L.build || L.army) prebuild(s, i + 1, L.build, L.army); if (L.keepHp) { const k = s.buildings.get(s.keepId[i + 1]); if (k) { k.hp = k.maxHp = L.keepHp; } } });
  const st = m.start || {};
  s.res = { ...START_RES, ...Object.fromEntries(Object.keys(START_RES).map((k) => [k, 0])), ...st.res };
  if (st.idle) s.pop.idle = st.idle;
  s.allow = m.allow && !all ? new Set(m.allow) : null;
  for (const type of st.build || []) { const p = siteNear(s, type); if (p) placeBuilding(s, type, p[0], p[1], PLAYER, { free: true }); }
  if (st.soldiers) { let i = 0; for (const kind in st.soldiers) grantSoldiers(s, kind, st.soldiers[kind], s.campfire.x + 3 + (i++) * 2, s.campfire.y - 1); }
  s.mission = { id: m.id, phase: 0, done: {}, failed: {}, razed: 0, kills: 0, tip: 0, fired: {}, announced: false, say: [], stars: 1 };
  s.messages.length = 0; s.events.length = 0;
  return s;
}

// ---------- events ----------
function act(s, m, a) {
  const ms = s.mission;
  if (a.msg) pushMsg(s, a.msg, a.kind || 'info');
  if (a.banner) emit(s, { type: 'story', text: a.banner });
  if (a.say) ms.say.push(a.say);
  if (a.grant) for (const r in a.grant) s.res[r] = (s.res[r] || 0) + a.grant[r];
  if (a.troops) { let i = 0; for (const kind in a.troops) grantSoldiers(s, kind, a.troops[kind], s.campfire.x - 3 + (i++) * 2, s.campfire.y + 1); }
  if (a.release !== undefined) { const ai = s.ais[a.release]; if (ai) { ai.hold = false; ai.lastAttackT = s.time; } }
  if (a.hold !== undefined) { const ai = s.ais[a.hold]; if (ai) ai.hold = true; }
  if (a.focus) { const ai = s.ais[a.focus[0]]; if (ai) ai.focus = a.focus[1]; }
  if (a.march) { // a lord sends the army he has at home right away
    const [o, t] = a.march, ai = s.ais[o];
    if (ai && !ai.campaign && s.buildings.has(s.keepId[t])) { ai.hold = false; ai.focus = t; ai.target = t; ai.status = 'massing'; ai.massingAt = s.time + (a.in || 10); }
  }
  if (a.weaken) { const [o, f] = a.weaken, k = s.buildings.get(s.keepId[o]); if (k) { k.maxHp = Math.round(k.maxHp * f); k.hp = Math.min(k.hp, k.maxHp); } } // his walls lose their strength
  if (a.color) { const [o, c] = a.color; if (!s.colors) s.colors = s.lords.map(() => null); s.colors[o] = c; } // a lord who changed sides flies new colours
  if (a.team) { // a lord changes sides
    const [o, t] = a.team; s.team[o] = t;
    for (const u of s.units.values()) if (u.owner === o && u.wave) { u.wave = 0; } // his armies in the field forget their old orders
    const ai = s.ais[o]; if (ai) { ai.campaign = null; ai.status = 'building'; ai.target = PLAYER; }
  }
  if (a.attack !== undefined) { // a scripted army: drafted at his gate and sent at once (at you unless a target is given)
    const o = a.attack, ai = s.ais[o], lm = lordMil(s, o), k = s.buildings.get(s.keepId[o]);
    if (ai && lm && k) {
      const ids = [], from = { x: Math.floor(lm.spawn.x), y: Math.floor(lm.spawn.y), w: 1, h: 1, owner: o };
      for (const kind in a.units) for (let i = 0; i < a.units[kind]; i++) ids.push(enemySpawn(s, kind, from).id);
      marchArmy(s, ids, ++ai.attacks, o, a.target ?? PLAYER);
      if (a.note) pushMsg(s, a.note, 'bad');
      emit(s, { type: 'wave', number: ai.attacks, owner: o });
    }
  }
}
function fire(s, m, ev, i) { if (s.mission.fired[i]) return; s.mission.fired[i] = true; for (const a of ev.do) act(s, m, a); }
function checkEvents(s, m) {
  const ms = s.mission;
  (m.events || []).forEach((ev, i) => {
    if (ms.fired[i]) return;
    const w = ev.when;
    if ((w.t !== undefined && s.time >= w.t) || (w.month !== undefined && s.month + 1 >= w.month) || (w.phase !== undefined && ms.phase >= w.phase)
      || (w.done && ms.done[w.done]) || (w.razed !== undefined && ms.razed >= w.razed) || (w.fallen !== undefined && !s.buildings.has(s.keepId[w.fallen]))) fire(s, m, ev, i);
  });
}
function reward(s, o) {
  const r = o.reward; if (!r) return;
  if (r.res) { for (const k in r.res) s.res[k] = (s.res[k] || 0) + r.res[k]; pushMsg(s, `Reward: ${Object.entries(r.res).map(([k, v]) => `${v} ${k}`).join(', ')}.`, 'good'); }
  if (r.troops) { let i = 0; for (const kind in r.troops) grantSoldiers(s, kind, r.troops[kind], s.campfire.x + 2 + (i++) * 2, s.campfire.y + 2); pushMsg(s, `Reward: ${Object.entries(r.troops).map(([k, v]) => `${v} ${UNITS[k].label.toLowerCase()}${v > 1 ? 's' : ''}`).join(', ')} join you.`, 'good'); }
}

// ---------- per frame ----------
const FIGHT = new Set(['month', 'kills', 'raze', 'soldiers']);
// Check once per simulation tick, independent of display refresh rate.
export function tickMission(s) {
  const ms = s.mission; if (!ms) return [];
  const m = missionById(ms.id); if (!m) return [];
  if (!ms.announced) { ms.announced = true; pushMsg(s, `${m.title}: ${visibleObjectives(s, m).filter((o) => !o.bonus).map((o) => objectiveText(o, m)).join(' · ')}`, 'info'); }
  while (m.tips && ms.tip < m.tips.length && s.time >= m.tips[ms.tip][0]) pushMsg(s, m.tips[ms.tip++][1], 'info');
  if (s.over) return [];
  checkEvents(s, m);
  const fresh = [], month = s.month + 1, noFoes = !foesOf(s, PLAYER).length;
  for (const o of m.objectives) {
    if (ms.done[o.id] || ms.failed[o.id]) continue;
    if (!o.bonus && (o.phase || 0) > ms.phase) continue;
    let [have, need] = objectiveValue(s, o);
    if (noFoes && FIGHT.has(o.kind)) have = need; // nobody left to fight: holding out and slaying are done
    if (o.kind === 'protect') { if (have < need) { ms.failed[o.id] = true; s.over = 'lose'; s.loseWhy = `${lordOf(m, o.o)} has fallen — and with ${m.lords[o.o - 1] && m.lords[o.o - 1].he || 'that ally'}, your cause.`; pushMsg(s, s.loseWhy, 'bad'); return fresh; } continue; }
    if (o.kind === 'stands') continue; // judged at the end
    if (o.bonus && o.by && month > o.by) { ms.failed[o.id] = true; pushMsg(s, `Side goal missed: ${objectiveText(o, m)}`, 'warn'); continue; }
    if (have >= need) {
      ms.done[o.id] = true; fresh.push(o);
      pushMsg(s, `${o.bonus ? 'Side goal' : 'Objective'} complete: ${objectiveText(o, m)}`, 'good');
      if (o.bonus) { ms.stars++; emit(s, { type: 'story', text: `★ ${objectiveText(o, m)}` }); }
      reward(s, o);
    }
  }
  // the phase is over when all its main objectives are done (protect/stands objectives never block)
  const open = mainObjectives(m).filter((o) => (o.phase || 0) === ms.phase && o.kind !== 'protect' && !ms.done[o.id]);
  if (!open.length) {
    if (ms.phase + 1 >= phases(m)) {
      for (const o of bonusObjectives(m)) if (o.kind === 'stands' && !ms.failed[o.id] && objectiveValue(s, o)[0]) { ms.done[o.id] = true; ms.stars++; }
      s.over = 'win'; pushMsg(s, `${m.title} — battle won!`, 'good');
    } else {
      ms.phase++;
      const now = mainObjectives(m).filter((o) => (o.phase || 0) === ms.phase);
      pushMsg(s, `New orders: ${now.map((o) => objectiveText(o, m)).join(' · ')}`, 'warn');
      emit(s, { type: 'story', text: 'New orders' });
    }
  }
  return fresh;
}
// the next line a lord should speak (main.js plays it when nobody is talking)
export function nextLine(s) { const ms = s.mission; return ms && ms.say.length ? ms.say.shift() : null; }
