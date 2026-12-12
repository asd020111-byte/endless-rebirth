import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/continue-overnight-2026-12-13/';
// 四關大王專屬美術（2026-12-13）：霧沼女王/遺跡守衛/餘燼魔像/星界守衛各關大王戰截圖。
test('per-dungeon big boss art in battle',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:1280,height:800});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 const name=page.getByLabel('角色名字');
 if(await name.isVisible().catch(()=>false)){await name.fill('大王驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:30000});
 for(const dungeon of ['mist','ruins','ember','abyss']){
  await page.evaluate((dungeon)=>{
   const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
   localStorage.setItem('er-display',JSON.stringify({fontSize:'s'}));
   v.profile={...v.profile,lastSeen:Date.now(),body:'female',job:'novice',tutorial:{step:7,done:true},skillLoadout:[],itemLoadout:[],assist:{autoIdle:false,autoPick:false,autoSkill:false,autoChest:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,sellMaxQuality:0,keepQuality:3,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},run:{id:'e2e-boss-'+dungeon,phase:'active',progress:{level:20,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon,difficulty:'normal',affix:null,chosen:19,skills:{},carryCards:{}}};
   v.battle={player:{x:400,y:360},enemies:[{x:400,y:560,hp:99999,maxHp:99999,boss:true,bigBoss:true,level:30,phase:0,cd:9}],drops:[],chests:[],time:900,spawn:99,attack:9999,kills:10,region:0,dungeonId:dungeon,difficulty:'normal',affix:null,miniBosses:4,bigBossSpawned:true,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:1200},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
   localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
  },dungeon);
  await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
  await page.waitForFunction(()=>document.querySelector('#asset-loading')?.getAttribute('data-ready')==='true',null,{timeout:60000}).catch(()=>{});
  await page.waitForTimeout(900);
  await page.screenshot({path:SHOTS+'qa-boss-'+dungeon+'.png'});
 }
 expect(errors).toEqual([]);
});
