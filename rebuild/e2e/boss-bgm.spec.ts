import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/boss-bgm-2026-12-12/';
test('forest king walk frames and settlement auto-collect row',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(16000);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('王戰驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(1500);
 // 森王走路幀：大王朝玩家移動，地上散落未撿掉落
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),
   assist:{...(v.profile.assist??{}),autoSkill:false,autoChest:false,autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},
   run:{id:'e2e-boss',phase:'active',progress:{level:5,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:4,skills:{},carryCards:{},carryMaterials:{}}};
  v.battle={player:{x:400,y:460},enemies:[{x:400,y:330,hp:99999,maxHp:99999,type:0,boss:true,bigBoss:true,phase:0,cd:9}],
   drops:[{x:300,y:500,xp:5,gold:2},{x:520,y:520,xp:5,gold:2}],cardDrops:[{id:'slime-normal',x:350,y:540}],
   chests:[],time:895,spawn:99,attack:0,kills:50,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:4,bigBossSpawned:true,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(12000);
 await page.screenshot({path:SHOTS+'qa-king-walk.png'});
 // 結算自動回收列：finished + autoCollected
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile.run={...v.profile.run,phase:'finished',outcome:'dead',characterXp:120,skillXp:30,autoCollected:{xp:35,gold:14,cards:2,equipment:1},carryCards:{'slime-normal':2}};
  v.battle.drops=[];v.battle.cardDrops=[];v.battle.enemies=[];
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(12000);
 await page.screenshot({path:SHOTS+'qa-settlement-auto-collect.png'});
 const body=await page.evaluate(()=>document.body.innerText);
 console.log('hasAutoCollect',body.includes('自動回收'),'toggles',body.includes('自動掛機'),body.includes('自動選'));
 expect(body).toContain('自動回收');
 expect(errors).toEqual([]);
});
