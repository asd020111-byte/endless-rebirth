import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/female-hair-bob-2026-12-12/';
test('female bob hairstyle: creation preview + tint + town walk',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 const name=page.getByPlaceholder('冒險者');
 await expect(name).toBeVisible();
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await page.getByRole('button',{name:'短髮',exact:true}).click();
 await page.waitForTimeout(1500);
 await expect(page.locator('text=正式髮型圖層').first()).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-creation-female-bob.png'});
 await page.getByRole('button',{name:'紫色',exact:true}).click();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'qa-creation-female-bob-purple.png'});
 await page.getByRole('button',{name:'棕色',exact:true}).click();
 await name.fill('短髮驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'qa-town-idle.png'});
 await page.keyboard.down('d');await page.keyboard.down('s');
 for(let i=0;i<3;i++){await page.screenshot({path:SHOTS+'qa-town-walk-'+i+'.png'});await page.waitForTimeout(260);}
 await page.keyboard.up('d');await page.keyboard.up('s');
 expect(errors).toEqual([]);
});
