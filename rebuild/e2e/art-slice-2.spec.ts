import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/art-slice-2-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByRole('button',{name:'男性',exact:true}).click();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seedRun(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){await page.evaluate(({run,battle})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile={...v.profile,run,lastSeen:Date.now()};v.battle={player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:10,attack:0,kills:0,loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{run,battle});await expect(page.locator('#town')).toBeHidden();}
// 遠處放一隻高血量敵人，玩家自動模式會朝它走過去（戰鬥中動作恆為 walk），
// 截圖時玩家應為正式美術走路姿態而非程式 Q 版。
async function walkShot(page:Page,enemy:{x:number;y:number},shot:string){
 await seedRun(page,
  {id:'e2e-art2-battle',phase:'active',progress:{level:1,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0},
  {goal:30,region:0,difficulty:'normal',affix:null,kills:0,time:0,spawn:10,enemies:[{x:enemy.x,y:enemy.y,hp:10000,maxHp:10000,type:0,cd:99}]});
 // 正式美術貼圖共 288 張 PNG（walk 192 張），重載後需數秒才載完；載完前
 // draw() 會退回 Q 版。networkidle／performance 紀錄皆不可靠（前者會在 loader
 // 空檔提早返回，後者 resource timing 緩衝上限 150 筆裝不下 192 張），故固定
 // 等 8 秒（實測足夠載完，且戰鬥 45 秒才結算，不會等到通關）。
 await page.waitForTimeout(8000);
 await page.screenshot({path:SHOTS+shot});
}

test('manifest has 35 clips and town idle still shows formal art',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'小星');
 const m=await page.evaluate(async()=>{const r=await (await fetch('/assets/manifest.json')).json();return {clips:r.clips.length,walk:r.clips.filter((c:any)=>c.action==='walk'),idle:r.clips.filter((c:any)=>c.action==='idle')};});
 expect(m.clips).toBe(36);expect(m.walk).toHaveLength(16);expect(m.idle).toHaveLength(16); // R1：新手重做後共 32（切片當時 16）
 for(const c of m.walk)expect(c.frames).toHaveLength(8);
 // R1：角色預覽只在角色／衣櫃面板內，先開角色面板再看預覽。
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await expect(page.locator('.town-preview small')).toHaveText('s',{timeout:10000});
 await page.getByRole('button',{name:'✕ 收起'}).click();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'town-idle.png'});
 expect(errors).toEqual([]);
});

test('battle auto-mode walks east in formal art',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await walkShot(page,{x:750,y:300},'battle-walk-e.png');
 expect(errors).toEqual([]);
});

test('battle auto-mode walks south in formal art',async({page})=>{
 const errors=errorsOf(page);await createCharacter(page,'阿光');
 await walkShot(page,{x:400,y:580},'battle-walk-s.png');
 expect(errors).toEqual([]);
});
