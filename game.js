import { createWorld, stations as bakeryStations, walkable as bakeryWalkable } from './world.js?v=shop';
import { villageStations, villageWalkable, villageFloor } from './village.js?v=shop';
import { catchIngredients, bakeTray, repairWindow, repairPipes, balanceSign } from './minigames.js?v=shop';

import { effect, effectsMuted, prepareEffects, toggleEffects } from './effects.js';
import { hopDuration, sampleHop } from './cat-motion.js';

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
const storage = 'oreos-bakery-progress-v1';
const $ = id => document.getElementById(id);
const panel = $('panel');
const body = $('panel-body');
const keys = new Set();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const actor = {x:0, y:0, z:2.77, facing:.57, steps:0, moving:false};
const buttons = new Map();
const stick=$('move-stick');
const soundButton=$('sound');
const quickSound=$('quick-sound');
const hopButton=$('hop');
function showSoundSetting(muted) {
  soundButton.textContent=muted?'Sound effects off':'Sound effects on';
  for(const button of [soundButton,quickSound]) button.setAttribute('aria-pressed',String(!muted));
  $('sound-icon').textContent=muted?'🔇':'🔊';
}
showSoundSetting(effectsMuted());
for(const button of [soundButton,quickSound]) button.addEventListener('click',()=>showSoundSetting(toggleEffects()));
const touchMove={x:0,z:0};
let stickPointer=null;

function stopStick() {
  const pointer=stickPointer;
  stickPointer=null;
  touchMove.x=touchMove.z=0;
  stick.style.removeProperty('--stick-x');
  stick.style.removeProperty('--stick-y');
  if(pointer!==null && stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
}

function steer(event) {
  const bounds=stick.getBoundingClientRect();
  const radius=bounds.width*.29;
  const dx=event.clientX-bounds.left-bounds.width/2;
  const dz=event.clientY-bounds.top-bounds.height/2;
  const length=Math.hypot(dx,dz);
  const size=Math.min(1,length/radius);
  const travel=length<3?0:size;
  touchMove.x=length?travel*dx/length:0;
  touchMove.z=length?travel*dz/length:0;
  stick.style.setProperty('--stick-x',touchMove.x*radius+'px');
  stick.style.setProperty('--stick-y',touchMove.z*radius+'px');
}

stick.addEventListener('pointerdown',event=>{
  if(stickPointer!==null || event.button!==0) return;
  event.preventDefault();
  stickPointer=event.pointerId;
  stick.setPointerCapture(stickPointer);
  steer(event);
});
window.addEventListener('pointermove',event=>{
  if(event.pointerId!==stickPointer) return;
  if(event.pointerType==='mouse' && event.buttons===0) stopStick();
  else steer(event);
});
for(const type of ['pointerup','pointercancel']) {
  window.addEventListener(type,event=>{ if(event.pointerId===stickPointer) stopStick(); });
}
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
let goalStation=null;
let atCounter=false;

function kitchenView(enabled) {
  atCounter=enabled;
  keys.clear();
  stopStick();
  route=[];
  destination=null;
  actionPrompt.hidden=true;
  document.body.classList.toggle('counter-view',enabled);
  $('counter').hidden=!enabled;
  $('return-counter').hidden=enabled;
  for(const control of [stick,hopButton,$('stations'),$('room-label'),$('hud-goal')]) control.hidden=enabled;
  document.body.classList.remove('notebook-open');
  $('journal').setAttribute('aria-expanded','false');
  refresh();
}

$('return-counter').onclick=()=>{
  if(area==='village') setArea('bakery');
  kitchenView(true);
};
async function explore(village=false) {
  const button=$('explore');
  if(button.disabled) return;
  button.disabled=true;
  button.textContent='Opening…';
  try {
    if(!world) world=await createWorld($('scene'));
    if(village) setArea('village');
    kitchenView(false);
  } catch(error) {
    console.error(error);
    toast('3D needs WebGL 2. You can keep baking here.');
  } finally {
    button.disabled=false;
    button.textContent='Explore 3D';
  }
};

$('explore').onclick=()=>explore();

function counterChoices(target,title) {
  const lines={
    cookie:state.power?'Oreo, can you teach me that sparkling trick?':'Oreo, I need your help to save our bakery.',
    bake:state.power?'Let’s bake a batch to pay for the repairs.':'Let’s start with butter cookies, Oreo.',
    sell:'The treats are ready. Shall we open the counter?',
    window:'We can finally replace the cracked glass!',
    oven:'We have enough coins to get the oven working properly.',
    sign:'Let’s hang our sign so everyone can find us.'
  };
  $('line').textContent=lines[target] || 'We saved the bakery! What shall we make today?';
  const next=target || (state.stock.length?'sell':'bake');
  $('advance').textContent=target?title:next==='sell'?'Sell treats':'Bake again';
  $('advance').onclick=()=>select(bakeryStations.find(s=>s.id===next));
  const extra=state.stock.length && next!=='sell'?'sell':'bake';
  $('extra').hidden=!state.met || extra===next;
  $('extra').textContent=extra==='sell'?'Sell treats':'Bake';
  $('extra').onclick=extra==='sell'?sell:bake;
}
for(let i=0;i<26;i++) {
  const star=document.createElement('i');
  star.textContent='✦';
  star.style.cssText='left:'+(27+26*Math.random())+'%;bottom:'+(22+25*Math.random())+'%;animation-delay:-'+(Math.random()*4)+'s';
  $('glitter').append(star);
}

let hopTime=hopDuration, hopFacing=0,hopForward=0;

function hop() {
  if(!playing || panel.open || hopTime<hopDuration) return;
  hopTime=0;
  hopFacing=actor.facing;
  hopButton.setAttribute('aria-disabled','true');
}

hopButton.addEventListener('pointerdown',event=>{
  if(event.button!==0) return;
  event.preventDefault();
  hop();
});
hopButton.addEventListener('click',event=>{ if(event.detail===0) hop(); });

$('pause').addEventListener('click',()=>{
  show('OREO’S BAKERY','Paused');
  choice('Resume',backToBakery,body,'primary').focus();
  choice('How to play',showControls);
});
const actionPrompt=$('interact');

$('hud-goal').addEventListener('click',()=>{
  if(goalStation) select(goalStation);
});
actionPrompt.addEventListener('click',()=>{
  const station=getNear();
  if(station && !panel.open) interact(station);
});

function setArea(next) {
  area=next;
  hopTime=hopDuration;
  hopForward=0;
  actor.hop=null;
  actor.lift=0;
  hopButton.removeAttribute('aria-disabled');
  const outside=next==='village';
  stations=outside?villageStations:bakeryStations;
  walkable=outside?villageWalkable:bakeryWalkable;
  route=[];
  destination=null;
  const exit=bakeryStations.find(station=>station.id==='outside');
  Object.assign(actor,outside?{x:-6.57,y:0,z:4.03,facing:-1.39}:{x:exit.x,y:0,z:exit.z,facing:.78});
  $('area-name').textContent=outside?'Sakura village':'The bakery';
  $('map').setAttribute('aria-label',outside?'Village map':'Places');
  $('map').querySelector('.tool-label').textContent=outside?'Village map':'Places';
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
  show(area==='village'?'SAKURA VILLAGE':'OREO’S BAKERY','Where to?');
  copy(atCounter?'Choose a station to use it.':'Choose a place and Oreo will walk there.');
  const options=node('div','','choices');
  body.append(options);
  for(const station of stations) choice(station.name,()=>{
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
  counterChoices(target,title);
  $('coins').textContent=state.coins;
  $('goal').textContent=title;
  $('goal-copy').textContent=detail;
  goalStation=target ? stations.find(station=>station.id===(area==='village'?'home':target)) : null;
  $('hud-goal').disabled=!goalStation;
  $('hud-goal-label').textContent=goalStation?.id==='home'?'Back to the bakery':title;
  $('hud-repairs').textContent=state.repaired.length+' / '+repairs.length+' repairs';
  $('hud-repair-progress').value=state.repaired.length;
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
  for(const [id,button] of buttons) button.classList.toggle('task',id===goalStation?.id);
  world?.ready(state.repaired);
}

function save() {
  try { localStorage.setItem(storage,JSON.stringify(state)); } catch {}
  refresh();
}

function show(label,title) {
  keys.clear();
  stopStick();
  actionPrompt.hidden=true;
  panel.classList.remove('story-panel','baking-panel');
  $('panel-label').textContent=label;
  $('panel-title').textContent=title;
  body.replaceChildren();
  if(!panel.open) panel.showModal();
  panel.scrollTop=0;
}

function backToBakery() { panel.close(); }
$('close').addEventListener('click',backToBakery);
panel.addEventListener('close',()=>{ keys.clear(); });
$('guide').addEventListener('click',showControls);
function showControls() {
  show('CONTROLS','How to play');
  copy('Follow Cookie’s suggestions at the counter. Places opens any station. Choose Explore 3D to walk around, then Kitchen view to return.');
  copy('Drag the left stick or use WASD to move. Tap Hop or press Space to hop. When you reach a station, tap the action button or press E.');
  copy('Talk to Cookie, then use the baking table. Catch the ingredients, whisk the batter, then pull your tray out at the recipe heat. Sell batches for coins. Complete the three repair puzzles to save the bakery.');
  copy('Drag the scene to look around. Tap a place on screen or use the Places menu to walk there. Take Village lane to head outside. Your bakery progress saves in this browser.');
  choice('Back to the bakery',backToBakery,body,'primary');
}

const stories={
  opening:{
    label:'BEFORE OPENING', title:'Can we save the bakery?', art:'./story-opening.jpg',
    alt:'Cookie kneels beside Oreo in the quiet bakery, holding the recipe book.',
    speaker:'Cookie', line:'“The oven needs work, and the window’s cracked. If we sell enough treats to fix them, we can stay open. Oreo, want to try baking butter cookies with me?”'
  },
  magic:{
    label:'PURRFECT BAKING', title:'Oreo discovers her superpower!', art:'./cover.jpg',
    alt:'Cookie watches Oreo stir batter as golden sparks spiral around the bowl.',
    speaker:'Cookie', line:'“Oreo, your paws are glowing! I’ve never seen batter come together like that. Can you teach me?”'
  },
  partners:{
    label:'TWO BAKERS', title:'A little help from Cookie', art:'./kitchen-counter.jpg',
    alt:'Cookie ties on a pink apron and checks the recipe while Oreo peeks over the counter.',
    speaker:'Cookie', line:'“I did it! You stir, I’ll pack the boxes. We’ll earn 8 extra coins on every batch we sell together.”'
  },
  reopening:{
    label:'BAKERY RESTORED', title:'The bakery is saved!', art:'./story-opening-day.jpg',
    alt:'Cookie and Oreo stand beside a full pastry case in the reopened bakery.',
    speaker:'Cookie', line:'“We did it, Oreo. The window’s fixed, the oven’s warm, and the doors are open. What should we bake next?”'
  }
};

function showStories() {
  show('NOTEBOOK','Story scenes');
  const list=node('div','','choices');
  body.append(list);
  const available=[stories.opening];
  if(state.power) available.push(stories.magic);
  if(state.taught) available.push(stories.partners);
  if(state.repaired.length===repairs.length) available.push(stories.reopening);
  for(const story of available) choice(story.title,()=>cutscene(story,'Back to stories',showStories),list);
}

$('story').addEventListener('click',showStories);

function cutscene({label,title,art,alt,speaker,line},buttonText,onContinue) {
  show(label,title);
  panel.classList.add('story-panel');
  const still=node('img','','story-art');
  still.src=art;
  still.alt=alt;
  const dialogue=node('div','','story-dialogue');
  dialogue.append(node('span',speaker,'small'),node('p',line));
  body.append(still,dialogue);
  choice(buttonText,onContinue,dialogue,'primary');
}

function cookie() {
  if(!state.met) {
    cutscene(stories.opening,'Let’s bake',()=>{
      state.met=true;
      save();
      backToBakery();
    });
    return;
  }
  if(state.power && !state.taught) {
    show('COOKIE','Teach Cookie to bake');
    portrait('Cookie','“You made the batter sparkle! Can you show me what goes into strawberry cake? I’ll help with every batch after that.”');
    choice('Show Cookie',()=>{
      show('LESSON WITH COOKIE','Catch the cake ingredients');
      catchIngredients(body,recipes[1].order,()=>{
        state.taught=true;
        save();
        cutscene(stories.partners,'Back to the bakery',backToBakery);
      },{gentle:reduced.matches});
    },body,'primary');
    return;
  }
  show('COOKIE',state.taught?'Oreo’s baking partner':'The mixing bowl is ready');
  portrait('Cookie',state.taught?'“I’ll box up an extra treat with each batch. You do the magic, and I’ll make sure every box looks lovely.”':'“I left everything you need on the baking table. Start with butter cookies.”');
  choice('Back to the bakery',backToBakery,body,'primary');
}

function bakingScene(recipe,title,step) {
  show(recipe.name.toUpperCase(),title);
  panel.classList.add('baking-panel');
  const sequence=node('ol','','baking-sequence');
  sequence.setAttribute('aria-label','Recipe steps');
  for(const [index,label] of ['Ingredients','Whisk','Bake'].entries()) {
    const item=node('li',label,index<step?'complete':'');
    if(index===step) item.setAttribute('aria-current','step');
    sequence.append(item);
  }
  body.append(sequence);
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
      bakingScene(recipe,'Catch the ingredients',0);
      copy('Catch the ingredient shown above the counter. Dodge the extras.');
      catchIngredients(body,recipe.order,clean=>whiskBatter(recipe,clean),{gentle:reduced.matches});
    },options,'choice',recipe.price+' coins per batch');
    button.disabled=!state.power && recipe.id!=='cookies';
  }
}

function whiskBatter(recipe,clean) {
  bakingScene(recipe,'Whisk the batter',1);
  copy('Stir in circles at a steady pace. You can also tap Whisk about once a second.');
  const bowl=node('button','','mix-bowl');
  bowl.type='button';
  bowl.setAttribute('aria-label','Whisk the batter');
  const surface=node('span','','batter');
  const whisk=node('span','','whisk');
  bowl.append(surface,whisk);
  const progress=node('progress','','whisk-progress');
  progress.max=5;
  progress.value=0;
  progress.setAttribute('aria-label','Batter mixed');
  const feedback=node('div','Start with a smooth, steady stir.','feedback');
  feedback.setAttribute('role','status');
  const options=node('div','','choices row');
  const counter=node('div','','whisk-counter');
  counter.append(bowl);
  body.append(counter,progress,feedback,options);

  let volume=0,angle=0,pointer=null,sampleTime=0,previousAngle=0,swept=0,lastTap=0;
  const lower=state.power?2.4:3.2;
  const upper=state.power?14:11;
  function stir(speed,amount) {
    if(speed<lower) feedback.textContent='A little quicker. The batter is still lumpy.';
    else if(speed>upper) feedback.textContent='Ease up. Keep the whisk moving smoothly.';
    else {
      effect('whisk');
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
  bowl.focus({preventScroll:true});
}

function ovenHeat(recipe,clean) {
  bakingScene(recipe,'Set the oven',2);
  copy('The heat rises in pulses. Press Pull tray when the thermometer reaches the recipe mark.');
  bakeTray(body,recipe,()=>finishBatch(recipe,clean));
}

function finishBatch(recipe, perfect) {
  const discovered=!state.power;
  state.power=true;
  state.stock.push({id:recipe.id,perfect});
  save();
  magicUntil=performance.now()+2700;
  const back=()=>{
    magicUntil=performance.now()+2700;
    backToBakery();
  };
  if(discovered) {
    cutscene(stories.magic,'Back to the bakery',back);
  } else {
    show('BATCH COMPLETE',recipe.name+' are ready');
    copy(perfect?'A purrfect batch. Your treats are ready to sell with a 6-coin bonus.':'Your treats are ready to sell at the counter.');
    choice('Back to the bakery',back,body,'primary');
  }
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
    cutscene(stories.reopening,'Keep baking',backToBakery);
    return;
  }
  backToBakery();
  toast(repair.name+' · Complete!');
}

function windowPuzzle(repair) {
  show('WINDOW','Fit the stained glass');
  repairWindow(body,()=>finishRepair(repair));
}

function ovenPuzzle(repair) {
  show('OVEN','Reconnect the heat pipes');
  repairPipes(body,()=>finishRepair(repair));
}

function signPuzzle(repair) {
  show('SHOP SIGN','Balance the hanging sign');
  balanceSign(body,()=>finishRepair(repair));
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
  const [size,rows]=area==='village'?[72,55]:[58,44];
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
  if(atCounter) {
    if(station.id==='outside') {
      explore(true);
      return;
    }
    if(station.id==='cookie') cookie();
    else if(station.id==='bake') bake();
    else if(station.id==='sell') sell();
    else repairStation(station.id);
    return;
  }
  route=pathTo(actor,station);
  if(route.length) destination=station;
  else {
    destination=null;
    toast('Walk around the furniture and try again.');
  }
}

function describeAction(station) {
  const repair=repairs.find(item=>item.id===station.id);
  if(repair) {
    if(!state.repaired.includes(repair.id) && state.coins>=repair.cost) return repair.name;
    return 'Inspect the '+station.name.toLowerCase();
  }
  const labels={
    cookie:state.power && !state.taught?'Teach Cookie to bake':'Talk to Cookie',
    bake:state.met?'Choose a recipe':'Check the baking table',
    sell:state.stock.length?'Sell your baked goods':'Check the sales counter',
    outside:'Visit Sakura Village',
    home:'Enter the bakery',
    bridge:'Watch the stream',
    tea:'Visit the tea house',
    onsen:'Rest by the onsen',
    temple:'Visit the temple'
  };
  return labels[station.id] || station.name;
}

function updatePrompt(station) {
  const label=station ? describeAction(station) : '';
  const text=$('interact-label');
  if(text.textContent!==label) text.textContent=label;
  actionPrompt.hidden=!station;
}

const getNear=()=>stations.reduce((nearest,station)=>{
  const range=distance(actor,station);
  return range<1.03 && (!nearest || range<distance(actor,nearest)) ? station : nearest;
},null);

const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
window.addEventListener('keydown',event=>{
  if(atCounter || !playing || panel.open || event.altKey || event.metaKey || event.ctrlKey) return;
  if(event.code==='KeyQ' || event.code==='KeyR') world.look(event.code==='KeyQ'?15:-15,0);
  if(movement.has(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
  if(event.code==='Space' && !event.repeat && !event.target.closest?.('button,a,input')) {
    event.preventDefault();
    hop();
  }
  if(event.code==='KeyE' && !event.repeat) {
    const station=getNear();
    if(station) interact(station);
    else toast('Move closer to a station to use it.');
  }
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>{ keys.clear(); stopStick(); });

function moveBy(dx,dz,dt) {
  const x=actor.x,z=actor.z;
  if(walkable(x+dx,z)) actor.x+=dx;
  if(walkable(actor.x,z+dz)) actor.z+=dz;
  const traveled=Math.hypot(actor.x-x,actor.z-z);
  actor.moving=traveled>.0001;
  actor.steps+=traveled;
  if(actor.moving) turnToward(actor.x-x,actor.z-z,dt);
}

function turnToward(dx,dz,dt) {
  const facing=Math.atan2(-dx,-dz);
  const delta=facing-actor.facing;
  actor.facing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*21));
}

function updateActor(dt) {
  actor.moving=false;
  if(!playing || panel.open) return;
  const pressed=(first,second)=>Number(keys.has(first)||keys.has(second));
  const x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+touchMove.x;
  const z=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')+touchMove.z;
  const gather=actor.hop?.gather || 0;
  const pace=1-.55*gather;
  if(x || z) {
    route=[];
    destination=null;
    const {x:right,z:back}=world.right;
    const speed=(pressed('ShiftLeft','ShiftRight')?4.55:2.85)*pace*dt/Math.max(1,Math.hypot(x,z));
    moveBy((right*x-back*z)*speed,(back*x+right*z)*speed,dt);
    return;
  }
  const point=route[0];
  if(!point) {
    if(hopForward) moveBy(-Math.sin(hopFacing)*hopForward,-Math.cos(hopFacing)*hopForward,dt);
    return;
  }
  const remaining=distance(actor,point);
  const speed=(area==='village'?4.45:3.52)*pace*dt;
  if(remaining>.001) {
    const traveled=Math.min(remaining,speed);
    const dx=(point.x-actor.x)*traveled/remaining,dz=(point.z-actor.z)*traveled/remaining;
    actor.x+=dx;
    actor.z+=dz;
    actor.steps+=traveled;
    actor.moving=traveled>.0001;
    if(actor.moving) turnToward(dx,dz,dt);
  }
  if(remaining<=speed || remaining<.001) {
    route.shift();
    if(!route.length && destination) interact(destination);
  }
}

function frame(now) {
  const dt=Math.min(.12,(now-last)/1000);
  last=now;
  if(playing && !atCounter && !panel.open) {
    if(hopTime<hopDuration) {
      const previous=actor.hop?.air || 0;
      hopTime=Math.min(hopDuration,hopTime+dt);
      actor.hop=sampleHop(hopTime/hopDuration,reduced.matches?.29:.55);
      hopForward=(actor.hop.air-previous)*(reduced.matches?.50:.82);
      if(hopTime===hopDuration) {
        hopButton.removeAttribute('aria-disabled');
        actor.hop=null;
      }
    } else hopForward=0;
    actor.lift=actor.hop?.lift || 0;
    updateActor(dt);
    actor.y=(area==='village'?villageFloor(actor.x,actor.z):0)+actor.lift;
    world.render(actor,now/1000,reduced.matches,now<magicUntil);
    const near=destination ? null : getNear();
    updatePrompt(panel.open ? null : near);
    const bearing=$('goal-bearing');
    bearing.hidden=!goalStation;
    if(goalStation) bearing.style.transform='rotate('+world.bearing(actor,goalStation)+'rad)';
    const scene=$('scene');
    const hud=$('hud-goal').getBoundingClientRect();
    for(const station of stations) {
      const button=buttons.get(station.id);
      const [x,y]=world.project(station.mx,station.my,station.mz);
      const half=button.offsetWidth/2;
      const clearOfGoal=x+half<hud.left || x-half>hud.right || y+17<hud.top || y-17>hud.bottom;
      const visible=clearOfGoal && x>half+2 && x<scene.clientWidth-half-2 && y>61 && y<scene.clientHeight-23;
      button.style.visibility=visible?'visible':'hidden';
      button.style.left=x+'px';
      button.style.top=y+'px';
      button.classList.toggle('near',near===station);
    }
  }
  requestAnimationFrame(frame);
}

try {
  for(const station of [...bakeryStations,...villageStations]) {
    const button=node('button',station.name,'station');
    button.type='button';
    button.hidden=!stations.includes(station);
    button.addEventListener('click',()=>select(station));
    buttons.set(station.id,button);
    $('stations').append(button);
  }
  const scene=$('scene');
  let lookDrag=null,ignoreClickUntil=0;
  scene.addEventListener('pointerdown',event=>{
    if(!playing || panel.open || event.button!==0 || lookDrag) return;
    ignoreClickUntil=0;
    lookDrag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    scene.setPointerCapture(event.pointerId);
  });
  window.addEventListener('pointermove',event=>{
    if(event.pointerId!==lookDrag?.id) return;
    const dx=event.clientX-lookDrag.x,dy=event.clientY-lookDrag.y;
    if(!lookDrag.moved && Math.hypot(dx,dy)<6) return;
    lookDrag.moved=true;
    lookDrag.x=event.clientX;
    lookDrag.y=event.clientY;
    world.look(dx,dy);
  });
  for(const type of ['pointerup','pointercancel']) window.addEventListener(type,event=>{
    if(event.pointerId!==lookDrag?.id) return;
    if(lookDrag.moved) ignoreClickUntil=performance.now()+400;
    lookDrag=null;
  });
  scene.addEventListener('click',event=>{
    if(!playing || panel.open || performance.now()<ignoreClickUntil) return;
    const point=world.groundAt(event.clientX,event.clientY);
    if(!point || !walkable(point.x,point.z)) return;
    destination=null;
    route=pathTo(actor,point);
  });
  refresh();
  $('start').disabled=false;
  $('start').textContent=state.met?'Continue baking →':'Open the bakery →';
  $('start').addEventListener('click',()=>{
    prepareEffects();
    playing=true;
    document.body.classList.add('playing');
    for(const control of [$('journal'),$('map'),$('story'),quickSound,$('pause'),hopButton]) control.hidden=false;
    kitchenView(true);
    $('intro').hidden=true;
    document.querySelector('.stage').focus({preventScroll:true});
  });
  requestAnimationFrame(frame);
} catch (error) {
  $('start').hidden=true;
  $('load-error').hidden=false;
  $('load-error').textContent='The kitchen could not open. Please reload the game.';
  console.error(error);
}
