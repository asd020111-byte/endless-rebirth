import {test,expect} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/visual-qa-fix-2026-12-12/';
test('visual QA: grounded character, roof, boundary at rotations/zooms',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-creation-hair.png'});
 await page.getByPlaceholder('冒險者').fill('驗收員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'qa-stand.png'});
 // walk right then stand
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'qa-walk.png'});
 await page.keyboard.up('ArrowRight');await page.waitForTimeout(600);
 // rotate 4 angles via right-drag
 for(let i=1;i<=4;i++){
  await page.mouse.move(80,420);await page.mouse.down({button:'right'});
  await page.mouse.move(80+150,420,{steps:16});await page.mouse.up({button:'right'});
  await page.waitForTimeout(900);
  await page.screenshot({path:SHOTS+`qa-rotate-${i}.png`});
 }
 // zoom in / out extremes
 await page.mouse.move(195,400);await page.mouse.wheel(0,-2400);await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'qa-zoom-near.png'});
 await page.mouse.wheel(0,4800);await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'qa-zoom-far.png'});
 expect(errors).toEqual([]);
});
