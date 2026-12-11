export default async(page,shot)=>{
 const step=t=>page.evaluate(t=>{testSurf.step(t);return testSurf.data},t).then(d=>console.log(d.state,d.r?.s,d.r?.fish,d.stats));
 await step(.51);await page.screenshot({path:'runs/gpt-6-3-astra/cover.jpg',quality:95});
 await page.keyboard.press('Enter');await page.keyboard.down('w');
 await step(.48);await shot('start');
 await step(1.4);await shot('course');
 await step(1.63);await shot('ramp');
 await page.keyboard.down('Space');await step(.155);await shot('flip');
 await page.keyboard.press('Escape');await step(.1);await shot('pause');
 await page.getByText('Hats',{exact:false}).click();await step(.2);await shot('shop')
}
