import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/bald-male-walk-e-2026-12-12/';
test('rotate/zoom/walk: no fly-out, no old hair frames, solid buildings',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByPlaceholder('冒險者').fill('旋轉員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3500);
 // 右鍵拖曳旋轉約 90 度＋滾輪縮小
 await page.mouse.move(195,400);await page.mouse.down({button:'right'});
 await page.mouse.move(390,400,{steps:12});await page.mouse.up({button:'right'});
 await page.mouse.wheel(0,900);await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'rotated-zoomout.png'});
 // 旋轉後往畫面右方走（ArrowRight 應依相機朝向換算）
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(1100);
 await page.screenshot({path:SHOTS+'rotated-walk-right.png'});
 await page.keyboard.up('ArrowRight');
 // 再旋轉 180 度往畫面上方走，朝向應為背面光頭（ne 替代 n）
 await page.mouse.move(195,400);await page.mouse.down({button:'right'});
 await page.mouse.move(585,400,{steps:16});await page.mouse.up({button:'right'});
 await page.waitForTimeout(700);
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(1100);
 await page.screenshot({path:SHOTS+'rotated-walk-up-back.png'});
 await page.keyboard.up('ArrowUp');
 // 長時間往一個方向走，夾制在廣場內不飛出地面
 await page.evaluate(()=>window.dispatchEvent(new Event('er-reset-view')));
 await page.waitForTimeout(600);
 await page.keyboard.down('ArrowLeft');await page.waitForTimeout(6000);
 await page.screenshot({path:SHOTS+'walk-to-edge-clamped.png'});
 await page.keyboard.up('ArrowLeft');
 expect(errors).toEqual([]);
});
