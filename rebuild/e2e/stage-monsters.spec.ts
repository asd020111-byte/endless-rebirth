import {test,expect} from '@playwright/test';
test.setTimeout(180000);
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/stage-monsters-2026-12-13/';
test('stage monsters, wave target, big HUD no overlap',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByLabel('帳號').fill('stagemon');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 await page.getByLabel('角色名字').fill('專屬小怪');
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('專屬小怪',{timeout:30000});
 await page.getByRole('button',{name:/副本/}).first().tap();
 await expect(page.locator('.drop-icon-row')).toContainText('苔蘚史萊姆');
 await expect(page.locator('.drop-icon-row')).toContainText('林地野豬');
 await page.locator('.drop-icon',{hasText:'苔蘚史萊姆'}).tap();
 await expect(page.locator('body')).toContainText('波次擊殺要求 240');
 await page.locator('.info-pop-close').tap();
 await page.locator('.expedition-go').tap();
 await expect(page.locator('.skill-chip').first()).toBeVisible({timeout:30000});
 await page.waitForTimeout(2000);
 const box=async(s:string)=>await page.locator(s).first().boundingBox();
 const vitals=await box('#battle-ui .vitals'),controls=await box('#battle-ui .controls');
 const skill=await box('.skill-chip'),loot=await box('.loot-chip'),loadout=await box('#battle-ui .loadout');
 expect(Math.abs(skill!.width-loot!.width)).toBeLessThanOrEqual(1);
 expect(Math.abs(skill!.height-loot!.height)).toBeLessThanOrEqual(1);
 expect(controls!.x).toBeLessThanOrEqual(10); // 功能鍵左下
 expect(controls!.y).toBeGreaterThan(vitals!.y+vitals!.height); // 不重疊血量
 expect(controls!.y+controls!.height).toBeLessThanOrEqual(loadout!.y+2);
 await expect(page.locator('#battle-ui .controls')).toContainText('下一波');
 // 速度 x1→x2→x3 可見
 const speedBtn=page.locator('#battle-ui .controls button',{hasText:'速度'}).first();
 await speedBtn.tap();await page.waitForTimeout(300);
 await expect(page.locator('#battle-ui .battle-status')).toContainText('X2');
 await speedBtn.tap();await page.waitForTimeout(300);
 await expect(page.locator('#battle-ui .battle-status')).toContainText('X3');
 await page.screenshot({path:SHOTS+'qa-big-hud.png'});
 expect(skill!.width).toBeGreaterThanOrEqual(68); // HUD 放大：技能格滿版
 expect(skill!.height).toBeGreaterThanOrEqual(84);
 const radar=await box('#battle-ui .radar'),timer=await box('#battle-ui .battle-timer');
 expect(radar!.x+radar!.width).toBeLessThanOrEqual(391);
 expect(timer!.height).toBeGreaterThanOrEqual(36);
 await expect(page.locator('#battle-ui .radar [data-counts]')).toContainText('/240');
 expect(errors).toEqual([]);
});
