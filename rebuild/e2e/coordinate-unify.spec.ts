import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/coordinate-unify-2026-12-12/';
test('coordinate unify: prop four sides, chest grounded, attack directions',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('座標驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-town.png'});
 // 副本：石柱(168,300)北側、寶箱在旁、敵人在東（攻擊朝東）
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-coord',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2},carryCards:{}}};
  v.battle={player:{x:168,y:238},enemies:[{x:230,y:238,hp:999999,maxHp:999999,type:0,cd:0},{x:120,y:360,hp:999999,maxHp:999999,type:2,elite:true,cd:0}],
   drops:[{x:200,y:280,xp:1,gold:5}],chests:[{x:215,y:330}],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'qa-pillar-north-chest.png'});
 // 往南走撞石柱：應擋在柱北外，不站上石柱
 await page.keyboard.down('s');await page.waitForTimeout(2200);await page.keyboard.up('s');
 await page.screenshot({path:SHOTS+'qa-pillar-blocked.png'});
 const pos=await page.evaluate(()=>(window as any).__erBattlePos);
 console.log('player after walking south into pillar',pos);
 expect(Math.hypot(pos.x-168,pos.y-300)).toBeGreaterThanOrEqual(17);
 // 繞到石柱南側往北走
 await page.keyboard.down('a');await page.waitForTimeout(900);await page.keyboard.up('a');
 await page.keyboard.down('s');await page.waitForTimeout(1600);await page.keyboard.up('s');
 await page.keyboard.down('d');await page.waitForTimeout(900);await page.keyboard.up('d');
 await page.screenshot({path:SHOTS+'qa-pillar-south.png'});
 await page.keyboard.down('w');await page.waitForTimeout(1800);await page.keyboard.up('w');
 await page.screenshot({path:SHOTS+'qa-pillar-south-blocked.png'});
 const pos2=await page.evaluate(()=>(window as any).__erBattlePos);
 console.log('player after walking north into pillar',pos2);
 expect(Math.hypot(pos2.x-168,pos2.y-300)).toBeGreaterThanOrEqual(17);
 // 攻擊連續幀（敵人靠近自動攻擊）
 for(let i=0;i<4;i++){await page.screenshot({path:SHOTS+'qa-attack-'+i+'.png'});await page.waitForTimeout(220);}
 expect(errors).toEqual([]);
});
