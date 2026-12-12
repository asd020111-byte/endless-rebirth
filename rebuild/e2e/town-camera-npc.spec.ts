import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/town-camera-npc-2026-12-13/';
test('town camera npc collision seam + creation roster + click move + hair',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill('town'+Date.now());
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:10000});
 // 名字欄置頂可見（不捲動）
 const nameBox=await page.getByLabel('角色名字').boundingBox();
 expect(nameBox).not.toBeNull();expect(nameBox!.y).toBeLessThan(300);
 await page.getByLabel('角色名字').fill('驗收女');
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await page.getByRole('button',{name:'雙馬尾',exact:true}).click();
 const pv=page.locator('canvas[aria-label="創角外觀預覽"]');
 await expect(pv).toHaveAttribute('data-hair','female-3',{timeout:10000});
 await page.screenshot({path:SHOTS+'qa-01-creation-name-top-twin.png'});
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('驗收女',{timeout:10000});
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'qa-02-town-default-camera.png'});
 // 新增角色：失敗（重複名字）面板不關、錯誤醒目；成功名冊 2/3
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await expect(page.locator('text=角色名冊 1/3')).toBeVisible({timeout:10000});
 await page.getByRole('button',{name:/新增角色/}).click();
 const nb2=await page.getByLabel('角色名字').boundingBox();
 expect(nb2).not.toBeNull();expect(nb2!.y).toBeLessThan(420);
 await page.getByLabel('角色名字').fill('驗收女');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('[role="alert"]')).toContainText('建立失敗',{timeout:10000});
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible(); // 面板未關
 await page.screenshot({path:SHOTS+'qa-03-creation-fail-panel-open.png'});
 await page.getByLabel('角色名字').fill('驗收男');
 await page.getByRole('button',{name:'男性',exact:true}).click();
 await page.getByRole('button',{name:'長髮',exact:true}).click();
 await expect(pv).toHaveAttribute('data-hair','male-2',{timeout:10000});
 await page.screenshot({path:SHOTS+'qa-04-creation-male-long.png'});
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('驗收男',{timeout:10000});
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await expect(page.locator('text=角色名冊 2/3')).toBeVisible({timeout:10000});
 await page.screenshot({path:SHOTS+'qa-05-roster-2of3.png'});
 // 切換回驗收女再切回驗收男（名冊可切換）
 await page.getByRole('button',{name:/驗收女.*切換/}).click();
 await expect(page.locator('#town-status')).toContainText('驗收女',{timeout:10000});
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await page.getByRole('button',{name:/驗收男.*切換/}).click();
 await expect(page.locator('#town-status')).toContainText('驗收男',{timeout:10000});
 await page.getByRole('button',{name:/收起/}).click().catch(()=>{});
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'qa-06-town-male-long-world.png'});
 // 點擊移動：到達停止 + 搖桿接管（量化位置）
 const pos=async()=>page.evaluate(()=>(window as any).__erTownPos);
 const tgt=async()=>page.evaluate(()=>(window as any).__erTownTarget);
 await page.mouse.click(250,470);
 await page.waitForTimeout(1000);
 await page.mouse.click(140,470);
 await page.waitForFunction(()=>(window as any).__erTownTarget===null,null,{timeout:60000});
 const p1=await pos();await page.waitForTimeout(900);const p2=await pos();
 const drift=Math.hypot(p2.x-p1.x,p2.y-p1.y);
 expect(drift).toBeLessThan(2);
 await page.mouse.move(195,500);await page.mouse.down();await page.mouse.move(195,420,{steps:12});
 await page.waitForTimeout(800);await page.mouse.up();
 const p3=await pos();
 expect(Math.hypot(p3.x-p2.x,p3.y-p2.y)).toBeGreaterThan(8);
 expect(await tgt()).toBeNull();
 console.log('POS drift='+drift.toFixed(2)+' p1='+JSON.stringify(p1)+' p3='+JSON.stringify(p3));
 await page.screenshot({path:SHOTS+'qa-07-click-move-stop-takeover.png'});
 await page.mouse.move(195,560);await page.mouse.down();await page.mouse.move(195,380,{steps:12});
 await page.waitForTimeout(6000);await page.mouse.up();await page.waitForTimeout(600);
 console.log('POS north='+JSON.stringify(await pos()));
 await page.screenshot({path:SHOTS+'qa-08-npc-building-seam.png'});
 expect(errors).toEqual([]);
});
