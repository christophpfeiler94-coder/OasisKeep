# Interface art

The **Shah's court** style paints the interface in carved sandstone, aged brass and
glazed tile, in the spirit of the sculpted panels of classic real-time strategy games.
It is the default. Options > Graphics > Interface style returns to Persian tilework or enamel.

It changes pictures only. `assets/ui/court.css` lies over the tilework colours of
`theme.css`, so its root carries both words: `data-ui="tilework court"`. Frames are
`border-image`s with an outset. They paint around a box and leave its size alone.
`src/ui.js` gives each drawn icon a class (`gi-wood`, `si-wedge`, `sym-castle`);
the stylesheet shows the painted icon in the same box.

| File | Use |
| --- | --- |
| `frame.webp` | Panels, map, dock and dialogs. Nine-slice, 96 px corners |
| `menu.webp`, `logo.webp`, `scroll.webp`, `title.webp` | Main menu and title card |
| `cornice.webp`, `crest.webp`, `rule.webp`, `tiles.webp` | Top beam, dome over the dock, dividers, wall tiles |
| `plate-*.webp`, `slot*.webp`, `medal*.webp`, `niche.webp` | Buttons, orders, build tabs, recruits |
| `plate-develop.webp`, `develop.webp` | The Develop button. The sheet is 8 × 7: one picture for every building, a joined storage yard and a plain house. The order is `EMBLEMS` in `src/ui-town.js` |
| `goods.webp` | 5 × 5 sheet: goods, people, month and moods |
| `spice.webp` | Spice, which came after that sheet was full |
| `orders.webp` | 5 × 5 sheet: build tabs, stances, formations and orders |
| `culture.webp` | The Culture build tab, which came after that sheet was full |
| `dig.webp` | The Dig order, which came after that sheet was full |
| `signs.webp` | 4 × 3 sheet: photo, sound, help, menu and lock |
| `cursor-*.png` | Gauntlet, trowel, pickaxe and fist, at 1× and 2×. `cursor-attack` is the sabre of the attack aim (G); `theme.css` shows it in every style |

The pictures were generated with Google Nano Banana 3 for Oasis Keep, then keyed,
cut and made seamless. No art from another game was used.

## Building menu

`assets/icons/architecture/` holds one 256 × 256 picture for every building, drawn by the game itself and not painted.
`tools/render-civic.mjs` puts the building up on an empty map, lets the game's renderer draw it in full detail and daylight,
and cuts it out with a second pass that draws only what the building brought with it: its moving parts, crops, goods and
animals too. What is dug into the land (canal, pitch trench, killing pit) keeps a patch of it. The camera angles stand at
the top of the tool. After a change to a model or its materials, take that picture again, on a computer with Chrome:

```sh
node tools/render-civic.mjs quarry ironmine
```

Photograph every screen, in any style and window size:

```sh
SHOTS=shots STYLE=court SIZE=1440x900 node tools/shot-ui.mjs
```
