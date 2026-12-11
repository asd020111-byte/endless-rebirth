import {test,expect} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/character-walk-layer-fix-2026-12-12/';
test('character walk layers: 8-dir sequence, idle/walk foot baseline, dungeon, town3d',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.getByPlaceholder('冒險者').fill('步態員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 // 放大看角色圖層與腳底
 await page.mouse.move(195,400);await page.mouse.wheel(0,-900);await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'town-idle-close.png'});
 const dirs:[string,string[]][]=[['s',['ArrowDown']],['se',['ArrowDown','ArrowRight']],['e',['ArrowRight']],['ne',['ArrowUp','ArrowRight']],['n',['ArrowUp']],['nw',['ArrowUp','ArrowLeft']],['w',['ArrowLeft']],['sw',['ArrowDown','ArrowLeft']]];
 for(const [name,keys] of dirs){
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(500);
  await page.screenshot({path:SHOTS+'town-walk-'+name+'.png'});
  for(const k of keys)await page.keyboard.up(k);
  await page.waitForTimeout(250);
 }
 await page.screenshot({path:SHOTS+'town-idle-after-walk.png'});
 await page.evaluate(()=>window.dispatchEvent(new Event('er-reset-view')));
 await page.waitForTimeout(500);
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(4000);
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'dungeon-walk-e.png'});
 await page.keyboard.up('ArrowRight');
 // 3D 原型角色
 await page.goto('http://127.0.0.1:4173/town3d.html');
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'town3d-idle.png'});
 await page.mouse.move(195,500);await page.mouse.down();
 await page.mouse.move(195,380,{steps:12});await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'town3d-walk.png'});
 await page.mouse.up();
 expect(errors).toEqual([]);
});
