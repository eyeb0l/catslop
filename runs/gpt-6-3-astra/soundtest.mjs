export default async(page,shot,{sleep})=>{
  await page.addInitScript(()=>{
    const attach=AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor=function(){
      const compressor=attach.call(this),a=this.createAnalyser();compressor.connect(a);
      const samples=new Float32Array(a.fftSize);
      window.audioProbe=()=>{
        a.getFloatTimeDomainData(samples);
        return [this.state,this.currentTime,Math.max(...samples),Math.sqrt(samples.reduce((total,v)=>total+v*v,0)/samples.length)]
      };
      return compressor
    }
  });
  await page.reload();
  await page.keyboard.press('Enter');await page.keyboard.down('w');await sleep(1850);
  console.log('ride',await page.evaluate(()=>audioProbe()));
  await page.keyboard.press('e');await sleep(360);await shot('mew');
  await page.keyboard.up('w');await page.keyboard.press('Escape');
  await page.locator('[data-act="sound"]').click();await sleep(2100);
  console.log('mute',await page.evaluate(()=>audioProbe()));
  await page.locator('[data-act="sound"]').click();await page.keyboard.press('Escape');await sleep(1306);
  console.log('resume',await page.evaluate(()=>audioProbe()))
}
