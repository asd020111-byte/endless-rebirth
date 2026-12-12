import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/r2-stuck-fix-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

test('R2 stuck fix: paused old run cold load, resume, safe chests',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('卡住員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 // 冷載入模擬：所有素材延遲，恢復舊暫停局時必須有載入提示與中央繼續按鈕
 await page.route('**/assets/**',async route=>{await new Promise(r=>setTimeout(r,60));await route.continue();});
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,character:{level:45,xp:0},lastSeen:Date.now(),run:{id:'stuck',phase:'paused',progress:{level:26,xp:10},gold:98,hp:50,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:'swift',chosen:25,skills:{strike:5,cleave:5,power:2,haste:4,crit:1}}};
  v.battle={player:{x:400,y:300},enemies:[],drops:[{x:360,y:40,xp:5,gold:3},{x:440,y:40,xp:5,gold:3}],chests:[{x:400,y:40},{x:560,y:40},{x:520,y:520}],time:360,spawn:10,attack:0,kills:354,region:0,dungeonId:'forest',difficulty:'normal',affix:'swift',miniBosses:2,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:8158},loot:{opened:39,offers:[],banished:[],rerolls:2,owned:{damage:12,haste:6,fortune:18,heal:3}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.pause-overlay')).toBeVisible({timeout:15000});
 await expect(page.getByRole('button',{name:'繼續遊戲'})).toBeVisible();
 await expect(page.locator('#asset-loading')).toContainText('素材載入中');
 await page.screenshot({path:SHOTS+'portrait-paused-loading.png'});
 // 載入完成自動切換：loading 隱藏且標記地面/角色 ready
 await expect.poll(async()=>page.evaluate(()=>document.getElementById('asset-loading')?.dataset.ready),{timeout:90000}).toBe('true');
 await expect(page.locator('#asset-loading')).toBeHidden();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'portrait-paused-ready.png'});
 // 舊局邊緣寶箱/掉落被移到 HUD 安全區並存檔
 await expect.poll(async()=>page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  return Math.min(...v.battle.chests.map((c:any)=>c.y),...v.battle.drops.map((d:any)=>d.y));
 }),{timeout:10000}).toBeGreaterThanOrEqual(120);
 // 中央按鈕真的恢復
 await page.getByRole('button',{name:'繼續遊戲'}).click();
 await expect(page.locator('.pause-overlay')).toBeHidden();
 await expect(page.locator('#virtual-joystick')).toHaveCount(0); // 固定搖桿已移除
 await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.run.phase),{timeout:10000}).toBe('active');
 await page.waitForTimeout(1500);
 await page.screenshot({path:SHOTS+'portrait-resumed.png'});
 expect(errors).toEqual([]);
});
