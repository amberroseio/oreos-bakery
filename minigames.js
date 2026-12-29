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

export function catchIngredients(parent,ingredients,complete,{gentle=false}={}) {
  const board=node('div','catch-board');
  board.tabIndex=0;
  board.setAttribute('aria-label','Catch ingredients. Use the left and right arrow keys to move the bowl.');
  const ingredient=node('div','falling-food');
  ingredient.setAttribute('aria-hidden','true');
  const bowl=node('div','catch-bowl');
  const tally=node('div','catch-tally');
  tally.setAttribute('aria-label','Ingredients');
  const feedback=status('Move the bowl to catch each ingredient.');
  const chips=ingredients.map(name=>{
    const chip=node('span','food-chip',food[name]);
    chip.title=name;
    chip.setAttribute('aria-label',name);
    return chip;
  });
  tally.append(...chips);
  const glint=node('span','catch-glint','✦');
  glint.setAttribute('aria-hidden','true');
  board.append(ingredient,bowl,glint);
  parent.append(board,tally,feedback);

  const lanes=[.26,.72,.43,.79,.21,.57,.34,.65];
  let position=.50,index=0,attempt=0,fall=0,wait=.65,clean=true,finished=false;
  const lane=()=>lanes[(index*3+attempt)%lanes.length];
  const drawBowl=()=>{ bowl.style.left=100*position+'%'; };
  function aim(event) {
    const bounds=board.getBoundingClientRect();
    position=clamp((event.clientX-bounds.left)/bounds.width,.12,.88);
    drawBowl();
  }
  board.addEventListener('pointermove',event=>{ if(event.pointerType==='mouse') aim(event); });
  drag(board,{start:aim,move:aim});
  board.addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    event.preventDefault();
    position=clamp(position+(event.key==='ArrowLeft'?-.13:.13),.12,.88);
    drawBowl();
  });
  function drawIngredient() {
    ingredient.textContent=food[ingredients[index]];
    ingredient.style.left=lane()*100+'%';
    ingredient.style.top=(13+66*fall)+'%';
  }
  drawIngredient();
  drawBowl();
  board.focus({preventScroll:true});
  animate(board,elapsed=>{
    if(finished) return;
    wait-=elapsed;
    if(wait>0) return;
    fall+=elapsed/(gentle?2.5:1.70);
    drawIngredient();
    if(fall<1) return;
    if(Math.abs(position-lane())<=.143) {
      effect('catch');
      glint.style.left=100*position+'%';
      if(!gentle) {
        glint.getAnimations().forEach(animation=>animation.cancel());
        glint.animate([
          {opacity:0,transform:'translate(-50%,5px) scale(.55)'},
          {opacity:1,transform:'translate(-50%,-16px) scale(1.35)',offset:.32},
          {opacity:0,transform:'translate(-50%,-37px) scale(.82)'}
        ],340);
      }
      chips[index].classList.add('caught');
      chips[index].setAttribute('aria-label',ingredients[index]+' caught');
      feedback.textContent=ingredients[index]+' in the bowl!';
      index++;
      if(index===ingredients.length) {
        finished=true;
        complete(clean);
        return;
      }
    } else {
      clean=false;
      attempt++;
      feedback.textContent='Missed it. Another '+ingredients[index].toLowerCase()+' is coming.';
    }
    fall=0;
    wait=.63;
    drawIngredient();
  });
}

export function bakeTray(parent,recipe,complete) {
  const chamber=node('div','oven-chamber oven-play');
  const readout=node('div','oven-readouts');
  const temperature=node('output','oven-temperature','150°C');
  temperature.setAttribute('aria-label','Current oven temperature');
  const target=node('span','oven-target','Recipe '+recipe.heat+'°C');
  readout.append(temperature,target);
  const cavity=node('div','oven-cavity');
  const tray=button('', 'oven-tray pull-tray',()=>{});
  tray.setAttribute('aria-label','Tray handle');
  tray.dataset.recipe=recipe.id;
  tray.append(...Array.from({length:recipe.id==='cake'?1:5},()=>node('i','')));
  cavity.append(tray);
  chamber.append(readout,cavity);

  const consolePanel=node('div','oven-console');
  const dial=button('', 'heat-dial',()=>{});
  dial.setAttribute('role','slider');
  dial.setAttribute('aria-label','Oven heat dial');
  dial.setAttribute('aria-valuemin','130');
  dial.setAttribute('aria-valuemax','230');
  dial.append(node('i','dial-tick'));
  const setting=node('output','dial-setting');
  const feedback=status('Turn the heat dial. The oven takes a moment to warm up.');
  let heat=150,setpoint=150,pullStart=0,taken=false;
  const take=button('Take tray out','primary',takeTray);
  consolePanel.append(dial,setting,take);
  parent.append(chamber,consolePanel,feedback);

  function setHeat(next) {
    const settingValue=clamp(Math.round(next/5)*5,130,230);
    if(settingValue!==setpoint) effect('dial');
    setpoint=settingValue;
    setting.textContent='Dial '+setpoint+'°C';
    dial.setAttribute('aria-valuenow',String(setpoint));
    dial.style.setProperty('--dial-angle',(-135+270*(setpoint-130)/100)+'deg');
  }
  function turn(event) {
    const bounds=dial.getBoundingClientRect();
    const x=event.clientX-bounds.left-bounds.width/2;
    const y=event.clientY-bounds.top-bounds.height/2;
    if(Math.hypot(x,y)<8) return;
    const degrees=Math.atan2(x,-y)*180/Math.PI;
    setHeat(130+(clamp(degrees,-135,135)+135)/2.7);
  }
  drag(dial,{start:turn,move:turn,drop:turn});
  dial.addEventListener('keydown',event=>{
    const delta={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5,PageUp:20,PageDown:-20}[event.key];
    if(delta===undefined) return;
    event.preventDefault();
    setHeat(setpoint+delta);
  });
  function takeTray() {
    if(taken) return;
    if(Math.abs(heat-recipe.heat)<=3) {
      taken=true;
      effect('tray');
      complete();
      return;
    }
    feedback.textContent=heat<recipe.heat?'Give the oven a little more heat.':'Let the oven cool a little.';
    tray.style.removeProperty('--pull');
  }
  drag(tray,{
    start:event=>{ pullStart=event.clientX; },
    move:event=>{
      const pulled=clamp(event.clientX-pullStart,0,85);
      tray.style.setProperty('--pull',pulled+'px');
    },
    drop:event=>{
      if(event.clientX-pullStart>=53) takeTray();
      else tray.style.removeProperty('--pull');
    },
    cancel:()=>tray.style.removeProperty('--pull')
  });
  tray.addEventListener('keydown',event=>{
    if(event.key==='Enter' || event.key===' ') {
      event.preventDefault();
      takeTray();
    }
  });
  let wasReady=false;
  setHeat(setpoint);
  dial.focus({preventScroll:true});
  animate(chamber,elapsed=>{
    heat+=(setpoint-heat)*Math.min(1,elapsed*2.55);
    temperature.textContent=Math.round(heat)+'°C';
    chamber.style.setProperty('--heat',(heat-120)/110);
    const ready=Math.abs(heat-recipe.heat)<=3;
    if(ready!==wasReady) {
      chamber.classList.toggle('is-ready',ready);
      if(ready) effect('ready');
      feedback.textContent=ready?'At recipe heat. Pull the tray to the right.':'The oven temperature is changing.';
      wasReady=ready;
    }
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
