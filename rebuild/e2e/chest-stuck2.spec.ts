import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/chest-stuck2-2026-12-13/';
async function seed(page:any,mutate:(v:any)=>void){
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForTimeout(1500);
 await page.evaluate(()=>localStorage.clear());await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-login-title.png'});
 await expect(page.locator('#account-gate h1')).toHaveText('轉職倖存者');
 await expect(page.locator('.account-sub')).toHaveText('Job Survivor');
 const acct='s'+Date.now().toString(36);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:20000});
 await page.getByLabel('角色名字').fill('寶箱驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(2500);
 if(await page.getByRole('button',{name:'跳過引導'}).isVisible().catch(()=>false)){await page.getByRole('button',{name:'跳過引導'}).click();await page.waitForTimeout(600);}
 await page.screenshot({path:SHOTS+'qa-town-title.png'});
 await expect(page.locator('#town-banner')).toContainText('轉職倖存者');
 const bannerBox=await page.locator('#town-banner').boundingBox();expect(bannerBox).toBeTruthy();expect(bannerBox!.y).toBeLessThan(844);
 await page.evaluate((mutateSrc:string)=>{
  const mutate=eval('('+mutateSrc+')');
  const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k)!);return v?.schema===1&&v?.profile&&v?.battle;}catch{return false;}})??'endless-rebirth-v1';
  const v=JSON.parse(localStorage.getItem(key)!);
  v.profile={...v.profile,lastSeen:Date.now(),assist:{autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0},...(v.profile.assist??{}),autoPick:false,autoSkill:false,autoChest:false,autoIdle:false}};
  mutate(v);
  localStorage.setItem(key,JSON.stringify(v));location.reload();
 },mutate.toString());
 await page.waitForTimeout(4000);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByRole('button',{name:/登入/}).last().click();
  await page.waitForTimeout(4000);
 }
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:30000});
 await page.waitForTimeout(800);
}
const baseBattle=(loot:any)=>({player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],drops:[],chests:[],time:28,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot});
async function tapVisible(page:any,i:number){
 const box=await page.locator('.choices button.choice-card:visible').nth(i).boundingBox();
 expect(box).toBeTruthy();
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await page.waitForTimeout(900);
}
async function saved(page:any){return page.evaluate(()=>{const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k)!);return v?.schema===1&&v?.battle;}catch{return false;}})!;return JSON.parse(localStorage.getItem(key)!);});}

test('old paused run: 2 offers, missing loot fields, reroll/banish aligned, pick resumes',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,(v:any)=>{
  v.profile.run={id:'e2e-old-paused',phase:'paused',progress:{level:54,xp:0},gold:40,hp:150,maxHp:150,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:53,skills:{},carryCards:{}};
  v.battle={player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],drops:[],chests:[],time:28,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{offers:['damage','heal'],banished:['haste','guard','fortune']}};
 });
 await expect(page.locator('.choices-title')).toContainText('開寶箱');
 await expect(page.locator('.battle-timer')).toContainText('0:28');
 const labels=await page.locator('.choices button.choice-card:visible .choice-title').allTextContents();
 expect(labels.join('|')).toContain('傷害靈藥');expect(labels.join('|')).toContain('恢復藥水');
 expect(labels.join('|')).toContain('重抽');expect(labels.join('|')).toContain('放逐第一項');
 expect(labels.join('|')).toContain('安全結算回城');
 await page.screenshot({path:SHOTS+'qa-old-paused-2offers.png'});
 // visible order: damage, heal, reroll, banish, escape. Reroll must reroll (not pick undefined).
 await tapVisible(page,2);
 await expect(page.locator('.choices-overlay')).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-old-paused-reroll.png'});
 // Banish at cap: Chinese notice, panel stays selectable (not reroll, not Error).
 await tapVisible(page,3);
 await expect(page.locator('.choices-overlay')).toBeVisible();
 await expect(page.locator('.battle-notice')).toContainText('放逐已達上限');
 await page.screenshot({path:SHOTS+'qa-old-paused-banish.png'});
 const timer0=await page.locator('.battle-timer').textContent();
 await tapVisible(page,0);
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 await page.screenshot({path:SHOTS+'qa-old-paused-picked.png'});
 const v=await saved(page);
 expect(v.profile.run.phase).toBe('active');
 expect(v.battle.loot.offers).toEqual([]);
 expect(Object.values(v.battle.loot.owned).some((n:any)=>n>0)).toBe(true);
 await page.waitForTimeout(2500);
 expect(await page.locator('.battle-timer').textContent()).not.toBe(timer0);
 expect(await page.locator('body').textContent()).not.toContain('Invalid');
 expect(errors).toEqual([]);
});

test('new active run: chest pick by tap, timer resumes; escape settles safely',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,(v:any)=>{
  v.profile.run={id:'e2e-new-active',phase:'active',progress:{level:1,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{},carryCards:{}};
  v.battle={player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],drops:[],chests:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:1,offers:['damage','haste','heal'],banished:[],rerolls:2,owned:{},offerQuality:{damage:'fine'}}};
 });
 await page.screenshot({path:SHOTS+'qa-new-active-chest.png'});
 const timer0=await page.locator('.battle-timer').textContent();
 await tapVisible(page,0);
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 const v=await saved(page);
 expect(Object.values(v.battle.loot.owned).some((n:any)=>n>0)).toBe(true);
 await page.waitForTimeout(2500);
 expect(await page.locator('.battle-timer').textContent()).not.toBe(timer0);
 await page.screenshot({path:SHOTS+'qa-new-active-picked.png'});
 expect(errors).toEqual([]);
});

test('escape: settings tappable over choice panel, close-settle returns to town',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,(v:any)=>{
  v.profile.run={id:'e2e-escape',phase:'paused',progress:{level:54,xp:0},gold:40,hp:150,maxHp:150,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:53,skills:{},carryCards:{}};
  v.battle={player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],drops:[{x:410,y:360,xp:1,gold:3}],chests:[],time:28,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{offers:['damage','heal'],banished:['haste','guard','fortune']}};
 });
 await expect(page.locator('.choices-overlay')).toBeVisible();
 // 設定按鈕在選擇面板開啟時仍為最上層且真實 tap 可開選單
 const sBox=await page.locator('#battle-ui .settings').boundingBox();expect(sBox).toBeTruthy();
 const topIsSettings=await page.evaluate(()=>{const b=document.querySelector('#battle-ui .settings')!;const r=b.getBoundingClientRect();const el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el?.closest('button')===b;});
 expect(topIsSettings).toBe(true);
 await page.touchscreen.tap(sBox!.x+sBox!.width/2,sBox!.y+sBox!.height/2);
 await page.waitForTimeout(700);
 await expect(page.locator('.battle-menu')).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-escape-settings-over-choices.png'});
 const sBox2=await page.locator('#battle-ui .settings').boundingBox();expect(sBox2).toBeTruthy();
 await page.touchscreen.tap(sBox2!.x+sBox2!.width/2,sBox2!.y+sBox2!.height/2); // 再點設定關閉選單
 await page.waitForTimeout(700);
 await expect(page.locator('.battle-menu')).toBeHidden();
 await expect(page.locator('.choices-overlay')).toBeVisible();
 // 右上結算回城：確認放棄未選獎勵後進結算畫面，再回主城
 page.once('dialog',d=>{expect(d.message()).toContain('放棄');void d.accept();});
 const xBox=await page.locator('.choices-close').boundingBox();expect(xBox).toBeTruthy();
 await page.touchscreen.tap(xBox!.x+xBox!.width/2,xBox!.y+xBox!.height/2);
 await page.waitForTimeout(900);
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 await expect(page.locator('.settlement-report')).toBeVisible({timeout:10000});
 await page.screenshot({path:SHOTS+'qa-escape-settlement.png'});
 const rBox=await page.locator('.settlement-return').boundingBox();expect(rBox).toBeTruthy();
 await page.touchscreen.tap(rBox!.x+rBox!.width/2,rBox!.y+rBox!.height/2);
 await page.waitForTimeout(1500);
 await expect(page.locator('#town-banner')).toContainText('轉職倖存者');
 await page.screenshot({path:SHOTS+'qa-escape-back-town.png'});
 expect(errors).toEqual([]);
});
