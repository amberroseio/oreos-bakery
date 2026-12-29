export const hopDuration=.59;
const takeoff=.23;
const touchdown=.78;
const clamp01=value=>Math.max(0,Math.min(1,value));
const ease=value=>value*value*(3-2*value);

export function sampleHop(progress,height) {
  const air=clamp01((progress-takeoff)/(touchdown-takeoff));
  const gather=progress<takeoff?Math.sin(Math.PI*progress/takeoff):0;
  const land=progress>touchdown?Math.sin(Math.PI*(progress-touchdown)/(1-touchdown)):0;
  return {
    progress, air, gather, land,
    flight:Math.sin(Math.PI*air),
    lift:4*height*air*(1-air)
  };
}

export function sampleStep(cycle,offset,stride,scale,hind) {
  const phase=((cycle-offset)%1+1)%1;
  const stance=.66;
  const sweep=stride*stance/(2*scale);
  if(phase<stance) {
    return {travel:sweep*(2*phase/stance-1),lift:0,flex:0};
  }
  const swing=(phase-stance)/(1-stance);
  return {
    travel:sweep*(1-2*ease(swing)),
    lift:Math.sin(Math.PI*swing)*(hind?.115:.090),
    flex:.24*Math.sin(Math.PI*2*swing)
  };
}
