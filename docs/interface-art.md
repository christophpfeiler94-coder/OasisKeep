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
| `plate-develop.webp`, `develop.webp` | The Develop button. The sheet is 8 × 6: one picture for every building, a joined storage yard and a plain house. The order is `EMBLEMS` in `src/ui-town.js` |
| `goods.webp` | 5 × 5 sheet: goods, people, month and moods |
| `orders.webp` | 5 × 5 sheet: build tabs, stances, formations and orders |
| `signs.webp` | 4 × 3 sheet: photo, sound, help, menu and lock |
| `cursor-*.png` | Gauntlet, trowel, pickaxe and fist, at 1× and 2× |

The pictures were generated with Google Nano Banana 3 for Oasis Keep, then keyed,
cut and made seamless. No art from another game was used.

Photograph every screen, in any style and window size:

```sh
SHOTS=shots STYLE=court SIZE=1440x900 node tools/shot-ui.mjs
```
