import {test,expect} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/npc-three-2026-12-12/';
test('town five npcs grounded',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.getByPlaceholder('冒險者').fill('驗收員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(4000);
 await page.screenshot({path:SHOTS+'qa-town-spawn.png'});
 await page.mouse.move(195,420);
 for(let i=0;i<10;i++){await page.mouse.wheel(0,600);await page.waitForTimeout(120);}
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'qa-town-zoom-out.png'});
 expect(errors).toEqual([]);
});
