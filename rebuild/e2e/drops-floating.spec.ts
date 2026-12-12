import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/drops-floating-fix-2026-12-12/';
async function seed(page:any,px:number,py:number){
 await page.evaluate(([px,py]:number[])=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),party:{on:false,tactic:0,slots:[{job:3,pet:2},{job:1,pet:1}]},run:{id:'e2e-drops',phase:'paused',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2,haste:1,vitality:1},carryCards:{}}};
  v.battle={player:{x:px,y:py},enemies:[
   {x:px-90,y:py+10,hp:9999,maxHp:9999,type:2,cd:0},
   {x:px+95,y:py+10,hp:9999,maxHp:9999,type:0,elite:true,cd:0},
   {x:px-110,y:py-95,hp:9999,maxHp:9999,type:2,boss:true,phase:0,cd:0},
   {x:px+120,y:py-105,hp:9999,maxHp:9999,type:2,boss:true,bigBoss:true,phase:0,cd:0},
   {x:px-20,y:py-85,hp:9999,maxHp:9999,type:0,cd:0}],
   drops:[{x:px-45,y:py+55,xp:5,gold:3},{x:px+40,y:py+60,xp:5,gold:2}],
   chests:[{x:px+85,y:py+58}],time:65,spawn:99,attack:9999,kills:42,region:0,dungeonId:'forest',difficulty:'normal',affix:null,
   miniBosses:0,bigBossSpawned:true,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},
   bossDrops:[{name:'翠木長劍',quality:'legendary',slot:'weapon',x:px-85,y:py+58}],
   cardDrops:[{id:'slime',x:px,y:py+78}],
   report:{player:1200},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{damage:1,haste:1}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 },[px,py]);
 await expect(page.locator('.battle-timer')).toBeVisible();
}
test('drops grounded, monster tiers, HUD size, no fixed joystick, big arena',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByPlaceholder('冒險者').fill('掉落驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 await expect(page.locator('#virtual-joystick')).toHaveCount(0);
 await page.screenshot({path:SHOTS+'qa-town-no-joystick.png'});
 await seed(page,400,360);
 await page.waitForTimeout(3200);await page.evaluate(()=>{const o=document.querySelector('.pause-overlay') as HTMLElement;if(o)o.style.display='none';});await page.waitForTimeout(400);
 await page.screenshot({path:SHOTS+'qa-battle-tiers-drops.png'});
 const radar=await page.locator('.radar canvas').boundingBox();
 const skill=await page.locator('.skill-chip').first().boundingBox();
 const loot=await page.locator('.loot-chip').first().boundingBox();
 console.log('HUD radar',radar,'skill',skill,'loot',loot);
 expect(radar!.width).toBeGreaterThanOrEqual(140);
 expect(skill!.width).toBeGreaterThanOrEqual(64);expect(skill!.height).toBeGreaterThanOrEqual(70);
 expect(loot!.width).toBeGreaterThanOrEqual(60);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 expect(overflow).toBeLessThanOrEqual(1);
 await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile.run.phase='active';localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();});await expect(page.locator('.battle-timer')).toBeVisible();await page.waitForTimeout(2500);
 // 浮動搖桿任意處拖曳移動（左下角亦可）
 const before=await page.evaluate(()=>(window as any).__erBattlePos.x);
 await page.mouse.move(90,700);await page.mouse.down();
 await page.mouse.move(160,700,{steps:6});await page.waitForTimeout(1600);
 const after=await page.evaluate(()=>(window as any).__erBattlePos.x);
 await page.mouse.up();
 console.log('floating joystick x',before,'->',after);
 expect(after).toBeGreaterThan(before+10);
 // 地圖四角（西北/東南）+ 小地圖範圍
 await seed(page,-2150,-1580);await page.waitForTimeout(5000);
 await page.screenshot({path:SHOTS+'qa-arena-nw.png'});
 await seed(page,2950,2180);await page.waitForTimeout(5000);
 await page.screenshot({path:SHOTS+'qa-arena-se.png'});
 expect(errors).toEqual([]);
});
