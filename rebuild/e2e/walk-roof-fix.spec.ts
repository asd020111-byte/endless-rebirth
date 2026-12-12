import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/walk-roof-fix-2026-12-12/';
test('walk roof npc scale hair',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 await page.getByPlaceholder('冒險者').fill('屋頂驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(4500);
 const pos=()=>page.evaluate(()=>(window as any).__erTownPos as {x:number;y:number});
 const hold=async(keys:string[],ms:number)=>{for(const k of keys)await page.keyboard.down(k);await page.waitForTimeout(ms);for(const k of keys)await page.keyboard.up(k);await page.waitForTimeout(350);};
 await page.screenshot({path:SHOTS+'qa-spawn.png'});
 // 往北走（繞噴泉滑行）南北範圍
 await hold(['ArrowUp'],14000);
 let p=await pos();expect(p.y).toBeLessThan(430);
 await page.screenshot({path:SHOTS+'qa-north.png'});
 // 往西再往北到旅館北側：不登屋頂（y 不進建築佔地 144..236 且 x 在 78..222 時）
 await hold(['ArrowLeft'],7000);
 await hold(['ArrowUp'],7000);
 p=await pos();
 if(p.x>70&&p.x<230)expect(p.y<140||p.y>240).toBeTruthy();
 await page.screenshot({path:SHOTS+'qa-building-north.png'});
 // 往東南回廣場，往東北去鐵匠互動點
 await hold(['ArrowDown','ArrowRight'],9000);
 await hold(['ArrowUp','ArrowRight'],9000);
 p=await pos();
 await page.screenshot({path:SHOTS+'qa-smith-approach.png'});
 // 走路連續幀截圖（髮型貼合）
 await page.keyboard.down('ArrowDown');
 for(let i=0;i<4;i++){await page.waitForTimeout(450);await page.screenshot({path:SHOTS+`qa-walk-${i}.png`});}
 await page.keyboard.up('ArrowDown');
 // 設定面板大字體不溢出
 await page.getByRole('button',{name:'設定',exact:true}).click();await page.waitForTimeout(900);
 await page.screenshot({path:SHOTS+'qa-settings.png'});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
 expect(overflow).toBe(false);
 expect(errors).toEqual([]);
});
