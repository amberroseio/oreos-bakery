import { effect } from './effects.js';

const food = { Butter:'🧈', Sugar:'🍬', Flour:'🌾', Eggs:'🥚', Strawberries:'🍓', Milk:'🥛', Cinnamon:'🪵' };
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));

function node(tag,className,text='') {
  const element=document.createElement(tag);
  element.className=className;
  element.textContent=text;
  return element;
}

function button(label,className,action) {
  const element=node('button',className,label);
  element.type='button';
  element.addEventListener('click',action);
  return element;
}

function status(text,polite=true) {
  const element=node('div','feedback',text);
  if(polite) element.setAttribute('role','status');
  return element;
}

function animate(element,update) {
  let previous=performance.now();
  function frame(now) {
    if(!element.isConnected || !element.closest('dialog')?.open) return;
    const elapsed=Math.min(.10,(now-previous)/1000);
    previous=now;
    update(elapsed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function drag(element,{start,move,drop,cancel}) {
  let active=null;
  element.addEventListener('dragstart',event=>event.preventDefault());
  element.addEventListener('pointerdown',event=>{
    if(active || event.button!==0) return;
    event.preventDefault();
    const pointer=event.pointerId;
    active=new AbortController();
    const options={signal:active.signal,capture:true};
    function end() {
      active.abort();
      active=null;
    }
    function stop() {
      end();
      cancel?.();
    }
    window.addEventListener('pointermove',next=>{
      if(next.pointerId!==pointer) return;
      if(!element.isConnected || (next.pointerType==='mouse' && next.buttons===0)) stop();
      else move(next);
    },options);
    window.addEventListener('pointerup',next=>{
      if(next.pointerId!==pointer) return;
      end();
      if(element.isConnected) drop?.(next);
    },options);
    window.addEventListener('pointercancel',next=>{ if(next.pointerId===pointer) stop(); },options);
    window.addEventListener('blur',stop,options);
    start?.(event);
  });
}

const decoys=[['Onion','🧅'],['Broccoli','🥦'],['Mushroom','🍄'],['Chili','🌶️'],['Olives','🫒']];

export function catchIngredients(parent,ingredients,complete,{gentle=false}={}) {
  const board=node('div','catch-board');
  board.tabIndex=0;
  board.setAttribute('aria-label','Catch the recipe ingredients. Use the left and right arrows to move the bowl.');
  const bowl=node('div','catch-bowl');
  const glint=node('span','catch-glint','✦');
  glint.setAttribute('aria-hidden','true');
  const tally=node('div','catch-tally');
  tally.setAttribute('aria-label','Ingredients');
  const goal=node('div','catch-next');
  const feedback=status('Stay clear of the extra ingredients.');
  const chips=ingredients.map(name=>{
    const chip=node('span','food-chip',food[name]);
    chip.title=name;
    chip.setAttribute('aria-label',name);
    return chip;
  });
  tally.append(...chips);
  board.append(bowl,glint);
  parent.append(goal,board,tally,feedback);

  const lanes=[.14,.32,.50,.68,.86];
  let position=.50,index=0,wave=0,clock=0,nap=0,clean=true,finished=false,items=[];
  function aimAt(value) {
    position=clamp(value,.12,.88);
    bowl.style.left=100*position+'%';
  }
  const aim=event=>{
    const bounds=board.getBoundingClientRect();
    aimAt((event.clientX-bounds.left)/bounds.width);
  };
  board.addEventListener('pointermove',event=>{ if(event.pointerType==='mouse') aim(event); });
  drag(board,{start:aim,move:aim});
  board.addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    event.preventDefault();
    const lane=Math.round((position-.14)/.18);
    aimAt(lanes[clamp(lane+(event.key==='ArrowLeft'?-1:1),0,lanes.length-1)]);
  });
  function nextWave() {
    clock=0;
    const wanted=ingredients[index];
    const lane=(wave*3+1)%lanes.length;
    const pace=gentle?1.65:1.13-Math.min(index,.8*ingredients.length)*.085;
    const wrong=decoys[(wave+index)%decoys.length];
    const wrongTwo=decoys[(wave+index+2)%decoys.length];
    const plan=[
      {name:wanted,icon:food[wanted],correct:true,x:lanes[lane],from:.23,arrival:pace+.23},
      {name:wrong[0],icon:wrong[1],correct:false,x:lanes[(lane+1)%5],from:.08,arrival:pace+.11}
    ];
    if(index>0 || wave>0) plan.push({
      name:wrongTwo[0],icon:wrongTwo[1],correct:false,x:lanes[(lane+3)%5],from:.32,arrival:pace+.36
    });
    goal.textContent='Catch '+food[wanted]+' '+wanted;
    for(const [i,chip] of chips.entries()) chip.classList.toggle('next',i===index);
    items=plan.map(item=>{
      const sprite=node('div','falling-food',item.icon);
      sprite.setAttribute('aria-hidden','true');
      sprite.style.left=100*item.x+'%';
      sprite.style.top='-14%';
      board.prepend(sprite);
      return {...item,sprite,done:false};
    });
    wave++;
  }
  function renderGlint() {
    glint.style.left=100*position+'%';
    if(gentle) return;
    glint.getAnimations().forEach(animation=>animation.cancel());
    glint.animate([
      {opacity:0,transform:'translate(-50%,5px) scale(.55)'},
      {opacity:1,transform:'translate(-50%,-16px) scale(1.35)',offset:.32},
      {opacity:0,transform:'translate(-50%,-37px) scale(.82)'}
    ],260);
  }
  aimAt(.50);
  board.focus({preventScroll:true});
  nextWave();
  animate(board,elapsed=>{
    if(finished) return;
    if(nap>0) {
      nap-=elapsed;
      if(nap<=0) nextWave();
      return;
    }
    clock+=elapsed;
    let caught=false;
    for(const item of items) {
      if(item.done) continue;
      const progress=(clock-item.from)/(item.arrival-item.from);
      item.sprite.style.top=(progress<0?-14:9+68*Math.min(1,progress))+'%';
      if(progress<1) continue;
      item.done=true;
      item.sprite.remove();
      const inBowl=Math.abs(position-item.x)<=.105;
      if(item.correct) {
        if(inBowl) {
          effect('catch');
          renderGlint();
          chips[index].classList.add('caught');
          chips[index].setAttribute('aria-label',item.name+' caught');
          feedback.textContent=item.name+' in the bowl!';
          caught=true;
        } else {
          clean=false;
          feedback.textContent='Missed '+item.name.toLowerCase()+'. Try the next drop.';
        }
      } else if(inBowl) {
        clean=false;
        effect('dial');
        feedback.textContent='That '+item.name.toLowerCase()+' doesn’t belong in this recipe.';
        bowl.getAnimations().forEach(animation=>animation.cancel());
        if(!gentle) bowl.animate([{rotate:'0deg'},{rotate:'-6deg'},{rotate:'5deg'},{rotate:'0deg'}],230);
      }
    }
    if(caught) {
      index++;
      if(index===ingredients.length) {
        finished=true;
        complete(clean);
        return;
      }
    }
    if(items.every(item=>item.done)) nap=gentle?.34:.22;
  });
}

const minHeat=125,maxHeat=225;
export function ovenRate(seconds,round,gentle) {
  const pulse=Math.sin(seconds*3.2+round*1.41)+.40*Math.sin(seconds*7.4-round*.22);
  return (gentle?22:31)+(gentle?7:12)*pulse;
}

export function bakeTray(parent,recipe,complete) {
  const chamber=node('div','oven-chamber oven-play timed-oven');
  const readout=node('div','oven-readouts');
  const temperature=node('output','oven-temperature',minHeat+'°C');
  temperature.setAttribute('aria-label','Current oven temperature');
  const target=node('span','oven-target','Recipe '+recipe.heat+'°C');
  readout.append(temperature,target);
  const cavity=node('div','oven-cavity');
  const tray=node('div','oven-tray');
  tray.dataset.recipe=recipe.id;
  tray.setAttribute('aria-hidden','true');
  tray.append(...Array.from({length:recipe.id==='cake'?1:5},()=>node('i','')));
  cavity.append(tray);
  chamber.append(readout,cavity);

  const gauge=node('div','oven-gauge');
  gauge.setAttribute('role','meter');
  gauge.setAttribute('aria-label','Oven temperature');
  gauge.setAttribute('aria-valuemin',minHeat);
  gauge.setAttribute('aria-valuemax',maxHeat);
  const fill=node('div','oven-gauge-fill');
  const marker=node('i','oven-mark');
  marker.style.left=(recipe.heat-minHeat)+'%';
  gauge.append(fill,marker);
  const feedback=status('Start the oven when you’re ready.');
  const take=button('Start oven','primary oven-take',press);
  parent.append(chamber,gauge,feedback,take);
  const gentle=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tolerance=gentle?9:7;
  let heat=minHeat,seconds=0,round=0,state='waiting',cue=false;
  function showHeat() {
    temperature.textContent=Math.round(heat)+'°C';
    gauge.setAttribute('aria-valuenow',Math.round(heat));
    chamber.style.setProperty('--heat',(heat-minHeat)/(maxHeat-minHeat));
    fill.style.width=(heat-minHeat)+'%';
  }
  function retry(message) {
    state='retry';
    take.textContent='Try again';
    feedback.textContent=message;
    chamber.classList.remove('is-ready');
  }
  function press() {
    if(state==='done') return;
    if(state==='waiting' || state==='retry') {
      heat=minHeat;
      seconds=0;
      cue=false;
      round++;
      showHeat();
      state='heating';
      take.textContent='Pull tray';
      feedback.textContent='Pull as the heat reaches '+recipe.heat+'°C.';
      return;
    }
    if(Math.abs(heat-recipe.heat)<=tolerance) {
      state='done';
      effect('tray');
      complete();
    } else retry(heat<recipe.heat?'A little early. Start a fresh oven run.':'A little hot. Start a fresh oven run.');
  }
  showHeat();
  take.focus({preventScroll:true});
  animate(chamber,elapsed=>{
    if(state!=='heating') return;
    seconds+=elapsed;
    heat=Math.min(maxHeat,heat+elapsed*ovenRate(seconds,round,gentle));
    showHeat();
    if(!cue && heat>=recipe.heat-tolerance && heat<=recipe.heat+tolerance) {
      cue=true;
      effect('ready');
      chamber.classList.add('is-ready');
    }
    if(heat>recipe.heat+tolerance) chamber.classList.remove('is-ready');
    if(heat===maxHeat) retry('The oven ran hot. Try another round.');
  });
}

export function repairWindow(parent,complete) {
  const shapes=[
    ['diamond','Diamond'],['moon','Crescent'],['round','Round'],['arch','Arched']
  ];
  const frame=node('div','glass-frame');
  const bench=node('div','glass-bench');
  const feedback=status('Drag a pane into the cutout it fits. You can also select a pane, then a cutout.');
  let selected=null,remaining=shapes.length;
  const sockets=new Map();
  const tiles=new Map();
  function select(kind) {
    selected=kind;
    for(const [name,tile] of tiles) {
      tile.setAttribute('aria-pressed',String(name===kind));
    }
  }
  function fit(kind) {
    if(!selected || !kind) return;
    if(selected!==kind) {
      feedback.textContent='That piece doesn’t fit there. Try another cutout.';
      return;
    }
    const slot=sockets.get(kind);
    effect('glass');
    slot.classList.add('fitted');
    slot.disabled=true;
    const tile=tiles.get(kind);
    tile.disabled=true;
    tile.style.visibility='hidden';
    select(null);
    remaining--;
    feedback.textContent=remaining?remaining+' pane'+(remaining===1?'':'s')+' left.':'The window is glazed!';
    if(!remaining) complete();
  }
  for(const [kind,label] of shapes) {
    const slot=button('','glass-slot',()=>fit(kind));
    slot.setAttribute('aria-label',label+' cutout');
    slot.append(node('span','glass-shape '+kind));
    sockets.set(kind,slot);
    frame.append(slot);
  }
  for(const index of [2,0,3,1]) {
    const [kind,label]=shapes[index];
    let startX=0,startY=0,moved=false;
    const tile=button('','glass-piece',()=>{
      if(!moved) select(kind);
    });
    tile.setAttribute('aria-label',label+' glass pane');
    tile.setAttribute('aria-pressed','false');
    tile.append(node('span','glass-shape '+kind));
    tiles.set(kind,tile);
    bench.append(tile);
    function reset() {
      tile.classList.remove('dragging');
      tile.style.removeProperty('transform');
    }
    drag(tile,{
      start:event=>{
        moved=false;
        startX=event.clientX;
        startY=event.clientY;
        select(kind);
      },
      move:event=>{
        const dx=event.clientX-startX,dy=event.clientY-startY;
        if(Math.hypot(dx,dy)>5) moved=true;
        if(!moved) return;
        tile.classList.add('dragging');
        tile.style.transform='translate('+dx+'px,'+dy+'px)';
      },
      drop:event=>{
        reset();
        if(!moved && Math.hypot(event.clientX-startX,event.clientY-startY)<=5) return;
        const target=[...sockets.entries()].find(([,slot])=>{
          const box=slot.getBoundingClientRect();
          return !slot.disabled && event.clientX>=box.left && event.clientX<=box.right &&
            event.clientY>=box.top && event.clientY<=box.bottom;
        });
        fit(target?.[0]);
      },
      cancel:reset
    });
  }
  parent.append(frame,bench,feedback);
}

export function repairPipes(parent,complete) {
  const grid=node('div','pipe-work');
  const lead=node('div','pipe-lead','Heat');
  const outlet=node('div','pipe-outlet','Oven');
  const area=node('div','pipe-board');
  const tiles=[5,9,3,5,6,6,3,10,9];
  const arms=['north','east','south','west'];
  const feedback=status('Turn the pipe tiles so the heat can reach the oven.');
  const controls=tiles.map((_,index)=>{
    const tile=button('','pipe-tile',()=>{
      tiles[index]=((tiles[index]<<1)|(tiles[index]>>3))&15;
      draw();
    });
    for(const arm of arms) tile.append(node('i','pipe-arm '+arm));
    tile.append(node('i','pipe-joint'));
    area.append(tile);
    return tile;
  });
  const seal=button('Seal the pipes','primary',complete);
  seal.disabled=true;
  grid.append(lead,area,outlet);
  parent.append(grid,feedback,seal);

  function draw() {
    const lit=new Set();
    const steps=[-3,1,3,-1];
    let index=3,entry=3,connected=false;
    while(!lit.has(index) && (tiles[index]&(1<<entry))) {
      lit.add(index);
      const exit=arms.findIndex((_,i)=>i!==entry && (tiles[index]&(1<<i)));
      if(index===5 && exit===1) { connected=true; break; }
      if((exit===0 && index<3) || (exit===1 && index%3===2) ||
         (exit===2 && index>5) || (exit===3 && index%3===0)) break;
      index+=steps[exit];
      entry=(exit+2)%4;
    }
    for(const [index,tile] of controls.entries()) {
      tile.classList.toggle('flow',lit.has(index));
      arms.forEach((_,i)=>{ tile.children[i].hidden=!(tiles[index]&(1<<i)); });
      const ends=arms.filter((_,i)=>tiles[index]&(1<<i));
      tile.setAttribute('aria-label','Pipe '+(index+1)+' joins '+ends.join(' and '));
    }
    outlet.classList.toggle('flow',connected);
    seal.disabled=!connected;
    feedback.textContent=connected?'Heat is flowing all the way through. Seal the pipes.':
      lit.size?'The warm pipes show how far the heat has traveled.':'Start from the heat inlet on the left.';
  }
  draw();
}

export function balanceSign(parent,complete) {
  const scene=node('div','sign-work');
  const support=node('div','sign-support');
  const sign=node('div','hanging-sign','Oreo’s Bakery');
  const level=node('div','bubble-level');
  const bubble=node('i','level-bubble');
  level.append(bubble);
  const weight=node('input','sign-weight');
  weight.type='range';
  weight.min='0';
  weight.max='100';
  weight.value='19';
  weight.setAttribute('aria-label','Slide the sign counterweight');
  const feedback=status('Slide the counterweight until the bubble sits between the marks.');
  const secure=button('Tighten the hook','primary',()=>{
    if(Math.abs(angle)<1.5) complete();
  });
  secure.disabled=true;
  scene.append(support,sign,level,weight);
  parent.append(scene,feedback,secure);
  let angle=16,velocity=0,aligned=false;
  animate(scene,elapsed=>{
    const aim=(68-Number(weight.value))*.34;
    velocity+=(aim-angle)*42*elapsed;
    velocity*=Math.exp(-elapsed*7);
    angle+=velocity*elapsed;
    sign.style.transform='rotate('+angle+'deg)';
    bubble.style.transform='translateX('+clamp(angle*2.9,-43,43)+'px)';
    const ready=Math.abs(angle)<1.5 && Math.abs(velocity)<3;
    if(ready!==aligned) {
      aligned=ready;
      secure.disabled=!ready;
      feedback.textContent=ready?'That’s level. Tighten the hook.':'Slide the counterweight until the bubble sits between the marks.';
    }
  });
}
