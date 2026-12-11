import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/stageB-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedProfile(page:Page,patch:Record<string,unknown>){await page.evaluate((patch)=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,...patch,lastSeen:Date.now()};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},patch);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});await expect(page.locator('#town')).toBeHidden();}
const snap=()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
test('difficulty buttons, locks and affix display',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小星');
 await seedProfile(page,{character:{level:20,xp:0},records:{clears:{'forest:normal':1}}});
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await expect(page.getByRole('button',{name:'翠語森林 困難 Lv.1'})).toBeVisible();
 await expect(page.getByRole('button',{name:/星界深淵 深淵/})).toContainText('需通關前一階');
 await page.getByRole('button',{name:/星界深淵 深淵/}).click();
 await expect(page.locator('#town p').first()).toContainText('難度未開放');
 await page.getByRole('button',{name:'翠語森林 困難 Lv.1'}).click();
 await expect(page.locator('#town')).toBeHidden();
 await expect(page.locator('#battle-ui [data-counts]')).toContainText('困難');
 await expect(page.locator('#battle-ui [data-counts]')).toContainText(/怪物加速|掉落加倍|限時挑戰/);
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'difficulty.png'});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.battle.enemies.some((e:{type?:number})=> (e.type??0)>=3);},{timeout:30000});
 await page.waitForTimeout(2000);
 await page.screenshot({path:SHOTS+'monsters.png'});
 expect(errors).toEqual([]);
});
test('hard clear records the clear and scales the reward',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{character:{level:20,xp:0},gold:0,records:{clears:{'forest:normal':1}},achievements:{kills:1,eliteKills:0,bossKills:0,chests:0,maxRunLevel:1,bestDps:0,bestKills:0,bestTime:0,monsterKills:{'0':1},unlocked:{'first-blood':Date.now(),'clear-1':Date.now(),'run-kills-30':Date.now(),'dps-100':Date.now(),'clear-fast':Date.now(),'level-20':Date.now(),'clear-hard':Date.now(),'set-2':Date.now(),'set-4':Date.now(),'set-full':Date.now(),'codex-3':Date.now(),'codex-7':Date.now()},titles:[],daily:{date:new Date().toISOString().slice(0,10),progress:{},claimed:{clear:true,kills:true,chest:true,elite:true,boss:true,runLevel:true}},history:[],loginStreak:1,lastLoginDate:new Date().toISOString().slice(0,10)}});
 await seedRun(page,
  {id:'e2e-hard-1',phase:'active',progress:{level:3,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'hard',affix:null,chosen:2},
  {region:0,difficulty:'hard',affix:null,kills:44,time:10,spawn:10,enemies:[{x:400,y:200,hp:0,maxHp:840,boss:true,bigBoss:true,phase:2,cd:0}]});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.profile.run?.phase==='finished';},{timeout:60000});
 await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='結算');b?.click();});
 await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.records?.clears?.['forest:hard'];},{timeout:10000}).toBe(1);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.gold)).toBe(15);
 expect(errors).toEqual([]);
});
test('boss phases and drop showcase',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小月');
 await seedProfile(page,{character:{level:20,xp:0}});
 await seedRun(page,
  {id:'e2e-boss-1',phase:'active',progress:{level:5,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:4},
  {goal:30,region:0,difficulty:'normal',affix:null,kills:10,time:95,bossWave:1,spawn:10,player:{x:400,y:250},enemies:[{x:400,y:200,hp:200,maxHp:530,boss:true,phase:0,cd:0}]});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.battle.enemies.some((e:{boss?:boolean;phase?:number})=>e.boss&&e.phase===2);},{timeout:30000});
 await page.screenshot({path:SHOTS+'boss-phase.png'});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return (v.battle.bossDrops??[]).length>=1;},{timeout:30000});
 const drops=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.bossDrops);
 expect(drops[0].name).toBe('森王之心');
 expect(drops[0].quality).toBe('legendary');
 await page.waitForTimeout(500);
 await page.screenshot({path:SHOTS+'boss-drop.png'});
 expect(errors).toEqual([]);
});
