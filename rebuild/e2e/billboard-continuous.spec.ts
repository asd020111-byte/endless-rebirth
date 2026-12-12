import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/npc-three-2026-12-12/';
test('billboard: rotate 0/90/180/270 sprites and text stay upright',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('旋轉驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2000);
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-billboard',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2},carryCards:{}}};
  v.battle={player:{x:400,y:300},enemies:[{x:470,y:260,hp:999999,maxHp:999999,type:2,elite:true,cd:0},{x:330,y:350,hp:999999,maxHp:999999,type:0,boss:true,cd:0}],
   drops:[{x:440,y:340,xp:1,gold:5}],chests:[{x:350,y:250}],cardDrops:[{id:'slime',x:460,y:330}],bossDrops:[{id:'e2e-drop',name:'翠木長劍',slot:'weapon',quality:'rare',x:340,y:360}],
   time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'qa-rot-0.png'});
 // 右鍵拖曳旋轉：dx * .008 = 弧度，90° ≈ 196px
 for(const deg of [45,90,135,180,225,270,315,360]){
  await page.mouse.move(195,420);
  await page.mouse.down({button:'right'});
  await page.mouse.move(195+98,420,{steps:12});
  await page.mouse.up({button:'right'});
  await page.waitForTimeout(1600);
  await page.screenshot({path:SHOTS+'qa-rot-'+deg+'.png'});
 }
 // 真機 pinch：雙指連續旋轉，旋轉中（不等停穩）截圖
 await page.evaluate(async()=>{
  const canvas=document.querySelector('#game canvas')!;
  const cx=195,cy=420,r=90;
  const ev=(type:string,id:number,ang:number)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:cx+Math.cos(ang)*r,clientY:cy+Math.sin(ang)*r,bubbles:true,isPrimary:id===1}));
  ev('pointerdown',1,0);ev('pointerdown',2,Math.PI);
  (window as any).__pinchEv=ev;
 });
 for(let step=1;step<=8;step++){
  await page.evaluate((step)=>{
   const ev=(window as any).__pinchEv;const ang=step*Math.PI/4;
   ev('pointermove',1,ang);ev('pointermove',2,ang+Math.PI);
  },step);
  await page.waitForTimeout(120);
  await page.screenshot({path:SHOTS+'qa-pinch-'+(step*45)+'.png'});
 }
 await page.evaluate(()=>{const ev=(window as any).__pinchEv;ev('pointerup',1,0);ev('pointerup',2,Math.PI);});
 expect(errors).toEqual([]);
});
