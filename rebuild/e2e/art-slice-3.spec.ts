import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/art-slice-3-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string,body:'男性'|'女性'='男性'){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByRole('button',{name:body,exact:true}).click();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}

test('female town preview shows formal idle art and rotates through 8 directions',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小月','女性');
 // R1：角色預覽只在角色／衣櫃面板內，先開角色面板再看預覽。
 await page.getByRole('button',{name:'角色',exact:true}).click();
 const status=page.locator('.town-preview small');
 await expect(status).toHaveText('s',{timeout:10000});
 await page.screenshot({path:SHOTS+'town-preview-female-s.png'});
 const seen=['s'];
 for(let i=0;i<7;i++){await page.getByRole('button',{name:'旋轉角色'}).click();await page.waitForTimeout(300);seen.push(await status.textContent()??'');}
 expect(seen).toEqual(['s','sw','w','nw','n','ne','e','se']);
 await page.getByRole('button',{name:'旋轉角色'}).click();await expect(status).toHaveText('s');
 for(let i=0;i<4;i++){await page.getByRole('button',{name:'旋轉角色'}).click();await page.waitForTimeout(200);}
 await expect(status).toHaveText('n');
 await page.screenshot({path:SHOTS+'town-preview-female-n.png'});
 await page.getByRole('button',{name:'✕ 收起'}).click();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'town-idle-female.png'});
 expect(errors).toEqual([]);
});

test('manifest serves 35 clips and male town preview is unaffected',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小星');
 const clips=await page.evaluate(async()=>{const m=await (await fetch('/assets/manifest.json')).json();return {total:m.clips.length,female:m.clips.filter((c:any)=>c.body==='female').length};});
 expect(clips).toEqual({total:35,female:16}); // GPT 男角 attack 後共 35、女性 16（切片當時 24／8）
 // R1：角色預覽只在角色／衣櫃面板內，先開角色面板再看預覽。
 await page.getByRole('button',{name:'角色',exact:true}).click();
 const status=page.locator('.town-preview small');
 await expect(status).toHaveText('s',{timeout:10000});
 await page.getByRole('button',{name:'✕ 收起'}).click();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'town-idle-male.png'});
 expect(errors).toEqual([]);
});
