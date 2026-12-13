import {test,expect} from '@playwright/test';
test.setTimeout(180000);
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/dungeon-panel-2026-12-13/';
test('dungeon panel fullscreen, enlarged icons/text, one page, drop popup',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByLabel('帳號').fill('dungeonpanel');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 await page.getByLabel('角色名字').fill('副本面板');
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('副本面板',{timeout:30000});
 await page.getByRole('button',{name:/副本/}).first().tap();
 await expect(page.locator('.expedition-card')).toHaveCount(5,{timeout:30000});
 const panel=await page.locator('.town-panel.dungeon-full').boundingBox();
 expect(panel).not.toBeNull();
 // 滿版不超出：貼齊四邊（6px 邊距），寬高接近整個畫面
 expect(panel!.x).toBeLessThanOrEqual(8);expect(panel!.y).toBeLessThanOrEqual(8);
 expect(panel!.width).toBeGreaterThanOrEqual(374);expect(panel!.height).toBeGreaterThanOrEqual(820);
 expect(panel!.x+panel!.width).toBeLessThanOrEqual(392);
 expect(panel!.y+panel!.height).toBeLessThanOrEqual(846);
 // 一頁全見不捲動、出發鈕在畫面內
 const scroll=await page.locator('.town-panel.dungeon-full section').evaluate(el=>({sh:el.scrollHeight,ch:el.clientHeight,sw:el.scrollWidth,cw:el.clientWidth}));
 expect(scroll.sh).toBeLessThanOrEqual(scroll.ch+2);
 expect(scroll.sw).toBeLessThanOrEqual(scroll.cw+2);
 const go=await page.locator('.expedition-go').boundingBox();
 expect(go!.y+go!.height).toBeLessThanOrEqual(844);expect(go!.height).toBeGreaterThanOrEqual(60);
 // 圖文字加大
 const fs=await page.evaluate(()=>{const g=(s:string)=>parseFloat(getComputedStyle(document.querySelector(s)!).fontSize);
  return {name:g('.exp-name'),chip:g('.dungeon-full .icon-chip-main b'),drop:g('.drop-icon'),go:g('.expedition-go')};});
 expect(fs.name).toBeGreaterThanOrEqual(16);expect(fs.chip).toBeGreaterThanOrEqual(17);
 expect(fs.drop).toBeGreaterThanOrEqual(14);expect(fs.go).toBeGreaterThanOrEqual(20);
 const namesFit=await page.evaluate(()=>[...document.querySelectorAll('.exp-name')].every(el=>el.scrollWidth<=el.clientWidth+1));
 expect(namesFit).toBe(true); // 副本名不截斷
 await page.screenshot({path:SHOTS+'qa-dungeon-panel-portrait.png'});
 // 掉落說明圖示點擊彈窗，關閉後面板仍一頁
 await page.locator('.drop-icon').first().tap();
 await expect(page.locator('.info-pop-card')).toBeVisible();
 await expect(page.locator('.info-pop-card')).toContainText('掉落');
 await page.screenshot({path:SHOTS+'qa-dungeon-drop-pop.png'});
 await page.locator('.info-pop-close').tap();
 await expect(page.locator('.info-pop-card')).toHaveCount(0);
 // 切換關卡卡片仍滿版
 await page.locator('.expedition-card').nth(1).tap();
 await expect(page.locator('.expedition-detail')).toContainText('迷霧沼澤');
 const panel2=await page.locator('.town-panel.dungeon-full').boundingBox();
 expect(panel2!.height).toBeGreaterThanOrEqual(820);
 // 橫向不超出
 await page.setViewportSize({width:844,height:390});
 await page.waitForTimeout(400);
 const land=await page.locator('.town-panel.dungeon-full').boundingBox();
 expect(land!.x).toBeLessThanOrEqual(8);expect(land!.y).toBeLessThanOrEqual(8);
 expect(land!.x+land!.width).toBeLessThanOrEqual(846);
 expect(land!.y+land!.height).toBeLessThanOrEqual(392);
 await page.screenshot({path:SHOTS+'qa-dungeon-panel-landscape.png'});
 // 戰鬥 HUD：技能道具同尺寸、自動掛機等功能鍵左下不與血量/技能重疊
 await page.setViewportSize({width:390,height:844});
 await page.locator('.expedition-card').first().tap();
 await page.locator('.expedition-go').tap();
 await expect(page.locator('.skill-chip').first()).toBeVisible({timeout:30000});
 await page.waitForTimeout(1500);
 const skill=await page.locator('.skill-chip').first().boundingBox();
 const loot=await page.locator('.loot-chip').first().boundingBox();
 expect(Math.abs(skill!.width-loot!.width)).toBeLessThanOrEqual(1);
 expect(Math.abs(skill!.height-loot!.height)).toBeLessThanOrEqual(1);
 const vitals=await page.locator('#battle-ui .vitals').boundingBox();
 const controls=await page.locator('#battle-ui .controls').boundingBox();
 const loadout=await page.locator('#battle-ui .loadout').boundingBox();
 expect(controls!.x).toBeLessThanOrEqual(10);
 expect(controls!.y).toBeGreaterThan(vitals!.y+vitals!.height);
 expect(controls!.y+controls!.height).toBeLessThanOrEqual(loadout!.y+2);
 expect(skill!.y+skill!.height).toBeLessThanOrEqual(844); // 技能鍵完整在畫面內
 await expect(page.locator('#tutorial')).toBeHidden(); // 戰鬥中引導不遮 HUD
 await page.screenshot({path:SHOTS+'qa-battle-hud.png'});
 expect(errors).toEqual([]);
});
