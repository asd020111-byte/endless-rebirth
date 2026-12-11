import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/npc-floating-fix-2026-12-12/';
test('npc grounded, town texture, wide world, orbit zoom rotate',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/?crowd=12');
 await page.getByPlaceholder('冒險者').fill('驗收員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'town-plaza-npc.png'});
 // 遠縮放廣場全景（滾輪）
 await page.mouse.move(195,420);
 for(let i=0;i<8;i++){await page.mouse.wheel(0,600);await page.waitForTimeout(120);}
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'town-zoom-out.png'});
 // 近縮放＋右鍵拖曳旋轉（軌道感：角色直立）
 for(let i=0;i<14;i++){await page.mouse.wheel(0,-600);await page.waitForTimeout(100);}
 await page.mouse.move(120,420);await page.mouse.down({button:'right'});
 await page.mouse.move(300,420,{steps:16});await page.mouse.up({button:'right'});
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'town-rotate-zoom-in.png'});
 expect(errors).toEqual([]);
});
