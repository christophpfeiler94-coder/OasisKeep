// Spoken video scenes. The protagonist (the young lord: blue and gold frame, head only) and, later, the antagonist
// Lord Varzan (bronze and red frame, shown with his clothes) speak from a framed medallion with a subtitle under it.
// Each line plays at most once per game; the main menu intro plays once per visit and on click.

export const SPEAKERS = {
  hero: { frame: 'assets/video/frame-hero.webp' },
  rival: { frame: 'assets/video/frame-rival.webp' },
};

// id -> who speaks, the subtitle, and when the game uses it
export const LINES = {
  intro:   { who: 'hero', text: 'Welcome to Oasis Keep. Build your fortress, guide your people and conquer the desert. Your reign begins here.' }, // main menu
  banner:  { who: 'hero', text: 'Welcome, my friend. Beneath the blue banners you will always find shelter.' },   // campaign map
  walls:   { who: 'hero', text: 'Raise the walls! Our people shall sleep safely tonight.' },                       // first wall of a game
  market:  { who: 'hero', text: 'Open the market! Honest trade makes strong allies.' },                             // first market
  riders:  { who: 'hero', text: 'Enemy riders approach! On guard, take your places!' },                             // first attack on the keep
  gate:    { who: 'hero', text: 'Hold the gate! These walls will not fall!' },                                      // keep first takes damage
  defiant: { who: 'hero', text: 'Your threats are loud, but our walls are stronger.' },                             // answers Varzan's threat
  peace:   { who: 'hero', text: 'The keep stands. The siege is broken. Today, peace is ours.', then: 'remember' },   // victory
  // Lord Varzan (subtitles marked ~ are best guesses from the audio until the exact lines are confirmed)
  meet:     { who: 'rival', text: 'So you are the young lord. How disappointing.' },                               // first moments of battle I / a skirmish
  threat:   { who: 'rival', text: 'Raise your walls high, boy. My army is coming for your gates.', then: 'defiant' }, // ~ his first raid gathers
  ashes:    { who: 'rival', text: 'My riders will leave your precious dates in ashes.' },                           // ~ opening of battles II to V
  caravans: { who: 'rival', text: 'My caravans pass on to a thousand homes. Yours will look at the sand.' },        // ~ after your first market
  remember: { who: 'rival', text: 'Keep your victory, boy. The desert remembers.' },                                // after your victory
};
const src = (id) => `assets/video/${LINES[id].who}-${id}`;

// advisor line -> the lord's own line, used the first time that moment comes in a game
const REPLACES = { attack: 'riders', keep: 'gate', win: 'peace', wave: 'threat' };
const ON_BUILD = { wall: 'walls', palisade: 'walls', market: 'market' };

export function createLord(app) {
  const $ = (id) => document.getElementById(id);
  const box = $('lord'), face = $('lordFace'), vid = $('lordVid'), frame = $('lordFrame'), sub = $('lordSub');
  let cur = null, place = null, said = new Set(), hideT = 0, fallbackT = 0, next = null;

  const on = () => app.audio.level('lord') > 0 && !(app.state && app.state.humans); // Options > Sound: no scenes when switched off (a click on the portrait still plays one)
  function setPlace(p) { place = p; box.className = p ? 'at-' + p : 'hidden'; }
  function load(id) {
    const L = LINES[id]; frame.src = SPEAKERS[L.who].frame; box.dataset.who = L.who;
    if (vid.dataset.id !== id) { vid.dataset.id = id; vid.poster = src(id) + '.webp'; vid.src = src(id) + '.webm'; }
  }
  function finish() {
    if (!cur) return;
    const cur0 = cur; cur = null; clearTimeout(fallbackT); box.classList.remove('talking'); sub.classList.remove('on');
    // a reply follows straight after (the young lord answers Varzan, Varzan sneers after a victory)
    const L = LINES[cur0], nx = next || (L && L.then && !said.has(L.then) && L.then); next = null;
    if (nx && place !== 'menu' && on()) { said.add(nx); setTimeout(() => say(nx, place), 450); return; }
    app.audio.hold(false);
    if (place !== 'menu') hideT = setTimeout(() => { if (!cur) setPlace(null); }, 900);
  }
  function stop() { next = null; if (!vid.paused) vid.pause(); if (cur) { const c = cur; said.add((LINES[c] && LINES[c].then) || ''); } finish(); }

  // play a line at a place: 'menu' (big, top right, stays), 'game' (top right under the bar), 'corner' (bottom left)
  function say(id, where) {
    if (!LINES[id]) return false;
    if (!vid.paused) vid.pause(); clearTimeout(hideT); clearTimeout(fallbackT);
    setPlace(where); load(id); cur = id;
    sub.textContent = LINES[id].text; sub.classList.add('on'); box.classList.add('talking');
    app.audio.hold(true);
    vid.muted = app.audio.muted; vid.volume = Math.min(1, (app.audio.volumes.voice + 0.1) * (app.audio.level('lord') || 1));
    try { vid.currentTime = 0; } catch (e) {}
    const p = vid.play();
    // a browser that cannot play the clip still shows the portrait and the words
    const fail = () => { fallbackT = setTimeout(finish, 1200 + LINES[id].text.length * 55); };
    if (p && p.catch) p.catch(fail);
    return true;
  }
  vid.addEventListener('ended', finish);
  vid.addEventListener('error', () => { if (cur) fallbackT = setTimeout(finish, 3500); });

  // once per game
  function once(id, where = 'game') { if (!on() || said.has(id) || (where === 'game' && app.screen)) return false; said.add(id); return say(id, where); }
  app.audio.onLine = (what) => {
    const id = REPLACES[what]; if (!id || said.has(id)) return false;
    if (cur && what !== 'win' && what !== 'keep' && what !== 'attack') return false; // already talking: let the advisor have it
    return once(id, what === 'win' ? 'end' : 'game');
  };
  app.audio.onBuild = (type) => {
    const id = ON_BUILD[type]; if (!id || said.has(id)) return;
    if (id === 'market' && !said.has('caravans')) LINES.market.then = 'caravans';
    if (!cur) once(id);
  };
  // scripted moments by game time
  function tick(state) {
    if (!state || state.over || app.screen || cur) return;
    if (state.mission) { const id = state.mission.say && state.mission.say[0]; if (id) { state.mission.say.shift(); once(id); } return; }
    if (state.time > 7) once('meet');
  }

  // the menu medallion: click to hear the intro again (or stop it)
  face.onclick = () => {
    if (cur) { stop(); return; }
    if (place === 'menu') say('intro', 'menu'); else if (place === 'corner') say('banner', 'corner');
  };

  let introDone = false, bannerDone = false;
  return {
    say, stop, once, tick,
    reset() { said = new Set(); stop(); setPlace(null); },
    // main menu: the medallion stays in the corner; the intro plays by itself the first time sound is allowed
    menu(visible) {
      if (!visible) { if (place === 'menu' || place === 'corner') { stop(); setPlace(null); } return; }
      if (cur && place === 'menu') return;
      stop(); setPlace('menu'); load('intro');
      if (!introDone && app.audioReady && on()) { introDone = true; say('intro', 'menu'); }
    },
    playIntro() { if (!introDone && on()) { introDone = true; say('intro', 'menu'); } },
    campaign() { if (!bannerDone && app.audioReady && on()) { bannerDone = true; say('banner', 'corner'); } },
    get busy() { return !!cur; },
  };
}
