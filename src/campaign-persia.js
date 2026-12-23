// Campaign: "King of Kings" — eight battles from Persian history, from Cyrus the Great to Shah Abbas.
// Same data shape as the Blue Banner campaign (see campaign.js). Extra fields: year (shown in the briefing), history
// (what really happened, shown under the story), names (era names for buildings in this battle), map (where the battle
// sits on the campaign map of the Near East, in that map's 0–100 coordinates).
//
// The battles follow the sources loosely: the shape of each one (a defection, a diverted river, a held pass, a camel
// train of arrows, a quarrel over spoils) is history, the numbers and the timings are a game's.

const ECON = ['wall', 'tower', 'watchtower', 'gatehouse', 'stairs', 'stockpile', 'woodcutter', 'quarry', 'granary', 'datefarm', 'hovel', 'chapel', 'well', 'market'];
const BREAD = ['wheatfarm', 'mill', 'bakery', 'goatfarm'];
const ARMS = ['barracks', 'armoury', 'fletcher', 'spearmaker', 'tannery'];
const WATER = ['canal', 'bridge', 'fishinghut', 'garden'];
const IRON = ['camelyard', 'ironmine', 'blacksmith', 'mercpost'];
const SIEGE = ['siegeworks', 'greatgate', 'pitch', 'killingpit', 'bastion'];
const HORSE = ['stables'];
// the towns rival lords already rule when a battle begins
const TOWN_S = ['stockpile', 'woodcutter', 'datefarm', 'granary', 'armoury', 'spearmaker', 'woodcutter', 'quarry', 'fletcher', 'hovel'];
const TOWN_M = [...TOWN_S, 'datefarm', 'market', 'ironmine', 'blacksmith', 'woodcutter', 'hovel'];
const TOWN_L = [...TOWN_M, 'siegeworks', 'wheatfarm', 'hovel', 'spearmaker', 'fletcher', 'datefarm', 'mercpost'];
// before Islam the chapel is a Zoroastrian fire temple; after, a mosque
const ANCIENT = { chapel: 'Fire Temple', cathedral: 'Great Fire Temple' };
const ISLAMIC = { chapel: 'Mosque', cathedral: 'Friday Mosque' };

export const PERSIA = {
  id: 'persia',
  title: 'King of Kings',
  blurb: 'Two thousand years of Persia in eight battles: Cyrus rises against the Medes, Babylon falls, Alexander is held at the Persian Gate, Rome is broken at Carrhae and Edessa, and Shah Abbas builds Isfahan.',
  tag: 'A history of Persia · harder',
  missions: [
    {
      id: 'p1', title: 'The Shepherd King', year: '550 BC', kind: 'Rebellion', seed: 8101, place: [64, 71], map: 'canyon', names: ANCIENT,
      story: [
        'Anshan is a small kingdom in the hills of Pars, and its young king pays tribute to his grandfather Astyages, King of the Medes. This year Cyrus will not pay.',
        'Raise a town in the valley and arm your Persians. Astyages has sent his general Harpagus against you, but Harpagus has old reasons to hate his king. Be strong enough that he dares to choose.',
      ],
      history: 'Herodotus tells that Astyages once ordered Harpagus to kill the infant Cyrus, and punished him cruelly when he learned the child had been spared. When the Median army marched on Cyrus near Pasargadae, around 550 BC, it mutinied, and Astyages was handed over to the Persians. The Medes became the first people of a new empire.',
      lords: [
        { name: 'King Astyages', build: TOWN_S, army: { spearman: 2, archer: 2 }, keepHp: 1000, ai: { ancient: true, base: 'easy', label: 'Proud', prod: 0.65, first: 5, step: 3, cap: 16, grace: 420, patience: 200, recruitCd: 9, siegeFrom: 99, garrison: 0.5 } },
        { name: 'Harpagus the Mede', note: 'Commands the Median army in the west. Nobody knows whose side he is on.', build: TOWN_S, army: { spearman: 5, archer: 4 }, hold: true, ai: { ancient: true, base: 'easy', label: 'Wavering', prod: 0.8, first: 6, step: 3, cap: 22, grace: 1e9, patience: 200, recruitCd: 8, siegeFrom: 99, garrison: 0.5 } },
      ],
      allow: [...ECON, ...ARMS],
      objectives: [
        { id: 'wood', kind: 'build', type: 'woodcutter', n: 2 },
        { id: 'dates', kind: 'build', type: 'datefarm', n: 2 },
        { id: 'barracks', kind: 'build', type: 'barracks', n: 1 },
        { id: 'army', kind: 'soldiers', n: 10 },
        { id: 'astyages', kind: 'fall', o: 1, phase: 1 },
        { id: 'temple', kind: 'build', type: 'chapel', n: 1, bonus: true, by: 8, reward: { res: { gold: 120 } } },
        { id: 'pop', kind: 'pop', n: 40, bonus: true, reward: { troops: { archer: 4 } } },
      ],
      start: { res: { wood: 160, stone: 60, gold: 160, bread: 20, dates: 40, spears: 4, bows: 4 }, idle: 8 },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Your counsellor: The Medes keep two camps in these valleys. The King’s in the north, his general Harpagus in the west. Harpagus has not moved. He is waiting to see what you are.', kind: 'info' }] },
        { when: { month: 7 }, do: [{ attack: 1, units: { spearman: 4, archer: 2 }, note: 'Astyages has lost patience with his grandson. His spearmen are coming through the passes!' }] },
        { when: { phase: 1 }, do: [{ team: [2, 0] }, { color: [2, '#2f9e6a'] }, { focus: [2, 1] }, { march: [2, 1], in: 30 }, { banner: 'Harpagus goes over to Cyrus' }, { troops: { swordsman: 6 } }, { msg: 'Harpagus: “Thirty years I have waited for this. My Medes are yours, King of Anshan: six of my swordsmen join you now, the rest march with me on Astyages.”', kind: 'good' }] },
        { when: { month: 12 }, do: [{ msg: 'Shepherds from the hills of Pars come down to fight for their king. Six spearmen join you.', kind: 'good' }, { troops: { spearman: 6 } }] },
      ],
      tips: [
        [3, 'Your counsellor: Woodcutters by the palms, Date Groves on the green soil by the water. Idle people take the work.'],
        [60, 'Your counsellor: A Barracks turns idle people into soldiers. Spearmen need spears, archers need bows. The Armoury keeps them.'],
        [110, 'Your counsellor: Arrows do nothing to a keep. Spearmen and swordsmen must hack at its walls, so bring plenty.'],
        [150, 'Your counsellor: In these days the chapel is a Fire Temple, where the sacred flame of Ahura Mazda burns. It keeps your people content.'],
      ],
    },
    {
      id: 'p2', title: 'The River Gate', year: '539 BC', kind: 'Siege', seed: 8202, place: [25, 52], map: 'dry-river', names: ANCIENT,
      story: [
        'Babylon is the greatest city in the world. Its walls are so thick that chariots race along the top, and its king, Nabonidus, has quarrelled with his own priests. But the Euphrates runs straight through the city.',
        'Dig canals, draw off the river and build engines. When the water falls, your men can wade in under the walls.',
      ],
      history: 'Herodotus writes that Cyrus diverted the Euphrates into a basin, and his men entered Babylon along the riverbed while the city feasted. The Cyrus Cylinder tells it differently: Babylon opened its gates without a battle and Cyrus entered in peace. Either way, in October 539 BC the oldest great city of the world became Persian, and Cyrus let the peoples Babylon had exiled go home.',
      lords: [
        { name: 'Nabonidus of Babylon', build: [...TOWN_M, 'well', 'market'], army: { spearman: 8, archer: 6, swordsman: 2 }, hold: true, keepHp: 3000,
          ai: { ancient: true, base: 'normal', label: 'Behind his walls', prod: 0.8, first: 8, step: 4, cap: 34, grace: 420, patience: 260, recruitCd: 6, siegeFrom: 99, garrison: 2 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...WATER, 'siegeworks', 'mercpost'],
      objectives: [
        { id: 'canals', kind: 'canals', n: 8 },
        { id: 'works', kind: 'build', type: 'siegeworks', n: 1 },
        { id: 'army', kind: 'soldiers', n: 14 },
        { id: 'babylon', kind: 'fall', o: 1, phase: 1 },
        { id: 'swift', kind: 'fall', o: 1, bonus: true, by: 24, text: 'Take Babylon before month 24', reward: { res: { gold: 300 } } },
        { id: 'bread', kind: 'res', r: 'bread', n: 60, bonus: true, reward: { troops: { swordsman: 3 } } },
      ],
      start: { res: { wood: 260, stone: 120, gold: 320, bread: 40, dates: 40, spears: 8, bows: 8 }, idle: 10,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'datefarm', 'hovel', 'barracks'], soldiers: { spearman: 6, archer: 6 } },
      events: [
        { when: { t: 8 }, do: [{ msg: 'Your counsellor: Babylon lies across the river. Draw canals from the water near our camp. Every channel we dig lowers the river at the city.', kind: 'info' }] },
        { when: { done: 'canals' }, do: [{ banner: 'The Euphrates falls' }, { weaken: [1, 0.6] }, { msg: 'The river sinks to the height of a man’s thigh. Your scouts can wade under the city’s water gates. Six swordsmen are ready to go in first.', kind: 'good' }, { troops: { swordsman: 6 } }] },
        { when: { month: 14 }, do: [{ release: 1 }, { attack: 1, units: { spearman: 6, archer: 3 }, note: 'Nabonidus has seen your trenches. His soldiers come out to fight before the river falls!' }] },
        { when: { phase: 1 }, do: [{ msg: 'Babylonian priests send word in secret: many in the city will not fight for Nabonidus.', kind: 'good' }] },
      ],
      tips: [
        [3, 'Your counsellor: Stake out an Irrigation Canal from open water, dragged like a wall. Slaves hired at the Mercenary Post dig it out. Only dug canals lower the river.'],
        [90, 'Your counsellor: A Siege Workshop builds rams. Train engineers there to crew them. Archers keep the towers busy while the rams work.'],
      ],
    },
    {
      id: 'p3', title: 'The Liar Kings', year: '521 BC', kind: 'Conquest', seed: 8303, place: [37, 40], lab: 'up', map: 'four-wells', names: ANCIENT,
      story: [
        'Cambyses is dead, a usurper has been killed, and Darius sits on the throne. Nobody in the provinces believes he will stay there. In Babylon, in Media and in Pars itself, men stand up and call themselves king.',
        'Three of them hold the wells around you. Break them one by one, before they learn to fight as one.',
      ],
      history: 'On the cliff at Behistun, high above the road from Babylon to Ecbatana, Darius had his victory carved in three languages: in one year he fought nineteen battles and captured nine kings, each of whom he calls a liar. Nidintu-Bel claimed Babylon, Fravartish claimed Media and Vahyazdata claimed Persia itself. All three were defeated in 522–521 BC.',
      lords: [
        { name: 'Nidintu-Bel of Babylon', build: TOWN_S, army: { spearman: 4, archer: 3 }, ai: { ancient: true, base: 'normal', label: 'Pretender', prod: 0.75, first: 6, step: 4, cap: 30, grace: 360, patience: 240, recruitCd: 7, siegeFrom: 4, garrison: 1 } },
        { name: 'Fravartish of Media', build: TOWN_M, army: { spearman: 5, archer: 4 }, hold: true, ai: { ancient: true, base: 'normal', label: 'Pretender', prod: 0.8, first: 6, step: 4, cap: 32, grace: 420, patience: 260, recruitCd: 7, siegeFrom: 4, garrison: 1 } },
        { name: 'Vahyazdata of Pars', build: TOWN_S, army: { spearman: 3, archer: 3 }, hold: true, ai: { ancient: true, base: 'easy', label: 'Pretender', prod: 0.75, first: 5, step: 3, cap: 24, grace: 420, patience: 260, recruitCd: 8, siegeFrom: 99, garrison: 1 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...WATER, ...SIEGE, ...IRON],
      objectives: [
        { id: 'army', kind: 'soldiers', n: 16 },
        { id: 'babylon', kind: 'fall', o: 1, phase: 1 },
        { id: 'media', kind: 'fall', o: 2, phase: 2 },
        { id: 'pars', kind: 'fall', o: 3, bonus: true, text: 'Break Vahyazdata too: no liar king left', reward: { res: { gold: 250 } } },
        { id: 'fast', kind: 'fall', o: 1, bonus: true, by: 16, text: 'Break Nidintu-Bel before month 16', reward: { troops: { swordsman: 4 } } },
      ],
      start: { res: { wood: 240, stone: 160, iron: 10, gold: 380, bread: 40, dates: 40, spears: 8, bows: 8 }, idle: 10,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'datefarm', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker'], soldiers: { spearman: 6, archer: 4, swordsman: 2 } },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Your counsellor: Three liars, three wells. Nidintu-Bel is the boldest. He will come for you first.', kind: 'info' }] },
        { when: { phase: 1 }, do: [{ release: 2 }, { msg: 'Fravartish of Media has heard that you are marching. He calls his riders in.', kind: 'warn' }] },
        { when: { fallen: 1 }, do: [{ msg: 'Nidintu-Bel is taken. On the rock at Behistun the masons cut his name and his lie.', kind: 'good' }] },
        { when: { month: 20 }, do: [{ release: 3 }, { msg: 'Vahyazdata of Pars, who says he is the true son of Cyrus, sends his men against you.', kind: 'warn' }] },
      ],
      tips: [
        [3, 'Your counsellor: The Medes are the strongest of them. Leave Fravartish for last, unless he comes to you.'],
        [90, 'Your counsellor: Rams from a Siege Workshop break gates. Do not leave the keep bare while the army is away.'],
      ],
    },
    {
      id: 'p4', title: 'The Persian Gate', year: '330 BC', kind: 'Last stand', seed: 8404, place: [42, 66], map: 'highland-pass', names: ANCIENT,
      story: [
        'Darius III has fled, and Alexander of Macedon marches on Persepolis. He has sent Parmenion with the baggage along the long Royal Road and takes the short way himself, through a narrow gorge the Persians call the Gate.',
        'You are Ariobarzanes, satrap of Persis. Your sister Youtab fights beside you. Wall the Gate, fill the cliffs with archers and hold until the snow closes the passes. Every month you hold is a month Persepolis can prepare.',
      ],
      history: 'In the winter of 331–330 BC, Ariobarzanes trapped Alexander’s column in the gorge and threw it back with heavy losses. He held the pass for about a month. Then prisoners, or a local shepherd, showed the Macedonians a mountain path around the Gate. Attacked from front and rear, the defenders died almost to a man. Alexander took Persepolis soon after, and a few months later, in the spring of 330 BC, its palaces burned.',
      lords: [
        { name: 'Alexander of Macedon', note: 'His assaults come through the Gate in waves, months apart. Count the months.', build: TOWN_L, army: { spearman: 10, archer: 8, swordsman: 6 }, keepHp: 6000, hold: true,
          ai: { ancient: true, base: 'hard', label: 'Unstoppable', prod: 1.2, first: 8, step: 5, cap: 70, grace: 240, patience: 180, recruitCd: 4, siegeFrom: 3, garrison: 1.5 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...SIEGE, ...IRON],
      objectives: [
        { id: 'towers', kind: 'build', type: 'tower', n: 3 },
        { id: 'army', kind: 'soldiers', n: 14 },
        { id: 'hold', kind: 'month', n: 24, phase: 1 },
        { id: 'slain', kind: 'kills', n: 60, bonus: true, reward: { res: { gold: 250 } } },
        { id: 'pitch', kind: 'build', type: 'pitch', n: 4, bonus: true, by: 8, text: 'Dig 4 pitch trenches in the Gate by month 8', reward: { troops: { archer: 4 } } },
      ],
      start: { res: { wood: 260, stone: 220, iron: 10, gold: 300, bread: 60, dates: 40, spears: 8, bows: 12 }, idle: 10,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'quarry', 'datefarm', 'datefarm', 'hovel', 'hovel', 'barracks', 'fletcher'], soldiers: { archer: 8, spearman: 4 } },
      events: [
        { when: { t: 8 }, do: [{ msg: 'Youtab: “The Gate is north-east of us, brother. A wall across it and towers on either side, and they will have to climb over their own dead.”', kind: 'info' }] },
        { when: { month: 6 }, do: [{ attack: 1, units: { spearman: 6, archer: 3 }, note: 'The Macedonian vanguard marches into the Gate!' }] },
        { when: { month: 10 }, do: [{ attack: 1, units: { spearman: 6, swordsman: 3, archer: 4 }, note: 'Alexander throws his phalanx at the Gate again.' }] },
        { when: { month: 15 }, do: [{ banner: 'A shepherd shows them the mountain path' }, { msg: 'A shepherd has led Macedonians around the mountain. They will come at you from the southern sands as well as through the Gate!', kind: 'bad' }, { attack: 1, units: { swordsman: 6, spearman: 4 } }] },
        { when: { month: 19 }, do: [{ attack: 1, units: { spearman: 8, swordsman: 4, archer: 6 }, note: 'Alexander himself leads the assault!' }] },
        { when: { month: 22 }, do: [{ attack: 1, units: { spearman: 6, swordsman: 4, archer: 3 }, note: 'One last push. Hold two more months and the snows will close the passes!' }] },
      ],
      tips: [
        [3, 'Your counsellor: The pass lies north-east of the keep. Build towers on both sides of it and a wall between them.'],
        [70, 'Your counsellor: Pitch trenches set on fire by your archers burn everyone who crosses them.'],
        [200, 'Your counsellor: There is a long road through the southern sands. Do not forget it.'],
      ],
    },
    {
      id: 'p5', title: 'The Sands of Carrhae', year: '53 BC', kind: 'Field battle', seed: 8505, place: [12, 35], via: [20, 64], map: 'twin-oases', names: ANCIENT,
      story: [
        'Marcus Licinius Crassus, the richest man in Rome, wants a war to match Caesar’s and Pompey’s. He has crossed the Euphrates with seven legions and no cavalry worth the name.',
        'You are Surena, general of the Parthian king. Your horse archers ride faster than any legion marches. Let the Romans come into the open desert, and do not let them close.',
      ],
      history: 'Near Carrhae in 53 BC, Surena met Crassus with about ten thousand horsemen: heavy cataphracts and mounted archers. A camel train of fresh arrows kept the archers shooting while the legions stood in square, unable to close. Crassus was killed in a parley the next day, and Rome lost thousands of men and its eagles. It was one of the worst defeats in Roman history.',
      lords: [
        { name: 'Crassus of Rome', build: TOWN_S, army: { spearman: 6, swordsman: 6, archer: 2 }, keepHp: 3000,
          ai: { ancient: true, base: 'normal', label: 'Greedy for glory', prod: 1.0, first: 6, step: 4, cap: 50, grace: 200, patience: 160, recruitCd: 5, siegeFrom: 3, garrison: 1 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...HORSE, ...IRON, 'siegeworks'],
      objectives: [
        { id: 'legions', kind: 'kills', n: 40 },
        { id: 'camp', kind: 'fall', o: 1, phase: 1 },
        { id: 'stables', kind: 'build', type: 'stables', n: 1, bonus: true, by: 10, reward: { troops: { horsearcher: 4 } } },
        { id: 'many', kind: 'kills', n: 90, bonus: true, text: 'Slay 90 Romans', reward: { res: { gold: 300 } } },
      ],
      start: { res: { wood: 220, stone: 120, gold: 360, bread: 40, dates: 40, bows: 10, spears: 4 }, idle: 10,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'datefarm', 'hovel', 'hovel', 'barracks', 'fletcher'], soldiers: { horsearcher: 14, spearman: 4 } },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Surena: “Horse archers shoot and ride away. Never let them stand still for the legionaries to catch.”', kind: 'info' }] },
        { when: { month: 3 }, do: [{ attack: 1, units: { swordsman: 10, spearman: 8 }, note: 'The legions march out in a hollow square, shields locked.' }] },
        { when: { month: 6 }, do: [{ banner: 'The camel train arrives' }, { msg: 'A thousand camels come in from the east, loaded with arrows. Your archers will not run dry.', kind: 'good' }, { grant: { bows: 20 } }, { troops: { horsearcher: 6 } }] },
        { when: { month: 9 }, do: [{ attack: 1, units: { swordsman: 10, spearman: 6, archer: 4 }, note: 'Publius Crassus leads a charge to break your archers!' }] },
        { when: { phase: 1 }, do: [{ msg: 'The legions are broken. Crassus has pulled back into his camp. Take it.', kind: 'good' }] },
      ],
      tips: [
        [3, 'Your counsellor: Your Horse Archers outrun every Roman. Box-select them and right-click the enemy to shoot; pull back when the swordsmen get close.'],
        [100, 'Your counsellor: The Royal Stables train more Horse Archers.'],
      ],
    },
    {
      id: 'p6', title: 'The Captive Emperor', year: 'AD 260', kind: 'Siege', seed: 8606, place: [14, 17], map: 'salt-lake', names: ANCIENT,
      story: [
        'Shapur, King of Kings of Iran and non-Iran, has humbled Rome twice. Now Emperor Valerian himself has come east with a great army and shut himself up in Edessa while plague thins his legions.',
        'Build engines and an army that can break a Roman city. West of the lake, Odaenathus, lord of Palmyra, is watching to see who wins.',
      ],
      history: 'In AD 260, near Edessa, Shapur I defeated the Roman army and took Emperor Valerian prisoner: the only Roman emperor ever captured by a foreign enemy. He was never released. Shapur had his triumphs carved in the rock at Naqsh-e Rostam: the mounted king holds Valerian by the wrist while an earlier emperor, Philip the Arab, kneels before him. On the way home, Odaenathus of Palmyra harassed the Persian army and took part of its spoils.',
      lords: [
        { name: 'Emperor Valerian', build: [...TOWN_L, 'well'], army: { spearman: 10, swordsman: 8, archer: 8 }, keepHp: 5000, hold: true,
          ai: { ancient: true, base: 'normal', label: 'Besieged', prod: 1.0, first: 8, step: 4, cap: 55, grace: 300, patience: 200, recruitCd: 5, siegeFrom: 3, garrison: 2 } },
        { name: 'Odaenathus of Palmyra', build: TOWN_M, army: { spearman: 6, archer: 6 }, hold: true,
          ai: { ancient: true, base: 'normal', label: 'Watching', prod: 0.9, first: 6, step: 4, cap: 35, grace: 340, patience: 200, recruitCd: 6, siegeFrom: 3, garrison: 1 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...WATER, ...SIEGE, ...IRON, ...HORSE],
      objectives: [
        { id: 'works', kind: 'build', type: 'siegeworks', n: 1 },
        { id: 'army', kind: 'soldiers', n: 22 },
        { id: 'edessa', kind: 'fall', o: 1, phase: 1 },
        { id: 'palmyra', kind: 'fall', o: 2, bonus: true, text: 'Break Odaenathus of Palmyra as well', reward: { res: { gold: 300 } } },
        { id: 'pop', kind: 'pop', n: 50, bonus: true, reward: { troops: { horsearcher: 4 } } },
      ],
      start: { res: { wood: 300, stone: 200, iron: 20, gold: 460, bread: 60, dates: 40, spears: 10, bows: 10, swords: 4 }, idle: 12,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'quarry', 'datefarm', 'datefarm', 'wheatfarm', 'mill', 'bakery', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker'],
        soldiers: { spearman: 6, archer: 6, horsearcher: 4, warelephant: 2 } },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Your counsellor: Valerian holds Edessa on the north shore. Palmyra lies to the west. Its lord has promised nothing to anyone.', kind: 'info' }] },
        { when: { month: 8 }, do: [{ release: 1 }, { attack: 1, units: { spearman: 6, swordsman: 4, archer: 2 }, note: 'Valerian tries a sortie: his legions march out of Edessa!' }] },
        { when: { fallen: 1 }, do: [{ banner: 'Valerian is taken' }, { msg: 'The Emperor of Rome is your prisoner. Carve it in the rock at Naqsh-e Rostam: the King of Kings on horseback, holding Valerian by the wrist.', kind: 'good' }] },
        { when: { month: 16 }, do: [{ release: 2 }, { attack: 2, units: { spearman: 5, archer: 5 }, note: 'Odaenathus of Palmyra has chosen Rome. His men fall on your town!' }] },
      ],
      tips: [
        [3, 'Your counsellor: The War Elephants scatter infantry, but archers bring them down. Keep spearmen beside them.'],
        [100, 'Your counsellor: Rams from the Siege Workshop break gates; catapults and trebuchets break towers from a distance.'],
      ],
    },
    {
      id: 'p7', title: 'The Last Sultan', year: 'AD 1221', kind: 'Alliance', seed: 8707, place: [92, 33], via: [56, 42], map: 'four-wells', names: ISLAMIC,
      story: [
        'Genghis Khan has burned Bukhara and Samarkand, and Sultan Muhammad of Khwarazm has died on an island in the Caspian. His son Jalal ad-Din fights on in the mountains north of Kabul.',
        'Turks under Amin Malik and Khalaj and Afghan warriors under Saif ad-Din Ighraq have joined you. The Khan has sent Shigi Qutuqu after you. Beat him, and show the world the Mongols can lose.',
      ],
      history: 'At Parwan in 1221, Jalal ad-Din had his horsemen fight on foot in a narrow rocky valley where the Mongol cavalry could not manoeuvre, then led the final charge himself. Shigi Qutuqu’s army was routed. It was the first great Mongol defeat in the war. That night the allies quarrelled over the spoils: Amin Malik struck Ighraq with a whip, and Ighraq’s Khalaj and Afghans rode away. Months later, at the Indus, Genghis Khan caught the weakened sultan, who escaped by riding his horse off a cliff into the river.',
      lords: [
        { name: 'Shigi Qutuqu', build: TOWN_L, army: { horsearcher: 10, spearman: 8, archer: 6 }, keepHp: 4500,
          ai: { ancient: true, base: 'hard', label: 'Relentless', prod: 1.15, first: 8, step: 5, cap: 60, grace: 220, patience: 170, recruitCd: 4, siegeFrom: 3, garrison: 1.5 } },
        { name: 'Amin Malik', he: 'him', build: TOWN_M, army: { spearman: 6, archer: 6 }, ally: true, color: '#2f9e6a',
          ai: { base: 'normal', label: 'Allied', prod: 1.0, first: 8, step: 3, cap: 32, grace: 360, patience: 240, recruitCd: 7, siegeFrom: 3, garrison: 1 } },
        { name: 'Saif ad-Din Ighraq', build: TOWN_M, army: { spearman: 6, swordsman: 4 }, ally: true, color: '#d6962a',
          ai: { base: 'normal', label: 'Allied', prod: 1.0, first: 8, step: 3, cap: 30, grace: 360, patience: 240, recruitCd: 7, siegeFrom: 3, garrison: 1 } },
      ],
      allow: [...ECON, ...ARMS, ...BREAD, ...WATER, ...SIEGE, ...IRON, ...HORSE, 'trebuchet', 'chaikhana', 'teafarm'],
      objectives: [
        { id: 'army', kind: 'soldiers', n: 20 },
        { id: 'qutuqu', kind: 'fall', o: 1, phase: 1 },
        { id: 'amin', kind: 'protect', o: 2 },
        { id: 'ighraq', kind: 'stands', o: 3, bonus: true, text: 'Saif ad-Din Ighraq’s camp still stands at the end' },
        { id: 'slain', kind: 'kills', n: 50, bonus: true, reward: { res: { gold: 250 } } },
      ],
      start: { res: { wood: 280, stone: 180, iron: 20, gold: 440, bread: 50, dates: 40, spears: 10, bows: 10, swords: 4 }, idle: 12,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'datefarm', 'datefarm', 'wheatfarm', 'mill', 'bakery', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker'],
        soldiers: { horsearcher: 6, spearman: 6, archer: 4, swordsman: 2 } },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Amin Malik: “The Mongols ride better than any man alive, Sultan. So we will make them fight on foot, among the rocks.”', kind: 'info' }] },
        { when: { month: 5 }, do: [{ attack: 1, units: { horsearcher: 8, spearman: 4 }, note: 'Mongol riders sweep down the valley!' }] },
        { when: { phase: 1 }, do: [{ focus: [2, 1] }, { focus: [3, 1] }, { march: [2, 1], in: 25 }, { march: [3, 1], in: 30 }, { banner: 'The Turks and Afghans march with you' }, { msg: 'Saif ad-Din Ighraq: “My Afghans will take the left. Lead the centre yourself, Sultan.”', kind: 'good' }] },
        { when: { month: 14 }, do: [{ attack: 1, units: { horsearcher: 10, spearman: 6, archer: 6 }, target: 2, note: 'Shigi Qutuqu turns on Amin Malik’s camp!' }] },
        { when: { fallen: 1 }, do: [{ msg: 'The Mongols are broken at Parwan. But in the camp, Amin Malik and Ighraq are shouting over a fine Arab horse from the spoils…', kind: 'warn' }] },
      ],
      tips: [
        [3, 'Your counsellor: Your allies are green (Amin Malik) and gold (Ighraq). Amin Malik must not fall: without his Turks the cause is lost.'],
        [90, 'Your counsellor: Spearmen behind a wall stop horsemen cold. Archers on towers do the rest.'],
      ],
    },
    {
      id: 'p8', title: 'Half the World', year: 'AD 1598', kind: 'Grand finale', seed: 8808, place: [53, 50], via: [74, 46], map: 'four-wells', names: ISLAMIC,
      story: [
        'Shah Abbas has taken back his throne from his own generals. Now he moves his capital to Isfahan and plans a square so large that the city will be called “half the world”. Meanwhile the Uzbek khan Din Muhammad holds Herat, the jewel of Khorasan.',
        'Build Isfahan: its markets, its gardens and its people. Then ride east with Allahverdi Khan and take Herat back.',
      ],
      history: 'In 1598 Shah Abbas I made Isfahan his capital and began the Naqsh-e Jahan square. The great covered bazaar and the Ali Qapu palace rose around it, and later, from 1611, the Shah Mosque. The same year he marched on Khorasan and beat the Uzbeks near Herat, where Din Muhammad Khan was mortally wounded. Isfahan nisf-e jahan, people said: Isfahan is half the world.',
      lords: [
        { name: 'Din Muhammad Khan', build: [...TOWN_L, 'well', 'bastion'], army: { horsearcher: 8, spearman: 10, archer: 8, swordsman: 6 }, keepHp: 6000,
          ai: { base: 'hard', label: 'Khan of the Uzbeks', prod: 1.2, first: 10, step: 5, cap: 75, grace: 420, patience: 220, recruitCd: 4, siegeFrom: 2, garrison: 2 } },
        { name: 'Allahverdi Khan', build: TOWN_M, army: { spearman: 8, archer: 6, horsearcher: 4 }, ally: true, color: '#2f9e6a',
          ai: { base: 'normal', label: 'The Shah’s general', prod: 1.1, first: 9, step: 4, cap: 40, grace: 300, patience: 220, recruitCd: 6, siegeFrom: 3, garrison: 1 } },
      ],
      allow: null,
      objectives: [
        { id: 'markets', kind: 'build', type: 'market', n: 3, text: 'Build 3 Markets around the new square' },
        { id: 'gardens', kind: 'build', type: 'garden', n: 2 },
        { id: 'pop', kind: 'pop', n: 60 },
        { id: 'herat', kind: 'fall', o: 1, phase: 1 },
        { id: 'bazaar', kind: 'build', type: 'bazaar', n: 1, bonus: true, text: 'Raise the Trading Domes, the great covered bazaar (your one monument)', reward: { res: { gold: 300 } } },
        { id: 'general', kind: 'stands', o: 2, bonus: true, text: 'Allahverdi Khan’s camp still stands at the end' },
      ],
      start: { res: { wood: 340, stone: 280, iron: 30, gold: 600, bread: 60, dates: 40, spears: 10, bows: 10, swords: 6 }, idle: 14,
        build: ['armoury', 'woodcutter', 'woodcutter', 'quarry', 'quarry', 'datefarm', 'datefarm', 'wheatfarm', 'mill', 'bakery', 'hovel', 'hovel', 'hovel', 'barracks', 'fletcher', 'spearmaker', 'market'],
        soldiers: { spearman: 8, archer: 6, horsearcher: 4, swordsman: 2 } },
      events: [
        { when: { t: 6 }, do: [{ msg: 'Your vizier: The Uzbeks are strong in the north-east. Build the city first, Majesty. A rich capital pays for a long war.', kind: 'info' }] },
        { when: { month: 9 }, do: [{ attack: 1, units: { horsearcher: 8, spearman: 6 }, note: 'Uzbek raiders ride in from Khorasan!' }] },
        { when: { phase: 1 }, do: [{ focus: [2, 1] }, { march: [2, 1], in: 30 }, { banner: 'The Shah rides for Herat' }, { msg: 'Allahverdi Khan: “The army is ready, Majesty. Give the word and we ride for Herat.”', kind: 'good' }] },
        { when: { month: 20 }, do: [{ msg: 'Two English brothers, the Sherleys, arrive at court with gifts and plans for cannon. Your treasury grows richer from the silk trade they promise.', kind: 'good' }, { grant: { gold: 200 } }] },
        { when: { fallen: 1 }, do: [{ msg: 'Herat is Persian again. In Isfahan they are already calling it half the world.', kind: 'good' }] },
      ],
      tips: [
        [3, 'Your vizier: Markets and gardens first, Majesty. A lord can raise only one great monument; the Trading Domes would suit Isfahan best.'],
        [120, 'Your vizier: Every building of this campaign is open to you now. Use what you have learned.'],
      ],
    },
  ],
};
