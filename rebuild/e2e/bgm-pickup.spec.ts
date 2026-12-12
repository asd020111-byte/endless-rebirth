import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/bgm-pickup-2026-12-12/';
test('monster attacks telegraphs projectiles combo and job gate',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('PAGE',m.type(),m.text());});page.on('requestfailed',r=>console.log('REQFAIL',r.url()));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(16000);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('攻擊驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(1500);
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),
   assist:{...(v.profile.assist??{}),autoSkill:false,autoChest:false,autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},
   skillLoadout:['burst','power','haste','crit'],itemLoadout:['damage','haste','heal','guard','vitality'],
   run:{id:'e2e-atk',phase:'active',progress:{level:5,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:4,skills:{burst:3,power:3,haste:3,crit:3},carryCards:{}}};
  const foe=(x:number,y:number,type:number,extra={})=>({x,y,hp:9999,maxHp:9999,type,cd:0.01,...extra});
  v.battle={player:{x:400,y:360},enemies:[
   foe(400,250,0),foe(300,270,1),foe(455,360,2),foe(540,300,3),foe(250,430,4),foe(560,440,5),foe(345,360,6),
   foe(400,180,2,{elite:true}),foe(400,520,0,{boss:true,phase:1})],
   arrows:[{x:480,y:330,vx:-200,vy:10,dmg:1,kind:'arrow',ttl:2},{x:320,y:320,vx:120,vy:20,dmg:1,kind:'magic',ttl:2,homing:1.6},{x:460,y:420,vx:-90,vy:-40,dmg:1,kind:'aoe',ttl:2}],
   combo:87,comboT:3,bestCombo:87,
   drops:[{x:420,y:390,xp:5,gold:2},{x:380,y:400,xp:5,gold:2}],chests:[{x:430,y:330}],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(14000);
 await page.screenshot({path:SHOTS+'qa-monster-attacks.png'});
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-monster-attacks-2.png'});
 console.log('diag',await page.evaluate(()=>JSON.stringify({pos:(window as any).__erBattlePos,save:JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle?.player})));console.log('errors',JSON.stringify(errors));
 expect(errors).toEqual([]);
});
