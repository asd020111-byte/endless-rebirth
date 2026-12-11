import {test,expect} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/auto-improve-2026-12-12/';
test('3D town integrated + forest dungeon + crowd50',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/?crowd=50');
 await page.getByPlaceholder('冒險者').fill('星界員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForFunction(()=>document.body.dataset.world3d==='ready',{timeout:30000});
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'town3d-integrated.png'});
 // 旋轉+縮放（右鍵拖曳+滾輪）
 await page.mouse.move(195,420);await page.mouse.down({button:'right'});
 await page.mouse.move(300,420,{steps:12});await page.mouse.up({button:'right'});
 await page.mouse.wheel(0,-700);await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'town3d-rotate-zoom.png'});
 await page.evaluate(()=>window.dispatchEvent(new Event('er-reset-view')));
 await page.waitForTimeout(600);
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(5000);
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'forest3d-dungeon.png'});
 await page.keyboard.up('ArrowRight');
 expect(errors).toEqual([]);
});
