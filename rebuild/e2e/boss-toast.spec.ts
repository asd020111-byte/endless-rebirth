import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/boss-toast-2026-12-12/';
async function seed(page:any,time:number,miniBosses:number){
 await page.evaluate(([time,miniBosses]:number[])=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-toast',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[],drops:[],chests:[],time,spawn:99,attack:9999,kills:42,region:0,dungeonId:'forest',difficulty:'normal',affix:null,
   miniBosses,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:1200},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 },[time,miniBosses]);
}
test('mini/big boss toast shows 5s then disappears, no persistent boss status',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByPlaceholder('冒險者').fill('提醒驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await seed(page,179.85,0);
 await page.waitForFunction(()=>document.body.dataset.bossToast?.includes('小王出現'),null,{timeout:90000});
 await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'qa-mini-toast.png'});
 const t0=Date.now();
 await page.waitForFunction(()=>!document.body.dataset.bossToast,null,{timeout:90000});
 console.log('mini toast visible ms approx',Date.now()-t0+700);
 await page.screenshot({path:SHOTS+'qa-toast-gone.png'});
 await seed(page,899.85,4);
 await page.waitForFunction(()=>document.body.dataset.bossToast?.includes('大王出現'),null,{timeout:90000});
 await page.screenshot({path:SHOTS+'qa-big-toast.png'});
 const counts=await page.locator('[data-counts]').textContent();
 console.log('counts',counts);
 expect(counts).not.toContain('已出現');
 await page.waitForFunction(()=>!document.body.dataset.bossToast,null,{timeout:90000});
 const counts2=await page.locator('[data-counts]').textContent();
 expect(counts2).not.toContain('已出現');
 expect(errors).toEqual([]);
});
test('walk sequence and attack lunge screenshots',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('抖動驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-jitter',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[{x:445,y:360,hp:9999,maxHp:9999,type:0,cd:0},{x:340,y:420,hp:9999,maxHp:9999,type:2,cd:0}],drops:[],chests:[{x:470,y:430}],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
 await page.waitForTimeout(3500);
 for(let i=0;i<4;i++){await page.screenshot({path:SHOTS+'qa-walk-attack-'+i+'.png'});await page.waitForTimeout(280);}
 const pos=await page.evaluate(()=>(window as any).__erBattlePos);
 console.log('player pos',pos);
 expect(pos).toBeTruthy();
});
