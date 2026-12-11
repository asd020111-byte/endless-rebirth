import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/props-grounding-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

test('props grounded in town and dungeon',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('落地員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'after-town.png'});
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'after-dungeon.png'});
 expect(errors).toEqual([]);
});

test('stat allocate and deallocate',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('素質員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'角色',exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile.character={level:54,xp:150};
  v.profile.stats={str:2,agi:1,vit:1,int:1,dex:1,luk:1};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await page.getByRole('button',{name:'素質分頁'}).click();
 await expect(page.locator('#town')).toContainText('剩餘素質點 52');
 await expect(page.getByRole('button',{name:'AGI 退點'})).toBeDisabled();
 await page.screenshot({path:SHOTS+'stats-plusminus-before.png'});
 await page.getByRole('button',{name:'STR 退點'}).click();
 await expect(page.locator('#town')).toContainText('剩餘素質點 53');
 await expect(page.getByRole('button',{name:'STR 退點'})).toBeDisabled();
 await page.screenshot({path:SHOTS+'stats-after-minus.png'});
 await page.getByRole('button',{name:'STR 加點'}).click();
 await expect(page.locator('#town')).toContainText('剩餘素質點 52');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.stats);
 expect(saved.str).toBe(2);
 expect(errors).toEqual([]);
});
