import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/overnight-2026-12-12/';
test('overnight: hair, roof, vegetation, dungeon loop, panels',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-creation-hair1.png'});
 await page.getByRole('button',{name:'刺蝟頭'}).click();
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'qa-creation-hair2.png'});
 await page.getByPlaceholder('冒險者').fill('夜間驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(4000);
 await page.screenshot({path:SHOTS+'qa-town.png'});
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'qa-town-walk.png'});
 await page.keyboard.up('ArrowRight');await page.waitForTimeout(500);
 for(let i=1;i<=4;i++){
  await page.mouse.move(80,420);await page.mouse.down({button:'right'});
  await page.mouse.move(230,420,{steps:16});await page.mouse.up({button:'right'});
  await page.waitForTimeout(900);
  await page.screenshot({path:SHOTS+`qa-rotate-${i}.png`});
 }
 await page.mouse.move(195,400);await page.mouse.wheel(0,-2400);await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'qa-zoom-near.png'});
 await page.mouse.wheel(0,4800);await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'qa-zoom-far.png'});
 // panels
 for(const name of ['角色','背包','設定']){
  await page.getByRole('button',{name,exact:true}).first().click().catch(()=>{});
  await page.waitForTimeout(900);
  await page.screenshot({path:SHOTS+'qa-panel-'+name+'.png'});
  await page.keyboard.press('Escape').catch(()=>{});
  await page.waitForTimeout(400);
 }
 // dungeon loop
 await page.getByRole('button',{name:'副本',exact:true}).first().click();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'qa-expedition.png'});
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(8000);
 await page.screenshot({path:SHOTS+'qa-dungeon.png'});
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(1500);await page.keyboard.up('ArrowUp');
 await page.waitForTimeout(5000);
 await page.screenshot({path:SHOTS+'qa-dungeon2.png'});
 await page.locator('#battle-ui .settings').click();await page.waitForTimeout(600);
 await page.getByRole('button',{name:'退出',exact:true}).click();await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'qa-settlement.png'});
 await expect(page.getByRole('button',{name:'結束回城'})).toBeVisible();
 await page.getByRole('button',{name:'結束回城'}).click();await page.waitForTimeout(1800);
 await page.screenshot({path:SHOTS+'qa-back-town.png'});
 await page.reload();await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'qa-reload.png'});
 expect(errors).toEqual([]);
});
