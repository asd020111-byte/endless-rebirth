import {test,expect,type Page} from '@playwright/test';
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/ui-optimization-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function boot(page:Page){await page.goto('http://127.0.0.1:4173');if(await page.locator('#creation').waitFor({state:'visible',timeout:5000}).then(()=>true).catch(()=>false)){await page.getByPlaceholder('冒險者').fill('測試者');await page.getByRole('button',{name:'建立角色'}).click();}await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
test('desktop drawer, collapse and compact battle HUD',async({page})=>{
 const errors=errorsOf(page);await page.setViewportSize({width:1280,height:800});await boot(page);
 // R1：主城不再是右側抽屜。左側直排功能鍵在左緣，點功能鍵才在鍵旁展開彈出卡片。
 const rail=await page.locator('#town .town-nav').boundingBox();expect(rail).not.toBeNull();expect(rail!.x).toBeLessThanOrEqual(12);
 await page.getByRole('button',{name:'背包',exact:true}).click();
 const box=await page.locator('#town .town-panel').boundingBox();expect(box).not.toBeNull();expect(box!.width).toBeLessThanOrEqual(430);expect(box!.x).toBeGreaterThanOrEqual(100);expect(box!.x).toBeLessThanOrEqual(140);
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.screenshot({path:SHOTS+'after-town-desktop.png'});
 await page.getByRole('button',{name:'背包',exact:true}).click();await expect(page.locator('#town section')).toContainText('背包');
 await page.screenshot({path:SHOTS+'after-backpack-desktop.png'});
 await page.getByRole('button',{name:'收起'}).click();await expect(page.locator('#town')).toBeHidden();await expect(page.locator('#town-toggle')).toBeVisible();
 await page.screenshot({path:SHOTS+'after-town-closed-desktop.png'});
 await page.locator('#town-toggle').click();await expect(page.locator('#town')).toBeVisible();
 await page.getByRole('button',{name:'副本',exact:true}).click();await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#town')).toBeHidden();await page.waitForTimeout(3000);
 await expect(page.locator('.loadout [data-skill]')).toBeHidden();await expect(page.locator('.loadout [data-loot]')).toBeHidden();
 await page.screenshot({path:SHOTS+'after-battle-desktop.png'});
 expect(errors).toEqual([]);
});
test('mobile bottom sheet and battle',async({page})=>{
 const errors=errorsOf(page);await page.setViewportSize({width:390,height:844});await boot(page);
 // R1：存檔按鈕改放右下角，主城開啟時也看得到；面板是右側彈出卡片，不再是底部 62dvh 面板。
 await expect(page.locator('#save-controls')).toBeVisible();
 await page.getByRole('button',{name:'背包',exact:true}).click();
 const box=await page.locator('#town .town-panel').boundingBox();expect(box).not.toBeNull();expect(box!.width).toBeLessThanOrEqual(390);expect(box!.height).toBeLessThan(750);expect(box!.x).toBeGreaterThanOrEqual(100);expect(box!.x).toBeLessThanOrEqual(140);
 await page.screenshot({path:SHOTS+'after-town-mobile.png'});
 await page.getByRole('button',{name:'收起'}).click();await expect(page.locator('#town')).toBeHidden();await expect(page.locator('#town-toggle')).toBeVisible();await expect(page.locator('#save-controls')).toBeVisible();
 await page.locator('#town-toggle').click();await expect(page.locator('#town')).toBeVisible();
 await page.getByRole('button',{name:'副本',exact:true}).click();await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'after-battle-mobile.png'});
 expect(errors).toEqual([]);
});
