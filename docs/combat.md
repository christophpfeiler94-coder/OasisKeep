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

## Following

**Follow** (C), then a right-click on one of your units or an ally's, sends the selected soldiers after it. They march in ranks
behind it at its pace, catch up when they fall behind, fight what their stance allows around their place in the ranks and then
return to it. Any other order ends it, and so does the death of the leader: they hold where they stand. Two units never follow
each other in a ring; the one you point at takes the lead. The order is `orderFollow` in `src/military.js`.
