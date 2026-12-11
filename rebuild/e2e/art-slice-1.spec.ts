import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/art-slice-1-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string,body:'男性'|'女性'='男性'){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByRole('button',{name:body,exact:true}).click();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});await expect(page.locator('#town')).toBeHidden();}

test('town preview shows formal male idle art and rotates through 8 directions',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小星');
 // R1：角色預覽只在角色／衣櫃面板內，不再常駐主城；先開角色面板再看預覽。
 await page.getByRole('button',{name:'角色',exact:true}).click();
 // 正式美術已匯入：預覽狀態顯示方向代碼，不再是「尚未就緒」。
 const status=page.locator('.town-preview small');
 await expect(status).toHaveText('s',{timeout:10000});
 await page.screenshot({path:SHOTS+'town-preview-s.png'});
 const seen=['s'];
 for(let i=0;i<7;i++){await page.getByRole('button',{name:'旋轉角色'}).click();await page.waitForTimeout(300);seen.push(await status.textContent()??'');}
 expect(seen).toEqual(['s','sw','w','nw','n','ne','e','se']);
 // 背面（n）與側面（w）各拍一張：回到 n 再拍。
 await page.getByRole('button',{name:'旋轉角色'}).click();await expect(status).toHaveText('s');
 for(let i=0;i<4;i++){await page.getByRole('button',{name:'旋轉角色'}).click();await page.waitForTimeout(200);}
 await expect(status).toHaveText('n');
 await page.screenshot({path:SHOTS+'town-preview-n.png'});
 // 收起主城面板，看 Phaser 主城角色在世界裡待機（出生點南向）。
 await page.getByRole('button',{name:'✕ 收起'}).click();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'town-idle.png'});
 expect(errors).toEqual([]);
});

test('battle idle uses formal art and the manifest serves 32 clips',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 const clips=await page.evaluate(async()=>{const m=await (await fetch('/assets/manifest.json')).json();return m.clips.length;});
 expect(clips).toBe(32); // R1：新手重做後男＋女 idle／walk 共 32 個片段（切片當時為 8）
 await seedRun(page,
  {id:'e2e-art1-battle',phase:'active',progress:{level:1,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0},
  {goal:30,region:0,difficulty:'normal',affix:null,kills:0,time:0,spawn:10});
 await page.waitForTimeout(2000);
 await page.screenshot({path:SHOTS+'battle-idle.png'});
 expect(errors).toEqual([]);
});

test('female preview now shows formal idle art',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小月','女性');
 // R1：女性 idle 已在切片 3 完成（舊斷言「尚未就緒」自切片 3 起已過時）；預覽在角色面板內。
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await expect(page.locator('.town-preview small')).toHaveText('s',{timeout:10000});
 expect(errors).toEqual([]);
});
