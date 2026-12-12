import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/hair-creation-fix-2026-12-13/';
test('hair options match preview and consecutive creation never sticks',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill('hair'+Date.now());
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:10000});
 const pv=page.locator('canvas[aria-label="創角外觀預覽"]');
 // 1) 女性雙馬尾：預覽資料與選取高亮必須對應雙馬尾，不是短髮
 await page.getByLabel('角色名字').fill('雙馬尾');
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await page.getByRole('button',{name:'雙馬尾',exact:true}).click();
 await expect(pv).toHaveAttribute('data-hair','female-3',{timeout:10000});
 await expect(page.getByRole('button',{name:'雙馬尾',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('text=女性｜雙馬尾')).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-creation-twin.png'});
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('雙馬尾',{timeout:10000});
 await expect(page.getByRole('button',{name:'建立中…'})).toHaveCount(0);
 // 2) 新增男性刺蝟頭金色（長髮已下架製作中）
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await page.getByRole('button',{name:/新增角色/}).click();
 await page.getByLabel('角色名字').fill('長髮男');
 await page.getByRole('button',{name:'男性',exact:true}).click();
 await expect(page.getByRole('button',{name:'長髮',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'刺蝟頭',exact:true}).click();
 await page.getByRole('button',{name:'金色',exact:true}).click();
 await expect(pv).toHaveAttribute('data-hair','male-1',{timeout:10000});
 await expect(pv).toHaveAttribute('data-hair-color','2');
 await expect(page.locator('text=男性｜刺蝟頭／金色')).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-creation-male-long-gold.png'});
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('長髮男',{timeout:10000});
 // 3) 新增女性短髮紫色（長髮已下架製作中）（第三名，名冊上限內）
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await page.getByRole('button',{name:/新增角色/}).click();
 await page.getByLabel('角色名字').fill('紫長髮');
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await expect(page.getByRole('button',{name:'長髮',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'短髮',exact:true}).click();
 await page.getByRole('button',{name:'紫色',exact:true}).click();
 await expect(pv).toHaveAttribute('data-hair','female-0',{timeout:10000});
 await expect(pv).toHaveAttribute('data-hair-color','3');
 await page.screenshot({path:SHOTS+'qa-creation-female-long-purple.png'});
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('紫長髮',{timeout:10000});
 await expect(page.getByRole('button',{name:'建立中…'})).toHaveCount(0);
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'qa-town-purple-long.png'});
 // 點擊移動狀態機：連續點擊改目標、到達停止、搖桿立即接管
 await page.getByRole('button',{name:/收起/}).click().catch(()=>{});
 await page.waitForTimeout(600);
 const pos=async()=>page.evaluate(()=>(window as any).__erTownPos);
 const tgt=async()=>page.evaluate(()=>(window as any).__erTownTarget);
 await page.mouse.click(300,520);
 await page.waitForTimeout(1200);
 await page.mouse.click(90,520); // 連續點擊改向
 await page.waitForFunction(()=>(window as any).__erTownTarget===null,null,{timeout:20000});
 const p1=await pos();await page.waitForTimeout(900);const p2=await pos();
 expect(Math.hypot(p2.x-p1.x,p2.y-p1.y)).toBeLessThan(2); // 到達後完全停止不亂飄
 await page.mouse.move(195,500);await page.mouse.down();await page.mouse.move(195,430,{steps:10});
 await page.waitForTimeout(700);await page.mouse.up();
 const p3=await pos();
 expect(Math.hypot(p3.x-p2.x,p3.y-p2.y)).toBeGreaterThan(8); // 搖桿立即接管不鎖死
 expect(await tgt()).toBeNull();
 await page.screenshot({path:SHOTS+'qa-click-move-control.png'});
 expect(errors).toEqual([]);
});
