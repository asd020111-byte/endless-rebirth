import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/town-camera-npc-2026-12-13/';
test('npc ground building wall seam shots',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill('shot'+Date.now());
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:10000});
 await page.getByLabel('角色名字').fill('截圖員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('截圖員',{timeout:10000});
 const shots:[string,string][]=[['150,345','qa-09-inn-npc-ground.png'],['150,360','qa-10-guild-npc-ground.png'],['430,255','qa-11-shop-merchant.png'],['40,300','qa-12-plaza-seam-west.png'],['150,285','qa-13-inn-building-wall.png'],['150,415','qa-14-guild-building-wall.png']];
 for(const [pos,name] of shots){
  await page.goto('http://127.0.0.1:4173/?qaTown='+pos,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForTimeout(2500);await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent==='跳過引導') as HTMLButtonElement|undefined;b?.click();});await page.waitForTimeout(1200);
  const p=await page.evaluate(()=>(window as any).__erTownPos);
  console.log('SHOT '+name+' pos='+JSON.stringify(p));
  await page.screenshot({path:SHOTS+name});
 }
 expect(errors).toEqual([]);
});
