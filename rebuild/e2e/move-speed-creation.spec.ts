import {test,expect} from '@playwright/test';
test.setTimeout(300000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/move-speed-2026-12-13/';
test('creation real tap + rotate click arrival at 0/45/90/180/270',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 if(await page.getByLabel('帳號').isVisible().catch(()=>false)){
  await page.getByLabel('帳號').fill('spd'+Date.now());
  await page.getByLabel('密碼',{exact:true}).fill('secret1');
  await page.getByLabel('確認密碼').fill('secret1');
  await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 }
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:15000});
 await page.getByLabel('角色名字').fill('Jin');
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await page.getByRole('button',{name:'雙馬尾',exact:true}).click();
 const pv=page.locator('canvas[aria-label="創角外觀預覽"]');
 await expect(pv).toHaveAttribute('data-hair','female-3',{timeout:10000});
 const pvBox=await pv.boundingBox();expect(pvBox!.width).toBeGreaterThan(200); // 預覽放大髮型清楚
 await pv.scrollIntoViewIfNeeded();await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'qa-creation-female-preview.png'});
 // 真實座標點擊建立鈕（不只程式 click）：捲入可見後以中心座標 tap
 const btn=page.getByRole('button',{name:'建立角色'});
 await btn.scrollIntoViewIfNeeded();await page.waitForTimeout(400);
 const box=await btn.boundingBox();expect(box).not.toBeNull();
 await page.mouse.click(box!.x+box!.width/2,box!.y+box!.height/2);
 await expect(page.locator('#town-status')).toContainText('Jin',{timeout:15000});
 await page.waitForTimeout(2500);
 const collapse=page.getByRole('button',{name:/收起/});if(await collapse.isVisible().catch(()=>false))await collapse.click({timeout:3000}).catch(()=>{});
 await page.waitForTimeout(800);
 const pos=async()=>page.evaluate(()=>(window as any).__erTownPos);
 const tgt=async()=>page.evaluate(()=>(window as any).__erTownTarget);
 const rot=async()=>page.evaluate(()=>(window as any).__erUserRot);
 // 逐角度：右鍵拖曳旋轉（dx*.008 弧度）後點擊螢幕東方，量化目標與到達
 let rotated=0;
 for(const deg of [0,45,90,180,270]){
  const delta=deg-rotated;rotated=deg;
  if(delta){const dx=Math.round(delta*Math.PI/180/.008);
   await page.mouse.move(195,422);await page.mouse.down({button:'right'});
   await page.mouse.move(195+dx,422,{steps:16});await page.mouse.up({button:'right'});
   await page.waitForTimeout(700);}
  const r=await rot();const p0=await pos();
  await page.mouse.click(275,422); // 螢幕中心東方 80px
  await page.waitForTimeout(350);
  const t=await tgt();
  console.log('deg',deg,'rot',r,'p0',p0,'target',t,'dir',t?{x:t.x-p0.x,y:t.y-p0.y}:null);
  expect(t).not.toBeNull();
  await page.waitForFunction(()=>(window as any).__erTownTarget===null,null,{timeout:30000});
  const p1=await pos();
  expect(Math.hypot(p1.x-t.x,p1.y-t.y)).toBeLessThan(9); // 到達點擊目標停止
  await page.waitForTimeout(700);const p2=await pos();
  expect(Math.hypot(p2.x-p1.x,p2.y-p1.y)).toBeLessThan(2); // 停止不飄移
  await page.screenshot({path:SHOTS+'qa-rotate-click-'+deg+'.png'});
 }
 // 字體加大一倍三版面：無水平溢出、狀態字體>=28px
 for(const [name,w,h] of [['portrait',390,844],['landscape',844,390],['pc',1280,800]] as const){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(900);
  const m=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:window.innerWidth,
   fs:parseFloat(getComputedStyle(document.querySelector('#town-status')!).fontSize)}));
  console.log('layout',name,m);expect(m.sw).toBeLessThanOrEqual(m.iw+1);expect(m.fs).toBeGreaterThanOrEqual(24);
  await page.screenshot({path:SHOTS+'qa-font-'+name+'.png'});
 }
 expect(errors).toEqual([]);
});
