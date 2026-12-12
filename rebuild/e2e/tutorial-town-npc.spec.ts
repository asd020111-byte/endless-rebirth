import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/tutorial-balance-2026-12-12/';
test('tutorial card, town movement collision, NPC panels work',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByLabel('角色名字').fill('引導驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#tutorial')).toBeVisible();
 await expect(page.locator('#tutorial')).toContainText('新手引導 1/8');
 await page.waitForTimeout(4000);
 await page.screenshot({path:SHOTS+'qa-tutorial-town.png'});
 // 下一步到配置步驟，再跳過引導
 await page.locator('#tutorial-next').click();
 await expect(page.locator('#tutorial')).toContainText('新手引導 2/8');
 await page.locator('#tutorial-skip').click();
 await expect(page.locator('#tutorial')).toBeHidden();
 const pos=()=>page.evaluate(()=>(window as any).__erTownPos as {x:number;y:number});
 const hold=async(keys:string[],ms:number)=>{
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for(const k of keys)await page.keyboard.up(k);
  await page.waitForTimeout(500);
 };
 // 往北撞噴泉：滑行繞過不進池、不卡死
 await hold(['ArrowUp'],7000);
 let p=await pos();
 expect(Math.hypot((p.x-400)/46,(p.y-310)/48)).toBeGreaterThan(0.95);
 await page.screenshot({path:SHOTS+'qa-fountain-collision.png'});
 // 往西北撞旅館建築：不進建築盒
 await hold(['ArrowUp','ArrowLeft'],9000);
 p=await pos();
 expect(p.x<74||p.x>226||p.y<140||p.y>240).toBe(true);
 await page.screenshot({path:SHOTS+'qa-building-collision.png'});
 // NPC 功能面板：城鎮格逐一開啟
 await page.getByRole('button',{name:'城鎮',exact:true}).click();
 await page.waitForTimeout(600);
 await page.getByRole('button',{name:'鐵匠鋪',exact:true}).click();
 await expect(page.locator('#town')).toContainText('鐵匠鋪｜精煉粉末');
 await page.screenshot({path:SHOTS+'qa-npc-blacksmith.png'});
 await page.getByRole('button',{name:'城鎮',exact:true}).click();await page.waitForTimeout(400);
 await page.getByRole('button',{name:'旅館／補給',exact:true}).click();
 await expect(page.getByRole('button',{name:/休息並存檔/})).toBeVisible();
 await page.getByRole('button',{name:/休息並存檔/}).click();await page.waitForTimeout(500);
 await page.screenshot({path:SHOTS+'qa-npc-inn.png'});
 await page.getByRole('button',{name:'城鎮',exact:true}).click();await page.waitForTimeout(400);
 await page.getByRole('button',{name:'商店',exact:true}).click();
 await expect(page.locator('#town')).toContainText('商店｜');
 await page.getByRole('button',{name:'城鎮',exact:true}).click();await page.waitForTimeout(400);
 await page.getByRole('button',{name:'公會委託',exact:true}).click();
 await expect(page.locator('#town')).toContainText('公會階級');
 await page.screenshot({path:SHOTS+'qa-npc-guild.png'});
 await page.getByRole('button',{name:'副本',exact:true}).first().click();
 await expect(page.locator('#town')).toContainText('遠征｜選擇副本');
 await page.screenshot({path:SHOTS+'qa-npc-gatekeeper.png'});
 expect(errors).toEqual([]);
});
