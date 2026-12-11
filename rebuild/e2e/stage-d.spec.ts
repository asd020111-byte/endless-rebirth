import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/stageD-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedProfile(page:Page,patch:Record<string,unknown>){await page.evaluate((patch)=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,...patch,lastSeen:Date.now()};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},patch);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});await expect(page.locator('#town')).toBeHidden();}
const snap=()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
const localDate=(d:Date)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>localDate(new Date());
// 預先解鎖／預先領取本局會觸發的成就與每日目標，使結算金幣增量恰好等於 balance.ts 的通關獎勵。
const quietAch=(over:Record<string,unknown>={})=>({kills:1,eliteKills:0,bossKills:0,chests:0,maxRunLevel:1,bestDps:0,bestKills:0,bestTime:0,monsterKills:{'0':1},unlocked:{'first-blood':Date.now(),'clear-1':Date.now(),'run-kills-30':Date.now(),'dps-100':Date.now(),'clear-fast':Date.now(),'set-2':Date.now(),'set-4':Date.now(),'set-full':Date.now(),'codex-3':Date.now(),'codex-7':Date.now()},titles:[],daily:{date:today(),progress:{},claimed:{clear:true,kills:true,chest:true,elite:true,boss:true,runLevel:true}},history:[],loginStreak:1,lastLoginDate:today(),...over});

test('settlement gold matches the balance table (clear +10)',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小星');
 await seedProfile(page,{gold:0,achievements:quietAch()});
 await seedRun(page,
  {id:'e2e-d-settle',phase:'active',progress:{level:1,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0},
  {region:0,difficulty:'normal',affix:null,kills:29,time:10,spawn:10,enemies:[{x:400,y:200,hp:0,maxHp:525,boss:true,bigBoss:true,phase:2,cd:0}]});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.profile.run?.phase==='finished';},{timeout:30000});
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.gold)).toBe(0);
 await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='結算');b?.click();});
 await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.gold;},{timeout:10000}).toBe(10);
 await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.run;},{timeout:10000}).toBeNull();
 await page.screenshot({path:SHOTS+'settle.png'});
 expect(errors).toEqual([]);
});

test('opening a chest costs 5 dungeon gold from the table',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{gold:0,achievements:quietAch()});
 await seedRun(page,
  {id:'e2e-d-chest',phase:'active',progress:{level:1,xp:0},gold:7,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0},
  {region:0,difficulty:'normal',affix:null,kills:6,time:10,spawn:10,chests:[{x:400,y:300}]});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.battle.loot?.opened===1;},{timeout:15000});
 const v=await page.evaluate(snap);
 expect(v.profile.run.gold).toBe(2);
 // 自動掛機可能立即代選寶箱獎勵：三選一必為「已展示 3 項」或「已代選 1 項」。
 const picked=Object.values(v.battle.loot.owned).reduce((a:number,b:unknown)=>a+(b as number),0);
 expect(v.battle.loot.offers.length===3||picked===1).toBe(true);
 await page.screenshot({path:SHOTS+'chest.png'});
 expect(errors).toEqual([]);
});

test('town shop labels read prices from the balance table',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小月');
 await seedProfile(page,{gold:100});
 await page.getByRole('button',{name:'商店',exact:true}).click();
 await expect(page.locator('#town')).toContainText('普通武器 10G');
 await page.getByRole('button',{name:'旅館／補給',exact:true}).click();
 await expect(page.locator('#town')).toContainText('生命藥水 5G');
 await expect(page.locator('#town')).toContainText('冒險餐 10G');
 await page.getByRole('button',{name:'狩獵製作',exact:true}).click();
 await expect(page.locator('#town')).toContainText('/12 +20G');
 await page.screenshot({path:SHOTS+'shop.png'});
 expect(errors).toEqual([]);
});
