import * as T from 'three';
import {group,white,gold,PI,tau,sin,abs,clamp,mix,palette,seaAndSky,shadow} from './art.js';
import {coastline,stages,course} from './coast.js';
import {surfer,closet} from './cat.js';

const $=id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.08,270);
const renderer=new T.WebGLRenderer({canvas:$('surf'),antialias:true,alpha:false,powerPreference:'high-performance'});
const sea=seaAndSky(scene),coast=coastline(scene),player=group(scene),cat=surfer(player),shade=shadow(scene,0,0,.71,2);
palette(stages[0].sky);coast.build(0,true);
let quality=1;
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2400000/(innerWidth*innerHeight)))*quality);
  renderer.setSize(innerWidth,innerHeight,false)
}
resize();window.addEventListener('resize',resize)
function title(t){
  const a=camera.aspect,portrait=a<=1;
  camera.fov=portrait?57:39;
  const z=portrait?Math.max(6.74,3.03/a):(save.wear===5?6.56:6.12)*Math.max(1,1.58/a);
  camera.position.set(0,portrait?1.89:1.69,z);camera.lookAt(0,portrait?2.03:save.wear===5?1.39:1.29,0);
  player.position.set(portrait?.14:.149*a*z,.027*sin(4.1*t),0);
  player.rotation.set(0,-.735+.09*sin(t*1.47),0);
  cat.deck.rotation.set(-.032+.032*sin(4.1*t),0,-.093+.074*sin(3.32*t));
  shade.position.x=player.position.x;shade.rotation.z=-.735;
  cat.pose(t,-.13,.17,0,0,0,.75+.22*sin(2.27*t),true)
}
import {track,spray} from './race.js';
import {startAudio,mixAudio,fx} from './audio.js';

const road=track(scene),foam=spray(scene),hud=$('hud'),menu=$('menu');
const icon=(id,cls='')=>`<svg class="ico ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`,fish=icon('fish');
hud.innerHTML=`
<div class="bar" id="top">
 <div class="tag" id="clock"><svg viewBox="0 0 42 42"><circle cx="21" cy="23" r="15" stroke="#152543" stroke-width="4" fill="#ffbd26"/><path d="M16 3H26M21 3V8M21 14V23L27 26" fill="none" stroke="#152543" stroke-width="4" stroke-linecap="round"/></svg><span id="time"></span></div>
 <div id="course"><span id="name"></span><div id="progress"><div id="dist"></div></div></div>
 <div class="bar"><div class="tag">${fish}<span id="count"></span></div><button class="tag" aria-label="Pause" id="pause">Ⅱ</button></div>
</div>
<div id="pop"></div><div id="lesson" hidden></div>
<div id="bottom">
 <div id="boost" class="tag"><div id="cells">${'<i></i>'.repeat(6)}</div><span id="rush">Rush</span> <kbd>SHIFT</kbd></div>
 <div class="bar" id="tips"><kbd>A D</kbd> Steer <kbd>W S</kbd> Speed <kbd>SPACE</kbd> Jump / spin <kbd>E</kbd> Meow</div>
</div>`;
const key='tuna-rush.save.1';
let save={open:0,current:0,cash:0,bests:[],stamps:[],hats:[0],wear:0,sound:true,music:true};
try{Object.assign(save,JSON.parse(localStorage.getItem(key)))}catch{}
function store(){try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
cat.wear(save.wear);

let state='title',level=save.current,mid,r,clock=0,back='pause',keys=new Set(),courseLoaded=-1;
let popLife=0,lessonLife=0,won=false,newBest=false;
const active=()=>state==='play';
function pop(label,color='#ffdb2b'){
  const p=$('pop');p.textContent=label;p.style.color=color;p.className='';
  void p.offsetWidth;p.className='up';popLife=1.26
}
function lesson(label,time=3.4){
  lessonLife=time;$('lesson').innerHTML=label;$('lesson').hidden=!label
}
function clearUI(){
  hud.hidden=true;menu.hidden=true;$('title').hidden=true;keys.clear();
  $('pop').textContent='';lesson('');foam.clear()
}
function start(i){
  startAudio();clearUI();state='play';level=i;save.current=i;store();
  const C=stages[i];
  if(courseLoaded!==i){coast.build(i,false);courseLoaded=i}
  palette(C.sky);road.build(i);mid=course(i);
  r={s:0,x:0,v:0,speed:14,sec:C.time,elapsed:0,y:0,vy:0,air:0,spin:0,spinDir:1,
    spun:false,charge:0,boost:0,fish:0,tricks:0,bonk:0,hits:0,lean:0,land:0,mew:0,buffer:0,cam:0,warning:6,skid:0};
  $('name').textContent=`${i+1}  ·  ${C.name}`;hud.hidden=false;
  pop(C.name, '#fff9e8');fx('mew');
  lesson(i===0?'<b>A D</b> steer   ·   Hold <b>W</b> to beat the clock':i===1?'Leap for <b>striped prawns</b>  ·  +5 fish':'<b>W</b> accelerate   ·   <b>S</b> brake',3.25);
  syncHud()
}
function label(id,value){
  const el=$(id);if(el.textContent!==value)el.textContent=value
}
function syncHud(){
  const c=stages[level];
  label('time',Math.ceil(r.sec)+'s');$('clock').classList.toggle('danger',r.sec<6);
  $('dist').style.width=(100*r.s/c.length)+'%';label('count',r.fish+' / '+c.goal);
  let amount=r.boost>0?6*r.boost/2.7:r.charge;
  [...$('cells').children].forEach((el,i)=>el.classList.toggle('full',amount>i));
  $('boost').classList.toggle('ready',r.charge>=6||r.boost>0);
  label('rush',r.boost>0?'Rushing!':r.charge>=6?'Rush!':'Rush');
  if(lessonLife<=0)$('lesson').hidden=true;
  if(popLife<=0)$('pop').textContent=''
}
function charge(n){
  if(r.boost>0)return;
  const old=r.charge;r.charge=Math.min(6,r.charge+n);
  if(old<6&&r.charge===6){
    fx('ready');
    if(!r.used)lesson('<b>SHIFT</b> to rush through puffers!',4.2)
  }
}
function boost(){
  if(r.charge===6&&r.boost<=0){
    r.used=true;r.boost=2.7;r.charge=0;r.bonk=0;r.mew=.53;
    pop('Tuna rush!');fx('boost');lesson('');
    foam.burst(mid(r.s)+r.x,.5,-r.s,28,gold)
  }else if(r.boost<=0)lesson('Catch <b>6 fish</b> to charge a rush',1.4)
}
function hop(ramp=false){
  r.buffer=0;r.vy=ramp?15.73:12.26;r.air=0;r.spun=false;r.y=.023;
  fx('hop');foam.burst(mid(r.s)+r.x,.22,-r.s,18,white);
  if(ramp&&!r.tricks)lesson('Press <b>SPACE</b> in the air to spin!',1.62)
}
function spin(){
  if(r.spun||r.spin>0||r.vy< -1.9)return;
  r.spin=.35;r.spinDir=r.v<0?-1:1;r.spun=true;fx('spin')
}
function touch(e){
  e.done=true;
  let x=mid(r.s)+r.x;
  if(e.type==='fish'||e.type==='lucky'){
    const special=e.type==='lucky';
    r.fish+=special?5:1;fx('fish',r.fish-1);charge(special?5:1);
    foam.burst(x,e.y,-r.s, special?22:8,gold,.78);
    if(special)pop('Prawn! +5');
    else if(r.fish===stages[level].goal)pop('Full haul!');
  }else if(e.type==='foe'){
    if(r.boost>0){
      foam.burst(x,1,-r.s,24,0xff88ed);fx('fish',4);r.fish+=3;pop('Sashimi! +3')
    }else if(!r.bonk){
      foam.burst(x,1,-r.s,30,0xff587a);fx('crash');r.speed=5;r.bonk=1.16;r.hits++;
      pop('Ouch!','#ff7667');
      if(r.hits<=2)lesson('<b>SPACE</b> jump or <b>SHIFT</b> rush past puffers',2.3)
    }
  }else hop(true)
}
function simulate(dt){
  if(state==='pause'||state==='map'||(state==='result'&&!won)||state==='help')return;
  clock+=dt;foam.tick(dt);
  if(!active())return;
  popLife-=dt;lessonLife-=dt;
  const C=stages[level],press=(a,b)=>keys.has(a)||keys.has(b);
  const steer=Number(press('KeyD','ArrowRight'))-Number(press('KeyA','ArrowLeft')),
    fast=press('KeyW','ArrowUp'),slow=press('KeyS','ArrowDown');
  for(let k of ['boost','bonk','land','spin','mew','buffer','skid'])r[k]=Math.max(0,r[k]-dt);
  const want=r.boost?32:r.bonk>.61?7:slow?9:fast?21.8:15.32;
  r.speed=mix(r.speed,want,1-Math.exp(-dt*4.67));
  r.s=Math.min(C.length,r.s+dt*r.speed);
  r.elapsed+=dt;r.sec=Math.max(0,C.time-r.elapsed);
  if(r.sec<r.warning){fx('tick');r.warning--}
  r.v=mix(r.v,steer*(r.boost?14.6:12.7),1-Math.exp(-dt*(steer?10:13.8)));
  r.x+=dt*r.v;
  if(abs(r.x)>8.85){
    r.x=clamp(r.x,-8.85,8.85);
    if(abs(r.v)>3&&!r.skid){
      r.skid=.36;foam.burst(mid(r.s)+r.x,.24,-r.s,15,white);fx('land')
    }
    r.v=0
  }
  r.cam=mix(r.cam,r.x,1-Math.exp(-dt*5.74));
  r.lean=mix(r.lean,clamp(r.v/12.7,-1,1),1-Math.exp(-dt*10.71));
  if(!r.y&&r.buffer>0)hop();
  if(r.y>0){
    r.air+=dt;r.y+=r.vy*dt-15*dt*dt;r.vy-=30*dt;
    if(r.air>.115&&keys.has('Space'))spin();
    if(r.y<=0){
      r.y=r.vy=0;r.land=.35;fx('land');
      foam.burst(mid(r.s)+r.x,.18,-r.s,27,white);
      if(r.spun){
        r.tricks++;charge(1);
        pop(['Tailspin!','Purr-fect!','Whisker flip!','Catwalk!'][(r.tricks-1)%4], '#fff8da');
        if(r.tricks===C.tricks)pop('Trick star!')
      }
    }
  }
  road.check(r,clock,touch);
  if(level===0){
    if(r.s>45&&!r.rampHint){r.rampHint=true;lesson('Ride <b>red ramps</b>   ·   Hold <b>SPACE</b> to spin',2.26)}
    if(r.s>105&&!r.foeHint){r.foeHint=true;lesson('<b>SPACE</b> to leap over puffers',2.74)}
    if(r.s>252&&!r.goalHint){r.goalHint=true;lesson('Bonus stars   ·   <b>45 fish</b>   +   <b>4 spins</b>',3.5)}
  }
  if(r.s===C.length||r.sec<=0)finish(r.s===C.length)
}
function finish(success){
  won=success;newBest=false;
  if(success){
    const c=stages[level],bits=1+(r.fish>=c.goal?2:0)+(r.tricks>=c.tricks?4:0);
    save.stamps[level]=(save.stamps[level]||0)|bits;
    save.open=Math.max(save.open,Math.min(stages.length-1,level+1));
    newBest=!save.bests[level]||r.elapsed<save.bests[level];
    if(newBest)save.bests[level]=r.elapsed;
    save.cash+=r.fish;store();fx('win');
  }else fx('fail');
  foam.clear();syncHud();openMenu('result')
}
function drawRide(){
  const a=camera.aspect,high=clamp(r.y/3),rush=clamp(r.boost*3)*clamp((2.7-r.boost)*4),
    px=mid(r.s)+r.x,pz=-r.s,th=clock*4.5;
  player.position.set(px,r.y+.024*sin(th),pz);
  const yaw=Math.atan((mid(r.s+5)-mid(r.s))/5)*.6;
  const u=1-r.spin/.35;
  player.rotation.set(0,PI-yaw-.44*r.lean+(r.spin>0?tau*r.spinDir*u*u*(3-2*u):0),0);
  const hit=clamp((r.bonk-.55)*2);
  cat.deck.rotation.set(r.y>0?-r.vy*.031:-.02+.027*sin(th),0,r.lean*.326+.042*sin(th*1.43)+hit*.68*sin(clock*19)+sin(PI*u)*1.19*r.spinDir);
  cat.pose(clock,r.lean,.11+.52*r.land/.35+.27*rush+.4*hit,high,r.spin,rush,r.mew*2,false);
  shade.position.set(px,.025,pz);shade.rotation.z=player.rotation.y;
  shade.material.opacity=.38-.15*high;
  const narrow=clamp((1.37-a)*.73);
  camera.fov=54+6.5*rush+10*narrow;
  const bump=hit*.145*sin(64*clock);
  camera.position.set(mid(r.s-3)+r.cam*.84+bump,5.1+2.19*narrow+.51*r.y+.075*sin(th)+bump,
    pz+8.62+4.15*narrow+high*.63);
  camera.lookAt(mid(r.s+9)+r.x*.6,.36+.13*narrow+.84*r.y,pz-8.71);
  camera.rotateZ(-r.lean*.047+.054*bump);
  road.show(r.s,clock,false);
  foam.show(clock,player,false,r.boost,r.speed,level)
}


const star=ok=>icon('star',ok?'':'off');
function stars(bits){return `<span class="rate">${[1,2,4].map(n=>star(bits&n)).join('')}</span>`}
function openMenu(next,focus){
  state=next;keys.clear();hud.hidden=true;menu.hidden=false;menu.className=state==='result'&&won?'shop victory':state;
  const c=stages[level],btn=(action,label,cls='',disabled=false)=>`<button data-act="${action}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`;
  let html='',row=(...a)=>`<div class="row">${a.join('')}</div>`;
  const resume=btn('resume','Resume','main'),retry=btn('retry','Retry'),map=btn('map','Courses'),shop=btn('shop','Hats '+fish);
  const toggles=row(btn('sound','Sound '+(save.sound?'on':'off')),btn('music','Music '+(save.music?'on':'off')));
  if(next==='pause'){
    html=`<h1>Catnap</h1><p>${c.name} &nbsp; · &nbsp; ${r.tricks} / ${c.tricks} spins</p>`+
      row(resume)+row(retry,btn('help','Controls'),map)+row(shop,btn('home','Title'))+toggles;
  }else if(next==='help'){
    html=`<h1>How to surf</h1><p>Reach the chequered gate before time runs out. Earn extra stars for fish and spins.</p>
    <div class="controls"><kbd>A D</kbd> Carve left / right <kbd>W S</kbd> Speed up / brake <kbd>SPACE</kbd> Jump over puffers <kbd>Hold SPACE</kbd> Spin in the air <kbd>SHIFT</kbd> Rush on 6 fish <kbd>E</kbd> Meow <kbd>ESC</kbd> Pause / back</div>
    <p>Rush pulls in nearby fish and smashes puffers for 3 fish. Spin to earn charge. Finish to bank your catch for hats.</p>`+row(btn('pause','Back','main'));
  }else if(next==='map'){
    html='<h1>Courses</h1><p>Finish each crossing to unlock the next.</p>'+stages.map((c,i)=>btn('race'+i,
      `<span>${i+1}. ${c.name}</span>${i>save.open?'Locked':(save.bests[i]?`<small>${save.bests[i].toFixed(2)}s</small>`:'')+stars(save.stamps[i])}`,'item',i>save.open)).join('')+row(btn('back','Back'));
  }else if(next==='shop'){
    html=`<h1>Hat shack</h1><p>${fish} ${save.cash} in the bank</p>`+closet.map(([name,n],i)=>btn('hat'+i,`<span>${name}</span><span>${i===save.wear?'Wearing':save.hats.includes(i)?'Wear':fish+n}</span>`,'item',!save.hats.includes(i)&&save.cash<n)).join('')+row(btn('back','Done','main'));
  }else{
    const bits=(won?1:0)+(r.fish>=c.goal?2:0)+(r.tricks>=c.tricks?4:0);
    const end=level===stages.length-1;
    html=`<h1>${!won?'Time’s up!':end?'Surf champion!':'Land ho!'}</h1>
    <div id="medals">${stars(won?bits:0)}</div>
    <p>${!won?'Hold W and use your rush to go faster.':end?'All five crossings complete!':c.name+' &nbsp; · &nbsp; '+(newBest?'New best!':'Best '+save.bests[level].toFixed(2)+'s')}</p>
    <div class="results">
    <div>Crossing <span>${won?r.elapsed.toFixed(2)+'s':Math.floor(100*r.s/c.length)+'%'}</span></div>
    <div>Fish caught <span>${r.fish} / ${c.goal}</span></div>
    <div>Spins landed <span>${r.tricks} / ${c.tricks}</span></div>
    </div>`+(won?row(btn(end?'map':'next',end?'See all courses':'Next crossing','main')):row(btn('retry','Try again','main')))+row(won?retry:map,shop,won&&!end?map:btn('home','Title'));
  }
  menu.innerHTML=`<section class="sheet">${html}</section>`;
  const target=menu.querySelector('[data-act="'+focus+'"]')||menu.querySelector('button:not(:disabled)');
  target.focus({preventScroll:true});
  if(next==='result'&&won){
    for(let i=0;i<54;i++){
      const b=document.createElement('i');b.className='confetti';
      b.style.cssText='left:'+Math.random()*100+'%;background:'+['#ffbe2d','#fff4d8','#ff5747','#9cffdf'][i%4]+';animation-delay:'+Math.random()*1.64+'s;animation-duration:'+(1.69+Math.random()*2.4)+'s';
      menu.appendChild(b)
    }
  }
}
function resume(){state='play';menu.hidden=true;hud.hidden=false;keys.clear()}
function action(act){
  startAudio();
  if(act==='resume')return resume();
  if(act==='retry')return start(level);
  if(act==='next')return start(level+1);
  if(act.startsWith('race'))return start(+act.slice(4));
  if(act==='home'){
    clearUI();state='title';$('title').hidden=false;
    palette(stages[0].sky);coast.build(0,true);courseLoaded=-1;return
  }
  if(act==='sound'||act==='music'){
    save[act]=!save[act];store();openMenu('pause',act);return
  }
  if(act.startsWith('hat')){
    let i=+act.slice(3);
    if(!save.hats.includes(i)){
      if(save.cash<closet[i][1])return;
      save.cash-=closet[i][1];save.hats.push(i)
    }
    cat.wear(i);save.wear=i;store();fx('mew',i);openMenu('shop',act);return
  }
  if(act==='back')return openMenu(back);
  if(act==='map'||act==='shop')back=state;
  openMenu(act)
}
menu.addEventListener('click',e=>{let b=e.target.closest('button');if(b)action(b.dataset.act)});
$('pause').onclick=()=>openMenu('pause');
$('title').onclick=()=>start(save.current);
window.addEventListener('keydown',e=>{
  let k=e.code;
  if(e.repeat){if(k==='Enter'||k==='Space')e.preventDefault();return}
  if(state==='title'){
    if(k==='Enter'||k==='Space'){e.preventDefault();start(save.current)}
    return
  }
  if(k==='Escape'||k==='KeyP'){
    e.preventDefault();
    if(active())openMenu('pause');
    else if(state==='pause')resume();
    else if(state==='help')openMenu('pause');
    else if(state==='shop'||state==='map')action('back');
    else action('home');
    return
  }
  if(!active()){
    if(k.startsWith('Arrow')){
      e.preventDefault();const bs=[...menu.querySelectorAll('button:not(:disabled)')];
      bs[(bs.indexOf(document.activeElement)+(k==='ArrowUp'||k==='ArrowLeft'?-1:1)+bs.length)%bs.length].focus()
    }
    return
  }
  keys.add(k);
  if(k==='Space'){
    e.preventDefault();
    if(!r.y)hop();
    else if(r.vy< -9)r.buffer=.12;
    else spin()
  }else if(k.startsWith('Shift'))boost();
  else if(k==='KeyE'){fx('mew',r.fish%4);r.mew=.86;pop('Mrrrp!','#fff8df')}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();if(active())openMenu('pause')});

function render(){
  const intro=state==='title'||state==='shop'||(state==='result'&&won),s=state==='title'?0:r.s;
  if(intro){
    title(clock);
    if(state!=='title'){
      const x=mid(s);
      player.position.z-=s;camera.position.z-=s;
      player.position.x+=x;camera.position.x+=x;shade.position.x+=x;
      if(camera.aspect<=1)camera.position.y+=.72
    }
    shade.position.z=-s;shade.material.opacity=.4;
    road.show(0,clock,true);foam.show(clock,player,true,0,0,state==='title'?0:level)
  }else{
    drawRide();if(active())syncHud()
  }
  coast.update(clock,s);sea(camera,clock);
  camera.updateProjectionMatrix();renderer.render(scene,camera);
  mixAudio(save.sound,save.music,active(),level,active()?r.speed:0,active()&&r.y>.1,active()&&r.boost>0)
}
function advance(dt){
  const n=Math.ceil(dt*120);
  for(let j=0;j<n;j++)simulate(dt/n)
}
let last=0,slow=0,good=0;
if(new URLSearchParams(location.search).has('manual')){
  window.testSurf={step(dt){advance(dt);render()},sim:advance,get data(){return {state,r,level,save,stats:renderer.info.render}},events:()=>road.events};
  addEventListener('resize',render);render()
}else renderer.setAnimationLoop(ms=>{
  let dt=(ms-last)/1000;last=ms;
  if(dt>.026)slow++;else slow=Math.max(0,slow-1);
  if(dt<.0185)good++;else good=0;
  if(slow>23&&quality>.63){quality=Math.max(.62,quality*.81);slow=0;resize()}
  else if(good>360&&quality<1){quality=Math.min(1,quality*1.12);good=0;resize()}
  advance(Math.min(.125,dt));render()
})
