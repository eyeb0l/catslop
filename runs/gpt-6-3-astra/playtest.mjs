// Use via npm run shot with --query manual. No state mutations, only time and keyboard/mouse input.
import assert from 'node:assert/strict';
export default async function test(page,shot){
  const press=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  const step=dt=>page.evaluate(dt=>{testSurf.step(dt);return testSurf.data},dt);
  const sim=dt=>page.evaluate(dt=>{testSurf.sim(dt);return testSurf.data},dt);
  const click=s=>page.locator('[data-act="'+s+'"]').click();
  const snap=async n=>{await step(.001);await shot(n)};
  const failed=[];page.on('requestfailed',q=>failed.push(q.url()));
  await page.mouse.click(301,331);
  await down('a');let r=await sim(1.5);assert.equal(r.r.x,-8.85);await up('a');
  await down('d');r=await sim(2.7);assert.equal(r.r.x,8.85);await up('d');
  await press('e');await press('Escape');await click('help');await press('Escape');
  await click('music');await click('sound');await click('music');await click('sound');
  await press('Enter');assert.equal((await sim(.1)).state,'pause');
  await click('sound');await press('Escape');
  await down('s');r=await sim(60);await up('s');assert.equal(r.state,'result');assert.equal(r.save.cash,0);
  await snap('fail');
  await press('Enter');
  for(let i=0;i<5;i++){
    await down('w');
    let simple=await sim(95);
    console.log('Straight',i,simple.r.s,simple.r.hits,simple.r.fish,simple.r.sec);
    if(i>0)assert.equal(simple.r.sec,0);
    await up('w');await click('retry');await down('w');
    let data=await sim(.01),boosts=0;
    assert.equal(data.level,i);
    const events=await page.evaluate(()=>testSurf.events().filter(e=>e.type!=='buoy'));
    let shotTaken=false;
    while(data.state==='play'){
      let {s,x,y,v,charge,boost,speed}=data.r;
      if(!shotTaken&&s>135){await snap('crossing'+i);shotTaken=true}
      const target=events.find(e=>e.s>s+5&&(e.type==='fish'||e.type==='ramp'));
      const off=target?target.x-x-v*.081:0;
      const dir=off>1?'d':off< -1?'a':null;
      if(dir)await down(dir);
      let hop=!y&&events.some(e=>e.type==='foe'&&e.s>s+speed*.24&&e.s<s+speed*.49&&Math.abs(x-e.x)<2.13)&&!boost;
      if(hop||y)await down('Space');
      if(charge===6){await press('Shift');boosts++}
      data=await sim(.12);
      if(dir)await up(dir);
      if(hop||y)await up('Space');
    }
    await up('w');
    console.log('Surf',i,data.r.s,data.r.hits,data.r.fish,data.r.tricks,data.r.sec,boosts);
    assert.ok(data.r.sec>0);assert.ok(data.save.bests[i]>0);
    if(i===0){
      await snap('win');await click('shop');await click('hat1');await snap('egg');
      await click('back');assert.equal((await sim(0)).save.wear,1)
    }
    if(i<4)await click('next')
  }
  await snap('end');await click('shop');await click('hat5');await snap('tuna');await press('Escape');await click('map');await snap('courses');
  await press('ArrowDown');await press('Enter');let before=await sim(.1);assert.equal(before.level,1);
  await page.reload();let data=await step(.4);
  assert.equal(data.save.open,4);assert.equal(data.save.wear,5);assert.equal(data.state,'title');assert.equal(data.save.cash,before.save.cash);
  await page.setViewportSize({width:390,height:844});await snap('small-title');
  await press('Enter');await step(1.37);await shot('small-ride');await press('Escape');await snap('small-pause');
  await page.setViewportSize({width:1400,height:630});await press('Escape');await step(.5);await shot('wide');
  assert.equal((await sim(0)).state,'play');assert.deepEqual(failed,[]);
  assert.deepEqual(data.save.stamps,[7,7,7,7,7]);
  console.log('Passed',data.save)
}
