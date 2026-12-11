import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/floating-face-fix-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

test('no floating face: creation, town idle/walk/back, dungeon',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'creation-preview.png'});
 await page.getByPlaceholder('冒險者').fill('對位員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'town-idle.png'});
 // 背面：不應顯示臉
 await page.keyboard.down('ArrowUp');
 await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'town-walk-back.png'});
 await page.keyboard.up('ArrowUp');
 // 行走正面（舊版浮臉主因：walk 幀 192×230 放大但圖層寫死高度）
 await page.keyboard.down('ArrowDown');
 await page.waitForTimeout(650);
 await page.screenshot({path:SHOTS+'town-walk-front.png'});
 await page.keyboard.up('ArrowDown');
 // 側面
 await page.keyboard.down('ArrowRight');
 await page.waitForTimeout(700);
 await page.screenshot({path:SHOTS+'town-walk-side.png'});
 await page.keyboard.up('ArrowRight');
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'dungeon.png'});
 expect(errors).toEqual([]);
});
