import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/talent-tree-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

test('talent web panel, allocate, floating joystick, fission battle',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('天賦員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'城鎮',exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile.job='sword';v.profile.character={level:54,xp:150};v.profile.skill={level:20,xp:80};
  v.profile.records={clears:{'forest:normal':1},bossKills:20};
  v.profile.growth={points:0,ranks:{'戰魂0':3},pet:0,book:{0:{xp:0,path:0,talents:{}}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(2000);
 await page.getByRole('button',{name:'城鎮',exact:true}).click();
 await page.getByRole('button',{name:'天賦',exact:true}).click();
 await expect(page.locator('#town')).toContainText('天賦大網');
 await expect(page.locator('#town')).toContainText('舊天賦退點 +3');
 await page.screenshot({path:SHOTS+'talent-panel.png'});
 // 點中央節點加點
 await page.locator('[data-node="center"]').click();
 await page.getByRole('button',{name:/加點：初心者之心/}).click();
 await expect(page.locator('#town')).toContainText('已投入 0');
 await page.locator('[data-node="c0"]').click();
 await page.getByRole('button',{name:/加點：力量萌芽/}).click();
 await expect(page.locator('#town')).toContainText('已投入 1');
 await page.screenshot({path:SHOTS+'talent-allocated.png'});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.talentWeb);
 expect(saved.nodes).toContain('c0');expect(saved.bonus).toBe(3);
 // 關面板，浮動搖桿：右下按住往左拖，人物應往左移（相對方向）
 await page.locator('button',{hasText:'收起'}).first().click({force:true});
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'town-character.png'});
 await page.mouse.move(320,600);await page.mouse.down();
 await page.mouse.move(240,600,{steps:10});
 await page.waitForTimeout(900);
 await expect(page.locator('#floating-joystick')).toBeVisible();
 await page.screenshot({path:SHOTS+'floating-joystick.png'});
 await page.mouse.up();
 // 副本戰鬥裂變截圖（種子核心）
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile.talentWeb={nodes:['center','c0','start-sword','sword-0-0','sword-0-1','sword-0-2','sword-0-3','sword-0-4','sword-0-core'],bonus:3};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(1500);
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(4000);
 await page.screenshot({path:SHOTS+'battle-fission.png'});
 expect(errors).toEqual([]);
});
