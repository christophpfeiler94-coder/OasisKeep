import { decode } from './acoustics.js';

// Synthetic stereo impulse responses. The outdoor response gives a few
// early returns. The long tail is reserved for streets with enclosing walls.
export function response(sr,court,ch){
  let seed=(ch+1)*10181+(court?131:0);
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  const duration=court?1.34:.39;
  const data=new Float32Array(Math.round(duration*sr));
  let prev=0,sum=0;
  for(let i=0;i<data.length;i++){
    const t=i/sr;
    if(t<.012)continue;
    prev+=.47*(noise()-prev);
    data[i]=prev*Math.exp(-6.91*(t-.012)/duration)*Math.min(1,(t-.012)*56);
    sum+=data[i]*data[i];
  }
  const norm=(court?.89:.55)/Math.sqrt(sum);
  for(let i=0;i<data.length;i++)data[i]*=norm;
  for(const ms of court?[14,17,26,38,53,79]:[24,59,107])
    data[Math.round((ms+.7*noise())*.001*sr)]+=(.34-.14*noise())*Math.exp(-ms/65);
  return data;
}

export function acousticField(ctx,out,noise,takes={}){
  let halls,bed;
  function impulses(){
    if(!ctx.createConvolver)return null;
    return [false,true].map(court=>{
      const ir=response(ctx.sampleRate,court,0),b=ctx.createBuffer(2,ir.length,ctx.sampleRate);
      b.getChannelData(0).set(ir);b.getChannelData(1).set(response(ctx.sampleRate,court,1));
      const echo=ctx.createConvolver();echo.normalize=false;echo.buffer=b;echo.connect(out);
      return echo;
    });
  }
  // One short-lived voice, two shared convolution sends. UI and speech
  // are mixed dry outside this graph so alerts remain intelligible.
  function connect(input,path,start,headroom){
    const chain=[input],{mode,pan,position,room,cutoff,loss,flight}=path;
    const insert=node=>{chain[chain.length-1].connect(node);chain.push(node);return node;};
    if(loss>.025||cutoff<13500){
      const f=insert(ctx.createBiquadFilter());f.type='lowpass';f.Q.value=-.8;f.frequency.value=cutoff;
    }
    const source=chain[chain.length-1];
    if(mode==='Headphones'&&ctx.createPanner&&headroom){
      const p=insert(ctx.createPanner());p.panningModel='HRTF';p.rolloffFactor=0;
      if(p.positionX){
        for(const [i,param] of [p.positionX,p.positionY,p.positionZ].entries()){
          param.value=position[i];
          if(flight){
            param.setValueAtTime(position[i],start);
            param.linearRampToValueAtTime(flight.to[i],start+flight.duration);
          }
        }
      }else p.setPosition(...position);
    }else if(ctx.createStereoPanner){
      const p=insert(ctx.createStereoPanner());p.pan.setValueAtTime(pan,start);
      if(flight)p.pan.linearRampToValueAtTime(flight.pan,start+flight.duration);
    }
    chain[chain.length-1].connect(out);
    if(mode!=='Simple'&&path.send!==false){
      if(halls===undefined)halls=impulses();
      if(halls){
        const send=[.085*(1-room),.25*room];
        for(let i=0;i<2;i++){
          if(send[i]<.01)continue;
          const g=ctx.createGain();g.gain.value=send[i]*(1+loss*.4);
          source.connect(g);g.connect(halls[i]);chain.push(g);
        }
      }
    }
    return ()=>{for(const n of chain)n.disconnect();};
  }

  function scale(src,target){
    const g=ctx.createGain();g.gain.value=0;src.connect(g);g.connect(target);
    return g.gain;
  }
  function soundBed(){
    const bus=Array.from({length:4},()=>ctx.createGain());
    const merger=ctx.createChannelMerger(2);merger.connect(out);
    const ears=[0,1].map(i=>{
      const g=ctx.createGain();g.channelCount=1;g.channelCountMode='explicit';
      g.connect(merger,0,i);return bus.map(src=>scale(src,g));
    });
    // Schedule the end on the same clock as the fade. A throttled tab
    // can otherwise run silent loops until its next JavaScript timer.
    let active=0;
    function mix(s,amp,lfo){
      const weights=bus.map(g=>scale(amp,g)),fade=.028;
      active++;
      s.onended=()=>{amp.disconnect();if(--active===0)merger.disconnect();};
      return {weights,stop(t){
        for(const w of weights)w.setTargetAtTime(0,t,fade);
        s.stop(t+9*fade);
        lfo?.stop(t+9*fade);
      }};
    }
    function layer(freq,q,gain,rate,modulation){
      const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),amp=ctx.createGain();
      f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
      s.buffer=noise;s.loop=true;s.playbackRate.value=rate;
      const lfo=ctx.createOscillator(),depth=ctx.createGain();
      lfo.frequency.value=modulation;depth.gain.value=gain*.35;
      lfo.connect(depth);depth.connect(amp.gain);amp.gain.value=gain;
      s.connect(f);f.connect(amp);
      s.start(0,rate%1);lfo.start();
      return mix(s,amp,lfo);
    }
    // Both recordings pass through the same world-space direction weights
    // as their stand-ins. They stay anchored to the water and the trees.
    function texture(buffer,gain){
      const s=ctx.createBufferSource(),amp=ctx.createGain();
      s.loop=true;s.buffer=buffer;s.connect(amp);amp.gain.value=gain;
      s.start(0,Math.random()*buffer.duration);
      return mix(s,amp);
    }
    const spring=takes.spring?.[0],fronds=takes.fronds?.[0];
    const layers={
      water:spring?texture(spring,.145):layer(1080,.85,.138,.93,.59),
      leaves:fronds?texture(fronds,.21):layer(4700,1.3,.047,1.07,.23),
      street:layer(315,2.1,.23,.69,.79),
    };
    function update(c,land,vol){
      const t=ctx.currentTime,coeff=decode(c.yaw,Math.min(.87,c.pitch||0));
      for(let i=0;i<2;i++)for(let j=0;j<4;j++)ears[i][j].setTargetAtTime(coeff[i][j],t,.045);
      for(const [key,layer] of Object.entries(layers))
        for(let j=0;j<4;j++)layer.weights[j].setTargetAtTime(land[key][j]*vol[key],t,.22);
    }
    function stop(){
      const t=ctx.currentTime;
      for(const l of Object.values(layers))l.stop(t);
    }
    return {update,stop,spring,fronds};
  }
  function update(c,land,vol){
    if(!land){bed?.stop();bed=null;return;}
    if(!bed||bed.spring!==takes.spring?.[0]||bed.fronds!==takes.fronds?.[0]){bed?.stop();bed=soundBed();}
    bed.update(c,land,vol);
  }
  return {connect,update};
}
