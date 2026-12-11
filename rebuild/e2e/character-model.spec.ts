import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/character-model-fix-2026-12-11/';
test('character model: town 8-dir walk + dungeon, no vector overlay',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/?crowd=50');
 await page.getByPlaceholder('冒險者').fill('模型員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'town-plaza-crowd50.png'});
 const fps=await page.evaluate(()=>new Promise<number>(res=>{let n=0;const t0=performance.now();const tick=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(tick);else res(n/3);};requestAnimationFrame(tick);}));
 console.log('crowd50 fps',fps);expect(fps).toBeGreaterThan(3) // headless 軟體渲染，非真手機;
 // 八方向：鍵盤依序走，截圖拼看
 const dirs:[string,string[]][]=[['s',['ArrowDown']],['se',['ArrowDown','ArrowRight']],['e',['ArrowRight']],['ne',['ArrowUp','ArrowRight']],['n',['ArrowUp']],['nw',['ArrowUp','ArrowLeft']],['w',['ArrowLeft']],['sw',['ArrowDown','ArrowLeft']]];
 for(const [name,keys] of dirs){
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(450);
  await page.screenshot({path:SHOTS+'town-walk-'+name+'.png'});
  for(const k of keys)await page.keyboard.up(k);
  await page.waitForTimeout(150);
 }
 // 字體大中小
 await page.locator('button',{hasText:'設定'}).last().click({force:true});await page.waitForTimeout(800);
 await page.locator('button',{hasText:'畫面'}).first().click({force:true});await page.waitForTimeout(500);
 for(const [label,name] of [['小','s'],['中','m'],['大','l']] as const){
  await page.locator('button',{hasText:label}).last().click({force:true});
  await page.waitForTimeout(400);
  await page.screenshot({path:SHOTS+'font-'+name+'.png'});
 }
 await page.locator('button',{hasText:'收起'}).first().click({force:true});
 await page.waitForTimeout(500);
 await page.screenshot({path:SHOTS+'town-ui-fused.png'});
 // 相機縮放/旋轉（滾輪＋右鍵拖曳，雙指同邏輯）
 await page.mouse.move(195,400);await page.mouse.wheel(0,-600);await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'camera-zoom.png'});
 await page.mouse.move(150,400);await page.mouse.down({button:'right'});
 await page.mouse.move(260,400,{steps:10});await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'camera-rotate.png'});
 await page.mouse.up({button:'right'});
 await page.evaluate(()=>window.dispatchEvent(new Event('er-reset-view')));
 await page.waitForTimeout(500);
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 await page.waitForTimeout(5000);
 await page.screenshot({path:SHOTS+'dungeon.png'});
 expect(errors).toEqual([]);
});
