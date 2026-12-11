import {test,expect,type Page} from '@playwright/test';
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/stageA-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
async function createCharacter(page:Page,name:string){await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.getByPlaceholder('冒險者').fill(name);await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
async function seed(page:Page,items:unknown[],gold=500,level=10){await page.evaluate(({items,gold,level})=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);v.profile.gold=gold;v.profile.character={level,xp:0};v.profile.inventory={...(v.profile.inventory??{items:[],equipped:{},materials:0}),items};v.profile.lastSeen=Date.now();localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();},{items,gold,level});await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();}
const row=(page:Page,text:string)=>page.locator('#town section div',{hasText:text});
const ITEMS=[
 {id:'w1',slot:'weapon',quality:'normal',affixes:{str:1},upgrade:0,refine:0,enchant:{},asset:'equipment/weapon/normal'},
 {id:'w2',slot:'weapon',quality:'legendary',affixes:{str:5},upgrade:0,refine:0,enchant:{},asset:'equipment/weapon/legendary'},
 {id:'r1',slot:'ring',quality:'fine',affixes:{luk:2},upgrade:0,refine:0,enchant:{},asset:'equipment/ring/fine'},
 {id:'r2',slot:'ring',quality:'fine',affixes:{luk:2},upgrade:0,refine:0,enchant:{},asset:'equipment/ring/fine'},
];
test('creation flow and multi-character',async({page})=>{const errors=errorsOf(page);await page.goto('http://127.0.0.1:4173');await expect(page.locator('#creation')).toBeVisible();await page.screenshot({path:SHOTS+'creation-form.png'});await page.getByPlaceholder('冒險者').fill('小星');await page.getByRole('button',{name:'建立角色'}).click();await expect(page.locator('#creation')).toHaveCount(0);await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.name)).toBe('小星');
 await page.getByRole('button',{name:'角色',exact:true}).click();await expect(page.getByText('小星 Lv.1（1/3）')).toBeVisible();
 await page.getByRole('button',{name:'新增角色'}).click();await page.getByPlaceholder('冒險者').fill('阿光');await page.getByRole('button',{name:'建立角色'}).click();
 await page.getByRole('button',{name:'角色',exact:true}).click();await expect(page.getByRole('heading',{name:'角色｜阿光 Lv.1'})).toBeVisible();await expect(page.getByText('（2/3）')).toBeVisible();
 await page.screenshot({path:SHOTS+'creation.png'});expect(errors).toEqual([]);});
test('backpack: 11 slots, compare, lock, two-step confirm',async({page})=>{const errors=errorsOf(page);await createCharacter(page,'阿光');await seed(page,ITEMS);
 await page.getByRole('button',{name:'背包',exact:true}).click();await expect(page.getByText('背包 4/60')).toBeVisible();
 await row(page,'weapon legendary').getByRole('button',{name:'比較'}).click();await expect(page.getByText(/STR 0→5（\+5）/)).toBeVisible();
 await page.getByRole('button',{name:'背包',exact:true}).click();await row(page,'weapon normal').getByRole('button',{name:'穿戴'}).click();
 await page.getByRole('button',{name:'背包',exact:true}).click();await row(page,'weapon legendary').getByRole('button',{name:'比較'}).click();await expect(page.getByText(/STR 1→5（\+4）/)).toBeVisible();
 await page.getByRole('button',{name:'背包',exact:true}).click();await row(page,'ring fine').first().getByRole('button',{name:'穿戴'}).click();
 await page.getByRole('button',{name:'背包',exact:true}).click();await row(page,'ring fine').nth(1).getByRole('button',{name:'穿戴'}).click();
 const equipped=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.inventory.equipped);expect(equipped.ring1).toBe('r1');expect(equipped.ring2).toBe('r2');
 await page.getByRole('button',{name:'背包',exact:true}).click();await page.getByRole('button',{name:'卸下 weapon'}).click();
 await page.getByRole('button',{name:'背包',exact:true}).click();await row(page,'weapon normal').getByRole('button',{name:'鎖定'}).click();
 await page.getByRole('button',{name:'背包',exact:true}).click();await expect(row(page,'weapon normal')).toContainText('🔒已鎖定');
 await row(page,'weapon normal').getByRole('button',{name:'出售'}).click();await row(page,'weapon normal').getByRole('button',{name:'確認出售？'}).click();await expect(page.locator('#town p').first()).toContainText('Item locked');
 await row(page,'weapon normal').getByRole('button',{name:'解鎖'}).click();
 await page.getByRole('button',{name:'背包',exact:true}).click();await row(page,'weapon normal').getByRole('button',{name:'出售'}).click();await row(page,'weapon normal').getByRole('button',{name:'確認出售？'}).click();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.inventory.items.some((i:unknown)=>(i as {id:string}).id==='w1'))).toBe(false);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.gold)).toBe(505);
 await page.getByRole('button',{name:'背包',exact:true}).click();await expect(page.getByText('背包 3/60')).toBeVisible();
 await page.locator('#town section').scrollIntoViewIfNeeded();
 await page.screenshot({path:SHOTS+'backpack.png'});expect(errors).toEqual([]);});
test('six stats show in the stats panel',async({page})=>{const errors=errorsOf(page);await createCharacter(page,'小月');await seed(page,[]);
 await page.getByRole('button',{name:'素質',exact:true}).click();await expect(page.getByText('剩餘素質點 9')).toBeVisible();await expect(page.getByText(/暴擊 1\.5%/)).toBeVisible();
 for(let i=0;i<5;i++){await page.getByRole('button',{name:'素質',exact:true}).click();await page.getByRole('button',{name:/^DEX \d+ \+$/}).click();}
 await page.getByRole('button',{name:'素質',exact:true}).click();await expect(page.getByText('剩餘素質點 4')).toBeVisible();await expect(page.getByText(/暴擊 9\.0%/)).toBeVisible();
 await page.locator('#town section').scrollIntoViewIfNeeded();
 await page.screenshot({path:SHOTS+'stats.png'});expect(errors).toEqual([]);});
test('dungeon runs with the new stats',async({page})=>{const errors=errorsOf(page);await createCharacter(page,'小星');await seed(page,ITEMS);
 await page.getByRole('button',{name:'副本',exact:true}).click();await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();await expect(page.locator('#town')).toBeHidden();
 await page.waitForTimeout(10000);
 const kills=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.kills);expect(kills).toBeGreaterThan(0);
 await page.screenshot({path:SHOTS+'battle.png'});expect(errors).toEqual([]);});
