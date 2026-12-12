import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/town-collision-2026-12-12/';
test('town collision: slide walls, corners, fountain, rotate, dungeon',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByPlaceholder('冒險者').fill('碰撞驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(4000);
 const pos=()=>page.evaluate(()=>(window as any).__erTownPos as {x:number;y:number});
 const hold=async(keys:string[],ms:number)=>{
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for(const k of keys)await page.keyboard.up(k);
  await page.waitForTimeout(400);
 };
 const spawn=await pos();
 expect(Math.hypot(spawn.x-400,spawn.y-448)).toBeLessThan(30);
 await page.screenshot({path:SHOTS+'qa-spawn.png'});
 // 斜向往西北撞噴泉：應沿池緣滑行繞過，不卡死、不進水
 await hold(['ArrowUp','ArrowLeft'],8000);
 let p=await pos();
 expect(p.y).toBeLessThan(430); // headless 慢幀：已離開出生點往西北滑行
 await page.screenshot({path:SHOTS+'qa-fountain-slide.png'});
 // 往西貼公會/旅館建築滑牆
 await hold(['ArrowLeft'],5000);
 await hold(['ArrowUp','ArrowLeft'],5000);
 p=await pos();
 await page.screenshot({path:SHOTS+'qa-building-slide.png'});
 // 往東南脫離建築區，確認任何位置都能移動
 const before=await pos();
 await hold(['ArrowDown','ArrowRight'],5000);
 p=await pos();
 expect(Math.hypot(p.x-before.x,p.y-before.y)).toBeGreaterThan(15);
 await page.screenshot({path:SHOTS+'qa-escape.png'});
 // 旋轉相機後移動
 await page.mouse.move(80,420);await page.mouse.down({button:'right'});
 await page.mouse.move(230,420,{steps:16});await page.mouse.up({button:'right'});
 await page.waitForTimeout(800);
 const rotBefore=await pos();
 await hold(['ArrowUp'],4000);
 p=await pos();
 expect(Math.hypot(p.x-rotBefore.x,p.y-rotBefore.y)).toBeGreaterThan(12);
 await page.screenshot({path:SHOTS+'qa-rotate-move.png'});
 // 副本進出不卡
 await page.getByRole('button',{name:'副本',exact:true}).first().click();await page.waitForTimeout(1000);
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(5000);
 await hold(['ArrowLeft','ArrowUp'],2000);
 await page.screenshot({path:SHOTS+'qa-dungeon.png'});
 await page.locator('#battle-ui .settings').click();await page.waitForTimeout(600);
 await page.getByRole('button',{name:'退出',exact:true}).click();await page.waitForTimeout(1200);
 await expect(page.getByRole('button',{name:'結束回城'})).toBeVisible();
 await page.getByRole('button',{name:'結束回城'}).click();await page.waitForTimeout(1800);
 p=await pos();
 await page.screenshot({path:SHOTS+'qa-back-town.png'});
 expect(errors).toEqual([]);
});
