import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/hair-bake-fix-2026-12-12/';
test('hair baked single sprite: town walk + battle chase sequences',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('髮型驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 // 主城往東南走連續幀（髮型應黏頭）
 await page.keyboard.down('d');await page.keyboard.down('s');
 for(let i=0;i<4;i++){await page.screenshot({path:SHOTS+'qa-town-walk-'+i+'.png'});await page.waitForTimeout(240);}
 await page.keyboard.up('d');await page.keyboard.up('s');
 const tp=await page.evaluate(()=>(window as any).__erTownPos);
 console.log('town pos',tp);expect(tp.x).toBeGreaterThan(400);
 // 副本：怪物從四周追擊連續幀 + 攻擊
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-hair',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[
   {x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0},{x:280,y:430,hp:9999,maxHp:9999,type:2,cd:0},
   {x:500,y:470,hp:9999,maxHp:9999,type:1,cd:0,elite:true},{x:300,y:270,hp:9999,maxHp:9999,type:0,cd:0}],
   drops:[],chests:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
 await page.waitForTimeout(3000);
 for(let i=0;i<5;i++){await page.screenshot({path:SHOTS+'qa-battle-'+i+'.png'});await page.waitForTimeout(300);}
 expect(errors).toEqual([]);
});
