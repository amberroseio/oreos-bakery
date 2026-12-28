const muteKey='oreos-bakery-effects';
let context,noise,muted=false;
try { muted=localStorage.getItem(muteKey)==='muted'; } catch {}

export function prepareEffects() {
  if(muted) return;
  try {
    if(!context) {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio) return;
      context=new Audio();
      noise=context.createBuffer(1,context.sampleRate*.16,context.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    }
    if(context.state==='suspended') context.resume().catch(()=>{});
  } catch {
    // The minigames also provide visual feedback.
  }
}

export function effectsMuted() {
  return muted;
}

export function toggleEffects() {
  muted=!muted;
  try { localStorage.setItem(muteKey,muted?'muted':'enabled'); } catch {}
  prepareEffects();
  return muted;
}

const sounds={
  catch:{ frequency:243, end:120, length:.095, volume:.105 },
  whisk:{ frequency:760, end:480, length:.095, volume:.090, noise:true },
  dial:{ frequency:490, end:260, length:.038, volume:.055 },
  ready:{ frequency:813, end:803, length:.25, volume:.079 },
  tray:{ frequency:920, end:390, length:.15, volume:.108, noise:true },
  glass:{ frequency:590, end:570, length:.115, volume:.064 }
};

export function effect(name) {
  if(muted || context?.state!=='running') return;
  const sound=sounds[name];
  const t=context.currentTime;
  const source=sound.noise?context.createBufferSource():context.createOscillator();
  const gain=context.createGain();
  if(sound.noise) {
    source.buffer=noise;
    const filter=context.createBiquadFilter();
    filter.type='bandpass';
    filter.frequency.setValueAtTime(sound.frequency,t);
    filter.frequency.exponentialRampToValueAtTime(sound.end,t+sound.length);
    source.connect(filter).connect(gain);
  } else {
    source.type='sine';
    source.frequency.setValueAtTime(sound.frequency,t);
    source.frequency.exponentialRampToValueAtTime(sound.end,t+sound.length);
    source.connect(gain);
  }
  gain.connect(context.destination);
  gain.gain.setValueAtTime(.001,t);
  gain.gain.exponentialRampToValueAtTime(sound.volume,t+.009);
  gain.gain.exponentialRampToValueAtTime(.001,t+sound.length);
  source.start(t);
  source.stop(t+sound.length);
}
