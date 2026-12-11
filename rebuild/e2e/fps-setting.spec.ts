import {test,expect} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/bald-male-walk-e-2026-12-12/';
test('fps cap 60/90/120 switch, live fps, persisted',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2000);
 await page.getByPlaceholder('冒險者').fill('幀數員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'設定',exact:true})).toBeVisible();
 await page.waitForTimeout(2500);
 await page.getByRole('button',{name:'設定',exact:true}).first().click();await page.waitForTimeout(600);
 await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent==='畫面');b?.click();});
 await page.waitForTimeout(600);
 for(const v of [90,120,60]){
  await page.getByRole('button',{name:new RegExp(v+' FPS')}).click();await page.waitForTimeout(700);
  const cap=await page.evaluate(()=>JSON.parse(localStorage.getItem('er-display')??'{}').fpsCap);
  expect(cap).toBe(v);
 }
 await expect(page.locator('.fps-live')).toContainText('目前實際 FPS');
 await page.screenshot({path:SHOTS+'acc-fps-setting.png'});
 const fps=await page.evaluate(()=>(window as any).__erFps);
 expect(fps).toBeGreaterThan(0);
 await page.reload();await page.waitForTimeout(2500);
 const cap2=await page.evaluate(()=>JSON.parse(localStorage.getItem('er-display')??'{}').fpsCap);
 expect(cap2).toBe(60);
 expect(errors).toEqual([]);
});
