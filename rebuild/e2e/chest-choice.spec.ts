import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/chest-choice-2026-12-13/';
async function seed(page:any,offers:string[],level=1,chosen=0){
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForTimeout(3000);
 const acct='chest'+Date.now();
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
 await page.evaluate(({offers,level,chosen}:any)=>{
  const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k)!);return v?.schema===1&&v?.profile&&v?.battle;}catch{return false;}})??'endless-rebirth-v1';
  const v=JSON.parse(localStorage.getItem(key)!);
  v.profile={...v.profile,lastSeen:Date.now(),assist:{autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0},...(v.profile.assist??{}),autoPick:false,autoSkill:false,autoChest:false,autoIdle:false},run:{id:'e2e-chest',phase:'active',progress:{level,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen,skills:{},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],drops:[],chests:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:1,offers,banished:[],rerolls:2,owned:{},offerQuality:{damage:'fine'}}};
  localStorage.setItem(key,JSON.stringify(v));location.reload();
 },{offers,level,chosen});
 await page.waitForTimeout(4000);
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill(acct);
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByRole('button',{name:/登入/}).last().click();
  await page.waitForTimeout(4000);
 }
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:30000});
 await page.waitForTimeout(1000);
}
async function tapCard(page:any,i:number){
 const box=await page.locator('.choices button.choice-card:visible').nth(i).boundingBox();
 expect(box).toBeTruthy();
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await page.waitForTimeout(900);
}
test('chest choice reroll banish pick by real tap, reward credited, battle resumes',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,['damage','haste','heal']);
 await expect(page.locator('.choices-title')).toContainText('開寶箱');
 await page.screenshot({path:SHOTS+'qa-chest-open.png'});
 // 卡片中心最上層必須是選擇鈕本身（引導/其他覆蓋層不得遮擋點擊）
 const topTag=await page.evaluate(()=>{const b=document.querySelector('.choices button.choice-card')!;const r=b.getBoundingClientRect();const el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el?.closest('button')===b;});
 expect(topTag).toBe(true);
 const before=await page.locator('.choices').textContent();
 await tapCard(page,3); // 重抽
 const afterReroll=await page.locator('.choices').textContent();
 expect(afterReroll).not.toBe(before); // 重抽實際生效
 await page.screenshot({path:SHOTS+'qa-chest-reroll.png'});
 await tapCard(page,4); // 放逐第一項
 expect(await page.locator('.choices').textContent()).not.toBe(afterReroll); // 放逐實際生效
 await page.screenshot({path:SHOTS+'qa-chest-banish.png'});
 const timer0=await page.locator('.battle-timer').textContent();
 await tapCard(page,0); // 選獎勵
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 await page.screenshot({path:SHOTS+'qa-chest-picked.png'});
 const owned=await page.evaluate(()=>{const key=Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k)!);return v?.schema===1&&v?.battle?.loot;}catch{return false;}})!;const v=JSON.parse(localStorage.getItem(key)!);return v.battle?.loot;});
 
 expect(owned.offers).toEqual([]);
 expect(Object.values(owned.owned).some((n:any)=>n>0)).toBe(true);
 await page.waitForTimeout(2500);
 expect(await page.locator('.battle-timer').textContent()).not.toBe(timer0);
 expect(errors).toEqual([]);
});
test('skill choice by real tap closes and resumes',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await seed(page,[],2,0);
 await expect(page.locator('.choices-title')).toContainText('升級');
 await page.screenshot({path:SHOTS+'qa-skill-open.png'});
 await tapCard(page,1);
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 await page.screenshot({path:SHOTS+'qa-skill-picked.png'});
 expect(errors).toEqual([]);
});
