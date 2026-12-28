# Combat

Click any unit, yours or an enemy's, to see its stat card: health, damage with its bonus, attack type, armour, attack speed, range, skills and experience. For a group the card shows the kind there is most of. The rules follow Warcraft III. They live in `src/warfare.js`; the card in `src/ui-warfare.js` reads the same tables.

## A blow

1. **Roll.** Every unit has a damage range, such as 17–23. Each blow rolls evenly inside it. A catapult rolls once per stone.
2. **Bonus.** Damascus Steel, Steel Arrowheads, experience, a war drum in earshot and a contented realm add to the roll. The card shows the sum in green. Tired or shaken soldiers lose some of it.
3. **Type.** The attack type is compared with the armour type of the target.
4. **Armour.** Each point adds 6% staying power, so points take away `0.06 × armour ÷ (1 + 0.06 × armour)` of the damage: 15% at 3 points, 30% at 7. Lamellar Armour gives 2 points per level and each rank gives 1.
5. **The field.** Flank and rear attacks, charges, braced spears, shields, towers and walls then count as before.

| Attack \ Armour | None | Light | Medium | Heavy | Fortified | Timber engine |
| --- | --- | --- | --- | --- | --- | --- |
| Blade | 100% | 100% | 150% | 100% | 70% | 200% |
| Piercing | 150% | 200% | 75% | 100% | 35% | 35% |
| Heavy bolt | 100% | 125% | 75% | 200% | 35% | 35% |
| Siege | 150% | 100% | 50% | 100% | 150% | 150% |
| Crushing | 100% | 100% | 100% | 100% | 100% | 200% |

Spearmen do 2.5 times the damage to riders and 3 times to war elephants, halberdiers 2.5 and 5 times, Immortals 2 and 2.5 times. Winged Spearheads raise this by 15% per level.

Damage to buildings keeps its own fixed values. Battles saved or recorded before these rules are played on with the old ones (`state.roster` below 4). Dice come from the battle's own seeded generator, so replays and online matches agree on every roll.

## Battle commands

Four commands last a few seconds and change no orders. Without a selection they go to the men in the fight on screen. Each soldier needs time before he answers the same one again.

| Command | Key | Who | What it does | Again after |
| --- | --- | --- | --- | --- |
| Charge | R | Men on foot with a melee weapon, riders | They run 30% faster at an enemy within 10 tiles, for up to 6 seconds. The first blow on foot lands 1.5 times as hard, staggers and shakes the enemy | 45 s |
| Volley | N | Bowmen | They wait for each other and loose together: double damage, and each arrow costs the target 12 morale | 22 s |
| Hold the line | B | Men on foot with a melee weapon | For 8 seconds they stand fast, do not run away and take 40% less from the front. A charge that meets them breaks: the runner is struck, thrown back and shaken | 45 s |
| Rally | U | Everyone but engine crews | The war horn restores morale and stops a rout | 60 s |

A yellow ring that beats marks a man who charges, a white ring one who holds. Rival lords on normal and hard use Charge and Volley too, hard ones also Hold the line. Easy lords and campaign lords do not. The rules are in `src/cries.js`. Older recordings play without them (`state.roster` below 17); an older save learns them when it is opened.

## The bar over a fight

While your men fight, a bar at the top compares both sides: men, courage and health left. It warns you when the enemy charges, and a short report follows when the fight is over. Click the bar to go to the fight. `src/fray.js` watches the battle and changes nothing in it, so replays and online matches are not affected; `src/ui-fray.js` draws the bar.

## Following

**Follow** (C), then a right-click on one of your units or an ally's, sends the selected soldiers after it. They march in ranks
behind it at its pace, catch up when they fall behind, fight what their stance allows around their place in the ranks and then
return to it. Any other order ends it, and so does the death of the leader: they hold where they stand. Two units never follow
each other in a ring; the one you point at takes the lead. The order is `orderFollow` in `src/military.js`.
