import {test, expect, type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/drop-xy-pin-2026-12-12/';
test('drops pinned to world XY, grounded, no drift',async({page}:{page:Page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('定住驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#creation')).toHaveCount(0);
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,character:{level:20,xp:0},lastSeen:Date.now(),
   run:{id:'e2e-drop-pin',phase:'paused',progress:{level:1,xp:0},gold:0,hp:500,maxHp:500,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0}};
  v.battle={player:{x:400,y:360},enemies:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:true,
   elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},
   loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},
   drops:[{x:485,y:290,xp:5,gold:2},{x:320,y:440,xp:5,gold:2}],
   chests:[{x:490,y:440}],
   bossDrops:[{name:'翠木長劍',quality:'rare',x:330,y:265,slot:'weapon'}],
   cardDrops:[{id:'slime',x:495,y:365}]};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('#town')).toBeHidden({timeout:30000});
 await expect(page.locator('#asset-loading')).toHaveAttribute('data-ready','true',{timeout:90000});
 await page.getByText('繼續遊戲').click();await page.waitForTimeout(250);
 await page.screenshot({path:SHOTS+'qa-drops-pinned.png'});
 // 相機移動：按住右移一段時間，掉落世界座標仍不變（磁吸外）
 await page.keyboard.down('ArrowRight');await page.getByText('繼續遊戲').click();await page.waitForTimeout(250);await page.keyboard.up('ArrowRight');
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'qa-drops-after-camera-move.png'});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle);
 expect(saved.chests).toEqual([{x:490,y:440}]);
 expect(saved.bossDrops[0]).toMatchObject({x:330,y:265});
 expect(errors).toEqual([]);
});
