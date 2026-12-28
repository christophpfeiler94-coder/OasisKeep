// Sound effects. Recorded takes and layered foley once decoded. Until then,
// or if a download fails, use filtered noise and short Web Audio transients.
// play(name, gain, pan): each effect has a shortest gap between two of itself, and there is a cap on voices at once.
import { acousticField } from './sound-field.js';
import { CUES, voiceLimit } from './foley.js';
export function createSfx(ctx, out) {
  const R = Math.random, sr = ctx.sampleRate;
  const noiseBuf = ctx.createBuffer(1, sr * 2, sr); { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
  const takes = {};
  const field=acousticField(ctx,out,noiseBuf,takes);
  let voices = 0; const last = {};
  // one layer of noise through a filter: f -> f1 Hz, level g, attack a, decay d, starting after w seconds
  function noise(to, t, { type = 'bandpass', f = 1000, f1 = f, q = 1, g = 0.5, a = 0.002, d = 0.1, w = 0 }) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = ctx.createBiquadFilter(), v = ctx.createGain(); t += w;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(fl); fl.connect(v); v.connect(to); s.start(t, R() * 1.5 % Math.max(0.01, 2 - a - d - 0.05)); s.stop(t + a + d + 0.02); return a + d + w;
  }
  function tone(to, t, { type = 'sine', f = 440, f1 = f, g = 0.4, a = 0.002, d = 0.12, w = 0 }) {
    const o = ctx.createOscillator(), v = ctx.createGain(); t += w; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(v); v.connect(to); o.start(t); o.stop(t + a + d + 0.02); return a + d + w;
  }
  const j = (v, k = 0.12) => v * (1 - k + R() * 2 * k); // no two blows sound quite the same
  const ring = (to, t, base, g, d, w = 0) => { let m = 0; for (const [k, l] of [[1, 1], [2.76, 0.55], [5.4, 0.3], [8.1, 0.14]]) m = Math.max(m, tone(to, t, { f: base * k, g: g * l, d: d / Math.sqrt(k), w })); return m; }; // struck metal
  // Contact and toe-off have different transients. Snow squeaks, stone
  // rings, a wet boot sucks out of the mud. Hooves have a second strike.
  function foot(o,t,s){
    const [colour,body,tail,pitch]={
      stone:[4250,215,.048,1370],wood:[1190,175,.078,540],
      grass:[5200,102,.14,0],sand:[2250,117,.107,0],
      mud:[730,96,.145,0],snow:[3100,109,.17,0],water:[1660,89,.195,0]
    }[s?.ground||'sand'];
    const mount=s?.mount,camel=mount==='camelknight',base=j(body,.11);
    const sample=camel?'pad':mount?'clop':'tread';
    const dry=!s?.ground||s.ground==='sand'||s.ground==='grass';
    if(takes[sample]&&dry){
      // The grit and tack change on each stride. Keep a little leaf noise
      // underfoot on grass. Wet, snowy and hard surfaces keep their own gait.
      if(s?.ground==='grass')noise(o,t,{f:5100,q:.55,g:.14,a:.015,d:.16});
      return take(sample,o,t);
    }
    tone(o,t,{f:base,f1:base*.52,g:mount?.33:.215,d:mount?.11:.069});
    noise(o,t,{type:'lowpass',f:j(1480),f1:190,g:.61,d:.047});
    noise(o,t,{f:j(colour),f1:j(colour*.74),q:.56,g:.17,a:.011,d:tail});
    if(pitch&&!camel)tone(o,t,{f:j(pitch),g:.059,d:tail});
    if(camel)noise(o,t,{type:'lowpass',f:j(760),g:.38,d:.128,w:.044});
    else if(mount){
      noise(o,t,{f:j(830),g:.48,d:.059,w:.056});
      tone(o,t,{f:j(365),f1:160,g:.22,d:.057,w:.059});
    }
    if(s?.ground==='mud'||s?.ground==='water')
      for(let i=0;i<4;i++)tone(o,t,{f:j(290,.38),f1:j(1050,.28),g:.039,d:.049,w:.04+R()*.106});
    if(s?.ground==='snow')noise(o,t,{f:1020,f1:3700,q:2.1,g:.152,d:.11,w:.047});
    return .23;
  }
  function passBy(o,t,path){
    const {duration,fromRate,toRate,heavy}=path?.flight||{duration:.18,fromRate:1.12,toRate:.9};
    const sample=heavy?'rush':'whizz';
    if(takes[sample])return take(sample,o,t,path);
    const base=heavy?174:j(2830);
    noise(o,t,{f:base*fromRate,f1:base*toRate,q:heavy?.63:2.7,g:.37,a:duration*.4,d:duration*.6});
    return tone(o,t,{type:'triangle',f:base*fromRate,f1:base*toRate,g:heavy?.14:.042,a:duration*.38,d:duration*.62});
  }
  // name -> [shortest gap in s, recipe returning seconds or the playing source]
  const FX = {
    step:[.053,foot],hoof:[.077,foot],flyby:[.154,passBy],
    bird:[2.5,(o,t)=>{
      const base=j(2720,.26);
      for(let i=0;i<3;i++)tone(o,t,{f:base*(1+.08*i),f1:j(base*1.41,.2),g:.059,a:.032,d:.076,w:.118*i});
      return .45;
    }],
    cricket:[1.5,(o,t)=>{
      const base=j(4420);
      for(let i=0;i<6;i++)tone(o,t,{f:base,f1:base*.975,g:.043,a:.006,d:.029,w:.044*i});
      return .27;
    }],
    clash: [0.07, (o, t) => { noise(o, t, { f: j(4200), q: 1.2, g: 0.3, d: 0.05 }); return ring(o, t, j(720, 0.25), 0.16, j(0.32)); }],
    thud: [0.07, (o, t) => { noise(o, t, { type: 'lowpass', f: j(900), f1: 200, g: 0.5, d: 0.09 }); return tone(o, t, { f: j(150), f1: 60, g: 0.5, d: 0.11 }); }],
    bow: [0.05, (o, t) => { tone(o, t, { type: 'triangle', f: j(210), f1: 110, g: 0.22, d: 0.07 }); return noise(o, t, { f: j(2600), f1: 900, q: 1.6, g: 0.22, a: 0.01, d: 0.2, w: 0.02 }); }],
    throw: [0.12, (o, t) => { noise(o, t, { type: 'lowpass', f: 600, f1: 160, g: 0.6, d: 0.22 }); tone(o, t, { type: 'sawtooth', f: j(95), f1: 48, g: 0.22, d: 0.25 }); return noise(o, t, { f: 700, f1: 260, q: 0.8, g: 0.25, a: 0.12, d: 0.6, w: 0.12 }); }],
    // a big two-headed drum: the heavy mallet's low boom on strokes 0 and 2, the lighter one's shorter, higher answer
    drum: [0.15, (o, t, s) => {
      const heavy = !((s?.stroke || 0) % 2), base = heavy ? j(74, .03) : j(112, .03);
      noise(o, t, { type: 'lowpass', f: heavy ? 1500 : 2300, f1: 160, g: heavy ? .34 : .3, a: .001, d: .045 });           // felt on hide
      tone(o, t, { f: base * 1.7, f1: base, g: .8, a: .003, d: heavy ? .16 : .1 });                                    // the skin gives
      tone(o, t, { f: base * 1.59, f1: base * 1.5, g: .22, a: .004, d: heavy ? .22 : .14 });                           // its first overtone
      return tone(o, t, { f: base, f1: base * .86, g: heavy ? .55 : .3, a: .012, d: heavy ? .52 : .26 });              // the body rings on
    }],
    impact: [0.1, (o, t) => { tone(o, t, { f: 110, f1: 32, g: 0.9, d: 0.4 }); noise(o, t, { type: 'lowpass', f: 2400, f1: 180, g: 0.8, d: 0.4 }); let m = 0; for (let i = 0; i < 5; i++) m = noise(o, t, { f: j(1500, 0.5), q: 3, g: 0.16, d: 0.05, w: 0.1 + i * 0.07 + R() * 0.05 }); return m; }],
    collapse: [0.25, (o, t) => { tone(o, t, { f: 80, f1: 28, g: 0.9, d: 0.9 }); noise(o, t, { type: 'lowpass', f: 1800, f1: 120, g: 0.85, a: 0.03, d: 1.3 }); for (let i = 0; i < 12; i++) noise(o, t, { f: j(900, 0.6), q: 2.5, g: 0.22, d: 0.07, w: 0.08 + R() * 0.9 }); return 1.4; }],
    death: [0.1, (o, t) => { tone(o, t, { type: 'sawtooth', f: j(190, 0.2), f1: 85, g: 0.1, a: 0.02, d: 0.24 }); noise(o, t, { f: j(800), f1: 400, q: 2, g: 0.2, a: 0.02, d: 0.2 }); return noise(o, t, { type: 'lowpass', f: 420, f1: 110, g: 0.5, d: 0.13, w: 0.24 }); }],
    place: [0.06, (o, t) => { let m = 0; for (let i = 0; i < 3; i++) { noise(o, t, { f: j(1300), q: 2, g: 0.35, d: 0.04, w: i * 0.13 }); m = tone(o, t, { type: 'triangle', f: j(330), f1: 180, g: 0.3, d: 0.07, w: i * 0.13 }); } return m; }],
    tear: [0.15, (o, t) => { noise(o, t, { type: 'lowpass', f: 1500, f1: 200, g: 0.5, d: 0.5 }); for (let i = 0; i < 5; i++) noise(o, t, { f: j(1100, 0.4), q: 3, g: 0.3, d: 0.05, w: R() * 0.35 }); return 0.6; }],
    coin: [0.1, (o, t) => { let m = 0; for (let i = 0; i < 4; i++) m = ring(o, t, j(2300, 0.15), 0.07, 0.2, i * 0.07); return m; }],
    drop: [0.12, (o, t) => noise(o, t, { type: 'lowpass', f: j(700), f1: 160, g: 0.35, d: 0.12 })],
    chop: [0.18, (o, t) => { noise(o, t, { f: j(1700), q: 1.6, g: 0.5, d: 0.05 }); return tone(o, t, { type: 'triangle', f: j(240), f1: 120, g: 0.4, d: 0.08 }); }],
    spade: [0.14, (o, t) => { noise(o, t, { f: j(2600), f1: 1100, q: .7, g: .3, a: .012, d: .13 }); return noise(o, t, { type: 'lowpass', f: j(620), f1: 170, g: .34, a: .004, d: .1 }); }], // the blade goes into sand
    spill: [0.14, (o, t) => { noise(o, t, { f: j(3400), f1: 1500, q: .6, g: .16, a: .06, d: .3 }); return noise(o, t, { type: 'lowpass', f: j(900), f1: 260, g: .2, a: .02, d: .16, w: .26 }); }], // and a load of it lands
    pick: [0.18, (o, t) => { noise(o, t, { f: j(3300), q: 2, g: 0.32, d: 0.04 }); return ring(o, t, j(1350), 0.09, 0.14); }],
    anvil: [0.25, (o, t) => ring(o, t, j(980, 0.06), 0.2, 0.7)],
    saw: [0.5, (o, t) => { let m = 0; for (let i = 0; i < 3; i++) m = noise(o, t, { f: i % 2 ? 1500 : 2000, q: 3, g: 0.17, a: 0.08, d: 0.12, w: i * 0.22 }); return m; }],
    scythe: [0.3, (o, t) => noise(o, t, { f: 2400, f1: 5200, q: 1.2, g: 0.16, a: 0.09, d: 0.16 })],
    goat: [4, (o, t) => { const v = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); v.gain.value = 0.7; l.frequency.value = 17; lg.gain.value = 0.5; l.connect(lg); lg.connect(v.gain); l.start(t); l.stop(t + 0.8); v.connect(o); tone(v, t, { type: 'sawtooth', f: j(430), f1: 360, g: 0.09, a: 0.05, d: 0.6 }); return noise(v, t, { f: 1200, q: 5, g: 0.18, a: 0.05, d: 0.55 }); }],
    fire: [0.4, (o, t) => { noise(o, t, { type: 'lowpass', f: 500, f1: 260, g: 0.3, a: 0.2, d: 0.8 }); for (let i = 0; i < 9; i++) noise(o, t, { f: j(3000, 0.6), q: 4, g: 0.24, d: 0.018, w: R() }); return 1.1; }],
    whoosh: [0.3, (o, t) => noise(o, t, { type: 'lowpass', f: 300, f1: 2200, g: 0.7, a: 0.16, d: 0.6 })],
    hiss: [0.5, (o, t) => noise(o, t, { type: 'highpass', f: 3000, g: 0.16, a: 0.05, d: 0.9 })],
    bucket: [0.12, (o, t) => { noise(o, t, { f: j(900), f1: 380, q: 0.8, g: 0.4, a: 0.03, d: 0.22 }); return noise(o, t, { type: 'highpass', f: 2600, g: 0.12, a: 0.06, d: 0.5, w: 0.16 }); }],
    horn: [3, (o, t) => { let m = 0; const v = ctx.createBiquadFilter(); v.type = 'lowpass'; v.frequency.value = 900; v.connect(o); for (const [f, w, d] of [[147, 0, 0.6], [220, 0.62, 1.3]]) for (const k of [1, 1.006, 2]) m = tone(v, t, { type: 'sawtooth', f: f * k, g: k === 2 ? 0.07 : 0.16, a: 0.09, d, w }); return m; }],
    gallop: [0.35, (o, t) => { let m = 0; for (let i = 0; i < 6; i++) m = noise(o, t, { type: 'lowpass', f: j(480), f1: 130, g: 0.4, d: 0.06, w: (i / 3 | 0) * 0.3 + (i % 3) * 0.085 }); return m; }],
    heal: [0.8, (o, t) => { let m = 0; [660, 880, 1320].forEach((f, i) => { m = tone(o, t, { f, g: 0.06, a: 0.02, d: 0.5, w: i * 0.09 }); }); return m; }],
    chime: [0.5, (o, t) => { let m = 0; [587, 880, 1175].forEach((f, i) => { m = ring(o, t, f, 0.1, 0.8, i * 0.13); }); return m; }],
    letter: [1, (o, t) => { noise(o, t, { type: 'highpass', f: 2500, g: 0.16, a: 0.03, d: 0.16 }); tone(o, t, { type: 'triangle', f: 294, g: 0.2, d: 0.35, w: 0.18 }); return tone(o, t, { type: 'triangle', f: 440, g: 0.2, d: 0.6, w: 0.36 }); }],
    swarm: [4, (o, t) => { let m = 0; for (let i = 0; i < 6; i++) m = tone(o, t, { type: 'sawtooth', f: j(230, 0.15), f1: j(250, 0.15), g: 0.035, a: 1, d: 2.6, w: R() * 0.4 }); noise(o, t, { f: 5200, q: 3, g: 0.07, a: 1, d: 2.6 }); return m; }],
    rain: [4, (o, t) => noise(o, t, { type: 'highpass', f: 1800, g: 0.14, a: 1.2, d: 0.7 }) + noise(o, t, { type: 'highpass', f: 1800, g: 0.14, a: 0.6, d: 1.2, w: 1.1 })],
    click: [0.04, (o, t) => tone(o, t, { type: 'triangle', f: 620, f1: 420, g: 0.1, d: 0.035 })],
  };
  // measured peaks evened out (offline render), so that a saw or a hoof carries as well as a blow
  const MAKE = { clash: 1.7, thud: 1.1, bow: 2.2, throw: 1.6, drum: 0.9, impact: 0.8, collapse: 0.9, death: 4, place: 1.6, tear: 3, coin: 3.2, drop: 5, pick: 2.4, spade: 3, spill: 3.4, anvil: 1.2, saw: 5, scythe: 3, goat: 3.5, fire: 3, whoosh: 3, hiss: 1.8, bucket: 2.2, horn: 1.8, gallop: 5, heal: 2.4, chime: 1.8, letter: 2, swarm: 1.6, rain: 1.6, click: 1.6 };
  // recorded takes: name -> decoded buffers. LEVEL brings each to the loudness of its made-up twin; TUNED ones keep their pitch
  const lastTake = {}, LEVEL = {}, TUNED = { horn: 1, chime: 1, heal: 1 }, GAP = { fire: 1.2, gallop: 0.7, saw: 0.9 };
  async function load(files, level = {}) {
    Object.assign(LEVEL, level);
    await Promise.all(Object.keys(files).flatMap((name) => files[name].map(async (b64) => {
      try { const b = await ctx.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer); (takes[name] = takes[name] || []).push(b); } catch (e) { /* the made-up one stands in */ }
    })));
  }
  function take(name, to, t, path) {
    const l = takes[name]; let i = R() * l.length | 0; if (l.length > 1 && i === lastTake[name]) i = (i + 1) % l.length; lastTake[name] = i;
    const s = ctx.createBufferSource();
    s.buffer = l[i];
    const rate = (TUNED[name] ? 1 : j(1, .06)) * (path?.rate ?? 1);
    if (path?.flight) {
      const { fromRate, toRate, duration } = path.flight;
      s.playbackRate.setValueAtTime(rate * fromRate, t);
      s.playbackRate.linearRampToValueAtTime(rate * toRate, t + duration);
    } else s.playbackRate.value = rate;
    s.connect(to); s.start(t);
    return s;
  }
  function play(name, gain = 1, pan = 0, path = null) {
    const cue = CUES[name], fallback = cue?.[1] ?? name;
    const e = FX[fallback], t = ctx.currentTime;
    if (!e || !(gain >= .02) || ctx.state !== 'running' || voices >= voiceLimit(name)) return false;
    const gap = cue?.[0] ?? (takes[name] && GAP[name] || e[0]);
    if (last[name] !== undefined && t - last[name] < gap) return false;
    last[name] = t; voices++;
    const g = ctx.createGain(); g.gain.value = Math.min(1, gain) * (takes[name] ? LEVEL[name] ?? 1 : MAKE[fallback] || 1);
    const finish=field.connect(g,path||{mode:'Simple',pan},t+.005,voices<=10);
    const sound = takes[name] ? take(name,g,t+.005,path) : e[1](g,t+.005,path);
    const release = () => { voices--; finish(); };
    // Let recordings end on the audio clock. Pitch ramps, suspended tabs
    // and slow frames all make a wall-clock duration estimate unreliable.
    if (typeof sound === 'number') setTimeout(release,(sound+.3)*1000);
    else sound.onended = release;
    return true;
  }
  // The weather follows the game clock. Crossfade the temporary noise
  // into the recording, and release every source after a pause or mute.
  // The roar of a melee runs the same way, but has no made-up stand-in.
  function weatherLoop(name) {
    const wind=name==='wind', rise=wind?1.2:.38, fade=.032;
    let loop;
    return level=>{
      if(!loop&&!level)return;
      const t=ctx.currentTime, recording=takes[name]?.[0];
      if(name==='melee'&&!recording)return;
      const swap=loop && loop.recording!==recording;
      if(loop&&(!level||swap)){
        // Nine time constants put the cut below -78 dB of its initial level.
        loop.g.gain.setTargetAtTime(0,t,fade);
        loop.s.stop(t+9*fade);
        loop.lfo?.stop(t+9*fade);
        loop=null;
      }
      if(!level)return;
      if(!loop){
        const s=ctx.createBufferSource(), g=ctx.createGain();
        s.buffer=recording||noiseBuf; s.loop=true;
        g.gain.value=0; g.connect(out);
        loop={s,g,recording};
        if(recording)s.connect(g);
        else{
          const f=ctx.createBiquadFilter();
          f.type=wind?'bandpass':'lowpass';
          f.frequency.value=wind?420:5800;
          if(wind){
            const lfo=loop.lfo=ctx.createOscillator(), depth=ctx.createGain();
            f.Q.value=.8; lfo.frequency.value=.13; depth.gain.value=180;
            lfo.connect(depth); depth.connect(f.frequency); lfo.start(t);
          }
          s.connect(f); f.connect(g);
        }
        s.onended=()=>g.disconnect();
        s.start(t);
      }
      const gain=wind ? (recording ? LEVEL.wind??1 : 1) : (recording ? .42 : .06);
      loop.g.gain.setTargetAtTime(level*gain,t,swap?fade:rise);
    };
  }
  const setWind=weatherLoop('wind'), setRain=weatherLoop('shower'), setRoar=weatherLoop('melee');
  return { play, setWind, setRain, setRoar, load, field:field.update, takes, names: [...Object.keys(FX), ...Object.keys(CUES)] };
}
