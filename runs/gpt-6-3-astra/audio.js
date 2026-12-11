// A small live band. All timing uses the audio clock, independent of rendering.
let ctx,out,music,noise,surf,swish,next=0,step=0,loud=true,song=true,ride=false,level=0,rush=false;
const note=n=>440*2**((n-69)/12);
function filter(to,type,hz,q=1){
  let f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;f.connect(to);return f
}
function gain(to,v){
  let g=ctx.createGain();g.gain.value=v;g.connect(to);return g
}
function tone(to,t,hz,len,vol,type='sine',end=hz,attack=.009){
  let o=ctx.createOscillator(),g=gain(to,0);
  o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+len);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);o.start(t);o.stop(t+len+.01)
}
function hiss(to,t,d,hz,vol){
  let o=ctx.createBufferSource();o.buffer=noise;
  let g=gain(filter(to,'bandpass',hz,.68),vol);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);o.start(t,Math.random()*2);o.stop(t+d)
}
const chords=[[50,57,61,66,69],[47,54,57,62,66],[43,50,54,59,62],[45,52,55,61,64],
 [50,57,61,66,69],[54,57,61,64,69],[55,59,62,66,69],[45,52,57,61,67]];
const tune=[
  78,81,0,83,0,81,78,74, 0,71,74,78,81,0,78,0,
  79,0,78,74,71,74,76,0, 73,76,0,81,0,0,76,73,
  74,78,81,0,86,85,81,0, 0,81,78,76,73,69,0,73,
  74,0,71,74,78,81,83,86, 85,81,0,76,0,73,74,76
];
function schedule(){
  if(!ctx||!ride||ctx.state!=='running')return;
  let dt=60/(124+level*4+(rush?12:0))/2;
  if(next<ctx.currentTime)next=ctx.currentTime+.02;
  while(next<ctx.currentTime+.14){
    let i=step%8,ch=chords[(step>>3)%8],t=next+(i%2?.024:0),shift=[0,3,5,-2,2][level];
    const f=n=>note(n+shift);
    if(i===0||i===4||i===7)tone(music,t,129,.216,.26,'sine',39);
    if(i===2||i===6){hiss(music,t,.163,2111,.136);tone(music,t,175,.091,.074,'triangle',134)}
    hiss(music,t,i%2?.092:.061,6740,i%2?.059:.025);
    if(i===0||i===3||i===4||i===6){
      let b=f(ch[i===4?1:0]-12);
      tone(music,t,b,.43,.18,'triangle');tone(music,t,b/2,.27,.138)
    }
    if(i%2)ch.slice(1).forEach((n,j)=>tone(music,t+.009*j,f(n),.182,.038,'triangle'));
    let a=tune[step%64];
    if(a&&(step%128<64||i<4||rush)){
      let hz=f(a-(step%128>=64?12:0));
      tone(music,t,hz,.32,.106,'sine',hz*1.004);
      tone(music,t,hz*2,.14,.025,'triangle');
      tone(music,t+.144,hz,.37,.024)
    }
    if(rush){tone(music,t+dt/2,f(ch[2+i%3]+12),.147,.058,'triangle');hiss(music,t+.11,.068,5282,.053)}
    step++;next+=dt
  }
}
export function startAudio(){
  if(!window.AudioContext)return;
  if(!ctx){
    ctx=new AudioContext();
    const comp=ctx.createDynamicsCompressor();comp.connect(ctx.destination);
    out=gain(comp,loud?.68:0);music=gain(out,song?.56:0);
    noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
    let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    const ocean=ctx.createBufferSource();ocean.buffer=noise;ocean.loop=true;
    surf=gain(filter(out,'lowpass',740,.37),.054);ocean.connect(surf);
    swish=gain(filter(out,'bandpass',3300,.92),0);ocean.connect(swish);ocean.start();
    setInterval(schedule,46)
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
}
export function mixAudio(on,bgm,riding,i,speed,air,boost){
  loud=on;song=bgm;level=i;ride=riding;rush=boost;
  if(!ctx)return;
  const time=ctx.currentTime;
  for(let [g,value] of [[out,loud?.68:0],[music,song&&ride?.56:0],[surf,.061+.026*Math.sin(1.44*time)+speed*.002],[swish,air?0:speed*.0012]]){
    g.gain.setTargetAtTime(value,time,.068)
  }
}
export function fx(what,k=0){
  if(!ctx||!loud)return;
  let t=ctx.currentTime+.003;
  const play=(hz,len,vol,type,end,delay=0)=>tone(out,t+delay,hz,len,vol,type,end);
  switch(what){
    case 'mew':{
      let g=gain(out,0),o=ctx.createOscillator();o.type='sawtooth';
      o.connect(filter(g,'bandpass',963,4));o.connect(filter(g,'bandpass',1670,5));
      for(let [dt,p,v] of [[0,433,0],[.072,705,.087],[.143,628,.076],[.301,517,.064],[.456,392,0]]){
        o.frequency.linearRampToValueAtTime(p*(1+.074*k),t+dt);g.gain.linearRampToValueAtTime(v,t+dt)
      }
      o.start(t);o.stop(t+.49);break
    }
    case 'fish':{
      let f=note([74,76,78,81,83,86,88,90][k%8]);play(f,.21,.153);play(f*1.5,.28,.062,'triangle',f*1.5,.04);break
    }
    case 'hop':play(240,.236,.127,'sine',899);hiss(out,t,.36,2460,.117);break;
    case 'spin':play(633,.227,.085,'triangle',1294);hiss(out,t,.28,1183,.11);break;
    case 'land':hiss(out,t,.53,2109,.254);play(127,.189,.18,'sine',58);break;
    case 'crash':hiss(out,t,.26,980,.236);play(186,.41,.24,'sawtooth',44);play(60,.35,.24,'sine',31);break;
    case 'boost':hiss(out,t,.92,3052,.24);play(153,.68,.152,'triangle',862);fx('mew',2);break;
    case 'tick':play(880,.11,.1,'triangle');break;
    default:{
      let notes=what==='fail'?[64,62,57,54]:what==='win'?[62,66,69,74,78,81,86]:[81,86,90];
      notes.forEach((a,i)=>play(note(a),.49,.165,'triangle',note(a),.085*i))
    }
  }
}
