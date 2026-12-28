import { createWorld, stations as bakeryStations, walkable as bakeryWalkable } from './world.js?v=village';
import { villageStations, villageWalkable, villageFloor } from './village.js?v=village';

const recipes = [
  {id:'cookies', name:'Butter cookies', icon:'🍪', price:24, heat:170, order:['Butter','Sugar','Flour']},
  {id:'cake', name:'Strawberry cake', icon:'🍰', price:38, heat:180, order:['Eggs','Sugar','Flour','Strawberries']},
  {id:'buns', name:'Cinnamon buns', icon:'🥐', price:44, heat:190, order:['Milk','Flour','Butter','Cinnamon']}
];
const repairs = [
  {id:'window', name:'Patch the window', cost:25},
  {id:'oven', name:'Tune the oven', cost:40},
  {id:'sign', name:'Fix the shop sign', cost:55}
];
const ingredients = ['Butter','Cinnamon','Eggs','Flour','Milk','Strawberries','Sugar'];
const storage = 'oreos-bakery-progress-v1';
const $ = id => document.getElementById(id);
const panel = $('panel');
const body = $('panel-body');
const keys = new Set();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const actor = {x:0, y:0, z:3.33, facing:2.65, steps:0, moving:false};
const buttons = new Map();
const state = {met:false, power:false, taught:false, coins:0, stock:[], repaired:[]};

try {
  const saved=JSON.parse(localStorage.getItem(storage) || '{}');
  state.met=saved.met===true;
  state.power=saved.power===true;
  state.taught=saved.taught===true;
  state.coins=Number.isSafeInteger(saved.coins) && saved.coins>=0 ? saved.coins : 0;
  if(Array.isArray(saved.stock)) state.stock=saved.stock.filter(item=>recipes.some(recipe=>recipe.id===item?.id) && typeof item.perfect==='boolean');
  if(Array.isArray(saved.repaired)) state.repaired=repairs.filter(item=>saved.repaired.includes(item.id)).map(item=>item.id);
} catch {
  // Storage is optional.
}

let world, playing=false, route=[], destination=null, toastTimer, last=0, magicUntil=0;
let area='bakery', stations=bakeryStations, walkable=bakeryWalkable;

function setArea(next) {
  area=next;
  const outside=next==='village';
  stations=outside?villageStations:bakeryStations;
  walkable=outside?villageWalkable:bakeryWalkable;
  route=[];
  destination=null;
  Object.assign(actor,outside?{x:-7.30,y:0,z:4.55,facing:2.65}:{x:3.65,y:0,z:3.65,facing:.18});
  $('area-name').textContent=outside?'Sakura village':'The bakery';
  $('map').hidden=!outside;
  $('stations').setAttribute('aria-label',outside?'Village landmarks':'Bakery stations');
  for(const [id,button] of buttons) button.hidden=!stations.some(station=>station.id===id);
  world.setArea(next,actor);
  refresh();
}

$('journal').addEventListener('click',()=>{
  const open=document.body.classList.toggle('notebook-open');
  $('journal').setAttribute('aria-expanded',open);
});

$('map').addEventListener('click',()=>{
  show('SAKURA VILLAGE','Where to?');
  copy('Choose a landmark and Oreo will follow the path there.');
  const options=node('div','','choices');
  body.append(options);
  for(const station of villageStations) choice(station.name,()=>{
    panel.close();
    select(station);
  },options);
});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const node=(tag, text, className)=>{
  const element=document.createElement(tag);
  if(text) element.textContent=text;
  if(className) element.className=className;
  return element;
};

function choice(label, action, parent=body, className='choice', description='') {
  const button=node('button',label,className);
  button.type='button';
  if(description) button.append(node('span',description));
  button.addEventListener('click',action);
  parent.append(button);
  return button;
}

function copy(value) {
  body.append(node('p',value));
}

function portrait(character, value) {
  const card=node('div','','dialogue');
  const image=node('div','','portrait '+character.toLowerCase());
  image.setAttribute('aria-hidden','true');
  const speech=node('div');
  speech.append(node('span',character,'small'),node('p',value));
  card.append(image,speech);
  body.append(card);
}

function toast(message) {
  $('toast').textContent=message;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{ $('toast').textContent=''; },3300);
}

function objective() {
  if(!state.met) return ['cookie','Talk to Cookie','She’s waiting by the window.'];
  if(!state.power) return ['bake','Bake your first batch','Try the butter cookies at the baking table.'];
  if(!state.taught) return ['cookie','Teach Cookie to bake','Cookie saw your baking magic. Show her how it works.'];
  if(state.repaired.length===repairs.length) return [null,'The bakery is saved!','The oven is warm and the doors can stay open.'];
  const repair=repairs.find(item=>!state.repaired.includes(item.id) && item.cost<=state.coins);
  if(repair) return [repair.id,repair.name,'Solve the repair puzzle to restore this part of the bakery.'];
  if(state.stock.length) return ['sell','Sell your baked goods','Take your baked goods to the sales counter.'];
  return ['bake','Bake another batch','Earn coins for the remaining repairs.'];
}

function refresh() {
  const [target,title,detail]=objective();
  $('coins').textContent=state.coins;
  $('goal').textContent=title;
  $('goal-copy').textContent=detail;
  $('repair-count').textContent=state.repaired.length+' / '+repairs.length;
  $('repair-list').replaceChildren(...repairs.map(repair=>{
    const item=node('li');
    item.append(node('span',repair.name),node('span',state.repaired.includes(repair.id)?'✓ Fixed':repair.cost+' coins'));
    return item;
  }));
  document.querySelectorAll('.progress i').forEach((part,i)=>part.classList.toggle('done',i<state.repaired.length));
  const counts=recipes.map(recipe=>{
    const count=state.stock.filter(item=>item.id===recipe.id).length;
    return count ? count+' × '+recipe.name.toLowerCase() : '';
  }).filter(Boolean);
  $('stock').textContent=counts.join(' · ') || 'The display is empty.';
  for(const [id,button] of buttons) button.classList.toggle('task',id===target);
  world?.ready(state.repaired);
}

function save() {
  try { localStorage.setItem(storage,JSON.stringify(state)); } catch {}
  refresh();
}

function show(label,title) {
  keys.clear();
  $('panel-label').textContent=label;
  $('panel-title').textContent=title;
  body.replaceChildren();
  if(!panel.open) panel.showModal();
}

function backToBakery() { panel.close(); }
$('close').addEventListener('click',backToBakery);
panel.addEventListener('close',()=>{ keys.clear(); });
$('guide').addEventListener('click',()=>{
  show('CONTROLS','How to play');
  copy('Use WASD or the arrow keys to move, then press E near a station. You can also click or tap a station and Oreo will walk to it.');
  copy('Talk to Cookie, then use the baking table. Follow the recipe, time the oven, and sell your batches for coins. Complete the three repair puzzles to save the bakery.');
  copy('Use Village lane to head outside. Click the ground to walk, or choose a landmark from the village map. Your bakery progress saves in this browser.');
  choice('Back',backToBakery,body,'primary');
});

function mix(order, complete, mistake) {
  const steps=node('div','','steps');
  steps.setAttribute('aria-label','Recipe order');
  const chips=order.map((ingredient,i)=>{
    const chip=node('span',ingredient,i===0?'step current':'step');
    steps.append(chip);
    return chip;
  });
  const choices=node('div','','choices row');
  const feedback=node('div','','feedback');
  feedback.setAttribute('role','status');
  body.append(steps,choices,feedback);
  let index=0;
  for(const ingredient of ingredients) choice(ingredient,()=>{
    if(ingredient!==order[index]) {
      feedback.textContent='Try '+order[index].toLowerCase()+' next.';
      mistake?.();
      return;
    }
    chips[index].className='step done';
    index++;
    if(index===order.length) {
      complete();
      return;
    }
    chips[index].classList.add('current');
    feedback.textContent=ingredient+' added.';
  },choices);
}

function cookie() {
  if(!state.met) {
    show('COOKIE','Can we save the bakery?');
    portrait('Cookie','“The window is cracked, the oven needs work, and our sign is crooked. If we can sell enough treats to fix everything, we can stay open. Oreo, want to try my butter cookie recipe?”');
    choice('Let’s bake',()=>{
      state.met=true;
      save();
      backToBakery();
    },body,'primary');
    return;
  }
  if(state.power && !state.taught) {
    show('COOKIE','Teach Cookie to bake');
    portrait('Cookie','“You made the batter sparkle! Can you show me what goes into strawberry cake? I’ll help with every batch after that.”');
    mix(recipes[1].order,()=>{
      state.taught=true;
      save();
      show('COOKIE','You make a good team');
      portrait('Cookie','Cookie will help finish every batch you make from now on. Her extra treats earn 8 more coins per sale.');
      choice('Back to the bakery',backToBakery,body,'primary');
    });
    return;
  }
  show('COOKIE',state.taught?'Oreo’s baking partner':'The mixing bowl is ready');
  portrait('Cookie',state.taught?'“I’ll box up an extra treat with each batch. You do the magic, and I’ll make sure every box looks lovely.”':'“I left everything you need on the baking table. Start with butter cookies.”');
  choice('Back to the bakery',backToBakery,body,'primary');
}

function bake() {
  if(!state.met) {
    show('BAKING TABLE','Cookie has a recipe');
    copy('Talk to Cookie first. She’ll tell you what the bakery needs.');
    return;
  }
  show('BAKING TABLE','Choose a recipe');
  copy(state.power?'Every batch you bake goes to the display, ready to sell.':'Try the butter cookies for your first batch.');
  const options=node('div','','choices');
  body.append(options);
  for(const recipe of recipes) {
    const button=choice(recipe.icon+' '+recipe.name,()=>{
      show('BAKING TABLE','Mix '+recipe.name.toLowerCase());
      copy('Add the ingredients in the order shown.');
      let clean=true;
      mix(recipe.order,()=>whiskBatter(recipe,clean),()=>{ clean=false; });
      body.querySelector('button')?.focus();
    },options,'choice',recipe.price+' coins per batch');
    button.disabled=!state.power && recipe.id!=='cookies';
  }
}

function whiskBatter(recipe,clean) {
  show('MIXING BOWL','Whisk the batter');
  copy('Stir in circles at a steady pace. You can also tap Whisk about once a second.');
  const bowl=node('button','','mix-bowl');
  bowl.type='button';
  bowl.setAttribute('aria-label','Whisk the batter');
  const surface=node('span','','batter');
  const whisk=node('span','╱','whisk');
  bowl.append(surface,whisk);
  const progress=node('progress','','whisk-progress');
  progress.max=5;
  progress.value=0;
  progress.setAttribute('aria-label','Batter mixed');
  const feedback=node('div','Start with a smooth, steady stir.','feedback');
  feedback.setAttribute('role','status');
  const options=node('div','','choices row');
  body.append(bowl,progress,feedback,options);

  let volume=0,angle=0,pointer=null,sampleTime=0,previousAngle=0,swept=0,lastTap=0;
  const lower=state.power?2.4:3.2;
  const upper=state.power?14:11;
  function stir(speed,amount) {
    if(speed<lower) feedback.textContent='A little quicker. The batter is still lumpy.';
    else if(speed>upper) feedback.textContent='Ease up. Keep the whisk moving smoothly.';
    else {
      volume=Math.min(5,volume+amount);
      progress.value=volume;
      bowl.style.setProperty('--mixed',volume/5);
      feedback.textContent=volume>=4?'Almost smooth.':'Good pace. The batter is smoothing out.';
    }
    if(volume===5) ovenHeat(recipe,clean);
  }
  function tap() {
    const now=performance.now();
    angle+=1.4;
    bowl.style.setProperty('--whisk-angle',angle+'rad');
    if(lastTap===0 || now-lastTap>1900) feedback.textContent='Good start. Keep tapping at the same steady pace.';
    else stir(5.2/((now-lastTap)/1000),1);
    lastTap=now;
  }

  function pointerAngle(event) {
    const rect=bowl.getBoundingClientRect();
    return Math.atan2(event.clientY-rect.top-rect.height/2,event.clientX-rect.left-rect.width/2);
  }
  bowl.addEventListener('pointerdown',event=>{
    if(pointer!==null || (event.pointerType==='mouse' && event.button!==0)) return;
    pointer=event.pointerId;
    bowl.setPointerCapture(pointer);
    previousAngle=pointerAngle(event);
    sampleTime=performance.now();
    swept=0;
  });
  bowl.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer) return;
    const next=pointerAngle(event),now=performance.now(),change=next-previousAngle;
    const shortest=Math.atan2(Math.sin(change),Math.cos(change));
    angle+=shortest;
    swept+=shortest;
    previousAngle=next;
    bowl.style.setProperty('--whisk-angle',angle+'rad');
    if(now-sampleTime<180) return;
    const rotation=Math.abs(swept);
    stir(rotation/((now-sampleTime)/1000),rotation*.39);
    swept=0;
    sampleTime=now;
  });
  bowl.addEventListener('lostpointercapture',()=>{ pointer=null; });
  bowl.addEventListener('click',event=>{ if(event.detail===0) tap(); });
  choice('Whisk',tap,options);
}

function ovenHeat(recipe,clean) {
  show('OVEN','Take the tray out');
  copy(recipe.name+' are ready to come out at '+recipe.heat+'°C. Adjust the heat, then take out the tray when the thermometer reaches that temperature.');
  let heat=150;
  const chamber=node('div','','oven-chamber');
  const temperature=node('output',heat+'°C','oven-temperature');
  temperature.setAttribute('aria-label','Current oven temperature');
  const tray=node('div','','oven-tray');
  tray.append(...Array.from({length:5},()=>node('i')));
  chamber.append(temperature,tray);
  const options=node('div','','choices row');
  const feedback=node('div','','feedback');
  feedback.setAttribute('role','status');
  body.append(chamber,options,feedback);
  function adjust(amount) {
    heat=Math.max(120,Math.min(230,heat+amount));
    temperature.textContent=heat+'°C';
    chamber.style.setProperty('--heat',(heat-120)/110);
    feedback.textContent=heat<recipe.heat?'The tray needs a little more heat.':heat>recipe.heat?'The oven is too hot. Turn it down.':'The tray has reached the recipe temperature.';
  }
  choice('− Lower heat',()=>adjust(-10),options);
  choice('+ Raise heat',()=>adjust(10),options);
  choice('Take tray out',()=>{
    if(heat===recipe.heat) finishBatch(recipe,clean);
    else adjust(0);
  },body,'primary');
  chamber.style.setProperty('--heat',(heat-120)/110);
}

function finishBatch(recipe, perfect) {
  const discovered=!state.power;
  state.power=true;
  state.stock.push({id:recipe.id,perfect});
  save();
  magicUntil=performance.now()+2700;
  show(discovered?'PURRFECT BAKING':'BATCH COMPLETE',discovered?'Oreo discovers her superpower!':recipe.name+' are ready');
  if(discovered) {
    portrait('Oreo','Golden sparks leap from Oreo’s paws as she bakes. She can now use Purrfect Baking to pull a tray at just the right moment. Go show Cookie!');
  } else {
    copy(perfect?'A purrfect batch. Your treats are ready to sell with a 6-coin bonus.':'Your treats are ready to sell at the counter.');
  }
  choice('Back to the bakery',()=>{
    magicUntil=performance.now()+2700;
    backToBakery();
  },body,'primary');
}

function sell() {
  show('SALES COUNTER','Sell your baked goods');
  if(!state.stock.length) {
    copy('The display is empty. Bake a batch to fill it.');
    return;
  }
  const total=state.stock.reduce((sum,item)=>sum+recipes.find(recipe=>recipe.id===item.id).price+(item.perfect?6:0)+(state.taught?8:0),0);
  copy(state.stock.length+' '+(state.stock.length===1?'batch is':'batches are')+' ready to sell for '+total+' coins.');
  choice('Sell for '+total+' coins',()=>{
    state.coins+=total;
    state.stock=[];
    save();
    backToBakery();
    toast('Sold! +'+total+' coins');
  },body,'primary');
}

function finishRepair(repair) {
  state.coins-=repair.cost;
  state.repaired.push(repair.id);
  save();
  if(state.repaired.length===repairs.length) {
    show('BAKERY RESTORED','The bakery is saved!');
    copy('Morning light spills through the new window. Cookie puts a fresh cake in the display, the oven is warm, and the repaired sign is ready to welcome customers.');
    portrait('Cookie','“We did it, Oreo. There’s room on the menu for whatever you want to bake next.”');
    choice('Keep baking',backToBakery,body,'primary');
    return;
  }
  backToBakery();
  toast(repair.name+' · Complete!');
}

function windowPuzzle(repair) {
  show('WINDOW','Fit three new panes');
  copy('The empty spaces are square on the left, round in the middle, and arched on the right.');
  const order=['Square','Round','Arched'];
  const steps=node('div','','steps');
  const spaces=order.map((_,i)=>node('span',String(i+1),'step'));
  steps.append(...spaces);
  const options=node('div','','choices row');
  const feedback=node('div','','feedback');
  feedback.setAttribute('role','status');
  body.append(steps,options,feedback);
  let index=0;
  for(const [name,icon] of [['Arched','∩'],['Square','□'],['Round','○']]) choice(icon+' '+name,()=>{
    if(name!==order[index]) {
      feedback.textContent='Try a different pane for space '+(index+1)+'.';
      return;
    }
    spaces[index].textContent=icon+' '+name;
    spaces[index].classList.add('done');
    index++;
    feedback.textContent='That pane fits!';
    if(index===order.length) finishRepair(repair);
  },options);
}

function ovenPuzzle(repair) {
  show('OVEN','Tune three oven dials');
  copy('Cookie’s test settings are Heat 180°, Fan 2, Timer 12 min. Click a dial to cycle through its settings.');
  const dials=[
    {name:'Heat',values:['160°','180°','200°'],target:1,current:0},
    {name:'Fan',values:['1','2','3'],target:1,current:2},
    {name:'Timer',values:['8 min','10 min','12 min'],target:2,current:0}
  ];
  const options=node('div','','choices row');
  const feedback=node('div','','feedback');
  feedback.setAttribute('role','status');
  body.append(options,feedback);
  for(const dial of dials) choice(dial.name+' '+dial.values[dial.current],event=>{
    dial.current=(dial.current+1)%dial.values.length;
    event.currentTarget.textContent=dial.name+' '+dial.values[dial.current];
  },options);
  choice('Test the oven',()=>{
    if(dials.every(dial=>dial.current===dial.target)) finishRepair(repair);
    else feedback.textContent='Check the dials against Cookie’s settings and test again.';
  },body,'primary');
}

function signPuzzle(repair) {
  show('SHOP SIGN','Balance the sign');
  copy('The right side is too low. Use the wedges to bring the sign to level.');
  let tilt=3;
  const sign=node('div','OREO’S BAKERY','repair-sign');
  const options=node('div','','choices row');
  const feedback=node('div','','feedback');
  feedback.setAttribute('role','status');
  body.append(sign,options,feedback);
  const balance=()=>{
    sign.style.transform='rotate('+(tilt*5)+'deg)';
    feedback.textContent=tilt===0?'Level!':tilt>0?'Right low by '+tilt+' '+(tilt===1?'notch.':'notches.'):'Left low by '+Math.abs(tilt)+' '+(tilt===-1?'notch.':'notches.');
  };
  choice('Raise the left',()=>{ tilt=Math.min(6,tilt+1); balance(); },options);
  choice('Raise the right',()=>{ tilt=Math.max(-6,tilt-1); balance(); },options);
  choice('Secure the sign',()=>{
    if(tilt===0) finishRepair(repair);
    else feedback.textContent='Level the sign before securing it.';
  },body,'primary');
  balance();
}

function repairStation(id) {
  const repair=repairs.find(item=>item.id===id);
  show(repair.name.toUpperCase(),state.repaired.includes(id)?'Repaired':repair.cost+' coins to repair');
  if(state.repaired.includes(id)) {
    copy('Oreo and Cookie have already fixed this.');
    return;
  }
  if(state.coins<repair.cost) {
    copy('Sell baked goods to earn '+(repair.cost-state.coins)+' more coins for this repair.');
    return;
  }
  copy('Complete the puzzle to make the repair. The coins are spent when you finish.');
  const puzzles={window:windowPuzzle,oven:ovenPuzzle,sign:signPuzzle};
  choice('Start repair',()=>puzzles[id](repair),body,'primary');
}

function interact(station) {
  destination=null;
  route=[];
  actor.moving=false;
  const dx=station.mx-actor.x,dz=station.mz-actor.z;
  if(Math.hypot(dx,dz)>.15) actor.facing=Math.atan2(-dx,-dz);
  const actions={cookie,bake,sell};
  const villageCopy={
    bridge:'The stream carries cherry petals under Oreo’s paws.',
    tea:'Green tea and sweet rice cakes are on the tea house counter.',
    onsen:'Oreo rests beside the warm stones while steam drifts off the spring.',
    temple:'A little bell hangs under the temple roof. Oreo pauses on the steps.'
  };
  if(station.id==='outside') setArea('village');
  else if(station.id==='home') setArea('bakery');
  else if(station.id in villageCopy) toast(villageCopy[station.id]);
  else if(actions[station.id]) actions[station.id]();
  else repairStation(station.id);
}

function clearBetween(a,b) {
  const length=distance(a,b);
  const samples=Math.ceil(length/.09);
  for(let i=1;i<=samples;i++) {
    const n=i/samples;
    if(!walkable(a.x+(b.x-a.x)*n,a.z+(b.z-a.z)*n)) return false;
  }
  return true;
}

function pathTo(start,end) {
  if(clearBetween(start,end)) return [end];
  const spacing=.38;
  const [size,rows]=area==='village'?[72,55]:[34,26];
  const offsetX=(size-1)/2,offsetZ=(rows-1)/2;
  const point=(x,z)=>({x:(x-offsetX)*spacing,z:(z-offsetZ)*spacing});
  const from=[Math.round(start.x/spacing+offsetX),Math.round(start.z/spacing+offsetZ)];
  const key=(x,z)=>z*size+x;
  const queue=[{x:from[0],z:from[1],at:start,previous:null}];
  const visited=new Set([key(...from)]);
  for(let i=0;i<queue.length;i++) {
    const current=queue[i];
    if(clearBetween(current.at,end)) {
      const path=[end];
      for(let step=current;step.previous;step=step.previous) path.push(step.at);
      return path.reverse();
    }
    for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]) {
      const x=current.x+dx,z=current.z+dz;
      const at=point(x,z);
      const index=key(x,z);
      if(x<0 || z<0 || x>=size || z>=rows || visited.has(index) || !clearBetween(current.at,at)) continue;
      visited.add(index);
      queue.push({x,z,at,previous:current});
    }
  }
  return [];
}

function select(station) {
  if(!playing || panel.open) return;
  route=pathTo(actor,station);
  if(route.length) destination=station;
  else {
    destination=null;
    toast('Walk around the furniture and try again.');
  }
}

const getNear=()=>stations.reduce((nearest,station)=>{
  const range=distance(actor,station);
  return range<1.03 && (!nearest || range<distance(actor,nearest)) ? station : nearest;
},null);

const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
window.addEventListener('keydown',event=>{
  if(!playing || panel.open || event.altKey || event.metaKey || event.ctrlKey) return;
  if(movement.has(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
  if(event.code==='KeyE' && !event.repeat) {
    const station=getNear();
    if(station) interact(station);
    else toast('Move closer to a station to use it.');
  }
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>keys.clear());

function moveBy(dx,dz) {
  const x=actor.x,z=actor.z;
  if(walkable(x+dx,z)) actor.x+=dx;
  if(walkable(actor.x,z+dz)) actor.z+=dz;
  const traveled=Math.hypot(actor.x-x,actor.z-z);
  actor.moving=traveled>.0001;
  actor.steps+=traveled;
  if(actor.moving) actor.facing=Math.atan2(-dx,-dz);
}

function updateActor(dt) {
  actor.moving=false;
  if(!playing || panel.open) return;
  const pressed=(first,second)=>Number(keys.has(first)||keys.has(second));
  const x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft');
  const z=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
  if(x || z) {
    route=[];
    destination=null;
    const {x:right,z:back}=world.right;
    const speed=(pressed('ShiftLeft','ShiftRight')?5.7:3.6)*dt/Math.hypot(x,z);
    moveBy((right*x-back*z)*speed,(back*x+right*z)*speed);
    return;
  }
  const point=route[0];
  if(!point) return;
  const remaining=distance(actor,point);
  const speed=(area==='village'?5.7:4.2)*dt;
  if(remaining<=speed || remaining<.001) {
    actor.x=point.x;
    actor.z=point.z;
    route.shift();
    if(!route.length && destination) interact(destination);
  } else {
    const dx=(point.x-actor.x)*speed/remaining,dz=(point.z-actor.z)*speed/remaining;
    actor.x+=dx;
    actor.z+=dz;
    actor.facing=Math.atan2(-dx,-dz);
    actor.steps+=speed;
    actor.moving=true;
  }
}

function frame(now) {
  const dt=Math.min(.12,(now-last)/1000);
  last=now;
  if(playing) {
    updateActor(dt);
    actor.y=area==='village'?villageFloor(actor.x,actor.z):0;
    world.render(actor,now/1000,reduced.matches,now<magicUntil);
    const near=getNear();
    for(const station of stations) {
      const button=buttons.get(station.id);
      const [x,y]=world.project(station.mx,station.my,station.mz);
      const scene=$('scene');
      const visible=x>button.offsetWidth/2+2 && x<scene.clientWidth-button.offsetWidth/2-2 && y>61 && y<scene.clientHeight-23;
      button.style.visibility=visible?'visible':'hidden';
      button.style.left=x+'px';
      button.style.top=y+'px';
      button.classList.toggle('near',near===station);
      button.lastElementChild.hidden=near!==station;
    }
  }
  requestAnimationFrame(frame);
}

try {
  world=createWorld($('scene'));
  for(const station of [...bakeryStations,...villageStations]) {
    const button=node('button',station.name,'station');
    button.type='button';
    const hint=node('kbd','E');
    hint.hidden=true;
    hint.setAttribute('aria-hidden','true');
    button.append(hint);
    button.hidden=!stations.includes(station);
    button.addEventListener('click',()=>select(station));
    buttons.set(station.id,button);
    $('stations').append(button);
  }
  $('scene').addEventListener('click',event=>{
    if(!playing || panel.open) return;
    const point=world.groundAt(event.clientX,event.clientY);
    if(!point || !walkable(point.x,point.z)) return;
    destination=null;
    route=pathTo(actor,point);
  });
  refresh();
  $('start').disabled=false;
  $('start').textContent=state.met?'Continue baking →':'Open the bakery →';
  $('start').addEventListener('click',()=>{
    playing=true;
    document.body.classList.add('playing');
    $('journal').hidden=false;
    $('intro').hidden=true;
    $('stations').hidden=false;
    $('room-label').hidden=false;
    $('journal').focus({preventScroll:true});
  });
  requestAnimationFrame(frame);
} catch (error) {
  $('start').hidden=true;
  $('load-error').hidden=false;
  $('load-error').textContent='The 3D bakery could not open. Try a browser with WebGL 2 enabled.';
  console.error(error);
}
