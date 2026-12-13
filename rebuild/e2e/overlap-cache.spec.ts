import {test,expect} from '@playwright/test';
test.setTimeout(180000);
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/overlap-cache-2026-12-13/';
test('battle HUD no overlap, speed x3 visible, skill/loot same size',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByLabel('帳號').fill('overlapcache');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 await page.getByLabel('角色名字').fill('重疊驗證');
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('重疊驗證',{timeout:30000});
 await page.getByRole('button',{name:/副本/}).first().tap();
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
 await page.screenshot({path:SHOTS+'qa-battle-hud-x3.png'});
 expect(errors).toEqual([]);
});
