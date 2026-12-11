import * as T from 'three';
import {V,group,bake,bead as ball,box,rock,drum,rod,loft,ink,white,red,gold,PI,tau,sin,cos,abs,clamp,mix,seed,shadow} from './art.js';
import {stages,course} from './coast.js';

function tuna(){
  let p=group();
  ball(p,0xff880d,0,0,0,.717,.478,.32);
  ball(p,0xffce19,0,.047,0,.702,.472,.328);
  ball(p,0xffef78,0,-.133,0,.644,.274,.317);
  for(let s of [-1,1]){
    ball(p,gold,-.777,s*.154,0,.195,.316,.108).rotation.z=s*.6;
    ball(p,ink,.361,.104,s*.27,.083,.11,.042);
    ball(p,gold,-.125,-.043,s*.305,.192,.092,.046).rotation.z=-.39;
  }
  return bake(p)
}
function puffer(){
  let p=group();
  ball(p,0x602693,0,0,0,1.24,1.158,1.166);
  ball(p,0xff7091,0,-.391,.139,1.134,.797,1.095);
  for(let i=-1;i<2;i++)for(let j=0;j<10;j++){
    const a=j*tau/10+.32*i,f=cos(.77*i),v=new V(sin(a)*f,cos(a)*f,sin(.77*i));
    if(v.z>.31&&v.y<.62)continue;
    rod(p,0x301954,v.clone().multiplyScalar(1.02).toArray(),v.multiplyScalar(1.743).toArray(),.274,0)
  }
  for(let s of [-1,1]){
    ball(p,white,s*.462,.243,1.006,.369,.37,.19);
    ball(p,ink,s*.362,.22,1.152,.121,.161,.081);
    ball(p,ink,s*.442,.512,1.122,.475,.117,.118).rotation.z=.415*s;
    ball(p,0xd44aff,s*1.25,-.11,.098,.49,.184,.153).rotation.z=s*.32
  }
  ball(p,0xfb3159,0,-.251,1.23,.381,.292,.134);
  ball(p,ink,0,-.251,1.323,.242,.164,.064);
  return bake(p)
}
function ramp(){
  let p=group(),g=group(p,0,.413,0);
  g.rotation.x=.246;
  box(g,red,0,0,0,4.72,.346,5.42);
  for(let s of [-1,1]){
    box(g,white,2.233*s,.121,0,.187,.243,5.47);
    for(let j=0;j<3;j++)box(g,0xffea64,.799*s,.182,-1.623+j*1.597,2.04,.068,.739).rotation.y=-s*.522
  }
  for(let j=-1;j<=1;j++)box(p,0xff9523,j*1.655,.29,-2.288,1.37,1.45,.547);
  return bake(p)
}
function buoy(){
  let p=group();
  drum(p,red,0,.198,0,.423,.814,.62,10);
  drum(p,white,0,.336,0,.377,.255,.852,10);drum(p,0xffea76,0,.674,0,.096,.218);
  return bake(p)
}
function prawn(){
  let p=group();
  for(let i=0;i<8;i++){
    let a=i*.394,r=.413-i*.032;
    ball(p,i%2?white:0xff5536,.58*sin(a),.54*cos(a),0,r,r,r)
  }
  ball(p,0xff6633,-.376,.476,0,.546,.476,.431);
  for(let s of [-1,1]){
    ball(p,ink,-.57,.524,.351*s,.113,.13,.081);
    ball(p,white,-.597,.566,.425*s,.041,.039,.031);
    ball(p,red,-.064,-.587+s*.131,0,.356,.108,.166).rotation.z=-s*.41;
    rod(p,0xff7744,[-.6,.83,.05*s],[-1.028,1.314,.312*s],.036);
    ball(p,red,-1.028,1.314,.312*s,.074,.074,.074)
  }
  for(let i=0;i<24;i++){
    let a=tau*i/24;
    rod(p,i%3?gold:white,[sin(a)*1.686,cos(a)*1.686,0],[sin(a+tau/24)*1.686,cos(a+tau/24)*1.686,0],.104)
  }
  return bake(p)
}
// Track events are in arc order. Later courses cross lanes and introduce patrolling puffers.
export function track(scene){
  const assets={fish:tuna(),foe:puffer(),ramp:ramp(),buoy:buoy(),lucky:prawn()},pool={};
  let events=[],first=0,mid;
  for(let name in assets){
    pool[name]=Array.from({length:name==='buoy'?46:name==='fish'?46:18},()=>{
      let obj=assets[name].clone();scene.add(obj);
      let size={fish:.62,foe:1.53,ramp:0,buoy:.51,lucky:.74}[name];
      let blob=size?shadow(scene,0,0,size,size*.74):null;
      obj.visible=false;if(blob)blob.visible=false;
      return {obj,blob}
    })
  }
  const add=(type,s,x,y=0,patrol=0)=>events.push({type,s,x,y,patrol,done:false});
  function build(i){
    events=[];first=0;mid=course(i);
    const rand=seed(131+i*719),len=stages[i].length;
    for(let s=0;s<len+40;s+=7)for(let d of [-1,1])add('buoy',s,9.7*d);
    let lane=0,prev=0,j=0;
    for(let s=14;s<len-23;j++){
      const jump=i<2?j%3===1:[1,3,4].includes((j+i)%8), gap=i<2?48:43;
      if(j>0)lane=((lane+1+Math.floor(rand()*2)+4)%3)-1;
      if(j===1&&i===0)lane=0;
      if(i>2&&jump&&j%2===0)lane=prev;
      if(jump){
        add('ramp',s+6,lane*5.7);
        for(let k=0;k<6;k++){
          let u=(k+.5)/6;
          add('fish',s+9+k*4.12,lane*5.7,1.42+4.02*4*u*(1-u))
        }
        for(let d of [-1,0,1])if(d!==lane||i>0)add('foe',s+20,d*5.7,.947);
        if(i>=2)add('lucky',s+17.2,lane*5.7,5.94)
      }else{
        for(let k=0;k<6;k++){
          const x=mix(prev,lane,clamp((k+2)/5))*5.7;
          add('fish',s+k*4.63,x,1.07)
        }
        if(j>0||i>0){
          let off=[-1,0,1].filter(x=>x!==lane);
          if(rand()<.5)off.reverse();
          add('foe',s+20,off[0]*5.66,.97,i>=2&&j%2?2.12:0);
          if(i>0&&rand()<.18*i+.1)add('foe',s+21,off[1]*5.66,.94,i>2?1.43:0);
          if(i>=1&&j%3===2) add('lucky',s+22,off[0]*5.66,3.76);
          if(i>=2&&j%3===0)add('foe',s+34,lane*5.66,1,i===4?2.7:0)
        }else add('foe',s+24,-5.6,.94)
      }
      prev=lane;s+=gap+(jump?6:0)
    }
    events.sort((a,b)=>a.s-b.s);
  }
  function lateral(e,t){return e.x+e.patrol*sin(t*2.4+e.s)}
  function check(r,t,touch){
    while(first<events.length&&events[first].s<r.s-14)first++;
    for(let j=first;j<events.length&&events[j].s<r.s+3.6;j++){
      const e=events[j];
      if(e.done||e.type==='buoy')continue;
      let dz=e.s-r.s,dx=abs(r.x-lateral(e,t));
      if(e.type==='foe'){
        if(abs(dz)<1.43&&dx<1.84&&r.y<1.81)touch(e)
      }else if(e.type==='ramp'){
        if(dz<1.52&&dz>-.8&&dx<2.636&&r.y<.67)touch(e)
      }else if(abs(dz)<1.85&&dx<(r.boost>0?4.68:1.91)&&abs(r.y+1.12-e.y)<(r.boost>0?3.5:1.59))touch(e)
    }
  }
  function show(s,t,hide){
    let n={fish:0,foe:0,buoy:0,ramp:0,lucky:0};
    for(let j=first;!hide&&j<events.length&&events[j].s<s+116;j++){
      let e=events[j];if(e.done||e.s<s-10)continue;
      if(e.s<s-1.85&&e.type!=='buoy'&&e.type!=='ramp')continue;
      const k=e.type,b=pool[k][n[k]++];if(!b)continue;
      const {obj,blob}=b;
      obj.visible=true;
      const x=mid(e.s)+lateral(e,t), float=sin(t*3.9+e.s*.65);
      obj.position.set(x,e.y+(k==='ramp'?0:.107*float),-e.s);
      const fade=k==='ramp'||k==='buoy'?1:clamp((e.s-s+1.85)/1.7);
      obj.scale.setScalar(fade*clamp((116-e.s+s)/16,.01,1));
      obj.rotation.z=float*.139;
      if(k==='fish'){obj.rotation.y=.612*sin(t*4+e.s*.1);obj.rotation.z=.22*float}
      if(k==='foe')obj.rotation.y=.46*sin(t*2.24+e.s);
      if(k==='ramp')obj.rotation.z=0;
      if(k==='lucky'){obj.rotation.z=.18*float;obj.rotation.y=sin(t*3)*.43}
      if(blob){blob.visible=true;blob.position.set(x,.019,-e.s);blob.material.opacity=k==='fish'?.193:.35}
    }
    for(let k in pool)for(let j=n[k];j<pool[k].length;j++){
      let b=pool[k][j];b.obj.visible=false;if(b.blob)b.blob.visible=false
    }
  }
  return {build,check,show,get events(){return events}}
}

export function spray(scene){
  const foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),400);
  foam.frustumCulled=false;scene.add(foam);
  const m=new T.Object3D(),c=new T.Color(),bits=[],rand=seed(5902);
  let n=0;
  function puff(x,y,z,w,h,l,color,rz=0,ry=0){
    m.position.set(x,y,z);m.scale.set(w,h,l);m.rotation.set(0,ry,rz);m.updateMatrix();
    foam.setMatrixAt(n,m.matrix);foam.setColorAt(n++,c.setHex(color))
  }
  function burst(x,y,z,count,color,amount=1){
    for(let i=0;i<count;i++){
      if(bits.length>=126)bits.shift();
      bits.push({x,y,z,vx:(Math.random()-.5)*11*amount,vy:(2+Math.random()*6)*amount,vz:(Math.random()-.5)*8,
        age:0,size:.047+Math.random()*.118,color:i%2?color:0xfffbe7})
    }
  }
  function tick(dt){
    for(let i=bits.length-1;i>=0;i--){
      let b=bits[i];b.age+=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=16*dt;
      if(b.age>.75||b.y<0)bits.splice(i,1)
    }
  }
  const splashes=Array.from({length:154},(_,i)=>({phase:rand(),size:.04+rand()*.13,w:rand(),v:rand(),s:i%2?1:-1}));
  function show(t,player,title,boost,speed,level){
    n=0;
    let {x,y,z}=player.position,theta=player.rotation.y;
    if(y<.36)for(let {phase,size,w,v,s} of splashes){
      let u=(phase+t*(title?.86:1.78))%1,dx=s*(.49+w*.24+u*(.45+v*1.3)),dz=.44-u*(title?3.71:6.92);
      let r=size*(1.28-u*.63)*(title?.8:1),h=w<.64?.037:sin(PI*u)*v*v*(title?1.24:1.03);
      puff(x+cos(theta)*dx+sin(theta)*dz,h,z+cos(theta)*dz-sin(theta)*dx,r,r*(h>.22?1.34:.84),r*(h>.22?.91:2.4),boost?0xffea58:w<.36?0x91fffc:0xf6fffe,-s*u,theta);
    }
    if(!title&&speed>13)for(let i=0;i<46;i++){
      const j=splashes[i];
      puff(x+((i%2)*2-1)*(1.6+j.w*10),.039,z+7-((j.phase*38-t*2)%38+38)%38,.042,.022,j.v*(boost?4.1:1.7),boost?0xffefa1:0xbdfcfc)
    }
    if(level===1||level===3||level===4)for(let i=0;i<60;i++){
      const a=splashes[i],dz=56*((a.phase+.114*t)%1)-47;
      const h=(a.w*14-t*(level===4?-.79:1.45))%14;
      const r=.065+.048*a.v;
      puff(x+sin(i*26.2)*17+sin(2*t+i)*1.42,(h+14)%14,z+dz,r,level===4?r*2:.034,r*.85,level===1?0xffb1ce:level===3?0xff9d36:0xfff989,t+i,t*2)
    }
    for(let b of bits){
      const r=b.size*(1-b.age/.75);puff(b.x,b.y,b.z,r,r*1.32,r,b.color,b.age*7)
    }
    foam.count=n;foam.instanceMatrix.needsUpdate=true;if(foam.instanceColor)foam.instanceColor.needsUpdate=true
  }
  return {burst,tick,show,clear(){bits.length=0}}
}
