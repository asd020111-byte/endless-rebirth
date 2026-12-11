import {test,expect} from '@playwright/test';
test.setTimeout(300000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/bald-male-walk-e-2026-12-12/';
test('full acceptance: creation/town/camera/panels/dungeon/reload',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 // 6 創角男女
 await page.screenshot({path:SHOTS+'acc-creation-male.png'});
 await page.getByRole('button',{name:'女性',exact:true}).click();await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'acc-creation-female.png'});
 await page.getByRole('button',{name:'男性',exact:true}).click();await page.waitForTimeout(400);
 await page.getByPlaceholder('冒險者').fill('驗收員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'acc-town-spawn.png'});
 // 1 八方向行走
 const dirs:[string,string[]][]=[['s',['ArrowDown']],['se',['ArrowDown','ArrowRight']],['e',['ArrowRight']],['ne',['ArrowUp','ArrowRight']],['n',['ArrowUp']],['nw',['ArrowUp','ArrowLeft']],['w',['ArrowLeft']],['sw',['ArrowDown','ArrowLeft']]];
 for(const [name,keys] of dirs){
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(650);
  await page.screenshot({path:SHOTS+'acc-walk-'+name+'.png'});
  for(const k of keys)await page.keyboard.up(k);
  await page.waitForTimeout(250);
 }
 // 點擊移動
 await page.mouse.click(300,320);await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'acc-click-move.png'});
 // 2 相機旋轉 4 角度＋縮放極值
 for(let i=0;i<4;i++){
  await page.mouse.move(120,400);await page.mouse.down({button:'right'});
  await page.mouse.move(316,400,{steps:10});await page.mouse.up({button:'right'});
  await page.waitForTimeout(800);
  await page.screenshot({path:SHOTS+'acc-rotate-'+i+'.png'});
 }
 await page.mouse.move(195,400);await page.mouse.wheel(0,3000);await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'acc-zoom-far.png'});
 await page.mouse.wheel(0,-3000);await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'acc-zoom-near.png'});
 await page.evaluate(()=>window.dispatchEvent(new Event('er-reset-view')));await page.waitForTimeout(600);
 // 1 面板開關
 for(const label of ['角色','城鎮','設定']){
  await page.getByRole('button',{name:label,exact:true}).first().click();await page.waitForTimeout(700);
  await page.screenshot({path:SHOTS+'acc-panel-'+label+'.png'});
 }
 await page.keyboard.press('Escape');await page.waitForTimeout(400);
 // 5 副本一輪：進入→戰鬥→退出結算回城
 await page.getByRole('button',{name:'副本',exact:true}).first().click();await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'acc-expedition.png'});
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(6000);
 await page.screenshot({path:SHOTS+'acc-dungeon-battle.png'});
 // 齒輪選單退出→結算→結束回城
 await page.locator('#battle-ui .settings').click();await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'acc-dungeon-menu.png'});
 await page.getByRole('button',{name:'退出',exact:true}).click();await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'acc-settlement.png'});
 await expect(page.getByRole('button',{name:'結束回城'})).toBeVisible();
 await page.getByRole('button',{name:'結束回城'}).click();await page.waitForTimeout(1800);
 await page.screenshot({path:SHOTS+'acc-back-town.png'});
 // 8 重載存檔
 await page.reload();await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'acc-reload.png'});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
 expect(overflow).toBe(false);
 expect(errors).toEqual([]);
});
