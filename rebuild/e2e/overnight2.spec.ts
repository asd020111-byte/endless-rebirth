import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/overnight2-2026-12-12/';
test('overnight2: buildings, fountain collision, hair tint, panels, dungeon theme',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 // 髮色 tint 即時預覽：金色、紫色
 await page.getByRole('button',{name:'金色'}).click();await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'qa-creation-gold.png'});
 await page.getByRole('button',{name:'紫色'}).click();await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'qa-creation-purple.png'});
 await page.getByPlaceholder('冒險者').fill('夜間驗收2');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(4000);
 await page.screenshot({path:SHOTS+'qa-town.png'});
 // 往北直走撞噴泉：應停在水池南緣外，不站進水裡
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(2600);await page.keyboard.up('ArrowUp');
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'qa-fountain-collision.png'});
 // 繞行噴泉往東
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(1400);await page.keyboard.up('ArrowRight');
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(1200);await page.keyboard.up('ArrowUp');
 await page.waitForTimeout(500);
 await page.screenshot({path:SHOTS+'qa-fountain-around.png'});
 // 旋轉看建築牆身/屋頂
 for(let i=1;i<=2;i++){
  await page.mouse.move(80,420);await page.mouse.down({button:'right'});
  await page.mouse.move(230,420,{steps:16});await page.mouse.up({button:'right'});
  await page.waitForTimeout(900);
  await page.screenshot({path:SHOTS+`qa-rotate-${i}.png`});
 }
 // 天賦/成就/圖鑑面板（城鎮格）
 await page.getByRole('button',{name:'城鎮',exact:true}).first().click();await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'qa-town-grid.png'});
 await page.getByRole('button',{name:'天賦',exact:true}).click();await page.waitForTimeout(1000);
 await page.screenshot({path:SHOTS+'qa-panel-天賦.png'});
 await page.getByRole('button',{name:'城鎮',exact:true}).first().click();await page.waitForTimeout(600);
 await page.getByRole('button',{name:'成就',exact:true}).click();await page.waitForTimeout(1000);
 await page.screenshot({path:SHOTS+'qa-panel-成就圖鑑.png'});
 // 副本色調（翠語森林）
 await page.getByRole('button',{name:'副本',exact:true}).first().click();await page.waitForTimeout(1000);
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(7000);
 await page.screenshot({path:SHOTS+'qa-dungeon.png'});
 await page.locator('#battle-ui .settings').click();await page.waitForTimeout(600);
 await page.getByRole('button',{name:'退出',exact:true}).click();await page.waitForTimeout(1200);
 await expect(page.getByRole('button',{name:'結束回城'})).toBeVisible();
 await page.getByRole('button',{name:'結束回城'}).click();await page.waitForTimeout(1800);
 await page.screenshot({path:SHOTS+'qa-back-town.png'});
 await page.reload();await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'qa-reload.png'});
 expect(errors).toEqual([]);
});
