import * as T from 'three';
import {group,mesh,bake,ball,box,drum,rod,line,loft,ink,white,red,gold,PI,sin,cos,abs,clamp,rgb} from './art.js';

const fur=0xff922c, stripe=0xb7431c, milk=0xfff4cd, pink=0xff827b;
export const closet=[['Bare ears',0],['Fried egg',24],['Deckhand',65],['Straw hat',115],['King crab',180],['Tuna lord',245]];
function head(parent){
  const face=group(parent);
  let geo=loft(face,fur,[[-.57,.01,.01],[-.54,.33,.28],[-.45,.57,.43],[-.28,.74,.55],[-.11,.79,.61],[.1,.76,.61],[.32,.68,.56],[.5,.55,.44],[.62,.33,.3],[.67,.01,.01]],48).geometry;
  const col=[],a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=abs(a.getX(i)),y=a.getY(i),z=a.getZ(i);
    col.push(...rgb(y<-.27 || (z>0 && y<-.1) ? milk:fur).toArray())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const ears=[],eyes=[];
  for(let s of [-1,1]){
    const ear=group(parent,s*.48,.37,-.009);ears.push(ear);
    loft(ear,fur,[[-.18,.32,.21],[.02,.31,.214],[.25,.225,.166,.067*s],[.48,.11,.09,.143*s],[.536,.055,.05,.145*s],[.55,.005,.005,.145*s]],20);
    loft(ear,0xd25643,[[.02,.21,.038,0,.17],[.22,.147,.043,.063*s,.134],[.455,.018,.016,.145*s,.081]],16);
    loft(ear,pink,[[.022,.165,.04,0,.19],[.2,.114,.04,.067*s,.15],[.395,.012,.012,.136*s,.107]],16);
    bake(ear);
    const eye=group(parent,s*.333,.052,.558);eye.rotation.y=s*.34;eyes.push(eye);
    ball(eye,ink,0,0,0,.129,.171,.054);
    ball(eye,0x865042,0,-.102,.021,.082,.054,.026);
    ball(eye,white,-.037,.063,.049,.045,.05,.019);
    ball(eye,white,.046,-.067,.047,.022,.022,.011);bake(eye);
    ball(face,0xff9874,s*.515,-.112,.469,.115,.060,.035).rotation.y=s*.6;
    ball(face,stripe,s*.342,.297,.501,.074,.021,.024).rotation.z=s*.27;
    ball(face,milk,s*.114,-.172,.561,.206,.159,.1);
    for(let i=0;i<3;i++)ball(face,stripe,s*(.15+i*.035),-.136-(i%2)*.047,.657-.006*i,.012,.012,.012);
    for(let i=0;i<2;i++)line(face,ink,[[s*.55,-.14-i*.075,.43],[s*.79,-.115-i*.126,.47],[s*(1.01-i*.055),-.085-i*.22,.45]],.009,6);
    line(face,ink,[[0,-.157,.671],[s*.05,-.2,.673],[s*.112,-.206,.665],[s*.169,-.169,.656]],.014);
    for(let i=0;i<2;i++){
      let b=ball(face,stripe,s*(.689-i*.025),.114-i*.137,-.068,.069,.059,.295-i*.025);b.rotation.x=-.16;b.rotation.z=s*.2
    }
    // Tapered tabby marks wrapping the back of the head
    for(let i=0;i<2;i++){
      let m=ball(face,stripe,s*(.52-i*.022),.19-i*.19,-.43,.234,.06,.047);
      m.rotation.y=-s*.7;m.rotation.z=.16*s
    }
  }
  for(let s of [-1,0,1]){
    let m=ball(face,stripe,s*.178,.515,.379,.056,.22,.059);
    m.rotation.x=-.83;m.rotation.z=s*.17;
    m=ball(face,stripe,s*.184,.48,-.417,.073,.291,.078);
    m.rotation.x=.69;m.rotation.z=-s*.2
  }
  loft(face,0x542336,[[-.129,.012,.01,0,.673],[-.075,.086,.041,0,.665],[-.036,.061,.031,0,.662],[-.032,.005,.005,0,.66]],18);
  ball(face,pink,-.01,-.059,.703,.04,.013,.009);
  rod(face,ink,[0,-.11,.671],[0,-.172,.671],.013);
  const mouth=group(parent,0,-.19,.639);
  ball(mouth,ink,0,-.03,0,.104,.111,.03);
  ball(mouth,0xff6672,0,-.09,.016,.074,.055,.022);bake(mouth);
  bake(face);
  return {eyes,ears,mouth}
}

function hat(p,i){
  const g=group(p,0,.58,0);
  if(i===1){
    for(let j=0;j<7;j++)ball(g,white,.235*sin(j),.056,.21*cos(j),.274,.067,.235);
    ball(g,gold,0,.107,0,.246,.163,.235)
  }else if(i===2){
    drum(g,0x194078,0,.137,0,.43,.18,1.1,36);drum(g,white,0,.31,0,.47,.23,1.31,32);
    ball(g,white,0,.409,0,.61,.098,.61);ball(g,red,0,.548,0,.12,.12,.12);
    for(let s of [-1,1])ball(g,gold,0,.17,s*.46,.076,.079,.033)
  }else if(i===3){
    for(let j=0;j<6;j++)drum(g,j%2?0xffc155:0xffd470,0,.177-j*.026,0,.48+j*.083,.055,.97,40);
    ball(g,0xffbf49,0,.18,0,.51,.365,.51);drum(g,red,0,.251,0,.515,.117,.94,40)
  }else if(i===4){
    ball(g,red,0,.21,0,.481,.23,.362);
    for(let s of [-1,1]){
      rod(g,red,[.38*s,.19,0],[.64*s,.36,0],.06);
      ball(g,red,.68*s,.46,0,.149,.193,.144);ball(g,red,.51*s,.49,0,.075,.135,.09);
      for(let j=0;j<3;j++)rod(g,red,[.346*s,.13,j*.158-.158],[.58*s,-.01,j*.204-.204],.042);
      ball(g,white,.18*s,.464,0,.117,.14,.117);
      for(let q of [-1,1])ball(g,ink,.18*s,.467,.097*q,.052,.065,.039)
    }
  }else if(i===5){
    ball(g,0x51cbdf,0,.286,0,.624,.325,.307);
    ball(g,white,0,.183,0,.566,.208,.303);
    for(let s of [-1,1]){
      ball(g,ink,.34,.325,s*.25,.054,.067,.035);
      ball(g,gold,-.694,.287+s*.14,0,.118,.248,.057).rotation.z=s*.546
    }
    drum(g,gold,.04,.69,0,.166,.286,1.4)
  }
  g.rotation.z=-.12;
  return i?bake(g):g;
}
// Sweep two flexible meshes through their animated centre lines. Parallel transport
// keeps stripes and fabric continuous even when the tail curls back on itself.
function ribbon(parent,cloth){
  const n=cloth?24:40,around=cloth?8:12,verts=(n+1)*around;
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(verts*3),3);
  const points=Array.from({length:n+1},()=>new T.Vector3()),ix=[],colors=[];
  for(let j=0;j<=n;j++){
    const col=rgb(cloth?(j===20||j===21?milk:red):j>=35?milk:j%11<4?stripe:fur);
    for(let i=0;i<around;i++){
      let a=j*around+i,b=j*around+(i+1)%around;
      if(j)ix.push(a-around,b-around,a,b-around,b,a);
      colors.push(col.x,col.y,col.z)
    }
  }
  geo.setIndex(ix);geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  mesh(parent,geo,0).frustumCulled=false;
  const normal=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3(),v=new T.Vector3();
  return setPoint=>{
    points.forEach((p,i)=>setPoint(p,i/n));
    normal.set(0,1,0);
    for(let j=0;j<=n;j++){
      tangent.subVectors(points[Math.min(j+1,n)],points[Math.max(j-1,0)]).normalize();
      side.crossVectors(tangent,normal).normalize();normal.crossVectors(side,tangent);
      let radius=.137+.018*sin(j*.116);
      if(!cloth&&j>n-4)radius*=Math.sqrt(1-((j-n+4)/4)**2);
      for(let i=0;i<around;i++){
        const a=i*2*PI/around;
        v.copy(points[j]).addScaledVector(normal,cos(a)*(cloth?.037:radius)).addScaledVector(side,sin(a)*(cloth?.133:radius));
        pos.setXYZ(j*around+i,v.x,v.y,v.z)
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
  }
}
export function surfer(parent){
  const deck=group(parent);
  const board=group(deck);
  // nose curves out of the water
  for(let [y,w,d,c] of [[.075,.679,2.02,0xdd3328],[.12,.669,2.015,0xffecaa],[.143,.602,1.96,0xff5632],[.156,.125,1.955,white]]){
    let g=ball(board,c,0,y,0,w,.085,d).geometry.clone();
    const a=g.attributes.position;
    for(let j=0;j<a.count;j++)a.setY(j,a.getY(j)+3.25*pow4(a.getZ(j)));
    g.computeVertexNormals();board.children.at(-1).geometry=g
  }
  for(let s of [-1,1])for(let j=0;j<3;j++)box(board,white,s*.315,.244,-1.04+j*.13,.366,.024,.065).rotation.y=-s*.39;
  bake(board);
  const torso=group(deck,0,.86,0);
  const body=group(torso);
  ball(body,fur,0,.016,-.11,.48,.48,.841);ball(body,milk,0,-.081,.299,.435,.434,.491);
  for(let i=0;i<3;i++)ball(body,stripe,0,.44-i*.021,.04-i*.204,.278,.056,.064);
  for(let s of [-1,1]){
    ball(body,fur,.305*s,-.06,-.574,.267,.36,.35);
    for(let i=0;i<2;i++)ball(body,stripe,.518*s,-.034+i*.108,-.629,.051,.041,.139)
  }
  drum(body,red,0,.339,.49,.52,.177,1.04,32).rotation.x=.17;
  ball(body,0xc42337,-.379,.29,.091,.16,.152,.156);
  ball(body,gold,0,.23,1,.105,.113,.112);bake(body);
  const skull=group(torso,0,.9,.51);
  const {eyes,ears,mouth}=head(skull);
  let cap=hat(skull,0);
  const legs=[];
  for(let s of [-1,1])for(let f of [-1,1]){
    let g=group(deck,s*(f===1?.321:.368),.253,f*.635+.076*s);
    ball(g,fur,0,.334,0,.155,.33,.152);
    ball(g,milk,0,.131,.034,.168,.173,.18);
    ball(g,milk,0,.077,.105,.181,.108,.203);
    for(let j of [-1,1])ball(g,0xffcd92,j*.052,.071,.299,.009,.043,.012);
    legs.push({g:bake(g),s,f})
  }
  const tail=ribbon(torso,false),scarf=ribbon(torso,true);
  return {
    deck, wear(i){cap.removeFromParent();cap.traverse(o=>o.geometry?.dispose());cap=hat(skull,i)},
    pose(t,lean,crouch,air,spin,rush,meow,title){
      const breath=.023*sin(4.7*t), h=breath-.238*crouch+.047*air;
      torso.position.y=.86+h;torso.rotation.z=lean*.21;
      torso.rotation.x=.07*sin(t*3.5)+.16*crouch;
      skull.rotation.set(-.044+.105*crouch+.043*sin(t*3)-air*.119,
        title?.305+.13*sin(t*1.59):(.38*sin(t*2)+lean*.69)+clamp((meow-.96)*3.5)*clamp((1.72-meow)*3.5)*1.75, -.07-.12*sin(2.3*t)+lean*.21);
      skull.position.y=.86+breath;
      let blink=(t+1.75)%3.94;
      eyes.forEach(o=>o.scale.y=blink<.152?.056+.944*abs(blink-.076)/.076:1);
      ears.forEach((o,i)=>o.rotation.z=(i?1:-1)*(.32*crouch+.22*rush+.21*pow4(pow4(max0(sin(t*3.67+i*1.57))))));
      mouth.scale.y=clamp(.06+.95*meow+.74*air+.35*rush);
      legs.forEach(({g,s,f})=>{
        let up=air*(f===1?.292:.082);
        g.position.y=.253+up;
        g.scale.y=1+h*1.33-.19*lean*s-up*.7;
        g.rotation.x=-f*(.12+up*1.87);g.rotation.z=s*.068+lean*.19
      });
      tail((g,u)=>{
        let a=u*3.84;
        g.set(((title?.76:1.08)*sin(u*2.13)+u*.18*sin(4*t+u*3.5))-.53*u*lean,
          .015+.64*(1-cos(a))+.184*u*sin(t*4.9-u*5)-u*.73*rush,
          -.60-.56*sin(a)-u*.31-.39*u*air)
      });
      scarf((o,u)=>{
        o.set(-.443-.435*u+u*(.146*sin(6*t-u*4)-lean*.61),.301+.33*u+.118*sin(12*t-6*u)*u,.112-1.48*u);
      })
    }
  }
}
function pow4(x){return x*x*x*x}
function max0(x){return Math.max(0,x)}
