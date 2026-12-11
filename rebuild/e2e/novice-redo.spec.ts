import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/novice-redo-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
const snap=()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
async function createCharacter(page:Page,name:string,body:'男性'|'女性'='男性'){
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  await page.getByRole('button',{name:body,exact:true}).click();
  await page.getByPlaceholder('冒險者').fill(name);
  await page.getByRole('button',{name:'建立角色'}).click();
  await expect(page.locator('#creation')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
}
async function seedProfile(page:Page,patch:Record<string,unknown>){
  await page.evaluate((patch)=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,...patch,lastSeen:Date.now()};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},patch);
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
}

test('manifest has 32 clips: male+female idle and walk, new novice style',async({page})=>{
  const errors=errorsOf(page);
  await createCharacter(page,'小星','男性');
  const m=await page.evaluate(async()=>{const r=await (await fetch('/assets/manifest.json')).json();return {total:r.clips.length,male:r.clips.filter((c:any)=>c.body==='male').length,female:r.clips.filter((c:any)=>c.body==='female').length,walk:r.clips.filter((c:any)=>c.action==='walk').length,idle:r.clips.filter((c:any)=>c.action==='idle').length};});
  expect(m).toEqual({total:32,male:16,female:16,walk:16,idle:16});
  // R1：角色預覽只在角色／衣櫃面板內，先開角色面板再看預覽。
  await page.getByRole('button',{name:'角色',exact:true}).click();
  const status=page.locator('.town-preview small');
  await expect(status).toHaveText('s',{timeout:10000});
  await page.screenshot({path:SHOTS+'town-male.png'});
  expect(errors).toEqual([]);
});

test('female creation preview rotates through 8 directions in new style',async({page})=>{
  const errors=errorsOf(page);
  await createCharacter(page,'小月','女性');
  // R1：角色預覽只在角色／衣櫃面板內，先開角色面板再看預覽。
  await page.getByRole('button',{name:'角色',exact:true}).click();
  const status=page.locator('.town-preview small');
  await expect(status).toHaveText('s',{timeout:10000});
  await page.screenshot({path:SHOTS+'town-female-s.png'});
  const seen=['s'];
  for(let i=0;i<7;i++){await page.getByRole('button',{name:'旋轉角色'}).click();await page.waitForTimeout(300);seen.push(await status.textContent()??'');}
  expect(seen).toEqual(['s','sw','w','nw','n','ne','e','se']);
  await page.getByRole('button',{name:'旋轉角色'}).click();await expect(status).toHaveText('s');
  for(let i=0;i<4;i++){await page.getByRole('button',{name:'旋轉角色'}).click();await page.waitForTimeout(200);}
  await expect(status).toHaveText('n');
  await page.screenshot({path:SHOTS+'town-female-n.png'});
  expect(errors).toEqual([]);
});

test('creation: hairstyle and eye choices change preview; locked styles are disabled',async({page})=>{
  const errors=errorsOf(page);
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  const form=page.locator('#creation');
  // 男性第 5、6 款髮型在 Lv.1 顯示鎖定且不可選
  const locked5=form.getByRole('button',{name:/側分短髮/});
  const locked6=form.getByRole('button',{name:/馬尾/});
  await expect(locked5).toBeDisabled();
  await expect(locked5).toContainText('角色 Lv.5');
  await expect(locked6).toBeDisabled();
  await expect(locked6).toContainText('通關副本 3 次');
  // 換髮型／眼睛，預覽文字跟著變（第 2 個 <p> 是預覽摘要，第 1 個是錯誤訊息）
  await form.getByRole('button',{name:'蓬鬆短髮',exact:true}).click();
  await expect(form.locator('p').nth(1)).toContainText('蓬鬆短髮');
  await form.getByRole('button',{name:'鳳眼',exact:true}).click();
  await expect(form.locator('p').nth(1)).toContainText('鳳眼');
  await page.screenshot({path:SHOTS+'create-male.png'});
  // 換成女性：女性鎖定款不同，第 5 款為長捲髮
  await form.getByRole('button',{name:'女性',exact:true}).click();
  await expect(form.getByRole('button',{name:/長捲髮/})).toBeDisabled();
  await expect(form.getByRole('button',{name:/公主頭/})).toBeDisabled();
  await page.screenshot({path:SHOTS+'create-female-locked.png'});
  expect(errors).toEqual([]);
});

test('unlocked hairstyle becomes selectable after earning it; wardrobe lists locks',async({page})=>{
  const errors=errorsOf(page);
  await createCharacter(page,'小星','男性');
  // 角色 Lv.5 且通關 3 次後，第 5、6 款髮型解鎖
  await seedProfile(page,{character:{level:5,xp:0},records:{clears:{'forest:normal':3}}});
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await page.getByRole('button',{name:'新增角色'}).click();
  const form=page.locator('#town');
  await expect(form.getByRole('button',{name:'側分短髮',exact:true})).toBeEnabled();
  await form.getByRole('button',{name:'側分短髮',exact:true}).click();
  await form.getByRole('button',{name:'女性',exact:true}).click();
  await expect(form.getByRole('button',{name:'長捲髮',exact:true})).toBeEnabled();
  await form.getByRole('button',{name:'男性',exact:true}).click();
  await page.getByPlaceholder('冒險者').fill('阿光');
  await page.getByRole('button',{name:'建立角色'}).click();
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await expect(page.locator('#town')).toContainText('2/3');
  await page.screenshot({path:SHOTS+'create-unlocked.png'});
  // 衣櫃顯示髮型收藏與鎖定狀態（此帳號已全解鎖）
  await page.getByRole('button',{name:'衣櫃',exact:true}).click();
  await expect(page.locator('#town')).toContainText('髮型收藏');
  await expect(page.locator('#town')).toContainText('側分短髮 ✓ 已擁有');
  await page.screenshot({path:SHOTS+'wardrobe-locks.png'});
  expect(errors).toEqual([]);
});

test('old save without eyes loads and shows the new novice in town',async({page})=>{
  const errors=errorsOf(page);
  await createCharacter(page,'小星','男性');
  // 模擬 Stage A 時代的舊存檔：外觀沒有 eyes 欄位、髮型為舊索引 3
  await seedProfile(page,{appearance:{hair:3,hairColor:0,face:0,skin:0}});
  const ap=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.appearance);
  expect(ap.hair).toBe(3);
  // R1：角色預覽只在角色／衣櫃面板內，先開角色面板再看預覽。
  await page.getByRole('button',{name:'角色',exact:true}).click();
  await expect(page.locator('.town-preview small')).toHaveText('s',{timeout:10000});
  await page.screenshot({path:SHOTS+'town-old-save.png'});
  expect(errors).toEqual([]);
});

test('dungeon walk shows the new novice art',async({page})=>{
  const errors=errorsOf(page);
  await createCharacter(page,'小星','男性');
  await page.getByRole('button',{name:'副本',exact:true}).click();
  await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
  await expect(page.locator('#battle-ui')).toBeVisible();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.kills>=3,{timeout:30000});
  await page.waitForTimeout(1500);
  await page.screenshot({path:SHOTS+'battle-male-walk.png'});
  expect(errors).toEqual([]);
});
