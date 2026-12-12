import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/minimap-hud-fix-2026-12-12/';
async function seed(page:any,px:number,py:number){
 await page.evaluate(([px,py]:number[])=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),party:{on:false,tactic:0,slots:[{job:3,pet:2},{job:1,pet:1}]},run:{id:'e2e-minimap',phase:'paused',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2,haste:1,vitality:1},carryCards:{}}};
  v.battle={player:{x:px,y:py},enemies:[
   {x:px-55,y:py,hp:9999,maxHp:9999,type:0,cd:0},
   {x:px+55,y:py,hp:9999,maxHp:9999,type:0,elite:true,cd:0},
   {x:px-50,y:py+98,hp:9999,maxHp:9999,type:2,boss:true,phase:0,cd:0},
   {x:px+52,y:py+102,hp:9999,maxHp:9999,type:2,boss:true,bigBoss:true,phase:0,cd:0}],
   drops:[{x:px-40,y:py+55,xp:5,gold:3}],
   chests:[{x:px+85,y:py+58}],time:65,spawn:99,attack:9999,kills:42,region:0,dungeonId:'forest',difficulty:'normal',affix:null,
   miniBosses:0,bigBossSpawned:true,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},
   bossDrops:[{name:'翠木長劍',quality:'legendary',slot:'weapon',x:px-85,y:py+58}],
   cardDrops:[{id:'slime',x:px,y:py+62}],
   report:{player:1200},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{damage:1,haste:1}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 },[px,py]);
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
}
test('minimap terrain, monster tiers same frame, card art, HUD no overlap',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByPlaceholder('冒險者').fill('地圖驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'qa-town-minimap.png'});
 await seed(page,400,360);
 await page.waitForTimeout(4500);
 await page.evaluate(()=>{const o=document.querySelector('.pause-overlay') as HTMLElement;if(o)o.style.display='none';});
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'qa-battle-tiers.png'});
 // 小地圖地形：取樣像素應多為綠/土色地形，非黑底
 const terrain=await page.evaluate(()=>{
  const cv=document.querySelector('.radar canvas') as HTMLCanvasElement;
  const c=cv.getContext('2d')!;const d=c.getImageData(0,0,cv.width,cv.height).data;
  let dark=0,greenish=0,total=0;
  for(let i=0;i<d.length;i+=16){total++;const r=d[i],g=d[i+1],b=d[i+2];
   if(r<35&&g<50&&b<40)dark++; if(g>r&&g>60)greenish++;}
  return {darkFrac:dark/total,greenFrac:greenish/total};});
 console.log('terrain',terrain);
 expect(terrain.darkFrac).toBeLessThan(0.25);
 expect(terrain.greenFrac).toBeGreaterThan(0.15); // 森林地面含土路，綠色地形佔比>15%且黑底<25%
 // HUD 不重疊：vitals / settings / controls 兩兩不交疊且在螢幕內
 const boxes=await page.evaluate(()=>{
  const q=(s:string)=>{const e=document.querySelector(s) as HTMLElement;const r=e.getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height};};
  return {vitals:q('.vitals'),settings:q('.settings'),controls:q('.controls'),radar:q('.radar')};});
 console.log('boxes',JSON.stringify(boxes));
 const overlap=(a:any,b:any)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 expect(overlap(boxes.vitals,boxes.settings)).toBe(false);
 expect(overlap(boxes.vitals,boxes.controls)).toBe(false);
 expect(overlap(boxes.settings,boxes.controls)).toBe(false);
 expect(overlap(boxes.vitals,boxes.radar)).toBe(false);
 for(const b of Object.values(boxes)){expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.w).toBeLessThanOrEqual(391);}
 expect(errors).toEqual([]);
});
