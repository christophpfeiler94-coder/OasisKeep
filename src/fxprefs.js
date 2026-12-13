// Look-only preferences shared by the renderer, the HUD and the sound (Options > Graphics). They never touch the simulation,
// so they can differ between the players of one online battle.
let weather = true; try { weather = localStorage.getItem('oasiskeep.weather') !== 'off'; } catch (e) { /* storage blocked */ }
// weather effects: the sandstorm's dust veil over the view, the dust whirling through it and its howling wind. Off: the
// storm still happens (bowmen see less, work is slower, the message still comes), it just isn't drawn or heard.
export const weatherFx = () => weather;
export function setWeatherFx(on) { weather = !!on; try { localStorage.setItem('oasiskeep.weather', on ? 'on' : 'off'); } catch (e) { /* storage blocked */ } }
