import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/auto-idle-lock-2026-12-13/';
async function seed(page:any,clears:any,level=1,heal=false){
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForTimeout(3000);
 const acct='idle'+Date.now()+Math.floor(Math.random()*999);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:20000});
 await page.getByLabel('角色名字').fill('掛機驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(2500);
 await page.evaluate(({clears,level,heal}:any)=>{
  const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k)!);return v?.schema===1&&v?.profile&&v?.battle;}catch{return false;}})??'endless-rebirth-v1';
  const v=JSON.parse(localStorage.getItem(key)!);
  v.profile={...v.profile,lastSeen:Date.now(),tutorial:{step:7,done:true},records:{clears},
   assist:{autoIdle:true,autoPick:true,autoSkill:true,autoChest:true,autoMove:true,dodgeBoss:true,lowHpDodge:true,pickup:true,openChests:true,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:3,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},
   run:{id:'e2e-idle',phase:'active',progress:{level,xp:0},gold:0,hp:heal?5000:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[],drops:[{x:1400,y:360,xp:1,gold:0}],chests:[],time:65,spawn:99,attack:0,kills:0,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:0,owned:{}},healDrops:heal?[{x:460,y:360}]:[]};
  localStorage.setItem(key,JSON.stringify(v));location.reload();
 },{clears,level,heal});
 await page.waitForTimeout(4000);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByRole('button',{name:/登入/}).last().click();
  await page.waitForTimeout(4000);
 }
 await expect(page.locator('.controls')).toBeVisible({timeout:30000});
 await page.waitForTimeout(1000);
 return acct;
}
const idleBtn=(page:any)=>page.locator('.controls button').filter({hasText:'自動掛機'}).first();
const pos=(page:any)=>page.evaluate(()=>(window as any).__erBattlePos);
test('uncleared dungeon: auto idle locked, no auto movement, tap explains condition',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,{});
 await expect(idleBtn(page)).toContainText('🔒');
 await expect(page.locator('.battle-status')).toContainText('🔒通關後解鎖');
 const p0=await pos(page);
 await page.waitForTimeout(2500);
 const p1=await pos(page);
 expect(Math.hypot(p1.x-p0.x,p1.y-p0.y)).toBeLessThan(2); // 偏好開啟但未通關：不自動移動
 await page.screenshot({path:SHOTS+'qa-locked.png'});
 const box=await idleBtn(page).boundingBox();expect(box).toBeTruthy();
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await expect(page.locator('.notices')).toContainText('自動掛機未解鎖',{timeout:5000});
 await expect(page.locator('.notices')).toContainText('翠語森林');
 await page.screenshot({path:SHOTS+'qa-locked-tap.png'});
 expect(errors).toEqual([]);
});
test('cleared dungeon: auto idle unlocked and moves; toggle works',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,{'forest:normal':1});
 await expect(idleBtn(page)).toHaveText('自動掛機');
 await expect(page.locator('.battle-status')).toContainText('掛機 ON');
 const p0=await pos(page);
 await page.waitForTimeout(2500);
 const p1=await pos(page);
 expect(Math.hypot(p1.x-p0.x,p1.y-p0.y)).toBeGreaterThan(10); // 已通關：自動往掉落物移動
 await page.screenshot({path:SHOTS+'qa-unlocked.png'});
 const box=await idleBtn(page).boundingBox();expect(box).toBeTruthy();
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await expect(page.locator('.battle-status')).toContainText('掛機 OFF',{timeout:5000});
 expect(errors).toEqual([]);
});
test('auto pick stays independent while auto idle locked',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,{},2); // 副本 Lv2 未選技能：自動選應自動選掉，不被掛機鎖擋住
 await page.waitForTimeout(2500);
 await expect(page.locator('.choices-overlay')).toBeHidden();
 await expect(idleBtn(page)).toContainText('🔒');
 await page.screenshot({path:SHOTS+'qa-autopick-independent.png'});
 expect(errors).toEqual([]);
});

test('heal drop visible and pickup heals 20% max HP silently',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,{},1,true);
 await page.screenshot({path:SHOTS+'qa-heal-drop.png'});
 await expect.poll(async()=>await page.locator('[data-info]').textContent(),{timeout:10000}).toMatch(/HP (6999|7000)\/9999/); // 5000+round(9999*20%)=6999（顯示進位）
 await page.screenshot({path:SHOTS+'qa-heal-picked.png'});
 expect(errors).toEqual([]);
});

async function relogin(page:any,acct:string){
 await page.waitForTimeout(3500);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByRole('button',{name:/登入/}).last().click();
  await page.waitForTimeout(3500);
 }
}
test('settlement fullscreen icon grid, Chinese affixes, click detail, return fixed bottom',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 const acct=await seed(page,{'forest:normal':1});
 await page.evaluate(()=>{
  const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k)!);return v?.schema===1&&v?.profile;}catch{return false;}})??'endless-rebirth-v1';
  const v=JSON.parse(localStorage.getItem(key)!);
  const item=(id:string,name:string,slot:string,quality:string,tier:number,seq:number,affixes:any)=>({id,slot,quality,affixes:{},upgrade:0,refine:0,enchant:{},asset:'equipment/'+slot+'/'+quality,seq,equipTier:1,legacyData:{name,tier,affixes}});
  v.profile={...v.profile,lastSeen:Date.now(),
   inventory:{items:[
    item('e2e-idle-drop-1','翠木長劍','weapon','epic',3,1,[{key:'power',val:8},{key:'heal',val:2},{key:'haste',val:7},{key:'guard',val:6}]),
    item('e2e-idle-drop-2','林語兜帽','helmet','rare',2,2,[{key:'guard',val:5},{key:'move',val:6}]),
    item('e2e-idle-drop-3','疾風皮靴','boots','fine',1,3,[{key:'move',val:4}])],
    equipped:{},materials:0,nextSeq:4},
   run:{id:'e2e-idle',phase:'finished',outcome:'clear',progress:{level:18,xp:0},gold:320,hp:80,maxHp:105,skillXp:25,characterXp:45,durationSec:900,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{},carryCards:{'slime-normal':3,'boss-big':1},carryMaterials:{'翠凝膠':5,'古木硬皮':2},carryGold:0,autoCollected:{xp:35,gold:14,cards:1,equipment:0}}};
  v.battle={...v.battle,enemies:[],drops:[],cardDrops:[],chests:[],time:900,kills:1234,report:{player:54321,status:1234},healing:210,received:340,loot:{opened:3,offers:[],banished:[],rerolls:0,owned:{damage:2,heal:1}}};
  localStorage.setItem(key,JSON.stringify(v));location.reload();
 });
 await relogin(page,acct);
 const panel=page.locator('.settlement-report');
 await expect(panel).toBeVisible({timeout:30000});
 const box=await panel.boundingBox();expect(box).toBeTruthy();
 expect(box!.width).toBeGreaterThanOrEqual(388);expect(box!.height).toBeGreaterThanOrEqual(842); // 全螢幕覆蓋
 await expect(panel).toContainText('帶出到背包');
 await expect(panel).toContainText('翠木長劍');
 await expect(panel).toContainText('翠凝膠 ×5');
 await expect(panel).toContainText('森王卡片');
 await expect(panel).not.toContainText('heal +'); // 英文詞條不出現
 await page.screenshot({path:SHOTS+'qa-settlement.png'});
 // 點裝備格看詳情：中文詞條
 await page.locator('.settle-cell').filter({hasText:'翠木長劍'}).first().click();
 await expect(page.locator('.settle-detail')).toContainText('命中回復');
 await expect(page.locator('.settle-detail')).toContainText('攻速');
 await expect(page.locator('.settle-detail')).toContainText('減傷');
 await expect(page.locator('.settle-detail')).not.toContainText('haste');
 await page.screenshot({path:SHOTS+'qa-settlement-detail.png'});
 const btn=page.getByRole('button',{name:'結束回城',exact:true});
 const bb=await btn.boundingBox();expect(bb).toBeTruthy();
 expect(bb!.y+bb!.height).toBeLessThanOrEqual(845);expect(bb!.height).toBeGreaterThanOrEqual(54);
 await btn.click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:20000});
 expect(errors).toEqual([]);
});
test('equipment page paper doll complete centered, hair fitted (female bob)',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForTimeout(3000);
 const acct='doll'+Date.now()+Math.floor(Math.random()*999);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:20000});
 await page.getByLabel('角色名字').fill('紙娃娃驗收');
 const female=page.getByRole('button',{name:/女性/}).first();
 if(await female.isVisible().catch(()=>false))await female.click();
 await page.waitForTimeout(800);
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'角色',exact:true})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await page.waitForTimeout(2500);
 const canvas=page.locator('.doll-center canvas.doll-canvas');
 await expect(canvas).toBeVisible({timeout:15000});
 // canvas 內容完整：alpha bbox 不貼邊（頭/腳/左右都沒被裁），且高度佔比夠大（放大）
 const bbox=await page.evaluate(()=>{
  const c=document.querySelector('.doll-center canvas') as HTMLCanvasElement;
  const d=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
  let x0=1e9,y0=1e9,x1=-1,y1=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){if(d[(y*c.width+x)*4+3]>10){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
  return {x0,y0,x1,y1,w:c.width,h:c.height};
 });
 console.log('DOLL_BBOX',JSON.stringify(bbox));
 expect(bbox.y0).toBeGreaterThan(2);expect(bbox.y1).toBeLessThan(bbox.h-2);
 expect(bbox.x0).toBeGreaterThan(2);expect(bbox.x1).toBeLessThan(bbox.w-2);
 expect(bbox.y1-bbox.y0).toBeGreaterThan(bbox.h*0.62);
 await canvas.scrollIntoViewIfNeeded();await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'qa-equipment-doll.png'});
 expect(errors).toEqual([]);
});
