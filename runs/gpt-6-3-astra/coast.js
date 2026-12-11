import * as T from 'three';
import {group,bake,bead as ball,rock,box,drum,rod,line,loft,ink,white,gold,red,PI,tau,cos,sin,seed,clamp,abs} from './art.js';

export const stages=[
  {name:'Mikan Bay',length:900,time:54,goal:45,tricks:4,sky:[0x279df4,0xfffad1,0xaff0fb,0x067cc0,0x12edcd,0x9b92ad,0xfffcdd],leaf:[0x4aaf49,0xa6d842,0x04855f],roof:0x18658b},
  {name:'Petal Pass',length:1150,time:56,goal:70,tricks:6,sky:[0x668ffa,0xffedde,0xbacffa,0x205aba,0x40f3de,0x9785b4,0xffecd8],leaf:[0xff93af,0xffc0cc,0xde5381],roof:0x464179},
  {name:'Sardine Strait',length:1340,time:64,goal:100,tricks:8,sky:[0x178ac9,0xfff1ae,0xa3e4dc,0x065b93,0x10dbb8,0x8888a6,0xfff6d2],leaf:[0x8ebd2e,0xfccc46,0x148066],roof:0xc2462e},
  {name:'Amber Isles',length:1480,time:70,goal:125,tricks:10,sky:[0xee6473,0xffda89,0xffb184,0x624190,0xff9e67,0x705389,0xffc774],leaf:[0xf05122,0xff9a23,0xac233c],roof:0x363264},
  {name:'Starfall Sound',length:1750,time:79,goal:155,tricks:12,sky:[0x24195a,0xf294ad,0x9671be,0x262062,0x1aa5bc,0x605898,0xffc8d7],leaf:[0x5f5bd1,0xdb81ea,0x49338e],roof:0x38316d}
];
export function course(i){
  let a=4+i*1.25;
  return s=>a*sin(s*.034)+a*.64*sin(s*.058+i)-a*.64*sin(i)
}

const timber=0x763f36, navy=0x183658, foam=0xf3ffff;
function lighthouse(p,x,y,z){
  const g=group(p,x,y,z);
  for(let i=0;i<4;i++)drum(g,i%2===0?white:red,0,1.55+3*i,0,2.34-i*.242,3.09,1-.242/(2.34-i*.242),16);
  for(let i=0;i<3;i++)box(g,navy,0,2.86+i*3,2.1-.24*i,.67,1,.25);
  drum(g,navy,0,12.2,0,2.25,.48);
  for(let j=0;j<10;j++){
    let a=j*tau/10;
    drum(g,navy,sin(a)*2.16,12.79,cos(a)*2.16,.057,1)
    rod(g,navy,[sin(a)*2.16,13.21,cos(a)*2.16],[sin(a+tau/10)*2.16,13.21,cos(a+tau/10)*2.16],.071)
  }
  drum(g,0xffdb67,0,13.322,0,1.263,2.16);
  for(let j=0;j<6;j++)drum(g,navy,sin(j*PI/3)*1.26,13.32,cos(j*PI/3)*1.26,.098,2.14);
  drum(g,red,0,15.117,0,1.989,1.69,.09);
  drum(g,navy,0,16.45,0,.106,1.58);
  ball(g,gold,0,17.19,0,.27,.27,.27)
}
function tree(p,x,y,z,sz,L,r){
  let g=group(p,x,y,z);g.scale.setScalar(sz);
  rod(g,timber,[0,0,0],[.115,2.53,0],.24,.58);
  for(let j=-1;j<=1;j++){
    let h=2.92-abs(j)+.45*r();
    rod(g,timber,[0,1,0],[j,h,0],.11);
    rock(g,L[2],j*.95,h,0,1.69,1.18,1.42);
    rock(g,L[0],j*.96,h+.44,.08,1.59,1.13,1.41);
    rock(g,L[1],j*.94-.25,h+.85,.06,1.28,.91,1.21);
  }
}
function house(p,x,y,z,C,r,levels){
  const g=group(p,x,y,z);g.rotation.y=(r()-.5)*1.12;
  box(g,timber,0,.1,0,6.35,.38,5.84);
  for(let i=0;i<levels;i++){
    let f=group(g,0,i*3.41,0);f.scale.set(1-.101*i,1,1-.101*i);
    box(f,white,0,1.54,0,5.6,2.94,4.71);
    for(let s of [-1,1]){
      for(let j=-1;j<=1;j++){
        box(f,timber,2.7*s,1.514,j*2.31,.254,3,.257);
        box(f,timber,2.65*j,1.54,s*2.32,.255,3,.24);
        box(f,0x2a4956,j*1.65,1.48,s*2.373,1.235,1.45,.1);
        box(f,0xffbd53,j*1.65,1.52,s*2.44,.961,1.205,.08);
        box(f,timber,j*1.65,1.52,s*2.49,.103,1.222,.087)
      }
      for(let j of [-1,1])box(f,navy,2.8*s,1.53,j*1.12,.08,1.42,1.39)
    }
    box(f,timber,0,2.854,0,6.82,.326,5.93);
    for(let k=0;k<4;k++)box(f,C.roof,0,3.13+.342*k,0,7.372-.834*k,.47,6.58-k*1.47);
    box(f,navy,0,4.56,0,5.55,.4,.52)
  }
}
function island(C,i){
  let p=group(),r=seed(448+i),tall=i%3===1,h=tall?7:2.46;
  for(let j=0;j<17;j++){
    let a=j*2.4,d=4+r()*4,x=cos(a)*d,z=sin(a)*d;
    rock(p,[0x475776,0x827483,0x626481][j%3],x,-.19,z,2.6+r()*1.71,h*(.53+r()*.65),2.4+r()*2.5);
    rock(p,foam,x*1.1,.013,z*1.1,4.47,.148,4.83);
    rock(p,C.sky[4],x*1.2,-.009,z*1.2,4.91,.121,5.451);
  }
  drum(p,0x59607a,0,.48*h,0,9.47,h,.873,11);
  drum(p,C.leaf[2],0,h,0,8.57,.8,.96,11);
  drum(p,C.leaf[0],0,h+.41,0,8.28,.19,.97,11);
  for(let j=0;j<11;j++){
    let a=j*2.4;
    tree(p,sin(a)*6.92,h+.31,cos(a)*6.92,r()*.937+.39,C.leaf,r);
  }
  if(i===5){
    drum(p,red,0,h+.75,0,5.44,.634);
    luckyCat(p,0,h+1,0,3.21,white);
  }else if(i===0)lighthouse(p,0,h+.52,0);
  else if(i===1||i===4){
    for(let j=0;j<6;j++)tree(p,r()*7-3,h+.45,r()*6-2.6,1.42+r()*1.29,C.leaf,r)
  }else{
    house(p,-2.65,h+.55,.2,C,r,i===2?3:1);
    house(p,3.26,h+.55,-2,C,r,1);
  }
  return bake(p)
}

// The harbour's lucky cats. One paw up, the other around a gold coin.
function luckyCat(p,x,y,z,size,coat){
  const g=group(p,x,y,z);
  g.scale.setScalar(size);
  ball(g,coat,0,1.2,0,1.22,1.35,.96);
  ball(g,white,0,1.16,.31,1.079,1.23,.86);
  drum(g,red,0,2.16,0,1.18,.23,1,20);
  ball(g,coat,0,2.93,0,1.43,1.03,1.18);
  for(let s of [-1,1]){
    drum(g,coat,s*.979,3.826,0,.603,1.32,.07).rotation.z=-s*.256;
    drum(g,0xff7368,s*1.019,3.9,.206,.349,.818,.04).rotation.z=-s*.256;
    ball(g,white,s*.717,.206,.615,.576,.298,.614);
    line(g,ink,[[s*.244,2.97,1.145],[s*.478,3.134,1.097],[s*.734,3,.993]],.059,6,5);
    ball(g,0xff9485,s*.834,2.786,.936,.215,.13,.117);
    line(g,ink,[[0,2.809,1.195],[s*.128,2.668,1.16],[s*.252,2.735,1.15]],.043,5,5);
  }
  ball(g,ink,0,2.81,1.183,.109,.07,.057);
  ball(g,gold,0,2.039,1.193,.201,.214,.191);
  ball(g,gold,.37,1.031,1.141,.621,.986,.153).rotation.z=-.31;
  ball(g,white,.89,1.486,1.137,.436,.493,.375);
  ball(g,coat,-1.267,2.047,.51,.436,.978,.455);
  ball(g,white,-1.348,2.854,.707,.495,.535,.562);
  for(let i=0;i<3;i++)ball(g,0xff8292,-1.32+.21*(i-1),3.027,1.22,.082,.117,.08);
  ball(g,0xff8292,-1.326,2.764,1.22,.203,.132,.097);
}
function vessel(i){
  let p=group();
  loft(p,navy,[[-.41,1,3],[.9,2.14,5.44],[1.6,2.214,5.559],[1.61,0,0]],12);
  loft(p,i%2?red:gold,[[.91,2.176,5.51],[1.33,2.24,5.603]],12);
  box(p,white,0,2.71,-.98,3,2.47,3.41);
  box(p,0x10688a,0,3.19,-.98,3.048,1.07,3.48);
  box(p,red,0,4.04,-.98,3.69,.31,4.09);
  drum(p,navy,0,5.35,0,.111,6.47);
  box(p,red,.824,7.981,0,1.71,1.02,.086);
  luckyCat(p,0,1.58,2.578,.94,i?white:0xffa327);
  for(let s of [-1,1])for(let j of [-1,0,1]){
    const m=drum(p,0x242736,s*2.12,1.21,j*1.8,.545,.29);
    m.rotation.z=PI/2
  }
  return bake(p)
}
function gate(finish){
  let g=group();
  for(let s of [-1,1]){
    let x=s*10.45;
    drum(g,red,x,5.42,0,.643,11.34,.92);
    drum(g,navy,x,1,0,.707,2);
    drum(g,gold,x,2,0,.688,.18);
    drum(g,red,x,1,0,.986,.25);
    for(let j=0;j<3;j++){
      let z=x-s*(1.39+j*1.2);
      rod(g,timber,[z,9,0],[z,7.5+j*.35,0],.044);
      ball(g,j%2?gold:red,z,7.245+j*.35,0,.524,.72,.482);
      drum(g,navy,z,6.54+j*.35,0,.25,.131);
    }
  }
  box(g,red,0,9.21,0,25,.56,.65);
  box(g,red,0,10.28,0,1.3,2.24,.68);
  box(g,red,0,11.184,0,26.98,.834,1.052);
  box(g,navy,0,11.907,0,28.04,.746,1.475);
  for(let s of [-1,1])box(g,navy,s*14.684,12.135,0,2.314,.78,1.477).rotation.z=s*.25;
  if(finish)for(let j=-13;j<=13;j++)for(let k=0;k<2;k++)box(g,(j+k)%2?white:navy,j*.75,8.62-.75*k,0,.758,.758,.089);
  return bake(g)
}
function horizon(C,i){
  let p=group(),r=seed(800);
  for(let j=-10;j<=10;j++){
    let x=j*15,z=-99-r()*32;
    rock(p,i===4?0x463990:0x438eb6,x,0,z,20+r()*16,9+r()*17,24);
    rock(p,i===4?0x55448c:0x167b8a,x+5,0,z+18,19,6+r()*11,22);
    for(let k=0;k<7;k++){
      let h=16+17*sin(j*5);
      if(j%3!==1) ball(p,0xfffbf2,x+16*r(),h+4*r()+5,z-14,6+11*r(),4+8*r(),9)
    }
  }
  if(i===4)for(let j=0;j<177;j++)rock(p,0xfffa91,r()*130-65,10+r()*50,-61,.176,.176,.176);
  return bake(p)
}

export function coastline(scene){
  let root=group(scene),far,props=[],birds=[],gates=[gate(false),gate(true)];
  for(let j=0;j<11;j++){
    let p=group(scene);
    for(let s of [-1,1]){
      rod(p,white,[0,0,0],[s*.62,.31,0],.107,.91);
      rod(p,white,[s*.61,.31,0],[s*1.291,.17,0],.095,.07)
    }
    birds.push(bake(p))
  }
  function build(i,title){
    let used=new Set();root.traverse(m=>{if(m.geometry&&!gates.some(g=>g.children[0].geometry===m.geometry))used.add(m.geometry)});
    used.forEach(g=>g.dispose());root.clear();props=[];
    const C=stages[i],r=seed(37+i),mid=course(i);
    far=horizon(C,i);root.add(far);
    function put(prototype,x,y,z,rot,scale=1,boat=false){
      let p=prototype.clone();root.add(p);p.position.set(x,y,z);p.rotation.y=rot;p.scale.setScalar(scale);props.push({p,y,boat});return p
    }
    if(title){
      put(island(C,0),24,-.3,-44,-.42,.721);
      put(island(C,2),-24,0,-38,.543,.92);
      put(vessel(0),-1,0,-26,.642,.67,true);
      put(island(C,1),-26,0,-49,.41,1.36);
      put(gates[0],-21,0,-64,.02,.92)
    }else{
      let sets=Array.from({length:6},(_,j)=>island(C,j)),boats=[vessel(0),vessel(1)];
      for(let s=10;s<C.length+126;s+=29){
        for(let d of [-1,1]){
          let z=s+(d<0?11:0),w=.68+r()*.55;
          if(r()<.24)put(boats[s%2],mid(z)+d*17,0,-z,-d*(.25+r()*.53),1,true);
          else {
            const variant=Math.floor(r()*sets.length);
            put(sets[variant],mid(z)+d*(15+w*11),0,-z,variant===5?-d*(.42+r()*.47):r()*PI,w)
          }
        }
      }
      for(let s=38;s<C.length-50;s+=170)put(gates[0],mid(s),0,-s,0);
      put(gates[1],mid(C.length),0,-C.length,0);
    }
  }
  function update(t,s){
    far.position.z=-s;
    for(let {p,y,boat} of props){
      let dz=-s-p.position.z;
      p.visible=dz>-26&&dz<148;
      if(boat&&p.visible){p.position.y=y+.246*sin(t*2.02+dz*.031);p.rotation.z=.09*sin(t*1.74)}
    }
    birds.forEach((b,i)=>{
      b.position.set(28*sin(.19*t+4*i),6+8*(.5+.5*sin(i*14+t*.36)),-s-17-(i*7.84)%42);
      b.rotation.z=.27*sin(t*2+i);b.scale.y=.631+.99*sin(4*t+i)
    })
  }
  return {build,update}
}
