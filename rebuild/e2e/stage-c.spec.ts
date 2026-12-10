import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/stageC-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedProfile(page:Page,patch:Record<string,unknown>){await page.evaluate((patch)=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,...patch,lastSeen:Date.now()};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},patch);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});await expect(page.locator('#town')).toBeHidden();}
const snap=()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
const localDate=(d:Date)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>localDate(new Date());
const yesterday=()=>localDate(new Date(Date.now()-86400000));
const freshAch=(over:Record<string,unknown>={})=>({kills:0,eliteKills:0,bossKills:0,chests:0,maxRunLevel:0,bestDps:0,bestKills:0,bestTime:0,monsterKills:{},unlocked:{},titles:[],daily:{date:today(),progress:{},claimed:{}},history:[],loginStreak:1,lastLoginDate:today(),...over});

test('first kill unlocks achievement and shows the toast',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小星');
 await seedRun(page,
  {id:'e2e-c-toast',phase:'active',progress:{level:1,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0},
  {goal:30,region:0,difficulty:'normal',affix:null,kills:0,time:0,spawn:10,enemies:[{x:500,y:300,hp:0,type:0,cd:0}]});
 // 提示只顯示 2.5 秒：先截圖（擊殺發生在載入後第一幀），再等自動存檔寫入 localStorage 驗證。
 await page.screenshot({path:SHOTS+'toast-first-blood.png'});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.profile.achievements?.unlocked?.['first-blood']!==undefined;},undefined,{timeout:15000});
 const v=await page.evaluate(snap);
 expect(v.profile.achievements.kills).toBe(1);
 expect(v.profile.achievements.monsterKills['0']).toBe(1);
 expect(v.profile.gold).toBeGreaterThanOrEqual(5);
 expect(errors).toEqual([]);
});

test('title switch in the achievements panel',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await seedProfile(page,{achievements:freshAch({kills:10,eliteKills:10,monsterKills:{'3':10},unlocked:{'first-blood':Date.now(),'elite-10':Date.now()},titles:['精英獵手']})});
 await page.getByRole('button',{name:'成就',exact:true}).click();
 await expect(page.locator('#town')).toContainText('成就 2/32');
 await page.getByRole('button',{name:'精英獵手',exact:true}).click();
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.profile.achievements?.activeTitle==='精英獵手';},undefined,{timeout:10000});
 await expect(page.locator('#town p').first()).toContainText('稱號「精英獵手」');
 await page.screenshot({path:SHOTS+'title-switch.png'});
 expect(errors).toEqual([]);
});

test('codex progress and battle history in the achievements panel',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小月');
 await seedProfile(page,{achievements:freshAch({kills:18,eliteKills:10,monsterKills:{'0':5,'1':3,'3':10},bestDps:120,bestKills:42,bestTime:150,unlocked:{'first-blood':Date.now(),'elite-10':Date.now(),'codex-3':Date.now()},titles:['精英獵手'],history:[{dungeon:'forest',difficulty:'normal',dps:120,kills:42,time:150,outcome:'clear',date:today()},{dungeon:'marsh',difficulty:'hard',dps:80,kills:20,time:200,outcome:'exit',date:today()}]})});
 await page.getByRole('button',{name:'成就',exact:true}).click();
 await expect(page.locator('#town')).toContainText('怪物圖鑑 3/7');
 await expect(page.locator('#town')).toContainText('最佳 DPS 120');
 await expect(page.locator('#town')).toContainText('翠語森林 normal');
 await expect(page.locator('#town')).toContainText('150 秒');
 await expect(page.locator('#town')).toContainText('寵物圖鑑 1/8');
 await page.screenshot({path:SHOTS+'codex-history.png'});
 expect(errors).toEqual([]);
});

test('daily goals reset the next day',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿哲');
 await seedProfile(page,{achievements:freshAch({daily:{date:yesterday(),progress:{kills:40},claimed:{}}})});
 await page.getByRole('button',{name:'公會委託',exact:true}).click();
 await expect(page.locator('#town')).toContainText('每日目標（'+today()+'，');
 await expect(page.locator('#town').getByText('40/50')).toHaveCount(0);
 await page.screenshot({path:SHOTS+'daily-reset.png'});
 expect(errors).toEqual([]);
});

test('old save backfills achievements from existing records',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'老玩家');
 await seedProfile(page,{gold:0,records:{clears:{'forest:normal':3,'marsh:hard':1},eliteKills:12,bossKills:6},achievements:undefined});
 await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.profile.gold===130;},undefined,{timeout:15000});
 const v=await page.evaluate(snap);
 expect(Object.keys(v.profile.achievements.unlocked).sort()).toEqual(['boss-5','clear-1','clear-hard','elite-10']);
 expect(v.profile.achievements.eliteKills).toBe(12);
 expect(v.profile.achievements.bossKills).toBe(6);
 await page.getByRole('button',{name:'成就',exact:true}).click();
 await expect(page.locator('#town')).toContainText('成就 4/32');
 await page.screenshot({path:SHOTS+'backfill.png'});
 expect(errors).toEqual([]);
});
