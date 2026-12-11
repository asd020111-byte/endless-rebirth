import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/stageE-acceptance-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
const snap=()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
const localDate=(d:Date)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>localDate(new Date());
const quietAch=(over:Record<string,unknown>={})=>({kills:1,eliteKills:0,bossKills:0,chests:0,maxRunLevel:1,bestDps:0,bestKills:0,bestTime:0,monsterKills:{'0':1},unlocked:{'first-blood':Date.now(),'clear-1':Date.now(),'run-kills-30':Date.now(),'dps-100':Date.now(),'clear-fast':Date.now(),'set-2':Date.now(),'set-4':Date.now(),'set-full':Date.now(),'codex-3':Date.now(),'codex-7':Date.now()},titles:[],daily:{date:today(),progress:{},claimed:{clear:true,kills:true,chest:true,elite:true,boss:true,runLevel:true}},history:[],loginStreak:1,lastLoginDate:today(),...over});

async function createCharacter(page:Page,name:string,body:'男性'|'女性'='男性'){
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  await page.getByRole('button',{name:body,exact:true}).click();
  await page.getByPlaceholder('冒險者').fill(name);
  await page.getByRole('button',{name:'建立角色'}).click();
  await expect(page.locator('#creation')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
}
async function seedProfile(page:Page,patch:Record<string,unknown>){
  await page.evaluate((patch)=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,...patch,lastSeen:Date.now()};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},patch);
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){
  await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});
  await expect(page.locator('#town')).toBeHidden();
}
// 水平溢出量測：回報 scrollWidth 與超出視窗的元素（前 5 個）。
async function overflow(page:Page){
  return page.evaluate(()=>{
    const bad:[string,string][]=[];
    for(const el of document.querySelectorAll('body *')){
      const r=el.getBoundingClientRect();
      if(r.width>0&&(r.right>window.innerWidth+1||r.left<-1)){
        const e=el as HTMLElement;
        bad.push([e.tagName+(e.id?'#'+e.id:'')+'.'+String(e.className).split(' ')[0],Math.round(r.left)+','+Math.round(r.right)]);
        if(bad.length>=5)break;
      }
    }
    return {innerW:window.innerWidth,scrollW:document.documentElement.scrollWidth,offenders:bad};
  });
}
async function checkTownPanels(page:Page,tag:string){
  await page.getByRole('button',{name:'背包',exact:true}).click();
  await expect(page.locator('#town')).toContainText('背包');
  await page.screenshot({path:SHOTS+tag+'-backpack.png'});
  await page.getByRole('button',{name:'成就',exact:true}).click();
  await expect(page.locator('#town')).toContainText('成就');
  await page.screenshot({path:SHOTS+tag+'-achievements.png'});
  await page.getByRole('button',{name:'公會委託',exact:true}).click();
  await expect(page.locator('#town')).toContainText('每日目標');
}
async function addSecondCharacter(page:Page,name:string,body:'男性'|'女性'){
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await expect(page.locator('#town')).toContainText('1/3');
  await page.getByRole('button',{name:'新增角色'}).click();
  await page.getByRole('button',{name:body,exact:true}).click();
  await page.getByPlaceholder('冒險者').fill(name);
  await page.getByRole('button',{name:'建立角色'}).click();
  // townUI 重繪後回到上次開啟的功能鍵（R1 面板狀態記憶），角色面板仍在
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await expect(page.locator('#town')).toContainText('2/3');
}
async function settleNearClear(page:Page,tag:string){
  await seedProfile(page,{gold:0,achievements:quietAch()});
  await seedRun(page,
    {id:'e2e-stageE-'+tag,phase:'active',progress:{level:1,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0},
    {region:0,difficulty:'normal',affix:null,kills:29,time:10,spawn:10,enemies:[{x:400,y:200,hp:0,maxHp:525,boss:true,bigBoss:true,phase:2,cd:0}]});
  await page.waitForFunction(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.profile.run?.phase==='finished';},{timeout:30000});
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='結算');b?.click();});
  await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.gold;},{timeout:10000}).toBe(10);
  await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.run;},{timeout:10000}).toBeNull();
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
  await page.screenshot({path:SHOTS+tag+'-settle.png'});
}

test('desktop 1280x800: male create, town panels, battle, settle',async({page})=>{
  const errors=errorsOf(page);
  await page.setViewportSize({width:1280,height:800});
  await createCharacter(page,'小星','男性');
  const clips=await page.evaluate(async()=>{const m=await (await fetch('/assets/manifest.json')).json();return m.clips.length;});
  expect(clips).toBe(35);
  // R1：角色預覽只在角色／衣櫃面板內，不再常駐主城；先開角色面板再看預覽。
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await expect(page.locator('.town-preview small')).toHaveText('s',{timeout:10000});
  await page.screenshot({path:SHOTS+'desktop-town.png'});
  console.log('desktop town overflow:',JSON.stringify(await overflow(page)));
  await checkTownPanels(page,'desktop');
  await addSecondCharacter(page,'小月','女性');
  await page.screenshot({path:SHOTS+'desktop-roster.png'});
  // 收合／重開主城
  await page.getByRole('button',{name:'收起'}).click();
  await expect(page.locator('#town')).toBeHidden();
  await page.locator('#town-toggle').click();
  await expect(page.locator('#town')).toBeVisible();
  // 進副本實戰：自動模式走路，正式美術應顯示
  await page.getByRole('button',{name:'副本',exact:true}).click();
  await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
  await expect(page.locator('#battle-ui')).toBeVisible();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.kills>=3,{timeout:30000});
  await page.waitForTimeout(1500);
  await page.screenshot({path:SHOTS+'desktop-battle.png'});
  console.log('desktop battle overflow:',JSON.stringify(await overflow(page)));
  // 退出回主城再種入近通關結算
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await page.getByRole('button',{name:'暫停/續玩'}).click();
  await expect(page.locator('.battle-status')).toHaveText('暫停');
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='退出');b?.click();});
  // 退出只把 run 標為 finished，須再按結算才回主城
  await expect(page.locator('.battle-status')).toContainText('副本結束',{timeout:10000});
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='結算');b?.click();});
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:10000});
  await settleNearClear(page,'desktop');
  expect(errors).toEqual([]);
});

test('mobile portrait 390x844: female create, town sheet, battle, settle',async({page})=>{
  const errors=errorsOf(page);
  await page.setViewportSize({width:390,height:844});
  await createCharacter(page,'小月','女性');
  // R1：角色預覽只在角色／衣櫃面板內，不再常駐主城；先開角色面板再看預覽。
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await expect(page.locator('.town-preview small')).toHaveText('s',{timeout:10000});
  await page.screenshot({path:SHOTS+'portrait-town.png'});
  console.log('portrait town overflow:',JSON.stringify(await overflow(page)));
  // R1：面板是左鍵旁的彈出卡片（寬 ≤390、高 ≤736），不再是底部 62dvh 面板。
  const box=await page.locator('#town .town-panel').boundingBox();
  expect(box).not.toBeNull();expect(box!.width).toBeLessThanOrEqual(390);expect(box!.height).toBeLessThan(750);
  await checkTownPanels(page,'portrait');
  await addSecondCharacter(page,'小星','男性');
  await page.getByRole('button',{name:'收起'}).click();
  await expect(page.locator('#town')).toBeHidden();
  await expect(page.locator('#save-controls')).toBeVisible();
  await page.locator('#town-toggle').click();
  await expect(page.locator('#town')).toBeVisible();
  await page.getByRole('button',{name:'副本',exact:true}).click();
  await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
  await expect(page.locator('#battle-ui')).toBeVisible();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.kills>=3,{timeout:30000});
  await page.waitForTimeout(1500);
  await page.screenshot({path:SHOTS+'portrait-battle.png'});
  console.log('portrait battle overflow:',JSON.stringify(await overflow(page)));
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await page.getByRole('button',{name:'暫停/續玩'}).click();
  await expect(page.locator('.battle-status')).toHaveText('暫停');
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='退出');b?.click();});
  // 退出只把 run 標為 finished，須再按結算才回主城
  await expect(page.locator('.battle-status')).toContainText('副本結束',{timeout:10000});
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='結算');b?.click();});
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:10000});
  await settleNearClear(page,'portrait');
  expect(errors).toEqual([]);
});

test('mobile landscape 844x390: male create, town, battle, settle',async({page})=>{
  const errors=errorsOf(page);
  await page.setViewportSize({width:844,height:390});
  await createCharacter(page,'阿光','男性');
  await page.screenshot({path:SHOTS+'landscape-town.png'});
  console.log('landscape town overflow:',JSON.stringify(await overflow(page)));
  await checkTownPanels(page,'landscape');
  await page.getByRole('button',{name:'收起'}).click();
  await expect(page.locator('#town')).toBeHidden();
  await page.locator('#town-toggle').click();
  await expect(page.locator('#town')).toBeVisible();
  await page.getByRole('button',{name:'副本',exact:true}).click();
  await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
  await expect(page.locator('#battle-ui')).toBeVisible();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.kills>=3,{timeout:30000});
  await page.waitForTimeout(1500);
  await page.screenshot({path:SHOTS+'landscape-battle.png'});
  console.log('landscape battle overflow:',JSON.stringify(await overflow(page)));
  // 橫向 HUD 關鍵按鈕須在視窗內且可點
  const settingsBox=await page.getByRole('button',{name:'設定',exact:true}).boundingBox();
  expect(settingsBox).not.toBeNull();expect(settingsBox!.x+settingsBox!.width).toBeLessThanOrEqual(844);
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await page.getByRole('button',{name:'暫停/續玩'}).click();
  await expect(page.locator('.battle-status')).toHaveText('暫停');
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='退出');b?.click();});
  // 退出只把 run 標為 finished，須再按結算才回主城
  await expect(page.locator('.battle-status')).toContainText('副本結束',{timeout:10000});
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#battle-ui .battle-menu button')].find(x=>x.textContent==='結算');b?.click();});
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:10000});
  await settleNearClear(page,'landscape');
  expect(errors).toEqual([]);
});
