import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/ui-optimize-2026-12-12/';
test('settings big button, centered pause menu auto-pauses, HUD enlarged no overlap 390x844',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 if(await page.getByPlaceholder('冒險者').isVisible().catch(()=>false)){
  await page.getByPlaceholder('冒險者').fill('介面驗收');
  await page.getByRole('button',{name:'建立角色'}).click();
 }
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'qa-town-ui.png'});
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(4000);
 await page.screenshot({path:SHOTS+'qa-battle-hud.png'});
 const boxes=await page.evaluate(()=>{
  const q=(s:string)=>{const e=document.querySelector(s) as HTMLElement;const r=e.getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height,text:e.textContent??''};};
  return {vitals:q('.vitals'),settings:q('#battle-ui .settings'),controls:q('.controls'),radar:q('.radar'),
   skill:q('.skill-chip'),loot:q('.loot-chip')};});
 console.log('boxes',JSON.stringify(boxes));
 expect(boxes.settings.h).toBeGreaterThanOrEqual(56);
 expect(boxes.settings.w).toBeGreaterThanOrEqual(100);
 expect(boxes.settings.text).toContain('設定');
 expect(boxes.skill.h).toBeGreaterThanOrEqual(70);
 expect(boxes.loot.h).toBeGreaterThanOrEqual(60);
 const overlap=(a:any,b:any)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 expect(overlap(boxes.vitals,boxes.settings)).toBe(false);
 expect(overlap(boxes.vitals,boxes.controls)).toBe(false);
 expect(overlap(boxes.settings,boxes.controls)).toBe(false);
 expect(overlap(boxes.vitals,boxes.radar)).toBe(false);
 for(const b of Object.values(boxes)){expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.w).toBeLessThanOrEqual(391);}
 // 字體大（--font-scale 1.2）仍不重疊
 await page.evaluate(()=>document.documentElement.style.setProperty('--font-scale','1.2'));
 await page.waitForTimeout(400);
 const big=await page.evaluate(()=>{
  const q=(s:string)=>{const r=(document.querySelector(s) as HTMLElement).getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height};};
  return {vitals:q('.vitals'),settings:q('#battle-ui .settings'),controls:q('.controls')};});
 console.log('big-font boxes',JSON.stringify(big));
 expect(overlap(big.vitals,big.settings)).toBe(false);
 expect(overlap(big.settings,big.controls)).toBe(false);
 await page.screenshot({path:SHOTS+'qa-battle-hud-bigfont.png'});
 await page.evaluate(()=>document.documentElement.style.setProperty('--font-scale','1'));
 // 點設定：置中大面板＋自動暫停
 await page.getByRole('button',{name:'設定',exact:true}).click();
 await expect(page.locator('.battle-menu')).toBeVisible();
 await expect(page.locator('.battle-status')).toHaveText('暫停');
 const menu=await page.evaluate(()=>{
  const m=document.querySelector('.battle-menu') as HTMLElement;const r=m.getBoundingClientRect();
  const btns=[...m.querySelectorAll('button')].map(b=>{const br=b.getBoundingClientRect();return {t:b.textContent,h:br.height,w:br.width};});
  return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2,btns};});
 console.log('menu',JSON.stringify(menu));
 expect(Math.abs(menu.cx-195)).toBeLessThanOrEqual(2);
 expect(Math.abs(menu.cy-422)).toBeLessThanOrEqual(2);
 expect(menu.w).toBeGreaterThanOrEqual(320);
 for(const b of menu.btns)expect(b.h).toBeGreaterThanOrEqual(60);
 await page.screenshot({path:SHOTS+'qa-pause-menu-centered.png'});
 // 關閉選單恢復遊戲
 await page.getByRole('button',{name:'✕ 關閉選單'}).click();
 await expect(page.locator('.battle-menu')).toBeHidden();
 await expect(page.locator('.battle-status')).not.toHaveText('暫停');
 // 再開選單，點暫停/續玩恢復並關閉
 await page.getByRole('button',{name:'設定',exact:true}).click();
 await expect(page.locator('.battle-status')).toHaveText('暫停');
 await page.getByRole('button',{name:'暫停/續玩'}).click();
 await expect(page.locator('.battle-menu')).toBeHidden();
 await expect(page.locator('.battle-status')).not.toHaveText('暫停');
 expect(errors).toEqual([]);
});

test('landscape 844x390 and desktop 1280x800 UI enlarged, menu centered, movement camera sync',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:844,height:390});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 if(await page.getByPlaceholder('冒險者').isVisible().catch(()=>false)){
  await page.getByPlaceholder('冒險者').fill('橫向驗收');
  await page.getByRole('button',{name:'建立角色'}).click();
 }
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'qa-town-landscape.png'});
 // 主城連續移動：相機座標必須與角色座標同幀一致（零落後=物體不晃）
 await page.keyboard.down('d');
 const townSamples=await page.evaluate(async()=>{
  const out:any[]=[];
  for(let i=0;i<24;i++){await new Promise(r=>requestAnimationFrame(r));
   const w=window as any;out.push({town:{...w.__erTownPos},cam:{...w.__erCamPos}});}
  return out;});
 await page.keyboard.up('d');
 for(const s of townSamples){
  expect(Math.abs(s.town.x-s.cam.x)).toBeLessThan(0.01);
  expect(Math.abs(s.town.y-s.cam.y)).toBeLessThan(0.01);}
 expect(townSamples[23].town.x).toBeGreaterThan(townSamples[0].town.x+10);
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'qa-battle-landscape.png'});
 const land=await page.evaluate(()=>{
  const q=(s:string)=>{const r=(document.querySelector(s) as HTMLElement).getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height};};
  return {vitals:q('.vitals'),settings:q('#battle-ui .settings'),controls:q('.controls'),radar:q('.radar')};});
 console.log('landscape boxes',JSON.stringify(land));
 expect(land.settings.h).toBeGreaterThanOrEqual(50);
 const overlap=(a:any,b:any)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 expect(overlap(land.vitals,land.settings)).toBe(false);
 expect(overlap(land.settings,land.controls)).toBe(false);
 expect(land.controls.y+land.controls.h).toBeLessThanOrEqual(391);
 // 副本連續移動：相機=渲染座標同幀、渲染位置單調推進不回跳
 await page.keyboard.down('d');
 const battleSamples=await page.evaluate(async()=>{
  const out:any[]=[];
  for(let i=0;i<30;i++){await new Promise(r=>requestAnimationFrame(r));
   const w=window as any;out.push({render:{...w.__erRenderPos},cam:{...w.__erCamPos}});}
  return out;});
 await page.keyboard.up('d');
 for(const s of battleSamples){
  expect(Math.abs(s.render.x-s.cam.x)).toBeLessThan(0.01);
  expect(Math.abs(s.render.y-s.cam.y)).toBeLessThan(0.01);}
 for(let i=1;i<battleSamples.length;i++)
  expect(battleSamples[i].render.x).toBeGreaterThanOrEqual(battleSamples[i-1].render.x-0.01);
 await page.screenshot({path:SHOTS+'qa-battle-landscape-move.png'});
 await page.getByRole('button',{name:'設定',exact:true}).click();
 await expect(page.locator('.battle-menu')).toBeVisible();
 await expect(page.locator('.battle-status')).toHaveText('暫停');
 const menuL=await page.evaluate(()=>{const r=(document.querySelector('.battle-menu') as HTMLElement).getBoundingClientRect();
  return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2};});
 console.log('landscape menu',JSON.stringify(menuL));
 expect(Math.abs(menuL.cx-422)).toBeLessThanOrEqual(2);
 expect(Math.abs(menuL.cy-195)).toBeLessThanOrEqual(2);
 expect(menuL.y).toBeGreaterThanOrEqual(0);expect(menuL.y+menuL.h).toBeLessThanOrEqual(391);
 await page.screenshot({path:SHOTS+'qa-pause-menu-landscape.png'});
 await page.getByRole('button',{name:'✕ 關閉選單'}).click();
 await expect(page.locator('.battle-menu')).toBeHidden();
 // 電腦版 1280x800
 await page.setViewportSize({width:1280,height:800});
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-battle-desktop.png'});
 const desk=await page.evaluate(()=>{
  const q=(s:string)=>{const r=(document.querySelector(s) as HTMLElement).getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height};};
  return {vitals:q('.vitals'),settings:q('#battle-ui .settings'),controls:q('.controls'),radar:q('.radar'),skill:q('.skill-chip')};});
 console.log('desktop boxes',JSON.stringify(desk));
 expect(desk.settings.h).toBeGreaterThanOrEqual(60);
 expect(desk.skill.h).toBeGreaterThanOrEqual(78);
 expect(overlap(desk.vitals,desk.settings)).toBe(false);
 expect(overlap(desk.settings,desk.controls)).toBe(false);
 expect(overlap(desk.vitals,desk.radar)).toBe(false);
 await page.getByRole('button',{name:'設定',exact:true}).click();
 await expect(page.locator('.battle-menu')).toBeVisible();
 const menuD=await page.evaluate(()=>{const r=(document.querySelector('.battle-menu') as HTMLElement).getBoundingClientRect();
  const btns=[...document.querySelectorAll('.battle-menu button')].map(b=>b.getBoundingClientRect().height);
  return {cx:r.x+r.width/2,cy:r.y+r.height/2,w:r.width,btns};});
 console.log('desktop menu',JSON.stringify(menuD));
 expect(Math.abs(menuD.cx-640)).toBeLessThanOrEqual(2);
 expect(Math.abs(menuD.cy-400)).toBeLessThanOrEqual(2);
 for(const h of menuD.btns)expect(h).toBeGreaterThanOrEqual(64);
 await page.screenshot({path:SHOTS+'qa-pause-menu-desktop.png'});
 expect(errors).toEqual([]);
});
