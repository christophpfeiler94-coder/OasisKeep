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

The editor names each resource, unit and workplace. Export a file after changing a value to see its key. See [the full list](../src/mods.js) for spelling. Unspecified multipliers default to one.
