import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/fullscreen-seam-fix-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

async function seedBattle(page:Page){
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('全螢幕員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(1500);
 await page.screenshot({path:SHOTS+'portrait-town-fullscreen.png'});
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,body:'male',character:{level:45,xp:0},lastSeen:Date.now(),run:{id:'fs',phase:'active',progress:{level:10,xp:0},gold:50,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:9,skills:{strike:3}}};
  v.battle={player:{x:400,y:300},enemies:[{x:445,y:300,hp:9999,type:1},{x:400,y:355,hp:9999,type:0},{x:350,y:300,hp:9999,type:2}],drops:[],chests:[],time:60,spawn:10,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:0,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForLoadState('load');
 await expect.poll(async()=>{try{return await page.evaluate(()=>document.getElementById('asset-loading')?.dataset.ready);}catch{return 'nav';}},{timeout:90000}).toBe('true');
 await page.waitForTimeout(800);
}

// 畫布填滿視窗，且底部區域是遊戲地面（非單色黑底）：取底部中央區塊像素，
// 顏色種類多且平均亮度高於黑底。
async function expectFullscreen(page:Page,minLum=55,minColors=25){
 const rect=await page.evaluate(()=>{const c=document.querySelector('canvas')!;const r=c.getBoundingClientRect();
  return {rect:[r.x,r.y,r.width,r.height],inner:[innerWidth,innerHeight]};});
 expect(rect.rect).toEqual([0,0,rect.inner[0],rect.inner[1]]);
 // 截圖像素分析：底部區域應是遊戲地面（多色、夠亮），不是單色黑底。
 const shot=await page.screenshot();
 const m=await page.evaluate(async(b64)=>{
  const img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src='data:image/png;base64,'+b64;});
  const t=document.createElement('canvas');t.width=60;t.height=60;
  const ctx=t.getContext('2d')!;
  ctx.drawImage(img,img.width*.2,img.height*.84,img.width*.6,img.height*.13,0,0,60,60);
  const d=ctx.getImageData(0,0,60,60).data;const colors=new Set<string>();let lum=0;
  for(let i=0;i<d.length;i+=16){colors.add(`${d[i]>>4},${d[i+1]>>4},${d[i+2]>>4}`);lum+=(d[i]+d[i+1]+d[i+2])/3;}
  return {colors:colors.size,avgLum:lum/(d.length/16)};
 },shot.toString('base64'));
 expect(m.colors).toBeGreaterThan(minColors);
 expect(m.avgLum).toBeGreaterThan(minLum);
 return m;
}

test('portrait battle fills whole screen, no seam frame, painterly props, smooth walk sequence',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await seedBattle(page);
 await expectFullscreen(page);
 await page.screenshot({path:SHOTS+'portrait-battle-fullscreen.png'});
 // 走路連拍（滑順動畫證據）
 await page.keyboard.down('ArrowRight');
 for(let i=0;i<6;i++){await page.waitForTimeout(260);await page.screenshot({path:SHOTS+`portrait-walk-seq-${i}.png`});}
 await page.keyboard.up('ArrowRight');
 await expectFullscreen(page);
 expect(errors).toEqual([]);
});

test('resize after load (landscape to portrait) still fills screen, no black half',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:844,height:390});
 await seedBattle(page);
 await expectFullscreen(page);
 await page.screenshot({path:SHOTS+'landscape-battle-fullscreen.png'});
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(1200);
 await expectFullscreen(page);
 await page.screenshot({path:SHOTS+'portrait-after-resize-fullscreen.png'});
 expect(errors).toEqual([]);
});

test('level-up choices show as centered overlay card, game stays fullscreen behind',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await seedBattle(page);
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile.run={...v.profile.run,progress:{level:2,xp:0},chosen:0,skills:{}};
  v.battle={...v.battle,autoChoose:false,enemies:[]};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForLoadState('load');
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:30000});
 await expect(page.locator('.choices-title')).toContainText('升級');
 const box=await page.locator('.choices-card').boundingBox();
 expect(box).not.toBeNull();
 // 卡片中心接近畫面中心（中央浮層，不是底部切塊）
 expect(Math.abs(box!.x+box!.width/2-195)).toBeLessThan(30);
 expect(Math.abs(box!.y+box!.height/2-422)).toBeLessThan(120);
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'portrait-levelup-choices-center.png'});
 await expectFullscreen(page,30,12); // 中央浮層半透明遮罩會降低底部亮度
 await page.locator('.choices button:visible').first().click();
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 await page.screenshot({path:SHOTS+'portrait-after-choice-back-to-battle.png'});
 expect(errors).toEqual([]);
});
